import { describe, expect, it } from 'vitest';
import { repository } from './repository';

describe('repository', () => {
  it('carga el pénsum completo', () => {
    const all = Array.from({ length: 10 }, (_, i) => repository.pensumSemester(i + 1)).flat();
    expect(all.length).toBe(73);
    expect(repository.totalPensumCredits()).toBe(164);
    expect(repository.get('65147')?.prerequisites).toEqual(['65135', '65143', '65141', '65139']);
  });

  it('une el pénsum con los horarios por código', () => {
    const intro = repository.get('65110')!;
    expect(intro.name).toBe('Introducción al Derecho');
    expect(intro.groups.length).toBeGreaterThan(0);
  });

  it('resuelve las opciones de cada cupo de electiva de profundización', () => {
    const slots = [9, 10].flatMap((s) => repository.pensumSemester(s)).filter((s) => s.isElectiveSlot);
    expect(slots.length).toBe(10);
    for (const slot of slots) expect(repository.electiveOptions(slot.code).length, slot.name).toBeGreaterThan(0);
  });

  it('busca sin importar tildes', () => {
    expect(repository.search('introduccion').some((s) => s.code === '65110')).toBe(true);
  });
});
