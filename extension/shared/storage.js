// Chrome storage wrapper
const SW_Storage = {
  async get(keys) {
    return chrome.storage.local.get(keys);
  },

  async set(data) {
    return chrome.storage.local.set(data);
  },

  async remove(keys) {
    return chrome.storage.local.remove(keys);
  },

  async getUserName() {
    const { userName } = await this.get('userName');
    return userName || 'User_' + Math.random().toString(36).substring(2, 6);
  },

  async setUserName(name) {
    return this.set({ userName: name });
  },

  async getUserId() {
    let { userId } = await this.get('userId');
    if (!userId) {
      userId = crypto.randomUUID();
      await this.set({ userId });
    }
    return userId;
  },

  async getRoomState() {
    const { currentRoom } = await this.get('currentRoom');
    return currentRoom || null;
  },

  async setRoomState(room) {
    return this.set({ currentRoom: room });
  },

  async clearRoomState() {
    return this.remove('currentRoom');
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.SW_Storage = SW_Storage;
}
