import { useEffect, useState } from 'react';
import { Loader2, Printer, X } from 'lucide-react';
import { printIsolatedHtml } from './ReceiptModal';

interface BookingQrModalProps {
  businessId: string;
  businessName: string;
  location: string;
  onClose: () => void;
}

export function BookingQrModal({
  businessId,
  businessName,
  location,
  onClose,
}: BookingQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [bookingUrl, setBookingUrl] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/businesses/${businessId}/qr`)
      .then((r) => r.json())
      .then((data: { qrDataUrl: string; bookingUrl: string }) => {
        setQrDataUrl(data.qrDataUrl);
        setBookingUrl(data.bookingUrl);
      })
      .finally(() => setLoading(false));
  }, [businessId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-sm rounded-3xl border border-[#DCE3EE] bg-white p-6 text-center shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="no-print absolute top-4 right-4 cursor-pointer rounded-full border border-[#DCE3EE] bg-[#F4F7FB] p-1.5 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="text-[11px] font-bold uppercase tracking-widest text-blue-700">
          QR de reservas en mostrador / redes
        </p>
        <h3 className="mt-1 font-display text-2xl font-bold text-[#0F172A]">{businessName}</h3>
        <p className="text-xs font-medium text-slate-500">{location}</p>

        <div className="mt-4 flex justify-center">
          {loading ? (
            <div className="flex h-52 w-52 items-center justify-center rounded-2xl border border-[#DCE3EE]">
              <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
            </div>
          ) : (
            <img
              src={qrDataUrl}
              alt={`QR de ${businessName}`}
              className="h-52 w-52 rounded-2xl border border-[#DCE3EE] p-2"
            />
          )}
        </div>

        <p className="mt-3 text-xs font-medium text-slate-700">
          Escanea para ver horarios disponibles y confirmar tu cita con anticipo CoDi® al instante.
        </p>
        {bookingUrl && (
          <p className="mt-1.5 truncate font-mono text-[10px] text-slate-400">{bookingUrl}</p>
        )}

        <div className="no-print mt-5">
          <button
            type="button"
            onClick={() =>
              printIsolatedHtml(
                `Reservas ${businessName}`,
                `<div class="sheet" style="text-align:center;">
                  <span class="badge">RESERVA TU CITA · ANTICIPO CODI®</span>
                  <h1>${businessName}</h1>
                  <p class="sub">${location}</p>
                  ${qrDataUrl ? `<div class="qr-wrap"><img src="${qrDataUrl}" alt="QR Reservas" style="width:210px;height:210px;" /></div>` : ''}
                  <p class="foot">Escanea para ver horarios disponibles y confirmar tu cita con anticipo CoDi® al instante.<br/>${bookingUrl}</p>
                </div>`
              )
            }
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#BE185D] py-2.5 text-xs font-bold text-white hover:bg-[#9D174D]"
          >
            <Printer className="h-4 w-4" />
            Imprimir tarjetón
          </button>
        </div>
      </div>
    </div>
  );
}
