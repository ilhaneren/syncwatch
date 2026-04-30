const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const config = require('../config');

class RoomState {
  constructor(hostId, hostName) {
    this.roomId = uuidv4();
    this.inviteCode = this._generateInviteCode();
    this.hostId = hostId;
    this.users = new Map();
    this.videoState = {
      url: null,
      currentTime: 0,
      isPlaying: false,
      playbackRate: 1.0,
      lastUpdated: Date.now()
    };
    this.playlist = [];
    this.currentPlaylistIndex = -1;
    this.chatHistory = [];
    this.settings = {
      syncMode: 'host', // 'host' or 'democratic'
      maxUsers: config.MAX_USERS_PER_ROOM
    };
    this.createdAt = Date.now();
    this.cleanupTimer = null;

    // Add host as first user
    this.addUser(hostId, hostName, true);
  }

  _generateInviteCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No confusing chars (0/O, 1/I/L)
    let code = '';
    const bytes = crypto.randomBytes(config.INVITE_CODE_LENGTH);
    for (let i = 0; i < config.INVITE_CODE_LENGTH; i++) {
      code += chars[bytes[i] % chars.length];
    }
    return code;
  }

  addUser(userId, displayName, isHost = false) {
    this.users.set(userId, {
      userId,
      displayName,
      isHost,
      joinedAt: Date.now()
    });
  }

  removeUser(userId) {
    this.users.delete(userId);

    // Host migration
    if (userId === this.hostId && this.users.size > 0) {
      // Find oldest user
      let oldest = null;
      for (const [id, user] of this.users) {
        if (!oldest || user.joinedAt < oldest.joinedAt) {
          oldest = user;
        }
      }
      if (oldest) {
        this.hostId = oldest.userId;
        oldest.isHost = true;
        return { newHostId: oldest.userId, newHostName: oldest.displayName };
      }
    }
    return null;
  }

  updateVideoState(state) {
    Object.assign(this.videoState, state, { lastUpdated: Date.now() });
  }

  addChatMessage(userId, displayName, text) {
    const message = {
      id: uuidv4(),
      userId,
      displayName,
      text,
      timestamp: Date.now(),
      type: 'user'
    };
    this.chatHistory.push(message);
    if (this.chatHistory.length > config.CHAT_HISTORY_SIZE) {
      this.chatHistory.shift();
    }
    return message;
  }

  addSystemMessage(text) {
    const message = {
      id: uuidv4(),
      text,
      timestamp: Date.now(),
      type: 'system'
    };
    this.chatHistory.push(message);
    if (this.chatHistory.length > config.CHAT_HISTORY_SIZE) {
      this.chatHistory.shift();
    }
    return message;
  }

  getRecentChat(count) {
    return this.chatHistory.slice(-count);
  }

  toJSON() {
    return {
      roomId: this.roomId,
      inviteCode: this.inviteCode,
      hostId: this.hostId,
      users: Array.from(this.users.values()),
      videoState: this.videoState,
      playlist: this.playlist,
      currentPlaylistIndex: this.currentPlaylistIndex,
      settings: this.settings,
      createdAt: this.createdAt
    };
  }
}

module.exports = { RoomState };
