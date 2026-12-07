import { describe, expect, it } from 'vitest';
import { mergeSessions, normalizeEnd, normalizeStart, parsePages, titleCase, type TextItem } from './report-parser';

/**
 * Fragmento de ejemplo con el formato de pdfjs: "x y ancho texto".
 * Coordenadas tomadas de la página 1 del reporte 2026-1 (y crece hacia arriba).
 */
const FIXTURE = `
45 804 115 Fecha del Reporte 10-03-2026 12:43:41
272 559 49 Horario - Materia
44 545 208 Período 1: 65110 INTRODUCCION AL DERECHO
109 533 18 Lunes
189 533 20 Martes
266 533 28 Miércoles
335 533 20 Jueves
398 533 22 Viernes
465 533 22 Sábado
516 533 26 Domingo
286 517 25 Grupo: 4
108 498 19 NDOC
110 490 20 408H
94 482 38 06:31 - 09:30
96 474 33 24-03-2026
96 466 33 11-07-2026
258 447 82 Grupo: 5 (SEDE CENTRO)
385 428 60 PEREZ GOMEZ ANA
400 420 19 NREF
386 412 38 15:31 - 18:30
389 404 33 24-03-2026
389 396 33 11-07-2026
44 377 235 Período 5: 65133 DERECHO ADMINISTRATIVO GENERAL Y COLOMBIANO
109 365 18 Lunes
189 365 20 Martes
266 365 28 Miércoles
335 365 20 Jueves
398 365 22 Viernes
465 365 22 Sábado
516 365 26 Domingo
286 349 25 Grupo: 3
326 331 19 NDOC
328 322 20 305D
326 314 38 06:31 - 08:30
393 331 19 NDOC
393 322 20 210H
390 314 38 18:31 - 20:30
44 280 240 Período 1: 51737 LIDERAZGO TRANSFORMACIONAL [ELECTIVA DE CONTEXTO I]
109 268 18 Lunes
189 268 20 Martes
266 268 28 Miércoles
335 268 20 Jueves
398 268 22 Viernes
465 268 22 Sábado
516 268 26 Domingo
283 250 29 Grupo: 13
190 232 19 NDOC
190 224 20 306D
176 216 38 16:31 - 17:30
178 208 33 24-03-2026
190 190 19 NDOC
190 182 20 306D
176 174 38 17:31 - 18:30
`;

function toItems(text: string): TextItem[] {
  return text
    .trim()
    .split('\n')
    .map((line) => {
      const [x, y, w, ...rest] = line.split(' ');
      return { x: +x, y: +y, width: +w, str: rest.join(' ') };
    });
}

describe('normalización de horas', () => {
  it('lleva el inicio a la media hora', () => {
    expect(normalizeStart(6, 31)).toBe('06:30');
    expect(normalizeStart(13, 1)).toBe('13:00');
    expect(normalizeStart(7, 0)).toBe('07:00');
  });
  it('redondea finales tipo :29', () => {
    expect(normalizeEnd(9, 30)).toBe('09:30');
    expect(normalizeEnd(9, 59)).toBe('10:00');
  });
  it('convierte nombres en mayúsculas', () => {
    expect(titleCase('HISTORIA DEL ARTE ANTIGUO')).toBe('Historia del Arte Antiguo');
    expect(titleCase('METODOLOGIA II')).toBe('Metodologia II');
  });
});

describe('parsePages', () => {
  const { subjects, warnings } = parsePages([toItems(FIXTURE)]);
  const byCode = Object.fromEntries(subjects.map((s) => [s.code, s]));

  it('detecta materias, semestre y electivas', () => {
    expect(subjects.map((s) => s.code).sort()).toEqual(['51737', '65110', '65133']);
    expect(byCode['65133'].semester).toBe(5);
    expect(byCode['51737'].isElective).toBe(true);
    expect(byCode['51737'].electiveCategories).toEqual(['Electiva de Contexto I']);
    expect(byCode['65110'].isElective).toBe(false);
    expect(warnings).toEqual([]);
  });

  it('asigna el día por la columna más cercana y normaliza la hora', () => {
    const g4 = byCode['65110'].groups.find((g) => g.number === '4')!;
    expect(g4.sessions).toEqual([{ day: 'Lun', start: '06:30', end: '09:30', room: '408H' }]);
    expect(g4.teacher).toBeNull();
  });

  it('lee sede, docente y NREF', () => {
    const g5 = byCode['65110'].groups.find((g) => g.number === '5')!;
    expect(g5.teacher).toBe('Perez Gomez Ana');
    expect(g5.sessions).toEqual([{ day: 'Vie', start: '15:30', end: '18:30', campus: 'Sede Centro' }]);
  });

  it('admite varias sesiones por grupo', () => {
    const g3 = byCode['65133'].groups[0];
    expect(g3.sessions.map((s) => `${s.day} ${s.start}-${s.end}`)).toEqual(['Jue 06:30-08:30', 'Vie 18:30-20:30']);
  });

  it('une clases consecutivas del mismo día', () => {
    const g13 = byCode['51737'].groups[0];
    expect(g13.sessions).toEqual([{ day: 'Mar', start: '16:30', end: '18:30', room: '306D' }]);
  });
});

describe('mergeSessions', () => {
  it('ordena por día y elimina duplicados exactos', () => {
    const out = mergeSessions([
      { day: 'Vie', start: '08:30', end: '10:30' },
      { day: 'Lun', start: '06:30', end: '08:30' },
      { day: 'Lun', start: '06:30', end: '08:30' },
    ]);
    expect(out.map((s) => s.day)).toEqual(['Lun', 'Vie']);
  });
});
