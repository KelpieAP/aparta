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
  const displayTime = activeBooking?.timeLabel || '13:00';
  const realDeposit = activeBooking?.depositMxn ?? selectedService?.depositMxn ?? 100;
  const displayAmount = activeBooking
    ? activeBooking.chargedAmountMxn
    : isDemoPesoMode
      ? 0.01
      : realDeposit;

  const status = activeBooking?.status || 'IDLE';

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            <Smartphone className="h-3.5 w-3.5" />
            Experiencia móvil
          </span>
          <h2 className="mt-0.5 font-display text-xl font-bold text-slate-900">
            En el bolsillo de tu cliente
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Mientras apartas arriba, así se ve en tiempo real la alerta bancaria y el pase de
            llegada en el teléfono del cliente.
          </p>
        </div>

        <a
          href={`/?negocio=${encodeURIComponent(agenda.id)}&vista=cliente`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
        >
          Abrir vista móvil del cliente
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* LEFT CARD: Lock-screen Bank Notification */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono">Pantalla de bloqueo</span>
            {status === 'CONFIRMED' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 px-2.5 py-0.5 font-semibold text-teal-300">
                <CheckCircle2 className="h-3 w-3" />
                Anticipo confirmado
              </span>
            ) : status === 'HOLD' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-0.5 font-semibold text-orange-300">
                <Clock className="h-3 w-3" />
                {activeBooking?.peyMethod ? 'Esperando huella' : 'Listo para cobrar'}
              </span>
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-semibold text-slate-300">
                Listo para apartar
              </span>
            )}
          </div>

          <div className="mt-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500 text-white">
                  <BellRing className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">Tu Banco · Solicitud CoDi®</p>
                  <p className="text-[11px] text-slate-300">{agenda.name}</p>
                </div>
              </div>
              <span className="font-mono text-sm font-bold text-teal-300">
                ${displayAmount.toFixed(2)}
              </span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-200">
              {status === 'CONFIRMED' ? (
                <>
                  Pago aprobado por <strong>${displayAmount.toFixed(2)} MXN</strong> para{' '}
                  <strong>{displayService}</strong> a las {displayTime} hrs ($0.00 comisión).
                </>
              ) : status === 'HOLD' && activeBooking?.peyMethod === 'qr' ? (
                <>
                  Código QR generado por <strong>${displayAmount.toFixed(2)} MXN</strong> para
                  confirmar <strong>{displayService}</strong> ({displayTime} hrs).
                </>
              ) : (
                <>
                  Aparta tu cita de <strong>{displayService}</strong> ({displayTime} hrs) autorizando{' '}
                  <strong>${displayAmount.toFixed(2)} MXN</strong> sin comisiones.
                </>
              )}
            </p>
          </div>

          <p className="mt-3 text-[11px] text-slate-400">
            Funciona con cualquier app bancaria de México con CoDi activado (BBVA, Santander,
            Banorte, Nu, Mercado Pago, etc.).
          </p>
        </div>

        {/* RIGHT CARD: Digital Check-in Ticket / Pass */}
        <div
          className={`flex flex-col justify-between rounded-2xl p-5 transition-all ${
            status === 'CONFIRMED'
              ? 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-teal-600 text-white shadow-md'
              : 'border border-dashed border-slate-300 bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TicketCheck
                className={`h-4 w-4 ${status === 'CONFIRMED' ? 'text-teal-200' : 'text-indigo-600'}`}
              />
              <span className="text-xs font-bold uppercase tracking-wider">
                Pase digital de llegada
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                status === 'CONFIRMED'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200/80 text-slate-600'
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
                    : 'border-slate-300 bg-white text-slate-400'
                }`}
              >
                <QrCode className="h-8 w-8" />
                <span className="mt-1 text-[9px] font-semibold">Pase QR</span>
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <p
                className={`truncate text-base font-bold ${
                  status === 'CONFIRMED' ? 'text-white' : 'text-slate-900'
                }`}
              >
                {displayClient}
              </p>
              <p
                className={`truncate text-xs ${
                  status === 'CONFIRMED' ? 'text-indigo-100' : 'text-slate-600'
                }`}
              >
                {displayService} · {agenda.name}
              </p>
              <p
                className={`text-[11px] font-medium ${
                  status === 'CONFIRMED' ? 'text-teal-200' : 'text-slate-500'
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
                ? 'border-white/20 text-indigo-100'
                : 'border-slate-200 text-slate-500'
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
