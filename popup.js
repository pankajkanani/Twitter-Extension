document.getElementById('startBot').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    chrome.tabs.sendMessage(tabs[0].id, {action: "START_BOT"});
  });
  document.getElementById('status').textContent = "Bot started!";
};

document.getElementById('stopBot').onclick = () => {
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    chrome.tabs.sendMessage(tabs[0].id, {action: "STOP_BOT"});
  });
  document.getElementById('status').textContent = "Bot stopped!";
};

document.getElementById('openSettings').onclick = () => {
  if (chrome.runtime.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open(chrome.runtime.getURL('settings.html'));
  }
};

