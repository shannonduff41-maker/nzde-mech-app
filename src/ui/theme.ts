import { useLayoutEffect, useState } from 'react';

export type Theme = 'light' | 'high-contrast' | 'e-ink';

export const themes = [
  {
    value: 'light',
    label: 'Light',
    description: 'Paper white with steel blue and teal accents.',
  },
  {
    value: 'high-contrast',
    label: 'High contrast',
    description: 'Stronger borders and focus outlines.',
  },
  {
    value: 'e-ink',
    label: 'E-ink',
    description: 'Black and white with motion turned off.',
  },
] satisfies readonly { value: Theme; label: string; description: string }[];

const storageKey = 'diploma-mech.theme';

/** Read the stored preference, using light if the value is absent or unavailable. */
export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(storageKey);
    if (value === 'high-contrast' || value === 'e-ink') return value;
  } catch {
    // A blocked storage API still allows a theme change for the current session.
  }
  return 'light';
}

/** Apply the selected theme to the document and remember it on this device. */
export function useTheme() {
  const [theme, setTheme] = useState(readTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Keep the theme usable for the current session.
    }
  }, [theme]);

  return { theme, setTheme };
}

export type ThemeContext = ReturnType<typeof useTheme>;
