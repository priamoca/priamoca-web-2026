import {
  processSolicitudSubmission,
  type ServerIntegrationEnv,
} from '../../server/solicitudesHandler';

interface CloudflarePagesContext {
  request: Request;
  env: ServerIntegrationEnv;
}

export const onRequestPost = async (context: CloudflarePagesContext): Promise<Response> => {
  try {
    const rawBody = await context.request.json().catch(() => null);
    const result = await processSolicitudSubmission(rawBody, context.env);

    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Error procesando la solicitud en el servidor.',
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }
};
