/** Public STUN for NAT traversal; production voice apps should add TURN for strict networks. */
export const RTC_PEER_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};
