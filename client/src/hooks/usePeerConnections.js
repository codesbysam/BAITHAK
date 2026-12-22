import { useEffect, useRef, useCallback, useState } from 'react';
import { getSocket } from '../lib/socket';
import {
  createPeerConnection,
  addStreamTracks,
  addOrQueueIceCandidate,
  flushPendingCandidates,
  closePeerConnection,
  replaceVideoTrack,
  replaceAudioTrack,
} from '../lib/webrtc';
import { useRoomStore } from '../store/roomStore';

export function usePeerConnections() {
  const {
    roomId,
    joinToken,
    isAudioEnabled,
    isVideoEnabled,
    setRoster,
    addPeer,
    updatePeer,
    removePeer,
    setIsHost,
    setIsWaiting,
    setIsLocked,
    setWaitingUsers,
    addMessage,
    toggleAudio,
  } = useRoomStore();

  const [joinError, setJoinError] = useState('');
  const pcsRef = useRef(new Map()); // socketId -> RTCPeerConnection
  const earlyCandidatesRef = useRef(new Map()); // socketId -> RTCIceCandidate[]
  const iceServersRef = useRef([]);

  // Create an RTCPeerConnection for a specific remote peer
  const getOrCreatePeerConnection = useCallback(
    (peerSocketId) => {
      let pc = pcsRef.current.get(peerSocketId);
      if (pc) return pc;

      const socket = getSocket(joinToken);

      pc = createPeerConnection(peerSocketId, iceServersRef.current, {
        onIceCandidate: (targetId, candidate) => {
          socket.emit('signal:ice-candidate', {
            to: targetId,
            candidate,
          });
        },
        onTrack: (targetId, stream) => {
          if (pcsRef.current.get(targetId) === pc) updatePeer(targetId, { stream });
        },
        onConnectionStateChange: (targetId, state) => {
          if (pcsRef.current.get(targetId) === pc) updatePeer(targetId, { connectionState: state });
        },
        onIceRestartNeeded: async (targetId, failedPc) => {
          try {
            console.warn(`ICE failed for peer ${targetId}. Triggering ICE restart.`);
            const restartOffer = await failedPc.createOffer({ iceRestart: true });
            await failedPc.setLocalDescription(restartOffer);
            if (pcsRef.current.get(targetId) !== failedPc) return;
            socket.emit('signal:offer', {
              to: targetId,
              sdp: failedPc.localDescription,
            });
          } catch (err) {
            console.error('Failed to execute ICE restart:', err);
          }
        },
      });

      // A late joiner must receive the shared display instead of the camera.
      const { localStream, screenStream } = useRoomStore.getState();
      const outgoing = screenStream
        ? new MediaStream([...(localStream?.getAudioTracks() || []), ...screenStream.getVideoTracks()])
        : localStream;
      addStreamTracks(pc, outgoing);

      pcsRef.current.set(peerSocketId, pc);

      // Drain any candidates that arrived before this RTCPeerConnection was created
      const earlyCandidates = earlyCandidatesRef.current.get(peerSocketId);
      if (earlyCandidates && earlyCandidates.length > 0) {
        earlyCandidates.forEach((c) => addOrQueueIceCandidate(pc, c));
        earlyCandidatesRef.current.delete(peerSocketId);
      }

      return pc;
    },
    [joinToken, updatePeer]
  );

  const mediaRef = useRef({ audio: isAudioEnabled, video: isVideoEnabled });
  useEffect(() => {
    mediaRef.current = { audio: isAudioEnabled, video: isVideoEnabled };
  }, [isAudioEnabled, isVideoEnabled]);

  // Initialize socket listeners and signaling lifecycle
  useEffect(() => {
    if (!roomId || !joinToken) return;

    const socket = getSocket(joinToken);

    const emitJoin = () => {
      socket.emit('room:join', {
        roomId,
        media: mediaRef.current,
      });
    };

    socket.on('error', ({ code, message }) => {
      if (!useRoomStore.getState().selfSocketId || code === 'SESSION_REPLACED') {
        setJoinError(message || 'Please reopen your invite link.');
      }
    });
    const failed = () => setJoinError('Could not connect. Check your network and reopen your invite link.');
    socket.on('connect_error', () => {
      if (!socket.active) failed();
    });
    socket.io.on('reconnect_failed', failed);

    // Socket.IO fires connect for both initial connections and reconnects.
    socket.on('connect', emitJoin);
    if (socket.connected) emitJoin();
    else socket.connect();

    // 1. Join confirmation from server
    socket.on('room:joined', async (data) => {
      setJoinError('');
      setRoster(data.selfId, data.participants);
      if (useRoomStore.getState().isScreenSharing) socket.emit('media:state', { screen: true });
      setIsHost(!!data.isHost);
      setIsWaiting(false);

      if (data.iceServers && Array.isArray(data.iceServers)) {
        iceServersRef.current = data.iceServers;
        pcsRef.current.forEach((pc) => {
          try {
            if (pc && pc.setConfiguration) {
              pc.setConfiguration({
                iceServers: data.iceServers,
                iceTransportPolicy: 'all',
              });
            }
          } catch {
            // A browser can close the connection while applying the ICE configuration.
          }
        });
      }

      // RULE: The newcomer initiates offers to all existing participants to prevent glare
      if (Array.isArray(data.participants)) {
        for (const existingPeer of data.participants) {
          // Another peer may have left while an earlier offer was awaiting the browser.
          if (!useRoomStore.getState().peers[existingPeer.socketId]) continue;
          const pc = getOrCreatePeerConnection(existingPeer.socketId);

          try {
            // addTrack creates the senders. Only the offerer needs to reserve missing media
            // for listen-only joins. The answerer must reuse the incoming offer's slots.
            for (const kind of ['audio', 'video']) {
              if (!pc.getTransceivers().some(t => t.receiver.track.kind === kind)) {
                // Keep a video sender available for sharing from a mic-only device.
                pc.addTransceiver(kind, { direction: kind === 'video' ? 'sendrecv' : 'recvonly' });
              }
            }
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (pcsRef.current.get(existingPeer.socketId) !== pc) continue;

            socket.emit('signal:offer', {
              to: existingPeer.socketId,
              sdp: pc.localDescription,
            });
          } catch (err) {
            console.error(`Error initiating offer to ${existingPeer.socketId}:`, err);
          }
        }
      }
    });

    // 2. Waiting room status
    socket.on('room:waiting', () => {
      setIsWaiting(true);
    });

    socket.on('room:admitted', () => {
      setIsWaiting(false);
    });

    socket.on('room:denied', () => {
      setIsWaiting(false);
      setJoinError('The host declined your request to join.');
    });

    // 3. New participant enters room
    socket.on('room:participant-joined', ({ participant }) => {
      addPeer(participant);
      // We don't send an offer here; the newcomer will send the offer to us
    });

    // 4. Remote peer leaves
    socket.on('room:participant-left', ({ id }) => {
      earlyCandidatesRef.current.delete(id);
      const pc = pcsRef.current.get(id);
      if (pc) {
        closePeerConnection(pc);
        pcsRef.current.delete(id);
      }
      removePeer(id);
    });

    // 5. Host transferred
    socket.on('room:host-changed', ({ hostId }) => {
      setIsHost(hostId === socket.id);
      if (hostId !== socket.id) updatePeer(hostId, { isHost: true });
    });

    // 6. WebRTC Signaling: Offer received
    socket.on('signal:offer', async ({ from, sdp }) => {
      if (!useRoomStore.getState().peers[from]) return;
      try {
        const pc = getOrCreatePeerConnection(from);

        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(pc);

        const video = pc.getTransceivers().find(t => t.receiver.track.kind === 'video');
        if (video?.direction === 'recvonly') video.direction = 'sendrecv';
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pcsRef.current.get(from) !== pc) return;

        socket.emit('signal:answer', {
          to: from,
          sdp: pc.localDescription,
        });
      } catch (err) {
        console.error(`Error handling signal:offer from ${from}:`, err);
      }
    });

    // 7. WebRTC Signaling: Answer received
    socket.on('signal:answer', async ({ from, sdp }) => {
      try {
        const pc = pcsRef.current.get(from);
        if (!pc) return;

        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(pc);
      } catch (err) {
        console.error(`Error handling signal:answer from ${from}:`, err);
      }
    });

    // 8. WebRTC Signaling: Trickle ICE Candidate received
    socket.on('signal:ice-candidate', async ({ from, candidate }) => {
      if (!useRoomStore.getState().peers[from]) return;
      const pc = pcsRef.current.get(from);
      if (pc) {
        await addOrQueueIceCandidate(pc, candidate);
      } else {
        if (!earlyCandidatesRef.current.has(from)) {
          earlyCandidatesRef.current.set(from, []);
        }
        earlyCandidatesRef.current.get(from).push(candidate);
      }
    });

    // 9. Peer media state changes
    socket.on('media:state', ({ id, audio, video, screen }) => {
      updatePeer(id, { audio, video, screen });
    });

    socket.on('hand:toggled', ({ id, raised }) => {
      updatePeer(id, { raisedHand: raised });
    });

    // 10. Chat messages
    socket.on('chat:message', (msg) => {
      addMessage(msg);
    });

    // 11. Host moderation
    socket.on('host:muted', ({ byHost }) => {
      if (byHost) {
        toggleAudio(false);
      }
    });

    socket.on('host:removed', () => {
      alert('You have been removed from the meeting by the host.');
      window.location.href = '/dashboard';
    });

    socket.on('room:locked', ({ locked }) => {
      setIsLocked(locked);
    });

    socket.on('host:waiting-user', (user) => {
      useRoomStore.setState((state) => ({
        waitingUsers: [...state.waitingUsers.filter((u) => u.socketId !== user.socketId), user],
      }));
    });

    socket.on('host:waiting-list', ({ waiting }) => {
      setWaitingUsers(waiting || []);
    });

    const resetPeers = () => {
      pcsRef.current.forEach((pc) => closePeerConnection(pc));
      pcsRef.current.clear();
      earlyCandidatesRef.current.clear();
      setRoster(null);
    };
    socket.on('disconnect', resetPeers);

    return () => {
      // Leave room and cleanup all peer connections
      if (socket.connected) socket.emit('room:leave');
      resetPeers();

      socket.off('connect', emitJoin);
      socket.off('error');
      socket.off('connect_error');
      socket.io.off('reconnect_failed', failed);
      socket.off('disconnect', resetPeers);
      socket.off('room:joined');
      socket.off('room:waiting');
      socket.off('room:admitted');
      socket.off('room:denied');
      socket.off('room:participant-joined');
      socket.off('room:participant-left');
      socket.off('room:host-changed');
      socket.off('signal:offer');
      socket.off('signal:answer');
      socket.off('signal:ice-candidate');
      socket.off('media:state');
      socket.off('hand:toggled');
      socket.off('chat:message');
      socket.off('host:muted');
      socket.off('host:removed');
      socket.off('room:locked');
      socket.off('host:waiting-user');
      socket.off('host:waiting-list');
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, joinToken]);

  const replaceVideoTrackAllPeers = useCallback(async (newTrack) => {
    const promises = [];
    for (const pc of pcsRef.current.values()) {
      promises.push(replaceVideoTrack(pc, newTrack));
    }
    await Promise.all(promises);
  }, []);

  const replaceAudioTrackAllPeers = useCallback(async (newTrack) => {
    const promises = [];
    for (const pc of pcsRef.current.values()) {
      promises.push(replaceAudioTrack(pc, newTrack));
    }
    await Promise.all(promises);
  }, []);

  return {
    pcsRef,
    joinError,
    replaceVideoTrackAllPeers,
    replaceAudioTrackAllPeers,
  };
}
