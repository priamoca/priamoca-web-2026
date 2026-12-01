export type SolicitudOrigen =
  | 'INICIO — HABLEMOS'
  | 'CONTACTO'
  | 'INFO — PORTADA'
  | 'INFO — IMPRESIÓN'
  | 'INFO — EXPERIENCIAS'
  | 'INFO — IMAGEN DE MARCA';

export interface SolicitudPayload {
  origen: SolicitudOrigen;
  urlOrigen?: string;
  nombre: string;
  email: string;
  telefono?: string;
  empresa?: string;
  servicio?: string;
  medidas?: string;
  ubicacion?: string;
  fechaRequerida?: string;
  descripcion?: string;
  websiteTrap?: string;
  formStartedAt?: number;
}

export interface SolicitudResult {
  status: number;
  body: {
    ok: boolean;
    id?: string;
    fecha?: string;
    hora?: string;
    estado?: string;
    emailNotified?: boolean;
    duplicate?: boolean;
    unconfigured?: boolean;
    error?: string;
  };
}

export interface ServerIntegrationEnv {
  GOOGLE_APPS_SCRIPT_WEBHOOK_URL?: string;
  GOOGLE_APPS_SCRIPT_SECRET?: string;
}

const ALLOWED_ORIGENS = new Set<SolicitudOrigen>([
  'INICIO — HABLEMOS',
  'CONTACTO',
  'INFO — PORTADA',
  'INFO — IMPRESIÓN',
  'INFO — EXPERIENCIAS',
  'INFO — IMAGEN DE MARCA',
]);

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_CHARS_REGEX = /^\+?[\d\s().-]{7,24}$/;

// In-memory short-window duplicate guard (30 seconds)
const recentSubmissions = new Map<string, number>();

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isAllowedAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/s/')
    );
  } catch {
    return false;
  }
}

