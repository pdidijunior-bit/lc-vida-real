/**
 * Central EventBus for decoupled module communication in LUANDA CAPITAL / LC Engine.
 * Supports vehicle state, HUD, commerce, security gates, inventory, and trunk events.
 */
export class EventBus {
  constructor() {
    this._listeners = new Map();
  }

  on(eventName, handler) {
    if (typeof handler !== 'function') return () => {};
    let set = this._listeners.get(eventName);
    if (!set) {
      set = new Set();
      this._listeners.set(eventName, set);
    }
    set.add(handler);
    return () => this.off(eventName, handler);
  }

  once(eventName, handler) {
    const unsub = this.on(eventName, payload => {
      unsub();
      handler(payload);
    });
    return unsub;
  }

  off(eventName, handler) {
    const set = this._listeners.get(eventName);
    if (!set) return;
    set.delete(handler);
    if (set.size === 0) {
      this._listeners.delete(eventName);
    }
  }

  emit(eventName, payload = {}) {
    const set = this._listeners.get(eventName);
    if (!set || set.size === 0) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (err) {
        console.error(`[EventBus] Erro no listener '${eventName}':`, err);
      }
    }
  }

  clear() {
    this._listeners.clear();
  }
}

export const gameEventBus = new EventBus();
