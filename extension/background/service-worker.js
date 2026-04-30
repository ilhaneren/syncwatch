// SyncWatch Service Worker (Manifest V3)
// Note: MV3 service workers cannot use importScripts after install.
// All message types use string literals directly.

var offscreenReady = false;
var currentRoom = null;
var activeTabId = null;

console.log('[SW] Service worker starting...');

// ── Offscreen Document Management ──

async function ensureOffscreen() {
  try {
    if (typeof chrome.runtime.getContexts === 'function') {
      var contexts = await chrome.runtime.getContexts({
        contextTypes: ['OFFSCREEN_DOCUMENT']
      });
      if (contexts.length > 0) {
        offscreenReady = true;
        return;
      }
    }
  } catch (e) {
    console.warn('[SW] getContexts error:', e.message);
  }

  if (offscreenReady) return;

  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen/offscreen.html',
      reasons: ['WORKERS'],
      justification: 'Maintain persistent WebSocket connection to SyncWatch server'
    });
    offscreenReady = true;
    console.log('[SW] Offscreen document created');
  } catch (e) {
    if (e.message && e.message.includes('single offscreen')) {
      offscreenReady = true;
      console.log('[SW] Offscreen already exists');
    } else {
      console.error('[SW] Offscreen creation error:', e);
    }
  }
}

// ── Send message specifically to offscreen document ──

async function sendToOffscreen(message) {
  await ensureOffscreen();
  // Use a specific target to avoid message bouncing
  try {
    var contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });
    if (contexts.length > 0) {
      // sendMessage goes to all listeners, but offscreen handles 'send-to-server'
      // and SW ignores it (filtered below)
      chrome.runtime.sendMessage(message).catch(function(e) {
        console.warn('[SW] sendToOffscreen error:', e.message);
      });
    }
  } catch (e) {
    // Fallback: just send
    chrome.runtime.sendMessage(message).catch(function() {});
  }
}

// ── Message Handler ──

chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
  if (!message || !message.type) return false;

  var type = message.type;

  // ── Messages SW should IGNORE (meant for offscreen or are SW's own broadcasts) ──
  if (type === 'send-to-server' || type === 'connect-server' || type === 'disconnect-server') {
    return false; // Let offscreen handle these
  }
  if (type === 'room-state-update' || type === 'room-error' || type === 'server-connected-broadcast') {
    return false; // These are SW's own broadcasts bouncing back
  }

  try {
    switch (type) {
      case 'create-room':
        handleCreateRoom(message).then(sendResponse).catch(function(e) { sendResponse({ error: e.message }); });
        return true;

      case 'join-room':
        handleJoinRoom(message).then(sendResponse).catch(function(e) { sendResponse({ error: e.message }); });
        return true;

      case 'leave-room':
        handleLeaveRoom().then(sendResponse).catch(function(e) { sendResponse({ error: e.message }); });
        return true;

      case 'get-state':
        sendResponse({ ok: true, room: currentRoom, connected: offscreenReady, activeTabId: activeTabId });
        return false;

      case 'from-server':
        handleServerMessage(message.event, message.data);
        sendResponse({ ok: true });
        return false;

      case 'server-connected':
        console.log('[SW] Server connected');
        offscreenReady = true;
        return false;

      case 'server-disconnected':
        console.log('[SW] Server disconnected');
        return false;

      case 'video-detected':
        activeTabId = sender.tab ? sender.tab.id : null;
        console.log('[SW] Video detected on tab:', activeTabId);
        sendResponse({ ok: true, room: currentRoom });
        return false;

      case 'video-lost':
        if (sender.tab && sender.tab.id === activeTabId) activeTabId = null;
        return false;

      case 'sync-action':
        if (message.data) {
          var socketEvent = message.data._socketEvent || 'sync-update';
          var payload = Object.assign({}, message.data);
          delete payload._socketEvent;
          payload.roomId = currentRoom ? currentRoom.roomId : null;
          sendToOffscreen({ type: 'send-to-server', event: socketEvent, data: payload });
        }
        return false;

      case 'chat-message':
        sendToOffscreen({
          type: 'send-to-server',
          event: 'chat-message',
          data: { roomId: currentRoom ? currentRoom.roomId : null, text: message.text }
        });
        return false;

      case 'toggle-sidebar':
        if (activeTabId) {
          chrome.tabs.sendMessage(activeTabId, { type: 'toggle-sidebar' }).catch(function() {});
        }
        return false;

      case 'keepalive':
        sendResponse({ ok: true, connected: offscreenReady });
        return false;

      default:
        return false;
    }
  } catch (err) {
    console.error('[SW] Message handler error:', err);
    return false;
  }
});

// ── Room Operations ──

