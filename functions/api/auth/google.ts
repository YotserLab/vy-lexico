import {
  buildSessionCookie,
  isAuthConfigured,
  isAuthDisabled,
  verifyGoogleIdToken,
} from '../../../shared/authSession';
import {
  enforceAbuseProtection,
  jsonError,
  jsonOk,
} from '../../_utils';
import type { PagesFunctionContext } from '../../_utils';

/**
 * POST /api/auth/google — AUT-R01/AUT-R02
 * Recebe { credential: <google ID token> }, valida via tokeninfo e emite o
 * cookie de sessão assinado por 30 dias.
 */
export const onRequestPost = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  const preCheck = enforceAbuseProtection(context);
  if (preCheck.response) return preCheck.response;

  const env = context.env;
  if (isAuthDisabled(env) || !isAuthConfigured(env)) {
    return jsonError(503, 'AUTH_UNAVAILABLE', 'Login não configurado no servidor.');
  }

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return jsonError(400, 'INVALID_REQUEST', 'Corpo JSON inválido.');
  }
  const credential =
    body && typeof body === 'object' && !Array.isArray(body)
      ? (body as Record<string, unknown>).credential
      : undefined;
  if (typeof credential !== 'string' || !credential) {
    return jsonError(400, 'INVALID_REQUEST', 'O campo "credential" é obrigatório.');
  }

  const identity = await verifyGoogleIdToken(
    credential,
    env.GOOGLE_CLIENT_ID as string,
  );
  if (!identity) {
    return jsonError(401, 'AUTH_INVALID', 'Credencial Google inválida ou expirada.');
  }

  const cookie = await buildSessionCookie(identity, env.SESSION_SECRET as string);
  return jsonOk(
    { authenticated: true, email: identity.email, name: identity.name },
    { 'Set-Cookie': cookie },
  );
};
