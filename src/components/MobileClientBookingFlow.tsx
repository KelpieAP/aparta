import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import type {
  BookingPayment,
  BusinessAgenda,
  PeyMethod,
  ServiceItem,
  SystemConfigStatus,
} from '../../shared/types';
import { ReceiptModal } from './ReceiptModal';

interface MobileClientBookingFlowProps {
  agenda: BusinessAgenda;
  config: SystemConfigStatus | null;
  selectedService?: ServiceItem;
  onSelectService: (serviceId: string) => void;
  activeBooking: BookingPayment | null;
  clientName: string;
  onChangeClientName: (name: string) => void;
  peyMethod: PeyMethod;
  onChangePeyMethod: (m: PeyMethod) => void;
  phoneNumber: string;
  onChangePhoneNumber: (p: string) => void;
  isDemoPesoMode: boolean;
  onToggleDemoPeso: () => void;
  nowMs: number;
  lockingSlotId: string | null;
  sendingPay: boolean;
  pushError: string | null;
  confirmingDemo: boolean;
  onHoldSlot: (slotId: string) => void;
  onDispatchPay: (override?: PeyMethod) => void;
  onConfirmDemo: () => void;
  onExpireHold: (bookingId: string) => void;
  onClearConfirmedBooking: () => void;
  onBackToStudio: () => void;
  onOpenPrivacy: () => void;
}

