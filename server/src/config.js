module.exports = {
  PORT: process.env.PORT || 3001,
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',

  // Room settings
  MAX_USERS_PER_ROOM: 50,
  ROOM_CLEANUP_DELAY: 5 * 60 * 1000, // 5 minutes
  INVITE_CODE_LENGTH: 6,

  // Chat settings
  MAX_MESSAGE_LENGTH: 500,
  CHAT_HISTORY_SIZE: 200,
  CHAT_HISTORY_ON_JOIN: 50,
  RATE_LIMIT_PER_SECOND: 10,

  // Sync settings
  HEARTBEAT_INTERVAL: 5000,
  SYNC_THRESHOLD: 1.0 // seconds
};
