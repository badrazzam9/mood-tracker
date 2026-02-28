/* ============================================
   MOOD TRACKER — Adaptive Tactile Ritual
   R1 Plugin: 240×282px portrait
   ============================================ */

// ============================================
// STORAGE ENGINE
// ============================================

const Storage = {
  async save(key, value) {
    try {
      const json = JSON.stringify(value);
      // Safely encode to base64, preserving utf-8 characters properly
      const encoded = btoa(encodeURIComponent(json).replace(/%([0-9A-F]{2})/g,
        function toSolidBytes(match, p1) {
          return String.fromCharCode('0x' + p1);
        }));

      try {
        if (window.creationStorage) {
          await window.creationStorage.plain.setItem(key, encoded);
        }
      } catch (e1) { /* fallback */ }

      localStorage.setItem('sentinel_' + key, encoded);
    } catch (e) {
      console.error('Storage save error:', e);
    }
  },

  async load(key) {
    try {
      let stored = null;
      try {
        if (window.creationStorage) {
          stored = await window.creationStorage.plain.getItem(key);
        }
      } catch (e1) { /* fallback */ }

      if (!stored) {
        stored = localStorage.getItem('sentinel_' + key);
      }

      if (stored) {
        // Safely decode from base64
        const decodedStr = decodeURIComponent(atob(stored).split('').map(function (c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
        }).join(''));
        return JSON.parse(decodedStr);
      }
    } catch (e) {
      console.error('Storage load error:', e);
    }
    return null;
  }
};

// ============================================
// STATE MANAGEMENT
// ============================================

const DEFAULT_CONFIG = {
  setupComplete: false,
  username: '',
  phq9Enabled: true,
  gad7Enabled: true,
  highContrast: false,
  reducedMotion: false,
  breatheTheme: 'calm'
};

const State = {
  config: { ...DEFAULT_CONFIG },
  checkins: [],
  assessments: [],
  currentScreen: 'welcome',

  async init() {
    const saved = await Storage.load('config');
    if (saved) this.config = { ...DEFAULT_CONFIG, ...saved };
    const checkins = await Storage.load('checkins');
    if (checkins) this.checkins = checkins;
    const assessments = await Storage.load('assessments');
    if (assessments) this.assessments = assessments;
    this.applyAccessibility();
  },

  async saveConfig() {
    await Storage.save('config', this.config);
  },

  async saveCheckins() {
    await Storage.save('checkins', this.checkins);
  },

  async saveAssessments() {
    await Storage.save('assessments', this.assessments);
  },

  applyAccessibility() {
    document.body.classList.toggle('high-contrast', !!this.config.highContrast);
    document.body.classList.toggle('reduced-motion', !!this.config.reducedMotion);
  }
};

// ============================================
// SCREEN NAVIGATION
// ============================================

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('screen-' + id);
  if (target) {
    target.classList.add('active');
    State.currentScreen = id;
  }
}

// ============================================
// GREETING HELPER
// ============================================

// Greeting function removed; using username instead.

function getTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ============================================
// SETUP FLOW
// ============================================

const Setup = {
  step: 1,

  init() {
    document.getElementById('setup-next-1').addEventListener('click', () => this.goStep(2));
    document.getElementById('setup-next-2').addEventListener('click', () => this.goStep(3));
    document.getElementById('setup-next-3').addEventListener('click', () => this.goStep(4));
    document.getElementById('setup-finish').addEventListener('click', () => this.finish());

    // Time adjusters removed, replaced by name input

    document.querySelectorAll('.toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => this.toggleOption(btn));
    });
  },

  goStep(n) {
    if (this.step === 2 && n === 3) {
      const nameInput = document.getElementById('setup-name');
      if (nameInput) {
        State.config.username = nameInput.value.trim();
        // Save config immediately so name isn't lost if they exit early
        State.saveConfig();
      }
    }
    document.querySelectorAll('.setup-step').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('setup-step-' + n);
    if (target) target.classList.add('active');
    this.step = n;
  },

  // adjustTime removed

  toggleOption(btn) {
    const key = btn.dataset.key;
    btn.classList.toggle('active');
    const isActive = btn.classList.contains('active');
    btn.textContent = isActive ? 'ON' : 'OFF';

    if (key === 'phq9') State.config.phq9Enabled = isActive;
    else if (key === 'gad7') State.config.gad7Enabled = isActive;
    else if (key === 'highContrast') {
      State.config.highContrast = isActive;
      State.applyAccessibility();
    } else if (key === 'reducedMotion') {
      State.config.reducedMotion = isActive;
      State.applyAccessibility();
    }
  },

  async finish() {
    State.config.setupComplete = true;
    await State.saveConfig();
    Home.refresh();
    showScreen('home');
  }
};

