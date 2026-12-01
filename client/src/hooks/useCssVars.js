import { useEffect, useState } from 'react';

/**
 * Resolve CSS custom properties to concrete values (SVG presentation attributes
 * used by recharts cannot take var()). Re-reads when `theme` changes.
 */
export function useCssVars(names, theme) {
  const key = names.join('|');
  const [values, setValues] = useState(() => read(names));
  useEffect(() => {
    setValues(read(key.split('|')));
  }, [key, theme]);
  return values;
}

function read(names) {
  if (typeof window === 'undefined') return {};
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(names.map((n) => [n, style.getPropertyValue(n).trim()]));
}
