// SyncWatch Constants
const SW_CONSTANTS = {
  // Server
  DEV_SERVER_URL: 'http://localhost:3001',
  PROD_SERVER_URL: 'https://api.syncwatch.app',

  get SERVER_URL() {
    return this.DEV_SERVER_URL; // Switch to PROD_SERVER_URL for production
  },

  // Sync thresholds (seconds)
  SYNC_THRESHOLD_HARD: 1.0,    // > 1s → instant seek
  SYNC_THRESHOLD_SOFT: 0.3,    // 0.3-1s → playbackRate adjustment
  SYNC_THRESHOLD_OK: 0.1,      // < 0.1s → in sync, no action

  // Sync timing (ms)
  HEARTBEAT_INTERVAL: 5000,
  CLOCK_SYNC_SAMPLES: 5,
  CLOCK_SYNC_INTERVAL: 30000,

  // Playback rate correction
  RATE_SPEED_UP: 1.03,
  RATE_SLOW_DOWN: 0.97,
  RATE_NORMAL: 1.0,

  // Chat
  MAX_MESSAGE_LENGTH: 500,
  CHAT_HISTORY_SIZE: 200,
  CHAT_HISTORY_ON_JOIN: 50,
  RATE_LIMIT_PER_SECOND: 10,

  // Room
  MAX_USERS_PER_ROOM: 50,
  ROOM_CLEANUP_DELAY: 300000, // 5 minutes
  INVITE_CODE_LENGTH: 6,

  // WebRTC
  MAX_VIDEO_PEERS: 5,
  ICE_SERVERS: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ],

  // UI
  SIDEBAR_WIDTH: 350,
  SIDEBAR_MIN_WIDTH: 40,

  // Message types (internal extension messaging)
  MSG: {
    // Service worker <-> Offscreen
    CONNECT_SERVER: 'connect-server',
    DISCONNECT_SERVER: 'disconnect-server',
    SERVER_CONNECTED: 'server-connected',
    SERVER_DISCONNECTED: 'server-disconnected',
    SEND_TO_SERVER: 'send-to-server',
    FROM_SERVER: 'from-server',

    // Content script <-> Service worker
    VIDEO_DETECTED: 'video-detected',
    VIDEO_LOST: 'video-lost',
    ROOM_STATE_UPDATE: 'room-state-update',
    SYNC_ACTION: 'sync-action',

    // Popup <-> Service worker
    CREATE_ROOM: 'create-room',
    JOIN_ROOM: 'join-room',
    LEAVE_ROOM: 'leave-room',
    GET_STATE: 'get-state',

    // Sidebar <-> Content script
    TOGGLE_SIDEBAR: 'toggle-sidebar',
    CHAT_MESSAGE: 'chat-message',

    // Offscreen keepalive
    KEEPALIVE: 'keepalive'
  },

  // Socket.IO events
  SOCKET: {
    CREATE_ROOM: 'create-room',
    JOIN_ROOM: 'join-room',
    LEAVE_ROOM: 'leave-room',
    ROOM_CREATED: 'room-created',
    ROOM_JOINED: 'room-joined',
    ROOM_LEFT: 'room-left',
    USER_JOINED: 'user-joined',
    USER_LEFT: 'user-left',
    ROOM_ERROR: 'room-error',

    SYNC_UPDATE: 'sync-update',
    SYNC_REQUEST: 'sync-request',
    HEARTBEAT: 'heartbeat',
    HEARTBEAT_ACK: 'heartbeat-ack',

    CLOCK_SYNC_REQUEST: 'clock-sync-request',
    CLOCK_SYNC_RESPONSE: 'clock-sync-response',

    CHAT_MESSAGE: 'chat-message',
    CHAT_HISTORY: 'chat-history',

    WEBRTC_OFFER: 'webrtc-offer',
    WEBRTC_ANSWER: 'webrtc-answer',
    WEBRTC_ICE: 'webrtc-ice-candidate',
    WEBRTC_JOIN_CALL: 'webrtc-join-call',
    WEBRTC_LEAVE_CALL: 'webrtc-leave-call',

    PLAYLIST_ADD: 'playlist-add',
    PLAYLIST_REMOVE: 'playlist-remove',
    PLAYLIST_NEXT: 'playlist-next',
    PLAYLIST_UPDATE: 'playlist-update',

    HOST_CHANGED: 'host-changed',
    ROOM_STATE: 'room-state'
  }
};

// Make available in both content script and module contexts
if (typeof globalThis !== 'undefined') {
  globalThis.SW_CONSTANTS = SW_CONSTANTS;
}