// ============================================
// HOME DASHBOARD
// ============================================

const Home = {
  init() {
    document.getElementById('nav-checkin').addEventListener('click', () => {
      Checkin.start();
      showScreen('checkin');
    });
    document.getElementById('nav-breathe').addEventListener('click', () => {
      Breathe.reset();
      showScreen('breathe');
    });
    document.getElementById('nav-history').addEventListener('click', () => {
      History.refresh();
      showScreen('history');
    });
    document.getElementById('nav-settings').addEventListener('click', () => {
      Settings.refresh();
      showScreen('settings');
    });
    document.getElementById('nav-manual-phq9').addEventListener('click', () => {
      Assessment.start('phq9');
      showScreen('assessment');
    });
    document.getElementById('nav-manual-gad7').addEventListener('click', () => {
      Assessment.start('gad7');
      showScreen('assessment');
    });
  },

  refresh() {
    const greetingStr = State.config.username ? `Hello, ${State.config.username}` : 'Hello';
    document.getElementById('home-greeting').textContent = greetingStr;

    const today = getTodayKey();
    const todayEntry = State.checkins.find(c => c.date === today);
    const valueEl = document.getElementById('status-value');
    const trendEl = document.getElementById('home-trend');
    const cardEl = document.getElementById('home-status-card');

    if (todayEntry) {
      const avg = this.getRecentAverage('mood', 7);
      const prev = this.getRecentAverage('mood', 14, 7);
      let trendText = `7-day avg: ${avg.toFixed(1)}`;
      if (prev > 0) {
        const diff = avg - prev;
        trendText += diff >= 0 ? ` ↑${diff.toFixed(1)}` : ` ↓${Math.abs(diff).toFixed(1)}`;
      }
      trendEl.textContent = trendText;
      this.updateStatusCard(todayEntry.mood);
    } else {
      valueEl.textContent = '—';
      document.getElementById('status-icon').textContent = '✨';
      cardEl.style.boxShadow = 'none';
      cardEl.style.borderColor = 'var(--border-highlight)';
      trendEl.textContent = 'Tap Check-in to start';
    }
  },

  getRecentAverage(field, days, offset) {
    offset = offset || 0;
    const now = Date.now();
    const msDay = 86400000;
    const startMs = now - (days + offset) * msDay;
    const endMs = now - offset * msDay;
    const entries = State.checkins.filter(c => {
      const t = new Date(c.date).getTime();
      return t >= startMs && t <= endMs && c[field] != null;
    });
    if (entries.length === 0) return 0;
    return entries.reduce((s, e) => s + e[field], 0) / entries.length;
  },

  updateStatusCard(mood) {
    const card = document.getElementById('home-status-card');
    const icon = document.getElementById('status-icon');
    const text = document.getElementById('status-value');

    if (mood <= 3) {
      icon.textContent = '🌧️';
      text.textContent = `Low (${mood})`;
      card.style.boxShadow = '0 0 15px rgba(212, 85, 107, 0.3)';
      card.style.borderColor = 'rgba(212, 85, 107, 0.5)';
    } else if (mood <= 6) {
      icon.textContent = '⛅';
      text.textContent = `Okay (${mood})`;
      card.style.boxShadow = '0 0 15px rgba(232, 132, 92, 0.3)';
      card.style.borderColor = 'rgba(232, 132, 92, 0.5)';
    } else {
      icon.textContent = '☀️';
      text.textContent = `Great (${mood})`;
      card.style.boxShadow = '0 0 15px rgba(92, 184, 178, 0.3)';
      card.style.borderColor = 'rgba(92, 184, 178, 0.5)';
    }
  }
};

// ============================================
// DAILY CHECK-IN FLOW
// ============================================

const CHECKIN_QUESTIONS = [
  { key: 'mood', text: 'How is your mood right now?', low: 'Very low', high: 'Excellent' },
  { key: 'energy', text: 'What is your energy level?', low: 'Exhausted', high: 'Energized' },
  { key: 'anxiety', text: 'How anxious do you feel?', low: 'Calm', high: 'Very anxious' },
  { key: 'sleep', text: 'How was your sleep quality?', low: 'Very poor', high: 'Very good' },
  { key: 'social', text: 'How connected do you feel to others?', low: 'Isolated', high: 'Connected' }
];

