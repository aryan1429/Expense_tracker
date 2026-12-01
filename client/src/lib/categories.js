// Preset categories with fixed identity colors (CSS tokens). Order is fixed and
// never cycled: unknown / custom categories fold into the neutral "other" token.
export const PRESET_CATEGORIES = [
  { name: 'Food & Dining', token: '--cat-1' },
  { name: 'Transport', token: '--cat-2' },
  { name: 'Housing', token: '--cat-3' },
  { name: 'Utilities', token: '--cat-4' },
  { name: 'Shopping', token: '--cat-5' },
  { name: 'Health', token: '--cat-6' },
  { name: 'Entertainment', token: '--cat-7' },
  { name: 'Other', token: '--cat-other' },
];

const ALIASES = {
  food: 'Food & Dining',
  dining: 'Food & Dining',
  groceries: 'Food & Dining',
  restaurant: 'Food & Dining',
  travel: 'Transport',
  transportation: 'Transport',
  rent: 'Housing',
  bills: 'Utilities',
  medical: 'Health',
  fun: 'Entertainment',
};

function canonical(name) {
  const key = String(name || '').trim().toLowerCase();
  const preset = PRESET_CATEGORIES.find((c) => c.name.toLowerCase() === key);
  if (preset) return preset;
  const alias = ALIASES[key];
  return alias ? PRESET_CATEGORIES.find((c) => c.name === alias) : null;
}

/** CSS color value (var()) for a category name. */
export function categoryColor(name) {
  const preset = canonical(name);
  return `var(${preset ? preset.token : '--cat-other'})`;
}

export const CATEGORY_NAMES = PRESET_CATEGORIES.map((c) => c.name);
