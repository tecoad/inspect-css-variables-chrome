const activeTabs = new Set();
const injectedTabs = new Set();

async function ensureInjected(tabId) {
  if (injectedTabs.has(tabId)) return;

  await chrome.scripting.insertCSS({
    target: { tabId },
    files: ['content.css']
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['content.js']
  });
  injectedTabs.add(tabId);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'toggle') {
    const tabId = message.tabId;

    if (activeTabs.has(tabId)) {
      // Deactivate
      chrome.tabs.sendMessage(tabId, { action: 'deactivate' });
      activeTabs.delete(tabId);
      sendResponse({ active: false });
    } else {
      // Activate
      if (injectedTabs.has(tabId)) {
        // Already injected, just reactivate via message
        chrome.tabs.sendMessage(tabId, { action: 'activate' });
        activeTabs.add(tabId);
        sendResponse({ active: true });
      } else {
        // First time: inject (auto-activates on load)
        ensureInjected(tabId).then(() => {
          activeTabs.add(tabId);
          sendResponse({ active: true });
        });
        return true; // async sendResponse
      }
    }
  }

  if (message.action === 'getState') {
    sendResponse({ active: activeTabs.has(message.tabId) });
  }

  // Content script notifies it was deactivated (e.g. via Esc)
  if (message.action === 'deactivated' && sender.tab) {
    activeTabs.delete(sender.tab.id);
  }

  return true;
});

// Clean up when tab is closed or navigated
chrome.tabs.onRemoved.addListener((tabId) => {
  activeTabs.delete(tabId);
  injectedTabs.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    activeTabs.delete(tabId);
    injectedTabs.delete(tabId);
  }
});
