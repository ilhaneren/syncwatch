// WebRTC signaling relay
// Forwards SDP offers/answers and ICE candidates between peers

class WebRTCSignaling {
  handleOffer(socket, io, data) {
    // Forward offer to target user
    const { targetUserId, offer } = data;
    this._forwardToUser(io, targetUserId, 'webrtc-offer', {
      fromUserId: socket.userId,
      offer
    });
  }

  handleAnswer(socket, io, data) {
    const { targetUserId, answer } = data;
    this._forwardToUser(io, targetUserId, 'webrtc-answer', {
      fromUserId: socket.userId,
      answer
    });
  }

  handleIceCandidate(socket, io, data) {
    const { targetUserId, candidate } = data;
    this._forwardToUser(io, targetUserId, 'webrtc-ice-candidate', {
      fromUserId: socket.userId,
      candidate
    });
  }

  handleJoinCall(socket, io, roomId) {
    // Notify room that this user wants to start a call
    socket.to(roomId).emit('webrtc-join-call', {
      userId: socket.userId
    });
  }

  handleLeaveCall(socket, io, roomId) {
    socket.to(roomId).emit('webrtc-leave-call', {
      userId: socket.userId
    });
  }

  _forwardToUser(io, targetUserId, event, data) {
    // Find socket by userId
    for (const [, socket] of io.sockets.sockets) {
      if (socket.userId === targetUserId) {
        socket.emit(event, data);
        return;
      }
    }
  }
}

module.exports = { WebRTCSignaling: new WebRTCSignaling() };
