// User list component - renders room participants
// Main logic is in sidebar.js
const UserListUI = {
  render(users, container) {
    container.innerHTML = '';
    if (!users) return;

    users.forEach(user => {
      const div = document.createElement('div');
      div.className = 'user-item';

      const colors = ['#7c6aff', '#4ade80', '#f472b6', '#fbbf24', '#60a5fa', '#c084fc'];
      const colorIndex = user.displayName.charCodeAt(0) % colors.length;

      div.innerHTML = `
        <div class="user-avatar" style="background:${colors[colorIndex]}">${user.displayName.charAt(0).toUpperCase()}</div>
        <div class="user-name">${escapeHtml(user.displayName)}</div>
        ${user.isHost ? '<span class="host-badge">Host</span>' : ''}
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
