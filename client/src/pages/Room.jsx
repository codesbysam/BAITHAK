import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useRoomStore } from '../store/roomStore';
import { usePeerConnections } from '../hooks/usePeerConnections';
import { useActiveSpeaker } from '../hooks/useActiveSpeaker';
import { useMediaStream } from '../hooks/useMediaStream';
import { useAuthStore } from '../store/authStore';
import { getSocket } from '../lib/socket';
import Brand from '../components/Brand';
import { Link2, Check } from 'lucide-react';
import VideoGrid from '../components/VideoGrid';
import Controls from '../components/Controls';
import ChatPanel from '../components/ChatPanel';
import ParticipantList from '../components/ParticipantList';
import WaitingRoomPanel from '../components/WaitingRoomPanel';
import DeviceSelector from '../components/DeviceSelector';

export default function Room() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const {
    joinToken,
    isWaiting,
    selfSocketId,
    isLocked,
    meetingInfo,
    isScreenSharing,
    setScreenSharing,
  } = useRoomStore();

  const [copyStatus, setCopyStatus] = useState('');
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/room/' + roomId);
      setCopyStatus('Copied!');
    } catch {
      setCopyStatus(roomId);
    }
    setTimeout(() => setCopyStatus(''), 3000);
  };
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isParticipantsOpen, setIsParticipantsOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Redirect to PreJoin if user lands without joinToken
  useEffect(() => {
    if (!joinToken) {
      navigate(`/room/${roomId}`, { replace: true });
    }
  }, [joinToken, roomId, navigate]);

  // Hook 1: WebRTC mesh & socket signaling engine
  const { pcsRef, joinError, replaceVideoTrackAllPeers, replaceAudioTrackAllPeers } = usePeerConnections();

  // Hook 2: Web Audio Analyser for active speaker detection
  useActiveSpeaker();

  // Hook 3: Media stream manager for device switching
  const { startMediaStream } = useMediaStream();

  const pickingScreen = useRef(false);
  const [shareError, setShareError] = useState('');

  // The browser's Stop button and the in-app control share the same cleanup.
  const stopSharing = async () => {
    const { screenStream, localStream } = useRoomStore.getState();
    if (!screenStream) return;
    screenStream.getTracks().forEach(track => {
      track.onended = null;
      track.stop();
    });
    setScreenSharing(false, null);
    const socket = getSocket(joinToken);
    if (socket.connected) socket.emit('media:state', { screen: false });
    try {
      await replaceVideoTrackAllPeers(localStream?.getVideoTracks()[0] || null);
    } catch {
      setShareError('Could not restore your camera. Try selecting it in settings.');
    }
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) return stopSharing();
    if (pickingScreen.current) return;
    pickingScreen.current = true;
    setShareError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      // The user can leave while the browser picker is still open.
      if (useRoomStore.getState().joinToken !== joinToken) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const track = stream.getVideoTracks()[0];
      track.onended = stopSharing;
      setScreenSharing(true, stream);
      await replaceVideoTrackAllPeers(track);
      if (useRoomStore.getState().screenStream !== stream) return;
      const socket = getSocket(joinToken);
      if (socket.connected) socket.emit('media:state', { screen: true });
    } catch (error) {
      if (useRoomStore.getState().joinToken !== joinToken) return;
      await stopSharing();
      if (error.name !== 'NotAllowedError') setShareError('Screen sharing failed. Please try again.');
    } finally {
      pickingScreen.current = false;
    }
  };

  // Mid-call device switching handler
  const handleDeviceChange = async (devices) => {
    const newStream = await startMediaStream(devices);
    if (newStream) {
      const audioTrack = newStream.getAudioTracks()[0];
      const videoTrack = newStream.getVideoTracks()[0];

      if (audioTrack) {
        await replaceAudioTrackAllPeers(audioTrack);
      }
      if (videoTrack && !useRoomStore.getState().isScreenSharing) {
        await replaceVideoTrackAllPeers(videoTrack);
      }
    }
  };

  // Do not mount chat or call controls until the server confirms admission.
  if (!selfSocketId || isWaiting || joinError) {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center p-4 text-ink">
        <div className="bg-white border border-line rounded-3xl p-8 max-w-md w-full text-center shadow-panel">
          <div className="w-16 h-16 rounded-2xl bg-berry/20 border border-berry-soft/30 flex items-center justify-center mx-auto mb-6 text-berry">
            <svg className="w-8 h-8 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-ink mb-2" role="status">
            {joinError ? 'Unable to join' : isWaiting ? 'Waiting to be admitted' : 'Connecting to your meeting…'}
          </h2>
          <p className="text-xs text-subtle mb-6">
            {joinError || (isWaiting ? 'The host will let you in when they’re ready.' : 'Setting up the call. This may take a moment.')}
          </p>
          <div className="p-3 rounded-xl bg-stone-50 border border-line text-xs font-mono text-ink mb-6 truncate">
            {meetingInfo?.title || `Meeting: ${roomId}`}
          </div>
          <button
            onClick={() => navigate(useAuthStore.getState().user ? '/dashboard' : '/', { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl bg-stone-50 hover:bg-petal text-ink text-xs font-medium transition"
          >
            {isWaiting ? 'Leave Waiting Room' : 'Back to Baithak'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="live-room h-dvh bg-paper flex flex-col justify-between overflow-hidden text-ink relative">
      <header className="room-head">
        <Brand/>
        <div><strong>{meetingInfo?.title || 'Meeting'}</strong><span>{roomId}</span></div>
        <button className="button quiet" onClick={copyLink} aria-live="polite">
          {copyStatus === 'Copied!' ? <Check size={16}/> : <Link2 size={16}/>}{copyStatus || 'Copy link'}
        </button>
      </header>
      {shareError && <p role="alert" className="text-center text-sm text-wine">{shareError}</p>}
      {/* Top Banner (Locked Status) */}
      {isLocked && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 text-amber-800 text-xs py-1.5 px-4 text-center font-medium shrink-0">
          🔒 This room is locked by the host. No new participants can join.
        </div>
      )}

      {/* Floating Host Waiting Room Toast */}
      <WaitingRoomPanel />

      {/* Center Layout: Video Grid + Optional Side Drawer (Chat / Participants) */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <main className="flex-1 min-w-0 flex flex-col items-center justify-center relative overflow-hidden">
          <VideoGrid getPeerConnection={(id) => pcsRef?.current?.get(id)} />
        </main>

        {/* In-Call Chat Drawer */}
        <ChatPanel
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
        />

        {/* Participants Drawer */}
        <ParticipantList
          isOpen={isParticipantsOpen}
          onClose={() => setIsParticipantsOpen(false)}
        />
      </div>

      {/* Bottom Controls Bar */}
      <Controls
        isChatOpen={isChatOpen}
        onToggleChat={() => {
          setIsChatOpen((prev) => !prev);
          if (!isChatOpen) setIsParticipantsOpen(false);
        }}
        isParticipantsOpen={isParticipantsOpen}
        onToggleParticipants={() => {
          setIsParticipantsOpen((prev) => !prev);
          if (!isParticipantsOpen) setIsChatOpen(false);
        }}
        onToggleScreenShare={handleToggleScreenShare}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Settings Modal (Audio & Video Devices) */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 bg-[#321625]/35 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-line rounded-2xl p-6 shadow-panel">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-ink">Audio & Video Settings</h3>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="text-subtle hover:text-berry"
              >
                ✕
              </button>
            </div>

            <DeviceSelector onDeviceChange={handleDeviceChange} />

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 rounded-xl bg-berry hover:bg-berry-soft text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
