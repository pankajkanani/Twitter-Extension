// --- GREETINGS DATA LOADING LOGIC ---
let greetingsData = null;

function loadGreetingsDataContent(callback) {
  chrome.storage.local.get(['customGreetingsData'], (result) => {
    if (result.customGreetingsData && Object.keys(result.customGreetingsData).length > 0) {
      greetingsData = result.customGreetingsData;
      callback();
    } else {
      // Fallback: use window.greetingsData and save to storage
      if (window.greetingsData) {
        chrome.storage.local.set({ customGreetingsData: window.greetingsData }, () => {
          greetingsData = window.greetingsData;
          callback();
        });
      } else {
        // If window.greetingsData is not available, fallback to empty
        greetingsData = {};
        callback();
      }
    }
  });
}

// Listen for storage changes to greetings data and update UI live
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.customGreetingsData) {
      greetingsData = changes.customGreetingsData.newValue;
      // Remove all old icons and re-scan tweets to show new/updated categories, icons, etc.
      removeAllReplyIcons();
      scanTweets();
    }
  });
}

// Wait for greetingsData before running main logic
loadGreetingsDataContent(() => {
  // Function to add a reply icon to a tweet if it doesn't already have one
  function addReplyIcon(tweet, key) {
    const data = greetingsData[key];
    if (!data || tweet.querySelector(`.quick-reply-btn[data-key="${key}"]`)) {
      return; // Don't add if data is missing or button already exists
    }

    // Find the action bar (where like, retweet buttons are)
    const actionBar = tweet.querySelector('div[role="group"]');
    if (!actionBar) return;

    const button = document.createElement('button');
    button.innerHTML = data.icon;
    button.className = 'quick-reply-btn';
    button.dataset.key = key;
    button.title = `Quick Reply: ${key.replace(/([A-Z])/g, ' $1').trim()}`;

    // Attach the click event to handle the reply
    button.onclick = (e) => {
      e.stopPropagation();
      handleAutoReply(tweet, key);
    };

    actionBar.append(button);
  }

  // Function to handle the entire auto-reply process
  async function handleAutoReply(tweet, key) {
    try {
      const data = greetingsData[key];
      let message = '';
      let randomLines = [];
      await new Promise(resolve => {
        const prefix = data.prefixes[Math.floor(Math.random() * data.prefixes.length)];
        const emoji = data.emojis[Math.floor(Math.random() * data.emojis.length)];
        const postfix = data.postfixes[Math.floor(Math.random() * data.postfixes.length)];
        chrome.storage && chrome.storage.local.get(['customMessage', 'likePost', 'randomLines'], (result) => {
          randomLines = result.randomLines || [];
          let randomLine = '';
          if (randomLines.length > 0) {
            randomLine = randomLines[Math.floor(Math.random() * randomLines.length)];
          }
          if (result.customMessage && result.customMessage.trim()) {
            // Replace placeholders with dynamic values, including ${random}
            message = result.customMessage
              .replace(/\$\{prefix\}/g, prefix)
              .replace(/\$\{emoji\}/g, emoji)
              .replace(/\$\{postfix\}/g, postfix)
              .replace(/\$\{random\}/g, randomLine)
              .replace(/\\n/g, '\n');
          } else {
            message = `${prefix} ${emoji}\n${postfix}`;
          }
          // 2. Like the tweet (if enabled)
          if (result.likePost !== false) {
            const likeButton = tweet.querySelector('[data-testid="like"]');
            if (likeButton) likeButton.click();
          }
          resolve();
        });
      });
      // 3. Click the reply button
      const replyButton = tweet.querySelector('[data-testid="reply"]');
      if (!replyButton) return;
      replyButton.click();
      // 4. Wait for the reply text box to appear and paste the message
      const replyEditor = await waitForElement('div[data-testid="tweetTextarea_0"]');
      const replyBox = document.querySelector('div.public-DraftStyleDefault-block');
      if (!replyBox) return;
      replyBox.focus();
      simulateDraftInput(replyBox, message);
      // 5. Click the final "Reply" button to post
      const postButton = document.querySelector('button[data-testid="tweetButton"]');
      setTimeout(() => postButton?.click(), 500);
    } catch (error) {
      console.error("Quick Reply Error:", error);
    }
  }

  function simulateDraftInput(element, text) {
          const inputEvent = new Event('input', { bubbles: true });
          element.textContent = text; // Set the text content
          element.dispatchEvent(inputEvent); // Trigger input event
      }

  // Helper function to wait for a DOM element to appear
  function waitForElement(selector, timeout = 5000) {
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        const element = document.querySelector(selector);
        if (element) {
          clearInterval(interval);
          resolve(element);
        }
      }, 100);
      setTimeout(() => {
        clearInterval(interval);
        resolve(null);
      }, timeout);
    });
  }

  let botEnabled = true; // Default: enabled

  // Listen for messages from popup
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.action === "START_BOT") {
        botEnabled = true;
        scanTweets();
      }
      if (msg.action === "STOP_BOT") {
        botEnabled = false;
        removeAllReplyIcons();
      }
      // Listen for update buttons message from popup
      if (msg.action === "UPDATE_BUTTONS") {
        removeAllReplyIcons();
        scanTweets();
      }
    });
  }

  // Remove all reply icons from tweets
  function removeAllReplyIcons() {
    document.querySelectorAll('.quick-reply-btn').forEach(btn => btn.remove());
  }

  // Main function to scan all tweets on the page
  function scanTweets() {
    if (!botEnabled) return;
    chrome.storage && chrome.storage.local.get(['enabledButtons', 'showAllButtons', 'onlyVerified', 'unverifiedOpacity'], (result) => {
      const enabled = result.enabledButtons || Object.keys(greetingsData);
      const showAll = result.showAllButtons || [];
      const onlyVerified = result.onlyVerified || false;
      const unverifiedOpacity = typeof result.unverifiedOpacity === "number" ? result.unverifiedOpacity : 0.2;
      const tweets = document.querySelectorAll('article[data-testid="tweet"]');
      tweets.forEach(tweet => {
        const isVerified = tweet.querySelector('[aria-label="Verified account"]');
        if (onlyVerified) {
          if (!isVerified) {
            tweet.style.display = 'none';
            return;
          } else {
            tweet.style.display = '';
            tweet.style.opacity = '1';
          }
        } else {
          if (!isVerified) {
            tweet.style.display = '';
            tweet.style.opacity = unverifiedOpacity.toString();
          } else {
            tweet.style.display = '';
            tweet.style.opacity = '1';
          }
        }
        const tweetText = tweet.querySelector('div[data-testid="tweetText"]')?.innerText || '';
        if (!tweetText) return;
        enabled.forEach(key => {
          const data = greetingsData[key];
          if (!data) return;
          let show = false;
          if (showAll.includes(key)) {
            show = true; // Show for all posts if set
          } else if (Array.isArray(data.searchText) && data.searchText.length > 0) {
            show = data.searchText.some(pattern => {
              try {
                // If pattern is /.../i or /.../g etc, treat as regex
                const match = pattern.match(/^\/(.*)\/(\w*)$/);
                if (match) {
                  const regex = new RegExp(match[1], match[2]);
                  return regex.test(tweetText);
                } else {
                  // Otherwise, do a case-insensitive substring match
                  return tweetText.toLowerCase().includes(pattern.toLowerCase());
                }
              } catch (e) { return false; }
            });
          } else {
            show = true;
          }
          if (show) addReplyIcon(tweet, key);
        });
      });
    });
  }

  // Use a MutationObserver to efficiently detect when new tweets are loaded
  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.addedNodes.length) {
        scanTweets();
        break;
      }
    }
  });

  // Start observing the timeline for changes
  observer.observe(document.body, { childList: true, subtree: true });

  // Initial scan when the page loads
  scanTweets();

  // Add floating Start button to Twitter UI
  function injectAutoReplyButton() {
    if (document.getElementById('autoReplyStartBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'autoReplyStartBtn';
    btn.textContent = 'Start Auto Reply';
    btn.style.position = 'fixed';
    btn.style.bottom = '32px';
    btn.style.right = '32px';
    btn.style.zIndex = '9999';
    btn.style.background = '#1da1f2';
    btn.style.color = '#fff';
    btn.style.border = 'none';
    btn.style.borderRadius = '24px';
    btn.style.padding = '12px 28px';
    btn.style.fontSize = '1.1em';
    btn.style.fontWeight = '600';
    btn.style.boxShadow = '0 2px 8px rgba(29,161,242,0.15)';
    btn.style.cursor = 'pointer';
    btn.onclick = startAutoReplySession;
    document.body.appendChild(btn);
  }

  // Auto reply logic
  let autoReplyActive = false;
  let autoReplyLimit = 10; // Default limit
  function startAutoReplySession() {
    if (autoReplyActive) return;
    autoReplyActive = true;
    document.getElementById('autoReplyStartBtn').textContent = 'Running...';
    let processed = 0;
    const minDelay = 15000; // 15 seconds
    const maxDelay = 45000; // 45 seconds
    function getRandomDelay() {
      return Math.floor(Math.random() * (maxDelay - minDelay + 1)) + minDelay;
    }
    function processTweets() {
      const tweets = document.querySelectorAll('article[data-testid="tweet"]');
      let found = false;
      let unprocessedCount = 0;
      for (let tweet of tweets) {
        if (processed >= autoReplyLimit) break;
        const btn = tweet.querySelector('.quick-reply-btn');
        if (btn && !btn.classList.contains('auto-replied')) {
          unprocessedCount++;
          if (!found) {
            btn.classList.add('auto-replied');
            btn.click();
            processed++;
            found = true;
            // Only process one tweet per interval
          }
        }
      }
      if (processed < autoReplyLimit) {
        // Only scroll if two or fewer unprocessed posts remain
        if (unprocessedCount <= 2) {
          window.scrollBy(0, 600);
        }
        // Wait random time before next reply
        setTimeout(processTweets, getRandomDelay());
      } else {
        // Session done, refresh page
        setTimeout(() => {
          autoReplyActive = false;
          document.getElementById('autoReplyStartBtn').textContent = 'Start Auto Reply';
          //location.reload();
        }, 2000);
      }
    }
    processTweets();
  }

  // Inject button on page load
  setTimeout(injectAutoReplyButton, 1200);
});
