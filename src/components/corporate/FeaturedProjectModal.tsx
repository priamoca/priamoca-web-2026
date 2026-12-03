import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle } from 'lucide-react';
import { ProjectItem } from '../../types';

interface FeaturedProjectModalProps {
  project: ProjectItem;
  onClose: () => void;
  onRequestQuote: (projectTitle: string) => void;
}

export const FeaturedProjectModal: React.FC<FeaturedProjectModalProps> = ({
  project,
  onClose,
  onRequestQuote,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    const timer = setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 50);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timer);
      document.body.style.overflow = '';
    };
  }, [project, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-project-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-4 bg-black/70 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-150 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg sm:max-w-xl bg-white dark:bg-[#0D1522] border border-neutral-200 dark:border-[#21E45B]/40 rounded-2xl overflow-hidden shadow-2xl max-h-[92dvh] sm:max-h-[88dvh] flex flex-col cursor-default"
      >
        {/* Modal Header with Always-Visible Accessible X Button in top-right */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5 sm:py-3 border-b border-neutral-200 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#07090D] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-[#0B7E32] dark:text-[#21E45B] uppercase font-bold truncate">
              {project.client}
            </span>
            <span className="text-neutral-400 dark:text-neutral-500 shrink-0">·</span>
            <span className="text-xs text-neutral-600 dark:text-neutral-400 uppercase shrink-0">
              {project.year}
            </span>
          </div>

          {/* Prominent Visible X Close Button */}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="shrink-0 flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-neutral-100 dark:bg-white/15 hover:bg-[#21E45B] text-[#262D38] dark:text-white hover:text-[#262D38] border border-neutral-300 dark:border-white/25 hover:border-[#21E45B] transition-all shadow-sm dark:shadow-md focus:outline-none focus:ring-2 focus:ring-[#21E45B] cursor-pointer"
            aria-label="Cerrar ficha técnica (Escape)"
            title="Cerrar (Escape)"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Modal Body - Compact spacing so entire sheet fits cleanly on desktop & mobile */}
        <div className="overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-3 sm:gap-3.5 flex-1 min-h-0">
          {/* Image Frame */}
          <div className="w-full h-36 sm:h-48 shrink-0 rounded-xl overflow-hidden bg-neutral-100 dark:bg-black flex items-center justify-center border border-neutral-200 dark:border-white/10">
            <img
              src={project.image}
              alt={project.title}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <div>
              <span className="text-[11px] text-[#0284C7] dark:text-[#00D2FF] uppercase tracking-wider block mb-0.5">
                {project.category}
              </span>
              <h3 id="modal-project-title" className="text-lg sm:text-xl font-bold text-[#262D38] dark:text-white leading-snug mb-1">
                {project.title}
              </h3>
              <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-snug">
                {project.description}
              </p>
            </div>

            {/* Impact Statement */}
            <div className="p-2.5 sm:p-3 rounded-lg bg-[#F0FDF4] dark:bg-[#102744]/60 border border-[#0B7E32]/20 dark:border-[#21E45B]/20 text-xs text-[#262D38] dark:text-neutral-200 leading-snug">
              <strong className="text-[#0B7E32] dark:text-[#21E45B] uppercase block mb-0.5 text-[11px]">
                Resultado & Impacto:
              </strong>
              {project.impact}
            </div>

            {/* Technical Specs List */}
            <div>
              <h4 className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider mb-1.5">
                Especificaciones y Materiales Técnicos:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {project.specs.map((spec, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-neutral-700 dark:text-neutral-300 leading-snug">
                    <CheckCircle className="w-3.5 h-3.5 text-[#0B7E32] dark:text-[#21E45B] shrink-0 mt-0.5" />
                    <span>{spec}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 sm:px-5 sm:py-3 border-t border-neutral-200 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#07090D] flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <span className="text-[11px] text-neutral-600 dark:text-neutral-400 hidden sm:inline">
            ¿Deseas una producción como esta?
          </span>
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-neutral-300 dark:border-white/20 text-xs uppercase font-semibold text-neutral-700 dark:text-neutral-300 hover:text-[#262D38] dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => {
                const title = project.title;
                onClose();
                onRequestQuote(title);
              }}
              className="px-4 py-2 rounded-lg bg-[#21E45B] text-[#262D38] font-bold text-xs uppercase tracking-wider hover:bg-[#1ED153] dark:hover:bg-[#2bf56b] transition-colors cursor-pointer flex-1 sm:flex-initial text-center"
            >
              Solicitar Cotización
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
