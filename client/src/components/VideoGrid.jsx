import React from 'react';
import VideoTile from './VideoTile';
import { useRoomStore } from '../store/roomStore';
import { useAuthStore } from '../store/authStore';

export default function VideoGrid({ getPeerConnection }) {
  const {
    localStream,
    isAudioEnabled,
    isVideoEnabled,
    isScreenSharing,
    screenStream,
    peers,
    isHost,
    activeSpeakerId,
  } = useRoomStore();

  const { user } = useAuthStore();
  const peerList = Object.values(peers);

  // Total tiles = local (or screen share) + peers
  const totalCount = 1 + (isScreenSharing ? 1 : 0) + peerList.length;

  // Keep every tile inside the available area as people join and leave.
  const getGridClasses = () => {
    if (totalCount === 1) return 'grid-cols-1 max-w-5xl mx-auto h-full max-h-[75vh]';
    if (totalCount === 2) return 'grid-cols-1 sm:grid-cols-2 h-full max-h-[75vh]';
    if (totalCount <= 4) return 'grid-cols-2 h-full max-h-[78vh]';
    return 'grid-cols-2 md:grid-cols-3 h-full max-h-[80vh]';
  };

  const localName = user?.name || 'You';

  return (
    <div className="flex-1 min-h-0 min-w-0 w-full p-3 sm:p-5 flex items-center justify-center overflow-hidden">
      <div className={`w-full grid auto-rows-fr gap-2 sm:gap-4 ${getGridClasses()}`}>
        {/* Local Stream Video Tile */}
        <div className="w-full h-full min-h-0 min-w-0">
          <VideoTile
            stream={localStream}
            name={localName}
            isLocal={true}
            isAudioMuted={!isAudioEnabled}
            isVideoMuted={!isVideoEnabled}
            isHost={isHost}
            isSpeaking={activeSpeakerId === 'local'}
          />
        </div>

        {/* Local Screen Share Tile if Active */}
        {isScreenSharing && screenStream && (
          <div className="w-full h-full min-h-0 min-w-0">
            <VideoTile
              stream={screenStream}
              name={`${localName}'s Screen`}
              isLocal={true}
              isAudioMuted={true}
              isVideoMuted={false}
              isScreenShare={true}
            />
          </div>
        )}

        {/* Remote Peer Video Tiles */}
        {peerList.map((peer) => (
          <div key={peer.socketId} className="w-full h-full min-h-0 min-w-0">
            <VideoTile
              stream={peer.stream}
              name={peer.name || 'Participant'}
              isLocal={false}
              isAudioMuted={peer.audio === false}
              isVideoMuted={!peer.stream || (peer.video === false && !peer.screen)}
              raisedHand={peer.raisedHand}
              isHost={peer.isHost}
              connectionState={peer.connectionState || 'connected'}
              isScreenShare={peer.screen}
              isSpeaking={activeSpeakerId === peer.socketId}
              pc={getPeerConnection ? getPeerConnection(peer.socketId) : null}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
