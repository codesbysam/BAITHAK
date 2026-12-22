import React from 'react';
import { useRoomStore } from '../store/roomStore';

export default function DeviceSelector({ onDeviceChange }) {
  const {
    audioDevices,
    videoDevices,
    selectedAudioDeviceId,
    selectedVideoDeviceId,
    setSelectedAudioDeviceId,
    setSelectedVideoDeviceId,
  } = useRoomStore();

  const handleAudioChange = (e) => {
    const id = e.target.value;
    setSelectedAudioDeviceId(id);
    if (onDeviceChange) onDeviceChange({ audioDeviceId: id, videoDeviceId: selectedVideoDeviceId });
  };

  const handleVideoChange = (e) => {
    const id = e.target.value;
    setSelectedVideoDeviceId(id);
    if (onDeviceChange) onDeviceChange({ videoDeviceId: id, audioDeviceId: selectedAudioDeviceId });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
      <div>
        <label className="block text-xs font-medium text-ink mb-1">Microphone</label>
        <select
          value={selectedAudioDeviceId}
          onChange={handleAudioChange}
          className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-line text-ink text-xs focus:outline-none focus:ring-2 focus:ring-berry-soft"
        >
          {audioDevices.length === 0 ? (
            <option value="">Default Microphone</option>
          ) : (
            audioDevices.map((d, index) => (
              <option key={d.deviceId || index} value={d.deviceId}>
                {d.label || `Microphone ${index + 1}`}
              </option>
            ))
          )}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink mb-1">Camera</label>
        <select
          value={selectedVideoDeviceId}
          onChange={handleVideoChange}
          className="w-full px-3 py-2 rounded-xl bg-stone-50 border border-line text-ink text-xs focus:outline-none focus:ring-2 focus:ring-berry-soft"
        >
          {videoDevices.length === 0 ? (
            <option value="">Default Camera</option>
          ) : (
            videoDevices.map((d, index) => (
              <option key={d.deviceId || index} value={d.deviceId}>
                {d.label || `Camera ${index + 1}`}
              </option>
            ))
          )}
        </select>
      </div>
    </div>
  );
}
