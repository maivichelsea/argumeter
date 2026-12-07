export type Day = 'Lun' | 'Mar' | 'Mié' | 'Jue' | 'Vie' | 'Sáb';

export const DAYS: Day[] = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const DAY_NAMES: Record<Day, string> = {
  Lun: 'Lunes',
  Mar: 'Martes',
  Mié: 'Miércoles',
  Jue: 'Jueves',
  Vie: 'Viernes',
  Sáb: 'Sábado',
};

/** Una clase semanal de un grupo. */
export interface Session {
  day: Day;
  start: string; // "06:30"
  end: string; // "09:30"
  room?: string;
  campus?: string;
}

export interface Group {
  number: string;
  sessions: Session[];
  teacher?: string | null;
}

export interface Subject {
  code: string;
  name: string;
  semester: number;
  isElective: boolean;
  credits?: number;
  prerequisites?: string[];
  groups: Group[];
}

export type TimeSlot = 'manana' | 'tarde' | 'noche' | 'any';

export interface StudentProfile {
  semester: number;
  timeSlots: TimeSlot[];
  /** Ya cursó (aprobó) materias del semestre que va a cursar, p. ej. porque las adelantó. */
  hasApproved: boolean;
  approvedSubjects: string[];
  /** Materias del semestre actual que el estudiante quitó porque no las va a matricular. */
  droppedSubjects: string[];
  hasPending: boolean;
  pendingSemesters: number[];
  pendingSubjects: string[];
  wantsAdvance: boolean;
  advanceSubjects: string[];
}

export type Period = '2027-1' | '2027-2';

export interface Schedule {
  period: Period;
  picks: Record<string, string>; // código de materia -> número de grupo
}

/** Estructura del archivo pensum-derecho.json */
export interface PensumFile {
  programa: string;
  universidad: string;
  plan?: string;
  semestres: {
    semestre: number;
    materias: { codigo: string; nombre: string; creditos: number; prerrequisitos: string[] }[];
  }[];
}

/** Estructura del archivo subjects-*.json generado por el importador. */
export interface SubjectsFile {
  period: string;
  source: string;
  generatedAt: string;
  subjects: Subject[];
}