export async function processSolicitudSubmission(
  rawBody: unknown,
  env: ServerIntegrationEnv
): Promise<SolicitudResult> {
  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { ok: false, error: 'Formato de solicitud inválido.' },
    };
  }

  const input = rawBody as Record<string, unknown>;

  // 1. Anti-bot honeypot check
  const trap = cleanText(input.websiteTrap, 100);
  if (trap.length > 0) {
    return {
      status: 400,
      body: { ok: false, error: 'Solicitud rechazada por verificación antispam.' },
    };
  }

  // 2. Minimum human interaction time check (>= 1s)
  if (typeof input.formStartedAt === 'number' && Number.isFinite(input.formStartedAt)) {
    const elapsed = Date.now() - input.formStartedAt;
    if (elapsed >= 0 && elapsed < 1000) {
      return {
        status: 400,
        body: { ok: false, error: 'Por favor verifica tus datos e intenta nuevamente.' },
      };
    }
  }

  // 3. Validate origin
  const origen = cleanText(input.origen, 60) as SolicitudOrigen;
  if (!ALLOWED_ORIGENS.has(origen)) {
    return {
      status: 400,
      body: { ok: false, error: 'Origen de formulario no reconocido.' },
    };
  }

  const nombre = cleanText(input.nombre, 120);
  const email = cleanText(input.email, 160).toLowerCase();
  const telefono = cleanText(input.telefono, 30);
  const empresa = cleanText(input.empresa, 120);
  const servicio = cleanText(input.servicio, 160);
  const medidas = cleanText(input.medidas, 160);
  const ubicacion = cleanText(input.ubicacion, 160);
  const fechaRequerida = cleanText(input.fechaRequerida, 120);
  const descripcion = cleanText(input.descripcion, 2500);
  const urlOrigen = cleanText(input.urlOrigen, 300) || '/';

  // 4. Required field validation tailored per form
  if (!nombre || nombre.length < 2) {
    return {
      status: 400,
      body: { ok: false, error: 'Por favor ingresa tu nombre completo.' },
    };
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return {
      status: 400,
      body: { ok: false, error: 'Por favor ingresa un correo electrónico válido.' },
    };
  }

  const phoneRequired = origen === 'INICIO — HABLEMOS' || origen === 'CONTACTO';
  const phoneDigits = telefono.replace(/\D/g, '');
  if (phoneRequired) {
    if (
      !telefono ||
      !PHONE_CHARS_REGEX.test(telefono) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      return {
        status: 400,
        body: { ok: false, error: 'Por favor ingresa un número de teléfono válido.' },
      };
    }
  } else if (telefono) {
    if (!PHONE_CHARS_REGEX.test(telefono) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      return {
        status: 400,
        body: { ok: false, error: 'El formato del teléfono ingresado no es válido.' },
      };
    }
  }

  const descriptionRequired = origen !== 'INICIO — HABLEMOS';
  if (descriptionRequired && (!descripcion || descripcion.length < 3)) {
    return {
      status: 400,
      body: { ok: false, error: 'Por favor describe brevemente tu requerimiento.' },
    };
  }

  // 5. Server-side short-window duplicate guard (30s)
  const now = Date.now();
  for (const [key, ts] of recentSubmissions.entries()) {
    if (now - ts > 30000) recentSubmissions.delete(key);
  }
  const dedupSignature = `${origen}|${email}|${phoneDigits}|${descripcion.slice(0, 80)}`;
  const prevTs = recentSubmissions.get(dedupSignature);
  if (prevTs && now - prevTs < 30000) {
    return {
      status: 429,
      body: {
        ok: false,
        duplicate: true,
        error: 'Ya recibimos esta misma solicitud hace unos segundos. Espera un momento antes de reenviar.',
      },
    };
  }

  // 6. Verify Google Apps Script backend configuration (strictly server-side env vars)
  const webhookUrl = (env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL || '').trim();
  const webhookSecret = (env.GOOGLE_APPS_SCRIPT_SECRET || '').trim();

  if (!webhookUrl || !webhookSecret) {
    return {
      status: 503,
      body: {
        ok: false,
        unconfigured: true,
        error:
          'La conexión con Google Sheets aún no está activada en el servidor (faltan GOOGLE_APPS_SCRIPT_WEBHOOK_URL y GOOGLE_APPS_SCRIPT_SECRET).',
      },
    };
  }

  if (!isAllowedAppsScriptUrl(webhookUrl)) {
    return {
      status: 500,
      body: {
        ok: false,
        error: 'La URL configurada de Google Apps Script no es válida.',
      },
    };
  }

  // 7. Forward authenticated request to Google Apps Script
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const upstreamResponse = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      redirect: 'follow',
      body: JSON.stringify({
        secret: webhookSecret,
        origen,
        urlOrigen,
        nombre,
        email,
        telefono,
        empresa,
        servicio,
        medidas,
        ubicacion,
        fechaRequerida,
        descripcion,
      }),
      signal: controller.signal,
    });

    const rawText = await upstreamResponse.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      return {
        status: 502,
        body: {
          ok: false,
          error: 'Respuesta inesperada del servicio de Google Sheets.',
        },
      };
    }

    if (!upstreamResponse.ok || parsed.ok !== true) {
      return {
        status: parsed.duplicate ? 429 : 502,
        body: {
          ok: false,
          duplicate: Boolean(parsed.duplicate),
          error:
            typeof parsed.error === 'string' && parsed.error
              ? parsed.error
              : 'No se pudo guardar la solicitud en Google Sheets.',
        },
      };
    }

    recentSubmissions.set(dedupSignature, now);

    return {
      status: 200,
      body: {
        ok: true,
        id: typeof parsed.id === 'string' ? parsed.id : undefined,
        fecha: typeof parsed.fecha === 'string' ? parsed.fecha : undefined,
        hora: typeof parsed.hora === 'string' ? parsed.hora : undefined,
        estado: typeof parsed.estado === 'string' ? parsed.estado : 'NUEVO',
        emailNotified: Boolean(parsed.emailNotified),
      },
    };
  } catch {
    return {
      status: 502,
      body: {
        ok: false,
        error: 'No se pudo conectar con Google Sheets en este momento. Intenta nuevamente.',
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}
