// SyncWatch Popup

var $ = function(sel) { return document.querySelector(sel); };
var $$ = function(sel) { return document.querySelectorAll(sel); };
var currentRoom = null;

console.log('[Popup] Loading...');

// ── i18n ──

function applyI18n() {
  $$('[data-i18n]').forEach(function(el) {
    var key = el.getAttribute('data-i18n');
    var msg = chrome.i18n.getMessage(key);
    if (msg) {
      if (el.tagName === 'INPUT') {
        el.placeholder = msg;
      } else {
        el.textContent = msg;
      }
    }
  });
}

// ── UI State ──

function showNoRoom() {
  $('#no-room').style.display = '';
  $('#active-room').style.display = 'none';
  // Re-enable buttons
  $('#btn-create').disabled = false;
  $('#btn-create').textContent = chrome.i18n.getMessage('createRoom') || 'Create Room';
  $('#btn-join').disabled = false;
  $('#btn-join').textContent = chrome.i18n.getMessage('joinRoom') || 'Join Room';
}

function showActiveRoom(room) {
  $('#no-room').style.display = 'none';
  $('#active-room').style.display = '';

  $('#room-code').textContent = room.inviteCode || '???';

  var users = room.users || [];
  $('#room-users').textContent = (chrome.i18n.getMessage('usersInRoom', [String(users.length)])) || (users.length + ' online');

  var list = $('#user-list');
  list.innerHTML = '';
  users.forEach(function(user) {
    var div = document.createElement('div');
    div.className = 'user-item';
    var initial = user.displayName ? user.displayName.charAt(0).toUpperCase() : '?';
    var hostBadge = user.isHost ? ('<span class="host-badge">' + (chrome.i18n.getMessage('host') || 'Host') + '</span>') : '';
    div.innerHTML = '<div class="user-avatar">' + initial + '</div>' +
      '<div class="user-name">' + escapeHtml(user.displayName) + '</div>' + hostBadge;
    list.appendChild(div);
  });
}

function setStatus(state) {
  var dot = $('.status-dot');
  var text = $('.status-text');
  if (dot) dot.className = 'status-dot ' + state;
  if (text) text.textContent = chrome.i18n.getMessage(state) || state;
}

function showError(msg) {
  var el = $('#error-msg');
  el.textContent = msg;
  el.style.display = '';
  setTimeout(function() { el.style.display = 'none'; }, 5000);
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

// ── Actions ──

function createRoom() {
  var name = $('#username').value.trim();
  if (!name) {
    showError('Please enter your name');
    return;
  }

  var btn = $('#btn-create');
  btn.disabled = true;
  btn.textContent = 'Connecting...';

  chrome.storage.local.set({ userName: name });

  console.log('[Popup] Sending create-room');
  chrome.runtime.sendMessage({
    type: 'create-room',
    displayName: name
  }, function(resp) {
    console.log('[Popup] Create room response:', resp);
    if (chrome.runtime.lastError) {
      console.error('[Popup] Error:', chrome.runtime.lastError.message);
      showError('Extension error: ' + chrome.runtime.lastError.message);
      btn.disabled = false;
      btn.textContent = chrome.i18n.getMessage('createRoom') || 'Create Room';
      return;
    }
    if (resp && resp.error) {
      showError(resp.error);
      btn.disabled = false;
      btn.textContent = chrome.i18n.getMessage('createRoom') || 'Create Room';
    }
    // Otherwise wait for room-state-update
  });
}

function joinRoom() {
  var name = $('#username').value.trim();
  var code = $('#invite-code').value.trim().toUpperCase();

  if (!name) { showError('Please enter your name'); return; }
  if (!code || code.length < 4) { showError('Please enter a valid invite code'); return; }

  var btn = $('#btn-join');
  btn.disabled = true;
  btn.textContent = 'Joining...';

  chrome.storage.local.set({ userName: name });

  chrome.runtime.sendMessage({
    type: 'join-room',
    displayName: name,
    inviteCode: code
  }, function(resp) {
    console.log('[Popup] Join room response:', resp);
    if (chrome.runtime.lastError) {
      showError('Extension error: ' + chrome.runtime.lastError.message);
      btn.disabled = false;
      btn.textContent = chrome.i18n.getMessage('joinRoom') || 'Join Room';
      return;
    }
    if (resp && resp.error) {
      showError(resp.error);
      btn.disabled = false;
      btn.textContent = chrome.i18n.getMessage('joinRoom') || 'Join Room';
    }
  });
}

function leaveRoom() {
  chrome.runtime.sendMessage({ type: 'leave-room' }, function() {
    currentRoom = null;
    showNoRoom();
  });
}

function copyInviteLink() {
  if (!currentRoom) return;
  navigator.clipboard.writeText(currentRoom.inviteCode).then(function() {
    var btn = $('#btn-copy-link');
    var original = btn.textContent;
    btn.textContent = chrome.i18n.getMessage('copied') || 'Copied!';
    btn.style.background = '#4ade80';
    setTimeout(function() { btn.textContent = original; btn.style.background = ''; }, 2000);
  });
}

// ── Message Listener ──

chrome.runtime.onMessage.addListener(function(message) {
  if (!message || !message.type) return;

  console.log('[Popup] Received:', message.type);

  switch (message.type) {
    case 'room-state-update':
      if (message.room) {
        currentRoom = message.room;
        showActiveRoom(message.room);
        setStatus('connected');
      } else {
        currentRoom = null;
        showNoRoom();
      }
      break;

    case 'room-error':
      showError(message.error || 'Unknown error');
      showNoRoom();
      break;

    case 'server-connected':
      setStatus('connected');
      break;

    case 'server-disconnected':
      setStatus('disconnected');
      break;
  }
});

// ── Event Listeners ──

$('#btn-create').addEventListener('click', createRoom);
$('#btn-join').addEventListener('click', joinRoom);
$('#btn-leave').addEventListener('click', leaveRoom);
$('#btn-copy-link').addEventListener('click', copyInviteLink);

$('#invite-code').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') joinRoom();
});

$('#username').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') {
    if ($('#invite-code').value.trim()) joinRoom();
    else $('#invite-code').focus();
  }
});

// ── Init ──

function init() {
  applyI18n();

  chrome.storage.local.get('userName', function(data) {
    if (data.userName) {
      $('#username').value = data.userName;
    }
  });

  chrome.runtime.sendMessage({ type: 'get-state' }, function(state) {
    console.log('[Popup] Initial state:', state);
    if (chrome.runtime.lastError) {
      console.error('[Popup] Init error:', chrome.runtime.lastError.message);
      showNoRoom();
      setStatus('disconnected');
      return;
    }
    if (state && state.room) {
      currentRoom = state.room;
      showActiveRoom(state.room);
      setStatus('connected');
    } else {
      showNoRoom();
      setStatus(state && state.connected ? 'connected' : 'disconnected');
    }
  });
}

init();
console.log('[Popup] Loaded');
