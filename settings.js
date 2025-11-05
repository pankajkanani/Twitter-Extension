console.log('settings.js loaded');

// Loads greetingsData from the content script context
// and allows user to enable/disable which reply buttons show

// Helper to get all keys from greetingsData by loading data.js as a script
function getGreetingKeys(callback) {
  console.log('Loading greetingsData...', greetingsData);
  if (greetingsData) {
    callback(Object.keys(greetingsData));
  } else {
    callback([]);
  }
}

// Save settings to storage for 7 days
function saveSettings(enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines) {
  const expiry = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days from now
  chrome.storage.local.set({
    enabledButtons,
    enabledButtonsExpiry: expiry,
    likePost,
    customMessage,
    onlyVerified,
    unverifiedOpacity,
    randomLines
  }, () => {
    document.getElementById('status').textContent = 'Settings saved!';
    setTimeout(() => document.getElementById('status').textContent = '', 1200);
  });
}

// Load settings from storage, clear if expired
function loadSettings(callback) {
  chrome.storage.local.get([
    'enabledButtons',
    'enabledButtonsExpiry',
    'likePost',
    'customMessage',
    'onlyVerified',
    'unverifiedOpacity',
    'randomLines'
  ], (result) => {
    let likePost = result.likePost !== undefined ? result.likePost : true;
    let customMessage = result.customMessage || '';
    let onlyVerified = result.onlyVerified !== undefined ? result.onlyVerified : false;
    let unverifiedOpacity = result.unverifiedOpacity !== undefined ? result.unverifiedOpacity : 0.5;
    let randomLines = result.randomLines || [];
    if (result.enabledButtons && result.enabledButtonsExpiry && Date.now() < result.enabledButtonsExpiry) {
      callback(result.enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines);
    } else {
      chrome.storage.local.remove(['enabledButtons', 'enabledButtonsExpiry', 'likePost', 'customMessage', 'onlyVerified', 'unverifiedOpacity', 'randomLines']);
      callback([], likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines);
    }
  });
}

