import { describe, expect, it } from 'vitest';
import { SEED_SUBJECTS } from '../../data/seed';
import { fmtSession, sessionSlot, sessionsOverlap } from '../../lib/time';
import {
  clashesFor,
  describeGroups,
  findConflicts,
  generateSchedules,
  groupsOverlap,
  guideRows,
  offSlot,
  sortGroupViews,
  totalCredits,
} from './conflicts';
import type { Group } from '../../data/types';

const byCode = new Map(SEED_SUBJECTS.map((s) => [s.code, s]));
const lookup = (c: string) => byCode.get(c);
const g = (code: string, n: string) => byCode.get(code)!.groups.find((x) => x.number === n)!;

describe('franjas', () => {
  it('clasifica por hora de inicio', () => {
    expect(sessionSlot({ day: 'Lun', start: '06:30', end: '09:30' })).toBe('manana');
    expect(sessionSlot({ day: 'Lun', start: '11:59', end: '13:00' })).toBe('manana');
    expect(sessionSlot({ day: 'Lun', start: '12:00', end: '14:00' })).toBe('tarde');
    expect(sessionSlot({ day: 'Lun', start: '17:59', end: '19:00' })).toBe('tarde');
    expect(sessionSlot({ day: 'Lun', start: '18:00', end: '20:00' })).toBe('noche');
  });

  it('detecta grupos fuera de la franja preferida', () => {
    expect(offSlot(g('65110', '5'), ['manana'])).toBe('tarde');
    expect(offSlot(g('65110', '4'), ['manana'])).toBeNull();
    expect(offSlot(g('65110', '5'), ['any'])).toBeNull();
    expect(offSlot(g('65110', '5'), ['manana', 'tarde'])).toBeNull();
  });
});

describe('cruces', () => {
  it('se cruzan si se solapan el mismo día', () => {
    expect(sessionsOverlap({ day: 'Lun', start: '06:30', end: '09:30' }, { day: 'Lun', start: '08:30', end: '10:30' })).toBe(true);
    // Que una termine cuando empieza la otra no es cruce.
    expect(sessionsOverlap({ day: 'Lun', start: '06:30', end: '08:30' }, { day: 'Lun', start: '08:30', end: '10:30' })).toBe(false);
    expect(sessionsOverlap({ day: 'Lun', start: '06:30', end: '09:30' }, { day: 'Mar', start: '06:30', end: '09:30' })).toBe(false);
  });

  it('revisa todas las sesiones de un grupo', () => {
    const a: Group = { number: '1', sessions: [{ day: 'Jue', start: '06:30', end: '08:30' }, { day: 'Vie', start: '18:30', end: '20:30' }] };
    const b: Group = { number: '2', sessions: [{ day: 'Vie', start: '19:30', end: '21:30' }] };
    expect(groupsOverlap(a, b)).toBe(true);
  });

  it('lista materias con cruce', () => {
    // Intro G4 (Lun 6:30–9:30) vs Metodología G1 (Lun 6:30–8:30)
    const picks = { '65110': '4', '63130': '1', '63131': '2' };
    const conflicts = findConflicts(picks, lookup);
    expect([...conflicts.keys()].sort()).toEqual(['63130', '65110']);
    expect(conflicts.get('65110')).toEqual(['63130']);
    expect(clashesFor('63131', g('63131', '3'), picks, lookup).sort()).toEqual(['63130', '65110']);
  });
});

describe('ordenamiento de grupos', () => {
  it('por horario: elegido, disponibles, otra franja, cruces', () => {
    const picks = { '65110': '4', '52150': '1' }; // Historia G1: Mar 8:30–10:30
    const views = sortGroupViews(describeGroups(byCode.get('65164')!, { ...picks, '65164': '3' }, ['manana'], lookup), 'horario');
    expect(views.map((v) => `${v.group.number}:${v.status}`)).toEqual([
      '3:selected',
      '1:available', // Jue 8:30
      '6:offslot', // Mar 14:30
      '4:offslot', // Vie 16:30
      '2:conflict', // Lun 6:30 choca con Intro G4
      '5:conflict', // Mar 8:30 choca con Historia G1
    ]);
  });

  it('por docente: nombres primero y en orden alfabético', () => {
    const subject = {
      ...byCode.get('65112')!,
      groups: byCode.get('65112')!.groups.map((x, i) => ({ ...x, teacher: ['Zuleta', null, 'Arango', null, 'Mejía', null][i] })),
    };
    const views = sortGroupViews(describeGroups(subject, {}, ['any'], lookup), 'docente');
    expect(views.slice(0, 3).map((v) => v.group.teacher)).toEqual(['Arango', 'Mejía', 'Zuleta']);
  });
});

describe('créditos y guía', () => {
  it('suma créditos', () => {
    expect(totalCredits(['65110', '65111', '65112'], lookup)).toBe(8);
  });
  it('ordena la guía por día y hora', () => {
    const rows = guideRows({ '65111': '4', '65110': '4', '63131': '2' }, lookup);
    expect(rows.map((r) => fmtSession(r.sessions[0]))).toEqual(['Lun 6:30 – 9:30', 'Mar 6:30 – 8:30', 'Jue 6:30 – 9:30']);
  });
});

describe('generación automática', () => {
  const codes = SEED_SUBJECTS.map((s) => s.code);

  it('propone horarios sin cruces dentro de la franja', () => {
    const results = generateSchedules(codes, lookup, ['manana']);
    expect(results.length).toBe(3);
    for (const r of results) {
      expect(findConflicts(r.picks, lookup).size).toBe(0);
      expect(Object.keys(r.picks).length).toBe(7);
      expect(r.score.offSlot).toBe(0);
    }
    // Ordenados de mejor a peor
    const val = (r: (typeof results)[number]) => r.score.offSlot * 1000 + r.score.days * 120 + r.score.gaps;
    expect(val(results[0])).toBeLessThanOrEqual(val(results[1]));
  });

  it('respeta grupos fijos', () => {
    const results = generateSchedules(codes, lookup, ['any'], { fixed: { '65110': '5' } });
    expect(results.every((r) => r.picks['65110'] === '5')).toBe(true);
  });
});
