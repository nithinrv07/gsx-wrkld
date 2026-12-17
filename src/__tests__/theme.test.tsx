// Dark mode: the theme switch saves the choice and sets class "dark" on <html>.

import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeToggle } from '../features/theme/ThemeToggle';
import { THEME_KEY, THEME_SCRIPT } from '../features/theme/theme';

let deviceDark = false;
beforeEach(() => {
  deviceDark = false;
  localStorage.clear();
  document.documentElement.className = '';
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('dark') && deviceDark,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});
afterEach(() => vi.unstubAllGlobals());

const isDark = () => document.documentElement.classList.contains('dark');

describe('theme switch', () => {
  it('starts on "Device" and switches to dark and light, saving the choice', () => {
    render(<ThemeToggle />);
    expect(screen.getByRole('radio', { name: 'Device theme' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('radio', { name: 'Dark theme' }));
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Dark theme' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('radio', { name: 'Light theme' }));
    expect(isDark()).toBe(false);
    expect(localStorage.getItem(THEME_KEY)).toBe('light');
  });

  it('"Device" follows the phone or computer setting and forgets the saved choice', () => {
    deviceDark = true;
    localStorage.setItem(THEME_KEY, 'light');
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole('radio', { name: 'Device theme' }));
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(isDark()).toBe(true);
  });
});

describe('early theme script (runs before the page paints)', () => {
  const run = () => new Function(THEME_SCRIPT)();

  it('applies a saved dark or light choice', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run();
    expect(isDark()).toBe(true);
    deviceDark = true;
    localStorage.setItem(THEME_KEY, 'light');
    run();
    expect(isDark()).toBe(false);
  });

  it('follows the device when nothing is saved', () => {
    deviceDark = true;
    run();
    expect(isDark()).toBe(true);
  });
});
