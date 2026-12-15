import {
  BellDot,
  Calendar,
  CalendarX2,
  CheckCircle2,
  Code2,
  FileWarning,
  ListChecks,
  Rocket,
} from 'lucide-react';

interface ProjectStorySectionProps {
  githubRepoUrl?: string;
  onOpenCodeModal: () => void;
}

export function ProjectStorySection({ githubRepoUrl, onOpenCodeModal }: ProjectStorySectionProps) {
  return (
    <section className="space-y-6 pt-4">
      <details className="group rounded-3xl border border-black/10 bg-white/85 px-6 py-4 shadow-2xs">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-neutral-600 select-none">
          <span>Historia, arquitectura y próximos pasos del proyecto</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:hidden">Ver detalles</span>
          <span className="hidden rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:inline">Ocultar</span>
        </summary>
        <div className="mt-6 space-y-10">
      {/* Block A: Why Aparta exists */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700">
          ¿Por qué nace Aparta?
        </span>
        <h2 className="mt-3 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          Acabar con los plantones sin cobrar comisiones ni revisar capturas falsas.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Barberías, estudios de uñas y canchas de pádel pierden dinero cada vez que alguien agenda
          y no llega. Con <strong>Aparta + CoDi® vía pey</strong>, el horario se bloquea 5 minutos
          y solo queda confirmado cuando entra un anticipo bancario real a $0 de comisión.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <CalendarX2 className="h-5 w-5 text-orange-600" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Inasistencias sin aviso
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Los lugares apartados por WhatsApp sin anticipo se cancelan de último minuto y dejan
              horas muertas imposibles de revender. Si cancelas con 2 h de aviso, el anticipo se reagenda sin penalización; ante plantón, compensa al comercio.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <FileWarning className="h-5 w-5 text-indigo-600" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Transferencias difíciles de conciliar
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Pedir CLABE y revisar capturas de pantalla a mano genera dobles reservas y quita
              tiempo a quien atiende en el local.
            </p>
          </div>

          <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4">
            <CheckCircle2 className="h-5 w-5 text-teal-700" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Bloqueo 5 min + CoDi® a $0
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Nadie puede robar el horario mientras el cliente paga su anticipo; si el reloj expira
              sin pago, la cita se libera automáticamente.
            </p>
          </div>
        </div>
      </div>

      {/* Block B: Roadmap */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              <Rocket className="h-3.5 w-3.5" />
              Próximas actualizaciones
            </span>
            <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
              Evolución pensada para negocios de citas en México
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-800">
              <span className="h-2 w-2 rounded-full bg-teal-600" />
              Hoy en vivo: Anticipos CoDi® reales + liberación automática + pase QR
            </span>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                <Code2 className="h-3.5 w-3.5 text-indigo-600" />
                Ver el código
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <BellDot className="h-4 w-4 text-indigo-600" />
              Recordatorios WhatsApp 2 h antes
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Envío automático del Pase QR y ubicación de la sucursal dos horas antes de la cita.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Calendar className="h-4 w-4 text-indigo-600" />
              Sincronización con Google Calendar
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Bloqueo bidireccional con la agenda personal de cada barbero, manicurista o coach.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ListChecks className="h-4 w-4 text-indigo-600" />
              Lista de espera automática
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Si un apartado de 5 minutos expira o se cancela, avisa al siguiente interesado en
              espera.
            </p>
          </div>
        </div>
      </div>
        </div>
      </details>
    </section>
  );
}
