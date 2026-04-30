// SyncWatch Sync Engine
// Handles video synchronization with NTP-like clock sync + drift correction

class SyncEngine {
  constructor(adapter) {
    this.adapter = adapter;
    this.isRemoteAction = false; // Loop prevention flag
    this.clockOffset = 0;       // Difference between local and server time
    this.latency = 0;           // One-way latency estimate
    this.isActive = false;
    this.isHost = false;
    this.syncMode = 'host';

    this._heartbeatTimer = null;
    this._clockSyncTimer = null;
    this._rateResetTimer = null;
    this._clockSamples = [];

    this._onPlay = this._onPlay.bind(this);
    this._onPause = this._onPause.bind(this);
    this._onSeeked = this._onSeeked.bind(this);
    this._onRateChange = this._onRateChange.bind(this);
  }

  // ── Lifecycle ──

  start(roomState) {
    if (this.isActive) return;
    this.isActive = true;
    this.isHost = roomState.hostId === roomState._userId;
    this.syncMode = roomState.settings?.syncMode || 'host';

    // Listen for adapter events
    this.adapter.on('play', this._onPlay);
    this.adapter.on('pause', this._onPause);
    this.adapter.on('seeked', this._onSeeked);
    this.adapter.on('ratechange', this._onRateChange);

    // Start clock sync
    this._performClockSync();
    this._clockSyncTimer = setInterval(() => {
      this._performClockSync();
    }, SW_CONSTANTS.CLOCK_SYNC_INTERVAL);

    // Start heartbeat
    this._heartbeatTimer = setInterval(() => {
      this._sendHeartbeat();
    }, SW_CONSTANTS.HEARTBEAT_INTERVAL);

    console.log('[SyncEngine] Started, isHost:', this.isHost);
  }

  stop() {
    this.isActive = false;
    if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
    if (this._clockSyncTimer) clearInterval(this._clockSyncTimer);
    if (this._rateResetTimer) clearTimeout(this._rateResetTimer);
    this._heartbeatTimer = null;
    this._clockSyncTimer = null;
    console.log('[SyncEngine] Stopped');
  }

  updateRole(isHost, syncMode) {
    this.isHost = isHost;
    this.syncMode = syncMode || this.syncMode;
  }

  // ── Local Events (user interacted with video) ──

  _onPlay(data) {
    if (this.isRemoteAction || !this.isActive) return;
    if (this.adapter.isAdPlaying()) return;
    if (!this._canControl()) return;

    this._sendSyncUpdate('play', data);
  }

  _onPause(data) {
    if (this.isRemoteAction || !this.isActive) return;
    if (this.adapter.isAdPlaying()) return;
    if (!this._canControl()) return;

    this._sendSyncUpdate('pause', data);
  }

  _onSeeked(data) {
    if (this.isRemoteAction || !this.isActive) return;
    if (this.adapter.isAdPlaying()) return;
    if (!this._canControl()) return;

    this._sendSyncUpdate('seek', data);
  }

  _onRateChange(data) {
    if (this.isRemoteAction || !this.isActive) return;
    if (!this._canControl()) return;

    this._sendSyncUpdate('rate-change', data);
  }

  _canControl() {
    if (this.syncMode === 'democratic') return true;
    return this.isHost;
  }

  // ── Remote Sync (received from server) ──

  handleSyncUpdate(data) {
    if (!this.isActive || !this.adapter.videoElement) return;
    if (this.adapter.isAdPlaying()) return;

    const { action, videoState } = data;

    // Calculate delay
    const serverNow = Date.now() + this.clockOffset;
    const messageDelay = (serverNow - videoState.serverTimestamp) / 1000; // seconds

    this._executeRemoteAction(() => {
      switch (action) {
        case 'play':
          let targetTime = videoState.currentTime + messageDelay;
          this._seekIfNeeded(targetTime);
          this.adapter.play();
          break;

        case 'pause':
          this.adapter.pause();
          this._seekIfNeeded(videoState.currentTime);
          break;

        case 'seek':
          let seekTarget = videoState.currentTime;
          if (videoState.isPlaying) {
            seekTarget += messageDelay;
          }
          this.adapter.seek(seekTarget);
          break;

        case 'rate-change':
          this.adapter.setPlaybackRate(videoState.playbackRate);
          break;
      }
    });
  }

