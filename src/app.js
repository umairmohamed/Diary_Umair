// src/app.js

/**
 * Storage Service
 * Handles interaction with localStorage
 */
const StorageService = {
  KEYS: {
    ENTRIES: 'diary_entries',
    PROFILE: 'diary_profile'
  },

  getEntries() {
    const entries = localStorage.getItem(this.KEYS.ENTRIES);
    return entries ? JSON.parse(entries) : {};
  },

  saveEntry(entry) {
    const entries = this.getEntries();
    entries[entry.date] = entry;
    localStorage.setItem(this.KEYS.ENTRIES, JSON.stringify(entries));
  },

  getEntry(date) {
    const entries = this.getEntries();
    return entries[date] || null;
  },

  deleteEntry(date) {
    const entries = this.getEntries();
    if (entries[date]) {
      delete entries[date];
      localStorage.setItem(this.KEYS.ENTRIES, JSON.stringify(entries));
    }
  },

  getProfile() {
    const profile = localStorage.getItem(this.KEYS.PROFILE);
    return profile ? JSON.parse(profile) : { 
      name: 'User', 
      avatar: 'https://ui-avatars.com/api/?name=User&background=0d47a1&color=fff' 
    };
  },

  saveProfile(profile) {
    localStorage.setItem(this.KEYS.PROFILE, JSON.stringify(profile));
  }
};

/**
 * Router
 * Simple hash-based router
 */
const Router = {
  routes: {
    '#month': 'renderMonthView',
    '#entry': 'renderEntryView',
  },

  init() {
    window.addEventListener('hashchange', () => this.handleRoute());
    this.handleRoute();
  },

  handleRoute() {
    const hash = window.location.hash.split('?')[0] || '#month';
    const handlerName = this.routes[hash] || 'renderMonthView';
    App[handlerName]();
  }
};

/**
 * App
 * Main Application Logic
 */
