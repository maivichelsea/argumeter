import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { LogoMark } from '../../components/Logo';
import { Icon } from '../../components/Icon';
import { useReducedMotion } from '../../lib/useMediaQuery';

/**
 * Demo animada de la app (bucle de 8 s). Se dibuja sobre un lienzo de tamaño fijo
 * y se escala para ocupar el ancho disponible, así las posiciones de la animación
 * son exactas. Con prefers-reduced-motion se muestra el estado final, sin animación.
 */

const W = 1000;
const H = 560;
const HOUR = 64;
const WEEK_TOP = 88;
const DAY_X = 256;
const DAY_W = 89.6;

const at = (day: number, start: number, end: number): CSSProperties => ({
  left: DAY_X + day * DAY_W + 3,
  top: WEEK_TOP + (start - 6) * HOUR + 1,
  width: DAY_W - 6,
  height: (end - start) * HOUR - 2,
});

const EXISTING = [
  { name: 'Historia de las Doctrinas Económicas', time: '10:30 – 12:30', g: 6, day: 0, s: 10.5, e: 12.5, c: 6 },
  { name: 'Sociología', time: '6:30 – 8:30', g: 2, day: 1, s: 6.5, e: 8.5, c: 3 },
  { name: 'Lectura y Escritura Crítica', time: '8:30 – 10:30', g: 5, day: 1, s: 8.5, e: 10.5, c: 5 },
  { name: 'Derecho Romano', time: '6:30 – 8:30', g: 3, day: 2, s: 6.5, e: 8.5, c: 2 },
  { name: 'Derecho Civil Personas', time: '6:30 – 9:30', g: 4, day: 3, s: 6.5, e: 9.5, c: 1 },
];

const SUBJECTS = [
  { name: 'Introducción al Derecho', c: 0, state: 'Elige un grupo', todo: true },
  { name: 'Derecho Civil Personas', c: 1, state: 'Grupo 4 · Jue 6:30 – 9:30' },
  { name: 'Derecho Romano', c: 2, state: 'Grupo 3 · Mié 6:30 – 8:30' },
  { name: 'Sociología', c: 3, state: 'Grupo 2 · Mar 6:30 – 8:30' },
  { name: 'Lectura y Escritura Crítica', c: 5, state: 'Grupo 5 · Mar 8:30 – 10:30' },
  { name: 'Historia de las Doctrinas Económicas', c: 6, state: 'Grupo 6 · Lun 10:30 – 12:30' },
];

const GROUPS = [
  { n: 4, when: 'Lunes 6:30 – 9:30', tag: 'Disponible', tone: 'ok' },
  { n: 1, when: 'Lunes 8:30 – 11:30', tag: 'Cruce', tone: 'danger', clash: 'Historia de las Doctrinas Económicas' },
  { n: 2, when: 'Jueves 6:30 – 9:30', tag: 'Cruce', tone: 'danger', clash: 'Derecho Civil Personas' },
  { n: 5, when: 'Viernes 15:30 – 18:30', tag: 'Tarde', tone: 'neutral' },
];

function useScale(base: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setK(entry.contentRect.width / base));
    ro.observe(el);
    return () => ro.disconnect();
  }, [base]);
  return { ref, k };
}