// Render checkboxes for each button and like option, and a textarea for custom message
function renderForm(keys, enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines) {
  const form = document.getElementById('settingsForm');
  form.innerHTML = '';
  // Like post checkbox
  const likeDiv = document.createElement('div');
  likeDiv.className = 'setting-item';
  const likeCheckbox = document.createElement('input');
  likeCheckbox.type = 'checkbox';
  likeCheckbox.id = 'likePost';
  likeCheckbox.checked = likePost;
  likeDiv.appendChild(likeCheckbox);
  const likeLabel = document.createElement('label');
  likeLabel.htmlFor = 'likePost';
  likeLabel.textContent = 'Like post when replying';
  likeDiv.appendChild(likeLabel);
  form.appendChild(likeDiv);

  // Only verified users checkbox
  const verifiedDiv = document.createElement('div');
  verifiedDiv.className = 'setting-item';
  const verifiedCheckbox = document.createElement('input');
  verifiedCheckbox.type = 'checkbox';
  verifiedCheckbox.id = 'onlyVerified';
  verifiedCheckbox.checked = onlyVerified;
  verifiedDiv.appendChild(verifiedCheckbox);
  const verifiedLabel = document.createElement('label');
  verifiedLabel.htmlFor = 'onlyVerified';
  verifiedLabel.textContent = 'Show only verified users';
  verifiedDiv.appendChild(verifiedLabel);
  form.appendChild(verifiedDiv);

  // Unverified user opacity textbox
  const opacityDiv = document.createElement('div');
  opacityDiv.className = 'setting-item';
  const opacityLabel = document.createElement('label');
  opacityLabel.htmlFor = 'unverifiedOpacity';
  opacityLabel.textContent = 'Opacity for unverified users';
  opacityLabel.style.marginRight = '10px';
  opacityDiv.appendChild(opacityLabel);
  const opacityInput = document.createElement('input');
  opacityInput.type = 'number';
  opacityInput.id = 'unverifiedOpacity';
  opacityInput.min = '0';
  opacityInput.max = '1';
  opacityInput.step = '0.05';
  opacityInput.value = unverifiedOpacity !== undefined ? unverifiedOpacity : 0.5;
  opacityInput.style.width = '60px';
  opacityDiv.appendChild(opacityInput);
  form.appendChild(opacityDiv);

  // Custom message textarea
  const msgDiv = document.createElement('div');
  msgDiv.className = 'setting-item';
  const msgLabel = document.createElement('label');
  msgLabel.htmlFor = 'customMessage';
  msgLabel.textContent = 'Custom Reply Message';
  msgLabel.style.width = '100%';
  msgLabel.style.marginTop = '10px';
  msgLabel.style.fontWeight = '500';
  msgLabel.style.color = '#1da1f2';
  msgDiv.appendChild(msgLabel);
  const msgArea = document.createElement('textarea');
  msgArea.id = 'customMessage';
  msgArea.name = 'customMessage';
  msgArea.rows = 4;
  msgArea.className = 'responsive-textarea';
  msgArea.placeholder = 'Type your custom reply...';
  msgArea.value = customMessage || '';
  msgDiv.appendChild(msgArea);
  // Add hint/description below textarea
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.innerHTML = 'You can use <b>${prefix}</b>, <b>${emoji}</b>, <b>${postfix}</b>, <b>${random}</b> in your message.<br>Line breaks will be preserved.';
  msgDiv.appendChild(hint);
  form.appendChild(msgDiv);
  // New random lines textarea
  const randomDiv = document.createElement('div');
  randomDiv.className = 'setting-item';
  const randomLabel = document.createElement('label');
  randomLabel.htmlFor = 'randomLines';
  randomLabel.textContent = 'Random Lines (one per line)';
  randomLabel.style.width = '100%';
  randomLabel.style.marginTop = '10px';
  randomLabel.style.fontWeight = '500';
  randomLabel.style.color = '#1da1f2';
  randomDiv.appendChild(randomLabel);
  const randomArea = document.createElement('textarea');
  randomArea.id = 'randomLines';
  randomArea.name = 'randomLines';
  randomArea.rows = 4;
  randomArea.className = 'responsive-textarea';
  randomArea.placeholder = 'Enter multiple lines, one per line...';
  randomArea.value = (randomLines || []).join('\n');
  randomDiv.appendChild(randomArea);
  // Add hint below
  const randomHint = document.createElement('div');
  randomHint.className = 'hint';
  randomHint.innerHTML = 'Use <b>${random}</b> in your custom message to insert a random line from this list.';
  randomDiv.appendChild(randomHint);
  form.appendChild(randomDiv);
  // Reply buttons (show in tab order)
  let orderedKeys = keys;
  if (window.greetingsData) {
    const baseOrder = Object.keys(window.greetingsData);
    // Add all base keys in order
    orderedKeys = baseOrder.filter(k => keys.includes(k));
    // Add any new keys (not in data.js) at the end
    orderedKeys = orderedKeys.concat(keys.filter(k => !baseOrder.includes(k)));
  }
  orderedKeys.forEach(key => {
    const div = document.createElement('div');
    div.className = 'setting-item';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'cb_' + key;
    checkbox.value = key;
    checkbox.checked = enabledButtons.includes(key);
    div.appendChild(checkbox);
    const label = document.createElement('label');
    label.htmlFor = 'cb_' + key;
    label.innerHTML  = key; // This shows the main array key as the label
    div.appendChild(label);
    form.appendChild(div);
  });
}

// Utility: Deep clone
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Load greetingsData (custom or default)
function loadGreetingsData(callback) {
  chrome.storage.local.get(['customGreetingsData'], (result) => {
    if (result.customGreetingsData) {
      callback(deepClone(result.customGreetingsData));
    } else {
      callback(deepClone(window.greetingsData));
    }
  });
}

