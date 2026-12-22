import { Mic, MicOff, Video, VideoOff, Hand, ScreenShare, ScreenShareOff, Settings2, UsersRound, MessageCircle, PhoneOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoomStore } from '../store/roomStore';
import { useAuthStore } from '../store/authStore';
import { getSocket } from '../lib/socket';

export default function Controls({
  onToggleChat,
  isChatOpen = false,
  onToggleScreenShare,
  onToggleParticipants,
  isParticipantsOpen = false,
  onOpenSettings,
}) {
  const {
    localStream,
    joinToken,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    toggleAudio,
    toggleVideo,
  } = useRoomStore();

  const [hasRaisedHand, setHasRaisedHand] = useState(false);
  const navigate = useNavigate();

  const handleAudioToggle = () => {
    const newState = toggleAudio();
    const socket = getSocket(joinToken);
    if (socket?.connected) {
      socket.emit('media:state', { audio: newState });
    }
  };

  const handleVideoToggle = () => {
    const newState = toggleVideo();
    const socket = getSocket(joinToken);
    if (socket?.connected) {
      socket.emit('media:state', { video: newState });
    }
  };

  const handleHandToggle = () => {
    const nextHand = !hasRaisedHand;
    setHasRaisedHand(nextHand);
    const socket = getSocket(joinToken);
    if (socket?.connected) {
      socket.emit('hand:toggle', { raised: nextHand });
    }
  };

  const handleLeaveCall = () => {
    navigate(useAuthStore.getState().user ? '/dashboard' : '/', { replace: true });
  };

  const items = [
    [isAudioEnabled ? Mic : MicOff, isAudioEnabled ? 'Mute microphone' : 'Unmute microphone', handleAudioToggle, !isAudioEnabled, !localStream?.getAudioTracks().length],
    [isVideoEnabled ? Video : VideoOff, isVideoEnabled ? 'Turn off camera' : 'Turn on camera', handleVideoToggle, !isVideoEnabled, !localStream?.getVideoTracks().length],
    [isScreenSharing ? ScreenShareOff : ScreenShare, isScreenSharing ? 'Stop sharing screen' : 'Share screen', onToggleScreenShare, isScreenSharing, !navigator.mediaDevices?.getDisplayMedia],
    [Hand, hasRaisedHand ? 'Lower Hand' : 'Raise Hand', handleHandToggle, hasRaisedHand],
    [Settings2, 'Audio & Video Settings', onOpenSettings],
    [UsersRound, 'Participants', onToggleParticipants, isParticipantsOpen],
    [MessageCircle, 'Chat', onToggleChat, isChatOpen],
  ];
  return (
    <footer className="call-controls" aria-label="Meeting controls">
      {items.map(([Icon, label, action, active, disabled]) => (
        <button key={label} onClick={action} disabled={disabled} title={label} aria-label={label} aria-pressed={active}>
          <Icon size={21} strokeWidth={1.9}/>
        </button>
      ))}
      <button title="Leave meeting" aria-label="Leave meeting" className="leave" onClick={handleLeaveCall}>
        <PhoneOff size={19}/><span>Leave</span>
      </button>
    </footer>
  );
}
