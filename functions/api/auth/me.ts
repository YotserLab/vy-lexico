import { isAuthDisabled } from '../../../shared/authSession';
import {
  enforceAbuseProtection,
  jsonOk,
  readSession,
} from '../../_utils';
import type { PagesFunctionContext } from '../../_utils';

/**
 * GET /api/auth/me — AUT-R04
 * Informa o estado da sessão; com AUTH_DISABLED responde autenticado (dev).
 */
export const onRequestGet = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  const preCheck = enforceAbuseProtection(context);
  if (preCheck.response) return preCheck.response;

  if (isAuthDisabled(context.env)) {
    return jsonOk({
      authenticated: true,
      email: 'dev@localhost',
      name: 'Dev local',
      authDisabled: true,
    });
  }

  const session = await readSession(context);
  return jsonOk(
    session
      ? { authenticated: true, email: session.email, name: session.name }
      : { authenticated: false },
  );
};
