import { withNetworkTimeout } from './network-fetch.js';
const SETTINGS = 'lucent-hub-connection-v1';
export function hubConnection() {
  try { const value = JSON.parse(localStorage.getItem(SETTINGS) || 'null'); return value && typeof value.url === 'string' && /^[a-f0-9]{64}$/.test(value.token) ? value : null; } catch { return null; }
}
export function saveHubConnection(value) {
  if (value) localStorage.setItem(SETTINGS, JSON.stringify(value)); else localStorage.removeItem(SETTINGS);
  window.dispatchEvent(new Event('lucent-hub-settings'));
}
export function normalizeHubURL(value) {
  const url = new URL(value || window.location.origin);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !['', '/'].includes(url.pathname)) throw new Error('Use the HTTPS hub address only, without a path or sign-in details.');
  if (url.protocol === 'http:' && !/^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/.test(url.hostname)) throw new Error('Use the HTTPS address shown by Lucent. Pairing, library data and display control cannot use unencrypted Wi-Fi connections.');
  return url.origin;
}
export async function hubRequest(connection, operation, args = {}) {
  if (!connection) throw new Error('Pair this device with a hub first.');
  args={...args,mediaProtocol:1};
  const url = normalizeHubURL(connection.url);
  if (url !== window.location.origin) {
    const desktop = /** @type {any} */ (window).lucentDesktop;
    if (!desktop?.hubRequest) throw new Error('Open the hub address in this browser to pair and sync. The desktop app can also connect to a remote hub.');
    const reply = await desktop.hubRequest(url, connection.token || '', operation, args);
    if (reply.error) throw Object.assign(new Error(reply.error), { status: reply.status });
    return reply.result;
  }
  return withNetworkTimeout(async signal=>{
  const response = await fetch('/api/hub/command', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(connection.token ? { Authorization: `Bearer ${connection.token}` } : {}) }, body: JSON.stringify({ operation, args }), signal, keepalive: operation === 'live.stop', cache: 'no-store' });
  let reply; try { reply = await response.json(); } catch { throw new Error('This address does not provide a Lucent hub. Open the hub or use the desktop app.'); }
  if (!response.ok) throw Object.assign(new Error(reply.error || 'Hub request failed.'), { status: response.status });
  return reply.result;
  },operation === 'assistant.plan' ? 190000 : 7000);
}
export function tvLink(base, token) { return normalizeHubURL(base) + '/local-display#key=' + encodeURIComponent(token); }
