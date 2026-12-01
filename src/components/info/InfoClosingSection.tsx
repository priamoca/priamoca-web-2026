import React, { useState, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { COMPANY_INFO } from '../../data/companyData';
import { INFO_VERTICAL_LIST, type InfoRoutePath } from '../../data/infoLandingData';
import { submitSolicitudToSheet, type SolicitudOrigen } from '../../utils/solicitudesClient';

interface InfoClosingSectionProps {
  contextLabel: string;
  whatsappPrefill: string;
  onNavigate: (route: string) => void;
}

interface ContactFields {
  nombre: string;
  empresa: string;
  email: string;
  telefono: string;
  mensaje: string;
  websiteTrap: string;
}

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_CHARS_REGEX = /^\+?[\d\s().-]{7,24}$/;

function resolveInfoOrigin(contextLabel: string): SolicitudOrigen {
  const normalized = contextLabel.trim().toUpperCase();
  if (normalized === 'IMPRESIÓN') return 'INFO — IMPRESIÓN';
  if (normalized === 'EXPERIENCIAS') return 'INFO — EXPERIENCIAS';
  if (normalized === 'IMAGEN DE MARCA') return 'INFO — IMAGEN DE MARCA';
  return 'INFO — PORTADA';
}

export const InfoClosingSection: React.FC<InfoClosingSectionProps> = ({
  contextLabel,
  whatsappPrefill,
  onNavigate,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [form, setForm] = useState<ContactFields>({
    nombre: '',
    empresa: '',
    email: '',
    telefono: '',
    mensaje: '',
    websiteTrap: '',
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const mountTimestampRef = useRef<number>(Date.now());
  const lastSubmissionRef = useRef<{ signature: string; at: number } | null>(null);

  const buildSummary = () =>
    [
      `Consulta desde /info (${contextLabel})`,
      `Nombre: ${form.nombre.trim()}`,
      `Empresa: ${form.empresa.trim() || 'No especificada'}`,
      `Email: ${form.email.trim()}`,
      `Teléfono: ${form.telefono.trim() || 'No especificado'}`,
      '',
      'Cuéntanos en qué te podemos ayudar:',
      form.mensaje.trim(),
    ].join('\n');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (form.websiteTrap.trim() !== '') {
      setErrorMsg('No pudimos procesar la solicitud. Por favor intenta nuevamente.');
      return;
    }

    if (Date.now() - mountTimestampRef.current < 1200) {
      setErrorMsg('Por favor verifica tus datos e intenta enviar nuevamente.');
      return;
    }

    if (!form.nombre.trim() || form.nombre.trim().length < 2) {
      setErrorMsg('Por favor ingresa tu nombre.');
      return;
    }
    if (!form.email.trim() || !EMAIL_REGEX.test(form.email.trim())) {
      setErrorMsg('Por favor ingresa un correo electrónico válido.');
      return;
    }
    if (form.telefono.trim()) {
      const digits = form.telefono.replace(/\D/g, '');
      if (!PHONE_CHARS_REGEX.test(form.telefono.trim()) || digits.length < 7 || digits.length > 15) {
        setErrorMsg('Por favor ingresa un teléfono válido o déjalo vacío.');
        return;
      }
    }
    if (!form.mensaje.trim()) {
      setErrorMsg('Cuéntanos brevemente en qué te podemos ayudar.');
      return;
    }

    const origen = resolveInfoOrigin(contextLabel);
    const signature = `${origen}|${form.email.trim().toLowerCase()}|${form.telefono.replace(/\D/g, '')}|${form.mensaje.trim().slice(0, 80)}`;
    if (
      lastSubmissionRef.current &&
      lastSubmissionRef.current.signature === signature &&
      Date.now() - lastSubmissionRef.current.at < 30000
    ) {
      setErrorMsg('Ya registramos esta solicitud hace unos segundos. Espera un momento antes de reenviarla.');
      return;
    }

    setIsSubmitting(true);

    const result = await submitSolicitudToSheet({
      origen,
      nombre: form.nombre.trim(),
      empresa: form.empresa.trim(),
      email: form.email.trim(),
      telefono: form.telefono.trim(),
      servicio: contextLabel !== 'Portada /info' ? contextLabel : undefined,
      descripcion: form.mensaje.trim(),
      websiteTrap: form.websiteTrap,
      formStartedAt: mountTimestampRef.current,
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setErrorMsg(
        result.error ||
          'No se pudo guardar tu solicitud en este momento. Intenta nuevamente o contáctanos por WhatsApp.'
      );
      return;
    }

    lastSubmissionRef.current = { signature, at: Date.now() };
    setForm({
      nombre: '',
      empresa: '',
      email: '',
      telefono: '',
      mensaje: '',
      websiteTrap: '',
    });
    setSuccessMsg(
      `¡Gracias! Solicitud registrada correctamente (${result.id || 'NUEVO'}). Nuestro equipo te contactará pronto.`
    );
  };

  const handleWhatsApp = () => {
    const hasDetails = Boolean(form.nombre.trim() || form.mensaje.trim());
    const text = hasDetails ? buildSummary() : whatsappPrefill;
    window.open(
      `https://wa.me/${COMPANY_INFO.whatsappNumber}?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div id="contacto-info">
      {/* Monumental Corporate Color Closing Poster Block */}
      <section className="w-full bg-[#0A8A37] dark:bg-[#0D963F] text-white overflow-hidden select-none">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-14 sm:pt-20 lg:pt-24 pb-6 sm:pb-10 lg:pb-12">
          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="text-[clamp(2.4rem,9.2vw,8.6rem)] font-light uppercase tracking-[-0.04em] leading-[0.9] text-[#052912] dark:text-[#041F0D]"
          >
            CREAMOS
            <br />
            BUENA
            <br />
            IMPRESIÓN
          </motion.p>
        </div>
      </section>

      {/* Contrasting Minimalist Contact Form Section */}
      <section className="bg-white dark:bg-[#07090D] text-[#262D38] dark:text-[#F5F7FA] border-t border-slate-200 dark:border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-14 sm:pt-20 pb-20">
          <div className="max-w-3xl">
            <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-light tracking-[-0.025em] leading-none text-[#262D38] dark:text-white">
              ¿CREAMOS{' '}
              <span className="text-[#0B7E32] dark:text-[#21E45B]">JUNTOS?</span>
            </h2>

            <form onSubmit={handleSubmit} className="mt-10 sm:mt-12 space-y-8 relative" noValidate>
              <div aria-hidden="true" className="absolute left-[-9999px] top-auto w-px h-px overflow-hidden">
                <label htmlFor="priamo-info-website-trap">Sitio web</label>
                <input
                  id="priamo-info-website-trap"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.websiteTrap}
                  onChange={(e) => setForm({ ...form, websiteTrap: e.target.value })}
                />
              </div>
              {/* Row 1: Nombre & Empresa (opcional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-10">
                <div>
                  <label
                    htmlFor="priamo-info-nombre"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#262D38]/70 dark:text-slate-400 mb-2"
                  >
                    NOMBRE
                  </label>
                  <input
                    id="priamo-info-nombre"
                    type="text"
                    required
                    value={form.nombre}
                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                    className="w-full bg-transparent border-0 border-b border-slate-300 dark:border-white/25 focus:border-[#0B7E32] dark:focus:border-[#21E45B] focus:outline-none py-2.5 text-sm text-[#262D38] dark:text-white transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="priamo-info-empresa"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#262D38]/70 dark:text-slate-400 mb-2"
                  >
                    EMPRESA <span className="normal-case opacity-70">(opcional)</span>
                  </label>
                  <input
                    id="priamo-info-empresa"
                    type="text"
                    value={form.empresa}
                    onChange={(e) => setForm({ ...form, empresa: e.target.value })}
                    className="w-full bg-transparent border-0 border-b border-slate-300 dark:border-white/25 focus:border-[#0B7E32] dark:focus:border-[#21E45B] focus:outline-none py-2.5 text-sm text-[#262D38] dark:text-white transition-colors"
                  />
                </div>
              </div>

              {/* Row 2: Email & Teléfono (opcional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-10">
                <div>
                  <label
                    htmlFor="priamo-info-email"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#262D38]/70 dark:text-slate-400 mb-2"
                  >
                    EMAIL
                  </label>
                  <input
                    id="priamo-info-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-transparent border-0 border-b border-slate-300 dark:border-white/25 focus:border-[#0B7E32] dark:focus:border-[#21E45B] focus:outline-none py-2.5 text-sm text-[#262D38] dark:text-white transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="priamo-info-telefono"
                    className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#262D38]/70 dark:text-slate-400 mb-2"
                  >
                    TELÉFONO <span className="normal-case opacity-70">(opcional)</span>
                  </label>
                  <input
                    id="priamo-info-telefono"
                    type="tel"
                    value={form.telefono}
                    onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                    className="w-full bg-transparent border-0 border-b border-slate-300 dark:border-white/25 focus:border-[#0B7E32] dark:focus:border-[#21E45B] focus:outline-none py-2.5 text-sm text-[#262D38] dark:text-white transition-colors"
                  />
                </div>
              </div>

              {/* Row 3: Cuéntanos en qué te podemos ayudar */}
              <div>
                <label
                  htmlFor="priamo-info-mensaje"
                  className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#262D38]/70 dark:text-slate-400 mb-2"
                >
                  CUÉNTANOS EN QUÉ TE PODEMOS AYUDAR
                </label>
                <textarea
                  id="priamo-info-mensaje"
                  rows={3}
                  required
                  value={form.mensaje}
                  onChange={(e) => setForm({ ...form, mensaje: e.target.value })}
                  className="w-full bg-transparent border-0 border-b border-slate-300 dark:border-white/25 focus:border-[#0B7E32] dark:focus:border-[#21E45B] focus:outline-none py-2.5 text-sm text-[#262D38] dark:text-white resize-y transition-colors"
                />
              </div>

              {errorMsg && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-red-600 dark:text-red-400 flex items-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}

              {successMsg && (
                <p
                  role="status"
                  className="text-xs font-semibold text-[#0B7E32] dark:text-[#21E45B] flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </p>
              )}

              {/* Submit + Direct WhatsApp CTA */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-7 py-2.5 bg-[#0B7E32] hover:bg-[#096A2A] dark:bg-[#21E45B] dark:hover:bg-[#19CC4E] text-white dark:text-[#07182B] text-[11px] font-bold uppercase tracking-[0.18em] transition-colors inline-flex items-center gap-2 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>ENVIANDO</span>
                    </>
                  ) : (
                    <span>ENVIAR</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="px-6 py-2.5 border border-[#0B7E32] dark:border-[#21E45B] text-[#0B7E32] dark:text-[#21E45B] hover:bg-[#0B7E32]/10 dark:hover:bg-[#21E45B]/10 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer"
                >
                  WHATSAPP DIRECTO
                </button>

                <span className="text-[11px] text-[#262D38]/60 dark:text-slate-400">
                  Registra tu solicitud directa o escríbenos por WhatsApp corporativo.
                </span>
              </div>
            </form>
          </div>

          {/* Minimal Bottom Editorial Footer Row */}
          <footer className="mt-20 pt-8 border-t border-slate-200 dark:border-white/10 flex flex-col md:flex-row items-start md:items-end justify-between gap-8 text-xs">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                <a
                  href={`mailto:${COMPANY_INFO.email}`}
                  className="font-semibold text-[#0B7E32] dark:text-[#21E45B] hover:underline"
                >
                  {COMPANY_INFO.email}
                </a>
                <span className="font-medium text-[#262D38] dark:text-slate-200">
                  {COMPANY_INFO.whatsappDisplay}
                </span>
              </div>
              <p className="text-[#262D38]/65 dark:text-slate-400">
                {COMPANY_INFO.name} · RIF: {COMPANY_INFO.rif} · Venezuela
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-10 gap-y-1.5 text-[11px] uppercase tracking-[0.16em]">
              <div className="space-y-1.5">
                {INFO_VERTICAL_LIST.map((v) => (
                  <a
                    key={v.route}
                    href={v.route}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(v.route as InfoRoutePath);
                    }}
                    className="block font-medium text-[#0B7E32] dark:text-[#21E45B] hover:opacity-75 transition-opacity"
                  >
                    {v.navLabel}
                  </a>
                ))}
              </div>
              <div className="space-y-1.5">
                <a
                  href="/info"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/info');
                  }}
                  className="block text-[#262D38]/75 dark:text-slate-300 hover:text-[#262D38] dark:hover:text-white transition-colors"
                >
                  Portada /info
                </a>
                <a
                  href={COMPANY_INFO.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[#262D38]/75 dark:text-slate-300 hover:text-[#262D38] dark:hover:text-white transition-colors"
                >
                  Instagram
                </a>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/');
                  }}
                  className="block text-[#262D38]/75 dark:text-slate-300 hover:text-[#262D38] dark:hover:text-white transition-colors"
                >
                  Web Principal
                </a>
              </div>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
};
