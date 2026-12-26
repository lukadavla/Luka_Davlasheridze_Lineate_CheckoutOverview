/** A random key for one checkout attempt. crypto.randomUUID() would need HTTPS outside localhost. */
export function createKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
