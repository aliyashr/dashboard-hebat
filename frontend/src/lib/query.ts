/** Buang parameter kosong ('' / 'ALL' / undefined / null) sebelum dikirim ke API. */
export function cleanParams<T extends Record<string, unknown>>(params: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === 'ALL') continue;
    (out as Record<string, unknown>)[key] = value;
  }
  return out;
}
