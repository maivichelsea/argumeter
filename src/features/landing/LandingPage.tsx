import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { repository } from '../../data/repository';
import { DAY_NAMES } from '../../data/types';
import { SEED_SUBJECTS } from '../../data/seed';
import { Icon, type IconName } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { ButtonAnchor, ButtonLink, IconButton } from '../../components/ui';
import { fmtRange } from '../../lib/time';
import { useStore } from '../../store/useStore';
import { GuidePreview } from '../export/GuidePreview';
import { buildGuideData } from '../export/guideData';
import { findConflicts } from '../schedule/conflicts';
import { DesktopDemo, MobileDemo } from './Demo';
import './landing.css';
import './demo.css';

const NAV = [
  { href: '#materias', label: 'Materias 2027' },
  { href: '#guia', label: 'Guía en PDF' },
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#funciones', label: 'Funciones' },
];

const STEPS = [
  { title: 'Elige tu semestre', text: 'Te mostramos solo las materias de 2027 que te corresponden.' },
  { title: 'Marca tus materias', text: 'Selecciona las que vas a cursar, también pendientes y adelantadas, y mira todos sus grupos.' },
  { title: 'Arma tu semana', text: 'Elige un grupo con un toque, revisa los cruces y ajusta hasta que el horario te funcione.' },
  { title: 'Exporta tu guía', text: 'Descarga un PDF con cada materia y su grupo. En la matrícula solo tienes que seguirlo.' },
];

