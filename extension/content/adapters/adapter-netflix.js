// Netflix Video Adapter
class NetflixAdapter extends VideoAdapterBase {
  constructor() {
    super();
    this._observer = null;
    this._urlWatcher = null;
    this._lastUrl = '';
  }

  detectVideo() {
    return document.querySelector('.watch-video video') ||
           document.querySelector('video');
  }

  isAdPlaying() {
    return false; // Netflix doesn't have ads (for now)
  }

  getVideoUrl() {
    // Extract Netflix watch URL
    const match = window.location.href.match(/netflix\.com\/watch\/(\d+)/);
    if (match) {
      return `https://www.netflix.com/watch/${match[1]}`;
    }
    return window.location.href;
  }

  getVideoTitle() {
    const titleEl = document.querySelector('.video-title h4') ||
                    document.querySelector('[data-uia="video-title"]') ||
                    document.querySelector('.ellipsize-text');
    return titleEl?.textContent?.trim() || document.title.replace(' | Netflix', '');
  }

  // Netflix is an SPA - watch URL changes
  watchForVideo(callback) {
    this._lastUrl = window.location.href;

    // Poll for URL changes (Netflix doesn't fire standard navigation events)
    this._urlWatcher = setInterval(() => {
      if (window.location.href !== this._lastUrl) {
        this._lastUrl = window.location.href;
        if (window.location.href.includes('/watch/')) {
          setTimeout(() => {
            const video = this.detectVideo();
            if (video && video !== this.videoElement) {
              callback(video);
            }
          }, 2000); // Netflix takes time to load the player
        }
      }
    }, 1000);

    // MutationObserver for initial load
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

    // Check immediately
    const video = this.detectVideo();
    if (video) callback(video);
  }

  destroy() {
    if (this._urlWatcher) {
      clearInterval(this._urlWatcher);
      this._urlWatcher = null;
    }
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    super.destroy();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.NetflixAdapter = NetflixAdapter;
}
