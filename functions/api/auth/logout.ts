import { buildExpiredSessionCookie } from '../../../shared/authSession';
import {
  enforceAbuseProtection,
  jsonOk,
} from '../../_utils';
import type { PagesFunctionContext } from '../../_utils';

/**
 * POST /api/auth/logout — AUT-R04
 * Expira o cookie de sessão imediatamente.
 */
export const onRequestPost = async (
  context: PagesFunctionContext,
): Promise<Response> => {
  const preCheck = enforceAbuseProtection(context);
  if (preCheck.response) return preCheck.response;

  return jsonOk(
    { authenticated: false },
    { 'Set-Cookie': buildExpiredSessionCookie() },
  );
};