async function handleCreateRoom(message) {
  console.log('[SW] Creating room for:', message.displayName);
  await ensureOffscreen();
  // Wait for socket connection
  await waitForSocketConnection(3000);
  console.log('[SW] Sending create-room to server');
  sendToOffscreen({
    type: 'send-to-server',
    event: 'create-room',
    data: { displayName: message.displayName }
  });
  return { ok: true, pending: true };
}

async function handleJoinRoom(message) {
  console.log('[SW] Joining room:', message.inviteCode);
  await ensureOffscreen();
  await waitForSocketConnection(3000);
  sendToOffscreen({
    type: 'send-to-server',
    event: 'join-room',
    data: { inviteCode: message.inviteCode, displayName: message.displayName }
  });
  return { ok: true, pending: true };
}

async function handleLeaveRoom() {
  if (currentRoom) {
    sendToOffscreen({
      type: 'send-to-server',
      event: 'leave-room',
      data: { roomId: currentRoom.roomId }
    });
    currentRoom = null;
    chrome.storage.local.remove('currentRoom');
    if (activeTabId) {
      chrome.tabs.sendMessage(activeTabId, { type: 'room-state-update', room: null }).catch(function() {});
    }
  }
  return { ok: true };
}

function waitForSocketConnection(timeoutMs) {
  return new Promise(function(resolve) {
    var elapsed = 0;
    var interval = setInterval(function() {
      elapsed += 300;
      if (offscreenReady || elapsed >= timeoutMs) {
        clearInterval(interval);
        console.log('[SW] Wait done, offscreenReady:', offscreenReady);
        resolve();
      }
    }, 300);
  });
}

// ── Server Message Handling ──

function handleServerMessage(event, data) {
  console.log('[SW] Server event:', event);

  switch (event) {
    case 'room-created':
    case 'room-joined':
      currentRoom = data;
      chrome.storage.local.set({ currentRoom: data });
      notifyAllViews({ type: 'room-state-update', room: data });
      break;

    case 'user-joined':
    case 'user-left':
    case 'host-changed':
    case 'room-state':
      if (currentRoom && data) {
        if (data.users) currentRoom.users = data.users;
        if (data.hostId) currentRoom.hostId = data.hostId;
        chrome.storage.local.set({ currentRoom: currentRoom });
      }
      notifyAllViews({ type: 'room-state-update', room: currentRoom, event: event, data: data });
      break;

    case 'sync-update':
    case 'heartbeat-ack':
    case 'clock-sync-response':
      if (activeTabId) {
        chrome.tabs.sendMessage(activeTabId, { type: 'sync-action', event: event, data: data }).catch(function() {});
      }
      break;

    case 'chat-message':
    case 'chat-history':
      if (activeTabId) {
        chrome.tabs.sendMessage(activeTabId, { type: 'chat-msg', event: event, data: data }).catch(function() {});
      }
      break;

    case 'playlist-update':
    case 'playlist-next':
      if (activeTabId) {
        chrome.tabs.sendMessage(activeTabId, { type: 'playlist-event', event: event, data: data }).catch(function() {});
      }
      break;

    case 'webrtc-offer':
    case 'webrtc-answer':
    case 'webrtc-ice-candidate':
    case 'webrtc-join-call':
    case 'webrtc-leave-call':
      if (activeTabId) {
        chrome.tabs.sendMessage(activeTabId, { type: 'webrtc-signal', event: event, data: data }).catch(function() {});
      }
      break;

    case 'room-error':
      notifyAllViews({ type: 'room-error', error: data ? (data.message || String(data)) : 'Unknown error' });
      break;
  }
}

// ── Helpers ──

function notifyAllViews(message) {
  // Send to popup via runtime.sendMessage (popup listens to this)
  chrome.runtime.sendMessage(message).catch(function() {});
  // Send to content script on active tab
  if (activeTabId) {
    chrome.tabs.sendMessage(activeTabId, message).catch(function() {});
  }
}

// ── Tab Close ──
chrome.tabs.onRemoved.addListener(function(tabId) {
  if (tabId === activeTabId) activeTabId = null;
});

// ── Install ──
chrome.runtime.onInstalled.addListener(async function() {
  console.log('[SW] SyncWatch installed');
  var data = await chrome.storage.local.get('userId');
  if (!data.userId) {
    await chrome.storage.local.set({ userId: crypto.randomUUID() });
  }
});

// ── Restore state on SW restart ──
chrome.storage.local.get('currentRoom', function(result) {
  if (result.currentRoom) {
    currentRoom = result.currentRoom;
    console.log('[SW] Restored room:', currentRoom.inviteCode);
  }
});

console.log('[SW] Service worker loaded successfully');
