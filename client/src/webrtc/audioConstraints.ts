/** Echo cancellation, AGC, noise suppression + mono 48 kHz; WebRTC negotiates Opus. */
export function buildAudioConstraints(): MediaTrackConstraints {
  return {
    channelCount: 1,
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    sampleRate: 48000,
  };
}
