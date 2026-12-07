import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Schedule, StudentProfile, TimeSlot } from '../data/types';
import { PERIOD, repository } from '../data/repository';

export type WeekFilter = 'manana' | 'tarde' | 'noche' | 'all';

export const EMPTY_PROFILE: StudentProfile = {
  semester: 0,
  timeSlots: [],
  hasApproved: false,
  approvedSubjects: [],
  droppedSubjects: [],
  hasPending: false,
  pendingSemesters: [],
  pendingSubjects: [],
  wantsAdvance: false,
  advanceSubjects: [],
};

/** Respuestas del formulario: null = todavía sin responder. */
export type StartMode = 'blank' | 'suggested';

export interface OnboardingAnswers {
  /** Cómo quiere empezar el horario: de cero o con uno sugerido. null = sin responder. */
  startMode: StartMode | null;
  approvedAnswered: boolean;
  pendingAnswered: boolean;
  advanceAnswered: boolean;
}

interface State {
  profile: StudentProfile;
  answers: OnboardingAnswers;
  profileDone: boolean;
  schedule: Schedule;
  /** Materias agregadas a mano desde el buscador. */
  extraSubjects: string[];
  /** Cupo de electiva de profundización -> electiva elegida. */
  slotChoices: Record<string, string>;
  weekFilter: WeekFilter;
  past: Record<string, string>[];
  future: Record<string, string>[];

  updateProfile: (patch: Partial<StudentProfile>) => void;
  setAnswers: (patch: Partial<OnboardingAnswers>) => void;
  finishProfile: () => void;
  assign: (code: string, group: string) => void;
  unassign: (code: string) => void;
  applyPicks: (picks: Record<string, string>) => void;
  undo: () => void;
  redo: () => void;
  addExtra: (code: string) => void;
  removeSubject: (code: string) => void;
  chooseSlot: (slotCode: string, electiveCode: string | null) => void;
  setWeekFilter: (f: WeekFilter) => void;
  importShared: (data: SharedState) => void;
  reset: () => void;
}

export interface SharedState {
  v: 1;
  profile: StudentProfile;
  picks: Record<string, string>;
  extra: string[];
  slots: Record<string, string>;
}

const HISTORY_LIMIT = 50;

