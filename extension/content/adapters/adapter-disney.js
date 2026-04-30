// Disney+ Video Adapter
class DisneyAdapter extends VideoAdapterBase {
  constructor() {
    super();
    this._observer = null;
    this._urlWatcher = null;
    this._lastUrl = '';
  }

  detectVideo() {
    return document.querySelector('video');
  }

  isAdPlaying() {
    return false; // Disney+ generally ad-free (premium tier)
  }

  getVideoUrl() {
    return window.location.href;
  }

  getVideoTitle() {
    return document.title.replace(' | Disney+', '');
  }

  watchForVideo(callback) {
    this._lastUrl = window.location.href;

    this._urlWatcher = setInterval(() => {
      if (window.location.href !== this._lastUrl) {
        this._lastUrl = window.location.href;
        setTimeout(() => {
          const video = this.detectVideo();
          if (video && video !== this.videoElement) {
            callback(video);
          }
        }, 2000);
      }
    }, 1000);

    if (this._observer) this._observer.disconnect();
    this._observer = new MutationObserver(() => {
      const video = this.detectVideo();
      if (video && video !== this.videoElement) {
        callback(video);
      }
    });

    this._observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true
    });

    const video = this.detectVideo();
    if (video) callback(video);
  }

  destroy() {
    if (this._urlWatcher) clearInterval(this._urlWatcher);
    if (this._observer) this._observer.disconnect();
    super.destroy();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.DisneyAdapter = DisneyAdapter;
}
