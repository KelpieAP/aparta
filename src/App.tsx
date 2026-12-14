import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  HelpCircle,
  Loader2,
  MapPin,
  Printer,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  BookingPayment,
  BusinessAgenda,
  PeyMethod,
  SystemConfigStatus,
} from '../shared/types';
import { BookingQrModal } from './components/BookingQrModal';
import { ClientMobilePreview } from './components/ClientMobilePreview';
import { LegalModal } from './components/LegalModals';
import { MobileClientBookingFlow } from './components/MobileClientBookingFlow';
import { ProjectStorySection } from './components/ProjectStorySection';
import { LiveEngineShowcase } from './components/LiveEngineShowcase';

interface BusinessSummary {
  id: string;
  name: string;
  category: string;
  location: string;
}

function formatCountdown(expiresAt: string | null, nowMs: number): string {
  if (!expiresAt) return '00:00';
  const diffSec = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  const m = String(Math.floor(diffSec / 60)).padStart(2, '0');
  const s = String(diffSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export default function App() {
  const [config, setConfig] = useState<SystemConfigStatus | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('negocio') || 'barberia-norte';
  });
  const [isClientOnlyMode, setIsClientOnlyMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('vista') === 'cliente';
  });

  const [agenda, setAgenda] = useState<BusinessAgenda | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoPesoMode, setIsDemoPesoMode] = useState(true);

  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState<string>('');
  const [peyMethod, setPeyMethod] = useState<PeyMethod>('pn');
  const [phoneNumber, setPhoneNumber] = useState<string>('');

  const [lockingSlotId, setLockingSlotId] = useState<string | null>(null);
  const [sendingPay, setSendingPay] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [confirmingDemo, setConfirmingDemo] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [expiringBookingId, setExpiringBookingId] = useState<string | null>(null);
  const [testingIdempotencyId, setTestingIdempotencyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [showQrModal, setShowQrModal] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 4200);
  };

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((c: SystemConfigStatus) => setConfig(c))
      .catch(() => null);

    fetch('/api/businesses')
      .then((r) => r.json())
      .then((data: { businesses: BusinessSummary[] }) => setBusinesses(data.businesses))
      .catch(() => null);
  }, []);

  useEffect(() => {
    setLoading(true);
    setPushError(null);
    const savedId = localStorage.getItem(`aparta_active_booking_${activeBusinessId}`);
    setActiveBookingId(savedId);

    fetch(`/api/businesses/${activeBusinessId}`)
      .then((r) => r.json())
      .then((data: { agenda?: BusinessAgenda }) => {
        if (data.agenda) {
          setAgenda(data.agenda);
          setSelectedServiceId(data.agenda.services[0]?.id || '');
          if (savedId) {
            const match = data.agenda.bookings.find(
              (b) => b.id === savedId && (b.status === 'HOLD' || b.status === 'CONFIRMED')
            );
            if (!match) {
              localStorage.removeItem(`aparta_active_booking_${activeBusinessId}`);
              setActiveBookingId(null);
            }
          }
        }
      })
      .finally(() => setLoading(false));

    const es = new EventSource(`/api/businesses/${activeBusinessId}/stream`);

    es.addEventListener('agenda_updated', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as {
        agenda: BusinessAgenda;
        reason?: string;
      };
      setAgenda(data.agenda);
      if (data.reason === 'hold_expired') {
        showToast('ok', 'Apartado vencido sin pago: el horario se liberó automáticamente.');
      }
    });

    es.addEventListener('booking_confirmed', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as {
        booking: BookingPayment;
        agenda: BusinessAgenda;
      };
      setAgenda(data.agenda);
      showToast(
        'ok',
        `Cita confirmada: ${data.booking.clientName} (${data.booking.timeLabel} hrs) vía CoDi`
      );
    });

    es.addEventListener('idempotency_blocked', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as { agenda: BusinessAgenda };
      setAgenda(data.agenda);
      showToast('ok', 'Webhook duplicado bloqueado por idempotencia.');
    });

    return () => es.close();
  }, [activeBusinessId]);

  const activeBooking: BookingPayment | null =
    agenda && activeBookingId
      ? agenda.bookings.find((b) => b.id === activeBookingId) || null
      : null;

  useEffect(() => {
    const storageKey = `aparta_active_booking_${activeBusinessId}`;
    if (
      activeBookingId &&
      activeBooking &&
      (activeBooking.status === 'HOLD' || activeBooking.status === 'CONFIRMED')
    ) {
      localStorage.setItem(storageKey, activeBookingId);
    }
    if (activeBooking?.status === 'EXPIRED') {
      localStorage.removeItem(storageKey);
      setActiveBookingId(null);
      setPushError(null);
      showToast('err', 'El apartado de 5 minutos expiró y el horario volvió a estar libre.');
    }
  }, [activeBookingId, activeBooking?.status, activeBusinessId]);

  // Production status poll fallback for localhost testing
  useEffect(() => {
    if (
      !activeBooking ||
      activeBooking.status !== 'HOLD' ||
      !activeBooking.peyMethod ||
      config?.peyMode !== 'production'
    ) {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/bookings/${activeBooking.id}/check-status`, {
          method: 'POST',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { paid?: boolean; agenda?: BusinessAgenda };
        if (data.paid && data.agenda) setAgenda(data.agenda);
      } catch {
        // ignore transient poll errors
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [
    activeBooking?.id,
    activeBooking?.status,
    activeBooking?.peyMethod,
    config?.peyMode,
  ]);

  const selectBusiness = (id: string) => {
    setActiveBusinessId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('negocio', id);
    window.history.replaceState({}, '', url.toString());
  };

  const selectedService =
    agenda?.services.find((s) => s.id === selectedServiceId) || agenda?.services[0];

  const handleClickAvailableSlot = async (slotId: string) => {
    if (!agenda || !selectedService || activeBooking?.status === 'HOLD') return;
    setLockingSlotId(slotId);
    try {
      const res = await fetch(`/api/businesses/${agenda.id}/holds`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId,
          serviceId: selectedService.id,
          clientName: clientName.trim() || 'Cliente',
          isDemoPesoMode,
        }),
      });
      const data = (await res.json()) as {
        booking?: BookingPayment;
        agenda?: BusinessAgenda;
        error?: string;
      };
      if (!res.ok || !data.booking) {
        throw new Error(data.error || 'No se pudo apartar el horario');
      }
      if (data.agenda) setAgenda(data.agenda);
      setActiveBookingId(data.booking.id);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error apartando horario');
    } finally {
      setLockingSlotId(null);
    }
  };

  const handleDispatchPay = async (overrideMethod?: PeyMethod) => {
    if (!activeBooking) return;
    const chosen = overrideMethod || peyMethod;
    if (chosen === 'pn' && phoneNumber.replace(/\D/g, '').length < 10) {
      showToast('err', 'Ingresa tu celular a 10 dígitos para recibir la notificación Push.');
      return;
    }
    setSendingPay(true);
    setPushError(null);
    try {
      const res = await fetch(`/api/bookings/${activeBooking.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          peyMethod: chosen,
          phoneNumber,
          clientName: clientName.trim() || activeBooking.clientName,
          isDemoPesoMode,
        }),
      });
      const data = (await res.json()) as { agenda?: BusinessAgenda; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error generando cobro CoDi');
      if (data.agenda) setAgenda(data.agenda);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error enviando cobro CoDi';
      if (chosen === 'pn') {
        setPushError(msg);
      } else {
        showToast('err', msg);
      }
    } finally {
      setSendingPay(false);
    }
  };

  const handleConfirmDemo = async () => {
    if (!activeBooking) return;
    setConfirmingDemo(true);
    try {
      const res = await fetch(`/api/bookings/${activeBooking.id}/demo-confirm`, {
        method: 'POST',
      });
      const data = (await res.json()) as { agenda?: BusinessAgenda; error?: string };
      if (!res.ok) throw new Error(data.error || 'No se pudo confirmar');
      if (data.agenda) setAgenda(data.agenda);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error confirmando anticipo');
    } finally {
      setConfirmingDemo(false);
    }
  };

  const handleExpireHold = async (bookingId: string) => {
    setExpiringBookingId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/expire`, { method: 'POST' });
      const data = (await res.json()) as { agenda?: BusinessAgenda };
      if (data.agenda) setAgenda(data.agenda);
      if (bookingId === activeBookingId) setActiveBookingId(null);
    } finally {
      setExpiringBookingId(null);
    }
  };

  const handleReset = async () => {
    if (!agenda) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/businesses/${agenda.id}/reset`, { method: 'POST' });
      const data = (await res.json()) as { agenda?: BusinessAgenda };
      if (data.agenda) setAgenda(data.agenda);
      setActiveBookingId(null);
      showToast('ok', 'Agenda reiniciada.');
    } finally {
      setResetting(false);
    }
  };

  const handleTestIdempotency = async (bookingId: string) => {
    setTestingIdempotencyId(bookingId);
    try {
      await fetch(`/api/bookings/${bookingId}/test-idempotency`, { method: 'POST' });
    } finally {
      setTestingIdempotencyId(null);
    }
  };

  const clearConfirmedBooking = () => {
    localStorage.removeItem(`aparta_active_booking_${activeBusinessId}`);
    setActiveBookingId(null);
  };

  const exitClientOnlyMode = () => {
    setIsClientOnlyMode(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('vista');
    window.history.replaceState({}, '', url.toString());
  };

  // --- DEDICATED MOBILE-FIRST CLIENT FLOW (?vista=cliente) ---
  if (isClientOnlyMode) {
    if (loading || !agenda) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9]">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      );
    }

    return (
      <>
        {toast && (
          <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  toast.type === 'ok' ? 'bg-teal-600' : 'bg-orange-600'
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        <MobileClientBookingFlow
          agenda={agenda}
          config={config}
          selectedService={selectedService}
          onSelectService={setSelectedServiceId}
          activeBooking={activeBooking}
          clientName={clientName}
          onChangeClientName={setClientName}
          peyMethod={peyMethod}
          onChangePeyMethod={setPeyMethod}
          phoneNumber={phoneNumber}
          onChangePhoneNumber={setPhoneNumber}
          isDemoPesoMode={isDemoPesoMode}
          onToggleDemoPeso={() => setIsDemoPesoMode((v) => !v)}
          nowMs={nowMs}
          lockingSlotId={lockingSlotId}
          sendingPay={sendingPay}
          pushError={pushError}
          confirmingDemo={confirmingDemo}
          onHoldSlot={(slotId) => void handleClickAvailableSlot(slotId)}
          onDispatchPay={(override) => void handleDispatchPay(override)}
          onConfirmDemo={() => void handleConfirmDemo()}
          onExpireHold={(id) => void handleExpireHold(id)}
          onClearConfirmedBooking={clearConfirmedBooking}
          onBackToStudio={exitClientOnlyMode}
          onOpenPrivacy={() => setLegalModal('privacy')}
        />

        {legalModal && (
          <LegalModal
            mode={legalModal}
            githubRepoUrl={config?.githubRepoUrl}
            onClose={() => setLegalModal(null)}
          />
        )}
      </>
    );
  }

  const initials = agenda
    ? agenda.name
        .split(' ')
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : 'AP';

  const isHolding = activeBooking?.status === 'HOLD';
  const isConfirmed = activeBooking?.status === 'CONFIRMED';

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A]">
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                toast.type === 'ok' ? 'bg-teal-600' : 'bg-orange-600'
              }`}
            />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Clean Single-Bar Header */}
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
                <CalendarCheck2 className="h-4 w-4" />
              </div>
              <span className="font-display text-2xl font-bold leading-none text-slate-900">
                Aparta
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {businesses.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => selectBusiness(b.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    b.id === activeBusinessId
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDemoPesoMode((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                isDemoPesoMode
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDemoPesoMode ? 'bg-teal-600' : 'bg-slate-400'
                }`}
              />
              Demo $0.01 MXN
            </button>

            {config && (
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:inline-flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    config.peyMode === 'production' ? 'bg-teal-600' : 'bg-amber-500'
                  }`}
                />
                {config.peyMode === 'production' ? 'Producción' : 'Prueba local'}
              </span>
            )}

            {agenda && (
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="flex cursor-pointer items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">QR reservas</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              aria-label="Cómo funciona"
              className="flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cómo funciona</span>
            </button>

                        <a
              href="https://youtu.be/R5DJz6zPb8g"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              <span>▶</span>
              Video Demo
            </a>
            <a
              href="https://wa.me/?text=Hola,%20paga%20tu%20cobro%20CoDi%20($0%20comisi%C3%B3n)%20aqu%C3%AD:%20https://aparta.onrender.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              WhatsApp
            </a>
            {config?.githubRepoUrl ? (
              <a
                href={config.githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>Ver el código</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setLegalModal('code')}
                className="flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>Ver el código</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Redesigned 2-Column Studio */}
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Crisp Hero */}
        <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white px-3.5 py-1 text-[11px] font-bold tracking-wide text-indigo-700 shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              Hackatón México 2026 · Proyecto participante
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              Reserva en segundos. Cero plantones.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Elige un servicio y toca un horario libre: el lugar se aparta 5 minutos y se confirma
              al instante cuando entra el anticipo por CoDi® ($0 comisión).
            </p>
          </div>

          {agenda && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs">
              <div>
                <span className="text-[11px] text-slate-400">Confirmadas</span>
                <p className="font-display text-base font-bold text-teal-700">
                  {agenda.confirmedCount}
                </p>
              </div>
              <div className="h-7 w-px bg-slate-200" />
              <div>
                <span className="text-[11px] text-slate-400">Anticipos</span>
                <p className="font-display text-base font-bold text-slate-900">
                  ${agenda.collectedDepositsMxn.toFixed(0)} MXN
                </p>
              </div>
              <div className="h-7 w-px bg-slate-200" />
              <div>
                <span className="text-[11px] text-slate-400">Liberados</span>
                <p className="font-display text-base font-bold text-orange-600">
                  {agenda.releasedHoldsCount}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={resetting}
                className="ml-1 flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          )}
        </div>

        {loading || !agenda ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-slate-400" />
          </div>
        ) : (
          <>
            {/* 2-COLUMN WORKSPACE: LEFT (Service + Live Schedule) | RIGHT (Sticky Checkout / Pass) */}
                    {/* Quick-start 3-step bar */}
        <div className=" flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white/90 px-4 py-2.5 text-xs font-medium text-neutral-700 shadow-2xs">
          <span className="font-bold text-neutral-900">Cómo probar en 3 pasos:</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">1. Elige servicio y horario libre</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">2. Paga anticipo CoDi® ($0.01 Demo)</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">3. Cita confirmada en vivo</span>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* LEFT COLUMN: 7 cols */}
              <div className="space-y-6 lg:col-span-7">
                {/* Step 1: Business Strip + Service Selector */}
                <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 font-display text-base font-bold text-white">
                        {initials}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-xl font-bold text-slate-900">
                            {agenda.name}
                          </h2>
                          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                            {agenda.category}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {agenda.location}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="h-3 w-3" /> {agenda.specialistLabel}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    1. Elige el servicio
                  </p>

                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {agenda.services.map((svc) => {
                      const active = svc.id === selectedService?.id;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => setSelectedServiceId(svc.id)}
                          className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900">{svc.name}</p>
                            {active && (
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                                <Check className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div className="mt-3 space-y-1 text-xs">
                            <p className="text-slate-500">
                              {svc.durationMin} min · Total ${svc.fullPriceMxn}
                            </p>
                            <p className="font-bold text-indigo-700">
                              Anticipo ${isDemoPesoMode ? '0.01' : svc.depositMxn} MXN
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Step 2: Spacious 3-Column Live Schedule Grid */}
                <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        2. Toca un horario libre ({agenda.dateLabel.toLowerCase()})
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-indigo-500" /> Libre
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-orange-500" /> Apartado 5 min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-teal-600" /> Confirmada
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2 md:grid-cols-3">
                    {agenda.slots.map((slot) => {
                      const booking = slot.bookingId
                        ? agenda.bookings.find((b) => b.id === slot.bookingId)
                        : null;

                      if (slot.status === 'available') {
                        const isBusy = lockingSlotId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={isHolding || isBusy}
                            onClick={() => void handleClickAvailableSlot(slot.id)}
                            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <div className="flex w-full items-center justify-between">
                              <span className="font-mono text-lg font-bold text-slate-900">
                                {slot.timeLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white">
                                {isBusy ? 'Apartando...' : 'Reservar'}
                                {!isBusy && <ArrowRight className="h-3 w-3" />}
                              </span>
                            </div>
                            <p className="mt-3 text-xs text-slate-500">
                              {selectedService ? selectedService.name : 'Disponible'}
                            </p>
                          </button>
                        );
                      }

                      if (slot.status === 'held') {
                        const isFocused = slot.bookingId === activeBookingId;
                        return (
                          <div
                            key={slot.id}
                            className={`flex flex-col justify-between rounded-2xl border p-4 ${
                              isFocused
                                ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-400'
                                : 'border-orange-300 bg-orange-50/70'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-lg font-bold text-slate-900">
                                  {slot.timeLabel}
                                </span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 font-mono text-[11px] font-bold text-orange-800">
                                  <Clock className="h-3 w-3" />
                                  {formatCountdown(slot.holdExpiresAt, nowMs)}
                                </span>
                              </div>
                              <p className="mt-2 text-xs font-bold text-slate-900">
                                {slot.clientName}
                              </p>
                              <p className="text-[11px] text-orange-800">{slot.serviceName}</p>
                            </div>

                            <div className="mt-3 space-y-1.5">
                              {slot.bookingId && !isFocused && (
                                <button
                                  type="button"
                                  onClick={() => setActiveBookingId(slot.bookingId!)}
                                  className="w-full cursor-pointer rounded-xl bg-indigo-600 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700"
                                >
                                  Retomar cobro CoDi
                                </button>
                              )}
                              {slot.bookingId && (
                                <button
                                  type="button"
                                  onClick={() => void handleExpireHold(slot.bookingId!)}
                                  disabled={expiringBookingId === slot.bookingId}
                                  className="w-full cursor-pointer rounded-xl border border-orange-300 bg-white py-1.5 text-[11px] font-semibold text-orange-800 hover:bg-orange-100"
                                >
                                  {expiringBookingId === slot.bookingId
                                    ? 'Liberando...'
                                    : 'Simular expiración'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={slot.id}
                          className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-teal-50/55 p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-lg font-bold text-slate-900">
                                {slot.timeLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                                <CheckCircle2 className="h-3 w-3" />
                                Confirmada
                              </span>
                            </div>
                            <p className="mt-2 text-xs font-bold text-slate-900">
                              {slot.clientName}
                            </p>
                            <p className="text-[11px] text-slate-600">{slot.serviceName}</p>
                            <p className="mt-1 text-[11px] font-semibold text-teal-700">
                              Anticipo ${slot.depositMxn} CoDi ✓
                            </p>
                          </div>

                          {booking && !booking.id.startsWith('bk_seed_') && (
                            <button
                              type="button"
                              onClick={() => void handleTestIdempotency(booking.id)}
                              disabled={testingIdempotencyId === booking.id}
                              className="mt-3 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-teal-200 bg-white py-1.5 text-[11px] font-semibold text-slate-600 hover:border-slate-400"
                            >
                              <ShieldCheck className="h-3 w-3 text-teal-700" />
                              {testingIdempotencyId === booking.id
                                ? 'Probando...'
                                : `Idempotencia (${booking.idempotencyBlocked})`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* RIGHT COLUMN: 5 cols — Sticky Reservation & CoDi Checkout Panel */}
              <aside className="lg:sticky lg:top-6 lg:col-span-5">
                {isConfirmed && activeBooking ? (
                  /* STATE C: DIGITAL CHECK-IN PASS */
                  <div className="overflow-hidden rounded-3xl border border-teal-200 bg-white shadow-xl shadow-slate-200/60">
                    <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-teal-600 p-6 text-center text-white">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-200" />
                        Cita confirmada con CoDi® ($0 comisión)
                      </span>
                      <h3 className="mt-3 font-display text-2xl font-bold">
                        {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                      </h3>
                      <p className="mt-1 text-sm text-indigo-100">
                        A nombre de <strong>{activeBooking.clientName}</strong>
                      </p>

                      {activeBooking.passQrDataUrl && (
                        <img
                          src={activeBooking.passQrDataUrl}
                          alt="Pase de Cita"
                          className="mx-auto mt-5 h-36 w-36 rounded-2xl bg-white p-2 shadow-md"
                        />
                      )}

                      <p className="mt-4 text-xs text-teal-100">
                        Anticipo pagado:{' '}
                        <strong>${activeBooking.chargedAmountMxn.toFixed(2)} MXN</strong> · Resta en
                        sucursal: $
                        {Math.max(0, activeBooking.fullPriceMxn - activeBooking.depositMxn).toFixed(
                          2
                        )}{' '}
                        MXN
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3 p-5">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Imprimir pase
                      </button>
                      <button
                        type="button"
                        onClick={clearConfirmedBooking}
                        className="cursor-pointer rounded-2xl bg-indigo-600 py-3 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        Agendar otra cita
                      </button>
                    </div>
                  </div>
                ) : isHolding && activeBooking ? (
                  /* STATE B: 5-MIN HOLD & CODI CHECKOUT */
                  <div className="overflow-hidden rounded-3xl border border-orange-300 bg-white shadow-xl shadow-orange-100/70">
                    <div className="flex items-center justify-between border-b border-orange-200 bg-orange-50 px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-orange-800">
                        <Clock className="h-4 w-4" />
                        Horario apartado · {formatCountdown(activeBooking.holdExpiresAt, nowMs)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleExpireHold(activeBooking.id)}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-slate-600 hover:text-slate-900"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Soltar horario
                      </button>
                    </div>

                    <div className="space-y-4 p-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          3. Paga tu anticipo para confirmar
                        </p>
                        <h3 className="mt-1 font-display text-2xl font-bold text-slate-900">
                          {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                        </h3>
                        <div className="mt-2 flex items-baseline gap-2">
                          <span className="font-display text-3xl font-bold text-indigo-700">
                            ${(isDemoPesoMode ? 0.01 : activeBooking.depositMxn).toFixed(2)} MXN
                          </span>
                          {isDemoPesoMode && activeBooking.depositMxn > 0.01 && (
                            <span className="text-xs font-semibold text-teal-700">
                              (Demo $0.01 · real ${activeBooking.depositMxn})
                            </span>
                          )}
                        </div>
                      </div>

                      {!activeBooking.peyMethod ? (
                        <div className="space-y-3.5 pt-1">
                          <input
                            type="text"
                            value={clientName}
                            onChange={(e) => setClientName(e.target.value)}
                            placeholder="Tu nombre completo (ej. Sofía M.)"
                            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                          />

                          <div className="flex rounded-2xl border border-slate-200 bg-slate-100 p-1">
                            <button
                              type="button"
                              onClick={() => setPeyMethod('pn')}
                              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold ${
                                peyMethod === 'pn'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-500'
                              }`}
                            >
                              <Smartphone className="h-3.5 w-3.5 text-indigo-600" />
                              Push (/codi/pn)
                            </button>
                            <button
                              type="button"
                              onClick={() => setPeyMethod('qr')}
                              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold ${
                                peyMethod === 'qr'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-500'
                              }`}
                            >
                              <QrCode className="h-3.5 w-3.5 text-indigo-600" />
                              Código QR (/codi/qr)
                            </button>
                          </div>

                          {peyMethod === 'pn' && (
                            <input
                              type="tel"
                              maxLength={14}
                              value={phoneNumber}
                              onChange={(e) => setPhoneNumber(e.target.value)}
                              placeholder="Tu celular a 10 dígitos (ej. 5512345678)"
                              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                            />
                          )}

                          <button
                            type="button"
                            disabled={
                              sendingPay ||
                              (peyMethod === 'pn' && phoneNumber.replace(/\D/g, '').length < 10)
                            }
                            onClick={() => void handleDispatchPay()}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-xs font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-40"
                          >
                            {sendingPay && <Loader2 className="h-4 w-4 animate-spin" />}
                            {peyMethod === 'pn' ? 'Enviar cobro CoDi' : 'Generar QR CoDi'}
                          </button>

                          {pushError && (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[11px] text-amber-900">
                              <p className="font-bold">No se pudo enviar el Push ({pushError}).</p>
                              <button
                                type="button"
                                onClick={() => {
                                  setPeyMethod('qr');
                                  void handleDispatchPay('qr');
                                }}
                                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2 text-[11px] font-bold text-white hover:bg-indigo-700"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                Generar Código QR CoDi en su lugar
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
                          {activeBooking.peyMethod === 'qr' && activeBooking.peyQrDataUrl ? (
                            <>
                              <img
                                src={activeBooking.peyQrDataUrl}
                                alt="QR CoDi"
                                className="mx-auto h-40 w-40 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
                              />
                              <p className="text-xs font-bold text-slate-900">
                                Escanea este QR en la sección CoDi de tu banco
                              </p>
                            </>
                          ) : (
                            <>
                              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
                                <Loader2 className="h-6 w-6 animate-spin" />
                              </div>
                              <p className="text-xs font-bold text-slate-900">
                                Push CoDi enviado al ***{activeBooking.phoneNumber?.slice(-4)}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Confirmando en vivo antes de que expire el reloj...
                              </p>
                            </>
                          )}

                          <div className="space-y-1.5 pt-1">
                            <button
                              type="button"
                              disabled={confirmingDemo}
                              onClick={() => void handleConfirmDemo()}
                              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-teal-600 bg-teal-50 py-3 text-xs font-bold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
                            >
                              {confirmingDemo ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                              )}
                              Simular anticipo (vista rápida)
                            </button>
                            <p className="text-[10px] text-slate-500">
                              Opcional sin banco a la mano · CoDi real activo
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* STATE A: IDLE RESERVATION SUMMARY CARD */
                  <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                      3. Tu resumen de apartado
                    </span>

                    <h3 className="mt-3 font-display text-2xl font-bold text-slate-900">
                      {selectedService ? selectedService.name : 'Selecciona un servicio'}
                    </h3>
                    {selectedService && (
                      <p className="mt-1 text-xs text-slate-500">
                        Duración {selectedService.durationMin} min · Total servicio $
                        {selectedService.fullPriceMxn} MXN
                      </p>
                    )}

                    <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-semibold text-slate-600">
                          Anticipo CoDi® ($0 comisión)
                        </span>
                        <span className="font-display text-2xl font-bold text-indigo-700">
                          $
                          {selectedService
                            ? (isDemoPesoMode ? 0.01 : selectedService.depositMxn).toFixed(2)
                            : '0.00'}{' '}
                          MXN
                        </span>
                      </div>
                      {isDemoPesoMode && selectedService && (
                        <p className="mt-1 text-[11px] font-semibold text-teal-700">
                          Modo Demo $0.01 MXN activo (anticipo real ${selectedService.depositMxn})
                        </p>
                      )}
                    </div>

                    <div className="mt-4">
                      <label className="block text-xs font-bold text-slate-700">
                        Nombre de quien asiste (opcional)
                      </label>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Ej. Sofía M."
                        className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="mt-5 rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/45 p-4 text-xs text-indigo-900">
                      <p className="font-bold">Siguiente paso:</p>
                      <p className="mt-0.5 leading-relaxed text-indigo-800">
                        Haz clic en cualquier horario libre de la agenda a la izquierda para
                        bloquearlo por 5 minutos y generar tu cobro CoDi®.
                      </p>
                    </div>
                  </div>
                )}
              </aside>
            </div>

            {/* Client Pocket Preview & Story/Roadmap */}
            <ClientMobilePreview
              agenda={agenda}
              selectedService={selectedService}
              activeBooking={activeBooking}
              clientName={clientName}
              isDemoPesoMode={isDemoPesoMode}
            />

            <LiveEngineShowcase />
        <ProjectStorySection
              githubRepoUrl={config?.githubRepoUrl}
              onOpenCodeModal={() => setLegalModal('code')}
            />
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200/80 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <div className="space-y-1">
            <p className="font-medium text-slate-800">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>Aparta</strong> integra pagos CoDi® mediante el API de pey. No es un producto
              oficial de pey ni de Banco de México. Negocios y citas precargadas son ficticios para
              demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-slate-900">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="cursor-pointer hover:underline"
            >
              Aviso de Privacidad
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="cursor-pointer hover:underline"
            >
              Cómo funciona
            </button>
          </div>
        </div>
      </footer>

      {showQrModal && agenda && (
        <BookingQrModal
          businessId={agenda.id}
          businessName={agenda.name}
          location={agenda.location}
          onClose={() => setShowQrModal(false)}
        />
      )}

      {legalModal && (
        <LegalModal
          mode={legalModal}
          githubRepoUrl={config?.githubRepoUrl}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}
