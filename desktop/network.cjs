const { isIP } = require('node:net');

// Prefer physical LAN adapters over VPN/VM adapters. Never advertise loopback
// or link-local addresses as a phone connection that works across the room.
exports.networkAddresses = function (interfaces, port) {
  const candidates = [];
  const seen = new Set();
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const item of addresses || []) {
      if (!item || item.internal || isIP(item.address) !== 4 || seen.has(item.address)) continue;
      const octets = item.address.split('.').map(Number);
      if (octets[0] === 0 || octets[0] === 127 || octets[0] >= 224 || (octets[0] === 169 && octets[1] === 254)) continue;
      const privateLAN = octets[0] === 10 || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) || (octets[0] === 192 && octets[1] === 168);
      const virtual = /^(utun|tun|tap|tailscale|docker|veth|vmnet|vboxnet|bridge)|virtual|vpn|wsl/i.test(name);
      seen.add(item.address);
      candidates.push({ name, url: `http://${item.address}:${port}`, kind: virtual ? 'other' : 'lan', priority: (virtual ? 2 : 0) + (privateLAN ? 0 : 1) });
    }
  }
  return candidates.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name) || a.url.localeCompare(b.url)).map(({ priority: _priority, ...candidate }) => candidate);
};