const initial = {
  profile: EMPTY_PROFILE,
  answers: { startMode: null, approvedAnswered: false, pendingAnswered: false, advanceAnswered: false } as OnboardingAnswers,
  profileDone: false,
  schedule: { period: PERIOD, picks: {} } as Schedule,
  extraSubjects: [] as string[],
  slotChoices: {} as Record<string, string>,
  weekFilter: 'all' as WeekFilter,
  past: [] as Record<string, string>[],
  future: [] as Record<string, string>[],
};

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const commit = (picks: Record<string, string>) => {
        const { schedule, past } = get();
        set({
          schedule: { ...schedule, picks },
          past: [...past, schedule.picks].slice(-HISTORY_LIMIT),
          future: [],
        });
      };

      return {
        ...initial,

        updateProfile: (patch) => set({ profile: { ...get().profile, ...patch } }),
        setAnswers: (patch) => set({ answers: { ...get().answers, ...patch } }),
        finishProfile: () => set({ profileDone: true }),

        assign: (code, group) => commit({ ...get().schedule.picks, [code]: group }),
        unassign: (code) => {
          const picks = { ...get().schedule.picks };
          if (!(code in picks)) return;
          delete picks[code];
          commit(picks);
        },
        applyPicks: (picks) => commit({ ...get().schedule.picks, ...picks }),
        undo: () => {
          const { past, future, schedule } = get();
          if (!past.length) return;
          set({
            schedule: { ...schedule, picks: past[past.length - 1] },
            past: past.slice(0, -1),
            future: [schedule.picks, ...future],
          });
        },
        redo: () => {
          const { past, future, schedule } = get();
          if (!future.length) return;
          set({
            schedule: { ...schedule, picks: future[0] },
            past: [...past, schedule.picks],
            future: future.slice(1),
          });
        },

        addExtra: (code) => {
          const { extraSubjects, profile } = get();
          // Si era una materia del semestre que se había quitado, simplemente vuelve.
          if (profile.droppedSubjects.includes(code)) {
            set({ profile: { ...profile, droppedSubjects: profile.droppedSubjects.filter((c) => c !== code) } });
          } else if (!extraSubjects.includes(code)) set({ extraSubjects: [...extraSubjects, code] });
        },
        removeSubject: (code) => {
          const { profile, extraSubjects, schedule, slotChoices } = get();
          const picks = { ...schedule.picks };
          delete picks[code];
          // Materia del semestre actual (o electiva elegida para un cupo del semestre): se marca como quitada.
          const current = new Set(repository.pensumSemester(profile.semester).map((s) => s.code));
          const slotOf = Object.entries(slotChoices).find(([, v]) => v === code)?.[0];
          const dropKey = current.has(code) ? code : slotOf && current.has(slotOf) ? slotOf : null;
          const slots = Object.fromEntries(Object.entries(slotChoices).filter(([k, v]) => v !== code && k !== code));
          set({
            extraSubjects: extraSubjects.filter((c) => c !== code),
            slotChoices: slots,
            profile: {
              ...profile,
              pendingSubjects: profile.pendingSubjects.filter((c) => c !== code),
              advanceSubjects: profile.advanceSubjects.filter((c) => c !== code),
              droppedSubjects:
                dropKey && !profile.droppedSubjects.includes(dropKey) ? [...profile.droppedSubjects, dropKey] : profile.droppedSubjects,
            },
          });
          if (code in schedule.picks) commit(picks);
        },
        chooseSlot: (slotCode, electiveCode) => {
          const { slotChoices, schedule } = get();
          const prev = slotChoices[slotCode];
          const next = { ...slotChoices };
          if (electiveCode) next[slotCode] = electiveCode;
          else delete next[slotCode];
          set({ slotChoices: next });
          if (prev && prev !== electiveCode && prev in schedule.picks) {
            const picks = { ...schedule.picks };
            delete picks[prev];
            commit(picks);
          }
        },
        setWeekFilter: (weekFilter) => set({ weekFilter }),

        importShared: (data) =>
          set({
            profile: { ...EMPTY_PROFILE, ...data.profile },
            answers: { startMode: 'blank', approvedAnswered: true, pendingAnswered: true, advanceAnswered: true },
            profileDone: true,
            schedule: { period: PERIOD, picks: data.picks ?? {} },
            extraSubjects: data.extra ?? [],
            slotChoices: data.slots ?? {},
            past: [],
            future: [],
          }),
        reset: () => set({ ...initial }),
      };
    },
    {
      name: 'argumeter:v1',
      storage: createJSONStorage(() => localStorage),
      // Completa con valores por defecto los campos nuevos que no existían en datos guardados antes.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return {
          ...current,
          ...p,
          profile: { ...EMPTY_PROFILE, ...p.profile },
          answers: { ...current.answers, ...p.answers, ...(p.profileDone ? { approvedAnswered: true, startMode: p.answers?.startMode ?? 'blank' } : {}) },
        };
      },
      partialize: (s) => ({
        profile: s.profile,
        answers: s.answers,
        profileDone: s.profileDone,
        schedule: s.schedule,
        extraSubjects: s.extraSubjects,
        slotChoices: s.slotChoices,
        weekFilter: s.weekFilter,
      }),
    },
  ),
);

export function encodeShared(s: Pick<State, 'profile' | 'schedule' | 'extraSubjects' | 'slotChoices'>): string {
  const data: SharedState = {
    v: 1,
    profile: s.profile,
    picks: s.schedule.picks,
    extra: s.extraSubjects,
    slots: s.slotChoices,
  };
  const json = JSON.stringify(data);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShared(raw: string): SharedState | null {
  try {
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(b64)));
    const data = JSON.parse(json);
    if (data?.v !== 1 || typeof data.picks !== 'object') return null;
    return data as SharedState;
  } catch {
    return null;
  }
}

export const slotSummary = (slots: TimeSlot[]): string => {
  if (!slots.length) return '';
  if (slots.includes('any')) return 'Sin preferencia';
  const labels: Record<string, string> = { manana: 'Mañana', tarde: 'Tarde', noche: 'Noche' };
  return slots.map((s) => labels[s]).join(' y ');
};
