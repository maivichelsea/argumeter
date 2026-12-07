import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { repository } from '../../data/repository';
import { DAYS, DAY_NAMES, type Day } from '../../data/types';
import { Icon } from '../../components/Icon';
import { Logo, LogoMark } from '../../components/Logo';
import { ResetButton } from '../../components/ResetButton';
import { BottomSheet, Button, IconButton, Modal, Segmented, Tag } from '../../components/ui';
import { useIsMobile } from '../../lib/useMediaQuery';
import { decodeShared, encodeShared, slotSummary, useStore, type SharedState, type WeekFilter } from '../../store/useStore';
import { ExportModal } from '../export/ExportModal';
import { buildGuideData } from '../export/guideData';
import { clashesFor, findGroup } from './conflicts';
import { GenerateModal } from './GenerateModal';
import { GroupPanel } from './GroupPanel';
import { SubjectList } from './SubjectList';
import { useMySubjects, semesterLabel } from './useMySubjects';
import { blocksFromGroup, DayAgenda, WeekGrid, type Block } from './WeekGrid';
import './schedule.css';

const FILTER_OPTIONS: { value: WeekFilter; label: string }[] = [
  { value: 'manana', label: 'Mañana' },
  { value: 'tarde', label: 'Tarde' },
  { value: 'noche', label: 'Noche' },
  { value: 'all', label: 'Todas' },
];

