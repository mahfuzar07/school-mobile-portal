type Listener = (payload: unknown) => void;

const listeners = new Map<string, Set<Listener>>();

/**
 * Lightweight client event bus bridging the single communication socket with
 * screens and call UI without adding another global state dependency.
 */
export const communicationEvents = {
  on<T>(event: string, listener: (payload: T) => void): () => void {
    const set = listeners.get(event) ?? new Set<Listener>();
    const wrapped = listener as Listener;
    set.add(wrapped);
    listeners.set(event, set);
    return () => {
      const current = listeners.get(event);
      if (!current) return;
      current.delete(wrapped);
      if (current.size === 0) listeners.delete(event);
    };
  },
  emit<T>(event: string, payload?: T): void {
    const set = listeners.get(event);
    if (!set) return;
    for (const listener of [...set]) {
      try {
        listener(payload);
      } catch {
        // A broken screen subscriber must never interrupt socket handling.
      }
    }
  },
  clear(): void {
    listeners.clear();
  },
};
