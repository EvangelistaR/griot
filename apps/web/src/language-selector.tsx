'use client';

import { Globe } from 'lucide-react';
import { useI18n, type Language } from './i18n';

export default function LanguageSelector() {
  const { language, setLanguage, t } = useI18n();

  return (
    <label className="language-selector">
      <Globe size={15} aria-hidden="true" />
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as Language)}
        aria-label={t('topbar.language')}
      >
        <option value="pt-BR">PT-BR</option>
        <option value="en">EN</option>
      </select>
    </label>
  );
}