const Checkin = {
  step: 0,
  values: {},
  dragging: false,

  init() {
    document.getElementById('checkin-next').addEventListener('click', () => this.next());
    document.getElementById('checkin-back').addEventListener('click', () => this.back());

    const track = document.querySelector('.slider-track');
    const onSlide = (x) => {
      const rect = track.getBoundingClientRect();
      let pct = Math.max(0, Math.min(1, (x - rect.left) / rect.width));
      const val = Math.round(pct * 9) + 1;
      this.setSliderValue(val);
    };

    track.addEventListener('touchstart', (e) => {
      this.dragging = true;
      onSlide(e.touches[0].clientX);
    });
    track.addEventListener('touchmove', (e) => {
      if (this.dragging) {
        e.preventDefault();
        onSlide(e.touches[0].clientX);
      }
    });
    track.addEventListener('touchend', () => { this.dragging = false; });

    track.addEventListener('mousedown', (e) => {
      this.dragging = true;
      onSlide(e.clientX);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.dragging) onSlide(e.clientX);
    });
    window.addEventListener('mouseup', () => { this.dragging = false; });
  },

  start() {
    this.step = 0;
    this.values = {};
    CHECKIN_QUESTIONS.forEach(q => { this.values[q.key] = 5; });
    this.render();
  },

  render() {
    const q = CHECKIN_QUESTIONS[this.step];
    document.getElementById('checkin-progress').textContent = `${this.step + 1} / ${CHECKIN_QUESTIONS.length}`;
    document.getElementById('checkin-question').textContent = q.text;

    // Update new micro-labels
    document.getElementById('checkin-lbl-low').textContent = q.low;
    document.getElementById('checkin-lbl-high').textContent = q.high;

    this.setSliderValue(this.values[q.key]);
    document.getElementById('checkin-back').style.visibility = this.step === 0 ? 'hidden' : 'visible';
    document.getElementById('checkin-next').textContent =
      this.step === CHECKIN_QUESTIONS.length - 1 ? 'Submit' : 'Next';
  },

  setSliderValue(val) {
    val = Math.max(1, Math.min(10, val));
    const q = CHECKIN_QUESTIONS[this.step];
    this.values[q.key] = val;
    const pct = ((val - 1) / 9) * 100;
    document.getElementById('checkin-fill').style.width = pct + '%';
    document.getElementById('checkin-thumb').style.left = pct + '%';
    document.getElementById('checkin-val').textContent = val;
  },

  next() {
    if (this.step < CHECKIN_QUESTIONS.length - 1) {
      this.step++;
      this.render();
    } else {
      this.submit();
    }
  },

  back() {
    if (this.step > 0) {
      this.step--;
      this.render();
    }
  },

  async submit() {
    const entry = {
      date: getTodayKey(),
      timestamp: Date.now(),
      ...this.values
    };

    if (this.checkSafetyFlags(entry)) {
      showScreen('safety');
      Safety.pendingEntry = entry;
      return;
    }

    const idx = State.checkins.findIndex(c => c.date === entry.date);
    if (idx >= 0) State.checkins[idx] = entry;
    else State.checkins.push(entry);

    await State.saveCheckins();
    Home.refresh();

    if (this.shouldTriggerAssessment()) {
      Assessment.start(State.config.phq9Enabled ? 'phq9' : 'gad7');
      showScreen('assessment');
    } else {
      showScreen('home');
    }
  },

  checkSafetyFlags(entry) {
    return entry.mood <= 2 && entry.anxiety >= 8;
  },

  shouldTriggerAssessment() {
    if (!State.config.phq9Enabled && !State.config.gad7Enabled) return false;
    const now = new Date();
    if (now.getDay() !== 0) return false;
    const thisWeek = getTodayKey();
    return !State.assessments.some(a => a.date === thisWeek);
  }
};

// ============================================
// PHQ-9 & GAD-7 ASSESSMENT ENGINE
// ============================================

const PHQ9_QUESTIONS = [
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
  'Trouble falling or staying asleep, or sleeping too much',
  'Feeling tired or having little energy',
  'Poor appetite or overeating',
  'Feeling bad about yourself — or that you are a failure',
  'Trouble concentrating on things',
  'Moving or speaking slowly, or being fidgety/restless',
  'Thoughts that you would be better off not being around'
];

const GAD7_QUESTIONS = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen'
];

const ASSESS_OPTIONS = [
  { label: 'Not at all', value: 0 },
  { label: 'Several days', value: 1 },
  { label: 'More than half the days', value: 2 },
  { label: 'Nearly every day', value: 3 }
];

