import React, { useState, useRef } from 'react';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { COMPANY_INFO } from '../../data/companyData';
import { submitSolicitudToSheet } from '../../utils/solicitudesClient';

interface FormValues {
  nombre: string;
  email: string;
  telefono: string;
  companyWebsiteTrap: string; // Honeypot field
}

interface FieldErrors {
  nombre?: string;
  email?: string;
  telefono?: string;
}

type SubmitStatus =
  | { type: 'idle' }
  | { type: 'submitting' }
  | { type: 'success'; message: string }
  | { type: 'error'; message: string; unconfigured?: boolean };

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_CHARS_REGEX = /^\+?[\d\s().-]{7,24}$/;

export const HablemosInlineForm: React.FC = () => {
  const [values, setValues] = useState<FormValues>({
    nombre: '',
    email: '',
    telefono: '',
    companyWebsiteTrap: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<SubmitStatus>({ type: 'idle' });

  // Anti-bot & anti-duplicate tracking
  const mountTimestampRef = useRef<number>(Date.now());
  const lastSubmissionRef = useRef<{ signature: string; at: number } | null>(null);

  const validateFields = (): FieldErrors => {
    const nextErrors: FieldErrors = {};
    const nombre = values.nombre.trim();
    const email = values.email.trim();
    const telefono = values.telefono.trim();
    const phoneDigits = telefono.replace(/\D/g, '');

    if (!nombre || nombre.length < 2) {
      nextErrors.nombre = 'Ingresa tu nombre completo.';
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      nextErrors.email = 'Ingresa un correo electrónico válido.';
    }

    if (
      !telefono ||
      !PHONE_CHARS_REGEX.test(telefono) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      nextErrors.telefono = 'Ingresa un teléfono válido (acepta prefijo internacional, ej. +58 412...).';
    }

    return nextErrors;
  };

  const handleFieldChange = (field: keyof FormValues, val: string) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (field !== 'companyWebsiteTrap' && errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
    if (status.type === 'error' || status.type === 'success') {
      setStatus({ type: 'idle' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (status.type === 'submitting') return;

    // 1. Honeypot anti-bot guard
    if (values.companyWebsiteTrap.trim() !== '') {
      setStatus({
        type: 'error',
        message: 'No pudimos procesar la solicitud. Por favor intenta nuevamente.',
      });
      return;
    }

    // 2. Minimum human interaction timing guard (prevents instant automated POSTs)
    if (Date.now() - mountTimestampRef.current < 1200) {
      setStatus({
        type: 'error',
        message: 'Por favor verifica tus datos e intenta enviar nuevamente.',
      });
      return;
    }

    // 3. Field validation
    const validationErrors = validateFields();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const cleanNombre = values.nombre.trim();
    const cleanEmail = values.email.trim();
    const cleanTelefono = values.telefono.trim();
    const signature = `${cleanNombre.toLowerCase()}|${cleanEmail.toLowerCase()}|${cleanTelefono.replace(/\D/g, '')}`;

    // 4. Duplicate submission protection (30-second cooldown for identical payload)
    if (
      lastSubmissionRef.current &&
      lastSubmissionRef.current.signature === signature &&
      Date.now() - lastSubmissionRef.current.at < 30000
    ) {
      setStatus({
        type: 'error',
        message: 'Ya recibimos esta solicitud hace unos segundos. Espera un momento antes de reenviarla.',
      });
      return;
    }

    setStatus({ type: 'submitting' });

    const result = await submitSolicitudToSheet({
      origen: 'INICIO — HABLEMOS',
      nombre: cleanNombre,
      email: cleanEmail,
      telefono: cleanTelefono,
      websiteTrap: values.companyWebsiteTrap,
      formStartedAt: mountTimestampRef.current,
    });

    if (!result.ok) {
      setStatus({
        type: 'error',
        unconfigured: result.unconfigured,
        message:
          result.error ||
          'No se pudo guardar tu solicitud en este momento. Intenta nuevamente o contáctanos por WhatsApp.',
      });
      return;
    }

    lastSubmissionRef.current = { signature, at: Date.now() };
    setValues({
      nombre: '',
      email: '',
      telefono: '',
      companyWebsiteTrap: '',
    });
    setErrors({});
    setStatus({
      type: 'success',
      message: `¡Gracias! Solicitud registrada (${result.id || 'NUEVO'}). Un asesor de PRIAMO te contactará pronto.`,
    });
  };

  const firstError = errors.nombre || errors.email || errors.telefono;
  const directWhatsappUrl = `https://wa.me/${COMPANY_INFO.whatsappNumber}?text=${encodeURIComponent(
    `Hola PRIAMO Publicidad, quiero hablar sobre un proyecto.\nNombre: ${values.nombre.trim() || '-'}\nCorreo: ${values.email.trim() || '-'}\nTeléfono: ${values.telefono.trim() || '-'}`
  )}`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-5 sm:mt-6 w-full max-w-3xl text-left select-text"
    >
      {/* Anti-bot honeypot input (hidden from humans and screen readers) */}
      <div
        aria-hidden="true"
        className="absolute left-[-9999px] top-auto w-px h-px overflow-hidden"
      >
        <label htmlFor="priamo-company-site">Sitio web</label>
        <input
          id="priamo-company-site"
          type="text"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={values.companyWebsiteTrap}
          onChange={(e) => handleFieldChange('companyWebsiteTrap', e.target.value)}
        />
      </div>

      <div className="p-2 sm:p-2.5 rounded-xl bg-neutral-50/95 dark:bg-[#0D1522]/90 border border-neutral-200 dark:border-white/15 shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] backdrop-blur-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-[1fr_1.15fr_1fr_auto] gap-2 items-stretch">
          <input
            type="text"
            name="nombre"
            aria-label="Nombre"
            autoComplete="name"
            required
            placeholder="Nombre"
            value={values.nombre}
            disabled={status.type === 'submitting'}
            onChange={(e) => handleFieldChange('nombre', e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#07090D] border text-xs sm:text-sm text-[#262D38] dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-[#0B7E32] dark:focus:border-[#21E45B] transition-colors disabled:opacity-60 ${
              errors.nombre ? 'border-red-500' : 'border-neutral-300 dark:border-white/15'
            }`}
          />

          <input
            type="email"
            name="email"
            aria-label="Correo electrónico"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="Correo electrónico"
            value={values.email}
            disabled={status.type === 'submitting'}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#07090D] border text-xs sm:text-sm text-[#262D38] dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-[#0B7E32] dark:focus:border-[#21E45B] transition-colors disabled:opacity-60 ${
              errors.email ? 'border-red-500' : 'border-neutral-300 dark:border-white/15'
            }`}
          />

          <input
            type="tel"
            name="telefono"
            aria-label="Teléfono"
            autoComplete="tel"
            inputMode="tel"
            required
            placeholder="Teléfono (+58...)"
            value={values.telefono}
            disabled={status.type === 'submitting'}
            onChange={(e) => handleFieldChange('telefono', e.target.value)}
            className={`w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#07090D] border text-xs sm:text-sm text-[#262D38] dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:border-[#0B7E32] dark:focus:border-[#21E45B] transition-colors disabled:opacity-60 ${
              errors.telefono ? 'border-red-500' : 'border-neutral-300 dark:border-white/15'
            }`}
          />

          <button
            type="submit"
            disabled={status.type === 'submitting'}
            className="sm:col-span-2 md:col-span-1 px-6 py-2.5 rounded-lg font-black text-xs sm:text-sm uppercase tracking-wider bg-[#21E45B] text-[#262D38] hover:bg-[#1ED153] dark:hover:bg-[#2bf56b] shadow-[0_4px_14px_rgba(33,228,91,0.28)] dark:shadow-[0_0_18px_rgba(33,228,91,0.35)] transition-all flex items-center justify-center gap-2 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer outline-none focus:outline-none focus:ring-0 [-webkit-tap-highlight-color:transparent]"
          >
            {status.type === 'submitting' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>ENVIANDO</span>
              </>
            ) : (
              <span>ENVIAR</span>
            )}
          </button>
        </div>
      </div>

      {/* Inline validation / status feedback */}
      {firstError && (
        <p
          role="alert"
          className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-medium text-red-600 dark:text-red-400 text-center"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{firstError}</span>
        </p>
      )}

      {!firstError && status.type === 'success' && (
        <p
          role="status"
          className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] sm:text-xs font-semibold text-[#0B7E32] dark:text-[#21E45B] text-center"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status.message}</span>
        </p>
      )}

      {!firstError && status.type === 'error' && (
        <p
          role="alert"
          className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-medium text-red-600 dark:text-red-400 text-center"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{status.message}</span>
          </span>
          <a
            href={directWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-semibold text-[#0B7E32] dark:text-[#21E45B] hover:opacity-80"
          >
            Enviar por WhatsApp
          </a>
        </p>
      )}
    </form>
  );
};
