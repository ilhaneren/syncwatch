const { RoomManager } = require('../rooms/room-manager');
const config = require('../config');

class ChatHandler {
  constructor() {
    this.rateLimitMap = new Map(); // userId -> { count, resetTime }
  }

  handleMessage(userId, data) {
    const room = RoomManager.getRoomByUser(userId);
    if (!room) return null;

    const user = room.users.get(userId);
    if (!user) return null;

    // Validate message
    const text = (data.text || '').trim();
    if (!text || text.length > config.MAX_MESSAGE_LENGTH) {
      return null;
    }

    // Rate limit
    if (!this._checkRateLimit(userId)) {
      return null;
    }

    const message = room.addChatMessage(userId, user.displayName, text);
    return {
      roomId: room.roomId,
      message
    };
  }

  getHistory(userId) {
    const room = RoomManager.getRoomByUser(userId);
    if (!room) return [];
    return room.getRecentChat(config.CHAT_HISTORY_ON_JOIN);
  }

  _checkRateLimit(userId) {
    const now = Date.now();
    let entry = this.rateLimitMap.get(userId);

    if (!entry || now > entry.resetTime) {
      entry = { count: 0, resetTime: now + 1000 };
      this.rateLimitMap.set(userId, entry);
    }

    entry.count++;
    return entry.count <= config.RATE_LIMIT_PER_SECOND;
  }
}

module.exports = { ChatHandler: new ChatHandler() };
