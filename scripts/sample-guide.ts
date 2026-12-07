/** Genera un PDF de ejemplo de la guía para revisarlo sin abrir la app: npx tsx scripts/sample-guide.ts salida.pdf */
import fs from 'node:fs';
import { SEED_SUBJECTS } from '../src/data/seed';
import { buildGuideData } from '../src/features/export/guideData';
import { buildGuidePdf } from '../src/features/export/pdf';
import { findConflicts } from '../src/features/schedule/conflicts';

const byCode = new Map(SEED_SUBJECTS.map((s) => [s.code, s]));
const lookup = (c: string) => byCode.get(c);
const picks = { '65110': '4', '52150': '6', '63131': '2', '65164': '5', '65112': '3', '65111': '4', '63130': '1' };
const list = SEED_SUBJECTS.map((s, i) => ({ code: s.code, subject: { ...s, inPensum: true, isElectiveSlot: false, electiveCategories: [] }, section: 'current' as const, color: i }));
const data = buildGuideData({ period: '2027-1', semester: 1, list, picks, conflicts: findConflicts(picks, lookup), lookup, colorOf: (c) => list.findIndex((m) => m.code === c) });
fs.writeFileSync(process.argv[2] ?? 'guia-ejemplo.pdf', Buffer.from(buildGuidePdf(data).output('arraybuffer')));
console.log('ok', data.subtitle);
