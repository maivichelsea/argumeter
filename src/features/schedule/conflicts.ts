/**
 * Lógica pura del armado de horario: cruces, franjas, ordenamiento de grupos,
 * créditos y generación automática de horarios.
 */
import type { Group, Session, Subject, TimeSlot } from '../../data/types';
import { compareSessions, sessionSlot, sessionsOverlap, toMin } from '../../lib/time';

export type Lookup = (code: string) => Subject | undefined;
export type Picks = Record<string, string>;

export interface PickedEntry {
  subject: Subject;
  group: Group;
}

export function findGroup(subject: Subject | undefined, number: string | undefined): Group | undefined {
  if (!subject || number === undefined) return undefined;
  return subject.groups.find((g) => g.number === number);
}

export function pickedEntries(picks: Picks, lookup: Lookup): PickedEntry[] {
  const out: PickedEntry[] = [];
  for (const [code, number] of Object.entries(picks)) {
    const subject = lookup(code);
    const group = findGroup(subject, number);
    if (subject && group) out.push({ subject, group });
  }
  return out;
}

export function groupsOverlap(a: Group, b: Group): boolean {
  return a.sessions.some((x) => b.sessions.some((y) => sessionsOverlap(x, y)));
}

/** Materias elegidas con las que se cruzaría `group` (excluye la propia materia). */
export function clashesFor(subjectCode: string, group: Group, picks: Picks, lookup: Lookup): string[] {
  return pickedEntries(picks, lookup)
    .filter((e) => e.subject.code !== subjectCode && groupsOverlap(group, e.group))
    .map((e) => e.subject.code);
}

/** Para cada materia elegida, las materias con las que se cruza. Solo incluye materias con cruce. */
export function findConflicts(picks: Picks, lookup: Lookup): Map<string, string[]> {
  const entries = pickedEntries(picks, lookup);
  const map = new Map<string, string[]>();
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (groupsOverlap(a.group, b.group)) {
        map.set(a.subject.code, [...(map.get(a.subject.code) ?? []), b.subject.code]);
        map.set(b.subject.code, [...(map.get(b.subject.code) ?? []), a.subject.code]);
      }
    }
  }
  return map;
}

const noPreference = (slots: TimeSlot[]) => slots.length === 0 || slots.includes('any');

/** Primera franja de una sesión del grupo que queda fuera de las preferidas (o null si encaja). */
export function offSlot(group: Group, slots: TimeSlot[]): Exclude<TimeSlot, 'any'> | null {
  if (noPreference(slots)) return null;
  for (const s of group.sessions) {
    const slot = sessionSlot(s);
    if (!slots.includes(slot)) return slot;
  }
  return null;
}

export type GroupStatus = 'selected' | 'available' | 'offslot' | 'conflict';

export interface GroupView {
  group: Group;
  status: GroupStatus;
  clashes: string[];
  offSlot: Exclude<TimeSlot, 'any'> | null;
}

export function describeGroups(subject: Subject, picks: Picks, slots: TimeSlot[], lookup: Lookup): GroupView[] {
  const chosen = picks[subject.code];
  return subject.groups.map((group) => {
    const clashes = clashesFor(subject.code, group, picks, lookup);
    const off = offSlot(group, slots);
    let status: GroupStatus;
    if (group.number === chosen) status = 'selected';
    else if (clashes.length) status = 'conflict';
    else if (off) status = 'offslot';
    else status = 'available';
    return { group, status, clashes, offSlot: off };
  });
}

const STATUS_RANK: Record<GroupStatus, number> = { selected: 0, available: 1, offslot: 2, conflict: 3 };

const firstStart = (g: Group) => {
  const s = [...g.sessions].sort(compareSessions)[0];
  return s ? s : undefined;
};

const byTime = (a: Group, b: Group) => {
  const sa = firstStart(a);
  const sb = firstStart(b);
  if (!sa || !sb) return sa ? -1 : sb ? 1 : 0;
  return compareSessions(sa, sb);
};

export type SortMode = 'horario' | 'docente';

/**
 * "Por horario": elegido → disponibles → otra franja → cruces (y dentro, por día/hora).
 * "Por docente": por nombre de docente; los grupos sin docente al final.
 */
export function sortGroupViews(views: GroupView[], mode: SortMode): GroupView[] {
  const arr = [...views];
  if (mode === 'horario') {
    return arr.sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || byTime(a.group, b.group));
  }
  return arr.sort((a, b) => {
    const ta = a.group.teacher ?? '';
    const tb = b.group.teacher ?? '';
    if (!ta !== !tb) return ta ? -1 : 1;
    return ta.localeCompare(tb, 'es') || STATUS_RANK[a.status] - STATUS_RANK[b.status] || byTime(a.group, b.group);
  });
}

