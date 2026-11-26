import React from 'react';
import { LANGUAGES, getLanguageByCode } from '../data/languages';

interface LanguageSelectProps {
  value: string;
  onChange: (code: string) => void;
  includeAuto?: boolean;
  label?: string;
  showCapabilityNote?: boolean;
  className?: string;
}

export const LanguageSelect: React.FC<LanguageSelectProps> = ({
  value,
  onChange,
  includeAuto = false,
  label,
  showCapabilityNote = false,
  className = '',
}) => {
  const priorityLangs = LANGUAGES.filter((l) => l.priority);
  const otherLangs = LANGUAGES.filter((l) => !l.priority);
  const selected = value === 'auto' ? null : getLanguageByCode(value);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
      >
        {includeAuto && <option value="auto">Auto-detect Language</option>}
        <optgroup label="Priority Languages">
          {priorityLangs.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.name} ({lang.nativeName})
            </option>
          ))}
        </optgroup>
        <optgroup label="Additional Languages">
          {otherLangs.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.name} ({lang.nativeName})
            </option>
          ))}
        </optgroup>
      </select>
      {showCapabilityNote && selected && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {selected.script} ·{' '}
          {selected.browserSttLikely ? 'Live browser mic + Cloud AI' : 'Cloud AI voice & text'} ·{' '}
          {selected.offlinePackSupported ? 'Offline pack ready' : 'Online AI only'}
        </p>
      )}
    </div>
  );
};
