/**
 * Lógica pura del importador del "Reporte de Horarios por Pensum" (Academusoft).
 *
 * Trabaja sobre los fragmentos de texto posicionados de cada página
 * (x, y en puntos PDF, con y creciendo hacia arriba), tal como los entrega pdfjs.
 * El día de cada clase se deduce por la columna (Lunes…Sábado) cuyo centro
 * está más cerca del centro de la hora.
 */
import type { Day, Group, Session, Subject } from '../src/data/types';

export interface TextItem {
  x: number;
  y: number;
  width: number;
  str: string;
}

export interface ParsedSubject extends Subject {
  /** Categorías de electiva tal como vienen entre corchetes. */
  electiveCategories?: string[];
  /** Períodos del pénsum en los que aparece listada. */
  periods: number[];
}

export interface ParseWarning {
  page: number;
  message: string;
}

const DAY_WORDS: Record<string, Day | 'Dom'> = {
  lunes: 'Lun',
  martes: 'Mar',
  miercoles: 'Mié',
  jueves: 'Jue',
  viernes: 'Vie',
  sabado: 'Sáb',
  domingo: 'Dom',
};

const DAY_ORDER: (Day | 'Dom')[] = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const RE_SUBJECT = /^Per[ií]odo\s+(\d+)\s*:\s*(\d+)\s+(.+)$/;
const RE_GROUP = /^Grupo\s*:\s*(.+?)\s*(?:\((.+)\))?\s*$/;
const RE_TIME = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/;
const RE_DATE = /^\d{2}-\d{2}-\d{4}$/;

const strip = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const pad = (n: number) => String(n).padStart(2, '0');

/** "06:31" -> "06:30"; "08:01" -> "08:00". Deja intactas las horas ya redondas. */
export function normalizeStart(h: number, m: number): string {
  if (m % 30 === 1) m -= 1;
  return `${pad(h)}:${pad(m)}`;
}

export function normalizeEnd(h: number, m: number): string {
  if (m % 30 === 29) {
    // 09:29 -> 09:30
    m += 1;
    if (m === 60) {
      h += 1;
      m = 0;
    }
  }
  return `${pad(h)}:${pad(m)}`;
}

const SMALL_WORDS = new Set([
  'a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'u', 'y', 'sin', 'sobre',
]);
const ROMAN = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i;

