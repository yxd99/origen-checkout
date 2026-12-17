import { useEffect, useId, useRef } from 'react';

import { Button } from '../../../shared/ui/Button';

interface ClearHistoryDialogProps {
  onConfirm: () => void;
  onClose: () => void;
}

export function ClearHistoryDialog({ onConfirm, onClose }: ClearHistoryDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onClose={onClose}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-xl bg-surface p-6 text-ink backdrop:bg-scrim"
    >
      <div className="flex flex-col gap-4">
        <h2 id={titleId} className="text-xl">
          ¿Borrar sus compras de este navegador?
        </h2>
        <p id={messageId} className="text-[0.9375rem] leading-normal text-muted">
          No podrá volver a consultar el estado de estos pagos. Sus pedidos no se cancelan.
        </p>
        <div className="flex flex-wrap gap-3 *:flex-1">
          <Button variant="secondary" onClick={() => ref.current?.close()}>
            Cancelar
          </Button>
          <Button onClick={onConfirm}>Sí, borrar</Button>
        </div>
      </div>
    </dialog>
  );
}
