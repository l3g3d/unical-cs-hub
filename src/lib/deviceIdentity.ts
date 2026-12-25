const DEVICE_ID_STORAGE_KEY = 'unical_hub_device_id';

/**
 * Generates or retrieves a cryptographically random browser device identifier.
 * Does not collect invasive hardware/browser fingerprints.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'server-device';
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{16,128}$/.test(existing)) {
      return existing;
    }
    let nextId = '';
    if (typeof window.crypto?.randomUUID === 'function') {
      nextId = `dev-${window.crypto.randomUUID()}`;
    } else {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      nextId = 'dev-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, nextId);
    return nextId;
  } catch {
    return 'dev-ephemeral-session';
  }
}
