/**
 * Datos semilla reales de primer semestre (reporte 2026-1). Se usan en las pruebas
 * y como referencia de formato. Todos con docente por confirmar.
 */
import type { Day, Subject } from './types';

type Row = [code: string, name: string, credits: number, groups: string];

const ROWS: Row[] = [
  ['65110', 'Introducción al Derecho', 3, 'Lun 8:30-11:30|Jue 6:30-9:30|Mar 9:30-12:30|Lun 6:30-9:30|Vie 15:30-18:30|Mié 6:30-9:30'],
  ['65111', 'Derecho Civil Personas', 3, 'Mié 6:30-9:30|Mié 9:30-12:30|Lun 9:30-12:30|Jue 6:30-9:30|Mié 6:30-9:30|Vie 9:30-12:30'],
  ['65112', 'Derecho Romano', 2, 'Jue 12:30-14:30|Mar 8:30-10:30|Mié 6:30-8:30|Vie 13:30-15:30|Lun 6:30-8:30|Lun 6:30-8:30'],
  ['63131', 'Sociología', 2, 'Jue 6:30-8:30|Mar 6:30-8:30|Lun 6:30-8:30|Mar 12:30-14:30|Mar 6:30-8:30|Mié 10:30-12:30'],
  ['63130', 'Metodología I', 2, 'Lun 6:30-8:30|Lun 8:30-10:30|Mar 6:30-8:30|Mar 8:30-10:30|Vie 12:30-14:30|Mar 16:30-18:30'],
  ['65164', 'Lectura y Escritura Crítica', 2, 'Jue 8:30-10:30|Lun 6:30-8:30|Jue 6:30-8:30|Vie 16:30-18:30|Mar 8:30-10:30|Mar 14:30-16:30'],
  ['52150', 'Historia de las Doctrinas Económicas', 2, 'Mar 8:30-10:30|Mié 6:30-8:30|Jue 8:30-10:30|Mar 6:30-8:30|Lun 8:30-10:30|Lun 10:30-12:30'],
];

const pad = (t: string) => t.padStart(5, '0');

export const SEED_SUBJECTS: Subject[] = ROWS.map(([code, name, credits, groups]) => ({
  code,
  name,
  credits,
  semester: 1,
  isElective: false,
  prerequisites: [],
  groups: groups.split('|').map((g, i) => {
    const [day, range] = g.split(' ');
    const [start, end] = range.split('-');
    return { number: String(i + 1), teacher: null, sessions: [{ day: day as Day, start: pad(start), end: pad(end) }] };
  }),
}));
