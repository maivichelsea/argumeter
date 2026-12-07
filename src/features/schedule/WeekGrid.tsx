import type { CSSProperties } from 'react';
import { DAYS, DAY_NAMES, type Day, type Group, type Session } from '../../data/types';
import { fmtRange, SLOT_RANGE, toMin } from '../../lib/time';
import type { WeekFilter } from '../../store/useStore';
import { layoutLanes, type Laned } from '../../lib/lanes';

export const GRID_START = 6 * 60;
export const GRID_END = 21 * 60;

export interface Block {
  key: string;
  code: string;
  name: string;
  group: string;
  session: Session;
  color: number;
  conflict?: boolean;
  dimmed?: boolean;
  preview?: 'ok' | 'conflict';
  selected?: boolean;
}

const pct = (min: number, start = GRID_START, end = GRID_END) => ((min - start) / (end - start)) * 100;

export function blockStyle(b: Laned<Block>, start = GRID_START, end = GRID_END): CSSProperties {
  const top = pct(Math.max(toMin(b.session.start), start), start, end);
  const bottom = pct(Math.min(toMin(b.session.end), end), start, end);
  return {
    top: `${top}%`,
    height: `${bottom - top}%`,
    left: `calc(${(b.lane / b.lanes) * 100}% + 2px)`,
    width: `calc(${100 / b.lanes}% - 4px)`,
  };
}

export function blocksFromGroup(code: string, name: string, group: Group, color: number, extra: Partial<Block> = {}): Block[] {
  return group.sessions.map((session, i) => ({
    key: `${code}-${group.number}-${i}${extra.preview ? '-p' : ''}`,
    code,
    name,
    group: group.number,
    session,
    color,
    ...extra,
  }));
}

interface WeekGridProps {
  blocks: Block[];
  filter: WeekFilter;
  onSelect: (code: string) => void;
  days?: Day[];
}

export function WeekGrid({ blocks, filter, onSelect, days = DAYS }: WeekGridProps) {
  const hours: number[] = [];
  for (let h = GRID_START / 60; h <= GRID_END / 60; h++) hours.push(h);
  const rows = (GRID_END - GRID_START) / 30;
  const band = filter !== 'all' ? SLOT_RANGE[filter] : null;

  return (
    <div className="week" style={{ '--rows': rows, '--days': days.length } as CSSProperties}>
      <div className="week__head" aria-hidden="true">
        <span />
        {days.map((d) => (
          <span key={d} className="week__day">
            {d}
          </span>
        ))}
      </div>
      <div className="week__body">
        <div className="week__hours" aria-hidden="true">
          {hours.map((h) => (
            <span key={h} className="week__hour tnum" style={{ top: `${pct(h * 60)}%` }}>
              {h}:00
            </span>
          ))}
        </div>
        <div className="week__cols">
          {band && (
            <div
              className="week__band"
              aria-hidden="true"
              style={{ top: `${pct(band[0])}%`, height: `${pct(Math.min(band[1], GRID_END)) - pct(band[0])}%` }}
            />
          )}
          {days.map((d) => {
            const dayBlocks = layoutLanes(blocks.filter((b) => b.session.day === d));
            return (
              <div key={d} className="week__col" role="group" aria-label={DAY_NAMES[d]}>
                {dayBlocks.map((b) => (
                  <BlockView key={b.key} block={b} onSelect={onSelect} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function BlockView({ block: b, onSelect, style }: { block: Laned<Block>; onSelect: (code: string) => void; style?: CSSProperties }) {
  const cls = [
    'block',
    `c${b.color}`,
    b.conflict && 'is-conflict',
    b.dimmed && 'is-dimmed',
    b.preview && `is-preview is-preview--${b.preview}`,
    b.selected && 'is-selected',
  ]
    .filter(Boolean)
    .join(' ');
  const short = toMin(b.session.end) - toMin(b.session.start) <= 60;
  if (b.preview) {
    return (
      <div className={cls} style={style ?? blockStyle(b)} aria-hidden="true">
        <span className="block__name">{b.name}</span>
        <span className="block__meta tnum">
          {fmtRange(b.session)} · G{b.group}
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      className={cls}
      style={style ?? blockStyle(b)}
      onClick={() => onSelect(b.code)}
      aria-label={`${b.name}, grupo ${b.group}, ${DAY_NAMES[b.session.day]} ${fmtRange(b.session)}${b.conflict ? ', con cruce' : ''}`}
    >
      <span className="block__name">{b.name}</span>
      {!short && (
        <span className="block__meta tnum">
          {fmtRange(b.session)} · Grupo {b.group}
        </span>
      )}
    </button>
  );
}

// ───────────── Agenda de un día (móvil) ─────────────

const HOUR_PX = 40;

export function DayAgenda({ day, blocks, onSelect }: { day: Day; blocks: Block[]; onSelect: (code: string) => void }) {
  const dayBlocks = layoutLanes(blocks.filter((b) => b.session.day === day));
  if (!dayBlocks.length) {
    return (
      <div className="agenda-empty">
        <p>No tienes clases este día.</p>
      </div>
    );
  }
  const first = Math.min(...dayBlocks.map((b) => toMin(b.session.start)));
  const last = Math.max(...dayBlocks.map((b) => toMin(b.session.end)));
  const start = Math.max(GRID_START, Math.floor(first / 60) * 60 - 60);
  const end = Math.min(GRID_END, Math.ceil(last / 60) * 60 + 60);
  const hours: number[] = [];
  for (let h = start / 60; h <= end / 60; h++) hours.push(h);

  return (
    <div className="agenda" style={{ height: ((end - start) / 60) * HOUR_PX }} role="group" aria-label={DAY_NAMES[day]}>
      {hours.map((h) => (
        <div key={h} className="agenda__hour" style={{ top: ((h * 60 - start) / 60) * HOUR_PX }}>
          <span className="tnum">{h}:00</span>
        </div>
      ))}
      <div className="agenda__track">
        {dayBlocks.map((b) => (
          <BlockView key={b.key} block={b} onSelect={onSelect} style={blockStyle(b, start, end)} />
        ))}
      </div>
    </div>
  );
}
