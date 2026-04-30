// Adapter Registry - Selects the right adapter based on URL
const AdapterRegistry = {
  _adapters: [
    { pattern: 'youtube.com', AdapterClass: YouTubeAdapter },
    { pattern: 'youtu.be', AdapterClass: YouTubeAdapter },
    { pattern: 'netflix.com', AdapterClass: NetflixAdapter },
    { pattern: 'amazon.com/gp/video', AdapterClass: PrimeAdapter },
    { pattern: 'amazon.com/dp', AdapterClass: PrimeAdapter },
    { pattern: 'primevideo.com', AdapterClass: PrimeAdapter },
    { pattern: 'disneyplus.com', AdapterClass: DisneyAdapter },
  ],

  getAdapter(url) {
    url = url || window.location.href;
    for (const { pattern, AdapterClass } of this._adapters) {
      if (url.includes(pattern)) {
        return new AdapterClass();
      }
    }
    return new HTML5Adapter(); // Fallback
  },

  getPlatformName(url) {
    url = url || window.location.href;
    if (url.includes('youtube.com') || url.includes('youtu.be')) return 'youtube';
    if (url.includes('netflix.com')) return 'netflix';
    if (url.includes('amazon.com') || url.includes('primevideo.com')) return 'prime';
    if (url.includes('disneyplus.com')) return 'disney';
    return 'other';
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.AdapterRegistry = AdapterRegistry;
}
