import { BellRing, CheckCircle2, Clock, ExternalLink, QrCode, Smartphone, TicketCheck } from 'lucide-react';
import type { BookingPayment, BusinessAgenda, ServiceItem } from '../../shared/types';

interface ClientMobilePreviewProps {
  agenda: BusinessAgenda;
  selectedService?: ServiceItem;
  activeBooking: BookingPayment | null;
  clientName: string;
  isDemoPesoMode: boolean;
}

export function ClientMobilePreview({
  agenda,
  selectedService,
  activeBooking,
  clientName,
  isDemoPesoMode,
}: ClientMobilePreviewProps) {
  const displayService = activeBooking?.serviceName || selectedService?.name || agenda.services[0]?.name || 'Servicio';
  const displayClient = activeBooking?.clientName || clientName.trim() || 'Tu cliente';
  const displayTime =
    activeBooking?.timeLabel ||
    agenda.slots.find((s) => s.status === 'available')?.timeLabel ||
    agenda.slots[0]?.timeLabel ||
    '11:00';
  const realDeposit = activeBooking?.depositMxn ?? selectedService?.depositMxn ?? 100;
  const displayAmount = activeBooking
    ? activeBooking.chargedAmountMxn
    : isDemoPesoMode
      ? 0.01
      : realDeposit;

  const status = activeBooking?.status || 'IDLE';

  return (
    <section className="rounded-[28px] border border-[#F3DCE4] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F8EAEF] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#BE185D]">
            <Smartphone className="h-3.5 w-3.5" />
            Experiencia móvil
          </span>
          <h2 className="font-editorial mt-0.5 text-2xl font-semibold text-[#2D1E22]">
            En el bolsillo de tu cliente
          </h2>
          <p className="mt-0.5 text-xs text-[#6E4F58]">
            Mientras apartas arriba, así se ve en tiempo real la alerta bancaria y el pase de
            llegada en el teléfono del cliente.
          </p>
        </div>

        <a
          href={`/?negocio=${encodeURIComponent(agenda.id)}&vista=cliente`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#FBCFE8] bg-[#FDF2F8] px-3.5 py-2 text-xs font-bold text-[#9D174D] transition hover:bg-[#FCE7F3]"
        >
          Abrir vista móvil del cliente
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* LEFT CARD: Blush-Rose Lock-screen Bank Notification */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#FBCFE8] bg-[#FDF2F8] p-5 text-[#2D1E22]">
          <div className="flex items-center justify-between text-[11px] text-[#7C5D66]">
            <span className="font-mono">Pantalla de bloqueo</span>
            {status === 'CONFIRMED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                <CheckCircle2 className="h-3 w-3" />
                Anticipo confirmado
              </span>
            ) : status === 'HOLD' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900">
                <Clock className="h-3 w-3" />
                {activeBooking?.peyMethod === 'pn'
                  ? 'Esperando huella'
                  : activeBooking?.peyMethod === 'qr'
                    ? 'Escanea el QR CoDi®'
                    : 'Listo para cobrar'}
              </span>
            ) : (
              <span className="rounded-full bg-[#FCE7F3] px-2.5 py-0.5 font-semibold text-[#9D174D]">
                Listo para apartar
              </span>
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-[#F3DCE4] bg-white p-4 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#BE185D] text-white">
                  <BellRing className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#2D1E22]">Tu Banco · Solicitud CoDi®</p>
                  <p className="text-[11px] text-[#7C5D66]">{agenda.name}</p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-[#BE185D]">
                ${displayAmount.toFixed(2)}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#6E4F58]">
              {status === 'CONFIRMED' ? (
                <>
                  Pago aprobado por <strong className="text-[#2D1E22]">${displayAmount.toFixed(2)} MXN</strong> para{' '}
                  <strong className="text-[#2D1E22]">{displayService}</strong> a las {displayTime} hrs ($0.00 comisión).
                </>
              ) : status === 'HOLD' && activeBooking?.peyMethod === 'qr' ? (
                <>
                  Código QR generado por <strong className="text-[#2D1E22]">${displayAmount.toFixed(2)} MXN</strong> para
                  confirmar <strong className="text-[#2D1E22]">{displayService}</strong> ({displayTime} hrs).
                </>
              ) : (
                <>
                  Aparta tu cita de <strong className="text-[#2D1E22]">{displayService}</strong> ({displayTime} hrs) autorizando{' '}
                  <strong className="text-[#2D1E22]">${displayAmount.toFixed(2)} MXN</strong> sin comisiones.
                </>
              )}
            </p>
          </div>

          <p className="mt-3 text-[11px] text-[#7C5D66]">
            Funciona con cualquier app bancaria de México con CoDi activado (BBVA, Santander,
            Banorte, Nu, Mercado Pago, etc.).
          </p>
        </div>

        {/* RIGHT CARD: Digital Check-in Ticket / Pass */}
        <div
          className={`flex flex-col justify-between rounded-2xl p-5 transition-all ${
            status === 'CONFIRMED'
              ? 'bg-gradient-to-br from-[#BE185D] to-[#831843] text-white shadow-md'
              : 'border border-dashed border-[#E9CBD6] bg-[#FFF8F5] text-[#2D1E22]'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TicketCheck
                className={`h-4 w-4 ${status === 'CONFIRMED' ? 'text-pink-200' : 'text-[#BE185D]'}`}
              />
              <span className="text-xs font-bold uppercase tracking-wider">
                Pase digital de llegada
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                status === 'CONFIRMED'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#FCE7F3] text-[#9D174D]'
              }`}
            >
              {displayTime} hrs
            </span>
          </div>

          <div className="mt-4 flex items-center gap-4">
            {status === 'CONFIRMED' && activeBooking?.passQrDataUrl ? (
              <img
                src={activeBooking.passQrDataUrl}
                alt="Pase QR de cita"
                className="h-24 w-24 shrink-0 rounded-2xl bg-white p-1.5 shadow-sm"
              />
            ) : (
              <div
                className={`flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border border-dashed ${
                  status === 'CONFIRMED'
                    ? 'border-white/30 bg-white/10 text-white'
                    : 'border-[#E9CBD6] bg-white text-[#9D174D]/60'
                }`}
              >
                <QrCode className="h-8 w-8" />
                <span className="mt-1 text-[9px] font-semibold">Pase QR</span>
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <p
                className={`truncate text-base font-bold ${
                  status === 'CONFIRMED' ? 'text-white' : 'text-[#2D1E22]'
                }`}
              >
                {displayClient}
              </p>
              <p
                className={`truncate text-xs ${
                  status === 'CONFIRMED' ? 'text-pink-100' : 'text-[#6E4F58]'
                }`}
              >
                {displayService} · {agenda.name}
              </p>
              <p
                className={`text-[11px] font-medium ${
                  status === 'CONFIRMED' ? 'text-pink-100' : 'text-[#7C5D66]'
                }`}
              >
                {status === 'CONFIRMED'
                  ? 'Confirmada vía CoDi · Presenta este QR al llegar'
                  : 'Se desbloquea automáticamente al confirmar el anticipo'}
              </p>
            </div>
          </div>

          <div
            className={`mt-4 flex items-center justify-between border-t pt-3 text-[11px] ${
              status === 'CONFIRMED'
                ? 'border-white/20 text-pink-100'
                : 'border-[#F3DCE4] text-[#7C5D66]'
            }`}
          >
            <span>Ref: {activeBooking?.numRef || 'APARTA'}</span>
            <span>{agenda.specialistLabel}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
