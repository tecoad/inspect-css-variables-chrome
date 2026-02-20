const activeTabs = new Set();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'toggle') {
    const tabId = message.tabId;

    if (activeTabs.has(tabId)) {
      // Deactivate
      chrome.scripting.executeScript({
        target: { tabId },
        func: () => window.__cssVarInspectorDeactivate?.()
      });
      activeTabs.delete(tabId);
      sendResponse({ active: false });
    } else {
      // Activate: inject CSS then content script
      chrome.scripting.insertCSS({
        target: { tabId },
        files: ['content.css']
      });
      chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js']
      });
      activeTabs.add(tabId);
      sendResponse({ active: true });
    }
  }

  if (message.action === 'getState') {
    sendResponse({ active: activeTabs.has(message.tabId) });
  }

  return true;
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  activeTabs.delete(tabId);
});
