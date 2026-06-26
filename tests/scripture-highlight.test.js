import assert from 'node:assert/strict';
import test from 'node:test';
import { state } from '../server/realtime/state.js';
import {
  getHighlightSnapshot,
  setHighlight,
  clearHighlight,
  EMPTY_HIGHLIGHT,
} from '../server/realtime/highlight.js';
import { applyHighlight, applyClearHighlight } from '../server/realtime/handlers/highlightHandlers.js';
import { getActionLogSnapshot, resetActionLogForTests } from '../server/realtime/actionLog.js';

function mockIo() {
  const emitted = [];
  return { emitted, emit: (event, payload) => emitted.push({ event, payload }) };
}

test('default highlight snapshot is empty', () => {
  clearHighlight();
  const snap = getHighlightSnapshot();
  assert.equal(snap.verseRef, null);
  assert.deepEqual(snap.ranges, []);
});

test('setHighlight stores the documented shape', () => {
  const snap = setHighlight(
    { verseRef: 'John 3:16', ranges: [{ start: 0, end: 7 }], color: 'yellow' },
    { clientType: 'desktop', deviceId: 'd1', sessionId: 's1' },
  );
  assert.equal(snap.verseRef, 'John 3:16');
  assert.deepEqual(snap.ranges, [{ start: 0, end: 7 }]);
  assert.equal(snap.color, 'yellow');
  assert.equal(snap.setBy.clientType, 'desktop');
  assert.ok(snap.updatedAt);
});

test('setHighlight sanitizes invalid ranges (drops non-integer / inverted / negative)', () => {
  const snap = setHighlight({
    verseRef: 'John 3:16',
    ranges: [
      { start: 2, end: 5 },
      { start: 5, end: 5 }, // zero-length -> dropped
      { start: 9, end: 4 }, // inverted -> dropped
      { start: -1, end: 3 }, // negative -> dropped
      { start: 'a', end: 'b' }, // non-numeric -> dropped
    ],
  });
  assert.deepEqual(snap.ranges, [{ start: 2, end: 5 }]);
});

test('highlight is last-write-wins', () => {
  setHighlight({ verseRef: 'John 3:16', ranges: [{ start: 0, end: 3 }], color: 'yellow' });
  const second = setHighlight({ verseRef: 'John 3:17', ranges: [{ start: 4, end: 8 }], color: 'cyan' });
  assert.equal(second.verseRef, 'John 3:17');
  assert.deepEqual(getHighlightSnapshot().ranges, [{ start: 4, end: 8 }]);
  assert.equal(getHighlightSnapshot().color, 'cyan');
});

test('clearHighlight resets to empty', () => {
  setHighlight({ verseRef: 'John 3:16', ranges: [{ start: 0, end: 3 }] });
  const cleared = clearHighlight();
  assert.deepEqual(cleared.ranges, []);
  assert.equal(cleared.verseRef, null);
  assert.deepEqual(getHighlightSnapshot(), { ...EMPTY_HIGHLIGHT });
});

test('highlight state lives on the shared output state', () => {
  setHighlight({ verseRef: 'Romans 8:28', ranges: [{ start: 1, end: 4 }] });
  assert.equal(state.highlight.verseRef, 'Romans 8:28');
  clearHighlight();
});

test('applyHighlight broadcasts and records an action-log entry', () => {
  resetActionLogForTests();
  const io = mockIo();
  const snap = applyHighlight(
    io,
    { verseRef: 'John 3:16', ranges: [{ start: 0, end: 7 }], color: 'yellow' },
    { clientType: 'mobile', deviceId: 'pastor', sessionId: 's9' },
  );
  // Broadcast to all outputs.
  assert.ok(io.emitted.some((e) => e.event === 'highlightUpdate' && e.payload.verseRef === 'John 3:16'));
  // Recorded who highlighted what.
  const log = getActionLogSnapshot();
  const entry = log.find((e) => e.type === 'highlight');
  assert.ok(entry, 'an action-log entry of type highlight exists');
  assert.equal(entry.actor.clientType, 'mobile');
  assert.equal(snap.verseRef, 'John 3:16');
});

test('applyClearHighlight broadcasts the cleared state and logs it', () => {
  resetActionLogForTests();
  const io = mockIo();
  applyHighlight(io, { verseRef: 'John 3:16', ranges: [{ start: 0, end: 7 }] }, { clientType: 'desktop' });
  const cleared = applyClearHighlight(io, { clientType: 'desktop' });
  assert.deepEqual(cleared.ranges, []);
  assert.ok(io.emitted.some((e) => e.event === 'highlightUpdate' && e.payload.verseRef === null));
  assert.ok(getActionLogSnapshot().some((e) => e.type === 'highlight'));
});