// Save greetingsData to chrome.storage
function saveCustomGreetingsData(greetingsData, cb) {
  chrome.storage.local.set({ customGreetingsData: greetingsData }, () => {
    document.getElementById('status').textContent = 'Greetings data saved!';
    setTimeout(() => document.getElementById('status').textContent = '', 1200);
    if (cb) cb();
  });
}

// Load settings from storage, clear if expired
function loadSettings(callback) {
  chrome.storage.local.get([
    'enabledButtons',
    'enabledButtonsExpiry',
    'likePost',
    'customMessage',
    'onlyVerified',
    'unverifiedOpacity',
    'randomLines'
  ], (result) => {
    let likePost = result.likePost !== undefined ? result.likePost : true;
    let customMessage = result.customMessage || '';
    let onlyVerified = result.onlyVerified !== undefined ? result.onlyVerified : false;
    let unverifiedOpacity = result.unverifiedOpacity !== undefined ? result.unverifiedOpacity : 0.5;
    let randomLines = result.randomLines || [];
    if (result.enabledButtons && result.enabledButtonsExpiry && Date.now() < result.enabledButtonsExpiry) {
      callback(result.enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines);
    } else {
      chrome.storage.local.remove(['enabledButtons', 'enabledButtonsExpiry', 'likePost', 'customMessage', 'onlyVerified', 'unverifiedOpacity', 'randomLines']);
      callback([], likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines);
    }
  });
}

// Save settings to storage for 7 days
function saveSettings(enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines) {
  const expiry = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days from now
  chrome.storage.local.set({
    enabledButtons,
    enabledButtonsExpiry: expiry,
    likePost,
    customMessage,
    onlyVerified,
    unverifiedOpacity,
    randomLines
  }, () => {
    document.getElementById('status').textContent = 'Settings saved!';
    setTimeout(() => document.getElementById('status').textContent = '', 1200);
  });
}

