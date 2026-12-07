import { useMemo, useState } from 'react';
import { repository } from '../../data/repository';
import { Icon } from '../../components/Icon';
import { Modal, Tag } from '../../components/ui';
import { fmtRange } from '../../lib/time';
import { useStore } from '../../store/useStore';
import { findGroup, type Picks } from './conflicts';
import { completedSubjects, pendingPrerequisites } from './prerequisites';
import type { BlockedSubject, MySubject } from './useMySubjects';
import { semesterLabel } from './useMySubjects';

export type RowState = { tone: 'ok' | 'todo' | 'danger' | 'muted'; text: string };

export function rowState(item: MySubject, picks: Picks, conflicts: Map<string, string[]>): RowState {
  const { subject, slot } = item;
  if (slot && slot.code === subject.code) return { tone: 'todo', text: 'Elige una electiva' };
  if (subject.groups.length === 0) return { tone: 'muted', text: 'Sin grupos publicados' };
  const g = findGroup(subject, picks[subject.code]);
  if (!g) return { tone: 'todo', text: 'Elige un grupo' };
  const clash = conflicts.get(subject.code);
  if (clash?.length) return { tone: 'danger', text: `Se cruza con ${clash.map((c) => repository.name(c)).join(', ')}` };
  const first = g.sessions[0];
  const extra = g.sessions.length > 1 ? ` +${g.sessions.length - 1}` : '';
  return { tone: 'ok', text: first ? `Grupo ${g.number} · ${first.day} ${fmtRange(first)}${extra}` : `Grupo ${g.number} · Sin horario registrado` };
}

interface SubjectListProps {
  list: MySubject[];
  blocked?: BlockedSubject[];
  picks: Picks;
  conflicts: Map<string, string[]>;
  selected: string | null;
  onSelect: (code: string) => void;
  variant?: 'side' | 'cards';
}

export function SubjectList({ list, blocked = [], picks, conflicts, selected, onSelect, variant = 'side' }: SubjectListProps) {
  const [adding, setAdding] = useState(false);
  const current = list.filter((m) => m.section === 'current');
  const other = list.filter((m) => m.section === 'other');

  const section = (title: string, items: MySubject[]) =>
    items.length > 0 && (
      <section className="slist__section">
        <h3 className="slist__label">{title}</h3>
        <ul className="slist__items">
          {items.map((m) => {
            const st = rowState(m, picks, conflicts);
            return (
              <li key={m.code}>
                <button
                  type="button"
                  className={`srow srow--${variant} c${m.color} ${selected === m.code ? 'is-active' : ''}`}
                  aria-current={selected === m.code ? 'true' : undefined}
                  onClick={() => onSelect(m.code)}
                >
                  <span className="dot" />
                  <span className="srow__text">
                    <span className="srow__name">{m.subject.name}</span>
                    <span className={`srow__state srow__state--${st.tone} tnum`}>{st.text}</span>
                  </span>
                  {m.origin && variant === 'cards' && <Tag>{m.origin}</Tag>}
                  {variant === 'cards' && <Icon name="arrowRight" size={16} className="srow__chev" />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    );

  return (
    <div className={`slist slist--${variant}`}>
      {section('Semestre actual', current)}
      {section('Pendientes y adelantadas', other)}
      {blocked.length > 0 && (
        <section className="slist__section">
          <h3 className="slist__label">No disponibles por prerrequisito</h3>
          <ul className="slist__items">
            {blocked.map((b) => (
              <li key={b.subject.code} className={`srow srow--${variant} srow--blocked`}>
                <Icon name="lock" size={14} className="srow__lock" />
                <span className="srow__text">
                  <span className="srow__name">{b.subject.name}</span>
                  <span className="srow__state">
                    Requiere {b.blockedBy.map((c) => repository.name(c)).join(', ')} (pendiente)
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {list.length === 0 && blocked.length === 0 && <p className="slist__empty">Aún no tienes materias. Agrega una para empezar.</p>}
      <button type="button" className="slist__add" onClick={() => setAdding(true)}>
        <Icon name="plus" size={16} /> Agregar materia
      </button>
      <AddSubjectModal
        open={adding}
        onClose={() => setAdding(false)}
        mine={new Set(list.map((m) => m.code))}
        onAdded={(code) => {
          setAdding(false);
          onSelect(code);
        }}
      />
    </div>
  );
}

function AddSubjectModal({
  open,
  onClose,
  mine,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  mine: Set<string>;
  onAdded: (code: string) => void;
}) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'pensum' | 'electivas'>('pensum');
  const addExtra = useStore((s) => s.addExtra);
  const profile = useStore((s) => s.profile);
  const pending = profile.pendingSubjects;
  // Las que ya viste no se pueden volver a agregar.
  const completed = useMemo(
    () => completedSubjects(profile, repository.all().filter((s) => s.inPensum)),
    [profile],
  );
  const { results, hidden } = useMemo(() => {
    const matches = repository.search(q, 400).filter((s) => (filter === 'pensum' ? s.inPensum : !s.inPensum));
    const available = matches.filter((s) => !completed.has(s.code));
    return { results: available.slice(0, 60), hidden: matches.filter((s) => completed.has(s.code)) };
  }, [q, filter, completed]);

  return (
    <Modal open={open} onClose={onClose} title="Agregar materia" subtitle={`Materias de Derecho que puedes cursar en ${repository.period}`} size="md">
      <div className="search">
        <label className="search__box">
          <Icon name="search" size={17} />
          <span className="sr-only">Buscar materia</span>
          <input
            data-autofocus
            type="search"
            placeholder="Busca por nombre o código"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="search__tabs" role="tablist" aria-label="Tipo de materia">
          {(
            [
              ['pensum', 'Pénsum'],
              ['electivas', 'Electivas'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={filter === v} className={filter === v ? 'is-active' : ''} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <ul className="search__list">
          {results.map((s) => {
            const has = mine.has(s.code);
            const blockedBy = pendingPrerequisites(s, pending);
            return (
              <li key={s.code}>
                <button
                  type="button"
                  className="search__item"
                  disabled={has || blockedBy.length > 0}
                  onClick={() => {
                    addExtra(s.code);
                    onAdded(s.code);
                  }}
                >
                  <span className="search__name">{s.name}</span>
                  <span className="search__meta">
                    {s.code} · {s.inPensum ? semesterLabel(s.semester) : s.electiveCategories[0] ?? 'Electiva'} ·{' '}
                    {s.isElectiveSlot
                      ? 'Cupo de electiva'
                      : s.groups.length
                        ? `${s.groups.length} ${s.groups.length === 1 ? 'grupo' : 'grupos'}`
                        : 'Sin grupos publicados'}
                    {profile.droppedSubjects.includes(s.code) && ' · La habías quitado'}
                    {blockedBy.length > 0 && ` · Requiere ${blockedBy.map((c) => repository.name(c)).join(', ')} (pendiente)`}
                  </span>
                  {has ? <Tag tone="ok">Ya está</Tag> : blockedBy.length ? <Icon name="lock" size={16} /> : <Icon name="plus" size={16} />}
                </button>
              </li>
            );
          })}
          {results.length === 0 && (
            <li className="search__empty">
              {hidden.length > 0 && q.trim()
                ? `Ya viste ${hidden.length === 1 ? hidden[0].name : 'esas materias'}, así que no aparece${hidden.length === 1 ? '' : 'n'} aquí.`
                : `No encontramos materias con “${q}”.`}
            </li>
          )}
        </ul>
      </div>
    </Modal>
  );
}
