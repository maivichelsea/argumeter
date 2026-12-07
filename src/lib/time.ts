import type { Day, Session, TimeSlot } from '../data/types';
import { DAYS } from '../data/types';

/** "06:30" -> 390 */
export const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** "06:30" -> "6:30" */
export const fmtTime = (hhmm: string): string => {
  const [h, m] = hhmm.split(':');
  return `${Number(h)}:${m}`;
};

/** "Lun 6:30 – 9:30" */
export const fmtSession = (s: Session): string => `${s.day} ${fmtTime(s.start)} – ${fmtTime(s.end)}`;

export const fmtRange = (s: Session): string => `${fmtTime(s.start)} – ${fmtTime(s.end)}`;

export const dayIndex = (d: Day) => DAYS.indexOf(d);

export const MORNING_END = 12 * 60;
export const AFTERNOON_END = 18 * 60;

/** Franja de una sesión según su hora de inicio. */
export function sessionSlot(s: Session): Exclude<TimeSlot, 'any'> {
  const start = toMin(s.start);
  if (start < MORNING_END) return 'manana';
  if (start < AFTERNOON_END) return 'tarde';
  return 'noche';
}

export const SLOT_LABEL: Record<TimeSlot, string> = {
  manana: 'Mañana',
  tarde: 'Tarde',
  noche: 'Noche',
  any: 'Sin preferencia',
};

export const SLOT_RANGE: Record<Exclude<TimeSlot, 'any'>, [number, number]> = {
  manana: [6 * 60, MORNING_END],
  tarde: [MORNING_END, AFTERNOON_END],
  noche: [AFTERNOON_END, 21 * 60 + 30],
};

/** Dos sesiones se cruzan si son el mismo día y sus intervalos se solapan. */
export function sessionsOverlap(a: Session, b: Session): boolean {
  return a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
}

export const compareSessions = (a: Session, b: Session) =>
  dayIndex(a.day) - dayIndex(b.day) || toMin(a.start) - toMin(b.start);