// Render checkboxes for each button and like option, and a textarea for custom message
function renderForm(keys, enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines) {
  const form = document.getElementById('settingsForm');
  form.innerHTML = '';
  // Like post checkbox
  const likeDiv = document.createElement('div');
  likeDiv.className = 'setting-item';
  const likeCheckbox = document.createElement('input');
  likeCheckbox.type = 'checkbox';
  likeCheckbox.id = 'likePost';
  likeCheckbox.checked = likePost;
  likeDiv.appendChild(likeCheckbox);
  const likeLabel = document.createElement('label');
  likeLabel.htmlFor = 'likePost';
  likeLabel.textContent = 'Like post when replying';
  likeDiv.appendChild(likeLabel);
  form.appendChild(likeDiv);

  // Only verified users checkbox
  const verifiedDiv = document.createElement('div');
  verifiedDiv.className = 'setting-item';
  const verifiedCheckbox = document.createElement('input');
  verifiedCheckbox.type = 'checkbox';
  verifiedCheckbox.id = 'onlyVerified';
  verifiedCheckbox.checked = onlyVerified;
  verifiedDiv.appendChild(verifiedCheckbox);
  const verifiedLabel = document.createElement('label');
  verifiedLabel.htmlFor = 'onlyVerified';
  verifiedLabel.textContent = 'Show only verified users';
  verifiedDiv.appendChild(verifiedLabel);
  form.appendChild(verifiedDiv);

  // Unverified user opacity textbox
  const opacityDiv = document.createElement('div');
  opacityDiv.className = 'setting-item';
  const opacityLabel = document.createElement('label');
  opacityLabel.htmlFor = 'unverifiedOpacity';
  opacityLabel.textContent = 'Opacity for unverified users';
  opacityLabel.style.marginRight = '10px';
  opacityDiv.appendChild(opacityLabel);
  const opacityInput = document.createElement('input');
  opacityInput.type = 'number';
  opacityInput.id = 'unverifiedOpacity';
  opacityInput.min = '0';
  opacityInput.max = '1';
  opacityInput.step = '0.05';
  opacityInput.value = unverifiedOpacity !== undefined ? unverifiedOpacity : 0.5;
  opacityInput.style.width = '60px';
  opacityDiv.appendChild(opacityInput);
  form.appendChild(opacityDiv);

  // Custom message textarea
  const msgDiv = document.createElement('div');
  msgDiv.className = 'setting-item';
  const msgLabel = document.createElement('label');
  msgLabel.htmlFor = 'customMessage';
  msgLabel.textContent = 'Custom Reply Message';
  msgLabel.style.width = '100%';
  msgLabel.style.marginTop = '10px';
  msgLabel.style.fontWeight = '500';
  msgLabel.style.color = '#1da1f2';
  msgDiv.appendChild(msgLabel);
  const msgArea = document.createElement('textarea');
  msgArea.id = 'customMessage';
  msgArea.name = 'customMessage';
  msgArea.rows = 4;
  msgArea.className = 'responsive-textarea';
  msgArea.placeholder = 'Type your custom reply...';
  msgArea.value = customMessage || '';
  msgDiv.appendChild(msgArea);
  // Add hint/description below textarea
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.innerHTML = 'You can use <b>${prefix}</b>, <b>${emoji}</b>, <b>${postfix}</b>, <b>${random}</b> in your message.<br>Line breaks will be preserved.';
  msgDiv.appendChild(hint);
  form.appendChild(msgDiv);
  // New random lines textarea
  const randomDiv = document.createElement('div');
  randomDiv.className = 'setting-item';
  const randomLabel = document.createElement('label');
  randomLabel.htmlFor = 'randomLines';
  randomLabel.textContent = 'Random Lines (one per line)';
  randomLabel.style.width = '100%';
  randomLabel.style.marginTop = '10px';
  randomLabel.style.fontWeight = '500';
  randomLabel.style.color = '#1da1f2';
  randomDiv.appendChild(randomLabel);
  const randomArea = document.createElement('textarea');
  randomArea.id = 'randomLines';
  randomArea.name = 'randomLines';
  randomArea.rows = 4;
  randomArea.className = 'responsive-textarea';
  randomArea.placeholder = 'Enter multiple lines, one per line...';
  randomArea.value = (randomLines || []).join('\n');
  randomDiv.appendChild(randomArea);
  // Add hint below
  const randomHint = document.createElement('div');
  randomHint.className = 'hint';
  randomHint.innerHTML = 'Use <b>${random}</b> in your custom message to insert a random line from this list.';
  randomDiv.appendChild(randomHint);
  form.appendChild(randomDiv);
  // Reply buttons (show in tab order)
  let orderedKeys = keys;
  if (window.greetingsData) {
    const baseOrder = Object.keys(window.greetingsData);
    // Add all base keys in order
    orderedKeys = baseOrder.filter(k => keys.includes(k));
    // Add any new keys (not in data.js) at the end
    orderedKeys = orderedKeys.concat(keys.filter(k => !baseOrder.includes(k)));
  }
  orderedKeys.forEach(key => {
    const div = document.createElement('div');
    div.className = 'setting-item';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'cb_' + key;
    checkbox.value = key;
    checkbox.checked = enabledButtons.includes(key);
    div.appendChild(checkbox);
    const label = document.createElement('label');
    label.htmlFor = 'cb_' + key;
    label.innerHTML  = key; // This shows the main array key as the label
    div.appendChild(label);
    form.appendChild(div);
  });
}

// Utility: Deep clone
function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Load greetingsData (custom or default)
function loadGreetingsData(callback) {
  chrome.storage.local.get(['customGreetingsData'], (result) => {
    if (result.customGreetingsData) {
      callback(deepClone(result.customGreetingsData));
    } else {
      callback(deepClone(window.greetingsData));
    }
  });
}

