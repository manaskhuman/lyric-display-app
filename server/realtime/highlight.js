// [bible-module] Live scripture highlight state (mirrors liveSafety.js).
// The highlight is a field on the shared output state. Writes are last-write-wins
// and broadcast by the handler; this module owns validation + the snapshot shape.

import { state } from './state.js';

export const EMPTY_HIGHLIGHT = {
  verseRef: null,
  ranges: [],
  color: null,
  setBy: null,
  updatedAt: null,
};

// Keep only well-formed, non-empty character ranges (integer start < end, >= 0).
function sanitizeRanges(ranges) {
  if (!Array.isArray(ranges)) return [];
  return ranges
    .filter(
      (r) =>
        r &&
        Number.isInteger(r.start) &&
        Number.isInteger(r.end) &&
        r.start >= 0 &&
        r.end > r.start,
    )
    .map((r) => ({ start: r.start, end: r.end }));
}

export function getHighlightSnapshot() {
  const h = state.highlight || EMPTY_HIGHLIGHT;
  return {
    verseRef: h.verseRef ?? null,
    ranges: Array.isArray(h.ranges) ? h.ranges.map((r) => ({ start: r.start, end: r.end })) : [],
    color: h.color ?? null,
    setBy: h.setBy ?? null,
    updatedAt: h.updatedAt ?? null,
  };
}

/**
 * Set the live highlight (last-write-wins).
 * @param {object} payload { verseRef, ranges:[{start,end}], color }
 * @param {object} actor   { clientType, deviceId, sessionId }
 */
export function setHighlight(payload = {}, actor = {}) {
  const ranges = sanitizeRanges(payload.ranges);
  state.highlight = {
    verseRef: typeof payload.verseRef === 'string' ? payload.verseRef : null,
    ranges,
    color: typeof payload.color === 'string' ? payload.color : null,
    setBy: {
      clientType: actor.clientType || null,
      deviceId: actor.deviceId || null,
      sessionId: actor.sessionId || null,
    },
    updatedAt: Date.now(),
  };
  return getHighlightSnapshot();
}

/** Clear the live highlight (e.g. when the displayed passage changes). */
export function clearHighlight() {
  state.highlight = { ...EMPTY_HIGHLIGHT, ranges: [] };
  return getHighlightSnapshot();
}
