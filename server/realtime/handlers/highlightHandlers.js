// [bible-module] Socket handlers for the live scripture highlight.
// Mirrors liveSafetyHandlers: validate, mutate shared state, log, broadcast.
// Highlight may be driven by whoever can change lyric lines (operator + pastor),
// so it is gated on 'lyrics:write'. Last-write-wins.

import { appendActionLog } from '../actionLog.js';
import { getHighlightSnapshot, setHighlight, clearHighlight } from '../highlight.js';

/**
 * Apply + broadcast a highlight, recording who highlighted what.
 * Exposed (not just the socket wiring) so it is unit-testable with a mock io.
 */
export function applyHighlight(io, payload = {}, actor = {}) {
  const snapshot = setHighlight(payload, actor);
  appendActionLog(io, {
    type: 'highlight',
    label: 'Highlight set',
    detail: snapshot.verseRef ? `Highlighted ${snapshot.verseRef}` : 'Highlight updated',
    actor,
    target: snapshot.verseRef,
    metadata: { ranges: snapshot.ranges.length, color: snapshot.color },
  });
  io?.emit?.('highlightUpdate', snapshot);
  return snapshot;
}

/** Clear + broadcast the highlight. */
export function applyClearHighlight(io, actor = {}) {
  const snapshot = clearHighlight();
  appendActionLog(io, {
    type: 'highlight',
    label: 'Highlight cleared',
    detail: 'Live highlight cleared',
    actor,
    target: null,
  });
  io?.emit?.('highlightUpdate', snapshot);
  return snapshot;
}

export function registerHighlightHandlers({ io, socket, hasPermission, clientType, deviceId, sessionId }) {
  const actor = () => ({ clientType, deviceId, sessionId });

  socket.on('highlightSet', (payload = {}) => {
    if (!hasPermission(socket, 'lyrics:write')) {
      socket.emit('permissionError', 'You do not have permission to set highlights');
      return;
    }
    applyHighlight(io, payload, actor());
  });

  socket.on('highlightClear', () => {
    if (!hasPermission(socket, 'lyrics:write')) {
      socket.emit('permissionError', 'You do not have permission to clear highlights');
      return;
    }
    applyClearHighlight(io, actor());
  });

  socket.on('requestHighlightState', () => {
    socket.emit('highlightUpdate', getHighlightSnapshot());
  });
}