// Save greetingsData to chrome.storage
function saveCustomGreetingsData(greetingsData, cb) {
  chrome.storage.local.set({ customGreetingsData: greetingsData }, () => {
    document.getElementById('status').textContent = 'Greetings data saved!';
    setTimeout(() => document.getElementById('status').textContent = '', 1200);
    if (cb) cb();
  });
}

// Render editable greetings table
function renderGreetingsEditor(greetingsData, activeTabKey) {
  const container = document.getElementById('greetingsTableContainer');
  container.innerHTML = '';

  // Get the order from data.js (window.greetingsData)
  let orderedKeys = [];
  if (window.greetingsData) {
    const baseOrder = Object.keys(window.greetingsData);
    const allKeys = Object.keys(greetingsData);
    // Add all base keys in order
    orderedKeys = baseOrder.filter(k => allKeys.includes(k));
    // Add any new keys (not in data.js) at the end
    orderedKeys = orderedKeys.concat(allKeys.filter(k => !baseOrder.includes(k)));
  } else {
    orderedKeys = Object.keys(greetingsData);
  }

  // Slider tab header
  const tabHeader = document.createElement('div');
  tabHeader.className = 'greetings-slider-tabs';
  orderedKeys.forEach((key, idx) => {
    const tabBtn = document.createElement('button');
    tabBtn.textContent = key;
    tabBtn.className = 'greetings-slider-tab' + ((activeTabKey ? key === activeTabKey : idx === 0) ? ' active' : '');
    tabBtn.dataset.tab = key;
    tabHeader.appendChild(tabBtn);
  });
  // Add new greeting type button
  const addBtn = document.createElement('button');
  addBtn.textContent = '+ Add Greeting Category';
  addBtn.id = 'addGreetingTypeBtn';
  addBtn.className = 'greetings-slider-add-btn';
  tabHeader.appendChild(addBtn);
  container.appendChild(tabHeader);

  // Card slider for the selected tab
  const cardSlider = document.createElement('div');
  cardSlider.className = 'greeting-card-slider';
  container.appendChild(cardSlider);

  function showTab(key) {
    cardSlider.innerHTML = '';
    const val = greetingsData[key];
    if (!val) return;
    const cardBody = document.createElement('div');
    cardBody.className = 'greeting-card-slider-body';
    function renderList(field, label, hint) {
      return `
        <div class="greeting-field-group">
          <label>${label} <span class="hint-icon" title="${hint}">?</span></label>
          <div class="greeting-list-group" data-key="${key}" data-field="${field}">
            ${(val[field]||[]).map((t,i)=>`
              <div class="greeting-list-item">
                <input type="text" value="${t}" data-key="${key}" data-field="${field}" data-index="${i}" class="greet-input card-input">
                <button data-key="${key}" data-field="${field}" data-index="${i}" class="delete-item-btn card-action-btn" title="Delete">🗑️</button>
              </div>
            `).join('')}
            <button data-key="${key}" data-field="${field}" class="add-item-btn card-action-btn add-item-inline add-item-text-btn" title="Add">Add</button>
          </div>
          ${field === 'searchText' ? '<div class="field-hint">Supports plain text or <b>/regex/</b> (case-insensitive).</div>' : ''}
        </div>
      `;
    }
    cardBody.innerHTML = `
      <div class="greeting-card-header">
        <span class="greeting-icon">${val.icon || '📝'}</span>
        <span class="greeting-title">${key}</span>
        <button data-key="${key}" class="delete-greeting-btn card-action-btn" title="Delete Category">✖</button>
      </div>
      <div class="greeting-fields-grid">
        <div class="greeting-field-group greeting-field-full">
          <label>Icon <span class="hint-icon" title="Emoji or text shown on button">?</span></label>
          <input type="text" value="${val.icon || ''}" data-key="${key}" data-field="icon" class="greet-input card-input card-input-lg">
        </div>
        ${renderList('searchText', 'Search Text', 'Plain text or /regex/ supported')}
        ${renderList('emojis', 'Emojis', 'Used in replies')}
        ${renderList('prefixes', 'Prefixes', 'Start of reply message')}
        ${renderList('postfixes', 'Postfixes', 'End of reply message')}
      </div>
    `;
    cardSlider.appendChild(cardBody);
  }

  // Initial tab
  const keys = Object.keys(greetingsData);
  let initialTab = activeTabKey && keys.includes(activeTabKey) ? activeTabKey : (keys[0] || null);
  if (initialTab) showTab(initialTab);

  // Tab switching
  tabHeader.onclick = function(e) {
    if (e.target.classList.contains('greetings-slider-tab')) {
      Array.from(tabHeader.children).forEach(btn => btn.classList.remove('active'));
      e.target.classList.add('active');
      showTab(e.target.dataset.tab);
    }
  };
}

