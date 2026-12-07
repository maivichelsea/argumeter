import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DAYS } from '../../data/types';
import { layoutLanes } from '../../lib/lanes';
import { fmtRange, toMin } from '../../lib/time';
import type { GuideData } from './guideData';

/** Colores por materia (fondo, texto) en RGB, en el mismo orden que la interfaz. */
const PALETTE: [string, string][] = [
  ['#FAEBDD', '#8A4B0F'],
  ['#FAF1F5', '#8A2F5E'],
  ['#F6F3F9', '#5E3F7A'],
  ['#E7F3F8', '#1F5A7A'],
  ['#F4EEEE', '#6B4A3A'],
  ['#EDF3EC', '#2F6043'],
  ['#FBF3DB', '#6E5210'],
  ['#F1F1EF', '#5F5E5B'],
];

const TEXT = '#37352F';
const TEXT2 = '#787774';
const LINE = '#E9E9E7';

const M = 20; // margen 2 cm

export function buildGuidePdf(data: GuideData): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  // Encabezado
  const header = () => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(TEXT);
    doc.text('Argumeter', M, M + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(TEXT2);
    doc.text(`Guía de matrícula · ${data.period}`, W - M, M + 2, { align: 'right' });
    doc.setDrawColor(TEXT);
    doc.setLineWidth(0.9);
    doc.line(M, M + 6, W - M, M + 6);
  };
  header();

  let y = M + 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(TEXT);
  doc.text('Mi horario', M, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(TEXT2);
  doc.text(data.subtitle, M, y);
  y += 8;

  if (data.missing.length || data.conflictCount) {
    doc.setFillColor('#FBF3DB');
    const lines: string[] = [];
    if (data.missing.length) lines.push(`Sin grupo elegido: ${data.missing.join(', ')}.`);
    if (data.conflictCount) lines.push(`${data.conflictCount} ${data.conflictCount === 1 ? 'materia tiene' : 'materias tienen'} cruce de horario.`);
    const wrapped = doc.splitTextToSize(lines.join(' '), W - 2 * M - 8);
    const h = wrapped.length * 4.6 + 5;
    doc.roundedRect(M, y, W - 2 * M, h, 2, 2, 'F');
    doc.setFontSize(9.5);
    doc.setTextColor('#6E5210');
    doc.text(wrapped, M + 4, y + 5.6);
    y += h + 6;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, top: M + 14, bottom: M },
    head: [['', 'Materia', 'Grupo', 'Horario', 'Docente']],
    body: data.rows.map((r) => [
      '',
      `${r.name}\n${r.code}${r.credits ? ` · ${r.credits} créditos` : ''}`,
      r.group,
      r.sessions.length ? r.sessions.map((s) => `${s.day} ${fmtRange(s)}${s.room ? ` · ${s.room}` : ''}`).join('\n') : 'Sin horario registrado',
      r.teacher ?? 'Por confirmar',
    ]),
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 10,
      textColor: TEXT,
      cellPadding: { top: 3.2, bottom: 3.2, left: 2.5, right: 2.5 },
      valign: 'middle',
      lineColor: LINE,
    },
    headStyles: { fontStyle: 'bold', fontSize: 8.5, textColor: TEXT2, cellPadding: { top: 2, bottom: 2, left: 2.5, right: 2.5 } },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 66 },
      2: { cellWidth: 18, fontStyle: 'bold', fontSize: 15, halign: 'center' },
      3: { cellWidth: 44 },
      4: { textColor: TEXT2, fontSize: 9 },
    },
    didParseCell: (hook) => {
      if (hook.section === 'body') hook.cell.styles.lineWidth = { bottom: 0.2 };
      if (hook.section === 'head') hook.cell.styles.lineWidth = { bottom: 0.4 };
      if (hook.section === 'head' && hook.column.index === 2) hook.cell.styles.halign = 'center';
    },
    didDrawCell: (hook) => {
      if (hook.section === 'body' && hook.column.index === 0) {
        const s = 4.2;
        doc.setDrawColor(TEXT);
        doc.setLineWidth(0.35);
        doc.roundedRect(hook.cell.x + 2.2, hook.cell.y + hook.cell.height / 2 - s / 2, s, s, 0.8, 0.8, 'S');
      }
    },
    willDrawPage: (hook) => {
      if (hook.pageNumber > 1) header();
    },
  });

  // Semana en miniatura
  const tableEnd = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const withSessions = data.rows.filter((r) => r.sessions.length);
  if (withSessions.length) {
    const all = withSessions.flatMap((r) => r.sessions);
    const start = Math.floor(Math.min(...all.map((s) => toMin(s.start))) / 60) * 60;
    const end = Math.ceil(Math.max(...all.map((s) => toMin(s.end))) / 60) * 60;
    const usedDays = DAYS.filter((d, i) => i < 5 || all.some((s) => s.day === d));
    const desiredH = Math.min(110, Math.max(56, ((end - start) / 60) * 9));
    let gy = tableEnd + 14;
    // Cabe en la misma página si quedan al menos 36 mm; si no, va en una página nueva.
    const available = H - M - 10 - (gy + 12);
    let gridH = Math.min(desiredH, available);
    if (gridH < 36) {
      doc.addPage();
      header();
      gy = M + 20;
      gridH = desiredH;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(TEXT);
    doc.text('Mi semana', M, gy);
    gy += 6;
    const left = M + 10;
    const colW = (W - M - left) / usedDays.length;
    const top = gy + 6;
    const yOf = (min: number) => top + ((min - start) / (end - start)) * gridH;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(TEXT2);
    usedDays.forEach((d, i) => doc.text(d, left + colW * i + colW / 2, gy + 3, { align: 'center' }));
    doc.setDrawColor(LINE);
    doc.setLineWidth(0.2);
    doc.setFont('helvetica', 'normal');
    for (let m = start; m <= end; m += 60) {
      doc.line(left, yOf(m), W - M, yOf(m));
      doc.text(`${m / 60}:00`, left - 2, yOf(m) + 1, { align: 'right' });
    }
    for (let i = 0; i <= usedDays.length; i++) doc.line(left + colW * i, top, left + colW * i, top + gridH);

    const items = withSessions.flatMap((r) => r.sessions.map((session) => ({ r, session })));
    for (const d of usedDays) {
      for (const { r, session: s, lane, lanes } of layoutLanes(items.filter((i) => i.session.day === d))) {
        const [bg, fg] = PALETTE[r.color % 8];
        const laneW = (colW - 1.6) / lanes;
        const x = left + colW * usedDays.indexOf(d) + 0.8 + laneW * lane;
        const w = laneW - (lanes > 1 ? 0.6 : 0);
        const y1 = yOf(toMin(s.start)) + 0.5;
        const h = yOf(toMin(s.end)) - y1 - 0.5;
        doc.setFillColor(bg);
        doc.roundedRect(x, y1, w, h, 1.2, 1.2, 'F');
        if (r.conflict) {
          doc.setDrawColor('#E06C66');
          doc.setLineWidth(0.5);
          doc.roundedRect(x, y1, w, h, 1.2, 1.2, 'S');
        }
        doc.setTextColor(fg);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(lanes > 1 ? 6 : 6.8);
        const name = doc.splitTextToSize(r.name, w - 3).slice(0, h > 12 ? 2 : 1);
        doc.text(name, x + 1.5, y1 + 3.2);
        if (h > 9) {
          doc.setFont('helvetica', 'normal');
          doc.text(doc.splitTextToSize(`G${r.group} · ${fmtRange(s)}`, w - 3)[0], x + 1.5, y1 + 3.2 + name.length * 2.9);
        }
      }
    }
    doc.setLineWidth(0.2);
  }

  // Pie de página
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(TEXT2);
    doc.text(`Generado con Argumeter · ${data.date}`, M, H - M / 2);
    if (pages > 1) doc.text(`${p} / ${pages}`, W - M, H - M / 2, { align: 'right' });
  }
  return doc;
}

export const GUIDE_FILENAME = 'guia-matricula-2027-1.pdf';

export function downloadGuidePdf(data: GuideData) {
  buildGuidePdf(data).save(GUIDE_FILENAME);
}