/** "HISTORIA DEL ARTE ANTIGUO" -> "Historia del Arte Antiguo" */
export function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/(\s+|[(),:])/)
    .map((w, i) => {
      if (!w.trim() || /^[(),:]$/.test(w)) return w;
      if (ROMAN.test(w)) return w.toUpperCase();
      if (i > 0 && SMALL_WORDS.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join('');
}

interface PendingText {
  x: number; // centro
  y: number;
  str: string;
}

interface Ctx {
  subjects: Map<string, ParsedSubject>;
  warnings: ParseWarning[];
  subject: ParsedSubject | null;
  columns: Partial<Record<Day | 'Dom', number>>;
  group: Group | null;
  groupCampus?: string;
  pending: PendingText[];
}

function closestDay(columns: Ctx['columns'], cx: number): Day | 'Dom' | null {
  let best: Day | 'Dom' | null = null;
  let bestDist = Infinity;
  for (const d of DAY_ORDER) {
    const c = columns[d];
    if (c === undefined) continue;
    const dist = Math.abs(c - cx);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

function startSubject(ctx: Ctx, period: number, code: string, rawName: string) {
  let name = rawName.trim();
  let category: string | undefined;
  const m = name.match(/^(.*?)\s*\[(.+)\]\s*$/);
  if (m) {
    name = m[1].trim();
    category = m[2].trim();
  }
  let s = ctx.subjects.get(code);
  if (!s) {
    s = {
      code,
      name: titleCase(name),
      semester: period,
      isElective: !!category && /electiva/i.test(category),
      groups: [],
      periods: [],
    };
    ctx.subjects.set(code, s);
  }
  if (!s.periods.includes(period)) s.periods.push(period);
  s.semester = Math.min(s.semester, period);
  if (category) {
    s.isElective = s.isElective || /electiva/i.test(category);
    const cat = titleCase(category);
    s.electiveCategories ??= [];
    if (!s.electiveCategories.includes(cat)) s.electiveCategories.push(cat);
  }
  ctx.subject = s;
  ctx.group = null;
  ctx.pending = [];
}

function startGroup(ctx: Ctx, page: number, label: string, campus?: string) {
  if (!ctx.subject) {
    ctx.warnings.push({ page, message: `Grupo "${label}" sin materia` });
    return;
  }
  const number = label.trim();
  let g = ctx.subject.groups.find((x) => x.number === number);
  if (!g) {
    g = { number, sessions: [], teacher: null };
    ctx.subject.groups.push(g);
  }
  ctx.group = g;
  ctx.groupCampus = campus ? titleCase(campus) : undefined;
  ctx.pending = [];
}

function addSession(ctx: Ctx, page: number, item: TextItem, m: RegExpMatchArray) {
  if (!ctx.group || !ctx.subject) {
    ctx.warnings.push({ page, message: `Hora "${item.str}" fuera de un grupo` });
    return;
  }
  const cx = item.x + item.width / 2;
  const day = closestDay(ctx.columns, cx);
  if (!day) {
    ctx.warnings.push({ page, message: `Sin encabezado de días para ${ctx.subject.code}` });
    return;
  }
  // Textos de la misma columna, por encima de la hora: el más cercano es el salón,
  // los demás (de abajo hacia arriba) forman el docente.
  const above = ctx.pending
    .filter((p) => Math.abs(p.x - cx) < 32 && p.y > item.y)
    .sort((a, b) => a.y - b.y);
  ctx.pending = ctx.pending.filter((p) => !above.includes(p));
  const [roomItem, ...teacherItems] = above;
  const room = roomItem && roomItem.str !== 'NREF' ? roomItem.str : undefined;
  const teacherText = teacherItems
    .reverse()
    .map((t) => t.str)
    .join(' ')
    .trim();
  if (teacherText && teacherText !== 'NDOC' && teacherText !== 'SIHO') {
    const name = titleCase(teacherText);
    if (!ctx.group.teacher) ctx.group.teacher = name;
    else if (!ctx.group.teacher.includes(name)) ctx.group.teacher += ` / ${name}`;
  }

  if (day === 'Dom') {
    ctx.warnings.push({ page, message: `${ctx.subject.code} grupo ${ctx.group.number}: clase el domingo (omitida)` });
    return;
  }
  const session: Session = {
    day,
    start: normalizeStart(+m[1], +m[2]),
    end: normalizeEnd(+m[3], +m[4]),
  };
  if (room) session.room = room;
  if (ctx.groupCampus) session.campus = ctx.groupCampus;
  ctx.group.sessions.push(session);
}

export function parsePages(pages: TextItem[][]): { subjects: ParsedSubject[]; warnings: ParseWarning[] } {
  const ctx: Ctx = {
    subjects: new Map(),
    warnings: [],
    subject: null,
    columns: {},
    group: null,
    pending: [],
  };

  pages.forEach((items, idx) => {
    const page = idx + 1;
    ctx.group = null;
    ctx.pending = [];
    const sorted = [...items]
      .filter((i) => i.str.trim())
      .sort((a, b) => (Math.abs(b.y - a.y) > 2 ? b.y - a.y : a.x - b.x));

    for (const item of sorted) {
      const str = item.str.trim().replace(/\s+/g, ' ');
      let m: RegExpMatchArray | null;

      if ((m = str.match(RE_SUBJECT))) {
        startSubject(ctx, +m[1], m[2], m[3]);
        continue;
      }
      const dayKey = DAY_WORDS[strip(str)];
      if (dayKey) {
        ctx.columns[dayKey] = item.x + item.width / 2;
        continue;
      }
      if ((m = str.match(RE_GROUP))) {
        startGroup(ctx, page, m[1], m[2]);
        continue;
      }
      if ((m = str.match(RE_TIME))) {
        addSession(ctx, page, item, m);
        continue;
      }
      if (RE_DATE.test(str)) continue;
      if (ctx.group) ctx.pending.push({ x: item.x + item.width / 2, y: item.y, str });
    }
  });

  const subjects = [...ctx.subjects.values()].map(finalizeSubject);
  subjects.sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));
  return { subjects, warnings: ctx.warnings };
}

const dayIdx = (d: Day) => DAY_ORDER.indexOf(d);

/** Ordena sesiones y une clases consecutivas del mismo día (16:30–17:30 + 17:30–18:30). */
export function mergeSessions(sessions: Session[]): Session[] {
  const sorted = [...sessions].sort((a, b) => dayIdx(a.day) - dayIdx(b.day) || a.start.localeCompare(b.start));
  const out: Session[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    if (last && last.day === s.day && last.end === s.start && last.room === s.room) {
      last.end = s.end;
    } else if (last && last.day === s.day && last.start === s.start && last.end === s.end) {
      // duplicado exacto (p. ej. materia repetida en dos páginas)
    } else {
      out.push({ ...s });
    }
  }
  return out;
}

const groupSortKey = (n: string) => {
  const num = parseInt(n.replace(/\D/g, ''), 10);
  return [/virtual/i.test(n) ? 1 : 0, Number.isNaN(num) ? 9999 : num] as const;
};

function finalizeSubject(s: ParsedSubject): ParsedSubject {
  const groups = s.groups
    .map((g) => ({ ...g, sessions: mergeSessions(g.sessions) }))
    .sort((a, b) => {
      const ka = groupSortKey(a.number);
      const kb = groupSortKey(b.number);
      return ka[0] - kb[0] || ka[1] - kb[1];
    });
  const out: ParsedSubject = { ...s, groups, periods: [...s.periods].sort((a, b) => a - b) };
  if (!out.electiveCategories?.length) delete out.electiveCategories;
  return out;
}

/** Texto de resumen para revisar a ojo. */
export function summarize(subjects: ParsedSubject[]): string {
  const lines: string[] = [];
  const bySem = new Map<number, ParsedSubject[]>();
  for (const s of subjects) {
    const arr = bySem.get(s.semester) ?? [];
    arr.push(s);
    bySem.set(s.semester, arr);
  }
  for (const [sem, list] of [...bySem.entries()].sort((a, b) => a[0] - b[0])) {
    const core = list.filter((s) => !s.isElective);
    lines.push(`\nSemestre ${sem}: ${list.length} materias (${core.length} obligatorias, ${list.length - core.length} electivas)`);
    for (const s of core) {
      const groups = s.groups
        .map((g) => `${g.number}: ${g.sessions.map((x) => `${x.day} ${x.start}-${x.end}`).join(' + ')}`)
        .join(' · ');
      lines.push(`  ${s.code} ${s.name} — ${s.groups.length} grupos  [${groups}]`);
    }
  }
  return lines.join('\n');
}
