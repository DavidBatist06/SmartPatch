import { FORM_ENDPOINT } from '../defaults/contact';
import type { LeadFields, Locale } from '../types';
import { buildLeadPayload } from '../utils/leadPayload';

/**
 * Envia a pré-reserva para o script da Google.
 * O corpo vai como text/plain para o browser não fazer o pedido prévio de CORS, que o script não aceita.
 * @throws Error quando o script não confirma que gravou.
 */
export async function sendLead(lead: LeadFields, locale: Locale, autoresponse: string): Promise<void> {
  const response = await fetch(FORM_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(buildLeadPayload(lead, new Date(), locale, autoresponse)),
  });
  if (!response.ok) {
    throw new Error(`O script respondeu ${response.status}`);
  }
  const result = (await response.json()) as { success?: boolean };
  if (result.success !== true) {
    throw new Error('O script não gravou a pré-reserva');
  }
}
