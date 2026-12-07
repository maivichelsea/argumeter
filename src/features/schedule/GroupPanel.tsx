import { useState } from 'react';
import { repository } from '../../data/repository';
import type { TimeSlot } from '../../data/types';
import { DAY_NAMES } from '../../data/types';
import { Icon } from '../../components/Icon';
import { Button, Segmented, Tag } from '../../components/ui';
import { fmtRange, SLOT_LABEL } from '../../lib/time';
import { useStore } from '../../store/useStore';
import { describeGroups, sortGroupViews, type GroupView, type Picks, type SortMode } from './conflicts';
import type { MySubject } from './useMySubjects';
import { lookup as baseLookup } from './useMySubjects';

interface GroupPanelProps {
  item: MySubject;
  picks: Picks;
  slots: TimeSlot[];
  lookup: typeof baseLookup;
  onAssign: (code: string, group: string) => void;
  onHover?: (group: string | null) => void;
  /** Oculta el encabezado (cuando lo muestra la hoja inferior). */
  hideHeader?: boolean;
}

export function GroupPanel({ item, picks, slots, lookup, onAssign, onHover, hideHeader }: GroupPanelProps) {
  const [mode, setMode] = useState<SortMode>('horario');
  const unassign = useStore((s) => s.unassign);
  const removeSubject = useStore((s) => s.removeSubject);
  const chooseSlot = useStore((s) => s.chooseSlot);
  const { subject, slot } = item;

  const needsElective = slot && subject.code === slot.code;
  const views = needsElective ? [] : sortGroupViews(describeGroups(subject, picks, slots, lookup), mode);
  const withSchedule = subject.groups.filter((g) => g.sessions.length > 0).length;
  const chosen = picks[subject.code];

  return (
    <div className="gp">
      {!hideHeader && (
        <header className="gp__head">
          <div className={`gp__title c${item.color}`}>
            <span className="dot" />
            <h2>{subject.name}</h2>
          </div>
          <p className="gp__sub">
            <SubjectSubtitle item={item} count={subject.groups.length} />
          </p>
        </header>
      )}
      {hideHeader && (
        <p className="gp__sub gp__sub--sheet">
          <SubjectSubtitle item={item} count={subject.groups.length} />
        </p>
      )}

      {slot && !needsElective && (
        <div className="gp__slot">
          <span>
            Cupo: <strong>{slot.name}</strong>
          </span>
          <button type="button" className="link-btn" onClick={() => chooseSlot(slot.code, null)}>
            Cambiar electiva
          </button>
        </div>
      )}

      {needsElective ? (
        <ElectiveOptions slotCode={slot.code} onChoose={(code) => chooseSlot(slot.code, code)} />
      ) : subject.groups.length === 0 ? (
        <div className="notice notice--info">
          <Icon name="alert" size={16} />
          <span>Sin grupos publicados para este período. Revisa de nuevo cuando salga la oferta oficial.</span>
        </div>
      ) : (
        <>
          {withSchedule > 1 && (
            <Segmented
              label="Ordenar grupos"
              size="sm"
              className="gp__sort"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'horario', label: 'Por horario' },
                { value: 'docente', label: 'Por docente' },
              ]}
            />
          )}
          <ul className="gp__list" onMouseLeave={() => onHover?.(null)}>
            {views.map((v) => (
              <li key={v.group.number}>
                <GroupCard
                  view={v}
                  mode={mode}
                  onClick={() => onAssign(subject.code, v.group.number)}
                  onHover={onHover}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="gp__actions">
        {chosen && (
          <Button variant="secondary" size="sm" onClick={() => unassign(subject.code)}>
            <Icon name="x" size={15} /> Quitar del horario
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={() => removeSubject(subject.code)}>
          <Icon name="trash" size={15} /> {item.section === 'current' ? 'No la voy a matricular' : 'Quitar de mis materias'}
        </Button>
      </div>
    </div>
  );
}

function SubjectSubtitle({ item, count }: { item: MySubject; count: number }) {
  const { subject, slot } = item;
  if (slot && subject.code === slot.code) {
    const n = repository.electiveOptions(slot.code).length;
    return <>{n ? `${n} electivas para elegir` : 'Electiva por definir'}</>;
  }
  const parts = [count === 1 ? '1 grupo disponible' : `${count} grupos disponibles`];
  if (subject.credits) parts.push(`${subject.credits} créditos`);
  if (item.origin) parts.push(item.origin);
  return <>{parts.join(' · ')}</>;
}

function GroupCard({
  view,
  mode,
  onClick,
  onHover,
}: {
  view: GroupView;
  mode: SortMode;
  onClick: () => void;
  onHover?: (g: string | null) => void;
}) {
  const { group, status, clashes, offSlot } = view;
  const teacher = group.teacher ?? null;
  const teacherFirst = mode === 'docente';
  return (
    <button
      type="button"
      className={`gcard gcard--${status}`}
      aria-pressed={status === 'selected'}
      onClick={onClick}
      onMouseEnter={() => onHover?.(group.number)}
      onFocus={() => onHover?.(group.number)}
      onBlur={() => onHover?.(null)}
    >
      <span className="gcard__top">
        <span className="gcard__title">{teacherFirst ? teacher ?? 'Docente por confirmar' : `Grupo ${group.number}`}</span>
        <StatusTag view={view} />
      </span>
      {teacherFirst && <span className="gcard__line gcard__strong">Grupo {group.number}</span>}
      {group.sessions.length === 0 ? (
        <span className="gcard__line">Sin horario registrado</span>
      ) : (
        group.sessions.map((s, i) => (
          <span key={i} className="gcard__line tnum">
            <span className="gcard__day">{DAY_NAMES[s.day]}</span> {fmtRange(s)}
            {(s.room || s.campus) && <span className="gcard__room"> · {[s.room, s.campus].filter(Boolean).join(', ')}</span>}
          </span>
        ))
      )}
      {!teacherFirst && <span className={`gcard__line gcard__teacher ${teacher ? '' : 'is-tbd'}`}>{teacher ?? 'Docente por confirmar'}</span>}
      {status === 'conflict' && (
        <span className="gcard__clash">
          <Icon name="alert" size={14} /> Se cruza con {clashes.map((c) => repository.name(c)).join(', ')}
        </span>
      )}
      {status === 'selected' && clashes.length > 0 && (
        <span className="gcard__clash">
          <Icon name="alert" size={14} /> Se cruza con {clashes.map((c) => repository.name(c)).join(', ')}
        </span>
      )}
      {status === 'offslot' && offSlot && <span className="sr-only">Fuera de tu franja: {SLOT_LABEL[offSlot]}</span>}
    </button>
  );
}

function StatusTag({ view }: { view: GroupView }) {
  switch (view.status) {
    case 'selected':
      return <Tag tone="dark">En tu horario</Tag>;
    case 'available':
      return <Tag tone="ok">Disponible</Tag>;
    case 'offslot':
      return <Tag>{SLOT_LABEL[view.offSlot ?? 'tarde']}</Tag>;
    case 'conflict':
      return <Tag tone="danger">Cruce</Tag>;
  }
}

function ElectiveOptions({ slotCode, onChoose }: { slotCode: string; onChoose: (code: string) => void }) {
  const options = repository.electiveOptions(slotCode);
  if (!options.length) {
    return (
      <div className="notice notice--info">
        <Icon name="alert" size={16} />
        <span>Sin grupos publicados para este cupo de electiva.</span>
      </div>
    );
  }
  return (
    <>
      <p className="gp__hint">Elige cuál electiva vas a cursar en este cupo:</p>
      <ul className="gp__list">
        {options.map((o) => (
          <li key={o.code}>
            <button type="button" className="gcard" onClick={() => onChoose(o.code)}>
              <span className="gcard__top">
                <span className="gcard__title">{o.name}</span>
                <Tag>{o.groups.length === 1 ? '1 grupo' : `${o.groups.length} grupos`}</Tag>
              </span>
              {o.groups.slice(0, 3).map((g) => (
                <span key={g.number} className="gcard__line tnum">
                  Grupo {g.number} · {g.sessions.map((s) => `${s.day} ${fmtRange(s)}`).join(' + ') || 'Sin horario'}
                </span>
              ))}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
