import { fmtRange } from '../../lib/time';
import './export.css';
import type { GuideData } from './guideData';

/** Vista previa en HTML de la hoja de la guía de matrícula. */
export function GuidePreview({ data, compact = false }: { data: GuideData; compact?: boolean }) {
  return (
    <article className={`sheet-paper ${compact ? 'sheet-paper--compact' : ''}`} aria-label="Vista previa de la guía de matrícula">
      <header className="sheet-paper__head">
        <strong>Argumeter</strong>
        <span>Guía de matrícula · {data.period}</span>
      </header>
      <h3 className="sheet-paper__title">Mi horario</h3>
      <p className="sheet-paper__sub">{data.subtitle}</p>
      {data.rows.length === 0 ? (
        <p className="sheet-paper__empty">Todavía no has elegido grupos.</p>
      ) : (
        <table className="sheet-paper__table">
          <thead>
            <tr>
              <th aria-label="Casilla" />
              <th>Materia</th>
              <th className="center">Grupo</th>
              <th>Horario</th>
              {!compact && <th>Docente</th>}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.code} className={r.conflict ? 'is-conflict' : ''}>
                <td>
                  <span className="box" aria-hidden="true" />
                </td>
                <td>
                  <span className="name">{r.name}</span>
                </td>
                <td className="center group tnum">{r.group}</td>
                <td className="tnum">
                  {r.sessions.length
                    ? r.sessions.map((s, i) => (
                        <span key={i} className="sess">
                          {s.day} {fmtRange(s)}
                        </span>
                      ))
                    : 'Sin horario'}
                </td>
                {!compact && <td className="muted">{r.teacher ?? 'Por confirmar'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <footer className="sheet-paper__foot">Generado con Argumeter · {data.date}</footer>
    </article>
  );
}
