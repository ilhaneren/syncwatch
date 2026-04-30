// SyncWatch Content Script
(function() {
  'use strict';

  console.log('[SyncWatch] Content script loaded on:', window.location.href);

  var adapter = null;
  var syncEngine = null;
  var sidebarInjected = false;
  var currentRoom = null;

  // ── Initialize ──

  function init() {
    adapter = AdapterRegistry.getAdapter();

    adapter.watchForVideo(function(videoEl) {
      console.log('[SyncWatch] Video detected');
      onVideoFound(videoEl);
    });

    chrome.runtime.onMessage.addListener(handleMessage);

    chrome.runtime.sendMessage({ type: 'get-state' }, function(response) {
      if (chrome.runtime.lastError) {
        console.warn('[SyncWatch] Could not get state:', chrome.runtime.lastError.message);
        return;
      }
      if (response && response.room) {
        currentRoom = response.room;
        onRoomJoined(response.room);
      }
    });
  }

  // ── Video Detection ──

  function onVideoFound(videoEl) {
    if (adapter.videoElement === videoEl) return;

    if (syncEngine) syncEngine.stop();
    adapter.attach(videoEl);

    chrome.runtime.sendMessage({
      type: 'video-detected',
      url: adapter.getVideoUrl(),
      title: adapter.getVideoTitle(),
      platform: AdapterRegistry.getPlatformName()
    }, function() {
      if (chrome.runtime.lastError) {
        console.warn('[SyncWatch] video-detected send error:', chrome.runtime.lastError.message);
      }
    });

    if (currentRoom) startSync(currentRoom);
  }

  // ── Room Events ──

  function onRoomJoined(room) {
    currentRoom = room;
    injectSidebar();
    if (adapter.videoElement) startSync(room);
  }

  function onRoomLeft() {
    currentRoom = null;
    if (syncEngine) { syncEngine.stop(); syncEngine = null; }
    removeSidebar();
  }

  function startSync(room) {
    if (syncEngine) syncEngine.stop();
    chrome.storage.local.get('userId', function(data) {
      room._userId = data.userId;
      syncEngine = new SyncEngine(adapter);
      syncEngine.start(room);
    });
  }

  // ── Message Handler ──

  function handleMessage(message, sender, sendResponse) {
    if (!message || !message.type) return;

    switch (message.type) {
      case 'room-state-update':
        if (message.room) {
          currentRoom = message.room;
          onRoomJoined(message.room);
          postToSidebar({ type: 'room-update', room: message.room });

          if (syncEngine) {
            chrome.storage.local.get('userId', function(data) {
              syncEngine.updateRole(
                message.room.hostId === data.userId,
                message.room.settings ? message.room.settings.syncMode : 'host'
              );
            });
          }
        } else {
          onRoomLeft();
        }
        break;

      case 'sync-action':
        if (syncEngine) {
          if (message.event === 'sync-update') syncEngine.handleSyncUpdate(message.data);
          else if (message.event === 'heartbeat-ack') syncEngine.handleHeartbeatAck(message.data);
          else if (message.event === 'clock-sync-response') syncEngine.handleClockSyncResponse(message.data);
        }
        break;

      case 'chat-msg':
        postToSidebar({
          type: message.event === 'chat-history' ? 'chat-history' : 'chat-message',
          data: message.data
        });
        break;

      case 'toggle-sidebar':
        toggleSidebar();
        break;

      case 'webrtc-signal':
        postToSidebar({ type: 'webrtc-signal', event: message.event, data: message.data });
        break;

      case 'playlist-event':
        postToSidebar({ type: 'playlist-event', event: message.event, data: message.data });
        if (message.event === 'playlist-next' && message.data && message.data.item && message.data.item.url) {
          window.location.href = message.data.item.url;
        }
        break;
    }
  }

  // ── Sidebar Injection ──

  function injectSidebar() {
    if (sidebarInjected) return;

    var host = document.createElement('div');
    host.id = 'syncwatch-sidebar-host';
    host.style.cssText = 'position:fixed;top:0;right:0;height:100vh;z-index:2147483647;';

    var shadow = host.attachShadow({ mode: 'closed' });

    var iframe = document.createElement('iframe');
    iframe.id = 'syncwatch-sidebar-frame';
    iframe.src = chrome.runtime.getURL('sidebar/sidebar.html');
    iframe.style.cssText = 'width:350px;height:100%;border:none;transition:transform 0.3s ease;';
    iframe.allow = 'microphone;camera';
    shadow.appendChild(iframe);

    document.documentElement.appendChild(host);
    sidebarInjected = true;

    document.body.style.transition = 'margin-right 0.3s ease';
    document.body.style.marginRight = '350px';

    window.addEventListener('message', function(e) {
      if (e.data && e.data.source === 'syncwatch-sidebar') {
        handleSidebarMessage(e.data);
      }
    });

    console.log('[SyncWatch] Sidebar injected');
  }

  function removeSidebar() {
    var host = document.getElementById('syncwatch-sidebar-host');
    if (host) {
      host.remove();
      sidebarInjected = false;
      document.body.style.marginRight = '';
    }
  }

  function toggleSidebar() {
    var host = document.getElementById('syncwatch-sidebar-host');
    if (!host) {
      if (currentRoom) injectSidebar();
      return;
    }

    var iframe = host.shadowRoot ? host.shadowRoot.querySelector('#syncwatch-sidebar-frame') : null;
    if (!iframe) return;

    if (iframe.style.transform === 'translateX(100%)') {
      iframe.style.transform = 'translateX(0)';
      document.body.style.marginRight = '350px';
    } else {
      iframe.style.transform = 'translateX(100%)';
      document.body.style.marginRight = '0';
    }
  }

  function postToSidebar(message) {
    var host = document.getElementById('syncwatch-sidebar-host');
    if (!host || !host.shadowRoot) return;
    var iframe = host.shadowRoot.querySelector('#syncwatch-sidebar-frame');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.postMessage({ source: 'syncwatch-content', type: message.type, data: message.data, room: message.room, event: message.event }, '*');
    }
  }

  function handleSidebarMessage(data) {
    switch (data.type) {
      case 'chat-send':
        chrome.runtime.sendMessage({ type: 'chat-message', text: data.text });
        break;
      case 'toggle-sidebar':
        toggleSidebar();
        break;
      case 'webrtc-action':
        chrome.runtime.sendMessage({ type: 'send-to-server', event: data.event, data: data.data });
        break;
      case 'playlist-action':
        chrome.runtime.sendMessage({ type: 'send-to-server', event: data.event, data: data.data });
        break;
    }
  }

  // ── Cleanup ──
  window.addEventListener('beforeunload', function() {
    if (syncEngine) syncEngine.stop();
    if (adapter) adapter.destroy();
  });

  // ── Start ──
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