export function totalCredits(codes: string[], lookup: Lookup): number {
  return codes.reduce((n, c) => n + (lookup(c)?.credits ?? 0), 0);
}

export interface GuideRow {
  subject: Subject;
  group: Group;
  sessions: Session[];
}

/** Filas de la guía de matrícula ordenadas por día y hora de la primera clase. */
export function guideRows(picks: Picks, lookup: Lookup): GuideRow[] {
  return pickedEntries(picks, lookup)
    .map((e) => ({ ...e, sessions: [...e.group.sessions].sort(compareSessions) }))
    .sort((a, b) => {
      const sa = a.sessions[0];
      const sb = b.sessions[0];
      if (!sa || !sb) return sa ? -1 : sb ? 1 : a.subject.name.localeCompare(b.subject.name, 'es');
      return compareSessions(sa, sb);
    });
}

// ───────────────────────── Generación automática ─────────────────────────

export interface ScheduleScore {
  gaps: number; // minutos de huecos entre clases del mismo día
  days: number; // días con clase
  offSlot: number; // sesiones fuera de la franja preferida
}

export interface GeneratedSchedule {
  picks: Picks;
  score: ScheduleScore;
}

export function scoreSchedule(groups: Group[], slots: TimeSlot[]): ScheduleScore {
  const byDay = new Map<string, Session[]>();
  let off = 0;
  for (const g of groups) {
    for (const s of g.sessions) {
      byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);
      if (!noPreference(slots) && !slots.includes(sessionSlot(s))) off++;
    }
  }
  let gaps = 0;
  for (const list of byDay.values()) {
    const sorted = list.sort(compareSessions);
    for (let i = 1; i < sorted.length; i++) gaps += Math.max(0, toMin(sorted[i].start) - toMin(sorted[i - 1].end));
  }
  return { gaps, days: byDay.size, offSlot: off };
}

const scoreValue = (s: ScheduleScore) => s.offSlot * 1000 + s.days * 120 + s.gaps;

/**
 * Calcula combinaciones sin cruces (backtracking) y devuelve las `limit` mejores:
 * menos clases fuera de franja, luego menos días, luego menos huecos.
 * Las materias sin grupos con horario se ignoran. `fixed` respeta grupos ya elegidos.
 */
export function generateSchedules(
  codes: string[],
  lookup: Lookup,
  slots: TimeSlot[],
  { limit = 3, fixed = {} as Picks, maxVisited = 200_000 } = {},
): GeneratedSchedule[] {
  const subjects = codes
    .map(lookup)
    .filter((s): s is Subject => !!s && s.groups.some((g) => g.sessions.length > 0))
    .map((s) => {
      const fixedGroup = findGroup(s, fixed[s.code]);
      const options = fixedGroup ? [fixedGroup] : s.groups.filter((g) => g.sessions.length > 0);
      // Explorar primero los grupos dentro de la franja.
      options.sort((a, b) => Number(!!offSlot(a, slots)) - Number(!!offSlot(b, slots)));
      return { subject: s, options };
    })
    // Materias con menos opciones primero: poda antes.
    .sort((a, b) => a.options.length - b.options.length);

  const results: GeneratedSchedule[] = [];
  const seen = new Set<string>();
  let visited = 0;
  const chosen: Group[] = [];

  const visit = (i: number) => {
    if (visited++ > maxVisited) return;
    if (i === subjects.length) {
      const picks: Picks = {};
      subjects.forEach((s, k) => (picks[s.subject.code] = chosen[k].number));
      const key = JSON.stringify(Object.entries(picks).sort());
      if (seen.has(key)) return;
      seen.add(key);
      results.push({ picks, score: scoreSchedule(chosen, slots) });
      return;
    }
    for (const g of subjects[i].options) {
      if (chosen.some((c) => groupsOverlap(c, g))) continue;
      chosen.push(g);
      visit(i + 1);
      chosen.pop();
    }
  };
  visit(0);

  results.sort((a, b) => scoreValue(a.score) - scoreValue(b.score));
  // Evitar proponer tres horarios casi idénticos: preferir los de puntaje distinto.
  const distinct: GeneratedSchedule[] = [];
  for (const r of results) {
    if (distinct.length >= limit) break;
    const differs = distinct.every(
      (d) => Object.keys(r.picks).filter((c) => r.picks[c] !== d.picks[c]).length >= Math.min(2, subjects.length),
    );
    if (differs) distinct.push(r);
  }
  for (const r of results) {
    if (distinct.length >= limit) break;
    if (!distinct.includes(r)) distinct.push(r);
  }
  return distinct;
}
