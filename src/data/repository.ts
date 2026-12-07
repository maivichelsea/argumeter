/**
 * Capa de datos aislada. Hoy lee archivos JSON del proyecto; mañana puede
 * reemplazarse por llamadas a una API sin tocar los componentes.
 */
import pensumJson from './pensum-derecho.json';
import subjectsJson from './subjects-2027-1.json';
import type { PensumFile, Subject, SubjectsFile } from './types';

const pensum = pensumJson as PensumFile;
type ReportSubject = Subject & { electiveCategories?: string[] };
const report = subjectsJson as unknown as Omit<SubjectsFile, 'subjects'> & { subjects: ReportSubject[] };

export const PERIOD = '2027-1' as const;

export interface CatalogSubject extends Subject {
  /** Pertenece al pénsum de Derecho 2020. */
  inPensum: boolean;
  /** Es un cupo de electiva de profundización del pénsum (sus grupos son otras materias). */
  isElectiveSlot: boolean;
  /** Categorías de electiva (p. ej. "Electiva de Contexto I"). */
  electiveCategories: string[];
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const reportByCode = new Map(report.subjects.map((s) => [s.code, s]));

const pensumSubjects: CatalogSubject[] = pensum.semestres.flatMap((sem) =>
  sem.materias.map((m) => {
    const r = reportByCode.get(m.codigo);
    const isSlot = /^electiva de profundizaci/i.test(norm(m.nombre));
    return {
      code: m.codigo,
      name: m.nombre,
      semester: sem.semestre,
      credits: m.creditos,
      prerequisites: m.prerrequisitos,
      isElective: isSlot,
      isElectiveSlot: isSlot && !r,
      inPensum: true,
      electiveCategories: [],
      groups: r?.groups ?? [],
    };
  }),
);

const pensumCodes = new Set(pensumSubjects.map((s) => s.code));

const electives: CatalogSubject[] = report.subjects
  .filter((s) => !pensumCodes.has(s.code))
  .map((s) => ({
    ...s,
    inPensum: false,
    isElectiveSlot: false,
    electiveCategories: s.electiveCategories ?? [],
  }));

const catalog: CatalogSubject[] = [...pensumSubjects, ...electives];
const byCode = new Map(catalog.map((s) => [s.code, s]));

export const repository = {
  period: PERIOD,
  /** Archivo del que salieron los horarios (para avisar si son de referencia). */
  source: report.source,
  sourcePeriod: report.source.match(/20\d\d-[12]/)?.[0] ?? null,
  programa: pensum.programa,
  universidad: pensum.universidad,

  all(): CatalogSubject[] {
    return catalog;
  },
  get(code: string): CatalogSubject | undefined {
    return byCode.get(code);
  },
  name(code: string): string {
    return byCode.get(code)?.name ?? code;
  },
  /** Materias del pénsum de un semestre. */
  pensumSemester(semester: number): CatalogSubject[] {
    return pensumSubjects.filter((s) => s.semester === semester);
  },
  totalPensumCredits(): number {
    return pensumSubjects.reduce((n, s) => n + (s.credits ?? 0), 0);
  },
  /** Opciones reales de un cupo de electiva de profundización. */
  electiveOptions(slotCode: string): CatalogSubject[] {
    const slot = byCode.get(slotCode);
    if (!slot?.isElectiveSlot) return [];
    const key = norm(slot.name);
    return electives.filter((e) => e.electiveCategories.some((c) => norm(c) === key));
  },
  /** Cupo al que pertenece una electiva de profundización, si aplica. */
  slotForElective(code: string): CatalogSubject | undefined {
    const e = byCode.get(code);
    if (!e) return undefined;
    const cats = e.electiveCategories.map(norm);
    return pensumSubjects.find((s) => s.isElectiveSlot && cats.includes(norm(s.name)));
  },
  search(query: string, limit = 40): CatalogSubject[] {
    const q = norm(query);
    if (!q) return catalog.slice(0, limit);
    return catalog
      .filter((s) => norm(`${s.name} ${s.code} ${s.electiveCategories.join(' ')}`).includes(q))
      .slice(0, limit);
  },
};

export type Repository = typeof repository;