const App = {
  state: {
    currentDate: new Date(),
    selectedDate: null
  },

  init() {
    this.updateProfileUI();
    this.setupGlobalListeners();
    Router.init();
  },

  setupGlobalListeners() {
    // Profile Chip
    const profileChip = document.getElementById('profile-chip');
    profileChip.addEventListener('click', () => this.openProfileModal());

    // FAB
    const fab = document.getElementById('fab-add');
    fab.addEventListener('click', () => {
      // Use local date (YYYY-MM-DD)
      const date = new Date();
      const offset = date.getTimezoneOffset();
      const localDate = new Date(date.getTime() - (offset*60*1000));
      const today = localDate.toISOString().split('T')[0];
      window.location.hash = `#entry?date=${today}`;
    });

    // Profile Modal
    document.getElementById('profile-cancel-btn').addEventListener('click', () => {
      document.getElementById('profile-modal').close();
    });

    document.getElementById('profile-save-btn').addEventListener('click', () => {
      const name = document.getElementById('profile-name-input').value;
      const avatar = document.getElementById('profile-avatar-input').value;
      
      const profile = { 
        name: name || 'User', 
        avatar: avatar || `https://ui-avatars.com/api/?name=${name || 'User'}&background=0d47a1&color=fff` 
      };
      
      StorageService.saveProfile(profile);
      this.updateProfileUI();
      document.getElementById('profile-modal').close();
    });
  },

  updateProfileUI() {
    const profile = StorageService.getProfile();
    document.getElementById('profile-name').textContent = profile.name;
    document.getElementById('profile-avatar').src = profile.avatar;
    document.getElementById('profile-name-input').value = profile.name;
    document.getElementById('profile-avatar-input').value = profile.avatar;
  },

  openProfileModal() {
    document.getElementById('profile-modal').showModal();
  },

  // --- Views ---

  renderMonthView() {
    const main = document.getElementById('main-content');
    const year = this.state.currentDate.getFullYear();
    const month = this.state.currentDate.getMonth();
    
    const monthNames = ["January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];

    main.innerHTML = `
      <div class="card fade-in">
        <div class="calendar-header">
          <button class="btn icon-btn" id="prev-month">&lt;</button>
          <h2>${monthNames[month]} ${year}</h2>
          <button class="btn icon-btn" id="next-month">&gt;</button>
        </div>
        <div class="calendar-grid">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="day-name">${d}</div>`).join('')}
          ${this.generateCalendarGrid(year, month)}
        </div>
      </div>
    `;

    document.getElementById('prev-month').addEventListener('click', () => {
      this.state.currentDate.setMonth(month - 1);
      this.renderMonthView();
    });

    document.getElementById('next-month').addEventListener('click', () => {
      this.state.currentDate.setMonth(month + 1);
      this.renderMonthView();
    });

    // Add click listeners to days
    document.querySelectorAll('.day-cell:not(.empty)').forEach(el => {
      el.addEventListener('click', (e) => {
        const date = e.target.dataset.date;
        window.location.hash = `#entry?date=${date}`;
      });
    });
  },

  generateCalendarGrid(year, month) {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    // Get today in local time format YYYY-MM-DD
    const date = new Date();
    const offset = date.getTimezoneOffset();
    const localDate = new Date(date.getTime() - (offset*60*1000));
    const today = localDate.toISOString().split('T')[0];
    
    const entries = StorageService.getEntries();
    
    let html = '';
    
    // Empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      html += `<div class="day-cell empty"></div>`;
    }

    // Days
    for (let i = 1; i <= daysInMonth; i++) {
      const date = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const isToday = date === today;
      const hasEntry = !!entries[date];
      
      html += `
        <div class="day-cell ${isToday ? 'today' : ''} ${hasEntry ? 'has-entry' : ''}" data-date="${date}">
          ${i}
        </div>
      `;
    }

    return html;
  },

  renderEntryView() {
    const params = new URLSearchParams(window.location.hash.split('?')[1]);
    const date = params.get('date');
    
    if (!date) {
      window.location.hash = '#month';
      return;
    }

    const entry = StorageService.getEntry(date) || { title: '', body: '', time: '' };
    
    // Parse YYYY-MM-DD as local date components to avoid timezone shift
    const [y, m, d] = date.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dateString = dateObj.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="card fade-in">
        <div class="mb-2">
           <button class="btn secondary" id="back-btn">&larr; Back to Calendar</button>
        </div>
        <div class="text-center mb-2">
          <h2 style="color:var(--primary-color)">${dateString}</h2>
        </div>
        
        <div class="form-group">
          <label>Title</label>
          <input type="text" id="entry-title" value="${entry.title}" placeholder="Give your day a title..." />
        </div>

        <div class="form-group">
          <label>Time</label>
          <input type="time" id="entry-time" value="${entry.time || ''}" />
        </div>

        <div class="form-group">
          <label>Dear Diary...</label>
          <textarea id="entry-body" placeholder="Write about your day...">${entry.body}</textarea>
        </div>
        
        <div style="display:flex; justify-content:space-between; align-items:center">
          <span id="save-status" class="text-small">Autosaved</span>
          <button id="delete-btn" class="btn" style="background:rgba(255,0,0,0.1); color:#d32f2f">Delete Entry</button>
        </div>
      </div>
    `;

    document.getElementById('back-btn').addEventListener('click', () => {
      window.location.hash = '#month';
    });

    const titleInput = document.getElementById('entry-title');
    const timeInput = document.getElementById('entry-time');
    const bodyInput = document.getElementById('entry-body');
    const status = document.getElementById('save-status');

    const save = () => {
      status.textContent = 'Saving...';
      StorageService.saveEntry({
        date,
        title: titleInput.value,
        time: timeInput.value,
        body: bodyInput.value,
        updatedAt: new Date().toISOString()
      });
      setTimeout(() => { status.textContent = 'Saved'; }, 500);
    };

    // Debounce save
    let timeout;
    const debouncedSave = () => {
      clearTimeout(timeout);
      timeout = setTimeout(save, 1000);
    };

    titleInput.addEventListener('input', debouncedSave);
    timeInput.addEventListener('input', debouncedSave);
    bodyInput.addEventListener('input', debouncedSave);

    document.getElementById('delete-btn').addEventListener('click', () => {
      if(confirm('Are you sure you want to delete this entry?')) {
        StorageService.deleteEntry(date);
        window.location.hash = '#month';
      }
    });
  }
};

// Start the app
App.init();
