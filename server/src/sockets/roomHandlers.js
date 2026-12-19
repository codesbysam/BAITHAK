const { MeetingStore: Meeting } = require('../models/storeAdapter');
const roomService = require('../services/roomService');
const { getIceServersAsync } = require('../services/turnService');

// Order membership changes within a room. A leave must never be overtaken by a stale join.
const roomChanges = new Map();
async function changeRoom(roomId, change) {
  const previous = roomChanges.get(roomId) || Promise.resolve();
  const current = previous.then(change, change);
  roomChanges.set(roomId, current);
  try {
    return await current;
  } finally {
    if (roomChanges.get(roomId) === current) roomChanges.delete(roomId);
  }
}

// Simple rate limiter for room:join per socket to prevent spamming
const joinAttempts = new Map();

function registerRoomHandlers(io, socket) {
  const roomId = socket.roomId;
  const user = socket.user;

  socket.on('room:join', async (payload = {}) => {
    try {
      // Basic rate limiting
      const now = Date.now();
      const lastJoin = joinAttempts.get(socket.id) || 0;
      if (now - lastJoin < 500) {
        return socket.emit('error', { code: 'RATE_LIMIT', message: 'Too many join attempts' });
      }
      joinAttempts.set(socket.id, now);

      const targetRoomId = roomId;
      const attempt = Symbol('join');
      socket.data.joinAttempt = attempt;
      const displayName = payload.name || user.name || 'Participant';
      const media = payload.media || { audio: true, video: true };

      // 1. Check meeting in database
      const meeting = await Meeting.findOne({ roomId: targetRoomId });
      if (!meeting) {
        return socket.emit('error', { code: 'ROOM_NOT_FOUND', message: 'Meeting does not exist' });
      }

      // 2. Check if meeting is locked
      const meta = await roomService.getRoomMeta(targetRoomId);
      if (meta.locked || meeting.isLocked) {
        return socket.emit('error', { code: 'ROOM_LOCKED', message: 'This meeting is locked by the host' });
      }

      // 3. Check room capacity (Mesh limit max 6)
      const existingParticipants = await roomService.getParticipants(targetRoomId);
      if (socket.data.joinAttempt !== attempt || !socket.connected) return;
      if (existingParticipants.length >= meta.maxParticipants) {
        return socket.emit('error', {
          code: 'ROOM_FULL',
          message: `Meeting is full (max ${meta.maxParticipants} participants)`,
        });
      }

      // 4. Waiting room check: if enabled and participant is NOT the host
      const isHostUser = user.isHost === true;
      if (meeting.waitingRoomEnabled && !isHostUser) {
        await roomService.addWaitingUser(targetRoomId, socket.id, {
          audio: media.audio,
          video: media.video,
          userId: user.userId,
          name: displayName,
        });
        if (socket.data.joinAttempt !== attempt || !socket.connected) {
          await roomService.removeWaitingUser(targetRoomId, socket.id);
          return;
        }

        socket.join(`waiting:${targetRoomId}`);
        socket.emit('room:waiting', { message: 'You have been placed in the waiting room' });

        // Notify host if present
        if (meta.hostSocketId) {
          io.to(meta.hostSocketId).emit('host:waiting-user', {
            socketId: socket.id,
            userId: user.userId,
            name: displayName,
          });
        }
        return;
      }

      // 5. Admit participant directly into the meeting
      await admitParticipantToRoom(io, socket, targetRoomId, {
        userId: user.userId,
        name: displayName,
        isHost: isHostUser,
        audio: media.audio !== false,
        video: media.video !== false,
      });
    } catch (err) {
      console.error('Error in room:join handler:', err);
      socket.emit('error', { code: 'INTERNAL_ERROR', message: 'Failed to join meeting' });
    }
  });

  socket.on('media:state', async (mediaState = {}) => {
    try {
      const participant = await roomService.getParticipant(roomId, socket.id);
      if (!participant) return;

      const updated = await roomService.updateParticipantMedia(roomId, socket.id, mediaState);
      if (updated) {
        socket.to(`room:${roomId}`).emit('media:state', {
          id: socket.id,
          audio: updated.audio,
          video: updated.video,
          screen: updated.screen,
          raisedHand: updated.raisedHand,
        });
      }
    } catch (err) {
      console.error('Error in media:state handler:', err);
    }
  });

  socket.on('hand:toggle', async ({ raised }) => {
    try {
      const participant = await roomService.getParticipant(roomId, socket.id);
      if (!participant) return;

      await roomService.updateParticipantMedia(roomId, socket.id, { raisedHand: !!raised });
      io.to(`room:${roomId}`).emit('hand:toggled', {
        id: socket.id,
        raised: !!raised,
      });
    } catch (err) {
      console.error('Error in hand:toggle handler:', err);
    }
  });

  socket.on('room:leave', async () => {
    await handleParticipantExit(io, socket, roomId);
  });

  socket.on('disconnect', async () => {
    joinAttempts.delete(socket.id);
    await handleParticipantExit(io, socket, roomId);
  });
}

