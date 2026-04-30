// PeerManager - Manages WebRTC peer connections
// Used by sidebar.js for voice/video calls

class PeerManager {
  constructor(iceServers) {
    this.config = { iceServers };
    this.peers = new Map(); // userId -> RTCPeerConnection
    this.localStream = null;
    this.onRemoteStream = null;
    this.onPeerDisconnected = null;
    this.onIceCandidate = null;
  }

  async getLocalStream(audio = true, video = false) {
    if (this.localStream) return this.localStream;
    this.localStream = await navigator.mediaDevices.getUserMedia({ audio, video });
    return this.localStream;
  }

  createConnection(userId) {
    if (this.peers.has(userId)) {
      this.peers.get(userId).close();
    }

    const pc = new RTCPeerConnection(this.config);
    this.peers.set(userId, pc);

    if (this.localStream) {
      this.localStream.getTracks().forEach(track => pc.addTrack(track, this.localStream));
    }

    pc.onicecandidate = (e) => {
      if (e.candidate && this.onIceCandidate) {
        this.onIceCandidate(userId, e.candidate);
      }
    };

    pc.ontrack = (e) => {
      if (this.onRemoteStream) {
        this.onRemoteStream(userId, e.streams[0]);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        this.removeConnection(userId);
        if (this.onPeerDisconnected) this.onPeerDisconnected(userId);
      }
    };

    return pc;
  }

  async createOffer(userId) {
    const pc = this.createConnection(userId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    return offer;
  }

  async handleOffer(userId, offer) {
    const pc = this.createConnection(userId);
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    return answer;
  }

  async handleAnswer(userId, answer) {
    const pc = this.peers.get(userId);
    if (pc) {
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
    }
  }

  async addIceCandidate(userId, candidate) {
    const pc = this.peers.get(userId);
    if (pc) {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
  }

  removeConnection(userId) {
    const pc = this.peers.get(userId);
    if (pc) {
      pc.close();
      this.peers.delete(userId);
    }
  }

  toggleMute() {
    if (!this.localStream) return false;
    const audioTrack = this.localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      return audioTrack.enabled;
    }
    return false;
  }

  toggleCamera() {
    if (!this.localStream) return false;
    const videoTrack = this.localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      return videoTrack.enabled;
    }
    return false;
  }

  destroy() {
    for (const [, pc] of this.peers) {
      pc.close();
    }
    this.peers.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach(t => t.stop());
      this.localStream = null;
    }
  }
}
