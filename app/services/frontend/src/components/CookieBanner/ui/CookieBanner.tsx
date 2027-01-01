import { useEffect, useState } from 'react';
import { useI18n } from '../../../hooks/useI18n';
import { hasConsentChoice, onOpenConsentSettings, saveConsent } from '../../../services/tagManager';
import './CookieBanner.css';

/** Só aparece no browser, depois da hidratação: o HTML pré-renderizado não o inclui. */
export function CookieBanner() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(!hasConsentChoice());
    return onOpenConsentSettings(() => setVisible(true));
  }, []);

  if (!visible) {
    return null;
  }

  function choose(granted: boolean): void {
    saveConsent(granted);
    setVisible(false);
  }

  return (
    <section className="cookies" aria-label={t.consent.label}>
      <p>{t.consent.text}</p>
      <div className="cta-row">
        <button type="button" className="btn" onClick={() => choose(false)}>
          {t.consent.reject}
        </button>
        <button type="button" className="btn" onClick={() => choose(true)}>
          {t.consent.accept}
        </button>
      </div>
    </section>
  );
}
