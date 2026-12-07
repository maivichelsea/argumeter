import { useMemo } from 'react';
import { repository, type CatalogSubject } from '../../data/repository';
import { useStore } from '../../store/useStore';
import { findConflicts, findGroup, totalCredits, type Lookup } from './conflicts';
import { pendingPrerequisites } from './prerequisites';

export interface MySubject {
  /** Código de la materia real (la electiva elegida si es un cupo). */
  code: string;
  subject: CatalogSubject;
  /** Si viene de un cupo de electiva de profundización del pénsum. */
  slot?: CatalogSubject;
  section: 'current' | 'other';
  /** Etiqueta del origen: "Pendiente", "Adelantada", "Agregada" */
  origin?: string;
  color: number;
}

/** Materia que no se puede cursar porque un prerrequisito está pendiente. */
export interface BlockedSubject {
  subject: CatalogSubject;
  /** Códigos de los prerrequisitos pendientes. */
  blockedBy: string[];
  origin?: string;
}

export const lookup: Lookup = (code) => repository.get(code);

export const SEMESTER_NAMES = ['', 'Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];
export const SEMESTER_ADJ = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];

/** "1.er semestre", "4.º semestre" */
export const semesterLabel = (n: number) => `${n}.${n === 1 || n === 3 ? 'er' : 'º'} semestre`;

/** Lista de "Mis materias" derivada del perfil, materias agregadas y electivas elegidas. */
export function useMySubjects() {
  const profile = useStore((s) => s.profile);
  const extra = useStore((s) => s.extraSubjects);
  const slotChoices = useStore((s) => s.slotChoices);
  const picks = useStore((s) => s.schedule.picks);

  return useMemo(() => {
    const list: MySubject[] = [];
    const blocked: BlockedSubject[] = [];
    const seen = new Set<string>();
    const push = (subject: CatalogSubject | undefined, section: MySubject['section'], origin?: string) => {
      if (!subject) return;
      // Bloqueada: algún prerrequisito está entre las pendientes. Queda fuera del horario,
      // del conteo, de los créditos, de las sugerencias y de la guía.
      const blockedBy = pendingPrerequisites(subject, profile.pendingSubjects);
      if (blockedBy.length) {
        if (!blocked.some((b) => b.subject.code === subject.code)) blocked.push({ subject, blockedBy, origin });
        return;
      }
      let code = subject.code;
      let real = subject;
      let slot: CatalogSubject | undefined;
      if (subject.isElectiveSlot) {
        slot = subject;
        const chosen = slotChoices[subject.code] ? repository.get(slotChoices[subject.code]) : undefined;
        if (chosen) {
          real = { ...chosen, credits: chosen.credits ?? subject.credits };
          code = chosen.code;
        }
      }
      if (seen.has(code)) return;
      seen.add(code);
      list.push({ code, subject: real, slot, section, origin, color: list.length % 8 });
    };

    if (profile.semester) {
      const skip = new Set([...profile.approvedSubjects, ...profile.droppedSubjects]);
      for (const s of repository.pensumSemester(profile.semester)) if (!skip.has(s.code)) push(s, 'current');
    }
    for (const c of profile.pendingSubjects) push(repository.get(c), 'other', 'Pendiente');
    for (const c of profile.advanceSubjects) push(repository.get(c), 'other', 'Adelantada');
    for (const c of extra) push(repository.get(c), 'other', 'Agregada');

    const myLookup: Lookup = (code) => list.find((m) => m.code === code)?.subject ?? repository.get(code);
    // Solo cuentan las elecciones de materias que siguen en la lista.
    const activePicks = Object.fromEntries(Object.entries(picks).filter(([c]) => seen.has(c) && findGroup(myLookup(c), picks[c])));
    const conflicts = findConflicts(activePicks, myLookup);
    const pickedCount = list.filter((m) => activePicks[m.code]).length;
    const credits = totalCredits(
      list.map((m) => m.code),
      myLookup,
    );
    const pickedCredits = totalCredits(Object.keys(activePicks), myLookup);
    const colorOf = (code: string) => list.find((m) => m.code === code)?.color ?? 7;

    return { list, blocked, activePicks, conflicts, pickedCount, credits, pickedCredits, colorOf, lookup: myLookup };
  }, [profile, extra, slotChoices, picks]);
}
