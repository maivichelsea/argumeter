/**
 * Convierte el PDF "Reporte de Horarios por Pensum" en src/data/subjects-<período>.json
 *
 * Uso:
 *   npm run parse-report -- data/raw/reporte-2026-1.pdf
 *   npm run parse-report -- data/raw/reporte-2027-1.pdf --period 2027-1 --out src/data/subjects-2027-1.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parsePages, summarize, type TextItem } from './report-parser';
import type { PensumFile } from '../src/data/types';

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}

async function main() {
  const input = process.argv.slice(2).find((a) => !a.startsWith('--') && a.endsWith('.pdf'));
  if (!input) {
    console.error('Indica la ruta del PDF. Ej.: npm run parse-report -- data/raw/reporte-2026-1.pdf');
    process.exit(1);
  }
  const period = arg('period', '2027-1')!;
  const out = arg('out', `src/data/subjects-${period}.json`)!;

  const data = new Uint8Array(fs.readFileSync(input));
  const doc = await getDocument({ data, verbosity: 0 }).promise;
  const pages: TextItem[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    pages.push(
      tc.items
        .filter((it): it is Extract<typeof it, { str: string }> => 'str' in it)
        .map((it) => ({ x: it.transform[4], y: it.transform[5], width: it.width, str: it.str })),
    );
  }

  const { subjects, warnings } = parsePages(pages);

  // Usar los nombres con tildes del pénsum cuando el código coincide.
  const pensum: PensumFile = JSON.parse(fs.readFileSync('src/data/pensum-derecho.json', 'utf8'));
  const pensumByCode = new Map(pensum.semestres.flatMap((s) => s.materias.map((m) => [m.codigo, { ...m, semestre: s.semestre }])));
  for (const s of subjects) {
    const p = pensumByCode.get(s.code);
    if (p) {
      s.name = p.nombre;
      s.semester = p.semestre;
      s.credits = p.creditos;
      s.prerequisites = p.prerrequisitos;
    }
  }

  const file = {
    period,
    source: path.basename(input),
    generatedAt: new Date().toISOString(),
    subjects,
  };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(file, null, 1) + '\n');

  console.log(summarize(subjects));
  const totalGroups = subjects.reduce((n, s) => n + s.groups.length, 0);
  const missing = [...pensumByCode.keys()].filter((c) => !subjects.some((s) => s.code === c));
  console.log(`\n${doc.numPages} páginas · ${subjects.length} materias · ${totalGroups} grupos`);
  console.log(`Electivas: ${subjects.filter((s) => s.isElective).length}`);
  if (missing.length) console.log(`Del pénsum sin grupos en el reporte: ${missing.join(', ')}`);
  if (warnings.length) {
    console.log(`\n${warnings.length} avisos:`);
    for (const w of warnings.slice(0, 30)) console.log(`  pág. ${w.page}: ${w.message}`);
  }
  console.log(`\nEscrito en ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
