// Generic HTML5 Video Adapter
// Works on any site with standard <video> elements
class HTML5Adapter extends VideoAdapterBase {
  constructor() {
    super();
    this._observer = null;
  }

  detectVideo() {
    const videos = document.querySelectorAll('video');
    if (videos.length === 0) return null;

    if (videos.length === 1) return videos[0];

    // Multiple videos: pick the largest visible one
    let best = null;
    let bestArea = 0;

    videos.forEach(v => {
      const rect = v.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > bestArea && rect.width > 100 && rect.height > 60) {
        best = v;
        bestArea = area;
      }
    });

    return best || videos[0];
  }

  // Watch for dynamically added video elements
  watchForVideo(callback) {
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

    // Also check immediately
    const video = this.detectVideo();
    if (video) callback(video);
  }

  destroy() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    super.destroy();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.HTML5Adapter = HTML5Adapter;
}
