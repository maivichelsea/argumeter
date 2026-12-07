import type { StudentProfile, Subject } from '../../data/types';

/**
 * Prerrequisitos de una materia que el estudiante marcó como pendientes.
 * Si la lista no está vacía, la materia no se puede cursar este período.
 */
export function pendingPrerequisites(subject: Pick<Subject, 'prerequisites'>, pending: Iterable<string>): string[] {
  const set = new Set(pending);
  return (subject.prerequisites ?? []).filter((p) => set.has(p));
}

/**
 * Materias del pénsum que el estudiante ya vio: las de semestres anteriores que no marcó
 * como pendientes, más las del semestre actual que marcó como aprobadas.
 */
export function completedSubjects(
  profile: Pick<StudentProfile, 'semester' | 'pendingSubjects' | 'approvedSubjects'>,
  pensum: Pick<Subject, 'code' | 'semester'>[],
): Set<string> {
  const pending = new Set(profile.pendingSubjects);
  const done = new Set(profile.approvedSubjects);
  for (const s of pensum) if (s.semester < profile.semester && !pending.has(s.code)) done.add(s.code);
  return done;
}
