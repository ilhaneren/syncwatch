// YouTube Video Adapter
class YouTubeAdapter extends VideoAdapterBase {
  constructor() {
    super();
    this._observer = null;
    this._navigationHandler = null;
  }

  detectVideo() {
    // YouTube's main video player
    return document.querySelector('video.html5-main-video') ||
           document.querySelector('#movie_player video') ||
           document.querySelector('video');
  }

  isAdPlaying() {
    // YouTube adds these classes during ads
    const player = document.querySelector('#movie_player');
    if (!player) return false;
    return player.classList.contains('ad-showing') ||
           player.classList.contains('ad-interrupting') ||
           !!document.querySelector('.ytp-ad-player-overlay');
  }

  getVideoUrl() {
    // Extract clean video URL
    const url = new URL(window.location.href);
    const videoId = url.searchParams.get('v');
    if (videoId) {
      return `https://www.youtube.com/watch?v=${videoId}`;
    }
    return window.location.href;
  }

  getVideoTitle() {
    const titleEl = document.querySelector('h1.ytd-video-primary-info-renderer') ||
                    document.querySelector('#info h1') ||
                    document.querySelector('h1.style-scope.ytd-watch-metadata');
    return titleEl?.textContent?.trim() || document.title.replace(' - YouTube', '');
  }

  // YouTube is an SPA - watch for navigation
  watchForVideo(callback) {
    // Listen for YouTube's SPA navigation
    this._navigationHandler = () => {
      setTimeout(() => {
        const video = this.detectVideo();
        if (video && video !== this.videoElement) {
          callback(video);
        }
      }, 1000); // Wait for player to initialize
    };

    document.addEventListener('yt-navigate-finish', this._navigationHandler);

    // Also use MutationObserver as fallback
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
    if (this._navigationHandler) {
      document.removeEventListener('yt-navigate-finish', this._navigationHandler);
    }
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    super.destroy();
  }
}

if (typeof globalThis !== 'undefined') {
  globalThis.YouTubeAdapter = YouTubeAdapter;
}
