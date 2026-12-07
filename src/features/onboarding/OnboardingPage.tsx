import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { repository } from '../../data/repository';
import type { TimeSlot } from '../../data/types';
import { Icon, type IconName } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { ResetButton } from '../../components/ResetButton';
import { Button, Chip } from '../../components/ui';
import { slotSummary, useStore, type StartMode } from '../../store/useStore';
import { SEMESTER_NAMES, useMySubjects } from '../schedule/useMySubjects';
import { generateSchedules } from '../schedule/conflicts';
import { pendingPrerequisites } from '../schedule/prerequisites';
import './onboarding.css';

const TOTAL = 6;
/** Pasos del formulario. */
const S = { semester: 1, slots: 2, approved: 3, pending: 4, advance: 5, start: 6, summary: 7 } as const;

const SLOT_OPTIONS: { value: TimeSlot; label: string; hint: string; icon: IconName; color: number }[] = [
  { value: 'manana', label: 'Mañana', hint: '6:00 a. m. – 12:00 m.', icon: 'sun', color: 0 },
  { value: 'tarde', label: 'Tarde', hint: '12:00 m. – 6:00 p. m.', icon: 'sunset', color: 1 },
  { value: 'noche', label: 'Noche', hint: 'Desde las 6:00 p. m.', icon: 'moon', color: 2 },
  { value: 'any', label: 'Sin preferencia', hint: 'Muéstrame todos los grupos', icon: 'any', color: 7 },
];