const Assessment = {
  type: 'phq9',
  step: 0,
  answers: [],
  questions: [],

  init() {
    document.getElementById('assess-back').addEventListener('click', () => this.back());
    document.getElementById('result-done').addEventListener('click', () => this.onResultDone());
  },

  start(type) {
    this.type = type;
    this.step = 0;
    this.questions = type === 'phq9' ? PHQ9_QUESTIONS : GAD7_QUESTIONS;
    this.answers = new Array(this.questions.length).fill(-1);
    this.render();
  },

  render() {
    const q = this.questions[this.step];
    document.getElementById('assess-title').textContent = this.type === 'phq9' ? 'PHQ-9' : 'GAD-7';
    document.getElementById('assess-progress').textContent =
      `${this.step + 1} / ${this.questions.length}`;
    document.getElementById('assess-question').textContent =
      `Over the last 2 weeks, how often have you been bothered by: ${q}`;

    const optContainer = document.getElementById('assess-options');
    optContainer.innerHTML = '';
    ASSESS_OPTIONS.forEach(opt => {
      const btn = document.createElement('button');
      btn.className = 'assess-opt' + (this.answers[this.step] === opt.value ? ' selected' : '');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        this.answers[this.step] = opt.value;
        optContainer.querySelectorAll('.assess-opt').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');

        // Auto-advance after 300ms visual glow
        setTimeout(() => {
          this.next();
        }, 300);
      });
      optContainer.appendChild(btn);
    });

    document.getElementById('assess-back').style.visibility = this.step === 0 ? 'hidden' : 'visible';
  },

  next() {
    if (this.answers[this.step] < 0) return;

    if (this.type === 'phq9' && this.step === 8 && this.answers[8] >= 2) {
      showScreen('safety');
      Safety.pendingAssessment = { type: this.type, answers: [...this.answers] };
      return;
    }

    if (this.step < this.questions.length - 1) {
      this.step++;
      this.render();
    } else {
      this.submitResults();
    }
  },

  back() {
    if (this.step > 0) {
      this.step--;
      this.render();
    }
  },

  async submitResults() {
    const total = this.answers.reduce((s, v) => s + Math.max(0, v), 0);
    const band = this.getSeverityBand(total);

    const record = {
      date: getTodayKey(),
      type: this.type,
      score: total,
      band: band.label,
      answers: [...this.answers]
    };

    State.assessments.push(record);
    await State.saveAssessments();

    this.showResults(total, band);
  },

  getSeverityBand(score) {
    if (this.type === 'phq9') {
      if (score <= 4) return { label: 'Minimal', color: '#6bbd6e' };
      if (score <= 9) return { label: 'Mild', color: '#5cb8b2' };
      if (score <= 14) return { label: 'Moderate', color: '#e8845c' };
      if (score <= 19) return { label: 'Moderately Severe', color: '#d4556b' };
      return { label: 'Severe', color: '#c0392b' };
    } else {
      if (score <= 4) return { label: 'Minimal', color: '#6bbd6e' };
      if (score <= 9) return { label: 'Mild', color: '#5cb8b2' };
      if (score <= 14) return { label: 'Moderate', color: '#e8845c' };
      return { label: 'Severe', color: '#d4556b' };
    }
  },

  showResults(score, band) {
    document.getElementById('result-title').textContent =
      this.type === 'phq9' ? 'PHQ-9 Reflection' : 'GAD-7 Reflection';
    document.getElementById('result-score').textContent = score;
    document.getElementById('result-band').textContent = band.label;
    document.getElementById('result-band').style.color = band.color;
    document.getElementById('result-ring').style.borderColor = band.color;

    const maxScore = this.type === 'phq9' ? 27 : 21;
    document.getElementById('result-desc').textContent =
      `Score ${score} of ${maxScore}. This is a structured reflection tool, not a diagnosis. Consider discussing patterns with a professional.`;

    showScreen('assess-result');

    if (this.type === 'phq9' && State.config.gad7Enabled) {
      this._nextType = 'gad7';
    } else {
      this._nextType = null;
    }
  },

  onResultDone() {
    if (this._nextType) {
      this.start(this._nextType);
      showScreen('assessment');
    } else {
      Home.refresh();
      showScreen('home');
    }
  }
};

// ============================================
// SAFETY PROTOCOL
// ============================================

