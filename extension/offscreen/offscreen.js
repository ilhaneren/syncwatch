// SyncWatch Offscreen Document
// Maintains persistent WebSocket connection to the server

var socket = null;
var userId = null;
var SERVER_URL = 'http://localhost:3001';

console.log('[Offscreen] Script starting...');

// ── Initialize ──

async function init() {
  try {
    var data = await chrome.storage.local.get(['userId']);
    userId = data.userId;
    console.log('[Offscreen] userId:', userId);
    connectToServer();
  } catch (e) {
    console.error('[Offscreen] Init error:', e);
  }
}

// ── WebSocket Connection ──

function connectToServer() {
  if (socket && socket.connected) return;

  console.log('[Offscreen] Connecting to:', SERVER_URL);

  try {
    socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 20,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 5000,
      auth: { userId: userId }
    });
  } catch (e) {
    console.error('[Offscreen] Socket creation failed:', e);
    return;
  }

  socket.on('connect', function() {
    console.log('[Offscreen] Connected! ID:', socket.id);
    chrome.runtime.sendMessage({ type: 'server-connected', socketId: socket.id }).catch(function() {});
  });

  socket.on('disconnect', function(reason) {
    console.log('[Offscreen] Disconnected:', reason);
    chrome.runtime.sendMessage({ type: 'server-disconnected', reason: reason }).catch(function() {});
  });

  socket.on('connect_error', function(err) {
    console.error('[Offscreen] Connection error:', err.message);
  });

  // Listen for ALL server events and forward to service worker
  var events = [
    'room-created', 'room-joined', 'room-left',
    'user-joined', 'user-left', 'room-error',
    'sync-update', 'heartbeat-ack', 'clock-sync-response',
    'chat-message', 'chat-history',
    'webrtc-offer', 'webrtc-answer', 'webrtc-ice-candidate',
    'webrtc-join-call', 'webrtc-leave-call',
    'playlist-update', 'playlist-next',
    'host-changed', 'room-state'
  ];

  events.forEach(function(event) {
    socket.on(event, function(data) {
      console.log('[Offscreen] Server event:', event);
      chrome.runtime.sendMessage({
        type: 'from-server',
        event: event,
        data: data
      }).catch(function() {});
    });
  });
}

// ── Message Handler ──

chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  if (!message || !message.type) return false;

  switch (message.type) {
    case 'send-to-server':
      if (socket && socket.connected) {
        console.log('[Offscreen] Emitting:', message.event);
        socket.emit(message.event, message.data);
        sendResponse({ ok: true });
      } else {
        console.warn('[Offscreen] Not connected! Cannot emit:', message.event);
        sendResponse({ ok: false, error: 'Not connected' });
      }
      return true;

    case 'connect-server':
      connectToServer();
      sendResponse({ ok: true });
      return true;

    case 'disconnect-server':
      if (socket) { socket.disconnect(); socket = null; }
      sendResponse({ ok: true });
      return true;

    case 'keepalive':
      sendResponse({ ok: true, connected: socket ? socket.connected : false });
      return true;

    default:
      return false;
  }
});

// ── Start ──
init();
console.log('[Offscreen] Script loaded');
