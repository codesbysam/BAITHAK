import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { useRoomStore } from '../src/store/roomStore.js';

const room = useRoomStore.getState;
const guest = { socketId: 'guest', name: 'Guest', video: false };
beforeEach(() => room().resetRoom());

test('self echoes and promotion to host cannot add a second local tile', () => {
  room().setRoster('me', [guest, { socketId: 'me' }]);
  room().addPeer({ socketId: 'me' });
  room().updatePeer('me', { audio: false });
  room().removePeer('guest');
  room().updatePeer('me', { isHost: true });
  assert.deepEqual(room().peers, {});
});

test('leaving clears the active speaker and late updates cannot restore the tile', () => {
  room().setRoster('me');
  room().addPeer(guest);
  room().setActiveSpeakerId('guest');
  room().updatePeer('guest', { audio: false, video: undefined });
  assert.deepEqual(room().peers.guest, { ...guest, audio: false });
  room().removePeer('guest');
  for (const patch of [{ stream: {} }, { connectionState: 'closed' }, { audio: true }, { isHost: true }]) {
    room().updatePeer('guest', patch);
  }
  assert.equal(room().activeSpeakerId, null);
  assert.deepEqual(room().peers, {});
});

test('reconnection replaces stale peers even when no media connection existed', () => {
  room().setRoster('me', [guest]);
  room().setRoster(null);
  assert.deepEqual(room().peers, {});
  room().setRoster('new-me', [{ ...guest, socketId: 'new-guest' }]);
  room().updatePeer('guest', { stream: {} });
  assert.deepEqual(Object.keys(room().peers), ['new-guest']);
});