const Safety = {
  pendingEntry: null,
  pendingAssessment: null,

  init() {
    document.getElementById('safety-breathe').addEventListener('click', () => {
      Breathe.reset();
      showScreen('breathe');
    });
    document.getElementById('safety-continue').addEventListener('click', () => {
      this.continuePending();
    });
    document.getElementById('safety-home').addEventListener('click', () => {
      this.savePendingAndGoHome();
    });
  },

  async continuePending() {
    if (this.pendingAssessment) {
      Assessment.step++;
      if (Assessment.step < Assessment.questions.length) {
        Assessment.render();
        showScreen('assessment');
      } else {
        Assessment.submitResults();
      }
      this.pendingAssessment = null;
    } else if (this.pendingEntry) {
      const entry = this.pendingEntry;
      const idx = State.checkins.findIndex(c => c.date === entry.date);
      if (idx >= 0) State.checkins[idx] = entry;
      else State.checkins.push(entry);
      await State.saveCheckins();
      this.pendingEntry = null;
      Home.refresh();
      showScreen('home');
    } else {
      showScreen('home');
    }
  },

  async savePendingAndGoHome() {
    if (this.pendingEntry) {
      const entry = this.pendingEntry;
      const idx = State.checkins.findIndex(c => c.date === entry.date);
      if (idx >= 0) State.checkins[idx] = entry;
      else State.checkins.push(entry);
      await State.saveCheckins();
      this.pendingEntry = null;
    }
    if (this.pendingAssessment) {
      this.pendingAssessment = null;
    }
    Home.refresh();
    showScreen('home');
  }
};

// ============================================
// BREATHING MODULE
// ============================================

const BREATHE_THEMES = {
  calm: { gradient: ['#5cb8b2', '#2a6b68'], shadow: 'rgba(92,184,178,0.35)' },
  warm: { gradient: ['#e8845c', '#8a4030'], shadow: 'rgba(232,132,92,0.35)' },
  focus: { gradient: ['#6e8efb', '#3a4f9a'], shadow: 'rgba(110,142,251,0.35)' },
  night: { gradient: ['#7c6bc4', '#3d2e6b'], shadow: 'rgba(124,107,196,0.35)' }
};

const BREATHE_PATTERNS = {
  relaxed: { inhale: 4, hold1: 4, exhale: 4, hold2: 4, cycles: 4, label: '4-4-4-4 Box' },
  calm478: { inhale: 4, hold1: 7, exhale: 8, hold2: 0, cycles: 4, label: '4-7-8 Calm' },
  simple: { inhale: 4, hold1: 0, exhale: 6, hold2: 0, cycles: 6, label: '4-6 Simple' }
};

