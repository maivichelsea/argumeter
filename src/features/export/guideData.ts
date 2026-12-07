import type { Session } from '../../data/types';
import { guideRows, type Lookup, type Picks } from '../schedule/conflicts';
import type { MySubject } from '../schedule/useMySubjects';
import { SEMESTER_ADJ } from '../schedule/useMySubjects';

export interface GuideRowData {
  code: string;
  name: string;
  group: string;
  credits?: number;
  sessions: Session[];
  teacher: string | null;
  color: number;
  conflict: boolean;
}

export interface GuideData {
  period: string;
  subtitle: string;
  rows: GuideRowData[];
  missing: string[];
  conflictCount: number;
  credits: number;
  date: string;
}

export function buildGuideData(opts: {
  period: string;
  semester: number;
  list: MySubject[];
  picks: Picks;
  conflicts: Map<string, string[]>;
  lookup: Lookup;
  colorOf: (code: string) => number;
}): GuideData {
  const { period, semester, list, picks, conflicts, lookup, colorOf } = opts;
  const rows = guideRows(picks, lookup).map((r) => ({
    code: r.subject.code,
    name: r.subject.name,
    group: r.group.number,
    credits: r.subject.credits,
    sessions: r.sessions,
    teacher: r.group.teacher ?? null,
    color: colorOf(r.subject.code),
    conflict: conflicts.has(r.subject.code),
  }));
  const credits = rows.reduce((n, r) => n + (r.credits ?? 0), 0);
  const missing = list.filter((m) => !picks[m.code] && (m.subject.groups.length > 0 || m.slot)).map((m) => m.subject.name);
  const parts = ['Derecho'];
  if (semester) parts.push(`${SEMESTER_ADJ[semester]} semestre`);
  parts.push(`${rows.length} ${rows.length === 1 ? 'materia' : 'materias'}`);
  if (credits) parts.push(`${credits} créditos`);
  return {
    period,
    subtitle: parts.join(' · '),
    rows,
    missing,
    conflictCount: conflicts.size,
    credits,
    date: new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(new Date()),
  };
}