// Handle editing, adding, deleting
function setupGreetingsEditorEvents(greetingsData, updateFormCallback) {
  const container = document.getElementById('greetingsTableContainer');
  container.onclick = function(e) {
    // Get current active tab before any action
    const tabHeader = document.querySelector('.greetings-slider-tabs');
    let activeTabKey = null;
    if (tabHeader) {
      const activeBtn = tabHeader.querySelector('.greetings-slider-tab.active');
      if (activeBtn) activeTabKey = activeBtn.dataset.tab;
    }
    // Delete greeting type
    if (e.target.classList.contains('delete-greeting-btn')) {
      const key = e.target.dataset.key;
      if (confirm('Delete greeting type "'+key+'"?')) {
        delete greetingsData[key];
        // If deleted tab was active, pick first available
        const keys = Object.keys(greetingsData);
        const nextTab = keys[0] || null;
        renderGreetingsEditor(greetingsData, nextTab);
        setupGreetingsEditorEvents(greetingsData, updateFormCallback);
        if (updateFormCallback) updateFormCallback();
      }
      return;
    }
    // Add item to array
    if (e.target.classList.contains('add-item-btn')) {
      const key = e.target.dataset.key;
      const field = e.target.dataset.field;
      greetingsData[key][field].push('');
      renderGreetingsEditor(greetingsData, activeTabKey);
      setupGreetingsEditorEvents(greetingsData, updateFormCallback);
      return;
    }
    // Delete item from array
    if (e.target.classList.contains('delete-item-btn')) {
      const key = e.target.dataset.key;
      const field = e.target.dataset.field;
      const idx = +e.target.dataset.index;
      greetingsData[key][field].splice(idx,1);
      renderGreetingsEditor(greetingsData, activeTabKey);
      setupGreetingsEditorEvents(greetingsData, updateFormCallback);
      return;
    }
    // Add new greeting type
    if (e.target.id === 'addGreetingTypeBtn') {
      const newKey = prompt('Enter new greeting key (e.g. "newgreeting")');
      if (newKey && !greetingsData[newKey]) {
        greetingsData[newKey] = {
          icon: '',
          searchText: [],
          emojis: [],
          prefixes: [],
          postfixes: []
        };
        renderGreetingsEditor(greetingsData, newKey);
        setupGreetingsEditorEvents(greetingsData, updateFormCallback);
        if (updateFormCallback) updateFormCallback();
      }
      return;
    }
  };
  // Handle input changes
  container.oninput = function(e) {
    const key = e.target.dataset.key;
    const field = e.target.dataset.field;
    const idx = e.target.dataset.index;
    if (key && field) {
      if (typeof idx !== 'undefined') {
        greetingsData[key][field][idx] = e.target.value;
      } else {
        greetingsData[key][field] = e.target.value;
      }
      // Immediately save greetings data after any change
      saveCustomGreetingsData(greetingsData);
    }
  };
}