const ordinalShort = (n: number) => `${n}.º`;

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { profile, answers, profileDone, updateProfile, setAnswers, finishProfile } = useStore();
  const [step, setStep] = useState<number>(profileDone ? S.summary : S.semester);
  const [dir, setDir] = useState<1 | -1>(1);
  const sem = profile.semester;

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    window.scrollTo({ top: 0 });
  };

  const valid = (() => {
    switch (step) {
      case S.semester:
        return sem > 0;
      case S.slots:
        return profile.timeSlots.length > 0;
      case S.approved:
        return answers.approvedAnswered && (!profile.hasApproved || profile.approvedSubjects.length > 0);
      case S.pending:
        return sem === 1 || (answers.pendingAnswered && (!profile.hasPending || profile.pendingSubjects.length > 0));
      case S.advance:
        return sem === 10 || (answers.advanceAnswered && (!profile.wantsAdvance || profile.advanceSubjects.length > 0));
      case S.start:
        return answers.startMode !== null;
      default:
        return true;
    }
  })();

  const next = () => {
    if (!valid) return;
    if (step === S.pending && sem === 1) updateProfile({ hasPending: false, pendingSemesters: [], pendingSubjects: [] });
    if (step === S.advance && sem === 10) updateProfile({ wantsAdvance: false, advanceSubjects: [] });
    if (step === TOTAL) finishProfile();
    go(step + 1);
  };

  const chooseSemester = (n: number) => {
    // Al cambiar de semestre se limpian las materias que ya no aplican.
    const validPending = new Set(repository.all().filter((s) => s.inPensum && s.semester < n).map((s) => s.code));
    const validAdvance = new Set(repository.pensumSemester(n + 1).map((s) => s.code));
    const pendingSubjects = profile.pendingSubjects.filter((c) => validPending.has(c));
    const current = new Set(repository.pensumSemester(n).map((s) => s.code));
    const approvedSubjects = profile.approvedSubjects.filter((c) => current.has(c));
    updateProfile({
      semester: n,
      approvedSubjects,
      droppedSubjects: n === profile.semester ? profile.droppedSubjects : [],
      hasApproved: profile.hasApproved && approvedSubjects.length > 0,
      pendingSemesters: profile.pendingSemesters.filter((s) => s < n),
      pendingSubjects,
      hasPending: n > 1 && profile.hasPending,
      advanceSubjects: profile.advanceSubjects.filter((c) => validAdvance.has(c)),
    });
  };

  const toggleSlot = (v: TimeSlot) => {
    let slots = profile.timeSlots;
    if (v === 'any') slots = slots.includes('any') ? [] : ['any'];
    else {
      slots = slots.filter((s) => s !== 'any');
      slots = slots.includes(v) ? slots.filter((s) => s !== v) : [...slots, v];
      const order: TimeSlot[] = ['manana', 'tarde', 'noche'];
      slots.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    updateProfile({ timeSlots: slots });
  };

  const isSummary = step > TOTAL;
  const progress = isSummary ? 100 : ((step - 1) / TOTAL) * 100 + 100 / TOTAL / 2;

  return (
    <div className="ob">
      <header className="ob__top">
        <div className="ob__bar">
          <Link to="/" aria-label="Argumeter, ir al inicio" className="ob__logo">
            <Logo size={26} />
          </Link>
          <span className="ob__count tnum" aria-live="polite">
            {isSummary ? 'Resumen' : `Paso ${step} de ${TOTAL}`}
          </span>
          <Link to={profileDone ? '/horario' : '/'} className="ob__exit">
            Salir
          </Link>
        </div>
        <div
          className="ob__progress"
          role="progressbar"
          aria-label="Progreso del formulario"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <span style={{ width: `${progress}%` }} />
        </div>
      </header>

      <main className="ob__main" id="contenido">
        <div key={step} className={`ob__step ob__step--${dir === 1 ? 'fwd' : 'back'}`}>
          {step === S.semester && (
            <Question title="¿Qué semestre vas a cursar?" hint="Así te mostramos solo las materias que te corresponden.">
              <div className="ob__semesters" role="radiogroup" aria-label="Semestre">
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={sem === n}
                    className={`ob-card ob-card--sem ${sem === n ? 'is-selected' : ''}`}
                    onClick={() => chooseSemester(n)}
                  >
                    <span className="ob-card__big tnum">{ordinalShort(n)}</span>
                    <span className="ob-card__label">{SEMESTER_NAMES[n]}</span>
                  </button>
                ))}
              </div>
            </Question>
          )}

          {step === S.slots && (
            <Question
              title="¿En qué horario prefieres estudiar?"
              hint="Te mostraremos primero los grupos de esa franja. Puedes elegir más de una."
            >
              <div className="ob__slots" role="group" aria-label="Franjas horarias">
                {SLOT_OPTIONS.map((o) => {
                  const on = profile.timeSlots.includes(o.value);
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={on}
                      className={`ob-card ob-card--row c${o.color} ${on ? 'is-selected' : ''}`}
                      onClick={() => toggleSlot(o.value)}
                    >
                      <span className="ob-card__icon">
                        <Icon name={o.icon} size={22} />
                      </span>
                      <span className="ob-card__text">
                        <span className="ob-card__title">{o.label}</span>
                        <span className="ob-card__hint">{o.hint}</span>
                      </span>
                      <span className="ob-card__check" aria-hidden="true">
                        {on && <Icon name="check" size={14} strokeWidth={2.6} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Question>
          )}

          {step === S.approved && renderApproved()}
          {step === S.pending && renderPending()}
          {step === S.advance && renderAdvance()}
          {step === S.start && renderStart()}
          {isSummary && <Summary onEdit={go} onDone={(toast) => navigate('/horario', toast ? { state: { toast } } : undefined)} />}
        </div>
      </main>

      {!isSummary && (
        <footer className="ob__foot">
          <div className="ob__foot-inner">
            <Button variant="secondary" onClick={() => (step === 1 ? navigate('/') : go(step - 1))}>
              <Icon name="arrowLeft" size={17} /> Atrás
            </Button>
            <Button onClick={next} disabled={!valid}>
              {step === TOTAL ? 'Finalizar' : 'Continuar'} {step !== TOTAL && <Icon name="arrowRight" size={17} />}
            </Button>
          </div>
        </footer>
      )}
    </div>
  );

  function renderApproved() {
    const subjects = repository.pensumSemester(sem);
    const toggle = (code: string) => {
      const list = profile.approvedSubjects;
      updateProfile({ approvedSubjects: list.includes(code) ? list.filter((c) => c !== code) : [...list, code] });
    };
    return (
      <Question
        title="¿Ya cursaste alguna materia de este semestre?"
        hint="Por ejemplo, si la adelantaste antes o te la homologaron. No te la mostraremos al armar el horario."
      >
        <YesNo
          value={answers.approvedAnswered ? profile.hasApproved : null}
          no="No, las voy a ver todas"
          yes="Sí, ya vi algunas"
          onChange={(v) => {
            setAnswers({ approvedAnswered: true });
            updateProfile(v ? { hasApproved: true } : { hasApproved: false, approvedSubjects: [] });
          }}
        />
        {answers.approvedAnswered && profile.hasApproved && (
          <fieldset className="ob__group ob__reveal">
            <legend>Materias de {SEMESTER_NAMES[sem].toLowerCase()} semestre</legend>
            <p className="ob__help ob__help--top">Marca las que ya aprobaste.</p>
            {subjects.map((s) => (
              <Check
                key={s.code}
                checked={profile.approvedSubjects.includes(s.code)}
                onChange={() => toggle(s.code)}
                title={s.name}
                meta={`${s.credits} créditos`}
              />
            ))}
            {profile.approvedSubjects.length === 0 && <p className="ob__help">Marca al menos una materia para continuar.</p>}
            {profile.approvedSubjects.length === subjects.length && (
              <p className="ob__help">Marcaste todas: tu horario solo tendrá pendientes, adelantadas y las que agregues.</p>
            )}
          </fieldset>
        )}
      </Question>
    );
  }

  function renderPending() {
    if (sem === 1) {
      return (
        <Question title="¿Tienes materias pendientes de semestres anteriores?" hint="Cuenta las que perdiste o las que aún no has cursado.">
          <div className="notice notice--info">
            <Icon name="book" size={16} />
            <span>Vas a primer semestre, así que no aplica. Puedes continuar.</span>
          </div>
        </Question>
      );
    }
    const prevSemesters = Array.from({ length: sem - 1 }, (_, i) => i + 1);
    const toggleSem = (n: number) => {
      const on = profile.pendingSemesters.includes(n);
      const pendingSemesters = on ? profile.pendingSemesters.filter((s) => s !== n) : [...profile.pendingSemesters, n].sort((a, b) => a - b);
      const keep = new Set(pendingSemesters.flatMap((s) => repository.pensumSemester(s).map((m) => m.code)));
      updateProfile({ pendingSemesters, pendingSubjects: profile.pendingSubjects.filter((c) => keep.has(c)) });
    };
    const toggleSubject = (code: string) => {
      const list = profile.pendingSubjects;
      const pendingSubjects = list.includes(code) ? list.filter((c) => c !== code) : [...list, code];
      // Si algo pendiente es prerrequisito de una adelantada, quitarla.
      const blocked = new Set(pendingSubjects);
      const advanceSubjects = profile.advanceSubjects.filter((c) => !(repository.get(c)?.prerequisites ?? []).some((p) => blocked.has(p)));
      updateProfile({ pendingSubjects, advanceSubjects });
    };
    return (
      <Question title="¿Tienes materias pendientes de semestres anteriores?" hint="Cuenta las que perdiste o las que aún no has cursado.">
        <YesNo
          value={answers.pendingAnswered ? profile.hasPending : null}
          no="No, voy al día"
          yes="Sí, tengo materias pendientes"
          onChange={(v) => {
            setAnswers({ pendingAnswered: true });
            updateProfile(v ? { hasPending: true } : { hasPending: false, pendingSemesters: [], pendingSubjects: [] });
          }}
        />
        {answers.pendingAnswered && profile.hasPending && (
          <div className="ob__reveal">
            <h2 className="ob__subq">¿De qué semestres son?</h2>
            <div className="ob__chips">
              {prevSemesters.map((n) => (
                <Chip key={n} selected={profile.pendingSemesters.includes(n)} onClick={() => toggleSem(n)}>
                  {ordinalShort(n)} {SEMESTER_NAMES[n].toLowerCase()}
                </Chip>
              ))}
            </div>
            {profile.pendingSemesters.map((n) => (
              <fieldset key={n} className="ob__group">
                <legend>{SEMESTER_NAMES[n]} semestre</legend>
                {repository.pensumSemester(n).map((s) => (
                  <Check key={s.code} checked={profile.pendingSubjects.includes(s.code)} onChange={() => toggleSubject(s.code)} title={s.name} meta={`${s.credits} créditos`} />
                ))}
              </fieldset>
            ))}
            {profile.pendingSemesters.length > 0 && profile.pendingSubjects.length === 0 && (
              <p className="ob__help">Marca al menos una materia para continuar.</p>
            )}
            {profile.pendingSubjects.length > 0 && (
              <p className="ob__selected">
                <strong>{profile.pendingSubjects.length === 1 ? '1 pendiente:' : `${profile.pendingSubjects.length} pendientes:`}</strong>{' '}
                {profile.pendingSubjects.map((c) => repository.name(c)).join(', ')}
              </p>
            )}
          </div>
        )}
      </Question>
    );
  }

  function renderStart() {
    const options: { value: StartMode; title: string; hint: string; icon: IconName }[] = [
      { value: 'blank', title: 'Empezar de cero', hint: 'Tú eliges el grupo de cada materia.', icon: 'calendar' },
      {
        value: 'suggested',
        title: 'Ver un horario sugerido',
        hint: 'Lo armamos sin cruces y en tu franja. Luego puedes cambiar lo que quieras.',
        icon: 'sparkles',
      },
    ];
    return (
      <Question title="¿Cómo quieres empezar tu horario?" hint="Elijas lo que elijas, después puedes cambiar los grupos o pedir otras sugerencias.">
        <div className="ob__yesno" role="radiogroup" aria-label="Cómo empezar">
          {options.map((o) => {
            const on = answers.startMode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={on}
                className={`ob-card ob-card--row c${o.value === 'blank' ? 7 : 3} ${on ? 'is-selected' : ''}`}
                onClick={() => setAnswers({ startMode: o.value })}
              >
                <span className="ob-card__icon">
                  <Icon name={o.icon} size={22} />
                </span>
                <span className="ob-card__text">
                  <span className="ob-card__title">{o.title}</span>
                  <span className="ob-card__hint">{o.hint}</span>
                </span>
                <span className="ob-card__radio" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </Question>
    );
  }

  function renderAdvance() {
    if (sem === 10) {
      return (
        <Question title="¿Te gustaría adelantar alguna materia?" hint="Si te queda espacio en el horario, puedes cursar materias del siguiente semestre.">
          <div className="notice notice--info">
            <Icon name="book" size={16} />
            <span>Vas a décimo semestre: no hay materias siguientes para adelantar. Puedes continuar.</span>
          </div>
        </Question>
      );
    }
    const nextSubjects = repository.pensumSemester(sem + 1);
    const pending = new Set(profile.pendingSubjects);
    const toggle = (code: string) => {
      const list = profile.advanceSubjects;
      updateProfile({ advanceSubjects: list.includes(code) ? list.filter((c) => c !== code) : [...list, code] });
    };
    return (
      <Question title="¿Te gustaría adelantar alguna materia?" hint="Si te queda espacio en el horario, puedes cursar materias del siguiente semestre.">
        <YesNo
          value={answers.advanceAnswered ? profile.wantsAdvance : null}
          no="No, solo las de mi semestre"
          yes="Sí, quiero adelantar"
          onChange={(v) => {
            setAnswers({ advanceAnswered: true });
            updateProfile(v ? { wantsAdvance: true } : { wantsAdvance: false, advanceSubjects: [] });
          }}
        />
        {answers.advanceAnswered && profile.wantsAdvance && (
          <fieldset className="ob__group ob__reveal">
            <legend>Materias de {SEMESTER_NAMES[sem + 1].toLowerCase()} semestre</legend>
            <p className="ob__help ob__help--top">Revisa que ya hayas aprobado sus prerrequisitos.</p>
            {nextSubjects.map((s) => {
              const prereqs = s.prerequisites ?? [];
              const blockedBy = prereqs.filter((p) => pending.has(p));
              const meta = prereqs.length
                ? `${prereqs.length > 1 ? 'Prerrequisitos' : 'Prerrequisito'}: ${prereqs.map((p) => repository.name(p)).join(', ')}`
                : 'Sin prerrequisitos';
              return (
                <Check
                  key={s.code}
                  checked={profile.advanceSubjects.includes(s.code)}
                  onChange={() => toggle(s.code)}
                  title={s.name}
                  meta={meta}
                  disabled={blockedBy.length > 0}
                  reason={blockedBy.length ? `No disponible: marcaste ${blockedBy.map((p) => repository.name(p)).join(', ')} como pendiente.` : undefined}
                />
              );
            })}
            {profile.advanceSubjects.length === 0 && <p className="ob__help">Marca al menos una materia para continuar.</p>}
          </fieldset>
        )}
      </Question>
    );
  }
}

function Question({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="ob__q" aria-labelledby="ob-title">
      <h1 id="ob-title" className="ob__title">
        {title}
      </h1>
      <p className="ob__hint">{hint}</p>
      <div className="ob__body">{children}</div>
    </section>
  );
}

function YesNo({ value, yes, no, onChange }: { value: boolean | null; yes: string; no: string; onChange: (v: boolean) => void }) {
  return (
    <div className="ob__yesno" role="radiogroup">
      {[
        { v: false, label: no, icon: 'check' as const },
        { v: true, label: yes, icon: 'plus' as const },
      ].map((o) => (
        <button
          key={String(o.v)}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          className={`ob-card ob-card--row ${value === o.v ? 'is-selected' : ''}`}
          onClick={() => onChange(o.v)}
        >
          <span className="ob-card__radio" aria-hidden="true" />
          <span className="ob-card__title">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

function Check({
  checked,
  onChange,
  title,
  meta,
  disabled,
  reason,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  meta?: string;
  disabled?: boolean;
  reason?: string;
}) {
  return (
    <label className={`ob-check ${checked ? 'is-checked' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} />
      <span className="ob-check__box" aria-hidden="true">
        <Icon name="check" size={13} strokeWidth={2.8} />
      </span>
      <span className="ob-check__text">
        <span className="ob-check__title">{title}</span>
        {meta && <span className="ob-check__meta">{meta}</span>}
        {reason && <span className="ob-check__reason">{reason}</span>}
      </span>
    </label>
  );
}

function Summary({ onEdit, onDone }: { onEdit: (step: number) => void; onDone: (toast?: string) => void }) {
  const { profile, answers, applyPicks } = useStore();
  const my = useMySubjects();
  const suggested = answers.startMode === 'suggested';

  const finish = () => {
    if (!suggested) return onDone();
    // Completa el horario con la mejor combinación, respetando los grupos que ya tenga elegidos.
    const codes = my.list.filter((m) => !(m.slot && m.slot.code === m.subject.code)).map((m) => m.code);
    const [best] = generateSchedules(codes, my.lookup, profile.timeSlots, { limit: 1, fixed: my.activePicks });
    if (!best) return onDone('No encontramos una combinación sin cruces. Elige los grupos a mano.');
    const changes = Object.fromEntries(Object.entries(best.picks).filter(([c, g]) => my.activePicks[c] !== g));
    if (Object.keys(changes).length) applyPicks(changes);
    const pending = codes.length - Object.keys(best.picks).length;
    onDone(pending > 0 ? `Horario sugerido listo. Faltan ${pending} por definir.` : 'Este es tu horario sugerido. Puedes cambiar cualquier grupo.');
  };
  const names = (codes: string[]) => codes.map((c) => repository.name(c)).join(', ');
  const rows: { label: string; value: string; step: number }[] = [
    { label: 'Semestre', value: `${SEMESTER_NAMES[profile.semester]} semestre`, step: S.semester },
    { label: 'Franja', value: slotSummary(profile.timeSlots), step: S.slots },
    {
      label: 'Ya cursadas',
      value: profile.hasApproved ? names(profile.approvedSubjects) : 'Ninguna de este semestre',
      step: S.approved,
    },
    {
      label: 'Pendientes',
      value: profile.semester === 1 ? 'No aplica' : profile.hasPending ? names(profile.pendingSubjects) : 'Ninguna, voy al día',
      step: S.pending,
    },
    {
      label: 'Adelantar',
      value: profile.semester === 10 ? 'No aplica' : profile.wantsAdvance ? names(profile.advanceSubjects) : 'Solo las de mi semestre',
      step: S.advance,
    },
    {
      label: 'Empezar',
      value: suggested ? 'Con un horario sugerido' : 'De cero',
      step: S.start,
    },
  ];
  const candidates = [
    ...repository.pensumSemester(profile.semester).filter((s) => !profile.approvedSubjects.includes(s.code) && !profile.droppedSubjects.includes(s.code)),
    ...profile.pendingSubjects.map((c) => repository.get(c)),
    ...profile.advanceSubjects.map((c) => repository.get(c)),
  ].filter((x) => x !== undefined);
  const blocked = candidates
    .map((subject) => ({ subject, by: pendingPrerequisites(subject, profile.pendingSubjects) }))
    .filter((b) => b.by.length > 0);
  const count = candidates.length - blocked.length;
  return (
    <section className="ob__q" aria-labelledby="ob-title">
      <span className="ob__done" aria-hidden="true">
        <Icon name="check" size={22} strokeWidth={2.4} />
      </span>
      <h1 id="ob-title" className="ob__title">
        Todo listo. Armemos tu horario.
      </h1>
      <p className="ob__hint">
        Vas a trabajar con {count} {count === 1 ? 'materia' : 'materias'}. Puedes cambiar cualquier respuesta.
      </p>
      {blocked.length > 0 && (
        <div className="notice ob__blocked" role="note">
          <Icon name="lock" size={16} />
          <div>
            <strong>{blocked.length === 1 ? 'Esta materia no estará disponible' : `Estas ${blocked.length} materias no estarán disponibles`}</strong> porque
            tienes pendiente su prerrequisito:
            <ul>
              {blocked.map((b) => (
                <li key={b.subject.code}>
                  {b.subject.name} <span className="muted">· requiere {b.by.map((c) => repository.name(c)).join(', ')}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <dl className="ob__summary">
        {rows.map((r) => (
          <div key={r.label} className="ob__summary-row">
            <dt>{r.label}</dt>
            <dd>{r.value}</dd>
            <button type="button" className="link-btn" onClick={() => onEdit(r.step)} aria-label={`Editar ${r.label.toLowerCase()}`}>
              Editar
            </button>
          </div>
        ))}
      </dl>
      <Button onClick={finish} block>
        {suggested ? 'Ver mi horario sugerido' : 'Ver mis materias y armar horario'} <Icon name="arrowRight" size={17} />
      </Button>
      <ResetButton className="ob__reset" block />
    </section>
  );
}