const Breathe = {
  running: false,
  timer: null,
  cycle: 0,
  phase: 'idle',
  pattern: BREATHE_PATTERNS.relaxed,
  themeKey: 'calm',
  countdown: 0,
  countdownInterval: null,

  patternKeys: ['relaxed', 'calm478', 'simple'],
  currentPatternIndex: 0,

  init() {
    document.getElementById('breathe-toggle').addEventListener('click', () => this.toggle());
    document.getElementById('breathe-exit').addEventListener('click', () => this.exit());
    document.getElementById('breathe-pattern').addEventListener('click', () => this.cyclePattern());
  },

  cyclePattern() {
    if (this.running) return;
    this.currentPatternIndex = (this.currentPatternIndex + 1) % this.patternKeys.length;
    this.pattern = BREATHE_PATTERNS[this.patternKeys[this.currentPatternIndex]];
    document.getElementById('breathe-cycle').textContent = `${this.pattern.label} · ${this.pattern.cycles} cycles`;
  },

  reset() {
    this.stop();
    this.cycle = 0;
    this.phase = 'idle';
    this.themeKey = State.config.breatheTheme || 'calm';
    this.updateOrb();
    document.getElementById('breathe-label').textContent = 'Tap Start';
    document.getElementById('breathe-timer').textContent = '';
    document.getElementById('breathe-cycle').textContent =
      `${this.pattern.label} · ${this.pattern.cycles} cycles`;
    document.getElementById('breathe-toggle').textContent = 'Start';
    const orb = document.getElementById('breathe-orb');
    orb.classList.remove('inhale', 'exhale', 'hold');
    orb.style.transform = 'scale(1)';
  },

  toggle() {
    if (this.running) this.stop();
    else this.start();
  },

  start() {
    this.running = true;
    this.cycle = 1;
    document.getElementById('breathe-toggle').textContent = 'Stop';
    this.runPhase('inhale');
  },

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    clearInterval(this.countdownInterval);
    const orb = document.getElementById('breathe-orb');
    orb.classList.remove('inhale', 'exhale', 'hold');
    orb.style.transition = 'transform 0.5s ease, box-shadow 0.5s ease';
    orb.style.transform = 'scale(1)';
    document.getElementById('breathe-toggle').textContent = 'Start';
    document.getElementById('breathe-label').textContent = 'Tap Start';
    document.getElementById('breathe-timer').textContent = '';
  },

  runPhase(phase) {
    if (!this.running) return;
    this.phase = phase;
    const orb = document.getElementById('breathe-orb');
    const label = document.getElementById('breathe-label');
    const timerEl = document.getElementById('breathe-timer');
    const cycleEl = document.getElementById('breathe-cycle');

    orb.classList.remove('inhale', 'exhale', 'hold');

    let duration = 0;

    if (phase === 'inhale') {
      duration = this.pattern.inhale;
      label.textContent = 'Breathe In';
      orb.style.transition = `transform ${duration}s cubic-bezier(0.4,0,0.2,1), box-shadow ${duration}s ease`;
      orb.style.transform = 'scale(1.45)';
      orb.style.boxShadow = `0 0 50px ${BREATHE_THEMES[this.themeKey].shadow}`;
      orb.classList.add('inhale');
    } else if (phase === 'hold1') {
      duration = this.pattern.hold1;
      if (duration === 0) { this.runPhase('exhale'); return; }
      label.textContent = 'Hold';
      orb.classList.add('hold');
    } else if (phase === 'exhale') {
      duration = this.pattern.exhale;
      label.textContent = 'Breathe Out';
      orb.style.transition = `transform ${duration}s cubic-bezier(0.4,0,0.2,1), box-shadow ${duration}s ease`;
      orb.style.transform = 'scale(0.85)';
      orb.style.boxShadow = `0 0 15px ${BREATHE_THEMES[this.themeKey].shadow.replace('0.35', '0.15')}`;
      orb.classList.add('exhale');
    } else if (phase === 'hold2') {
      duration = this.pattern.hold2;
      if (duration === 0) { this.nextCycle(); return; }
      label.textContent = 'Hold';
      orb.classList.add('hold');
    }

    cycleEl.textContent = `Cycle ${this.cycle} / ${this.pattern.cycles}`;

    this.countdown = duration;
    timerEl.textContent = `${this.countdown}s`;
    clearInterval(this.countdownInterval);
    this.countdownInterval = setInterval(() => {
      this.countdown--;
      if (this.countdown >= 0) timerEl.textContent = `${this.countdown}s`;
    }, 1000);

    const nextPhases = { inhale: 'hold1', hold1: 'exhale', exhale: 'hold2', hold2: 'next' };
    this.timer = setTimeout(() => {
      clearInterval(this.countdownInterval);
      if (nextPhases[phase] === 'next') {
        this.nextCycle();
      } else {
        this.runPhase(nextPhases[phase]);
      }
    }, duration * 1000);
  },

  nextCycle() {
    this.cycle++;
    if (this.cycle > this.pattern.cycles) {
      this.complete();
    } else {
      this.runPhase('inhale');
    }
  },

  complete() {
    this.running = false;
    clearTimeout(this.timer);
    clearInterval(this.countdownInterval);
    const orb = document.getElementById('breathe-orb');
    orb.classList.remove('inhale', 'exhale', 'hold');
    orb.style.transition = 'transform 1s ease, box-shadow 1s ease';
    orb.style.transform = 'scale(1)';
    document.getElementById('breathe-label').textContent = 'Session complete';
    document.getElementById('breathe-timer').textContent = '✓';
    document.getElementById('breathe-cycle').textContent = 'Well done';
    document.getElementById('breathe-toggle').textContent = 'Restart';
  },

  updateOrb() {
    const orb = document.getElementById('breathe-orb');
    const theme = BREATHE_THEMES[this.themeKey];
    orb.style.background = `radial-gradient(circle at 38% 38%, ${theme.gradient[0]}, ${theme.gradient[1]})`;
  },

  exit() {
    this.stop();
    Home.refresh();
    showScreen('home');
  }
};

// ============================================
// HISTORY & TRENDS
// ============================================