const FEATURES: { icon: IconName; title: string; text: string; color: number }[] = [
  { icon: 'sun', title: 'Mañana, tarde o noche', text: 'Dinos en qué franja prefieres estudiar y verás primero los grupos que encajan.', color: 0 },
  { icon: 'user', title: 'El docente de cada grupo', text: 'Cuando el docente esté confirmado, verás su nombre para elegir por profesor y no solo por hora.', color: 2 },
  { icon: 'layers', title: 'Todas las opciones juntas', text: 'Cada materia con todos sus grupos en un solo lugar, listos para comparar.', color: 3 },
  { icon: 'bolt', title: 'Cruces al instante', text: 'Si un grupo choca con otra materia, lo verás marcado antes de elegirlo.', color: 1 },
];

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const profileDone = useStore((s) => s.profileDone);
  const start = profileDone ? '/horario' : '/empezar';
  const startLabel = profileDone ? 'Ir a mi horario' : 'Armar mi horario';

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const intro = repository.get('65110');
  const guideSample = useMemo(() => {
    const byCode = new Map(SEED_SUBJECTS.map((s) => [s.code, s]));
    const lookup = (c: string) => byCode.get(c);
    const picks = { '65110': '4', '52150': '6', '63131': '2', '65164': '5', '65112': '3', '65111': '4' };
    const list = SEED_SUBJECTS.filter((s) => s.code in picks).map((s, i) => ({
      code: s.code,
      subject: { ...s, inPensum: true, isElectiveSlot: false, electiveCategories: [] },
      section: 'current' as const,
      color: i,
    }));
    return buildGuideData({
      period: repository.period,
      semester: 1,
      list,
      picks,
      conflicts: findConflicts(picks, lookup),
      lookup,
      colorOf: () => 0,
    });
  }, []);

  return (
    <div className="landing">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header className="nav">
        <div className="nav__inner">
          <Link to="/" className="nav__logo" aria-label="Argumeter, inicio">
            <Logo />
          </Link>
          <nav className="nav__links" aria-label="Secciones">
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </nav>
          <ButtonLink to={start} size="sm" className="nav__cta">
            {startLabel}
          </ButtonLink>
          <IconButton
            label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            className="nav__menu-btn"
            aria-expanded={menuOpen}
            aria-controls="menu-movil"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Icon name={menuOpen ? 'x' : 'menu'} size={22} />
          </IconButton>
        </div>
        <div id="menu-movil" className={`nav__panel ${menuOpen ? 'is-open' : ''}`} hidden={!menuOpen}>
          {NAV.map((n) => (
            <a key={n.href} href={n.href} onClick={() => setMenuOpen(false)}>
              {n.label}
              <Icon name="arrowRight" size={16} />
            </a>
          ))}
          <ButtonLink to={start} block onClick={() => setMenuOpen(false)}>
            {startLabel}
          </ButtonLink>
        </div>
      </header>

      <main id="contenido">
        <section className="hero">
          <div className="hero__copy">
            <span className="eyebrow">Derecho · Universidad del Atlántico</span>
            <h1>Tu horario 2027, armado a tu medida.</h1>
            <p>
              Consulta las materias de Derecho disponibles para 2027, compara sus grupos y arma un horario que se ajuste a tus
              necesidades, con el nombre del docente cuando esté disponible.
            </p>
            <div className="hero__ctas">
              <ButtonLink to={start}>
                {startLabel} <Icon name="arrowRight" size={17} />
              </ButtonLink>
              <ButtonAnchor href="#como-funciona" variant="secondary">
                Ver cómo funciona
              </ButtonAnchor>
            </div>
          </div>
          <div className="hero__demo">
            <div className="only-desktop">
              <DesktopDemo />
            </div>
            <div className="only-mobile">
              <MobileDemo />
            </div>
          </div>
        </section>

        <section id="materias" className="section">
          <div className="section__grid">
            <div>
              <span className="eyebrow">Materias 2027</span>
              <h2>Todas las materias de Derecho, con sus grupos a la vista.</h2>
              <p className="section__lead">
                Busca una materia y mira cada grupo disponible: el día, la hora y, cuando ya esté confirmado, el docente que la
                dicta.
              </p>
            </div>
            {intro && (
              <div className="subject-card c0">
                <div className="subject-card__head">
                  <span className="dot" />
                  <h3>{intro.name}</h3>
                  <span className="tag">1.er semestre</span>
                </div>
                <table className="subject-card__table">
                  <thead>
                    <tr>
                      <th scope="col">Grupo</th>
                      <th scope="col">Día</th>
                      <th scope="col">Hora</th>
                      <th scope="col">Docente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {intro.groups.map((g) =>
                      g.sessions.map((s, i) => (
                        <tr key={`${g.number}-${i}`}>
                          <td className="strong">{g.number}</td>
                          <td>{DAY_NAMES[s.day]}</td>
                          <td className="tnum">{fmtRange(s)}</td>
                          <td className="muted">{g.teacher ?? 'Por confirmar'}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        <section id="como-funciona" className="section section--soft">
          <span className="eyebrow">Cómo funciona</span>
          <h2>Cuatro pasos y llegas a la matrícula con todo listo.</h2>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step__n tnum">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="funciones" className="section">
          <span className="eyebrow">Funciones</span>
          <h2>Tú decides qué pesa más: la hora o el profe.</h2>
          <ul className="features">
            {FEATURES.map((f) => (
              <li key={f.title} className={`feature c${f.color}`}>
                <span className="feature__icon">
                  <Icon name={f.icon} size={22} />
                </span>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="guia" className="section section--soft">
          <div className="section__grid section__grid--guide">
            <div>
              <span className="eyebrow">Guía de matrícula</span>
              <h2>Exporta tu horario en PDF y matricula sin dudas.</h2>
              <p className="section__lead">
                Descarga una guía con cada materia y el grupo que debes inscribir. En la matrícula solo tienes que leerla y
                seleccionar, uno por uno.
              </p>
              <ButtonLink to={start} className="section__cta">
                <Icon name="download" size={17} /> Exportar mi guía en PDF
              </ButtonLink>
            </div>
            <div className="guide-sample">
              <GuidePreview data={guideSample} compact />
            </div>
          </div>
        </section>

        <section className="closing">
          <h2>Llega a la matrícula con tu horario listo.</h2>
          <p>Exporta tu guía en PDF y en la matrícula solo tendrás que seguirla, materia por materia y grupo por grupo.</p>
          <Link to={start} className="btn btn--light">
            {startLabel} <Icon name="arrowRight" size={17} />
          </Link>
        </section>
      </main>

      <footer className="footer">
        <Logo size={22} />
        <p>Argumeter · Materias de Derecho 2027 · Universidad del Atlántico</p>
      </footer>
    </div>
  );
}
