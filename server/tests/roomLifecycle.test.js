const { admitParticipantToRoom, handleParticipantExit } = require('../src/sockets/roomHandlers');
const { getIceServersAsync } = require('../src/services/turnService');
const roomService = require('../src/services/roomService');

jest.mock('../src/services/turnService', () => ({ getIceServersAsync: jest.fn() }));

test('leaving during ICE server lookup cancels the pending admission', async () => {
  let finishLookup;
  getIceServersAsync.mockReturnValueOnce(new Promise(resolve => { finishLookup = resolve; }));
  const socket = { id: 'early-exit', connected: true, data: { joinAttempt: Symbol() }, leave: jest.fn(), join: jest.fn() };
  const io = { to: jest.fn() };
  const room = 'fast-leave';
  const pending = admitParticipantToRoom(io, socket, room, { userId: 'guest', name: 'Guest' });
  await handleParticipantExit(io, socket, room);
  finishLookup([]);
  await pending;
  expect(socket.join).not.toHaveBeenCalled();
  expect(io.to).not.toHaveBeenCalled();
  expect(await roomService.getParticipants(room)).toEqual([]);
});
