const { RoomState } = require('./room-state');
const config = require('../config');

class RoomManagerClass {
  constructor() {
    this.rooms = new Map();          // roomId -> RoomState
    this.inviteCodes = new Map();    // inviteCode -> roomId
    this.userRooms = new Map();      // userId -> roomId
  }

  createRoom(hostId, hostName) {
    // Leave any existing room first
    this.leaveRoom(hostId);

    const room = new RoomState(hostId, hostName);
    this.rooms.set(room.roomId, room);
    this.inviteCodes.set(room.inviteCode, room.roomId);
    this.userRooms.set(hostId, room.roomId);

    console.log(`[RoomManager] Room created: ${room.roomId} (${room.inviteCode}) by ${hostName}`);
    return room;
  }

  joinRoom(inviteCode, userId, displayName) {
    const roomId = this.inviteCodes.get(inviteCode.toUpperCase());
    if (!roomId) {
      throw new Error('Room not found');
    }

    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    if (room.users.size >= room.settings.maxUsers) {
      throw new Error('Room is full');
    }

    // Leave any existing room first
    this.leaveRoom(userId);

    room.addUser(userId, displayName);
    this.userRooms.set(userId, room.roomId);

    // Cancel cleanup timer if room was being cleaned up
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    console.log(`[RoomManager] ${displayName} joined room ${room.inviteCode}`);
    return room;
  }

  leaveRoom(userId) {
    const roomId = this.userRooms.get(userId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) {
      this.userRooms.delete(userId);
      return null;
    }

    const hostChange = room.removeUser(userId);
    this.userRooms.delete(userId);

    if (room.users.size === 0) {
      // Schedule room cleanup
      room.cleanupTimer = setTimeout(() => {
        this._destroyRoom(room.roomId);
      }, config.ROOM_CLEANUP_DELAY);
    }

    console.log(`[RoomManager] User ${userId} left room ${room.inviteCode} (${room.users.size} remaining)`);
    return { room, hostChange };
  }

  _destroyRoom(roomId) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    if (room.users.size > 0) return; // Room has users again, don't destroy

    this.inviteCodes.delete(room.inviteCode);
    this.rooms.delete(roomId);
    console.log(`[RoomManager] Room destroyed: ${roomId}`);
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  getRoomByUser(userId) {
    const roomId = this.userRooms.get(userId);
    return roomId ? this.rooms.get(roomId) : null;
  }

  getStats() {
    let userCount = 0;
    for (const room of this.rooms.values()) {
      userCount += room.users.size;
    }
    return {
      roomCount: this.rooms.size,
      userCount
    };
  }
}

// Singleton
const RoomManager = new RoomManagerClass();
module.exports = { RoomManager };