export default function SchedulePage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const store = useStore();
  const { profile, profileDone, weekFilter, setWeekFilter, assign, applyPicks, undo, redo, past, future } = store;
  const my = useMySubjects();
  const { list, blocked, activePicks, conflicts, pickedCount, pickedCredits, lookup, colorOf } = my;

  const [shared, setShared] = useState<SharedState | null>(() =>
    window.location.hash.startsWith('#s=') ? decodeShared(window.location.hash.slice(3)) : null,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const location = useLocation();
  const [toast, setToast] = useState<string | null>(() => (location.state as { toast?: string } | null)?.toast ?? null);
  const [tab, setTab] = useState<'week' | 'subjects'>('week');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [day, setDay] = useState<Day>(() => {
    const todayIdx = new Date().getDay(); // 0 = domingo
    return DAYS[Math.min(Math.max(todayIdx - 1, 0), 5)];
  });

  // Enlace compartido: si no hay horario propio se importa directo; si lo hay, se pregunta.
  useEffect(() => {
    if (!shared) return;
    if (!Object.keys(useStore.getState().schedule.picks).length) {
      useStore.getState().importShared(shared);
      setShared(null);
    }
    history.replaceState(null, '', window.location.pathname);
  }, [shared]);

  // Un cupo de electiva cambia de código al elegir la electiva: se sigue encontrando por el cupo.
  const current = useMemo(
    () => list.find((m) => m.code === selected || m.slot?.code === selected) ?? list[0] ?? null,
    [list, selected],
  );

  // El aviso que llega desde el formulario se muestra una sola vez (no al recargar).
  useEffect(() => {
    if ((location.state as { toast?: string } | null)?.toast) history.replaceState({ ...history.state, usr: null }, '');
  }, [location.state]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Atajos de teclado: Ctrl+Z / Ctrl+Shift+Z
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea')) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const blocks = useMemo(() => {
    const out: Block[] = [];
    for (const m of list) {
      const g = findGroup(m.subject, activePicks[m.code]);
      if (!g) continue;
      out.push(
        ...blocksFromGroup(m.code, m.subject.name, g, m.color, {
          conflict: conflicts.has(m.code),
          dimmed: !!hover && current?.code === m.code && hover !== g.number,
          selected: !isMobile && current?.code === m.code,
        }),
      );
    }
    if (hover && current) {
      const g = findGroup(current.subject, hover);
      if (g && activePicks[current.code] !== hover) {
        const clash = clashesFor(current.code, g, activePicks, lookup).length > 0;
        out.push(...blocksFromGroup(current.code, current.subject.name, g, current.color, { preview: clash ? 'conflict' : 'ok' }));
      }
    }
    return out;
  }, [list, activePicks, conflicts, hover, current, lookup, isMobile]);

  const guide = useMemo(
    () =>
      buildGuideData({
        period: repository.period,
        semester: profile.semester,
        list,
        picks: activePicks,
        conflicts,
        lookup,
        colorOf,
      }),
    [profile.semester, list, activePicks, conflicts, lookup, colorOf],
  );

  const onAssign = useCallback(
    (code: string, group: string) => {
      assign(code, group);
      setHover(null);
      if (isMobile) {
        setSheetOpen(false);
        const g = findGroup(lookup(code), group);
        if (g?.sessions[0]) setDay(g.sessions[0].day);
        setTab('week');
      }
    },
    [assign, isMobile, lookup],
  );

  const openSubject = (code: string) => {
    setSelected(code);
    setHover(null);
    if (isMobile) setSheetOpen(true);
  };

  const share = async () => {
    const url = `${window.location.origin}${import.meta.env.BASE_URL}horario#s=${encodeShared(useStore.getState())}`;
    try {
      if (navigator.share && isMobile) {
        await navigator.share({ title: 'Mi horario 2027-1 · Argumeter', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast('Enlace copiado. Quien lo abra verá tu horario.');
    } catch {
      setToast('No se pudo copiar el enlace.');
    }
  };

  if (!profileDone && list.length === 0 && !shared) return <Navigate to="/empezar" replace />;

  const total = list.length;
  const conflictCount = conflicts.size;
  const profileLabel = [profile.semester ? semesterLabel(profile.semester) : null, slotSummary(profile.timeSlots)].filter(Boolean).join(' · ');
  const status =
    conflictCount === 0 ? (
      <Tag tone="ok">
        <Icon name="check" size={13} strokeWidth={2.4} /> Sin cruces
      </Tag>
    ) : (
      <Tag tone="danger">
        <Icon name="alert" size={13} /> {conflictCount} {conflictCount === 1 ? 'materia con cruce' : 'materias con cruce'}
      </Tag>
    );
  const progress = (
    <span className="progress-text tnum">
      {pickedCount} de {total} {total === 1 ? 'materia' : 'materias'}
      {pickedCredits > 0 && <span className="muted"> · {pickedCredits} créditos</span>}
    </span>
  );
  const dataNotice = repository.sourcePeriod && repository.sourcePeriod !== repository.period && (
    <p className="data-notice">
      <Icon name="alert" size={14} />
      <span>
        Horarios de referencia (reporte {repository.sourcePeriod}) mientras se publica la oferta {repository.period}.
      </span>
    </p>
  );
  const toolbar = (
    <>
      <IconButton label="Deshacer (Ctrl+Z)" onClick={undo} disabled={!past.length}>
        <Icon name="undo" />
      </IconButton>
      <IconButton label="Rehacer (Ctrl+Shift+Z)" onClick={redo} disabled={!future.length}>
        <Icon name="redo" />
      </IconButton>
      <IconButton label="Compartir horario por enlace" onClick={share}>
        <Icon name="share" />
      </IconButton>
    </>
  );

  const sharedModal = (
    <Modal
      open={!!shared}
      onClose={() => setShared(null)}
      title="¿Abrir el horario compartido?"
      subtitle="Reemplazará tu horario y tus respuestas actuales en este dispositivo."
      footer={
        <>
          <Button variant="secondary" onClick={() => setShared(null)}>
            Conservar el mío
          </Button>
          <Button
            onClick={() => {
              if (shared) useStore.getState().importShared(shared);
              setShared(null);
            }}
          >
            Abrir compartido
          </Button>
        </>
      }
    >
      <p className="muted">Puedes volver a armar el tuyo cuando quieras desde el formulario.</p>
    </Modal>
  );

  const modals = (
    <>
      <ExportModal open={exporting} onClose={() => setExporting(false)} data={guide} fullScreen={isMobile} />
      <GenerateModal
        open={generating}
        onClose={() => setGenerating(false)}
        list={list}
        picks={activePicks}
        slots={profile.timeSlots}
        lookup={lookup}
        onApply={applyPicks}
      />
      {sharedModal}
      <div className={`toast ${toast ? 'is-visible' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </>
  );

  // ───────────────────────── Móvil ─────────────────────────
  if (isMobile) {
    const dayDots = (d: Day) =>
      list.filter((m) => {
        const g = findGroup(m.subject, activePicks[m.code]);
        return g?.sessions.some((s) => s.day === d);
      });
    return (
      <div className="sched-m">
        <header className="sched-m__head">
          <Link to="/" className="sched-m__logo" aria-label="Argumeter, ir al inicio">
            <LogoMark size={26} />
          </Link>
          <div className="sched-m__title">
            <h1>Mi horario {repository.period}</h1>
            <button type="button" className="profile-link" onClick={() => navigate('/empezar')}>
              {profileLabel || 'Completar perfil'}
            </button>
          </div>
          <IconButton label="Exportar guía en PDF" variant="solid" onClick={() => setExporting(true)}>
            <Icon name="download" />
          </IconButton>
        </header>
        <div className="sched-m__strip">
          {progress}
          {status}
        </div>

        <main className="sched-m__main" id="contenido">
          {tab === 'week' ? (
            <>
              <div className="days" role="tablist" aria-label="Día de la semana">
                {DAYS.map((d) => {
                  const dots = dayDots(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      role="tab"
                      aria-selected={d === day}
                      aria-label={`${DAY_NAMES[d]}, ${dots.length} ${dots.length === 1 ? 'clase' : 'clases'}`}
                      className={`days__btn ${d === day ? 'is-active' : ''}`}
                      onClick={() => setDay(d)}
                    >
                      <span>{d}</span>
                      <span className="days__dots">
                        {dots.slice(0, 4).map((m) => (
                          <span key={m.code} className={`dot c${m.color}`} />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
              <h2 className="sched-m__dayname">{DAY_NAMES[day]}</h2>
              <DayAgenda day={day} blocks={blocks} onSelect={openSubject} />
            </>
          ) : (
            <>
              <div className="sched-m__tools">
                <Button variant="secondary" size="sm" onClick={() => setGenerating(true)}>
                  <Icon name="sparkles" size={16} /> Sugerir horario
                </Button>
                <div className="sched-m__icons">{toolbar}</div>
              </div>
              <SubjectList list={list} blocked={blocked} picks={activePicks} conflicts={conflicts} selected={null} onSelect={openSubject} variant="cards" />
              {dataNotice}
              <ResetButton className="reset-btn" />
            </>
          )}
        </main>

        <nav className="tabbar" aria-label="Secciones">
          <button type="button" className={tab === 'week' ? 'is-active' : ''} aria-current={tab === 'week' ? 'page' : undefined} onClick={() => setTab('week')}>
            <Icon name="calendar" size={20} />
            Semana
          </button>
          <button type="button" className={tab === 'subjects' ? 'is-active' : ''} aria-current={tab === 'subjects' ? 'page' : undefined} onClick={() => setTab('subjects')}>
            <Icon name="list" size={20} />
            Materias
          </button>
        </nav>

        {current && (
          <BottomSheet
            open={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title={
              <span className={`sheet-title c${current.color}`}>
                <span className="dot" /> {current.subject.name}
              </span>
            }
          >
            <GroupPanel item={current} picks={activePicks} slots={profile.timeSlots} lookup={lookup} onAssign={onAssign} hideHeader />
          </BottomSheet>
        )}
        {modals}
      </div>
    );
  }

  // ───────────────────────── Escritorio ─────────────────────────
  return (
    <div className="sched">
      <a href="#contenido" className="skip-link">
        Saltar al horario
      </a>
      <header className="topbar">
        <div className="topbar__left">
          <Link to="/" aria-label="Argumeter, ir al inicio">
            <Logo size={26} />
          </Link>
          <span className="topbar__sep" aria-hidden="true">
            /
          </span>
          <h1 className="topbar__title">Mi horario {repository.period}</h1>
          <button type="button" className="profile-chip" onClick={() => navigate('/empezar')} title="Editar mis respuestas">
            <Icon name="user" size={14} />
            {profileLabel || 'Completar perfil'}
          </button>
        </div>
        <div className="topbar__right">
          {progress}
          {status}
          <span className="topbar__divider" aria-hidden="true" />
          {toolbar}
          <Button variant="secondary" size="sm" onClick={() => setGenerating(true)}>
            <Icon name="sparkles" size={16} /> Sugerir horario
          </Button>
          <Button size="sm" onClick={() => setExporting(true)}>
            <Icon name="download" size={16} /> Exportar PDF
          </Button>
        </div>
      </header>

      <div className="sched__cols">
        <aside className="sched__left" aria-label="Mis materias">
          <h2 className="col-title">Mis materias</h2>
          <SubjectList list={list} blocked={blocked} picks={activePicks} conflicts={conflicts} selected={current?.code ?? null} onSelect={openSubject} />
          {dataNotice}
          <ResetButton className="reset-btn" />
        </aside>

        <main className="sched__center" id="contenido" tabIndex={-1}>
          <div className="sched__center-head">
            <h2 className="col-title">Semana</h2>
            <Segmented label="Resaltar franja" size="sm" value={weekFilter} onChange={setWeekFilter} options={FILTER_OPTIONS} />
          </div>
          <WeekGrid blocks={blocks} filter={weekFilter} onSelect={openSubject} />
        </main>

        <aside className="sched__right" aria-label="Grupos de la materia seleccionada">
          {current ? (
            <GroupPanel
              key={current.code}
              item={current}
              picks={activePicks}
              slots={profile.timeSlots}
              lookup={lookup}
              onAssign={onAssign}
              onHover={setHover}
            />
          ) : (
            <p className="muted">Selecciona una materia para ver sus grupos.</p>
          )}
        </aside>
      </div>
      {modals}
    </div>
  );
}
