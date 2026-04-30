// SyncWatch Sidebar Controller
// Runs inside iframe injected into the page

(function() {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  let currentRoom = null;
  let micActive = false;
  let camActive = false;

  // ── Tab Switching ──

  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.tab').forEach(t => t.classList.remove('active'));
      $$('.panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const panel = $(`#panel-${tab.dataset.tab}`);
      if (panel) panel.classList.add('active');
    });
  });

  // ── Chat ──

  function addMessage(msg) {
    const container = $('#messages');
    const el = document.createElement('div');

    if (msg.type === 'system') {
      el.className = 'msg msg-system';
      el.textContent = msg.text;
    } else {
      el.className = 'msg msg-user';
      el.innerHTML = `
        <div class="msg-header">
          <span class="msg-name">${escapeHtml(msg.displayName || 'Unknown')}</span>
          <span class="msg-time">${formatTime(msg.timestamp)}</span>
        </div>
        <div class="msg-text">${escapeHtml(msg.text)}</div>
      `;
    }

    container.appendChild(el);
    container.scrollTop = container.scrollHeight;
  }

  function sendChat() {
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    postToParent({ type: 'chat-send', text });
  }

  $('#btn-send').addEventListener('click', sendChat);
  $('#chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChat();
    }
  });

  // ── User List ──

  function updateUserList(users) {
    const list = $('#user-list');
    list.innerHTML = '';

    if (!users || users.length === 0) return;

    users.forEach(user => {
      const div = document.createElement('div');
      div.className = 'user-item';
      div.innerHTML = `
        <div class="user-avatar">${user.displayName.charAt(0).toUpperCase()}</div>
        <div class="user-name">${escapeHtml(user.displayName)}</div>
        ${user.isHost ? '<span class="host-badge">Host</span>' : ''}
      `;
      list.appendChild(div);
    });

    $('#user-count').textContent = users.length;
  }

  // ── Call Controls ──

  $('#btn-mic').addEventListener('click', () => {
    micActive = !micActive;
    $('#btn-mic').classList.toggle('active', micActive);

    if (micActive) {
      postToParent({ type: 'webrtc-action', event: 'webrtc-join-call', data: { audio: true, video: false } });
    } else {
      postToParent({ type: 'webrtc-action', event: 'webrtc-leave-call', data: {} });
    }
  });

  $('#btn-cam').addEventListener('click', () => {
    camActive = !camActive;
    $('#btn-cam').classList.toggle('active', camActive);
    // Also activate mic if cam is on
    if (camActive && !micActive) {
      micActive = true;
      $('#btn-mic').classList.add('active');
    }

    postToParent({ type: 'webrtc-action', event: 'webrtc-join-call', data: { audio: true, video: camActive } });
  });

  // ── Collapse ──

  $('#btn-collapse').addEventListener('click', () => {
    postToParent({ type: 'toggle-sidebar' });
  });

  // ── Message Handling (from content script) ──

  window.addEventListener('message', (e) => {
    if (e.data?.source !== 'syncwatch-content') return;
    const msg = e.data;

    switch (msg.type) {
      case 'room-update':
        currentRoom = msg.room;
        if (msg.room) {
          $('#room-code').textContent = msg.room.inviteCode || '';
          updateUserList(msg.room.users);
        }
        break;

      case 'chat-message':
        if (msg.data?.message) {
          addMessage(msg.data.message);
        }
        break;

      case 'chat-history':
        if (msg.data?.messages) {
          msg.data.messages.forEach(m => addMessage(m));
        }
        break;

      case 'user-event':
        if (msg.data?.users) {
          updateUserList(msg.data.users);
        }
        // Show toast
        if (msg.data?.user) {
          const isJoin = msg.event === 'user-joined';
          showToast(`${msg.data.user.displayName} ${isJoin ? 'joined' : 'left'}`);
        }
        break;

      case 'webrtc-signal':
        handleWebRTCSignal(msg.event, msg.data);
        break;
    }
  });

  // ── WebRTC Handling ──

  let localStream = null;
  const peerConnections = new Map(); // userId -> RTCPeerConnection

  async function handleWebRTCSignal(event, data) {
    const config = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };

    switch (event) {
      case 'webrtc-join-call': {
        // Another user joined the call, create offer
        if (!localStream) await startLocalStream(true, camActive);
        const pc = createPeerConnection(data.userId, config);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        postToParent({
          type: 'webrtc-action',
          event: 'webrtc-offer',
          data: { targetUserId: data.userId, offer: pc.localDescription }
        });
        break;
      }

      case 'webrtc-offer': {
        if (!localStream) await startLocalStream(true, camActive);
        const pc = createPeerConnection(data.fromUserId, config);
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        postToParent({
          type: 'webrtc-action',
          event: 'webrtc-answer',
          data: { targetUserId: data.fromUserId, answer: pc.localDescription }
        });
        break;
      }

      case 'webrtc-answer': {
        const pc = peerConnections.get(data.fromUserId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
        }
        break;
      }

      case 'webrtc-ice-candidate': {
        const pc = peerConnections.get(data.fromUserId);
        if (pc && data.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
        break;
      }

      case 'webrtc-leave-call': {
        const pc = peerConnections.get(data.userId);
        if (pc) {
          pc.close();
          peerConnections.delete(data.userId);
          removeRemoteVideo(data.userId);
        }
        break;
      }
    }
  }

  function createPeerConnection(userId, config) {
    if (peerConnections.has(userId)) {
      peerConnections.get(userId).close();
    }

    const pc = new RTCPeerConnection(config);
    peerConnections.set(userId, pc);

    // Add local tracks
    if (localStream) {
      localStream.getTracks().forEach(track => {
        pc.addTrack(track, localStream);
      });
    }

    // ICE candidates
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        postToParent({
          type: 'webrtc-action',
          event: 'webrtc-ice-candidate',
          data: { targetUserId: userId, candidate: e.candidate }
        });
      }
    };

    // Remote stream
    pc.ontrack = (e) => {
      addRemoteVideo(userId, e.streams[0]);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        peerConnections.delete(userId);
        removeRemoteVideo(userId);
      }
    };

    return pc;
  }

  async function startLocalStream(audio, video) {
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio, video });

      // Show local video
      const grid = $('#video-grid');
      const placeholder = grid.querySelector('.call-placeholder');
      if (placeholder) placeholder.remove();

      const container = document.createElement('div');
      container.className = 'video-container';
      container.id = 'local-video-container';

      const videoEl = document.createElement('video');
      videoEl.srcObject = localStream;
      videoEl.autoplay = true;
      videoEl.muted = true; // Don't hear yourself
      videoEl.playsInline = true;

      const label = document.createElement('div');
      label.className = 'video-label';
      label.textContent = 'You';

      container.appendChild(videoEl);
      container.appendChild(label);
      grid.appendChild(container);
    } catch (err) {
      console.error('[Sidebar] Media error:', err);
      showToast('Could not access mic/camera');
    }
  }

  function addRemoteVideo(userId, stream) {
    const grid = $('#video-grid');
    const placeholder = grid.querySelector('.call-placeholder');
    if (placeholder) placeholder.remove();

    // Remove existing if any
    removeRemoteVideo(userId);

    const container = document.createElement('div');
    container.className = 'video-container';
    container.id = `remote-video-${userId}`;

    const videoEl = document.createElement('video');
    videoEl.srcObject = stream;
    videoEl.autoplay = true;
    videoEl.playsInline = true;

    const label = document.createElement('div');
    label.className = 'video-label';

    // Find user name
    const user = currentRoom?.users?.find(u => u.userId === userId);
    label.textContent = user?.displayName || 'User';

    container.appendChild(videoEl);
    container.appendChild(label);
    grid.appendChild(container);
  }

  function removeRemoteVideo(userId) {
    const el = $(`#remote-video-${userId}`);
    if (el) el.remove();
  }

  // ── Helpers ──

  function postToParent(data) {
    window.parent.postMessage({ source: 'syncwatch-sidebar', ...data }, '*');
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function showToast(text) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = text;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
  }
})();
