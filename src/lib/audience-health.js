// An acknowledgment proves transport acceptance, never physical display output.
export function createAudienceHealth({ now = () => performance.now(), timeoutMs = 5000 } = {}) {
  let requestedAt = null, acceptedAt = null, lastAck = -1;
  let failure = null;
  const sent = new Map();
  return {
    requested() { requestedAt = now(); acceptedAt = null; lastAck = -1; failure = null; sent.clear(); },
    failed(message) { failure = message; acceptedAt = null; sent.clear(); },
    published(sequence) {
      if (requestedAt === null) return;
      sent.set(sequence, now());
      for (const [seq, time] of sent) if (now() - time >= timeoutMs) sent.delete(seq);
    },
    acknowledge(sequence) {
      const time = sent.get(sequence), current = now();
      if (requestedAt === null || time === undefined || sequence <= lastAck || !Number.isFinite(current) || current < time || current - time >= timeoutMs) return false;
      lastAck = sequence; acceptedAt = current; failure = null;
      for (const seq of sent.keys()) if (seq <= sequence) sent.delete(seq);
      return true;
    },
    status(closed = false) {
      if (requestedAt === null) return failure;
      if (closed) return 'Audience window closed. Reopen the audience window.';
      if (failure) return failure;
      const current = now(), latest = acceptedAt ?? requestedAt;
      if (!Number.isFinite(current) || current < latest || current - latest >= timeoutMs) return acceptedAt === null
        ? 'Audience did not acknowledge the window request. Reopen the audience window and check the display.'
        : 'No recent audience acknowledgment. Reopen the audience window or check the display.';
      return acceptedAt === null ? 'Window requested. Waiting for an audience acknowledgment.' : 'Audience window acknowledged a recent channel update.';
    },
  };
}