const History = {
  init() {
    document.getElementById('history-back').addEventListener('click', () => {
      Home.refresh();
      showScreen('home');
    });
  },

  refresh() {
    this.renderChart();
    this.renderStats();
    this.renderList();
  },

  renderChart() {
    const container = document.getElementById('history-chart');
    const entries = State.checkins.slice(-7);
    if (entries.length === 0) {
      container.innerHTML = '<p style="padding:6vh 4vw;color:var(--text-muted);font-size:3vw;">No data yet. Complete a check-in to see trends.</p>';
      return;
    }
    let html = '<div class="chart-bar-group">';
    entries.forEach(e => {
      const h = Math.max(5, (e.mood / 10) * 100);
      html += `<div class="chart-bar" style="height:${h}%" title="${e.date}: ${e.mood}"></div>`;
    });
    html += '</div>';
    html += '<div class="chart-label">';
    entries.forEach(e => {
      const d = e.date.split('-');
      html += `<span>${d[1]}/${d[2]}</span>`;
    });
    html += '</div>';
    container.innerHTML = html;
  },

  renderStats() {
    const container = document.getElementById('history-stats');
    const recent = State.checkins.slice(-7);
    if (recent.length === 0) {
      container.innerHTML = '';
      return;
    }

    const avgMood = (recent.reduce((s, e) => s + e.mood, 0) / recent.length).toFixed(1);
    const avgEnergy = (recent.reduce((s, e) => s + e.energy, 0) / recent.length).toFixed(1);
    const avgAnxiety = (recent.reduce((s, e) => s + e.anxiety, 0) / recent.length).toFixed(1);
    const avgSleep = (recent.reduce((s, e) => s + e.sleep, 0) / recent.length).toFixed(1);

    container.innerHTML = `
      <div class="stat-card"><div class="stat-val">${avgMood}</div><div class="stat-label">Mood</div></div>
      <div class="stat-card"><div class="stat-val">${avgEnergy}</div><div class="stat-label">Energy</div></div>
      <div class="stat-card"><div class="stat-val">${avgAnxiety}</div><div class="stat-label">Anxiety</div></div>
      <div class="stat-card"><div class="stat-val">${avgSleep}</div><div class="stat-label">Sleep</div></div>
    `;
  },

  renderList() {
    const container = document.getElementById('history-list');
    const entries = State.checkins.slice(-5).reverse();
    if (entries.length === 0) {
      container.innerHTML = '';
      return;
    }
    let html = '';
    entries.forEach(e => {
      html += `<div class="history-entry">
        <span class="history-entry-date">${e.date}</span>
        <span class="history-entry-mood">Mood ${e.mood} · Energy ${e.energy}</span>
      </div>`;
    });
    container.innerHTML = html;
  }
};

// ============================================
// SETTINGS
// ============================================

const Settings = {
  init() {
    document.getElementById('settings-back').addEventListener('click', () => {
      Home.refresh();
      showScreen('home');
    });
  },

  refresh() {
    const list = document.getElementById('settings-list');
    const c = State.config;
    list.innerHTML = `
      <div class="setting-item">
        <span>Check-in time</span>
        <span class="setting-value">${String(c.checkinHour).padStart(2, '0')}:${String(c.checkinMin).padStart(2, '0')}</span>
      </div>
      <div class="setting-item" id="setting-phq9">
        <span>PHQ-9</span>
        <span class="setting-value">${c.phq9Enabled ? 'On' : 'Off'}</span>
      </div>
      <div class="setting-item" id="setting-gad7">
        <span>GAD-7</span>
        <span class="setting-value">${c.gad7Enabled ? 'On' : 'Off'}</span>
      </div>
      <div class="setting-item" id="setting-contrast">
        <span>High contrast</span>
        <span class="setting-value">${c.highContrast ? 'On' : 'Off'}</span>
      </div>
      <div class="setting-item" id="setting-motion">
        <span>Reduced motion</span>
        <span class="setting-value">${c.reducedMotion ? 'On' : 'Off'}</span>
      </div>
      <div class="setting-item" id="setting-theme">
        <span>Breathe theme</span>
        <span class="setting-value">${c.breatheTheme || 'calm'}</span>
      </div>
      <div class="setting-item" id="setting-reset">
        <span style="color:var(--accent-alert)">Reset all data</span>
        <span class="setting-value">→</span>
      </div>
    `;

    document.getElementById('setting-phq9').addEventListener('click', () => this.toggleSetting('phq9Enabled'));
    document.getElementById('setting-gad7').addEventListener('click', () => this.toggleSetting('gad7Enabled'));
    document.getElementById('setting-contrast').addEventListener('click', () => {
      this.toggleSetting('highContrast');
      State.applyAccessibility();
    });
    document.getElementById('setting-motion').addEventListener('click', () => {
      this.toggleSetting('reducedMotion');
      State.applyAccessibility();
    });
    document.getElementById('setting-theme').addEventListener('click', () => this.cycleTheme());
    document.getElementById('setting-reset').addEventListener('click', () => this.resetData());
  },

  async toggleSetting(key) {
    State.config[key] = !State.config[key];
    await State.saveConfig();
    this.refresh();
  },

  async cycleTheme() {
    const themes = Object.keys(BREATHE_THEMES);
    const idx = themes.indexOf(State.config.breatheTheme || 'calm');
    State.config.breatheTheme = themes[(idx + 1) % themes.length];
    await State.saveConfig();
    this.refresh();
  },

  async resetData() {
    State.config = { ...DEFAULT_CONFIG };
    State.checkins = [];
    State.assessments = [];
    await State.saveConfig();
    await State.saveCheckins();
    await State.saveAssessments();
    State.applyAccessibility();
    showScreen('welcome');
  }
};