/**
 * Admits and initializes a participant inside the room room:{roomId}
 */
async function admitParticipantToRoom(io, socket, roomId, participantData) {
  const attempt = socket.data.joinAttempt;
  if (!attempt || !socket.connected) return;
  // Fetch network credentials before taking a snapshot of who is still in the room.
  const iceServers = await getIceServersAsync(participantData.userId);
  return changeRoom(roomId, async () => {
    if (!socket.connected || socket.data.joinAttempt !== attempt) return;
    await joinRoom(io, socket, roomId, participantData, iceServers);
  });
}

async function joinRoom(io, socket, roomId, participantData, iceServers) {
  socket.join(`room:${roomId}`);

  const existingParticipants = await roomService.getParticipants(roomId);
  const otherParticipants = [];

  for (const p of existingParticipants) {
    if (p.socketId === socket.id) continue;

    // Verify if socket is still active and connected
    const activeSocket = io.sockets.sockets.get(p.socketId);
    const isSameUser = participantData.userId && p.userId === participantData.userId;

    if (!activeSocket || !activeSocket.connected || isSameUser) {
      // Clean up dead/duplicate session from store
      await roomService.removeParticipant(roomId, p.socketId);
      if (activeSocket) {
        activeSocket.leave(`room:${roomId}`);
        if (isSameUser) {
          activeSocket.emit('error', { code: 'SESSION_REPLACED', message: 'Meeting opened in another tab' });
          activeSocket.disconnect(true);
        }
      }
      io.to(`room:${roomId}`).emit('room:participant-left', { id: p.socketId });
    } else {
      otherParticipants.push(p);
    }
  }

  const newParticipant = await roomService.addParticipant(roomId, socket.id, participantData);

  // Send room:joined event to the newcomer
  socket.emit('room:joined', {
    selfId: socket.id,
    participants: otherParticipants,
    isHost: newParticipant.isHost,
    iceServers,
  });

  // Broadcast to other participants that someone joined
  socket.to(`room:${roomId}`).emit('room:participant-joined', {
    participant: newParticipant,
  });

  // If host joined, send currently waiting list
  if (newParticipant.isHost) {
    const waitingList = await roomService.getWaitingUsers(roomId);
    socket.emit('host:waiting-list', { waiting: waitingList });
  }
}

/**
 * Handles leaving or disconnecting
 */
async function handleParticipantExit(io, socket, roomId) {
  socket.data.joinAttempt = null;
  socket.leave(`waiting:${roomId}`);
  return changeRoom(roomId, () => leaveRoom(io, socket, roomId));
}

async function leaveRoom(io, socket, roomId) {
  // Check if was in waiting room
  await roomService.removeWaitingUser(roomId, socket.id);

  // Check if was an active participant
  const participant = await roomService.getParticipant(roomId, socket.id);
  if (!participant) {
    const { hostSocketId } = await roomService.getRoomMeta(roomId);
    if (hostSocketId) {
      const waiting = await roomService.getWaitingUsers(roomId);
      io.to(hostSocketId).emit('host:waiting-list', { waiting });
    }
    return;
  }

  await roomService.removeParticipant(roomId, socket.id);
  socket.leave(`room:${roomId}`);

  // Broadcast exit to remaining participants
  io.to(`room:${roomId}`).emit('room:participant-left', { id: socket.id });

  // Handle host transfer if the host departed
  if (participant.isHost) {
    const newHost = await roomService.transferHost(roomId);
    if (newHost) {
      const waiting = await roomService.getWaitingUsers(roomId);
      io.to(newHost.socketId).emit('host:waiting-list', { waiting });
      io.to(`room:${roomId}`).emit('room:host-changed', {
        hostId: newHost.socketId,
        hostUserId: newHost.userId,
        hostName: newHost.name,
      });
    }
  }
}

module.exports = {
  registerRoomHandlers,
  admitParticipantToRoom,
  handleParticipantExit,
};
