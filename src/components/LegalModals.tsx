import { useEffect } from 'react';
import { Code2, ExternalLink, X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'howto' | 'code';
  githubRepoUrl?: string;
  onClose: () => void;
}

export function LegalModal({ mode, githubRepoUrl, onClose }: LegalModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#DCE3EE] bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="sticky top-0 float-right cursor-pointer rounded-full border border-[#DCE3EE] bg-[#F4F7FB] p-1.5 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed text-slate-600">
            <h3 className="font-display text-2xl font-bold text-[#0F172A]">
              Aviso de Privacidad · Aparta
            </h3>
            <p>
              Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los
              Particulares (LFPDPPP), <strong>Aparta</strong> informa que el nombre del cliente y
              el número celular a 10 dígitos (cuando se elige Notificación Push CoDi®) se utilizan
              únicamente para reservar el horario seleccionado, emitir el anticipo CoDi® y generar
              el pase digital de asistencia.
            </p>
            <p>
              Los anticipos se acreditan directamente a la cuenta del comercio mediante el API de{' '}
              <strong>pey</strong> y la red <strong>CoDi®</strong> de Banco de México. Aparta no
              almacena contraseñas bancarias ni datos de tarjetas.
            </p>
            <p>
              Los establecimientos, especialistas y citas precargadas son ficticios para
              demostración en el Hackatón México 2026.
            </p>
            <p>
              <strong>Sin custodia de fondos:</strong> los cobros se liquidan directamente de cuenta a cuenta vía <strong>Banxico CoDi® / SPEI</strong> mediante la API de <strong>pey</strong> ($0.00 comisión bancaria), conforme a los lineamientos de interoperabilidad CoDi® y cumplimiento LFPDPPP.
            </p>
            <p>
              <strong>Analítica anónima de usabilidad:</strong> utilizamos Microsoft Clarity con enmascaramiento estricto de campos únicamente para analizar navegación y mejorar la experiencia de la demostración; nunca se capturan números telefónicos, RFC, CLABE ni datos bancarios.
            </p>
          </div>
        ) : mode === 'code' ? (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-center gap-2 text-indigo-600">
              <Code2 className="h-4 w-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Arquitectura técnica · Aparta
              </span>
            </div>
            <h3 className="font-display text-2xl font-bold text-[#0F172A]">
              Cómo está construido Aparta
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">1. Bloqueo atómico anti-doble reserva</p>
                <p className="mt-1">
                  Al tocar un horario, SQLite bloquea el slot por 5 minutos (
                  <code className="font-mono">HOLD_SECONDS=300</code>) con un sweeper en servidor que
                  lo libera automáticamente si el reloj vence sin anticipo.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">2. Anticipos CoDi® con API de pey</p>
                <p className="mt-1">
                  Emite solicitudes bancarias reales con{' '}
                  <code className="font-mono">POST /codi/pn</code> y{' '}
                  <code className="font-mono">POST /codi/qr</code>, verificando estatus vía{' '}
                  <code className="font-mono">Standard Webhooks</code> (HMAC) y polling en vivo.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">3. Idempotencia + Pase QR en vivo</p>
                <p className="mt-1">
                  Al confirmar el anticipo, genera un Pase Digital con código QR y actualiza todas las
                  pantallas conectadas por Server-Sent Events (SSE).
                </p>
              </div>
            </div>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Abrir repositorio en GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                Stack: React 19 + Vite + Tailwind + Express + SQLite (Node 24). Agrega{' '}
                <code className="font-mono">GITHUB_REPO_URL</code> en Render para enlazar directo al
                repositorio público.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <h3 className="font-display text-2xl font-bold text-[#0F172A]">
              ¿Cómo elimina los plantones Aparta?
            </h3>
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">
                  1. El cliente elige servicio y aparta un horario por 5 minutos
                </p>
                <p className="mt-1">
                  Mientras realiza su pago, el lugar se bloquea en la base de datos para evitar
                  reservas duplicadas.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">
                  2. Paga su anticipo con CoDi Push o QR (sin capturas falsas)
                </p>
                <p className="mt-1">
                  El negocio recibe el dinero al instante con $0 comisión y sin tener que revisar
                  pantallazos de transferencia por WhatsApp.
                </p>
              </div>
              <div className="rounded-2xl border border-[#DCE3EE] bg-[#F4F7FB] p-3.5">
                <p className="font-bold text-[#0F172A]">
                  3. Confirmación automática o liberación del horario
                </p>
                <p className="mt-1">
                  Al caer el webhook verificado (con idempotencia), el cliente recibe su Pase QR y
                  la agenda pasa a <strong>Confirmada</strong>. Si vence el reloj sin pago, el
                  horario se libera automáticamente.
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end border-t border-black/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
