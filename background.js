// background.js - Ensures greetingsData is initialized in chrome.storage.local on install/update

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['customGreetingsData'], (result) => {
    if (!result.customGreetingsData || Object.keys(result.customGreetingsData).length === 0) {
      // Inject data.js to get window.greetingsData
      fetch(chrome.runtime.getURL('data.js'))
        .then(resp => resp.text())
        .then(code => {
          // Evaluate data.js in a sandboxed context
          const sandbox = {};
          (new Function('window', code))(sandbox);
          if (sandbox.greetingsData) {
            chrome.storage.local.set({ customGreetingsData: sandbox.greetingsData });
          }
        });
    }
  });
});
