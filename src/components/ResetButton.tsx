import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Icon } from './Icon';
import { Button, Modal } from './ui';

/** Borra respuestas y horario (con confirmación) y lleva al primer paso del formulario. */
export function ResetButton({ className = '', block }: { className?: string; block?: boolean }) {
  const [open, setOpen] = useState(false);
  const reset = useStore((s) => s.reset);
  const navigate = useNavigate();

  return (
    <>
      <Button variant="ghost" size="sm" className={className} block={block} onClick={() => setOpen(true)}>
        <Icon name="undo" size={15} /> Empezar de nuevo
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="¿Empezar de nuevo?"
        subtitle="Se borrarán tus respuestas y tu horario guardados en este dispositivo. No se puede deshacer."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} data-autofocus>
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                reset();
                setOpen(false);
                navigate('/empezar', { replace: true, state: { fresh: Date.now() } });
              }}
            >
              <Icon name="trash" size={16} /> Sí, borrar todo
            </Button>
          </>
        }
      >
        <p className="muted">Si quieres guardar tu horario actual, primero exporta la guía en PDF o compártelo por enlace.</p>
      </Modal>
    </>
  );
}