  handleHeartbeatAck(data) {
    if (!this.isActive || !this.adapter.videoElement) return;
    if (!data.needsCorrection) return;
    if (this.adapter.isAdPlaying()) return;

    const drift = data.drift;
    const expectedTime = data.expectedTime;
    const currentTime = this.adapter.getCurrentTime();

    if (drift > SW_CONSTANTS.SYNC_THRESHOLD_HARD) {
      // Hard correction: instant seek
      console.log('[SyncEngine] Hard correction, drift:', drift.toFixed(2), 's');
      this._executeRemoteAction(() => {
        this.adapter.seek(expectedTime);
      });
    } else if (drift > SW_CONSTANTS.SYNC_THRESHOLD_SOFT) {
      // Soft correction: adjust playback rate
      const rate = currentTime < expectedTime
        ? SW_CONSTANTS.RATE_SPEED_UP
        : SW_CONSTANTS.RATE_SLOW_DOWN;

      console.log('[SyncEngine] Soft correction, rate:', rate, 'drift:', drift.toFixed(2), 's');
      this._executeRemoteAction(() => {
        this.adapter.setPlaybackRate(rate);
      });

      // Reset rate after correction period
      if (this._rateResetTimer) clearTimeout(this._rateResetTimer);
      this._rateResetTimer = setTimeout(() => {
        this._executeRemoteAction(() => {
          this.adapter.setPlaybackRate(SW_CONSTANTS.RATE_NORMAL);
        });
      }, 3000);
    }
    // < SYNC_THRESHOLD_SOFT: in sync, no action needed
  }

  // ── Clock Sync (NTP-like) ──

  handleClockSyncResponse(data) {
    const t4 = Date.now();
    const t1 = data._t1; // We stored this when sending
    const t2 = data.serverTime;
    const t3 = data.serverTime; // Server responds immediately

    const rtt = (t4 - t1);
    const oneWayLatency = rtt / 2;
    const offset = ((t2 - t1) + (t3 - t4)) / 2;

    this._clockSamples.push({ offset, latency: oneWayLatency });

    if (this._clockSamples.length >= SW_CONSTANTS.CLOCK_SYNC_SAMPLES) {
      // Use median offset
      const sorted = [...this._clockSamples].sort((a, b) => a.offset - b.offset);
      const mid = Math.floor(sorted.length / 2);
      this.clockOffset = sorted[mid].offset;
      this.latency = sorted[mid].latency;
      this._clockSamples = [];
      console.log('[SyncEngine] Clock synced, offset:', this.clockOffset.toFixed(0), 'ms, latency:', this.latency.toFixed(0), 'ms');
    }
  }

  _performClockSync() {
    this._clockSamples = [];
    for (let i = 0; i < SW_CONSTANTS.CLOCK_SYNC_SAMPLES; i++) {
      setTimeout(() => {
        if (!this.isActive) return;
        const t1 = Date.now();
        this._sendToServer(SW_CONSTANTS.SOCKET.CLOCK_SYNC_REQUEST, {
          clientTime: t1,
          _t1: t1
        });
      }, i * 200); // Stagger requests
    }
  }

  // ── Helpers ──

  _seekIfNeeded(targetTime) {
    const currentTime = this.adapter.getCurrentTime();
    const diff = Math.abs(currentTime - targetTime);
    if (diff > SW_CONSTANTS.SYNC_THRESHOLD_OK) {
      this.adapter.seek(targetTime);
    }
  }

  _executeRemoteAction(fn) {
    this.isRemoteAction = true;
    try {
      fn();
    } catch (e) {
      console.error('[SyncEngine] Remote action error:', e);
    }
    // Reset flag after a short delay to let events fire
    setTimeout(() => {
      this.isRemoteAction = false;
    }, 100);
  }

  _sendSyncUpdate(action, data) {
    this._sendToServer(SW_CONSTANTS.SOCKET.SYNC_UPDATE, {
      action,
      currentTime: data.currentTime,
      isPlaying: data.isPlaying,
      playbackRate: data.playbackRate,
      url: this.adapter.getVideoUrl()
    });
  }

  _sendHeartbeat() {
    if (!this.adapter.videoElement) return;
    this._sendToServer(SW_CONSTANTS.SOCKET.HEARTBEAT, {
      currentTime: this.adapter.getCurrentTime(),
      isPlaying: this.adapter.isPlaying(),
      playbackRate: this.adapter.getPlaybackRate()
    });
  }

  _sendToServer(event, data) {
    chrome.runtime.sendMessage({
      type: SW_CONSTANTS.MSG.SYNC_ACTION,
      data: { _socketEvent: event, ...data }
    }).catch(() => {});
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.SyncEngine = SyncEngine;
}
