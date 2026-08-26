export class EventSystem {
  constructor() { this.listeners = new Map() }

  on(name, listener) {
    const listeners = this.listeners.get(name) || new Set()
    listeners.add(listener); this.listeners.set(name, listeners)
    return () => listeners.delete(listener)
  }

  emit(name, value) { this.listeners.get(name)?.forEach(listener => listener(value)) }

  clear() { this.listeners.clear() }
}
