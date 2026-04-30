// Base Video Adapter - Interface for all platform adapters
class VideoAdapterBase {
  constructor() {
    this.videoElement = null;
    this._listeners = new Map();
    this._destroyed = false;
  }

  // Find the video element on the page
  detectVideo() {
    return null; // Override in subclass
  }

  // Attach to a video element
  attach(videoEl) {
    this.videoElement = videoEl;
    this._setupListeners();
    return true;
  }

  // Playback controls
  play() {
    if (this.videoElement) {
      return this.videoElement.play().catch(() => {});
    }
  }

  pause() {
    if (this.videoElement) {
      this.videoElement.pause();
    }
  }

  seek(timeSeconds) {
    if (this.videoElement) {
      this.videoElement.currentTime = timeSeconds;
    }
  }

  setPlaybackRate(rate) {
    if (this.videoElement) {
      this.videoElement.playbackRate = rate;
    }
  }

  // State getters
  getCurrentTime() {
    return this.videoElement ? this.videoElement.currentTime : 0;
  }

  getDuration() {
    return this.videoElement ? this.videoElement.duration : 0;
  }

  isPlaying() {
    if (!this.videoElement) return false;
    return !this.videoElement.paused && !this.videoElement.ended;
  }

  getPlaybackRate() {
    return this.videoElement ? this.videoElement.playbackRate : 1;
  }

  getVideoUrl() {
    return window.location.href;
  }

  getVideoTitle() {
    return document.title;
  }

  // Is this an ad playing?
  isAdPlaying() {
    return false; // Override in platform adapters
  }

  // Event system
  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, []);
    }
    this._listeners.get(event).push(callback);
  }

  _emit(event, data) {
    const callbacks = this._listeners.get(event) || [];
    callbacks.forEach(cb => cb(data));
  }

  _setupListeners() {
    if (!this.videoElement) return;

    const events = ['play', 'pause', 'seeked', 'ratechange', 'ended'];
    events.forEach(event => {
      const handler = (e) => {
        if (!this._destroyed) {
          this._emit(event, {
            currentTime: this.videoElement.currentTime,
            isPlaying: this.isPlaying(),
            playbackRate: this.videoElement.playbackRate,
            duration: this.videoElement.duration
          });
        }
      };
      this.videoElement.addEventListener(event, handler);
      // Store for cleanup
      this._listeners.set('_native_' + event, [handler]);
    });
  }

  // Cleanup
  destroy() {
    this._destroyed = true;
    if (this.videoElement) {
      const events = ['play', 'pause', 'seeked', 'ratechange', 'ended'];
      events.forEach(event => {
        const handlers = this._listeners.get('_native_' + event) || [];
        handlers.forEach(h => this.videoElement.removeEventListener(event, h));
      });
    }
    this._listeners.clear();
    this.videoElement = null;
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.VideoAdapterBase = VideoAdapterBase;
}
