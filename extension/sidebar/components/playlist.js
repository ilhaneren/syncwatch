// Playlist component
const PlaylistUI = {
  render(playlist, currentIndex, isHost, container) {
    container.innerHTML = '';

    if (!playlist || playlist.length === 0) {
      container.innerHTML = '<div class="call-placeholder"><p>Playlist is empty. Add videos to get started.</p></div>';
      return;
    }

    playlist.forEach((item, index) => {
      const div = document.createElement('div');
      div.className = 'user-item' + (index === currentIndex ? ' playing' : '');
      div.style.cursor = isHost ? 'pointer' : 'default';
      if (index === currentIndex) {
        div.style.borderLeft = '3px solid #7c6aff';
      }

      const platformIcons = {
        youtube: '▶',
        netflix: 'N',
        prime: 'P',
        disney: 'D',
        other: '🎬'
      };

      div.innerHTML = `
        <div class="user-avatar" style="font-size:16px">${platformIcons[item.platform] || '🎬'}</div>
        <div class="user-name" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(item.title)}</div>
        ${index === currentIndex ? '<span class="host-badge" style="background:#4ade80;color:#0f0f23">Playing</span>' : ''}
      `;

      container.appendChild(div);
    });
  }
};

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
