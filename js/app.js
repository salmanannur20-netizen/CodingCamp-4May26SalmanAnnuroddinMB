/**
 * To-Do Life Dashboard — js/app.js
 * All application logic wrapped in an IIFE to avoid polluting the global scope.
 * Works from file:// protocol — no ES modules, no external dependencies.
 */
(function () {
  'use strict';

  // ─────────────────────────────────────────────
  // TASK 3 — LocalStorage adapter and AppState
  // ─────────────────────────────────────────────

  /** Storage key constants */
  var KEYS = {
    userName:      'tld_userName',
    timerDuration: 'tld_timerDuration',
    tasks:         'tld_tasks',
    links:         'tld_links',
    theme:         'tld_theme'
  };

  /** Central in-memory state */
  var AppState = {
    userName:       'Friend',
    timerDuration:  25,        // minutes
    timerRemaining: 1500,      // seconds (25 * 60)
    timerRunning:   false,
    timerIntervalId: null,
    tasks:          [],
    links:          [],
    theme:          'light'
  };

  /**
   * Read a value from localStorage.
   * @param {string} key
   * @returns {*} Parsed value, or null on any error.
   */
  function storageGet(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }

  /**
   * Write a value to localStorage.
   * Shows a warning banner if the write fails.
   * @param {string} key
   * @param {*} value
   */
  function storageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      showStorageWarning();
    }
  }

  /** Make the #storage-warning banner visible. */
  function showStorageWarning() {
    var el = document.getElementById('storage-warning');
    if (el) {
      el.style.display = '';
    }
  }

  /**
   * Generate a unique ID.
   * Uses crypto.randomUUID() when available, falls back to Date.now() + random.
   * @returns {string}
   */
  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  // ─────────────────────────────────────────────
  // TASK 4 — Theme module
  // ─────────────────────────────────────────────

  /**
   * Apply a theme to the document.
   * @param {'light'|'dark'} theme
   */
  function applyTheme(theme) {
    document.body.dataset.theme = theme;
    var btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      // Show ☀️ when dark (to switch to light), 🌙 when light (to switch to dark)
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
    AppState.theme = theme;
  }

  /** Toggle between light and dark themes. */
  function toggleTheme() {
    var newTheme = AppState.theme === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    storageSet(KEYS.theme, newTheme);
  }

  /**
   * Initialise the theme from localStorage (or default to "light").
   * Called IMMEDIATELY — before DOMContentLoaded — to prevent flash.
   */
  function initTheme() {
    var saved = storageGet(KEYS.theme);
    var theme = (saved === 'dark' || saved === 'light') ? saved : 'light';
    applyTheme(theme);
  }

  // ─────────────────────────────────────────────
  // TASK 5 — Greeting and Clock module
  // ─────────────────────────────────────────────

  /**
   * Return the appropriate greeting phrase for the given hour.
   * @param {number} hour  Integer in [0, 23]
   * @returns {string}
   */
  function getGreetingPhrase(hour) {
    if (hour >= 5 && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 17) return 'Good Afternoon';
    if (hour >= 18 && hour <= 21) return 'Good Evening';
    return 'Good Night'; // 22–23 and 0–4
  }

  /** Update the clock, date, and greeting text in the DOM. */
  function updateClock() {
    var now = new Date();
    var hours   = now.getHours();
    var minutes = now.getMinutes();

    // HH:MM
    var hh = String(hours).padStart(2, '0');
    var mm = String(minutes).padStart(2, '0');
    var clockEl = document.getElementById('clock-display');
    if (clockEl) clockEl.textContent = hh + ':' + mm;

    // Full date string, e.g. "Monday, 5 May 2025"
    var dayNames   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    var monthNames = ['January','February','March','April','May','June',
                      'July','August','September','October','November','December'];
    var dateStr = dayNames[now.getDay()] + ', ' +
                  now.getDate() + ' ' +
                  monthNames[now.getMonth()] + ' ' +
                  now.getFullYear();
    var dateEl = document.getElementById('date-display');
    if (dateEl) dateEl.textContent = dateStr;

    // Greeting
    var phrase = getGreetingPhrase(hours);
    var greetEl = document.getElementById('greeting-text');
    if (greetEl) greetEl.textContent = phrase + ', ' + AppState.userName + '!';
  }

  /** Start the clock interval. */
  function initClock() {
    updateClock();
    setInterval(updateClock, 1000);
  }

  // ─────────────────────────────────────────────
  // TASK 7 — Focus Timer module
  // ─────────────────────────────────────────────

  // ── 7.1 Timer display and formatting ──

  /**
   * Format a total number of seconds as "MM:SS".
   * Minutes may exceed 59 (e.g. 7200 → "120:00").
   * Seconds component is always zero-padded to 2 digits.
   * @param {number} totalSeconds  Non-negative integer
   * @returns {string}
   */
  function formatTime(totalSeconds) {
    var mins = Math.floor(totalSeconds / 60);
    var secs = totalSeconds % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  // ── 7.2 Start, stop, reset controls ──

  /** Start the countdown timer. */
  function startTimer() {
    if (AppState.timerRunning) return;
    AppState.timerRunning = true;

    var startBtn = document.getElementById('timer-start-btn');
    if (startBtn) startBtn.disabled = true;

    // Disable duration controls while running
    var durationInput = document.getElementById('timer-duration-input');
    var durationSave  = document.getElementById('timer-duration-save');
    if (durationInput) durationInput.disabled = true;
    if (durationSave)  durationSave.disabled  = true;

    AppState.timerIntervalId = setInterval(onTimerTick, 1000);
  }

  /** Stop the countdown timer (retains remaining seconds). */
  function stopTimer() {
    clearInterval(AppState.timerIntervalId);
    AppState.timerIntervalId = null;
    AppState.timerRunning = false;

    var startBtn = document.getElementById('timer-start-btn');
    if (startBtn) startBtn.disabled = false;

    // Re-enable duration controls
    var durationInput = document.getElementById('timer-duration-input');
    var durationSave  = document.getElementById('timer-duration-save');
    if (durationInput) durationInput.disabled = false;
    if (durationSave)  durationSave.disabled  = false;
  }

  /** Reset the timer to the full configured duration. */
  function resetTimer() {
    stopTimer();
    AppState.timerRemaining = AppState.timerDuration * 60;
    var display = document.getElementById('timer-display');
    if (display) display.textContent = formatTime(AppState.timerRemaining);
  }

  /** Called every second while the timer is running. */
  function onTimerTick() {
    AppState.timerRemaining -= 1;
    var display = document.getElementById('timer-display');
    if (display) display.textContent = formatTime(AppState.timerRemaining);
    if (AppState.timerRemaining <= 0) {
      onTimerComplete();
    }
  }

  /** Called when the countdown reaches zero. */
  function onTimerComplete() {
    stopTimer();
    alert('Focus session complete! Great work!');
  }

  // ── 7.3 Configurable duration ──

  /**
   * Validate and save a new timer duration.
   * @param {number} minutes  Must be an integer in [1, 120]
   */
  function saveTimerDuration(minutes) {
    var errorEl = document.getElementById('timer-duration-error');

    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
      if (errorEl) {
        errorEl.textContent = 'Please enter a whole number between 1 and 120.';
        errorEl.classList.add('visible');
      }
      return;
    }

    AppState.timerDuration = minutes;
    storageSet(KEYS.timerDuration, minutes);

    if (!AppState.timerRunning) {
      AppState.timerRemaining = minutes * 60;
      var display = document.getElementById('timer-display');
      if (display) display.textContent = formatTime(AppState.timerRemaining);
    }

    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('visible');
    }
  }

  // ─────────────────────────────────────────────
  // TASK 8 — Task Manager module
  // ─────────────────────────────────────────────

  // ── 8.1 Task rendering ──

  /** Re-render the entire task list from AppState.tasks. */
  function renderTasks() {
    var list = document.getElementById('task-list');
    if (!list) return;
    list.innerHTML = '';

    AppState.tasks.forEach(function (task) {
      var li = document.createElement('li');
      li.dataset.id = task.id;
      if (task.completed) li.classList.add('completed');

      // Checkbox
      var checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = task.completed;
      checkbox.setAttribute('aria-label', 'Mark task complete');

      // Task text
      var span = document.createElement('span');
      span.className = 'task-text';
      span.textContent = task.text;

      // Edit button
      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'edit-btn btn-icon';
      editBtn.textContent = '✏️';
      editBtn.setAttribute('aria-label', 'Edit task');

      // Delete button
      var deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'delete-btn btn-icon';
      deleteBtn.textContent = '🗑️';
      deleteBtn.setAttribute('aria-label', 'Delete task');

      // Hidden edit form
      var editForm = document.createElement('div');
      editForm.className = 'edit-form';

      var editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'edit-input';
      editInput.value = task.text;
      editInput.setAttribute('aria-label', 'Edit task text');

      var confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'edit-confirm-btn btn-primary';
      confirmBtn.textContent = 'Save';

      var cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'edit-cancel-btn btn-icon';
      cancelBtn.textContent = 'Cancel';

      editForm.appendChild(editInput);
      editForm.appendChild(confirmBtn);
      editForm.appendChild(cancelBtn);

      li.appendChild(checkbox);
      li.appendChild(span);
      li.appendChild(editBtn);
      li.appendChild(deleteBtn);
      li.appendChild(editForm);

      list.appendChild(li);
    });
  }

  // ── 8.2 Task CRUD ──

  /**
   * Add a new task.
   * @param {string} text
   */
  function addTask(text) {
    var trimmed = text.trim();
    var errorEl = document.getElementById('task-input-error');

    if (!trimmed) {
      if (errorEl) {
        errorEl.textContent = 'Task cannot be empty.';
        errorEl.classList.add('visible');
      }
      return;
    }

    var task = { id: generateId(), text: trimmed, completed: false };
    AppState.tasks.push(task);
    storageSet(KEYS.tasks, AppState.tasks);
    renderTasks();

    var input = document.getElementById('task-input');
    if (input) input.value = '';
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('visible');
    }
  }

  /**
   * Toggle the completed state of a task.
   * @param {string} id
   */
  function toggleTask(id) {
    var task = AppState.tasks.find(function (t) { return t.id === id; });
    if (task) {
      task.completed = !task.completed;
      storageSet(KEYS.tasks, AppState.tasks);
      renderTasks();
    }
  }

  /**
   * Delete a task by id.
   * @param {string} id
   */
  function deleteTask(id) {
    AppState.tasks = AppState.tasks.filter(function (t) { return t.id !== id; });
    storageSet(KEYS.tasks, AppState.tasks);
    renderTasks();
  }

  /**
   * Edit a task's text.
   * @param {string} id
   * @param {string} newText
   */
  function editTask(id, newText) {
    var trimmed = newText.trim();
    if (!trimmed) {
      // Restore original view without changes
      renderTasks();
      return;
    }
    var task = AppState.tasks.find(function (t) { return t.id === id; });
    if (task) {
      task.text = trimmed;
      storageSet(KEYS.tasks, AppState.tasks);
      renderTasks();
    }
  }

  // ── 8.3 Event delegation for task list ──

  /**
   * Handle all clicks on #task-list via event delegation.
   * @param {MouseEvent} event
   */
  function handleTaskListClick(event) {
    var target = event.target;
    var li = target.closest('li');
    if (!li) return;

    var id = li.dataset.id;

    if (target.classList.contains('delete-btn')) {
      deleteTask(id);
    } else if (target.type === 'checkbox') {
      toggleTask(id);
    } else if (target.classList.contains('edit-btn')) {
      // Switch to edit mode
      li.classList.add('editing');
      var editInput = li.querySelector('.edit-input');
      if (editInput) {
        editInput.value = li.querySelector('.task-text').textContent;
        editInput.focus();
      }
    } else if (target.classList.contains('edit-confirm-btn')) {
      var editInput = li.querySelector('.edit-input');
      editTask(id, editInput ? editInput.value : '');
    } else if (target.classList.contains('edit-cancel-btn')) {
      renderTasks();
    }
  }

  // ─────────────────────────────────────────────
  // TASK 9 — Quick Links module
  // ─────────────────────────────────────────────

  // ── 9.1 Link rendering ──

  /** Re-render the entire links list from AppState.links. */
  function renderLinks() {
    var container = document.getElementById('links-list');
    if (!container) return;
    container.innerHTML = '';

    AppState.links.forEach(function (link) {
      var div = document.createElement('div');
      div.className = 'link-item';
      div.dataset.id = link.id;

      var linkBtn = document.createElement('button');
      linkBtn.type = 'button';
      linkBtn.className = 'link-btn';
      linkBtn.textContent = link.name;

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'link-remove-btn';
      removeBtn.textContent = '×';
      removeBtn.setAttribute('aria-label', 'Remove link');

      div.appendChild(linkBtn);
      div.appendChild(removeBtn);
      container.appendChild(div);
    });
  }

  // ── 9.2 Link CRUD and URL validation ──

  /**
   * Check whether a string is a valid URL.
   * @param {string} str
   * @returns {boolean}
   */
  function isValidUrl(str) {
    try {
      new URL(str);
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Add a new quick link.
   * @param {string} name
   * @param {string} url
   */
  function addLink(name, url) {
    var trimmedName = name.trim();
    var trimmedUrl  = url.trim();
    var errorEl = document.getElementById('link-form-error');

    if (!trimmedName || !trimmedUrl || !isValidUrl(trimmedUrl)) {
      if (errorEl) {
        errorEl.textContent = 'Please enter a valid name and URL (e.g. https://example.com).';
        errorEl.classList.add('visible');
      }
      return;
    }

    var link = { id: generateId(), name: trimmedName, url: trimmedUrl };
    AppState.links.push(link);
    storageSet(KEYS.links, AppState.links);
    renderLinks();

    var nameInput = document.getElementById('link-name-input');
    var urlInput  = document.getElementById('link-url-input');
    if (nameInput) nameInput.value = '';
    if (urlInput)  urlInput.value  = '';
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.remove('visible');
    }
  }

  /**
   * Remove a link by id.
   * @param {string} id
   */
  function removeLink(id) {
    AppState.links = AppState.links.filter(function (l) { return l.id !== id; });
    storageSet(KEYS.links, AppState.links);
    renderLinks();
  }

  // ── 9.3 Event delegation for links list ──

  /**
   * Handle all clicks on #links-list via event delegation.
   * @param {MouseEvent} event
   */
  function handleLinksClick(event) {
    var target = event.target;
    var div = target.closest('.link-item');
    if (!div) return;

    var id = div.dataset.id;

    if (target.classList.contains('link-btn')) {
      var link = AppState.links.find(function (l) { return l.id === id; });
      if (link) window.open(link.url, '_blank');
    } else if (target.classList.contains('link-remove-btn')) {
      removeLink(id);
    }
  }

  // ─────────────────────────────────────────────
  // TASK 10 — Wire everything together
  // ─────────────────────────────────────────────

  // Call initTheme IMMEDIATELY (before DOMContentLoaded) to prevent flash
  initTheme();

  document.addEventListener('DOMContentLoaded', function () {

    // ── 1. Load persisted state ──
    var savedName = storageGet(KEYS.userName);
    AppState.userName = (savedName && typeof savedName === 'string' && savedName.trim())
      ? savedName
      : 'Friend';

    var savedDuration = storageGet(KEYS.timerDuration);
    AppState.timerDuration = (Number.isInteger(savedDuration) && savedDuration >= 1 && savedDuration <= 120)
      ? savedDuration
      : 25;

    var savedTasks = storageGet(KEYS.tasks);
    AppState.tasks = Array.isArray(savedTasks) ? savedTasks : [];

    var savedLinks = storageGet(KEYS.links);
    AppState.links = Array.isArray(savedLinks) ? savedLinks : [];

    // ── 2. Set timer remaining ──
    AppState.timerRemaining = AppState.timerDuration * 60;

    // ── 3. Update timer display ──
    var timerDisplay = document.getElementById('timer-display');
    if (timerDisplay) timerDisplay.textContent = formatTime(AppState.timerRemaining);

    // ── 4. Init clock ──
    initClock();

    // ── 5. Render tasks ──
    renderTasks();

    // ── 6. Render links ──
    renderLinks();

    // ── 7. Attach all event listeners ──

    // Name form
    var nameForm = document.getElementById('name-form');
    if (nameForm) {
      nameForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = document.getElementById('name-input');
        if (!input) return;
        var val = input.value.trim();
        if (!val) return; // empty — do nothing
        AppState.userName = val;
        storageSet(KEYS.userName, val);
        updateClock();
        input.value = '';
      });
    }

    // Timer start / stop / reset
    var timerStartBtn = document.getElementById('timer-start-btn');
    var timerStopBtn  = document.getElementById('timer-stop-btn');
    var timerResetBtn = document.getElementById('timer-reset-btn');
    if (timerStartBtn) timerStartBtn.addEventListener('click', startTimer);
    if (timerStopBtn)  timerStopBtn.addEventListener('click', stopTimer);
    if (timerResetBtn) timerResetBtn.addEventListener('click', resetTimer);

    // Timer duration form
    var timerDurationForm = document.getElementById('timer-duration-form');
    if (timerDurationForm) {
      timerDurationForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = document.getElementById('timer-duration-input');
        if (!input) return;
        saveTimerDuration(parseInt(input.value, 10));
      });
    }

    // Task form
    var taskForm = document.getElementById('task-form');
    if (taskForm) {
      taskForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = document.getElementById('task-input');
        addTask(input ? input.value : '');
      });
    }

    // Task list — event delegation
    var taskList = document.getElementById('task-list');
    if (taskList) taskList.addEventListener('click', handleTaskListClick);

    // Link form
    var linkForm = document.getElementById('link-form');
    if (linkForm) {
      linkForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var nameInput = document.getElementById('link-name-input');
        var urlInput  = document.getElementById('link-url-input');
        addLink(
          nameInput ? nameInput.value : '',
          urlInput  ? urlInput.value  : ''
        );
      });
    }

    // Links list — event delegation
    var linksList = document.getElementById('links-list');
    if (linksList) linksList.addEventListener('click', handleLinksClick);

    // Theme toggle button
    var themeToggleBtn = document.getElementById('theme-toggle-btn');
    if (themeToggleBtn) themeToggleBtn.addEventListener('click', toggleTheme);

  }); // end DOMContentLoaded

})(); // end IIFE
