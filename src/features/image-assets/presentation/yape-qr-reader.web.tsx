import { useContext, useEffect, useState } from 'react';
import { ImageContext } from './image-context';
// This route is Web-only; the native reader uses a separate temporary-file adapter.
export function YapeQrReader({ reservationId }: { reservationId: string }) {
  const gateway = useContext(ImageContext);
  const [state, setState] = useState<{ url: string | null; message: string }>({
    url: null,
    message: 'Consultando el QR…',
  });
  useEffect(() => {
    let active = true;
    let url: string | null = null;
    if (gateway)
      void gateway
        .read({ action: 'read-yape-qr', context: 'reservation', reservationId })
        .then((result) => {
          if (!active) return;
          if (result.bytes) {
            url = URL.createObjectURL(
              new Blob([result.bytes as Uint8Array<ArrayBuffer>], {
                type: 'image/png',
              }),
            );
            setState({ url, message: 'Escanea el QR con tu app de Yape.' });
          } else
            setState({
              url: null,
              message:
                result.state === 'instructions-changed'
                  ? 'Las instrucciones de esta cita son anteriores. Usa los datos de pago de tu reserva.'
                  : result.state === 'not-payable'
                    ? 'Esta cita no tiene un pago Yape pendiente.'
                    : 'La barbería todavía no ha registrado su QR. Puedes usar el número de Yape.',
            });
        })
        .catch(() => {
          if (active)
            setState({
              url: null,
              message:
                'No se pudo consultar el QR. Vuelve a abrir el detalle para reintentar.',
            });
        });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [gateway, reservationId]);
  return (
    <div role="status">
      {state.url && (
        <img
          src={state.url}
          alt="Código QR de Yape de la barbería de esta reserva"
          style={{ width: 200, height: 200, objectFit: 'contain' }}
        />
      )}
      <p>{state.message}</p>
    </div>
  );
}
