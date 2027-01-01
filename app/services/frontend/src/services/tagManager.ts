/** Chave da escolha de cookies. O resources/index.html lê a mesma, antes de carregar o Tag Manager. */
const CONSENT_KEY = 'smartcarry-consent';
const OPEN_EVENT = 'smartcarry-consent-open';

type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

export function hasConsentChoice(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) !== null;
  } catch {
    return false;
  }
}

/** Guarda a escolha e comunica-a à Google (Consent Mode). */
export function saveConsent(granted: boolean): void {
  const value = granted ? 'granted' : 'denied';
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Sem localStorage a escolha vale só nesta visita.
  }
  (window as TagWindow).gtag?.('consent', 'update', {
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: value,
    analytics_storage: value,
  });
}

/** Volta a mostrar o aviso, para o visitante poder mudar de ideias. */
export function openConsentSettings(): void {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onOpenConsentSettings(listener: () => void): () => void {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}

/** Envia um evento para o Tag Manager. Nunca passes e-mail, nome ou outro dado pessoal. */
export function pushTagEvent(event: string, data: Record<string, string> = {}): void {
  const target = window as TagWindow;
  target.dataLayer = target.dataLayer ?? [];
  target.dataLayer.push({ event, ...data });
}
