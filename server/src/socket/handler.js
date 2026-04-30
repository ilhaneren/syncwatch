const { RoomManager } = require('../rooms/room-manager');
const { SyncController } = require('../sync/sync-controller');
const { ClockSync } = require('../sync/clock-sync');
const { ChatHandler } = require('../chat/chat-handler');
const { WebRTCSignaling } = require('../signaling/webrtc-signaling');

function setupSocketHandlers(io) {
  io.on('connection', (socket) => {
    const userId = socket.handshake.auth.userId;
    socket.userId = userId;
    console.log(`[Socket] Connected: ${userId} (${socket.id})`);

    // ── Room Events ──

    socket.on('create-room', (data) => {
      try {
        const room = RoomManager.createRoom(userId, data.displayName);
        socket.join(room.roomId);
        socket.emit('room-created', room.toJSON());
        console.log(`[Socket] Room created: ${room.inviteCode}`);
      } catch (err) {
        socket.emit('room-error', { message: err.message });
      }
    });

    socket.on('join-room', (data) => {
      try {
        const room = RoomManager.joinRoom(data.inviteCode, userId, data.displayName);
        socket.join(room.roomId);

        // Send room state to joiner
        socket.emit('room-joined', room.toJSON());

        // Send chat history
        const history = ChatHandler.getHistory(userId);
        socket.emit('chat-history', { messages: history });

        // Notify others
        const user = room.users.get(userId);
        socket.to(room.roomId).emit('user-joined', {
          user,
          users: Array.from(room.users.values())
        });

        // System message
        const sysMsg = room.addSystemMessage(`${data.displayName} joined`);
        socket.to(room.roomId).emit('chat-message', { message: sysMsg });
      } catch (err) {
        socket.emit('room-error', { message: err.message });
      }
    });

    socket.on('leave-room', (data) => {
      handleLeave(socket, io, userId);
    });

    // ── Sync Events ──

    socket.on('sync-update', (data) => {
      const result = SyncController.handleSyncUpdate(userId, data);
      if (result) {
        socket.to(result.roomId).emit('sync-update', result);
      }
    });

    socket.on('heartbeat', (data) => {
      const result = SyncController.handleHeartbeat(userId, data);
      if (result) {
        socket.emit('heartbeat-ack', result);
      }
    });

    socket.on('clock-sync-request', (data) => {
      const response = ClockSync.handleRequest(data);
      socket.emit('clock-sync-response', response);
    });

    // ── Chat Events ──

    socket.on('chat-message', (data) => {
      const result = ChatHandler.handleMessage(userId, data);
      if (result) {
        io.to(result.roomId).emit('chat-message', { message: result.message });
      }
    });

    // ── Playlist Events ──

    socket.on('playlist-add', (data) => {
      const room = RoomManager.getRoomByUser(userId);
      if (!room) return;

      const item = {
        id: require('uuid').v4(),
        url: data.url,
        title: data.title || 'Untitled',
        addedBy: userId,
        platform: data.platform || 'unknown'
      };
      room.playlist.push(item);
      io.to(room.roomId).emit('playlist-update', { playlist: room.playlist });
    });

    socket.on('playlist-remove', (data) => {
      const room = RoomManager.getRoomByUser(userId);
      if (!room) return;

      // Only host or the person who added can remove
      const item = room.playlist.find(i => i.id === data.itemId);
      if (item && (room.hostId === userId || item.addedBy === userId)) {
        room.playlist = room.playlist.filter(i => i.id !== data.itemId);
        io.to(room.roomId).emit('playlist-update', { playlist: room.playlist });
      }
    });

    socket.on('playlist-next', () => {
      const room = RoomManager.getRoomByUser(userId);
      if (!room || room.hostId !== userId) return;

      if (room.currentPlaylistIndex < room.playlist.length - 1) {
        room.currentPlaylistIndex++;
        const nextItem = room.playlist[room.currentPlaylistIndex];
        io.to(room.roomId).emit('playlist-next', {
          item: nextItem,
          index: room.currentPlaylistIndex
        });
      }
    });

    // ── WebRTC Signaling ──

    socket.on('webrtc-offer', (data) => WebRTCSignaling.handleOffer(socket, io, data));
    socket.on('webrtc-answer', (data) => WebRTCSignaling.handleAnswer(socket, io, data));
    socket.on('webrtc-ice-candidate', (data) => WebRTCSignaling.handleIceCandidate(socket, io, data));
    socket.on('webrtc-join-call', () => {
      const room = RoomManager.getRoomByUser(userId);
      if (room) WebRTCSignaling.handleJoinCall(socket, io, room.roomId);
    });
    socket.on('webrtc-leave-call', () => {
      const room = RoomManager.getRoomByUser(userId);
      if (room) WebRTCSignaling.handleLeaveCall(socket, io, room.roomId);
    });

    // ── Disconnect ──

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${userId}`);
      handleLeave(socket, io, userId);
    });
  });
}

function handleLeave(socket, io, userId) {
  const result = RoomManager.leaveRoom(userId);
  if (!result) return;

  const { room, hostChange } = result;
  socket.leave(room.roomId);

  const user = room.users.get(userId);
  const displayName = user?.displayName || 'Unknown';

  // System message
  const sysMsg = room.addSystemMessage(`${displayName} left`);
  io.to(room.roomId).emit('chat-message', { message: sysMsg });

  // Notify remaining users
  io.to(room.roomId).emit('user-left', {
    userId,
    users: Array.from(room.users.values())
  });

  // Host change notification
  if (hostChange) {
    io.to(room.roomId).emit('host-changed', {
      newHostId: hostChange.newHostId,
      newHostName: hostChange.newHostName,
      hostId: hostChange.newHostId
    });
    const hostMsg = room.addSystemMessage(`${hostChange.newHostName} is now the host`);
    io.to(room.roomId).emit('chat-message', { message: hostMsg });
  }
}

module.exports = { setupSocketHandlers };
