/** A tiny counter store, so the daily cap can be tested without Netlify. */
export type CounterStore = { get(key: string): Promise<number>; set(key: string, value: number): Promise<void> };

export const memoryStore = (): CounterStore => {
  const m = new Map<string, number>();
  return { get: async (k) => m.get(k) ?? 0, set: async (k, v) => void m.set(k, v) };
};

/**
 * Counts one use against today's cap. Returns false once the cap is reached.
 * If the store is down it lets the request through: the per-IP limit and the free key's own limit still apply.
 */
export async function takeDaily(store: CounterStore, cap: number, now = new Date()): Promise<boolean> {
  const key = `ask-${now.toISOString().slice(0, 10)}`;
  try {
    const used = await store.get(key);
    if (used >= cap) return false;
    await store.set(key, used + 1);
  } catch {
    /* counter unavailable: fail open */
  }
  return true;
}