export function DesktopDemo() {
  const reduced = useReducedMotion();
  const { ref, k } = useScale(W);
  return (
    <div ref={ref} className="demo-frame" style={{ height: H * k }} aria-hidden="true">
      <div className={`demo ${reduced ? 'is-static' : ''}`} style={{ width: W, height: H, transform: `scale(${k})` }}>
        <div className="demo__bar">
          <span className="demo__lights">
            <i />
            <i />
            <i />
          </span>
          <span className="demo__crumb">
            <LogoMark size={18} /> Argumeter <span>/</span> Mi horario 2027-1
          </span>
          <span className="demo__seg">
            <b className="on">Mañana</b>
            <b>Tarde</b>
            <b>Noche</b>
          </span>
          <span className="tag tag--ok">
            <Icon name="check" size={12} strokeWidth={2.6} /> Sin cruces
          </span>
          <span className="demo__export">
            <Icon name="download" size={14} /> Exportar PDF
          </span>
        </div>

        <div className="demo__left">
          <p className="demo__label">Primer semestre</p>
          {SUBJECTS.map((s, i) => (
            <div key={s.name} className={`demo__row c${s.c} ${i === 0 ? 'is-active' : ''}`}>
              <span className="dot" />
              <span>
                <b>{s.name}</b>
                {s.todo ? (
                  <>
                    <em className="todo demo-swap-a">{s.state}</em>
                    <em className="demo-swap-b">Grupo 4 · Lun 6:30 – 9:30</em>
                  </>
                ) : (
                  <em>{s.state}</em>
                )}
              </span>
            </div>
          ))}
        </div>

        <div className="demo__days" style={{ left: DAY_X, width: DAY_W * 5 }}>
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        {Array.from({ length: 8 }, (_, i) => (
          <span key={i} className="demo__hour" style={{ top: WEEK_TOP + i * HOUR - 7 }}>
            {6 + i}:00
          </span>
        ))}
        <div className="demo__grid" style={{ left: DAY_X, top: WEEK_TOP, width: DAY_W * 5, height: HOUR * 7 }} />
        {EXISTING.map((b) => (
          <div key={b.name} className={`demo__block c${b.c}`} style={at(b.day, b.s, b.e)}>
            <b>{b.name}</b>
            <span>
              {b.time} · G{b.g}
            </span>
          </div>
        ))}
        <div className="demo__drop" style={at(0, 6.5, 9.5)} />
        <div className="demo__block demo__final c0" style={at(0, 6.5, 9.5)}>
          <b>Introducción al Derecho</b>
          <span>6:30 – 9:30 · G4</span>
        </div>

        <div className="demo__right">
          <h4>Introducción al Derecho</h4>
          <p>6 grupos disponibles</p>
          {GROUPS.map((g, i) => (
            <div key={g.n} className={`demo__card ${i === 0 ? 'demo__card--target' : ''}`}>
              <span className="demo__card-top">
                <b>Grupo {g.n}</b>
                {i === 0 ? (
                  <>
                    <span className="tag tag--ok demo-swap-a">Disponible</span>
                    <span className="tag tag--dark demo-swap-b">En tu horario</span>
                  </>
                ) : (
                  <span className={`tag tag--${g.tone}`}>{g.tag}</span>
                )}
              </span>
              <span>{g.when}</span>
              {g.clash ? <span className="demo__clash">Se cruza con {g.clash}</span> : <i>Docente por confirmar</i>}
            </div>
          ))}
        </div>

        <div className="demo__ghost">
          <b>Introducción al Derecho</b>
          <span>Grupo 4 · Lun 6:30 – 9:30</span>
        </div>
        <div className="demo__cursor">
          <svg width="22" height="22" viewBox="0 0 24 24">
            <path d="M5 3l14 8-6 1.6L10 19z" fill="#37352F" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span className="demo__click" />
        </div>
      </div>
    </div>
  );
}

const MW = 340;
const MH = 620;
const M_HOUR = 40;

export function MobileDemo() {
  const reduced = useReducedMotion();
  const { ref, k } = useScale(MW);
  return (
    <div ref={ref} className="demo-frame demo-frame--m" style={{ height: MH * Math.min(k, 1.1) }} aria-hidden="true">
      <div className={`mdemo ${reduced ? 'is-static' : ''}`} style={{ width: MW, height: MH, transform: `scale(${Math.min(k, 1.1)})` }}>
        <div className="mdemo__head">
          <LogoMark size={20} />
          <span>
            <b>Mi horario 2027-1</b>
            <em>1.er semestre · Mañana</em>
          </span>
        </div>
        <div className="mdemo__days">
          {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d, i) => (
            <span key={d} className={i === 0 ? 'on' : ''}>
              {d}
            </span>
          ))}
        </div>
        <div className="mdemo__agenda">
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} className="mdemo__hour" style={{ top: i * M_HOUR }}>
              <em>{6 + i}:00</em>
            </span>
          ))}
          <div className="mdemo__block c6" style={{ top: 4.5 * M_HOUR, height: 2 * M_HOUR - 2 }}>
            <b>Historia de las Doctrinas Económicas</b>
            <span>10:30 – 12:30 · Grupo 6</span>
          </div>
          <div className="mdemo__block mdemo__final c0" style={{ top: 0.5 * M_HOUR, height: 3 * M_HOUR - 2 }}>
            <b>Introducción al Derecho</b>
            <span>6:30 – 9:30 · Grupo 4</span>
          </div>
        </div>
        <div className="mdemo__sheet">
          <b className="mdemo__sheet-title">Introducción al Derecho</b>
          {GROUPS.slice(0, 3).map((g, i) => (
            <div key={g.n} className={`mdemo__card ${i === 0 ? 'mdemo__card--target' : ''}`}>
              <span>
                <b>Grupo {g.n}</b>
                <em>{g.when}</em>
              </span>
              {i === 0 ? (
                <>
                  <span className="tag tag--ok demo-swap-a">Disponible</span>
                  <span className="tag tag--dark demo-swap-b">En tu horario</span>
                </>
              ) : (
                <span className={`tag tag--${g.tone}`}>{g.tag}</span>
              )}
            </div>
          ))}
          <span className="mdemo__tap" />
        </div>
      </div>
    </div>
  );
}
