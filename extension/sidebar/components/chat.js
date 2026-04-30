// Chat component - exported for use by sidebar.js
// Main chat logic is in sidebar.js; this provides emoji support

const EmojiPicker = {
  commonEmojis: [
    '😀', '😂', '🤣', '😍', '🥰', '😎', '🤔', '😱',
    '👍', '👎', '❤️', '🔥', '🎉', '👀', '💯', '😭',
    '🤯', '😴', '🤮', '🥳', '👏', '🙌', '💀', '🤡'
  ],

  createPicker(onSelect) {
    const container = document.createElement('div');
    container.className = 'emoji-picker';
    container.style.cssText = `
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 2px;
      padding: 8px;
      background: #1a1a3e;
      border: 1px solid #2a2a4a;
      border-radius: 8px;
      position: absolute;
      bottom: 100%;
      left: 0;
      right: 0;
      margin-bottom: 4px;
    `;

    this.commonEmojis.forEach(emoji => {
      const btn = document.createElement('button');
      btn.textContent = emoji;
      btn.style.cssText = `
        background: none;
        border: none;
        font-size: 18px;
        cursor: pointer;
        padding: 4px;
        border-radius: 4px;
        transition: background 0.1s;
      `;
      btn.addEventListener('mouseenter', () => { btn.style.background = '#252550'; });
      btn.addEventListener('mouseleave', () => { btn.style.background = 'none'; });
      btn.addEventListener('click', () => onSelect(emoji));
      container.appendChild(btn);
    });

    return container;
  }
};
