import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Printer,
  QrCode,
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
import { CompactMenu } from './components/CompactMenu';
import { RevealSection } from './components/RevealSection';
import { ReceiptModal } from './components/ReceiptModal';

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
  const [showPassReceipt, setShowPassReceipt] = useState(false);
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
        // ignore
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [activeBooking?.id, activeBooking?.status, activeBooking?.peyMethod, config?.peyMode]);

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
      setClientName('');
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

  if (isClientOnlyMode) {
    if (loading || !agenda) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FFF8F5]">
          <Loader2 className="h-7 w-7 animate-spin text-[#BE185D]" />
        </div>
      );
    }

    return (
      <>
        {toast && (
          <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] pointer-events-auto max-w-sm rounded-2xl border border-[#F3DCE4] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${toast.type === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'}`} />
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
          onToggleDemoPeso={() => {
            setIsDemoPesoMode((v) => {
              const next = !v;
              showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
              return next;
            });
          }}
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
          <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />
        )}
      </>
    );
  }

  const isHolding = activeBooking?.status === 'HOLD';
  const isConfirmed = activeBooking?.status === 'CONFIRMED';

  return (
    <div className="min-h-screen bg-[#FFF8F5] text-[#2D1E22]">
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] pointer-events-auto max-w-sm rounded-2xl border border-[#F3DCE4] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${toast.type === 'ok' ? 'bg-emerald-600' : 'bg-amber-600'}`} />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Boutique Wellness Minimal Nav */}
      <header className="sticky top-0 z-30 border-b border-[#F3DCE4] bg-[#FFF8F5]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-10">
          <div className="flex items-center gap-2.5">
            <span className="text-xl font-bold tracking-tight text-[#2D1E22]">Aparta</span>
            <span className="hidden text-sm text-[#9D174D] sm:inline">· Estudio &amp; Spa</span>
          </div>

          <div className="flex items-center gap-5 text-sm font-semibold text-[#6E4F58]">
            <a href="#agenda-studio" className="hidden hover:text-[#2D1E22] sm:inline">
              Agenda hoy
            </a>
            <CompactMenu
              isDemoPesoMode={isDemoPesoMode}
              onToggleDemoPeso={() => {
                setIsDemoPesoMode((v) => {
                  const next = !v;
                  showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
                  return next;
                });
              }}
              peyMode={config?.peyMode}
              videoUrl="https://youtu.be/RaPi3P9IoJ4"
              githubRepoUrl={config?.githubRepoUrl}
              onOpenQr={agenda ? () => setShowQrModal(true) : undefined}
              onReset={agenda ? () => void handleReset() : undefined}
              resetting={resetting}
              onOpenHowTo={() => setLegalModal('howto')}
              onOpenCode={() => setLegalModal('code')}
              onOpenPrivacy={() => setLegalModal('privacy')}
            />
          </div>
        </div>
      </header>

      {/* Centered Editorial Wellness Hero */}
      <section className="mx-auto max-w-4xl px-5 pt-10 pb-10 text-center sm:px-10">
        <span className="inline-block rounded-full bg-[#FCE7F3] px-4 py-1.5 text-[11px] font-bold tracking-wider text-[#9D174D] uppercase">
          Cero citas fantasma · Anticipo CoDi®
        </span>
        <h1 className="font-editorial mt-4 text-5xl leading-[0.96] font-semibold text-[#2D1E22] sm:text-7xl">
          Reserva tu lugar con <em className="italic font-medium text-[#BE185D]">anticipo instantáneo.</em>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#6E4F58] sm:text-lg">
          Bloquea el horario por 5 minutos, cobra el anticipo con QR o Push CoDi® sin comisiones y
          confirma la cita en automático.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => selectBusiness(b.id)}
              className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
                b.id === activeBusinessId
                  ? 'bg-[#2D1E22] text-white shadow-sm'
                  : 'border border-[#F3DCE4] bg-white text-[#6E4F58] hover:border-[#BE185D]'
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>
      </section>

      <main id="agenda-studio" className="mx-auto max-w-7xl space-y-10 px-5 pb-12 sm:px-10">
        {loading || !agenda ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#BE185D]" />
          </div>
        ) : (
          <>
            <RevealSection>
              <div className="grid items-start gap-8 lg:grid-cols-12">
                {/* Left 7 Cols: Studio Calendar & Service Cards */}
                <div className="min-w-0 space-y-6 lg:col-span-7">
                  <div className="rounded-[28px] border border-[#F3DCE4] bg-white p-7 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F8EAEF] pb-4">
                      <div>
                        <div className="text-[11px] font-bold tracking-wider text-[#9D174D] uppercase">
                          {agenda.dateLabel} · {agenda.location}
                        </div>
                        <h2 className="font-editorial mt-0.5 text-3xl font-semibold">
                          {agenda.name}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#7C5D66]">
                          <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {agenda.category}</span>
                          <span className="inline-flex items-center gap-1"><UserCheck className="h-3 w-3" /> {agenda.specialistLabel}</span>
                        </div>
                      </div>
                      <span className="hold-badge-pulse inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-[11px] font-bold text-amber-900">
                        <Clock className="h-3.5 w-3.5" />
                        {isHolding && activeBooking
                          ? `Bloqueo ${formatCountdown(activeBooking.holdExpiresAt, nowMs)}`
                          : 'Bloqueo 5 min'}
                      </span>
                    </div>

                    {/* Services */}
                    <p className="mt-5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#9D174D] uppercase">
                      <Sparkles className="h-3.5 w-3.5" /> 1. Elige el servicio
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
                                ? 'border-[#BE185D] bg-[#FDF2F8] ring-1 ring-[#BE185D]'
                                : 'border-[#F3DCE4] bg-[#FFFDFC] hover:border-[#BE185D]/50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-bold">{svc.name}</p>
                              {active && (
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#BE185D] text-white">
                                  <Check className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                            <div className="mt-3 space-y-1 text-xs">
                              <p className="text-[#7C5D66]">{svc.durationMin} min · ${svc.fullPriceMxn}</p>
                              <p className="font-bold text-[#BE185D]">
                                Anticipo ${isDemoPesoMode ? '0.01' : svc.depositMxn} MXN
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Day-Calendar Time Slot Grid */}
                    <p className="mt-6 text-[11px] font-bold tracking-wider text-[#9D174D] uppercase">
                      2. Toca un horario libre
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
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
                              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#F3DCE4] bg-[#FFFDFC] p-4 text-left transition hover:-translate-y-0.5 hover:border-[#BE185D] hover:bg-[#FDF2F8]/60 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <div className="flex w-full items-center justify-between">
                                <span className="font-mono text-base font-bold">{slot.timeLabel}</span>
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FCE7F3] px-2 py-0.5 text-[10px] font-bold text-[#9D174D] group-hover:bg-[#BE185D] group-hover:text-white">
                                  {isBusy ? 'Apartando...' : 'Apartar'}
                                  {!isBusy && <ArrowRight className="h-3 w-3" />}
                                </span>
                              </div>
                              <p className="mt-2.5 text-xs font-semibold text-emerald-700">● Disponible</p>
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
                                  ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-400'
                                  : 'border-amber-300 bg-amber-50/70'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-base font-bold">{slot.timeLabel}</span>
                                  <span className="font-mono text-[11px] font-bold text-amber-800">
                                    {formatCountdown(slot.holdExpiresAt, nowMs)}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-xs font-bold">{slot.clientName}</p>
                              </div>
                              {slot.bookingId && (
                                <button
                                  type="button"
                                  onClick={() => void handleExpireHold(slot.bookingId!)}
                                  disabled={expiringBookingId === slot.bookingId}
                                  className="mt-2.5 w-full cursor-pointer rounded-xl border border-amber-300 bg-white py-1 text-[11px] font-semibold text-amber-900"
                                >
                                  {expiringBookingId === slot.bookingId ? 'Liberando...' : 'Liberar'}
                                </button>
                              )}
                            </div>
                          );
                        }

                        return (
                          <div key={slot.id} className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-base font-bold">{slot.timeLabel}</span>
                                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                              </div>
                              <p className="mt-1.5 text-xs font-bold">{slot.clientName}</p>
                              <p className="text-[11px] font-semibold text-emerald-700">Confirmada ✓</p>
                            </div>
                            {booking && !booking.id.startsWith('bk_seed_') && (
                              <button
                                type="button"
                                onClick={() => void handleTestIdempotency(booking.id)}
                                disabled={testingIdempotencyId === booking.id}
                                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-white py-1 text-[10px] font-semibold text-slate-600"
                              >
                                <ShieldCheck className="h-3 w-3 text-emerald-700" />
                                Anti-duplicado ({booking.idempotencyBlocked})
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Floating Mobile Client Confirmation Card */}
                <aside className="min-w-0 lg:sticky lg:top-24 lg:col-span-5">
                  {isConfirmed && activeBooking ? (
                    <div className="overflow-hidden rounded-[32px] border border-emerald-200 bg-white shadow-xl">
                      <div className="bg-gradient-to-br from-[#BE185D] to-[#831843] p-6 text-center text-white">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Cita confirmada con CoDi®
                        </span>
                        <h3 className="font-editorial mt-3 text-3xl font-semibold">
                          {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                        </h3>
                        <p className="mt-1 text-sm text-pink-100">
                          A nombre de <strong>{activeBooking.clientName}</strong>
                        </p>
                        {activeBooking.passQrDataUrl && (
                          <img
                            src={activeBooking.passQrDataUrl}
                            alt="Pase de Cita"
                            className="mx-auto mt-5 h-36 w-36 rounded-2xl bg-white p-2 shadow-md"
                          />
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3 p-5">
                        <button
                          type="button"
                          onClick={() => setShowPassReceipt(true)}
                          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-[#F3DCE4] py-3 text-xs font-bold"
                        >
                          <Printer className="h-3.5 w-3.5" /> Imprimir pase
                        </button>
                        <button
                          type="button"
                          onClick={clearConfirmedBooking}
                          className="cursor-pointer rounded-2xl bg-[#BE185D] py-3 text-xs font-bold text-white"
                        >
                          Agendar otra cita
                        </button>
                      </div>
                    </div>
                  ) : isHolding && activeBooking ? (
                    <div className="overflow-hidden rounded-[32px] border border-[#F3DCE4] bg-white shadow-xl">
                      <div className="flex items-center justify-between border-b border-[#F3DCE4] bg-[#FDF2F8] px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#9D174D]">
                          <Clock className="h-4 w-4" /> Apartado · {formatCountdown(activeBooking.holdExpiresAt, nowMs)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleExpireHold(activeBooking.id)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#6E4F58]"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" /> Soltar
                        </button>
                      </div>

                      <div className="space-y-4 p-6">
                        <div>
                          <span className="text-[11px] font-bold tracking-wider text-[#BE185D] uppercase">
                            Confirmación en celular
                          </span>
                          <h3 className="font-editorial mt-1 text-3xl font-semibold">
                            {activeBooking.timeLabel} hrs · {activeBooking.serviceName}
                          </h3>
                          <div className="mt-1 text-2xl font-extrabold text-[#BE185D]">
                            ${(isDemoPesoMode ? 0.01 : activeBooking.depositMxn).toFixed(2)} MXN
                          </div>
                        </div>

                        {!activeBooking.peyMethod ? (
                          <div className="space-y-3">
                            <input
                              type="text"
                              value={clientName}
                              onChange={(e) => setClientName(e.target.value)}
                              placeholder="Tu nombre completo"
                              className="w-full rounded-2xl border border-[#F3DCE4] bg-[#FFF8F5] px-4 py-2.5 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setPeyMethod('pn')}
                                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                                  peyMethod === 'pn' ? 'border-[#BE185D] bg-[#FDF2F8] text-[#9D174D]' : 'border-[#F3DCE4]'
                                }`}
                              >
                                <Smartphone className="h-3.5 w-3.5" /> Push CoDi®
                              </button>
                              <button
                                type="button"
                                onClick={() => setPeyMethod('qr')}
                                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                                  peyMethod === 'qr' ? 'border-[#BE185D] bg-[#FDF2F8] text-[#9D174D]' : 'border-[#F3DCE4]'
                                }`}
                              >
                                <QrCode className="h-3.5 w-3.5" /> QR CoDi®
                              </button>
                            </div>
                            {peyMethod === 'pn' && (
                              <input
                                type="tel"
                                maxLength={14}
                                value={phoneNumber}
                                onChange={(e) => setPhoneNumber(e.target.value)}
                                placeholder="Celular a 10 dígitos"
                                className="w-full rounded-2xl border border-[#F3DCE4] bg-[#FFF8F5] px-4 py-2.5 font-mono text-xs"
                              />
                            )}
                            <button
                              type="button"
                              disabled={sendingPay || (peyMethod === 'pn' && phoneNumber.replace(/\D/g, '').length < 10)}
                              onClick={() => void handleDispatchPay()}
                              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#BE185D] py-3.5 text-xs font-bold text-white hover:bg-[#9D174D] disabled:opacity-40"
                            >
                              {sendingPay && <Loader2 className="h-4 w-4 animate-spin" />}
                              {peyMethod === 'pn' ? 'Enviar cobro CoDi®' : 'Generar QR CoDi®'}
                            </button>
                            {pushError && (
                              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
                                <p className="font-bold">{pushError}</p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPeyMethod('qr');
                                    void handleDispatchPay('qr');
                                  }}
                                  className="mt-2 w-full cursor-pointer rounded-lg bg-[#BE185D] py-1.5 font-bold text-white"
                                >
                                  Generar QR CoDi® en su lugar
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-3 rounded-2xl border border-[#F3DCE4] bg-[#FFF8F5] p-5 text-center">
                            {activeBooking.peyMethod === 'qr' && activeBooking.peyQrDataUrl ? (
                              <img
                                src={activeBooking.peyQrDataUrl}
                                alt="QR CoDi"
                                className="mx-auto h-40 w-40 rounded-2xl border border-[#F3DCE4] bg-white p-1.5"
                              />
                            ) : (
                              <p className="text-xs font-bold">
                                Push CoDi enviado al ***{activeBooking.phoneNumber?.slice(-4)}
                              </p>
                            )}
                            <button
                              type="button"
                              disabled={confirmingDemo}
                              onClick={() => void handleConfirmDemo()}
                              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Simular anticipo (vista rápida)
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-[32px] border border-[#F3DCE4] bg-white p-7 shadow-xl">
                      <div className="text-[11px] font-bold tracking-wider text-[#BE185D] uppercase">
                        Confirmación en celular
                      </div>
                      <h3 className="font-editorial mt-1 text-3xl font-semibold">
                        Anticipo de tu cita
                      </h3>
                      <div className="mt-4 rounded-2xl bg-[#FFF8F5] p-4 text-xs">
                        <div className="flex justify-between">
                          <span>Servicio</span>
                          <strong>{selectedService?.name || 'Selecciona'}</strong>
                        </div>
                        <div className="mt-2 flex items-center justify-between font-bold text-[#BE185D]">
                          <span>Anticipo hoy</span>
                          <span className="flex items-center gap-1.5">
                            <span>${selectedService ? selectedService.depositMxn.toFixed(2) : '0.00'} MXN</span>
                            {isDemoPesoMode && (
                              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                Demo $0.01
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Tu nombre (ej. Sofía M.)"
                        className="mt-4 w-full rounded-2xl border border-[#F3DCE4] bg-[#FFF8F5] px-4 py-2.5 text-xs"
                      />
                      <p className="mt-4 rounded-2xl border border-dashed border-[#FBCFE8] bg-[#FDF2F8]/60 p-4 text-xs leading-relaxed text-[#6E4F58]">
                        Toca cualquier horario disponible en el calendario para bloquearlo 5 minutos y
                        generar tu QR o Push CoDi®.
                      </p>
                    </div>
                  )}
                </aside>
              </div>
            </RevealSection>

            <RevealSection delayMs={60}>
              <ClientMobilePreview
                agenda={agenda}
                selectedService={selectedService}
                activeBooking={activeBooking}
                clientName={clientName}
                isDemoPesoMode={isDemoPesoMode}
              />
            </RevealSection>

            <RevealSection delayMs={120}>
              <ProjectStorySection
                githubRepoUrl={config?.githubRepoUrl}
                onOpenCodeModal={() => setLegalModal('code')}
              />
            </RevealSection>
          </>
        )}
      </main>

      <footer className="border-t border-[#F3DCE4] bg-white py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-[#7C5D66] sm:px-10">
          <div className="space-y-1">
            <p className="font-medium text-[#2D1E22]">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>Aparta</strong> integra pagos CoDi® mediante el API de pey. No es un producto
              oficial de pey ni de Banco de México. Negocios y citas precargadas son ficticios para
              demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-[#2D1E22]">
            <button type="button" onClick={() => setLegalModal('privacy')} className="cursor-pointer hover:underline">
              Aviso de Privacidad
            </button>
            <button type="button" onClick={() => setLegalModal('howto')} className="cursor-pointer hover:underline">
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
        <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />
      )}

      {showPassReceipt && agenda && activeBooking && (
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
            { label: 'Precio total del servicio', value: `$${activeBooking.fullPriceMxn.toFixed(2)} MXN` },
            { label: 'Resta en sucursal', value: `$${Math.max(0, activeBooking.fullPriceMxn - activeBooking.depositMxn).toFixed(2)} MXN` },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          totalLabel="Anticipo liquidado con CoDi®"
          totalValue={`$${activeBooking.depositMxn.toFixed(2)} MXN`}
          demoNote={
            activeBooking.chargedAmountMxn === 0.01
              ? 'Modo Demo Jurado: cobro real enviado a Banxico CoDi® por $0.01 MXN'
              : undefined
          }
          qrDataUrl={activeBooking.passQrDataUrl}
          qrCaption="Presenta este QR al llegar a tu cita"
        />
      )}
    </div>
  );
}
