import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button, Modal } from '../../components/ui';
import type { GuideData } from './guideData';
import { GuidePreview } from './GuidePreview';

export function ExportModal({ open, onClose, data, fullScreen }: { open: boolean; onClose: () => void; data: GuideData; fullScreen?: boolean }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      // Carga diferida: jsPDF solo se descarga cuando se exporta.
      const { downloadGuidePdf } = await import('./pdf');
      downloadGuidePdf(data);
    } finally {
      setBusy(false);
    }
  };
  const warn = data.missing.length > 0 || data.conflictCount > 0;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size={fullScreen ? 'full' : 'lg'}
      title="Tu guía de matrícula"
      subtitle="Revisa la vista previa y descárgala en PDF."
      footer={
        <>
          {!fullScreen && (
            <Button variant="secondary" onClick={onClose}>
              Seguir editando
            </Button>
          )}
          <Button onClick={download} disabled={busy || data.rows.length === 0} block={fullScreen}>
            <Icon name="download" size={17} /> {busy ? 'Generando…' : 'Descargar PDF'}
          </Button>
        </>
      }
    >
      {warn && (
        <div className="notice export__notice" role="status">
          <Icon name="alert" size={16} />
          <span>
            {data.missing.length > 0 && (
              <>
                {data.missing.length === 1 ? 'Falta elegir grupo para ' : `Faltan ${data.missing.length} materias por grupo: `}
                <strong>{data.missing.join(', ')}</strong>.{' '}
              </>
            )}
            {data.conflictCount > 0 && <>{data.conflictCount === 1 ? 'Hay 1 materia con cruce.' : `Hay ${data.conflictCount} materias con cruce.`} </>}
            Puedes descargarla igual.
          </span>
        </div>
      )}
      <div className="export__paper">
        <GuidePreview data={data} compact={fullScreen} />
      </div>
    </Modal>
  );
}
