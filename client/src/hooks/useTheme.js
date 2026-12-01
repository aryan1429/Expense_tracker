import { useCallback, useState } from 'react';
import { readString, writeString } from '../lib/storage';

const KEY = 'et.theme';

// Applied synchronously (not in an effect) so children that read computed CSS
// variables during their own effects already see the new theme.
function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f5f7' : '#08090b');
}

/** Dark-first theme with a persisted manual override. Use once, at the app root. */
export function useTheme() {
  const [theme, setTheme] = useState(() => {
    const initial = readString(KEY) === 'light' ? 'light' : 'dark';
    apply(initial);
    return initial;
  });

  const toggle = useCallback(() => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    apply(next);
    writeString(KEY, next);
    setTheme(next);
  }, []);

  return { theme, toggle };
}
