'use client';

// Light / Dark / Device switch, shown in the top bar.

import React, { useSyncExternalStore } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { getServerThemeChoice, getThemeChoice, setTheme, subscribeTheme, type ThemeChoice } from './theme';

const OPTIONS: { value: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'Device', Icon: Monitor },
];

export function ThemeToggle({ className = '' }: { className?: string }) {
  const choice = useSyncExternalStore(subscribeTheme, getThemeChoice, getServerThemeChoice);
  return (
    <div role="radiogroup" aria-label="Theme" className={`flex items-center rounded-xl bg-slate-100 p-0.5 ${className}`}>
      {OPTIONS.map(({ value, label, Icon }) => {
        const on = choice === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${label} theme`}
            title={`${label} theme`}
            onClick={() => setTheme(value)}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5851d8]/40 ${
              on ? 'bg-surface text-accent shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