function formatCountdown(expiresAt: string | null, nowMs: number): string {
  if (!expiresAt) return '00:00';
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const m = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function MobileClientBookingFlow({
  agenda,
  config,
  selectedService,
  onSelectService,
  activeBooking,
  clientName,
  onChangeClientName,
  peyMethod,
  onChangePeyMethod,
  phoneNumber,
  onChangePhoneNumber,
  isDemoPesoMode,
  onToggleDemoPeso,
  nowMs,
  lockingSlotId,
  sendingPay,
  pushError,
  confirmingDemo,
  onHoldSlot,
  onDispatchPay,
  onConfirmDemo,
  onExpireHold,
  onClearConfirmedBooking,
  onBackToStudio,
  onOpenPrivacy,
}: MobileClientBookingFlowProps) {
  const [stagedSlotId, setStagedSlotId] = useState<string | null>(null);
  const [showPassReceipt, setShowPassReceipt] = useState(false);

  useEffect(() => {
    if (stagedSlotId) {
      const stillFree = agenda.slots.some(
        (s) => s.id === stagedSlotId && s.status === 'available'
      );
      if (!stillFree) setStagedSlotId(null);
    }
  }, [agenda.slots, stagedSlotId]);

  const isHolding = activeBooking?.status === 'HOLD';
  const isConfirmed = activeBooking?.status === 'CONFIRMED';
  const currentStep = isConfirmed ? 3 : isHolding ? 3 : stagedSlotId ? 2 : 1;

  const stagedSlot = stagedSlotId
    ? agenda.slots.find((s) => s.id === stagedSlotId && s.status === 'available') || null
    : null;

  const initials = agenda.name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F1F5F9] px-4 py-6 text-[#0F172A]">
      <div className="mx-auto max-w-md space-y-5">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <CalendarCheck2 className="h-4 w-4" />
            </div>
            <span className="font-display text-xl font-bold text-slate-900">Aparta</span>
          </div>

          <button
            type="button"
            onClick={onToggleDemoPeso}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              isDemoPesoMode
                ? 'border-teal-200 bg-teal-50 text-teal-800'
                : 'border-slate-200 bg-white text-slate-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${isDemoPesoMode ? 'bg-teal-600' : 'bg-slate-400'}`}
            />
            Demo $0.01 MXN
          </button>
        </div>

        {/* Main Mobile Card */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
          {/* Business Header */}
          <div className="border-b border-slate-100 bg-slate-50/80 p-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 font-display text-base font-bold text-white">
                {initials}
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-xl font-bold text-slate-900">
                  {agenda.name}
                </h1>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                    {agenda.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                    {agenda.specialistLabel}
                  </span>
                </div>
              </div>
            </div>

            {/* Clear 3-Step Pills */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { num: 1, label: '1. Servicio' },
                { num: 2, label: '2. Horario' },
                { num: 3, label: '3. Anticipo' },
              ].map((st) => {
                const done = currentStep > st.num || isConfirmed;
                const active = currentStep === st.num && !isConfirmed;
                return (
                  <div
                    key={st.num}
                    className={`rounded-xl px-2.5 py-2 text-center text-xs font-bold transition ${
                      done
                        ? 'bg-teal-100 text-teal-800'
                        : active
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-white text-slate-400 border border-slate-200'
                    }`}
                  >
                    {st.label}
                  </div>
                );
              })}
            </div>
          </div>

          {/* BODY: STATE C (CONFIRMED PASS) */}
          {isConfirmed && activeBooking ? (
            <div className="space-y-5 p-5">
              <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-teal-600 p-6 text-center text-white shadow-lg">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                  <CheckCircle2 className="h-4 w-4 text-teal-200" />
                  Cita confirmada con CoDi®
                </span>
                <h2 className="mt-3 font-display text-2xl font-bold">
                  {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                </h2>
                <p className="mt-1 text-sm text-indigo-100">
                  A nombre de <strong>{activeBooking.clientName}</strong>
                </p>

                {activeBooking.passQrDataUrl && (
                  <img
                    src={activeBooking.passQrDataUrl}
                    alt="Pase QR de llegada"
                    className="mx-auto mt-5 h-44 w-44 rounded-2xl bg-white p-2.5 shadow-md"
                  />
                )}

                <p className="mt-4 text-xs text-teal-100">
                  Anticipo pagado: <strong>${activeBooking.chargedAmountMxn.toFixed(2)} MXN</strong>{' '}
                  · Resta en sucursal: $
                  {Math.max(0, activeBooking.fullPriceMxn - activeBooking.depositMxn).toFixed(2)}{' '}
                  MXN
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setShowPassReceipt(true)}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Guardar pase
                </button>
                <button
                  type="button"
                  onClick={onClearConfirmedBooking}
                  className="cursor-pointer rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Agendar otra
                </button>
              </div>
            </div>
          ) : isHolding && activeBooking ? (
            /* STATE B: 5-MIN HOLD + PAYMENT */
            <div className="space-y-5 p-5">
              {/* Countdown & Cancel Hold */}
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3">
                <div className="flex items-center gap-2 text-orange-800">
                  <Clock className="h-4 w-4" />
                  <span className="font-mono text-sm font-bold">
                    Apartado por {formatCountdown(activeBooking.holdExpiresAt, nowMs)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onExpireHold(activeBooking.id)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Cambiar hora
                </button>
              </div>

              {/* Booking Summary */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Resumen de tu cita · {agenda.dateLabel}
                </p>
                <p className="mt-1 font-display text-xl font-bold text-slate-900">
                  {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                </p>
                <div className="mt-2 flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                  <span className="text-sm text-slate-600">Anticipo CoDi® ($0 comisión)</span>
                  <div className="text-right">
                    <span className="font-display text-2xl font-bold text-indigo-700">
                      ${(isDemoPesoMode ? 0.01 : activeBooking.depositMxn).toFixed(2)} MXN
                    </span>
                    {isDemoPesoMode && activeBooking.depositMxn > 0.01 && (
                      <p className="text-[11px] font-semibold text-teal-700">
                        Demo $0.01 (real ${activeBooking.depositMxn})
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {!activeBooking.peyMethod ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Tu nombre (para tu pase de entrada)
                    </label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => onChangeClientName(e.target.value)}
                      placeholder="Ej. Sofía Martínez"
                      className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Method Switcher */}
                  <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-100 p-1.5">
                    <button
                      type="button"
                      onClick={() => onChangePeyMethod('pn')}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                        peyMethod === 'pn'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <Smartphone className="h-4 w-4 text-indigo-600" />
                      Push a mi cel
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangePeyMethod('qr')}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
                        peyMethod === 'qr'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <QrCode className="h-4 w-4 text-indigo-600" />
                      Código QR
                    </button>
                  </div>

                  {peyMethod === 'pn' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700">
                        Tu celular a 10 dígitos (con CoDi activo en tu banco)
                      </label>
                      <input
                        type="tel"
                        maxLength={14}
                        value={phoneNumber}
                        onChange={(e) => onChangePhoneNumber(e.target.value)}
                        placeholder="Ej. 5512345678"
                        className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      sendingPay ||
                      (peyMethod === 'pn' && phoneNumber.replace(/\D/g, '').length < 10)
                    }
                    onClick={() => onDispatchPay()}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {sendingPay && <Loader2 className="h-4 w-4 animate-spin" />}
                    {peyMethod === 'pn' ? 'Enviar cobro CoDi a mi banco' : 'Generar código QR CoDi'}
                  </button>

                  {pushError && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                      <p className="font-bold">No se pudo enviar el Push ({pushError}).</p>
                      <button
                        type="button"
                        onClick={() => {
                          onChangePeyMethod('qr');
                          onDispatchPay('qr');
                        }}
                        className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <QrCode className="h-4 w-4" />
                        Pagar con Código QR en su lugar
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                /* WAITING FOR BANK CONFIRMATION */
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
                  {activeBooking.peyMethod === 'qr' && activeBooking.peyQrDataUrl ? (
                    <>
                      <img
                        src={activeBooking.peyQrDataUrl}
                        alt="Código QR CoDi"
                        className="mx-auto h-48 w-48 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
                      />
                      <p className="text-sm font-bold text-slate-900">
                        Escanea este QR en la sección CoDi de tu banco
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                        <Loader2 className="h-7 w-7 animate-spin" />
                      </div>
                      <p className="text-sm font-bold text-slate-900">
                        Revisa tu app bancaria (***{activeBooking.phoneNumber?.slice(-4)})
                      </p>
                      <p className="text-xs text-slate-500">
                        Autoriza con tu huella antes de que expire el reloj y aquí se confirma solo.
                      </p>
                    </>
                  )}

                  {config?.peyMode && (
                    <div className="space-y-1.5 pt-2">
                      <button
                        type="button"
                        disabled={confirmingDemo}
                        onClick={onConfirmDemo}
                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-teal-600 bg-teal-50 py-3.5 text-sm font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                      >
                        {confirmingDemo ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 text-teal-700" />
                        )}
                        Simular anticipo (vista rápida)
                      </button>
                      <p className="text-[11px] text-slate-500">
                        Opcional sin banco a la mano · El cobro CoDi real sigue activo
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* STATE A: PICK SERVICE & TIME SLOT (SPACIOUS & INTUITIVE) */
            <div className="space-y-6 p-5">
              {/* Step 1: Services */}
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  1. ¿Qué servicio necesitas?
                </h2>
                <div className="mt-3 space-y-2.5">
                  {agenda.services.map((svc) => {
                    const active = svc.id === selectedService?.id;
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => onSelectService(svc.id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-indigo-600 bg-indigo-50/55 ring-1 ring-indigo-600'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{svc.name}</p>
                            <p className="text-xs text-slate-500">
                              {svc.durationMin} min · Total ${svc.fullPriceMxn} MXN
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-xl bg-indigo-100/80 px-3 py-1.5 text-xs font-bold text-indigo-800">
                          Anticipo ${isDemoPesoMode ? '0.01' : svc.depositMxn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Time Slots */}
              <div>
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    2. Elige tu horario ({agenda.dateLabel.toLowerCase()})
                  </h2>
                  <span className="text-[11px] font-medium text-slate-500">Se aparta 5 min</span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  {agenda.slots.map((slot) => {
                    const isFree = slot.status === 'available';
                    const isSelected = stagedSlot?.id === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!isFree}
                        onClick={() => setStagedSlotId(slot.id)}
                        className={`flex flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                          !isFree
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60'
                            : isSelected
                              ? 'cursor-pointer border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-200'
                              : 'cursor-pointer border-slate-200 bg-white hover:border-indigo-400'
                        }`}
                      >
                        <span
                          className={`font-mono text-base font-bold ${
                            isSelected ? 'text-white' : 'text-slate-900'
                          }`}
                        >
                          {slot.timeLabel} hrs
                        </span>
                        <span
                          className={`mt-1 text-xs font-semibold ${
                            !isFree
                              ? 'text-slate-500'
                              : isSelected
                                ? 'text-indigo-100'
                                : 'text-teal-700'
                          }`}
                        >
                          {slot.status === 'available'
                            ? isSelected
                              ? 'Seleccionado ✓'
                              : 'Disponible'
                            : slot.status === 'held'
                              ? 'Apartado'
                              : 'Ocupado'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sticky-style Confirm Slot CTA */}
              <button
                type="button"
                disabled={!stagedSlot || Boolean(lockingSlotId)}
                onClick={() => stagedSlot && onHoldSlot(stagedSlot.id)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                {lockingSlotId ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Apartando horario...
                  </>
                ) : stagedSlot ? (
                  <>
                    Apartar {stagedSlot.timeLabel} hrs (5 min)
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  'Toca un horario disponible arriba'
                )}
              </button>
            </div>
          )}
        </div>

        {/* Back to Desktop Studio + Legal */}
        <div className="space-y-2.5 pb-4 text-center">
          <button
            type="button"
            onClick={onBackToStudio}
            className="cursor-pointer text-xs font-semibold text-indigo-700 underline"
          >
            ← Volver al panel completo de Aparta
          </button>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
            <strong className="text-slate-800">Kelpie Alcalá</strong>.
            <br />
            <strong>Aparta</strong> integra pagos CoDi® mediante el API de pey. No es un producto
            oficial de pey ni de Banco de México.{' '}
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="cursor-pointer font-semibold text-slate-800 underline"
            >
              Aviso de Privacidad
            </button>
          </p>
        </div>
      </div>

      {showPassReceipt && activeBooking && (
        <ReceiptModal
          onClose={() => setShowPassReceipt(false)}
          accentColor="#BE185D"
          badgeText="CITA CONFIRMADA CODI® · $0.00 COMISIÓN"
          title={agenda.name}
          subtitle={agenda.location}
          folio={`Ref ${activeBooking.numRef}`}
          rows={[
            { label: 'Cliente', value: activeBooking.clientName, bold: true },
            { label: 'Servicio', value: activeBooking.serviceName },
            { label: 'Horario', value: `${activeBooking.timeLabel} hrs (${agenda.dateLabel})` },
            { label: 'Resta en sucursal', value: `$${Math.max(0, activeBooking.fullPriceMxn - activeBooking.depositMxn).toFixed(2)} MXN` },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          totalLabel="Anticipo pagado con CoDi®"
          totalValue={`$${activeBooking.chargedAmountMxn.toFixed(2)} MXN`}
          qrDataUrl={activeBooking.passQrDataUrl}
          qrCaption="Presenta este QR al llegar a tu cita"
        />
      )}
    </div>
  );
}
