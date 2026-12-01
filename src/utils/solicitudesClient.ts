export type SolicitudOrigen =
  | 'INICIO — HABLEMOS'
  | 'CONTACTO'
  | 'INFO — PORTADA'
  | 'INFO — IMPRESIÓN'
  | 'INFO — EXPERIENCIAS'
  | 'INFO — IMAGEN DE MARCA';

export interface SubmitSolicitudInput {
  origen: SolicitudOrigen;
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

export interface SubmitSolicitudResponse {
  ok: boolean;
  id?: string;
  fecha?: string;
  hora?: string;
  estado?: string;
  emailNotified?: boolean;
  duplicate?: boolean;
  unconfigured?: boolean;
  error?: string;
}

export async function submitSolicitudToSheet(
  input: SubmitSolicitudInput
): Promise<SubmitSolicitudResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);

  try {
    const urlOrigen =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '/';

    const response = await fetch('/api/solicitudes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...input,
        urlOrigen,
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as SubmitSolicitudResponse;

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        duplicate: Boolean(data.duplicate),
        unconfigured: Boolean(data.unconfigured),
        error:
          data.error ||
          'No se pudo registrar la solicitud en este momento. Intenta nuevamente.',
      };
    }

    return data;
  } catch {
    return {
      ok: false,
      error: 'Error de conexión al enviar la solicitud. Verifica tu internet e intenta nuevamente.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
