import { useMemo } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Modal, Tag } from '../../components/ui';
import type { TimeSlot } from '../../data/types';
import { DAYS } from '../../data/types';
import { fmtRange } from '../../lib/time';
import { findGroup, generateSchedules, type Lookup, type Picks } from './conflicts';
import type { MySubject } from './useMySubjects';

interface Props {
  open: boolean;
  onClose: () => void;
  list: MySubject[];
  picks: Picks;
  slots: TimeSlot[];
  lookup: Lookup;
  onApply: (picks: Picks) => void;
}

const fmtGaps = (min: number) => (min === 0 ? 'Sin huecos' : min < 60 ? `${min} min de huecos` : `${(min / 60).toLocaleString('es-CO', { maximumFractionDigits: 1 })} h de huecos`);

export function GenerateModal({ open, onClose, list, picks, slots, lookup, onApply }: Props) {
  const results = useMemo(() => {
    if (!open) return [];
    const codes = list.filter((m) => !(m.slot && m.slot.code === m.subject.code)).map((m) => m.code);
    return generateSchedules(codes, lookup, slots, { limit: 3 });
  }, [open, list, slots, lookup]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Horarios sugeridos"
      subtitle="Combinaciones sin cruces que respetan tu franja: menos clases fuera de ella, menos días y menos huecos."
    >
      {results.length === 0 ? (
        <div className="notice">
          <Icon name="alert" size={16} />
          <span>No encontramos una combinación sin cruces con todas tus materias. Prueba quitando alguna materia o ampliando tu franja.</span>
        </div>
      ) : (
        <ol className="gen">
          {results.map((r, i) => {
            const changed = Object.keys(r.picks).filter((c) => picks[c] !== r.picks[c]).length;
            return (
              <li key={i} className="gen__item">
                <div className="gen__head">
                  <h3>Opción {i + 1}</h3>
                  <div className="gen__tags">
                    <Tag tone={r.score.offSlot ? 'neutral' : 'ok'}>{r.score.offSlot ? `${r.score.offSlot} fuera de franja` : 'Todo en tu franja'}</Tag>
                    <Tag>{r.score.days} días</Tag>
                    <Tag>{fmtGaps(r.score.gaps)}</Tag>
                  </div>
                </div>
                <ul className="gen__rows">
                  {Object.entries(r.picks)
                    .map(([code, g]) => ({ m: list.find((x) => x.code === code)!, g: findGroup(lookup(code), g)! }))
                    .sort((a, b) => DAYS.indexOf(a.g.sessions[0].day) - DAYS.indexOf(b.g.sessions[0].day))
                    .map(({ m, g }) => (
                      <li key={m.code} className={`c${m.color}`}>
                        <span className="dot" />
                        <span className="gen__name">{m.subject.name}</span>
                        <span className="gen__meta tnum">
                          G{g.number} · {g.sessions.map((s) => `${s.day} ${fmtRange(s)}`).join(' + ')}
                        </span>
                      </li>
                    ))}
                </ul>
                <Button
                  size="sm"
                  variant={i === 0 ? 'primary' : 'secondary'}
                  onClick={() => {
                    onApply(r.picks);
                    onClose();
                  }}
                >
                  {changed ? `Usar esta opción (${changed} ${changed === 1 ? 'cambio' : 'cambios'})` : 'Ya es tu horario'}
                </Button>
              </li>
            );
          })}
        </ol>
      )}
    </Modal>
  );
}
