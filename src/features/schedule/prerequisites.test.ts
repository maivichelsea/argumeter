import { describe, expect, it } from 'vitest';
import { repository } from '../../data/repository';
import { completedSubjects, pendingPrerequisites } from './prerequisites';

describe('prerrequisitos pendientes', () => {
  it('bloquea Teoría del Derecho si Introducción al Derecho está pendiente', () => {
    expect(pendingPrerequisites(repository.get('65113')!, ['65110'])).toEqual(['65110']);
  });
  it('no bloquea materias sin relación', () => {
    expect(pendingPrerequisites(repository.get('65114')!, ['65110'])).toEqual([]);
  });
  it('devuelve todos los prerrequisitos pendientes', () => {
    expect(pendingPrerequisites(repository.get('65147')!, ['65135', '65139', '65110'])).toEqual(['65135', '65139']);
  });
});

describe('materias ya vistas', () => {
  const pensum = [
    { code: 'a', semester: 1 },
    { code: 'b', semester: 1 },
    { code: 'c', semester: 2 },
    { code: 'd', semester: 2 },
    { code: 'e', semester: 3 },
  ];
  it('incluye semestres anteriores menos las pendientes, y las aprobadas del actual', () => {
    const done = completedSubjects({ semester: 2, pendingSubjects: ['b'], approvedSubjects: ['c'] }, pensum);
    expect([...done].sort()).toEqual(['a', 'c']);
  });
});
