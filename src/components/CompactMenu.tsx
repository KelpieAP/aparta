import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Code2, HelpCircle, Menu, Play, QrCode, RotateCcw, ShieldCheck } from 'lucide-react';

interface CompactMenuProps {
  isDemoPesoMode: boolean;
  onToggleDemoPeso: () => void;
  peyMode?: string;
  videoUrl: string;
  githubRepoUrl?: string;
  onOpenQr?: () => void;
  onReset?: () => void;
  resetting?: boolean;
  onOpenHowTo: () => void;
  onOpenCode: () => void;
  onOpenPrivacy: () => void;
}

export function CompactMenu({
  isDemoPesoMode,
  onToggleDemoPeso,
  peyMode,
  videoUrl,
  githubRepoUrl,
  onOpenQr,
  onReset,
  resetting,
  onOpenHowTo,
  onOpenCode,
  onOpenPrivacy,
}: CompactMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E9CBD6] bg-white px-4 py-1.5 text-xs font-semibold text-[#2D1E22] transition hover:bg-[#FDF2F8]"
      >
        <Menu className="h-3.5 w-3.5 text-[#BE185D]" />
        <span>Menú</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-2xl border border-[#F3DCE4] bg-white p-2 text-[#2D1E22] shadow-xl">
          <button
            type="button"
            onClick={onToggleDemoPeso}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[#FFF8F5]"
          >
            <span className="flex flex-col text-left leading-tight">
              <span>Modo Jurado ($0.01 MXN)</span>
              <span className="text-[10px] font-normal opacity-70">QR/Push real sin registro</span>
            </span>
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isDemoPesoMode ? 'bg-pink-100 text-[#9D174D]' : 'bg-stone-100 text-stone-600'
              }`}
            >
              {isDemoPesoMode ? 'Activo' : 'Monto real'}
            </span>
          </button>

          {peyMode && (
            <div className="flex items-center justify-between rounded-xl px-3 py-1.5 text-[11px] text-[#7C5D66]">
              <span>Red CoDi® / pey</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2D1E22]">
                <span className={`h-1.5 w-1.5 rounded-full ${peyMode === 'production' ? 'bg-emerald-600' : 'bg-amber-500'}`} />
                {peyMode === 'production' ? 'Producción en vivo' : 'Sandbox'}
              </span>
            </div>
          )}

          {(onOpenQr || onReset) && <div className="my-1.5 border-t border-[#F3DCE4]" />}

          {onOpenQr && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenQr();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#FFF8F5]"
            >
              <QrCode className="h-3.5 w-3.5 text-[#BE185D]" />
              <span>Imprimir QR de reservas</span>
            </button>
          )}

          {onReset && (
            <button
              type="button"
              disabled={resetting}
              onClick={() => {
                setOpen(false);
                onReset();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#FFF8F5] disabled:opacity-50"
            >
              <RotateCcw className={`h-3.5 w-3.5 text-[#BE185D] ${resetting ? 'animate-spin' : ''}`} />
              <span>Reiniciar agenda demo</span>
            </button>
          )}

          <div className="my-1.5 border-t border-[#F3DCE4]" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenHowTo();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#FFF8F5]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#BE185D]" />
            <span>Cómo funciona</span>
          </button>

          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#FFF8F5]"
          >
            <Play className="h-3.5 w-3.5 text-[#BE185D]" />
            <span>Video Demo (YouTube)</span>
          </a>

          {githubRepoUrl ? (
            <a
              href={githubRepoUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium hover:bg-[#FFF8F5]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#BE185D]" />
              <span>Ver el código</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenCode();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#FFF8F5]"
            >
              <Code2 className="h-3.5 w-3.5 text-[#BE185D]" />
              <span>Ver el código</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenPrivacy();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[#FFF8F5]"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#BE185D]" />
            <span>Aviso de Privacidad</span>
          </button>
        </div>
      )}
    </div>
  );
}
