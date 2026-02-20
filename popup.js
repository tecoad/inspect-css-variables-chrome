const btn = document.getElementById('toggle-btn');
const status = document.getElementById('status');

function updateUI(isActive) {
  btn.textContent = isActive ? 'Deactivate' : 'Activate';
  btn.classList.toggle('active', isActive);
  status.textContent = isActive
    ? 'Click any element to inspect'
    : 'Click to start inspecting';
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  chrome.runtime.sendMessage({ action: 'getState', tabId: tab.id }, (response) => {
    if (response) updateUI(response.active);
  });

  btn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'toggle', tabId: tab.id }, (response) => {
      if (response) updateUI(response.active);
    });
  });
});