// Main: keep everything in sync
function refreshSettingsPage() {
  loadGreetingsData((greetingsData) => {
    greetingsDataCache = greetingsData;
    renderGreetingsEditor(greetingsDataCache);
    setupGreetingsEditorEvents(greetingsDataCache, updateForm);
    updateForm();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  let greetingsDataCache = null;
  let enabledButtonsCache = [];
  let likePostCache = true;
  let customMessageCache = '';
  let onlyVerifiedCache = false;
  let unverifiedOpacityCache = 0.5;
  let randomLinesCache = [];

  function updateForm() {
    const keys = Object.keys(greetingsDataCache);
    // Remove any enabledButtons that no longer exist
    enabledButtonsCache = enabledButtonsCache.filter(k => keys.includes(k));
    renderForm(keys, enabledButtonsCache, likePostCache, customMessageCache, onlyVerifiedCache, unverifiedOpacityCache, randomLinesCache);
  }

  // Listen for storage changes to greetings data and refresh settings page live
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes.customGreetingsData) {
        refreshSettingsPage();
      }
    });
  }

  loadGreetingsData((greetingsData) => {
    greetingsDataCache = greetingsData;
    renderGreetingsEditor(greetingsDataCache);
    setupGreetingsEditorEvents(greetingsDataCache, updateForm);

    loadSettings((enabledButtons, likePost, customMessage, onlyVerified, unverifiedOpacity, randomLines) => {
      enabledButtonsCache = enabledButtons;
      likePostCache = likePost;
      customMessageCache = customMessage;
      onlyVerifiedCache = onlyVerified;
      unverifiedOpacityCache = unverifiedOpacity;
      randomLinesCache = randomLines;
      updateForm();
      document.getElementById('saveBtn').onclick = () => {
        // Save greetingsData
        saveCustomGreetingsData(greetingsDataCache, () => {
          // Save settings
          const checked = Array.from(document.querySelectorAll('#settingsForm input[type=checkbox][id^=cb_]')).map(cb => cb.value);
          const likePostChecked = document.getElementById('likePost').checked;
          const onlyVerifiedChecked = document.getElementById('onlyVerified').checked;
          const unverifiedOpacityValue = parseFloat(document.getElementById('unverifiedOpacity').value);
          const customMsg = document.getElementById('customMessage').value;
          const randomLinesValue = document.getElementById('randomLines').value.split('\n').map(l => l.trim()).filter(l => l);
          saveSettings(checked, likePostChecked, customMsg, onlyVerifiedChecked, unverifiedOpacityValue, randomLinesValue);
          // Update cache
          enabledButtonsCache = checked;
          likePostCache = likePostChecked;
          customMessageCache = customMsg;
          onlyVerifiedCache = onlyVerifiedChecked;
          unverifiedOpacityCache = unverifiedOpacityValue;
          randomLinesCache = randomLinesValue;
        });
      };
    });
  });
});

// Add restore/import button to settings page
function addRestoreDataButton() {
  const restoreBtn = document.createElement('button');
  restoreBtn.textContent = 'Restore Greetings Data (Import data.js)';
  restoreBtn.className = 'restore-btn';
  restoreBtn.style.margin = '16px 0 0 0';
  restoreBtn.onclick = function() {
    if (window.greetingsData) {
      if (confirm('Are you sure you want to restore greetings data from data.js? This will overwrite your current custom greetings.')) {
        chrome.storage.local.set({ customGreetingsData: window.greetingsData }, () => {
          document.getElementById('status').textContent = 'Greetings data restored from data.js!';
          setTimeout(() => document.getElementById('status').textContent = '', 1500);
          // Refresh settings page to show all buttons/categories
          if (typeof refreshSettingsPage === 'function') refreshSettingsPage();
        });
      }
    } else {
      alert('window.greetingsData is not available. Please make sure data.js is loaded.');
    }
  };
  // Insert at the top of the settings page
  const container = document.getElementById('greetingsTableContainer');
  if (container && !document.querySelector('.restore-btn')) {
    container.parentNode.insertBefore(restoreBtn, container);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // ...existing code...
  addRestoreDataButton();
  // ...existing code...
});

