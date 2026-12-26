// Guarda os últimos resultados caros, por chave.
export function createCache(limit) {
  const entries = new Map();
  return (key, make) => {
    if (entries.has(key)) return entries.get(key);
    const value = make();
    entries.set(key, value);
    if (entries.size > limit) entries.delete(entries.keys().next().value);
    return value;
  };
}
