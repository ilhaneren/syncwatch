// StreamHandler - Manages adding/removing video/audio elements for remote streams

class StreamHandler {
  constructor(gridElement) {
    this.grid = gridElement;
    this.streams = new Map(); // userId -> { container, video }
  }

  addLocal(stream, label = 'You') {
    return this._addStream('local', stream, label, true);
  }

  addRemote(userId, stream, label = 'User') {
    return this._addStream(userId, stream, label, false);
  }

  remove(userId) {
    const entry = this.streams.get(userId);
    if (entry) {
      entry.container.remove();
      this.streams.delete(userId);
    }

    // Show placeholder if empty
    if (this.streams.size === 0) {
      this._showPlaceholder();
    }
  }

  removeAll() {
    for (const [id] of this.streams) {
      this.remove(id);
    }
  }

  _addStream(id, stream, label, muted) {
    // Remove placeholder
    const placeholder = this.grid.querySelector('.call-placeholder');
    if (placeholder) placeholder.remove();

    // Remove existing
    this.remove(id);

    const container = document.createElement('div');
    container.className = 'video-container';
    container.id = `stream-${id}`;

    const video = document.createElement('video');
    video.srcObject = stream;
    video.autoplay = true;
    video.playsInline = true;
    if (muted) video.muted = true;

    const labelEl = document.createElement('div');
    labelEl.className = 'video-label';
    labelEl.textContent = label;

    container.appendChild(video);
    container.appendChild(labelEl);
    this.grid.appendChild(container);

    this.streams.set(id, { container, video });
    return video;
  }

  _showPlaceholder() {
    if (this.grid.querySelector('.call-placeholder')) return;
    const div = document.createElement('div');
    div.className = 'call-placeholder';
    div.innerHTML = `
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.3">
        <path d="M15.05 5A5 5 0 0119 8.95M15.05 1A9 9 0 0123 8.94"/>
        <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
      </svg>
      <p>Click Mic or Cam to start a call</p>
    `;
    this.grid.appendChild(div);
  }
}
