// Message helpers for extension internal communication
const SW_Messages = {
  send(type, data = {}) {
    return chrome.runtime.sendMessage({ type, ...data });
  },

  sendToTab(tabId, type, data = {}) {
    return chrome.tabs.sendMessage(tabId, { type, ...data });
  },

  onMessage(handler) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const result = handler(message, sender);
      if (result instanceof Promise) {
        result.then(sendResponse).catch(err => sendResponse({ error: err.message }));
        return true; // Keep message channel open for async response
      }
      if (result !== undefined) {
        sendResponse(result);
      }
    });
  }
};

if (typeof globalThis !== 'undefined') {
  globalThis.SW_Messages = SW_Messages;
}