// ============================================
// SCROLL WHEEL HANDLING
// ============================================

function initScrollWheel() {
  const getActiveScrollBox = () => {
    const screen = State.currentScreen;
    if (screen === 'checkin') return document.querySelector('#screen-checkin .checkin-question');
    if (screen === 'assessment') return document.querySelector('#screen-assessment .assess-question');
    return null;
  };

  const attemptNativeScroll = (direction) => {
    const box = getActiveScrollBox();
    if (!box) return false;

    // Check if the text actually overflows the container
    if (box.scrollHeight > box.clientHeight) {
      const isAtTop = box.scrollTop === 0;
      const isAtBottom = Math.abs(box.scrollHeight - box.scrollTop - box.clientHeight) <= 1;

      const scrollAmount = 40; // Pixels per wheel click

      if (direction === 'down' && !isAtBottom) {
        box.scrollBy({ top: scrollAmount, behavior: 'smooth' });
        return true;
      }

      if (direction === 'up' && !isAtTop) {
        box.scrollBy({ top: -scrollAmount, behavior: 'smooth' });
        return true;
      }
    }
    return false; // Text fit perfectly, or we reached the end of the scroll
  };

  window.addEventListener('scrollUp', () => {
    if (attemptNativeScroll('up')) return; // Prioritize reading text

    const screen = State.currentScreen;
    if (screen === 'checkin') {
      const q = CHECKIN_QUESTIONS[Checkin.step];
      Checkin.setSliderValue(Checkin.values[q.key] + 1);
    } else if (screen === 'breathe') {
      const themes = Object.keys(BREATHE_THEMES);
      const idx = themes.indexOf(Breathe.themeKey);
      Breathe.themeKey = themes[(idx + 1) % themes.length];
      Breathe.updateOrb();
    }
  });

  window.addEventListener('scrollDown', () => {
    if (attemptNativeScroll('down')) return; // Prioritize reading text

    const screen = State.currentScreen;
    if (screen === 'checkin') {
      const q = CHECKIN_QUESTIONS[Checkin.step];
      Checkin.setSliderValue(Checkin.values[q.key] - 1);
    } else if (screen === 'breathe') {
      const themes = Object.keys(BREATHE_THEMES);
      const idx = themes.indexOf(Breathe.themeKey);
      Breathe.themeKey = themes[(idx - 1 + themes.length) % themes.length];
      Breathe.updateOrb();
    }
  });
}

// ============================================
// SIDE BUTTON (non-remapped, just navigate back)
// ============================================

function initSideButton() {
  window.addEventListener('sideClick', () => {
    const screen = State.currentScreen;
    if (screen === 'checkin' || screen === 'assessment' || screen === 'breathe' ||
      screen === 'history' || screen === 'settings' || screen === 'assess-result' ||
      screen === 'safety') {
      if (screen === 'breathe') Breathe.stop();
      Home.refresh();
      showScreen('home');
    }
  });
}

// ============================================
// WELCOME SCREEN TAP
// ============================================

function initWelcome() {
  document.getElementById('screen-welcome').addEventListener('click', () => {
    if (State.config.setupComplete) {
      Home.refresh();
      showScreen('home');
    } else {
      showScreen('setup');
    }
  });
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', async () => {
  await State.init();

  Setup.init();
  Home.init();
  Checkin.init();
  Assessment.init();
  Safety.init();
  Breathe.init();
  History.init();
  Settings.init();
  initScrollWheel();
  initSideButton();
  initWelcome();

  if (State.config.setupComplete) {
    Home.refresh();
    showScreen('home');
  } else {
    showScreen('welcome');
  }

  if (typeof PluginMessageHandler === 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('sideClick'));
      }
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('scrollUp'));
      }
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('scrollDown'));
      }
    });
  }
});
