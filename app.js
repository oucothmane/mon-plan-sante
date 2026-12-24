/* ==========================================================================
   Mon Plan Santé — Logique Apple Natif Premium (app.js)
   - Zéro valeur en dur : toutes les données lues depuis les fichiers JSON
   - Split (Anneau Fitness, coches par série, minuteur repos flottant, charges ±)
   - Courses (Liste 4/6/8/10 j, Aliments par jour modifiables, Compléments hors calcul avec timing)
   - Cardio (Durée ON/OFF, tapis incliné, paliers), Mes charges (deltas), Réglages
   ========================================================================== */

(function () {
  'use strict';

  // ==========================================================================
  // 1. UTILITAIRES & DATES
  // ==========================================================================

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');

  const ymd = (d) =>
    d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  const dayNo = (s) => {
    const p = s.split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5);
  };

  const fromNo = (n) => new Date(n * 864e5).toISOString().slice(0, 10);

  const dateOf = (s) => {
    const p = s.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  };

  const longDate = (s) =>
    dateOf(s).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    });

  const shortDate = (s) =>
    dateOf(s).toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short'
    });

  const getToday = () => ymd(new Date());

  const num = (v) => parseFloat(String(v || '').replace(',', '.'));
  const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
  const fmtKg = (v) => String(v).replace('.', ',');
  const spoon = (x) => String(Math.max(0.5, Math.round(x * 2) / 2)).replace('.', ',');
  const fmtRest = (s) =>
    s >= 60 ? Math.floor(s / 60) + '′' + (s % 60 ? pad(s % 60) : '') : s + ' s';
  const cleanTitle = (s) =>
    String(s || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '').trim();
  const escHtml = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const CHECK =
    '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const CHECK_SM =
    '<svg class="ic" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const PILL =
    '<svg class="ic" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/></svg>';
  const CLOCK =
    '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>';
  const CHEVRON =
    '<svg class="ic" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  const SESS_RING_CIRC = 182.21;

  const TITLES = {
    seance: 'Split',
    charges: 'Mes charges',
    courses: 'Courses',
    quotidien: 'Aliments / jour',
    recettes: 'Recettes',
    cardio: 'Cardio',
    kcal: 'Réglages'
  };

  // ==========================================================================
  // 2. CONFIGURATION CHARGÉE DEPUIS LES FICHIERS JSON
  // ==========================================================================

  const NE = window.NutritionEngine;
  let KCAL_MIN = NE.RULE_CONFIG.kcalMin;
  let KCAL_MAX = NE.RULE_CONFIG.kcalMax;
  let DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal || 2100;
  const PROFILE_DEFAULT = Object.assign({}, NE.DEFAULT_PROFILE, {
    auto: true,
    dietAdhered: true,
    kcalFloor: KCAL_MIN
  });

  let TECH = {};
  let DELOAD_MAX_SETS = 2;
  let DEFAULT_STEP_KG = 2.5;
  let SESSIONS = {};
  let ALT_EX = {};
  let DEFAULT_KG = {};
  let STEP_KG = {};
  let CYCLE = [];
  let RECOVERY = [];
  let RECOVERY_DURATION = '~14 min';
  let OFF_DAYS = [];
  let SHOP_RULES = null;
  let SPLIT_RULES = {};
  let RECIPES = null;

  const techSteps = (tech) => (tech ? tech.steps || 2 : 0);
  const techOf = (e, dl) => (dl ? null : TECH[e.tech] || null);
  const defKg = (e) => DEFAULT_KG[e.n];
  const stepFor = (e) => STEP_KG[e.n] || DEFAULT_STEP_KG;
  const onDaysList = () => CYCLE.map((x, k) => (x ? k : -1)).filter((k) => k >= 0);

  function normalizeEx(rawEx) {
    const t = rawEx.tech ? TECH[rawEx.tech] : null;
    const baseSets = Number(rawEx.sets) || 3;
    const item = {
      block: rawEx.block || '',
      m: rawEx.m || '',
      n: rawEx.n || '',
      short: rawEx.short || '',
      note: rawEx.note || '',
      sets: baseSets + (t ? techSteps(t) : 0),
      reps: rawEx.reps || '',
      rir: rawEx.rir || '',
      tempo: rawEx.tempo || '',
      rest: Number(rawEx.rest) || 90,
      restTxt: rawEx.restTxt || '',
      opt: !!rawEx.opt,
      skipDeload: !!rawEx.skipDeload,
      poly: !!rawEx.poly,
      superset: rawEx.superset || '',
      supersetHead: rawEx.supersetHead || ''
    };
    if (rawEx.tech) item.tech = rawEx.tech;
    if (rawEx.defaultKg != null) DEFAULT_KG[item.n] = Number(rawEx.defaultKg);
    if (rawEx.stepKg != null) STEP_KG[item.n] = Number(rawEx.stepKg);
    return item;
  }

  function applySplitConfig(split) {
    if (!split || typeof split !== 'object') return;
    TECH = split.tech || {};
    SPLIT_RULES = split.rules || {};
    DELOAD_MAX_SETS = Number(split.deloadMaxSets) || 2;
    DEFAULT_STEP_KG = Number(split.defaultStepKg) || 2.5;
    CYCLE = Array.isArray(split.cycleKeys) ? split.cycleKeys.slice() : [];
    RECOVERY = Array.isArray(split.recovery) ? split.recovery : [];
    RECOVERY_DURATION = split.recoveryDuration || '~14 min';
    OFF_DAYS = CYCLE.map((x, k) => (x ? -1 : k)).filter((k) => k >= 0);

    SESSIONS = {};
    ALT_EX = {};
    DEFAULT_KG = {};
    STEP_KG = {};

    const rawAlts = split.altExercises || {};
    Object.keys(rawAlts).forEach((aKey) => {
      if (Array.isArray(rawAlts[aKey])) {
        ALT_EX[aKey] = rawAlts[aKey].map(normalizeEx);
      }
    });

    const rawSessions = split.sessions || {};
    Object.keys(rawSessions).forEach((sKey) => {
      const s = rawSessions[sKey];
      const exList = (s.ex || []).map((rawEx) => {
        if (rawEx.altKey && ALT_EX[rawEx.altKey]) {
          return {
            isAlt: true,
            altKey: rawEx.altKey,
            variants: ALT_EX[rawEx.altKey]
          };
        }
        return normalizeEx(rawEx);
      });
      SESSIONS[sKey] = {
        day: s.day || '',
        short: s.short || sKey,
        label: s.label || s.short || sKey,
        title: s.title || sKey,
        sub: s.sub || '',
        ex: exList
      };
    });
  }

  async function loadJsonConfigs() {
    if (typeof fetch !== 'function') return;
    const fetchJson = (url) =>
      fetch(url, { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    const [rules, foods, meals, courses, split] = await Promise.all([
      fetchJson('./plan-rules.json'),
      fetchJson('./foods.json'),
      fetchJson('./meals.json'),
      fetchJson('./courses.json'),
      fetchJson('./split.json')
    ]);
    if (rules) NE.applyConfig(rules);
    if (foods && foods.foods) {
      NE.applyConfig({ foods: foods.foods, foodsGroupOrder: foods.groupOrder });
    }
    if (meals && meals.mealMeta) NE.applyConfig({ mealMeta: meals.mealMeta });
    if (meals && meals.recipes) RECIPES = meals.recipes;
    if (courses && courses.shopRules) SHOP_RULES = courses.shopRules;
    if (split) applySplitConfig(split);

    KCAL_MIN = NE.RULE_CONFIG.kcalMin;
    KCAL_MAX = NE.RULE_CONFIG.kcalMax;
    DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal || 2100;
    Object.assign(PROFILE_DEFAULT, NE.DEFAULT_PROFILE, {
      kcalFloor: KCAL_MIN
    });
  }

  // ==========================================================================
  // 3. CONFIRM SHEET & MINUTEUR DE REPOS FLOTTANT
  // ==========================================================================

  let confirmResolver = null;
  function askConfirm({ title, message, confirmLabel = 'Confirmer', danger = false }) {
    const wrap = $('confirmSheet');
    if (!wrap) return Promise.resolve(window.confirm(message || title));
    $('confirmTitle').textContent = title || 'Confirmer';
    $('confirmMsg').textContent = message || '';
    const okBtn = $('confirmOkBtn');
    okBtn.textContent = confirmLabel;
    okBtn.className = 'btn' + (danger ? ' is-danger' : '');
    wrap.hidden = false;
    okBtn.focus();
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  function resolveConfirm(ans) {
    if ($('confirmSheet')) $('confirmSheet').hidden = true;
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(!!ans);
    }
  }

  function playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch (e) {}
  }

  let restState = { total: 0, endAt: 0, label: '', iv: null };

  function stopRestTimer() {
    if (restState.iv) clearInterval(restState.iv);
    restState = { total: 0, endAt: 0, label: '', iv: null };
    if ($('restIsland')) $('restIsland').hidden = true;
    if ($('app')) $('app').classList.remove('has-rest-timer');
  }

  function renderRestTimer() {
    const island = $('restIsland');
    if (!island || !restState.endAt) return;
    const remMs = restState.endAt - Date.now();
    const remSec = Math.max(0, Math.ceil(remMs / 1000));
    const m = Math.floor(remSec / 60);
    const s = remSec % 60;
    if ($('restTimerVal')) $('restTimerVal').textContent = `${m}:${pad(s)}`;
    if ($('restTimerLabel')) $('restTimerLabel').textContent = restState.label || 'Repos';
    if ($('restRingFg') && restState.total > 0) {
      const ratio = Math.max(0, Math.min(1, remSec / restState.total));
      $('restRingFg').style.strokeDashoffset = (88 * (1 - ratio)).toFixed(2);
    }
    if (remSec <= 0) {
      playBeep();
      if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) {}
      stopRestTimer();
    }
  }

  function startRestTimer(seconds, label) {
    const sec = Math.max(10, Math.round(Number(seconds) || 90));
    if (restState.iv) clearInterval(restState.iv);
    restState.total = sec;
    restState.endAt = Date.now() + sec * 1000;
    restState.label = label || 'Repos';
    if ($('restIsland')) $('restIsland').hidden = false;
    if ($('app')) $('app').classList.add('has-rest-timer');
    renderRestTimer();
    restState.iv = setInterval(renderRestTimer, 250);
  }

  function adjustRestTimer(deltaSec) {
    if (!restState.endAt) return;
    const nextEnd = restState.endAt + deltaSec * 1000;
    const remSec = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
    if (remSec <= 0) {
      stopRestTimer();
      return;
    }
    restState.endAt = nextEnd;
    if (remSec > restState.total) restState.total = remSec;
    renderRestTimer();
  }

  // ==========================================================================
  // 4. DÉMARRAGE & ÉTAT DE L'APPLICATION (LOCALSTORAGE)
  // ==========================================================================

  const KEY = 'mon-plan-repas-v1';
  const TABS = ['seance', 'charges', 'courses', 'quotidien', 'recettes', 'cardio', 'kcal'];

  async function initApp() {
    await loadJsonConfigs();

    const initToday = getToday();
    let st = {
      day: 'on',
      tab: 'seance',
      cart: {},
      dailyFood: {},
      cycleStart: null,
      dayAutoDate: '',
      viewIdx: 0,
      altParity: {},
      log: { date: initToday, done: {}, reps: {} },
      deloadUntil: null,
      loads: {},
      hist: {},
      shopDays: 8,
      cardio: {},
      cardioTier: null
    };

    try {
      const raw = localStorage.getItem(KEY);
      if (raw) st = Object.assign(st, JSON.parse(raw));
    } catch (e) {}

    st.dailyFood = st.dailyFood && typeof st.dailyFood === 'object' ? st.dailyFood : {};
    st.cardio = st.cardio || {};
    st.cart = st.cart || {};
    st.altParity = st.altParity || {};
    st.loads = st.loads || {};
    st.hist = st.hist || {};
    if (st.shopDays === 7 || st.shopDays === 3) st.shopDays = 8;
    delete st.profile;

    if (!st.v45SingleMode) {
      const oldPh = st.phase === 'maintien' ? 'maintien' : 'seche';
      if (st.cardioTargets && st.cardioTargets[oldPh] && typeof st.cardioTargets[oldPh] === 'object') {
        st.cardio = Object.assign({}, st.cardioTargets[oldPh]);
      }
      delete st.phase;
      delete st.targets;
      delete st.cardioTargets;
      st.v45SingleMode = true;
    }
    delete st.shakerVer;
    ['rice', 'pasta_semi', 'muesli', 'rice_cake', 'oats', 'mustard', 'ketchup', 'peanut_butter', 'whey', 'creatine'].forEach((id) => {
      if (st.dailyFood && st.dailyFood[id] != null) delete st.dailyFood[id];
      if (st.cart && id !== 'whey' && id !== 'creatine' && st.cart[id]) delete st.cart[id];
    });

    const splitSig = CYCLE.join(',');
    if (CYCLE.length && (st.cycleLen !== CYCLE.length || st.splitSig !== splitSig)) {
      st.cycleLen = CYCLE.length;
      st.splitSig = splitSig;
      st.cycleStart = null;
      st.viewIdx = 0;
      st.dayAutoDate = '';
      st.altParity = {};
      st.log = { date: getToday(), done: {}, reps: {} };
    }
    if (!st.v53SplitFirst) {
      st.tab = 'seance';
      st.v53SplitFirst = true;
    }
    if (st.tab === 'valeurs') st.tab = 'quotidien';
    if (TABS.indexOf(st.tab) < 0) st.tab = 'seance';

    let cycToolsOpen = false;
    let hideCheckedCart = false;

    function cycleIdx() {
      if (!st.cycleStart || !CYCLE.length) return null;
      const n = dayNo(getToday()) - dayNo(st.cycleStart);
      return ((n % CYCLE.length) + CYCLE.length) % CYCLE.length;
    }

    function syncDay() {
      const i = cycleIdx();
      if (i === null) return;
      st.day = i % 2 === 0 ? 'on' : 'off';
      st.dayAutoDate = getToday();
    }

    function setTodayAs(i) {
      st.cycleStart = fromNo(dayNo(getToday()) - i);
      syncDay();
    }

    function shiftCycle() {
      if (!st.cycleStart) return;
      st.cycleStart = fromNo(dayNo(st.cycleStart) + 1);
      syncDay();
      st.viewIdx = cycleIdx();
    }

    let peek = null;
    function syncDayRollover() {
      const curDay = getToday();
      let changed = false;
      if (st.eatenDate !== curDay) {
        st.eaten = {};
        st.eatenDate = curDay;
        changed = true;
      }
      if (!st.log || st.log.date !== curDay) {
        st.log = { date: curDay, done: {}, reps: {} };
        changed = true;
      }
      st.log.reps = st.log.reps || {};
      if (st.deloadUntil && dayNo(curDay) >= dayNo(st.deloadUntil)) {
        st.deloadUntil = null;
        changed = true;
      }
      const ti = cycleIdx();
      if (ti !== null && st.dayAutoDate !== curDay) {
        st.viewIdx = ti;
        syncDay();
        peek = null;
        changed = true;
      } else if (ti !== null) {
        st.viewIdx = ti;
      }
      return changed;
    }

    syncDayRollover();

    const viewIdx = () => {
      const ti = cycleIdx();
      return peek !== null && ti !== null ? peek : ti;
    };
    const viewDay = () => {
      const v = viewIdx();
      return v === null ? st.day : v % 2 === 0 ? 'on' : 'off';
    };

    function save() {
      try {
        localStorage.setItem(KEY, JSON.stringify(st));
      } catch (e) {}
    }
    save();

    const food = (id) => NE.getFood(id);
    const profile = () =>
      Object.assign({}, NE.DEFAULT_PROFILE, {
        auto: true,
        dietAdhered: true,
        kcalFloor: KCAL_MIN
      });

    function engineProfile() {
      return Object.assign({}, profile(), {
        actualAvgIntakeKcal: DEFAULT_KCAL
      });
    }

    // ==========================================================================
    // 5. HISTORIQUE DES CHARGES
    // ==========================================================================

    function recordLoadHistory(name, kg) {
      if (!name || !isFinite(Number(kg))) return;
      const curDay = getToday();
      const val = Math.round(Number(kg) * 100) / 100;
      st.hist = st.hist || {};
      const list = Array.isArray(st.hist[name]) ? st.hist[name] : (st.hist[name] = []);
      const last = list[list.length - 1];
      if (last && last.d === curDay) {
        last.kg = val;
      } else {
        list.push({ d: curDay, kg: val });
        if (list.length > 24) list.splice(0, list.length - 24);
      }
    }

    function lastTime(name) {
      const h = st.hist[name] || [];
      return h.length ? h[h.length - 1] : null;
    }

    function loadDelta(name) {
      const h = st.hist[name] || [];
      if (h.length < 2) return null;
      const diff = Math.round((Number(h[h.length - 1].kg) - Number(h[h.length - 2].kg)) * 100) / 100;
      return isFinite(diff) && diff !== 0 ? diff : null;
    }

    // ==========================================================================
    // 6. ALIMENTS PAR JOUR (ESTIMATION DES COURSES — COMPLÉMENTS HORS CALCUL)
    // ==========================================================================

    function complementIdSet() {
      const set = new Set(['whey', 'creatine']);
      const comps = (SHOP_RULES && SHOP_RULES.complements) || [];
      comps.forEach((c) => {
        if (c && c.id) set.add(c.id);
      });
      return set;
    }

    function defaultDailyFoodMap() {
      const compIds = complementIdSet();
      const sauceReserve = Math.max(0, Number(NE.RULE_CONFIG && NE.RULE_CONFIG.sauceReserveKcal) || 0);
      const minKcal = Number(NE.RULE_CONFIG && NE.RULE_CONFIG.kcalMin) || 2000;
      const foodBudget = Math.max(minKcal, DEFAULT_KCAL - sauceReserve);
      const plan = NE.buildMealPlan(engineProfile(), 'on', {
        overrideKcal: foodBudget
      });
      const map = {};
      (plan.meals || []).forEach((m) => {
        (m.items || []).forEach((i) => {
          if (!i || !i.f || compIds.has(i.f)) return;
          map[i.f] = (map[i.f] || 0) + (Number(i.g) || 0);
        });
      });
      Object.keys(map).forEach((k) => {
        map[k] = Math.round(map[k]);
      });
      return map;
    }

    function dailyFoodGrams(id, defaultsMap) {
      if (complementIdSet().has(id)) return 0;
      const cust = st.dailyFood && st.dailyFood[id];
      if (cust != null && isFinite(Number(cust)) && Number(cust) >= 0) {
        return Math.round(Number(cust));
      }
      const defs = defaultsMap || defaultDailyFoodMap();
      return Math.round(defs[id] || 0);
    }

    function hasCustomDailyFood(defaultsMap) {
      const defs = defaultsMap || defaultDailyFoodMap();
      const compIds = complementIdSet();
      return Object.keys(st.dailyFood || {}).some((id) => {
        if (compIds.has(id)) return false;
        const v = Number(st.dailyFood[id]);
        return isFinite(v) && Math.round(v) !== Math.round(defs[id] || 0);
      });
    }

    function dailyFoodSections() {
      const rules = SHOP_RULES || {};
      const compIds = complementIdSet();
      const fresh = [];
      (rules.meats || []).forEach((x) => {
        if (!x || !x.id || compIds.has(x.id)) return;
        fresh.push({ id: x.id, label: x.label, rule: x, kind: 'meat' });
      });
      fresh.push({
        id: 'eggs',
        label: (food('eggs') && food('eggs').n) || 'Œufs entiers (calibre L)',
        rule: {
          id: 'eggs',
          eggWeightG: Number(rules.eggWeightG) || 56.7,
          eggBoxSize: Number(rules.eggBoxSize) || 12
        },
        kind: 'eggs'
      });
      (rules.fresh || []).forEach((x) => {
        if (!x || !x.id || x.fixed || compIds.has(x.id)) return;
        fresh.push({ id: x.id, label: x.label, rule: x, kind: 'fresh' });
      });

      const epicerie = [];
      (rules.epicerie || []).forEach((x) => {
        if (!x || !x.id || x.fixed || compIds.has(x.id)) return;
        epicerie.push({ id: x.id, label: x.label, rule: x, kind: x.type === 'oil' ? 'oil' : 'epicerie' });
      });

      return [
        { title: 'Frais', items: fresh },
        { title: 'Épicerie', items: epicerie }
      ];
    }

    function dailyUnitHint(id, grams, rule) {
      if (grams <= 0) return '';
      const rules = SHOP_RULES || {};
      if (id === 'eggs') {
        const eggW = Number((rule && rule.eggWeightG) || rules.eggWeightG) || 56.7;
        const n = Math.round((grams / eggW) * 2) / 2;
        return `≈ ${String(n).replace('.', ',')} œuf${n > 1 ? 's' : ''}/j`;
      }
      if (id === 'olive_oil') {
        return `≈ ${spoon(grams / 5)} c. à café/j`;
      }
      if (rule && rule.unitWeightG) {
        const n = Math.round((grams / rule.unitWeightG) * 2) / 2;
        return `≈ ${String(n).replace('.', ',')} ${n > 1 ? rule.unitMany || rule.unitOne : rule.unitOne}/j`;
      }
      if (id === 'banana') {
        return grams >= 200
          ? '≈ 2 bananes/j'
          : grams >= 150
          ? '≈ 1,5 banane/j'
          : grams >= 100
          ? '≈ 1 banane/j'
          : '≈ ½ banane/j';
      }
      return '';
    }

    // ==========================================================================
    // 7. COPIE COURSES & SPLIT
    // ==========================================================================

    async function copyToClipboard(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (e) {}

      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (e) {}
      ta.remove();
      return copied;
    }

    function formatShoppingText() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const lines = [`Courses pour ${N} jours (compléments hors calcul)`];
      const dailyLines = [];
      dailyFoodSections().forEach((sec) => {
        sec.items.forEach((entry) => {
          const gDay = dailyFoodGrams(entry.id, defs);
          if (gDay > 0) {
            const hint = dailyUnitHint(entry.id, gDay, entry.rule);
            dailyLines.push(`- ${entry.label} : ${fmt(gDay)} g/j${hint ? ` (${hint})` : ''}`);
          }
        });
      });
      if (dailyLines.length) {
        lines.push('', 'Aliments par jour', ...dailyLines);
      }
      shopping().forEach((grp) => {
        if (!grp.items || !grp.items.length) return;
        lines.push('', grp.title);
        grp.items.forEach((it) => {
          const detail = [it.need, it.buy && it.buy !== 'Vérifier stock' ? it.buy : ''].filter(Boolean).join(' · ');
          lines.push(`- ${it.n}${detail ? ` : ${detail}` : ''}`);
        });
      });
      return lines.join('\n');
    }

    async function copyCourses(btn) {
      const copied = await copyToClipboard(formatShoppingText());
      if (!copied) {
        showToast('Copie impossible sur ce navigateur');
        return;
      }
      showToast('Courses copiées');
      if (btn) {
        btn.classList.add('is-copied');
        const label = btn.querySelector('strong');
        if (label) label.textContent = 'Courses copiées ✓';
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
          if (label) label.textContent = 'Copier les courses';
        }, 1800);
      }
    }

    function formatFullSplit() {
      const keys = Object.keys(SESSIONS);
      const labels = keys.map((k) => SESSIONS[k].label || SESSIONS[k].short || k);
      const isFullBody = keys.length > 0 && keys.every((k) => /^FB\d+$/i.test(k));
      const headLabel = isFullBody ? `Full Body (${labels.join(' / ')})` : `Split ${labels.join(' / ')}`;
      const lines = [`${headLabel} — ${CYCLE.length || 6} jours (1 ON / 1 OFF)`];
      const seenAlt = new Set();
      const altGroups = [];

      keys.forEach((sKey) => {
        const S = SESSIONS[sKey];
        const dayTag = S.day ? ` (${S.day})` : '';
        lines.push('', `${cleanTitle(S.title)}${dayTag}`);
        if (S.sub) lines.push(S.sub);
        let idx = 1;
        (S.ex || []).forEach((raw) => {
          if (raw.isAlt) {
            const vars = raw.variants || [];
            if (vars.length && vars.every((v) => v.opt)) {
              if (!seenAlt.has(raw.altKey)) {
                seenAlt.add(raw.altKey);
                altGroups.push(raw);
              }
              return;
            }
            if (vars.length) {
              const e0 = vars[0];
              const names = vars.map((v) => v.n).join(' ⇄ ');
              const muscles = [...new Set(vars.map((v) => v.m).filter(Boolean))].join(' / ');
              const restStr = e0.restTxt || fmtRest(e0.rest);
              lines.push(`${idx}. ${names}${muscles ? ` (${muscles})` : ''} — ${e0.sets} × ${e0.reps} · ${e0.rir} · ${restStr}`);
              idx++;
            }
            return;
          }
          const e = raw;
          const tech = techOf(e, false);
          const tSteps = techSteps(tech);
          const nNorm = tech ? e.sets - tSteps : e.sets;
          const setsTxt = tech
            ? tSteps > 1
              ? `${nNorm} × ${e.reps} + ${tSteps} paliers ${tech.n}`
              : `${nNorm} × ${e.reps} + ${tech.n}`
            : `${e.sets} × ${e.reps}`;
          const cur = st.loads[e.n];
          const kgVal = cur != null ? cur : defKg(e);
          const kgTxt = kgVal != null ? ` · ${fmtKg(kgVal)} kg` : '';
          const tempoTxt = e.tempo ? ` · Tempo ${e.tempo}` : '';
          const restStr = e.restTxt || fmtRest(e.rest);
          const muscle = e.m ? ` (${e.m})` : '';
          const ssTag = e.superset ? ` [Superset ${e.superset}]` : '';
          const numTxt = e.block || String(idx);
          lines.push(`${numTxt}. ${e.n}${muscle}${ssTag} — ${setsTxt} · ${e.rir}${tempoTxt} · ${restStr}${kgTxt}`);
          idx++;
        });
      });

      if (altGroups.length) {
        lines.push('', 'Fin de séance (alternance 1 séance sur 2)');
        altGroups.forEach((g) => {
          (g.variants || []).forEach((e) => {
            const cur = st.loads[e.n];
            const kgVal = cur != null ? cur : defKg(e);
            const kgTxt = kgVal != null ? ` · ${fmtKg(kgVal)} kg` : '';
            const tempoTxt = e.tempo ? ` · Tempo ${e.tempo}` : '';
            const restStr = e.restTxt || fmtRest(e.rest);
            lines.push(`- ${e.n} — ${e.sets} × ${e.reps} · ${e.rir}${tempoTxt} · ${restStr}${kgTxt}`);
          });
        });
      }

      if (RECOVERY.length) {
        lines.push('', `Jours OFF (Routine Posture · ${RECOVERY_DURATION})`);
        RECOVERY.forEach((routine, k) => {
          const items = routine.map((r) => `${r.n} (${r.d})`).join(', ');
          lines.push(RECOVERY.length > 1 ? `- Routine ${k + 1} : ${items}` : `- ${items}`);
        });
      }

      const cCfg = NE.RULE_CONFIG && NE.RULE_CONFIG.cardioTargets;
      const cOnDemand = NE.RULE_CONFIG && NE.RULE_CONFIG.cardioOnDemand;
      const cProto = NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol;
      const cTiers = cProto && Array.isArray(cProto.tiers) ? cProto.tiers : [];
      const activeTier = cTiers[activeCardioTierIdx()] || null;
      if (cCfg || cOnDemand || activeTier) {
        const parts = [];
        if (cCfg) parts.push(`ON ${Number(cCfg.on) || 0} min · OFF ${Number(cCfg.off) || 0} min`);
        if (activeTier && activeTier.level) {
          parts.push(`${activeTier.level}${activeTier.shortTag ? ` (${activeTier.shortTag})` : ''}`);
        }
        if (cOnDemand && cOnDemand.title) {
          const optTag = (activeTier && activeTier.shortTag) || cOnDemand.tag || '';
          parts.push(`Option : ${cOnDemand.title}${optTag ? ` (${optTag})` : ''}`);
        }
        lines.push('', `Cardio : ${parts.join(' · ')}`);
      }

      if (SPLIT_RULES && (SPLIT_RULES.progression || SPLIT_RULES.tempo || SPLIT_RULES.rest || SPLIT_RULES.posture || SPLIT_RULES.deload)) {
        lines.push('');
        if (SPLIT_RULES.tempo) lines.push(`Tempo : ${SPLIT_RULES.tempo}`);
        if (SPLIT_RULES.rest) lines.push(`Repos : ${SPLIT_RULES.rest}`);
        if (SPLIT_RULES.progression) lines.push(`Progression : ${SPLIT_RULES.progression}`);
        if (SPLIT_RULES.posture) lines.push(`Posture : ${SPLIT_RULES.posture}`);
        if (SPLIT_RULES.deload) lines.push(`Deload : ${SPLIT_RULES.deload}`);
      }

      return lines.join('\n');
    }

    async function copyFullSplit(btn) {
      const copied = await copyToClipboard(formatFullSplit());
      if (!copied) {
        showToast('Copie impossible sur ce navigateur');
        return;
      }
      showToast('Split copié');
      if (btn) {
        btn.classList.add('is-copied');
        const label = btn.querySelector('strong');
        if (label) label.textContent = 'Split copié ✓';
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
          if (label) label.textContent = 'Copier le split';
        }, 1800);
      }
    }

    // ==========================================================================
    // 8. RENDU : CYCLE, SPLIT & CHARGES
    // ==========================================================================

    function renderCycle() {
      const ti = cycleIdx();
      const vi = viewIdx();
      const N = CYCLE.length;
      const ask = ti === null;
      const i = ask ? null : vi;
      const S = i !== null && CYCLE[i] ? SESSIONS[CYCLE[i]] : null;
      const drawerOpen = ask || cycToolsOpen;

      $('todayName').textContent = ask
        ? 'Quel jour du cycle es-tu ?'
        : S
        ? cleanTitle(S.title)
        : 'Repos & Récupération';

      $('todayLab').textContent = ask
        ? 'Choisis ton jour de départ'
        : vi !== ti
        ? `Aperçu · J${vi + 1}/${N}`
        : `Aujourd’hui · J${ti + 1}/${N}`;

      $('todayPill').hidden = ask;
      $('todayPill').textContent = viewDay() === 'on' ? 'Jour ON' : 'Jour OFF';

      if ($('cycToolsBtn')) {
        $('cycToolsBtn').setAttribute('aria-expanded', String(drawerOpen));
      }
      if ($('cycDrawer')) {
        $('cycDrawer').hidden = !drawerOpen;
      }

      $('strip').innerHTML = CYCLE.map(
        (s, k) => `
        <button type="button" class="cyc${s ? ' is-train' : ''}${k === ti ? ' is-now' : ''}${
          k === vi && vi !== ti ? ' is-peek' : ''
        }" data-cyc="${k}"${k === ti ? ' aria-current="date"' : ''}>
          <small>J${k + 1}</small><b>${s ? SESSIONS[s].short : 'Off'}</b>
        </button>`
      ).join('');

      $('todayActs').hidden = ask || vi !== ti;
      $('backBtn').hidden = ask || vi === ti;
      if (!ask) $('backBtn').textContent = `Revenir à aujourd’hui (J${ti + 1})`;
      $('cycBar').classList.toggle('is-ask', ask);
      $('cycBar').classList.toggle('is-open', drawerOpen);
    }

    const deloadOn = () => !!st.deloadUntil && dayNo(getToday()) < dayNo(st.deloadUntil);
    const setsFor = (e, dl) => (dl ? Math.min(DELOAD_MAX_SETS, e.sets) : e.sets);
    const exOpenPref = {};

    const activeViewIdx = () => {
      const ti = cycleIdx();
      return ti !== null ? viewIdx() : st.viewIdx || 0;
    };

    function altVariantIdx(altKey, vi, listLen) {
      if (!listLen) return 0;
      const matchingDays = CYCLE.map((sKey, k) =>
        sKey && SESSIONS[sKey] && (SESSIONS[sKey].ex || []).some((it) => it && it.altKey === altKey) ? k : -1
      ).filter((k) => k >= 0);
      const days = matchingDays.length ? matchingDays : onDaysList();
      const pos = days.indexOf(vi);
      if (pos < 0) return 0;
      const ti = cycleIdx();
      let cycleNum = 0;
      if (ti !== null && st.cycleStart && CYCLE.length) {
        const n = dayNo(getToday()) - dayNo(st.cycleStart);
        cycleNum = Math.floor(n / CYCLE.length);
        if (vi < ti) cycleNum += 1;
      }
      const seq = cycleNum * days.length + pos;
      const offset = (st.altParity && Number(st.altParity[altKey])) || 0;
      return (((seq + offset) % listLen) + listLen) % listLen;
    }

    function recoveryIdxFor(vi) {
      const len = RECOVERY.length;
      if (!len) return 0;
      const offPos = OFF_DAYS.indexOf(vi);
      if (offPos < 0) return 0;
      const ti = cycleIdx();
      let cycleNum = 0;
      if (ti !== null && st.cycleStart && CYCLE.length) {
        const n = dayNo(getToday()) - dayNo(st.cycleStart);
        cycleNum = Math.floor(n / CYCLE.length);
        if (vi < ti) cycleNum += 1;
      }
      const seq = cycleNum * OFF_DAYS.length + offPos;
      const offset = (st.altParity && Number(st.altParity.recovery)) || 0;
      return (((seq + offset) % len) + len) % len;
    }

    const resolveEx = (s, slot, vi) => {
      const sess = SESSIONS[s];
      const item = sess && sess.ex[Number(slot)];
      if (!item) return null;
      if (item.isAlt) {
        const idx = vi != null ? vi : activeViewIdx();
        const vIdx = altVariantIdx(item.altKey, idx, item.variants.length);
        return Object.assign(
          { altKey: item.altKey, variantIdx: vIdx, variants: item.variants },
          item.variants[vIdx]
        );
      }
      return item;
    };

    function isExDone(prefix, e, dl) {
      const tech = techOf(e, dl);
      const tSteps = techSteps(tech);
      const nNorm = setsFor(e, dl) - tSteps;
      for (let k = 0; k < nNorm; k++) {
        if (!st.log.done[`${prefix}|${k}`]) return false;
      }
      return true;
    }

    function isExFullyDone(prefix, e, dl) {
      if (!isExDone(prefix, e, dl)) return false;
      const tech = techOf(e, dl);
      const tSteps = techSteps(tech);
      if (tech && tSteps > 0) {
        const nNorm = setsFor(e, dl) - tSteps;
        if (!st.log.done[`${prefix}|${nNorm}`]) return false;
      }
      return true;
    }

    function exHTML(s, e, i, dl, slot, isNext) {
      const nSets = setsFor(e, dl);
      const tech = techOf(e, dl);
      const tSteps = techSteps(tech);
      const nNorm = tech ? nSets - tSteps : nSets;
      const donePrefix = e.altKey ? `${s}|${slot}|v${e.variantIdx}` : `${s}|${slot}`;
      const all = isExDone(donePrefix, e, dl);
      const fullyDone = isExFullyDone(donePrefix, e, dl);

      let doneNorm = 0;
      for (let k = 0; k < nNorm; k++) {
        if (st.log.done[`${donePrefix}|${k}`]) doneNorm++;
      }

      const dividerHtml = e.altKey && e.opt
        ? `<p class="sec-div">Fin de séance · Alternance</p>`
        : '';

      const id = donePrefix;
      const isOpen = exOpenPref[id] != null ? exOpenPref[id] : isNext && !fullyDone;
      const kgVal = st.loads[e.n] != null ? st.loads[e.n] : defKg(e);
      const kgStr = kgVal != null ? `${fmtKg(kgVal)} kg` : '';
      const numLabel = e.block || (e.opt ? '+' : String(i + 1));

      if (!isOpen) {
        const progressTxt = doneNorm > 0 && !all ? `${doneNorm}/${nNorm}` : '';
        const metaParts = all
          ? [e.m, 'Terminé', kgStr].filter(Boolean)
          : [e.m, progressTxt, `${nNorm} × ${e.reps}`, kgStr].filter(Boolean);
        return (
          dividerHtml +
          `<article class="card ex is-folded${all ? ' is-done' : ''}${e.poly ? ' is-poly' : ''}${e.altKey ? ' is-alt' : ''}${e.superset ? ' is-ss' : ''}">
            <button type="button" class="ex-fold" data-unfold="${id}" data-open="0" aria-expanded="false">
              <span class="ex-num" aria-hidden="true">${all ? CHECK_SM : escHtml(numLabel)}</span>
              <span class="ex-fold-txt">
                <span class="ex-fold-name">${escHtml(e.n)}</span>
                <small class="ex-fold-meta">${escHtml(metaParts.join(' · '))}</small>
              </span>
              ${CHEVRON}
            </button>
          </article>`
        );
      }

      const otherAlt = e.altKey && e.variants && e.variants.length > 1
        ? e.variants[(e.variantIdx + 1) % e.variants.length]
        : null;
      const altBtnHtml = otherAlt
        ? `<button type="button" class="link-btn ex-alt-btn" data-alt="${e.altKey}">⇄ ${escHtml(otherAlt.short || otherAlt.n)}</button>`
        : '';
      const lt = lastTime(e.n);
      const lastHtml = lt
        ? `<span class="ex-last">Dernière : ${fmtKg(lt.kg)} kg · ${escHtml(shortDate(lt.d))}</span>`
        : '';
      const footHtml =
        lastHtml || altBtnHtml
          ? `<div class="ex-foot">${lastHtml || '<span></span>'}${altBtnHtml}</div>`
          : '';

      const typeTag = e.altKey
        ? '<span class="ex-type is-alt">Alternance</span>'
        : e.superset
        ? '<span class="ex-type is-ss">Superset</span>'
        : e.poly
        ? '<span class="ex-type is-poly">Poly</span>'
        : '<span class="ex-type">Iso</span>';
      const rirClean = dl
        ? e.poly
          ? 'Deload · RIR 4'
          : 'Deload · RIR 3'
        : String(e.rir || '').replace(/\s*\+\s*(Dropset|Rest-pause)/i, '');
      const techChip = tech
        ? `<span class="ex-chip is-tech">${escHtml(tSteps > 1 ? `${tech.N} ×${tSteps}` : tech.N)}</span>`
        : '';
      const restStr = e.restTxt || fmtRest(e.rest);
      const techTipHtml = tech && tech.tip
        ? `<p class="ex-tech-tip">${escHtml(tech.tip)}</p>`
        : '';
      const showNote = e.note && !(e.superset && /^Superset\b/i.test(e.note));

      // Boutons individuels par série (S1, S2, S3 + Drop)
      const setPills = [];
      for (let k = 0; k < nNorm; k++) {
        const isDone = !!st.log.done[`${donePrefix}|${k}`];
        setPills.push(
          `<button type="button" class="set-pill" data-set="${donePrefix}|${k}" data-rest-sec="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}" aria-pressed="${isDone}">${isDone ? CHECK_SM : `S${k + 1}`}</button>`
        );
      }
      if (tech && tSteps > 0) {
        const dropDone = !!st.log.done[`${donePrefix}|${nNorm}`];
        setPills.push(
          `<button type="button" class="set-pill is-tech" data-set="${donePrefix}|${nNorm}" data-rest-sec="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}" aria-pressed="${dropDone}">${dropDone ? CHECK_SM : escHtml(tech.k || 'Drop')}</button>`
        );
      }

      return (
        dividerHtml +
        `<article class="card ex${all ? ' is-done' : ''}${isNext && !all ? ' is-next' : ''}${e.poly ? ' is-poly' : ''}${e.altKey ? ' is-alt' : ''}${e.superset ? ' is-ss' : ''}">
          <div class="ex-head">
            <span class="ex-num" aria-hidden="true">${all ? CHECK_SM : escHtml(numLabel)}</span>
            <div class="ex-title">
              <div class="ex-eyebrow">
                ${e.m ? `<span class="ex-muscle">${escHtml(e.m)}</span>` : ''}
                ${typeTag}
              </div>
              <h3>${escHtml(e.n)}</h3>
            </div>
            <button type="button" class="ex-chev-btn" data-unfold="${id}" data-open="1" aria-label="Replier">${CHEVRON}</button>
          </div>
          <div class="ex-chips">
            <span class="ex-chip is-vol">${nNorm} × ${escHtml(e.reps)}</span>
            ${rirClean ? `<span class="ex-chip">${escHtml(rirClean)}</span>` : ''}
            ${e.tempo ? `<span class="ex-chip">Tempo ${escHtml(e.tempo)}</span>` : ''}
            <button type="button" class="rest-info${e.poly ? ' is-poly' : ''}" data-rest-start="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}" aria-label="Lancer minuteur ${escHtml(restStr)}">${CLOCK}${escHtml(restStr)}</button>
            ${techChip}
          </div>
          ${showNote ? `<p class="ex-note">${escHtml(e.note)}</p>` : ''}
          <div class="set-pills" role="group" aria-label="Séries">${setPills.join('')}</div>
          <div class="ex-row">
            <div class="load-row">
              <button type="button" class="plus-btn" data-minus="${s}|${slot}" aria-label="Moins ${fmtKg(stepFor(e))} kg">−${fmtKg(stepFor(e))}</button>
              <span class="load-wrap"><input id="load-${s}-${slot}" type="text" inputmode="decimal" autocomplete="off" placeholder="${
        defKg(e) != null ? fmtKg(defKg(e)) : '0'
      }" data-load="${escHtml(e.n)}" value="${
        st.loads[e.n] != null ? fmtKg(st.loads[e.n]) : ''
      }" aria-label="Charge en kg"><i>kg</i></span>
              <button type="button" class="plus-btn" data-plus="${s}|${slot}" aria-label="Plus ${fmtKg(stepFor(e))} kg">+${fmtKg(stepFor(e))}</button>
            </div>
            <button type="button" class="done-btn ex-done-btn" data-setall="${donePrefix}" aria-pressed="${all}">${CHECK}<span>${
        all ? 'Validé' : 'Valider'
      }</span></button>
          </div>
          ${techTipHtml}
          ${footHtml}
        </article>`
      );
    }

    function renderSeance() {
      const vi = activeViewIdx();
      const dl = deloadOn();

      const s = CYCLE[vi];
      $('sessionBox').hidden = !s;
      $('recoveryBox').hidden = !!s;
      if (s) {
        const S = SESSIONS[s];
        let total = 0;
        let done = 0;
        const muscleVol = [];
        const muscleMap = {};
        const supersetGroups = {};
        const supersetOrder = [];
        let hasFinisher = false;
        let finisherSets = 0;

        S.ex.forEach((_, i) => {
          const e = resolveEx(s, i, vi);
          if (!e) return;
          if (dl && e.skipDeload) return;
          if (e.opt) {
            if (!dl) {
              hasFinisher = true;
              finisherSets += setsFor(e, dl);
            }
            return;
          }
          const tech = techOf(e, dl);
          const tSteps = techSteps(tech);
          const n = setsFor(e, dl) - tSteps;
          const donePrefix = e.altKey ? `${s}|${i}|v${e.variantIdx}` : `${s}|${i}`;
          if (e.superset) {
            if (!supersetGroups[e.superset]) {
              supersetGroups[e.superset] = [];
              supersetOrder.push(e.superset);
              if (!muscleMap[e.superset]) {
                muscleMap[e.superset] = { m: e.superset, sets: 0, techSteps: 0, techK: '' };
                muscleVol.push(muscleMap[e.superset]);
              }
            }
            supersetGroups[e.superset].push({ n, donePrefix, tSteps, tech });
            return;
          }
          for (let k = 0; k < n; k++) {
            total++;
            if (st.log.done[`${donePrefix}|${k}`]) done++;
          }
          if (e.m) {
            if (!muscleMap[e.m]) {
              muscleMap[e.m] = { m: e.m, sets: 0, techSteps: 0, techK: '' };
              muscleVol.push(muscleMap[e.m]);
            }
            muscleMap[e.m].sets += n;
            if (tSteps > 0) {
              muscleMap[e.m].techSteps += tSteps;
              muscleMap[e.m].techK = tech.k || 'D';
            }
          }
        });

        supersetOrder.forEach((ssName) => {
          const group = supersetGroups[ssName];
          const tours = group.reduce((mx, g) => Math.max(mx, g.n), 0);
          total += tours;
          for (let k = 0; k < tours; k++) {
            const tourDone = group.every((g) => k >= g.n || !!st.log.done[`${g.donePrefix}|${k}`]);
            if (tourDone) done++;
          }
          if (muscleMap[ssName]) {
            muscleMap[ssName].sets += tours;
          }
        });

        $('deloadTag').hidden = !dl;
        if ($('sessTitle')) {
          $('sessTitle').textContent = cleanTitle(S.title);
        }
        if ($('sessPills')) {
          const pillsHtml = muscleVol
            .map(
              (mv) =>
                `<span class="sess-pill">${escHtml(mv.m)} <b>${mv.sets}${
                  mv.techSteps ? `+${mv.techSteps}${escHtml(mv.techK)}` : ''
                }</b></span>`
            )
            .join('');
          const finHtml = hasFinisher
            ? `<span class="sess-pill is-alt">+ Avant-bras <b>${finisherSets}</b></span>`
            : '';
          $('sessPills').innerHTML = pillsHtml + finHtml;
        }
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        let foundNext = false;
        const blocksHtml = [];
        let curSsName = null;
        let curSsCards = [];
        let curSsHead = '';
        let curSsRest = 60;
        let curSsRestTxt = '1′ après duo';

        const flushSuperset = () => {
          if (!curSsName || !curSsCards.length) return;
          blocksHtml.push(
            `<section class="superset-group" aria-label="Superset ${escHtml(curSsName)}">
              <div class="superset-bar">
                <span class="superset-bar-title">${escHtml(curSsHead || `Superset ${curSsName}`)}</span>
                <button type="button" class="superset-rest-btn" data-rest-start="${curSsRest}" data-rest-label="Superset ${escHtml(curSsName)}">${CLOCK}${escHtml(curSsRestTxt)}</button>
              </div>
              <div class="superset-cards">${curSsCards.join('')}</div>
            </section>`
          );
          curSsName = null;
          curSsCards = [];
          curSsHead = '';
        };

        let nextSuperset = null;
        S.ex.forEach((_, i) => {
          const e = resolveEx(s, i, vi);
          if (!e || (dl && (e.opt || e.skipDeload))) return;
          const prefix = e.altKey ? `${s}|${i}|v${e.variantIdx}` : `${s}|${i}`;
          const exDone = isExFullyDone(prefix, e, dl);
          let isNext = false;
          if (!exDone && !foundNext) {
            isNext = true;
            foundNext = true;
            if (e.superset) nextSuperset = e.superset;
          } else if (!exDone && nextSuperset && e.superset === nextSuperset) {
            isNext = true;
          }
          const cardHtml = exHTML(s, e, i, dl, String(i), isNext);
          if (e.superset) {
            if (curSsName && curSsName !== e.superset) flushSuperset();
            if (!curSsName) {
              curSsName = e.superset;
              curSsHead = e.supersetHead || `Superset ${e.superset}`;
              curSsRest = e.rest || 60;
              curSsRestTxt = e.restTxt || fmtRest(curSsRest);
            }
            curSsCards.push(cardHtml);
          } else {
            flushSuperset();
            blocksHtml.push(cardHtml);
          }
        });
        flushSuperset();

        const completeBanner =
          total > 0 && done >= total
            ? `<div class="sess-complete-banner">Séance terminée ✓ · ${done} / ${total} séries validées</div>`
            : '';
        $('exList').innerHTML = completeBanner + blocksHtml.join('');
        $('setCount').textContent = `${done} / ${total} séries`;
        if ($('sessRing')) {
          $('sessRing').style.strokeDashoffset = (SESS_RING_CIRC * (1 - pct / 100)).toFixed(2);
          $('sessRing').classList.toggle('is-empty', pct <= 0);
        }
        if ($('sessPct')) {
          $('sessPct').textContent = `${pct}%`;
        }
        if ($('sessSub')) {
          $('sessSub').textContent = dl
            ? 'Deload · RIR 4 poly · RIR 3 iso'
            : SPLIT_RULES.restShort || SPLIT_RULES.rest || 'Touche le repos pour lancer le chrono';
        }
        $('deloadBtn').setAttribute('aria-checked', String(dl));
        if ($('deloadTitle') && CYCLE.length) {
          $('deloadTitle').textContent = `Mode deload (${CYCLE.length} jours)`;
        }
        $('deloadText').textContent = dl
          ? `Actif jusqu’au ${longDate(fromNo(dayNo(st.deloadUntil) - 1))}`
          : `${DELOAD_MAX_SETS} séries / exercice · RIR 4 poly / RIR 3 iso`;
      } else {
        const rIdx = recoveryIdxFor(vi);
        const recs = RECOVERY[rIdx] || [];
        const altSummary = (list) =>
          list
            .filter((item) => item.short || /alternance/i.test(item.tag || ''))
            .map((item) => item.short || item.n)
            .join(' + ');
        let recDone = 0;
        $('recList').innerHTML = recs
          .map((r, i) => {
            const d = !!(st.log.done[`R|${rIdx}|${i}`] || st.log.done['R|' + i]);
            if (d) recDone++;
            const isAltTag = /alternance/i.test(r.tag || '');
            const tagHtml = r.tag
              ? `<span class="rec-tag${isAltTag ? ' is-alt' : ''}">${escHtml(r.tag)}</span>`
              : '';
            return `<button type="button" class="row" data-rec="${rIdx}|${i}" aria-pressed="${d}">
            <span class="box">${CHECK_SM}</span>
            <span class="row-main"><span class="rec-name-row"><span class="row-name">${escHtml(r.n)}</span>${tagHtml}</span><small>${escHtml(r.d)}</small></span>
          </button>`;
          })
          .join('');
        if ($('recSub')) {
          const curSum = altSummary(recs);
          $('recSub').textContent = curSum
            ? `Routine ${rIdx + 1}/${RECOVERY.length} · ${curSum} · ${RECOVERY_DURATION}`
            : `Posture & gainage à la maison · ${RECOVERY_DURATION}`;
        }
        if ($('recFoot')) {
          if (RECOVERY.length > 1) {
            const nextIdx = (rIdx + 1) % RECOVERY.length;
            const nextSum = altSummary(RECOVERY[nextIdx] || []) || `Routine ${nextIdx + 1}`;
            $('recFoot').hidden = false;
            $('recFoot').innerHTML = `<span class="rec-foot-label">Alternance 1 OFF sur 2</span><button type="button" class="link-btn ex-alt-btn" data-recalt="1">⇄ ${escHtml(nextSum)}</button>`;
          } else {
            $('recFoot').hidden = true;
          }
        }
        if ($('recCount')) {
          $('recCount').textContent =
            recs.length > 0 && recDone === recs.length ? 'Validé ✓' : `${recDone} / ${recs.length}`;
        }
        if ($('recBar')) {
          $('recBar').style.width = recs.length > 0 ? (recDone / recs.length) * 100 + '%' : '0%';
        }
      }
    }

    function renderCharges() {
      const labels = Object.keys(SESSIONS).map((k) => SESSIONS[k].label || SESSIONS[k].short);
      const joined = labels.join(' · ');
      if ($('loadsSummaryTitle')) {
        $('loadsSummaryTitle').textContent = joined ? `Mes charges (${joined})` : 'Mes charges';
      }
      if ($('menuChargesSub')) {
        $('menuChargesSub').textContent = joined ? `Carnet ${joined}` : 'Carnet d’entraînement';
      }
      if ($('copySplitSub')) {
        $('copySplitSub').textContent = joined ? `${joined}, charges & récup` : 'Séances, charges & récup';
      }
      if ($('loadsSummary')) {
        const loadRow = (e) => {
          const cur = st.loads[e.n];
          const lt = lastTime(e.n);
          const delta = loadDelta(e.n);
          const deltaHtml =
            delta != null
              ? `<span class="load-delta ${delta > 0 ? 'is-up' : 'is-down'}">${delta > 0 ? '+' : ''}${fmtKg(delta)}</span>`
              : '';
          const valTxt =
            cur != null
              ? `<b>${fmtKg(cur)} kg</b>`
              : defKg(e) != null
              ? `<small>${fmtKg(defKg(e))} kg</small>`
              : '—';
          const subTxt = lt ? `<small>${escHtml(shortDate(lt.d))}</small>` : '';
          return `<div class="loads-row"><span>${escHtml(e.n)}</span><span class="loads-right">${deltaHtml}${valTxt}${subTxt}</span></div>`;
        };
        const altUseCount = {};
        Object.keys(SESSIONS).forEach((sessKey) => {
          (SESSIONS[sessKey].ex || []).forEach((raw) => {
            if (raw.isAlt) altUseCount[raw.altKey] = (altUseCount[raw.altKey] || 0) + 1;
          });
        });
        const seenAlt = new Set();
        const altGroups = [];
        const sessHtml = Object.keys(SESSIONS)
          .map((sessKey) => {
            const S = SESSIONS[sessKey];
            const rows = [];
            S.ex.forEach((raw) => {
              if (raw.isAlt) {
                const vars = raw.variants || [];
                if ((vars.length && vars.every((v) => v.opt)) || (altUseCount[raw.altKey] || 0) > 1) {
                  if (!seenAlt.has(raw.altKey)) {
                    seenAlt.add(raw.altKey);
                    altGroups.push(raw);
                  }
                  return;
                }
                vars.forEach((v) => rows.push(loadRow(v)));
                return;
              }
              rows.push(loadRow(raw));
            });
            return `<div class="loads-group">${escHtml(cleanTitle(S.title))}</div>` + rows.join('');
          })
          .join('');
        const altHtml = altGroups
          .map(
            (g) =>
              `<div class="loads-group">Alternance fin de séance</div>` +
              g.variants.map(loadRow).join('')
          )
          .join('');
        $('loadsSummary').innerHTML = sessHtml + altHtml;
      }
    }

    // ==========================================================================
    // 9. RENDU : COURSES (LISTE, ALIMENTS PAR JOUR & COMPLÉMENTS HORS CALCUL)
    // ==========================================================================

    const packs = (t, size, one, many) => {
      const n = Math.max(1, Math.ceil(t / size - 0.001));
      return `${n} ${n > 1 ? many : one}`;
    };
    const kgUp = (g) => String(Math.max(0.5, Math.ceil(g / 500) * 0.5)).replace('.', ',') + ' kg';

    function estimateFoodBuy(entry, totalG) {
      const rules = SHOP_RULES || {};
      const x = entry.rule || {};
      if (totalG <= 0) return { need: '0 g', buy: '' };
      if (entry.id === 'eggs') {
        const eggWeightG = Number(x.eggWeightG || rules.eggWeightG) || 56.7;
        const eggBoxSize = Number(x.eggBoxSize || rules.eggBoxSize) || 12;
        const nEggs = Math.ceil(totalG / eggWeightG - 0.001);
        const nBoxes = Math.max(1, Math.ceil(nEggs / eggBoxSize));
        return {
          need: `${nEggs} œufs`,
          buy: `${nBoxes} ${nBoxes > 1 ? `boîtes de ${eggBoxSize}` : `boîte de ${eggBoxSize}`}`
        };
      }
      if (entry.kind === 'oil' || x.type === 'oil') {
        const oilDensity = Number(rules.oilDensity) || 0.916;
        const ml = Math.round(totalG / oilDensity / 5) * 5;
        return {
          need: `~${ml} ml`,
          buy: ml <= 500 ? '1 bouteille 50 cl' : '1 bouteille 1 L'
        };
      }
      if (x.unitWeightG) {
        const count = Math.max(1, Math.ceil(totalG / x.unitWeightG - 0.001));
        return {
          need: `${fmt(totalG)} g`,
          buy: `${count} ${count > 1 ? x.unitMany || x.unitOne : x.unitOne}`
        };
      }
      const buy = x.packSize
        ? packs(totalG, x.packSize, x.one, x.many)
        : '≈ ' + kgUp(totalG * (x.mult || 1));
      return { need: `${fmt(totalG)} g`, buy };
    }

    function dailyStepGrams(id, curG, dir) {
      const rules = SHOP_RULES || {};
      if (id === 'eggs') {
        const eggW = Number(rules.eggWeightG) || 56.7;
        const curEggs = Math.round(curG / eggW);
        const nextEggs = Math.max(0, Math.min(20, curEggs + (dir > 0 ? 1 : -1)));
        return Math.round(nextEggs * eggW);
      }
      const F = food(id);
      const stp = (F && F.step) || 10;
      return Math.max(0, Math.min(2000, curG + (dir > 0 ? stp : -stp)));
    }

    function shopping() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const rules = SHOP_RULES || {};
      const T = {};
      dailyFoodSections().forEach((sec) => {
        sec.items.forEach((entry) => {
          T[entry.id] = dailyFoodGrams(entry.id, defs) * N;
        });
      });
      const g = (id) => Math.round(T[id] || 0);
      const r = (id, n, need, buy, extra) => Object.assign({ id, n, need, buy }, extra || {});

      const grocery = [];
      (rules.epicerie || []).forEach((it) => {
        if (it.fixed) {
          grocery.push(r(it.id, it.label, it.need || '', it.buy || 'Vérifier stock'));
          return;
        }
        const amt = g(it.id);
        if (amt <= 0) return;
        const est = estimateFoodBuy({ id: it.id, rule: it, kind: it.type === 'oil' ? 'oil' : 'epicerie' }, amt);
        grocery.push(r(it.id, it.label, est.need, est.buy));
      });

      const freshItems = [];
      (rules.meats || []).forEach((x) => {
        const amt = g(x.id);
        if (amt > 0) {
          const est = estimateFoodBuy({ id: x.id, rule: x, kind: 'meat' }, amt);
          freshItems.push(r(x.id, x.label, est.need, est.buy));
        }
      });
      const eggsG = g('eggs');
      if (eggsG > 0) {
        const estEggs = estimateFoodBuy({ id: 'eggs', rule: rules, kind: 'eggs' }, eggsG);
        freshItems.push(r('oeufs', 'Œufs (calibre L)', estEggs.need, estEggs.buy));
      }
      (rules.fresh || []).forEach((x) => {
        if (x.fixed) {
          freshItems.push(r(x.id, x.label, x.need || '', x.buy || 'Vérifier stock'));
          return;
        }
        const amt = g(x.id);
        if (amt > 0) {
          const est = estimateFoodBuy({ id: x.id, rule: x, kind: 'fresh' }, amt);
          freshItems.push(r(x.id, x.label, est.need, est.buy));
        }
      });

      const spiceItems = (rules.assaisonnements || []).map((s) =>
        r(s.id, s.label, s.need || '', s.buy || 'Vérifier stock')
      );

      // Compléments strictement hors calcul (jamais multipliés par les jours)
      const compItems = (rules.complements || []).map((c) => {
        const subParts = [c.when, c.need].filter(Boolean);
        return r(c.id, c.label, subParts.join(' · '), c.slot || '', { isTiming: true });
      });

      const groups = [
        { title: 'Frais', items: freshItems },
        { title: 'Épicerie', items: grocery }
      ];
      if (spiceItems.length) {
        groups.push({ title: 'Épices & Assaisonnements', items: spiceItems, isStock: true });
      }
      if (compItems.length) {
        groups.push({ title: 'Compléments', items: compItems, isComplements: true });
      }
      return groups;
    }

    const shopGroupOpenPref = {};

    function renderCourses() {
      let total = 0;
      let count = 0;
      const groups = shopping();
      groups.forEach((g) => {
        g.items.forEach((r) => {
          total++;
          if (st.cart[r.id]) count++;
        });
      });

      $('groups').innerHTML = groups
        .map((g) => {
          const visibleItems = hideCheckedCart ? g.items.filter((r) => !st.cart[r.id]) : g.items;
          if (!visibleItems.length) return '';
          const groupDone = g.items.filter((r) => !!st.cart[r.id]).length;
          const isStockGroup = !!g.isStock;
          const isCompGroup = !!g.isComplements;
          const isOpen =
            shopGroupOpenPref[g.title] != null ? shopGroupOpenPref[g.title] : !isStockGroup;
          const badgeTxt = isCompGroup
            ? `Hors calcul · ${g.items.length}`
            : isStockGroup
            ? `Stock · ${g.items.length}`
            : `${groupDone} / ${g.items.length}`;
          return `
            <details class="group group-fold${isStockGroup || isCompGroup ? ' is-stock' : ''}" data-shop-group="${escHtml(g.title)}"${isOpen ? ' open' : ''}>
              <summary class="group-head">
                <h2>${escHtml(g.title)}</h2>
                <span class="group-badge">${escHtml(badgeTxt)}</span>
                <span class="group-chev" aria-hidden="true">${CHEVRON}</span>
              </summary>
              <div class="card list-card">${visibleItems
                .map((r) => {
                  const done = !!st.cart[r.id];
                  const buyTxt = r.buy && r.buy !== 'Vérifier stock' ? r.buy : '';
                  return `<button type="button" class="row" data-cart="${escHtml(r.id)}" aria-pressed="${done}">
                  <span class="box">${CHECK_SM}</span>
                  <span class="row-main"><span class="row-name">${escHtml(r.n)}</span><small>${escHtml(r.need)}</small></span>
                  ${buyTxt ? `<span class="row-buy${r.isTiming ? ' is-timing' : ''}">${escHtml(buyTxt)}</span>` : ''}
                </button>`;
                })
                .join('')}</div>
            </details>`;
        })
        .join('') || `<section class="card panel"><p class="hint" style="text-align:center">Tout est dans le panier ✓</p></section>`;

      const N = st.shopDays || 8;
      $('cartBasis').textContent = `Pour ${N} jours · basé sur « Par jour »`;
      document
        .querySelectorAll('[data-shop]')
        .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shop) === N)));
      $('cartCount').textContent = `${count} / ${total}`;
      $('cartBar').style.width = total > 0 ? (count / total) * 100 + '%' : '0%';
      if ($('resetCart')) $('resetCart').hidden = count === 0;
      if ($('toggleHideCartBtn')) {
        $('toggleHideCartBtn').setAttribute('aria-pressed', String(hideCheckedCart));
        $('toggleHideCartBtn').textContent = hideCheckedCart ? 'Tout afficher' : 'Masquer cochés';
      }
    }

    function dailySubText(entry, gDay, days) {
      if (gDay <= 0) return '0 g/j · non inclus dans la liste';
      const hint = dailyUnitHint(entry.id, gDay, entry.rule);
      const est = estimateFoodBuy(entry, gDay * days);
      const proj = `× ${days} j → ${est.need}${est.buy ? ` (${est.buy})` : ''}`;
      return hint ? `${hint} · ${proj}` : proj;
    }

    function renderComplementsTiming() {
      const box = $('complementsTimingBox');
      if (!box) return;
      const rules = SHOP_RULES || {};
      const comps = Array.isArray(rules.complements) ? rules.complements : [];
      if (!comps.length) {
        box.innerHTML = '';
        return;
      }
      const slotOrder = [];
      const slotMap = {};
      comps.forEach((c) => {
        const key = c.slot || 'Quotidien';
        if (!slotMap[key]) {
          slotMap[key] = [];
          slotOrder.push(key);
        }
        slotMap[key].push(c);
      });

      const slotsHtml = slotOrder
        .map((slotName) => {
          const items = slotMap[slotName];
          const itemsHtml = items
            .map(
              (c) => `
              <div class="comp-slot-item">
                <strong>${escHtml(c.label)}</strong>
                <p>${escHtml(c.when || '')}${c.need ? ` · ${escHtml(c.need)}` : ''}</p>
              </div>`
            )
            .join('');
          return `
            <li class="schedule-slot">
              <span class="schedule-rail" aria-hidden="true"><span class="schedule-dot"></span></span>
              <div class="schedule-content">
                <div class="schedule-top">
                  <span class="schedule-label">${escHtml(slotName)}</span>
                  <span class="schedule-tag">${items.length > 1 ? `${items.length} prises` : '1 prise'}</span>
                </div>
                <div class="comp-slot-list">${itemsHtml}</div>
              </div>
            </li>`;
        })
        .join('');

      const waterHtml = rules.complementsHydration
        ? `<div class="schedule-water"><strong>Hydratation</strong><span>${escHtml(rules.complementsHydration)}</span></div>`
        : '';

      box.innerHTML = `
        <p class="sec-label">Compléments · Hors calcul</p>
        <section class="card panel comp-timing-card" aria-label="Quand prendre chaque complément">
          <div class="comp-timing-head">
            <span class="meal-num schedule-ic" aria-hidden="true">${PILL}</span>
            <div class="meal-title">
              <h2>Quand prendre chaque complément</h2>
              <span>Non comptés dans les quantités de courses</span>
            </div>
          </div>
          <div class="schedule-body">
            <ol class="schedule-timeline">${slotsHtml}</ol>
            ${waterHtml}
          </div>
        </section>`;
    }

    function renderQuotidien() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      document
        .querySelectorAll('[data-shop]')
        .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shop) === N)));
      if ($('dailyBasisSub')) {
        $('dailyBasisSub').textContent = `Quantités par jour pour estimer tes courses (${N} j) · Compléments hors calcul`;
      }
      if ($('resetDailyBtn')) {
        $('resetDailyBtn').hidden = !hasCustomDailyFood(defs);
      }

      const listEl = $('dailyFoodsList');
      if (listEl) {
        listEl.innerHTML = dailyFoodSections()
          .map((sec) => {
            const rowsHtml = sec.items
              .map((entry) => {
                const gDay = dailyFoodGrams(entry.id, defs);
                const defG = Math.round(defs[entry.id] || 0);
                const isCustom = gDay !== defG;
                const zeroCls = gDay <= 0 ? ' is-zero' : '';
                return `
                  <div class="daily-row${zeroCls}" data-daily-row="${escHtml(entry.id)}">
                    <div class="daily-main">
                      <span class="daily-name">${escHtml(entry.label)}</span>
                      <small class="daily-sub" data-daily-sub="${escHtml(entry.id)}">${escHtml(dailySubText(entry, gDay, N))}</small>
                    </div>
                    <span class="item-q stepper">
                      <button type="button" class="step-btn" data-dstep="${escHtml(entry.id)}|-1" aria-label="Moins"${gDay <= 0 ? ' disabled' : ''}>−</button>
                      <span class="qty-wrap"><input type="text" inputmode="numeric" autocomplete="off" class="qty-in${isCustom ? ' is-custom' : ''}" data-daily="${escHtml(entry.id)}" value="${gDay}" aria-label="${escHtml(entry.label)} en grammes par jour"><i>g</i></span>
                      <button type="button" class="step-btn" data-dstep="${escHtml(entry.id)}|1" aria-label="Plus">+</button>
                    </span>
                  </div>`;
              })
              .join('');
            return `
              <p class="sec-label">${escHtml(sec.title)}</p>
              <section class="card list-card daily-card">${rowsHtml}</section>`;
          })
          .join('');
      }
      renderComplementsTiming();
    }

    function syncDailyFoodDom(id, syncInputValue) {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const gDay = dailyFoodGrams(id, defs);
      const isCustom = gDay !== Math.round(defs[id] || 0);
      let entry = null;
      dailyFoodSections().forEach((sec) => {
        sec.items.forEach((it) => {
          if (it.id === id) entry = it;
        });
      });

      const input = document.querySelector(`[data-daily="${id}"]`);
      if (input) {
        if (syncInputValue) input.value = String(gDay);
        input.classList.toggle('is-custom', isCustom);
        const minusBtn = input.closest('.stepper') && input.closest('.stepper').querySelector('[data-dstep*="|-1"]');
        if (minusBtn) minusBtn.disabled = gDay <= 0;
      }
      const row = document.querySelector(`[data-daily-row="${id}"]`);
      if (row) row.classList.toggle('is-zero', gDay <= 0);
      const subEl = document.querySelector(`[data-daily-sub="${id}"]`);
      if (subEl && entry) subEl.textContent = dailySubText(entry, gDay, N);
      if ($('resetDailyBtn')) $('resetDailyBtn').hidden = !hasCustomDailyFood(defs);
    }

    function customCardio(day) {
      const c = st.cardio && st.cardio[day];
      return c != null && isFinite(c) && c >= 0 ? c : null;
    }

    function cardioTarget(day) {
      const cust = customCardio(day);
      if (cust != null) return cust;
      const cCfg = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioTargets) || { on: 40, off: 0 };
      return day === 'on' ? Number(cCfg.on) || 0 : Number(cCfg.off) || 0;
    }

    function cardioHintFor(day, min) {
      const proto = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol) || {};
      if (min <= 0) return proto.offHint || 'Repos complet · 0 min prévue';
      return day === 'on'
        ? proto.onHint || 'Marche aller-retour salle · 20 + 20 min'
        : proto.offCustomHint || 'Tapis incliné · Zone 2';
    }

    function syncCardioSettingsInputs() {
      const cOnVal = cardioTarget('on');
      const cOffVal = cardioTarget('off');
      const isCCustom = customCardio('on') !== null || customCardio('off') !== null;
      if ($('myOnCardio')) {
        if (document.activeElement !== $('myOnCardio')) $('myOnCardio').value = cOnVal;
        $('myOnCardio').classList.toggle('is-custom', customCardio('on') !== null);
      }
      if ($('myOffCardio')) {
        if (document.activeElement !== $('myOffCardio')) $('myOffCardio').value = cOffVal;
        $('myOffCardio').classList.toggle('is-custom', customCardio('off') !== null);
      }
      if ($('resetCardioBtn')) $('resetCardioBtn').hidden = !isCCustom;
    }

    function activeCardioTierIdx() {
      const tiers = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol && NE.RULE_CONFIG.cardioProtocol.tiers) || [];
      if (!tiers.length) return 0;
      if (st.cardioTier != null && isFinite(Number(st.cardioTier))) {
        const idx = Math.round(Number(st.cardioTier));
        if (idx >= 0 && idx < tiers.length) return idx;
      }
      const defIdx = tiers.findIndex((tier) => tier.active);
      return defIdx >= 0 ? defIdx : 0;
    }

    function renderCardio() {
      syncCardioSettingsInputs();
      const day = viewDay();
      const min = cardioTarget(day);
      const cDone = !!st.log.done['CARDIO'];
      const sub = cardioHintFor(day, min);
      const proto = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol) || {};
      const tiers = Array.isArray(proto.tiers) ? proto.tiers : [];
      const activeTierIdx = activeCardioTierIdx();
      const activeTier = tiers[activeTierIdx] || null;

      if ($('cardioCard')) {
        $('cardioCard').innerHTML = `
          <p class="sec-label">Aujourd’hui</p>
          <section class="card panel cardio-card" aria-label="Cardio du jour">
            <div class="cardio-top">
              <div class="cardio-hero">
                <h2>Cardio du jour</h2>
                <p class="hint" id="cardioHint">${escHtml(sub)}</p>
              </div>
              <button type="button" class="cardio-done-btn${cDone ? ' is-done' : ''}" data-cardio="1" aria-pressed="${cDone}">${CHECK_SM}<span>${
          cDone ? 'Validé' : 'Valider'
        }</span></button>
            </div>
            <div class="cardio-ctrl">
              <span class="cardio-ctrl-lab">Durée</span>
              <div class="stepper">
                <button type="button" class="step-btn" data-cstep="-5" aria-label="Moins 5 min"${min <= 0 ? ' disabled' : ''}>−</button>
                <span class="qty-wrap"><input type="number" inputmode="numeric" min="0" max="180" step="5" class="qty-in" id="cardioMinIn" value="${min}" aria-label="Durée cardio en minutes"><i>min</i></span>
                <button type="button" class="step-btn" data-cstep="5" aria-label="Plus 5 min"${min >= 180 ? ' disabled' : ''}>+</button>
              </div>
            </div>
          </section>`;
      }

      if ($('cardioBonusBox')) {
        const rawOnDemand = NE.RULE_CONFIG && NE.RULE_CONFIG.cardioOnDemand;
        if (rawOnDemand && rawOnDemand.title) {
          const s = CYCLE[activeViewIdx()];
          const excludedSessions = Array.isArray(rawOnDemand.excludeSessions) ? rawOnDemand.excludeSessions : [];
          const isExcluded = !!(s && excludedSessions.includes(s));
          const bDone = !!st.log.done['CARDIO_BONUS'];
          const bonusTag = (activeTier && activeTier.shortTag) || rawOnDemand.tag || '';
          const actionHtml = isExcluded
            ? '<span class="rec-tag">Hors Legs</span>'
            : `<button type="button" class="cardio-done-btn${bDone ? ' is-done' : ''}" data-cardio-bonus="1" aria-pressed="${bDone}">${CHECK_SM}<span>${
                bDone ? 'Validé' : 'Valider'
              }</span></button>`;
          $('cardioBonusBox').innerHTML = `
            <p class="sec-label">Option sur feu vert coach</p>
            <section class="card panel cardio-card" aria-label="${escHtml(rawOnDemand.title)}">
              <div class="cardio-top">
                <div class="cardio-ondemand-info">
                  <span class="rec-name-row">
                    <strong class="cardio-ondemand-title">${escHtml(rawOnDemand.title)}</strong>
                    ${bonusTag ? `<span class="rec-tag is-alt">${escHtml(bonusTag)}</span>` : ''}
                  </span>
                </div>
                ${actionHtml}
              </div>
              ${rawOnDemand.detail ? `<small class="cardio-ondemand-detail">${escHtml(rawOnDemand.detail)}</small>` : ''}
              ${isExcluded && proto.legsNote ? `<p class="cardio-legs-note">${escHtml(proto.legsNote)}</p>` : ''}
            </section>`;
        } else {
          $('cardioBonusBox').innerHTML = '';
        }
      }

      if ($('cardioPlanBox')) {
        if (tiers.length || proto.trigger) {
          const tiersHtml = tiers
            .map((tier, idx) => {
              const isAct = idx === activeTierIdx;
              const pillTxt = isAct ? 'Actif ✓' : tier.badge || 'Activer';
              return `
                <button type="button" class="cardio-tier${isAct ? ' is-active' : ''}" data-cardio-tier="${idx}" aria-pressed="${isAct}">
                  <span class="cardio-tier-head">
                    <span class="cardio-tier-level">${escHtml(tier.level || '')}</span>
                    <span class="rec-tag${isAct ? ' is-alt' : ''}">${escHtml(pillTxt)}</span>
                  </span>
                  <strong class="cardio-tier-title">${escHtml(tier.title || '')}</strong>
                  ${tier.detail ? `<small class="cardio-tier-detail">${escHtml(tier.detail)}</small>` : ''}
                </button>`;
            })
            .join('');
          $('cardioPlanBox').innerHTML = `
            <p class="sec-label">Protocole &amp; paliers</p>
            <section class="card panel cardio-plan-card" aria-label="Protocole cardio">
              <div class="panel-head">
                <div>
                  <h2>Mon palier cardio</h2>
                  <p class="panel-sub">Touche un palier pour l’activer</p>
                </div>
              </div>
              ${tiersHtml}
              ${proto.trigger ? `<p class="cardio-trigger">${escHtml(proto.trigger)}</p>` : ''}
            </section>`;
        } else {
          $('cardioPlanBox').innerHTML = '';
        }
      }
    }

    const THEME_KEY = 'mon-plan-sante-apparence';
    let currentTheme = 'auto';
    function getTheme() {
      try {
        const v = localStorage.getItem(THEME_KEY);
        return v === 'light' || v === 'dark' ? v : 'auto';
      } catch (e) {
        return 'auto';
      }
    }
    function setTheme(mode) {
      const m = mode === 'light' || mode === 'dark' ? mode : 'auto';
      currentTheme = m;
      if (m === 'light' || m === 'dark') {
        document.documentElement.setAttribute('data-theme', m);
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
      try {
        localStorage.setItem(THEME_KEY, m);
      } catch (e) {}
      document.querySelectorAll('[data-look]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.look === m));
      });
      const isDark =
        m === 'dark' ||
        (m === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        const color =
          m === 'auto'
            ? /dark/.test(meta.media)
              ? '#0A0B0E'
              : '#ECEDF0'
            : isDark
            ? '#0A0B0E'
            : '#ECEDF0';
        meta.setAttribute('content', color);
      });
    }
    if (window.matchMedia) {
      const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSchemeChange = () => {
        if (currentTheme === 'auto') setTheme('auto');
      };
      if (darkMq.addEventListener) darkMq.addEventListener('change', onSchemeChange);
      else if (darkMq.addListener) darkMq.addListener(onSchemeChange);
    }

    function syncHeaderScroll() {
      const hdr = $('topHeader');
      if (hdr) hdr.classList.toggle('is-scrolled', window.scrollY > 14);
    }
    window.addEventListener('scroll', syncHeaderScroll, { passive: true });

    function renderRecipes() {
      const box = $('recipesList');
      if (!box) return;
      const R = RECIPES;
      if (!R || !Array.isArray(R.items) || !R.items.length) {
        box.innerHTML = '';
        return;
      }
      const gearHtml = (R.gear || [])
        .map((g) => `<span class="recipe-gear-pill">${escHtml(g)}</span>`)
        .join('');
      const heroHtml = `
        <section class="card panel recipe-hero">
          <h2>${escHtml(R.introTitle || 'Recettes')}</h2>
          <p class="panel-sub">${escHtml(R.introSub || '')}</p>
          ${gearHtml ? `<div class="recipe-gear-row">${gearHtml}</div>` : ''}
        </section>
        <p class="sec-label">Mes recettes</p>`;

      const cardsHtml = R.items
        .map((rec, idx) => {
          const metaPills = [rec.time, rec.gear, rec.mode]
            .filter(Boolean)
            .map((m) => `<span class="recipe-meta-pill">${escHtml(m)}</span>`)
            .join('');
          const ingHtml = (rec.ingredients || [])
            .map((ing) => `<span class="recipe-ing">${escHtml(ing)}</span>`)
            .join('');
          const stepsHtml = (rec.steps || [])
            .map((step, k) => `<li><span class="step-idx">${k + 1}</span><span>${escHtml(step)}</span></li>`)
            .join('');
          const tipHtml = rec.tip
            ? `<div class="recipe-tip"><strong>Astuce</strong><span>${escHtml(rec.tip)}</span></div>`
            : '';
          return `
            <details class="card meal recipe-card"${idx === 0 ? ' open' : ''}>
              <summary class="meal-head">
                <span class="meal-num" aria-hidden="true">${escHtml(rec.num || String(idx + 1))}</span>
                <div class="meal-title">
                  <h2>${escHtml(rec.title)}</h2>
                  <span>${escHtml(rec.sub || '')}</span>
                </div>
                <span class="meal-chev" aria-hidden="true">${CHEVRON}</span>
              </summary>
              <div class="meal-body recipe-body">
                ${metaPills ? `<div class="recipe-meta">${metaPills}</div>` : ''}
                ${ingHtml ? `<div class="recipe-ings">${ingHtml}</div>` : ''}
                <ol class="recipe-steps">${stepsHtml}</ol>
                ${tipHtml}
              </div>
            </details>`;
        })
        .join('');

      box.innerHTML = heroHtml + cardsHtml;
    }

    const MAIN_TABS = ['seance', 'courses', 'cardio', 'kcal'];
    const TAB_GROUP = {
      seance: 'seance',
      charges: 'seance',
      courses: 'courses',
      quotidien: 'courses',
      recettes: 'courses',
      cardio: 'cardio',
      kcal: 'kcal'
    };
    const SUB_NAVS = {
      seance: [
        ['seance', 'Séance'],
        ['charges', 'Mes charges']
      ],
      courses: [
        ['courses', 'Liste'],
        ['quotidien', 'Par jour'],
        ['recettes', 'Recettes']
      ]
    };
    let lastMainTab = TAB_GROUP[st.tab] || 'seance';

    function setMenuOpen(open) {
      const m = $('appMenu');
      const b = $('menuBtn');
      if (m) m.hidden = !open;
      if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function render() {
      $('app').dataset.day = viewDay();
      const groupTab = TAB_GROUP[st.tab] || 'seance';
      if (MAIN_TABS.includes(groupTab)) lastMainTab = groupTab;
      const raw = new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      });
      $('date').textContent = raw.charAt(0).toUpperCase() + raw.slice(1);
      $('screenTitle').textContent = TITLES[st.tab] || 'Split';

      if ($('navBackBtn')) $('navBackBtn').hidden = true;
      if ($('date')) $('date').hidden = false;
      if ($('menuBtn')) $('menuBtn').classList.remove('is-active');

      const subWrap = $('subNavWrap');
      const subBar = $('subNavBar');
      const subItems = SUB_NAVS[groupTab] || null;
      if (subWrap && subBar) {
        if (subItems && subItems.length) {
          subWrap.hidden = false;
          subBar.classList.toggle('three', subItems.length === 3);
          subBar.innerHTML = subItems
            .map(
              ([id, label]) =>
                `<button type="button" class="sub-nav-btn${st.tab === id ? ' is-active' : ''}" data-tab="${id}" aria-pressed="${st.tab === id}">${escHtml(label)}</button>`
            )
            .join('');
        } else {
          subWrap.hidden = true;
          subBar.classList.remove('three');
          subBar.innerHTML = '';
        }
      }

      const hideCyc = st.tab !== 'seance' && st.tab !== 'cardio';
      $('cycBar').hidden = hideCyc;
      if ($('cycWrap')) $('cycWrap').hidden = hideCyc;

      TABS.forEach((t) => {
        if ($('view-' + t)) $('view-' + t).hidden = st.tab !== t;
      });
      document.querySelectorAll('.tab, .menu-item').forEach((b) => {
        const target = b.dataset.tab;
        if (!target) return;
        const isTabActive = target === groupTab || target === st.tab;
        if (isTabActive) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });

      if (!hideCyc) renderCycle();
      if (st.tab === 'seance') renderSeance();
      else if (st.tab === 'cardio') renderCardio();
      else if (st.tab === 'courses') renderCourses();
      else if (st.tab === 'quotidien') renderQuotidien();
      else if (st.tab === 'recettes') renderRecipes();
      else if (st.tab === 'charges') renderCharges();
    }

    // ==========================================================================
    // 10. TOAST & ÉCOUTEURS D'ÉVÉNEMENTS
    // ==========================================================================

    let toastT = null;
    function showToast(msg) {
      const el = $('toast');
      if (!el || !msg) return;
      el.textContent = msg;
      el.hidden = false;
      el.classList.remove('is-show');
      void el.offsetWidth;
      el.classList.add('is-show');
      if (toastT) clearTimeout(toastT);
      toastT = setTimeout(() => {
        el.classList.remove('is-show');
        setTimeout(() => {
          if (!el.classList.contains('is-show')) el.hidden = true;
        }, 240);
      }, 2000);
    }

    function syncCardioDom(day, min) {
      const inp = $('cardioMinIn');
      if (inp && document.activeElement !== inp) inp.value = String(min);
      const minusBtn = document.querySelector('#cardioCard [data-cstep="-5"]');
      const plusBtn = document.querySelector('#cardioCard [data-cstep="5"]');
      if (minusBtn) minusBtn.disabled = min <= 0;
      if (plusBtn) plusBtn.disabled = min >= 180;
      if ($('cardioHint')) {
        $('cardioHint').textContent = cardioHintFor(day, min);
      }
      syncCardioSettingsInputs();
    }

    document.addEventListener('click', async (e) => {
      if (e.target && e.target.id === 'menuBackdrop') {
        setMenuOpen(false);
        return;
      }
      if (e.target && e.target.id === 'confirmScrim') {
        resolveConfirm(false);
        return;
      }
      const t = e.target.closest('button');
      if (!t) return;
      const d = t.dataset;

      if (t.id === 'confirmOkBtn') { resolveConfirm(true); return; }
      if (t.id === 'confirmCancelBtn') { resolveConfirm(false); return; }
      if (t.id === 'restCloseBtn') { stopRestTimer(); return; }
      if (d.tadj) { adjustRestTimer(Number(d.tadj)); return; }
      if (d.restStart) {
        startRestTimer(Number(d.restStart), d.restLabel || 'Repos');
        return;
      }
      if (t.id === 'cycToolsBtn') {
        cycToolsOpen = !cycToolsOpen;
        renderCycle();
        return;
      }
      if (t.id === 'toggleHideCartBtn') {
        hideCheckedCart = !hideCheckedCart;
        renderCourses();
        return;
      }
      if (t.id === 'copyCoursesBtn') { copyCourses(t); return; }
      if (t.id === 'copySplitBtn') { copyFullSplit(t); return; }
      if (t.id === 'resetDailyBtn') {
        st.dailyFood = {};
        save();
        render();
        showToast('Quantités par jour réinitialisées');
        return;
      } else if (t.id === 'resetCardioBtn') {
        st.cardio = {};
        save();
        render();
        showToast('Cardio remis par défaut');
        return;
      } else if (d.scstep) {
        const [dayKey, dv] = d.scstep.split('|');
        const next = Math.max(0, Math.min(180, cardioTarget(dayKey) + Number(dv)));
        st.cardio = st.cardio || {};
        st.cardio[dayKey] = next;
        save();
        renderCardio();
        return;
      } else if (d.shop) {
        st.shopDays = Number(d.shop);
      } else if (d.dstep) {
        const [fid, dirStr] = d.dstep.split('|');
        if (!fid || complementIdSet().has(fid)) return;
        const defs = defaultDailyFoodMap();
        const curG = dailyFoodGrams(fid, defs);
        const ng = dailyStepGrams(fid, curG, Number(dirStr));
        st.dailyFood = st.dailyFood || {};
        if (ng === Math.round(defs[fid] || 0)) delete st.dailyFood[fid];
        else st.dailyFood[fid] = ng;
        save();
        syncDailyFoodDom(fid, true);
        return;
      } else if (d.cart) {
        const next = !st.cart[d.cart];
        st.cart[d.cart] = next;
        save();
        renderCourses();
        return;
      } else if (t.id === 'resetCart') {
        st.cart = {};
        hideCheckedCart = false;
        showToast('Panier réinitialisé');
      } else if (d.cyc) {
        const i = Number(d.cyc);
        const ti = cycleIdx();
        cycToolsOpen = false;
        if (ti === null) {
          setTodayAs(i);
          st.viewIdx = i;
        } else peek = i === ti ? null : i;
      } else if (t.id === 'shiftBtn') {
        peek = null;
        cycToolsOpen = false;
        shiftCycle();
        showToast('Cycle décalé d’un jour');
      } else if (t.id === 'changeDayBtn') {
        peek = null;
        cycToolsOpen = false;
        st.cycleStart = null;
        st.dayAutoDate = '';
      } else if (t.id === 'backBtn') {
        peek = null;
      } else if (t.id === 'deloadBtn') {
        const next = !deloadOn();
        st.deloadUntil = next ? fromNo(dayNo(getToday()) + CYCLE.length) : null;
        showToast(next ? `Deload activé (${CYCLE.length} jours)` : 'Deload désactivé');
      } else if (d.alt) {
        const list = ALT_EX[d.alt];
        const len = list && list.length ? list.length : 2;
        st.altParity = st.altParity || {};
        st.altParity[d.alt] = ((Number(st.altParity[d.alt]) || 0) + 1) % len;
        const vi = activeViewIdx();
        const s = CYCLE[vi];
        if (s && SESSIONS[s]) {
          const slot = SESSIONS[s].ex.findIndex((item) => item && item.altKey === d.alt);
          if (slot >= 0) {
            const nextEx = resolveEx(s, slot, vi);
            if (nextEx) {
              exOpenPref[`${s}|${slot}|v${nextEx.variantIdx}`] = true;
              showToast(`Alternance : ${nextEx.short || nextEx.n}`);
            }
          }
        }
      } else if (d.set) {
        const next = !st.log.done[d.set];
        st.log.done[d.set] = next;
        const parts = d.set.split('|');
        const prefix = parts.slice(0, -1).join('|');
        const exo = resolveEx(parts[0], parts[1], activeViewIdx());
        if (exo && next) {
          const kg = st.loads[exo.n] != null ? st.loads[exo.n] : defKg(exo);
          if (kg != null) recordLoadHistory(exo.n, kg);
          const restSec = Number(t.dataset.restSec) || 0;
          if (isExFullyDone(prefix, exo, deloadOn())) {
            delete exOpenPref[prefix];
            showToast(`${exo.n} terminé ✓`);
          }
          if (restSec > 0) {
            startRestTimer(restSec, t.dataset.restLabel || exo.short || exo.n);
          }
        }
      } else if (d.setall) {
        const [sKey, slot] = d.setall.split('|');
        const exo = resolveEx(sKey, slot, activeViewIdx());
        if (!exo) return;
        const dl = deloadOn();
        const nSets = setsFor(exo, dl);
        const wasAll = isExDone(d.setall, exo, dl);
        for (let k = 0; k < nSets; k++) {
          st.log.done[`${d.setall}|${k}`] = !wasAll;
        }
        if (!wasAll) {
          const kg = st.loads[exo.n] != null ? st.loads[exo.n] : defKg(exo);
          if (kg != null) recordLoadHistory(exo.n, kg);
        }
        delete exOpenPref[d.setall];
        if (!wasAll) showToast(`${exo.n} validé ✓`);
      } else if (d.cardio) {
        const next = !st.log.done['CARDIO'];
        st.log.done['CARDIO'] = next;
        save();
        t.classList.toggle('is-done', next);
        t.setAttribute('aria-pressed', String(next));
        const label = t.querySelector('span');
        if (label) label.textContent = next ? 'Validé' : 'Valider';
        showToast(next ? 'Cardio validé ✓' : 'Cardio décoché');
        return;
      } else if (d.cardioBonus) {
        const next = !st.log.done['CARDIO_BONUS'];
        st.log.done['CARDIO_BONUS'] = next;
        save();
        t.classList.toggle('is-done', next);
        t.setAttribute('aria-pressed', String(next));
        const label = t.querySelector('span');
        if (label) label.textContent = next ? 'Validé' : 'Valider';
        const bonusTitle =
          (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioOnDemand && NE.RULE_CONFIG.cardioOnDemand.title) || 'Séance bonus';
        showToast(next ? `${bonusTitle} validée ✓` : `${bonusTitle} décochée`);
        return;
      } else if (d.cardioTier != null) {
        const idx = Math.round(Number(d.cardioTier));
        const tiers = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol && NE.RULE_CONFIG.cardioProtocol.tiers) || [];
        if (isFinite(idx) && idx >= 0 && idx < tiers.length) {
          st.cardioTier = idx;
          save();
          renderCardio();
          showToast(`${tiers[idx].level || 'Palier'} activé ✓`);
        }
        return;
      } else if (d.cstep) {
        const day = viewDay();
        const next = Math.max(0, Math.min(180, cardioTarget(day) + Number(d.cstep)));
        st.cardio = st.cardio || {};
        st.cardio[day] = next;
        save();
        syncCardioDom(day, next);
        return;
      } else if (d.plus || d.minus) {
        const isMinus = !!d.minus;
        const p = (d.minus || d.plus).split('|');
        const exo = resolveEx(p[0], p[1], activeViewIdx());
        if (!exo) return;
        const cur0 = num(st.loads[exo.n]);
        const cur = isFinite(cur0) ? cur0 : defKg(exo) || 0;
        const delta = isMinus ? -stepFor(exo) : stepFor(exo);
        const nextKg = Math.max(0, Math.round((cur + delta) * 100) / 100);
        st.loads[exo.n] = nextKg;
        recordLoadHistory(exo.n, nextKg);
        save();
        const loadIn = $(`load-${p[0]}-${p[1]}`);
        if (loadIn) {
          loadIn.value = fmtKg(nextKg);
          const card = loadIn.closest('.ex');
          const lastEl = card && card.querySelector('.ex-last');
          if (lastEl) lastEl.textContent = `Dernière : ${fmtKg(nextKg)} kg · ${shortDate(getToday())}`;
        }
        return;
      } else if (d.unfold) {
        exOpenPref[d.unfold] = d.open !== '1';
        render();
        return;
      } else if (d.rec) {
        const key = 'R|' + d.rec;
        const legacyIdx = d.rec.includes('|') ? d.rec.split('|')[1] : null;
        const was = !!(st.log.done[key] || (legacyIdx != null && st.log.done['R|' + legacyIdx]));
        const next = !was;
        st.log.done[key] = next;
        if (legacyIdx != null) delete st.log.done['R|' + legacyIdx];
        save();
        t.setAttribute('aria-pressed', String(next));
        const recBtns = $('recList') ? $('recList').querySelectorAll('[data-rec]') : [];
        let recDone = 0;
        recBtns.forEach((b) => { if (b.getAttribute('aria-pressed') === 'true') recDone++; });
        const recTotal = recBtns.length;
        if ($('recCount')) {
          $('recCount').textContent = recTotal > 0 && recDone === recTotal ? 'Validé ✓' : `${recDone} / ${recTotal}`;
        }
        if ($('recBar')) {
          $('recBar').style.width = recTotal > 0 ? (recDone / recTotal) * 100 + '%' : '0%';
        }
        return;
      } else if (d.recalt) {
        if (RECOVERY.length > 1) {
          st.altParity = st.altParity || {};
          st.altParity.recovery = ((Number(st.altParity.recovery) || 0) + 1) % RECOVERY.length;
          showToast('Routine OFF alternée');
        }
      } else if (t.id === 'menuExportBtn' || d.exportJson) {
        setMenuOpen(false);
        const todayStr = getToday();
        const payload = JSON.stringify(
          {
            app: 'Mon Plan Santé',
            version: 1,
            exportedAt: new Date().toISOString(),
            theme: currentTheme,
            state: st
          },
          null,
          2
        ) + '\n';
        const fileName = `mon-plan-sante-${todayStr}.json`;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        showToast('Sauvegarde JSON téléchargée');
        return;
      } else if (t.id === 'menuImportBtn' || d.importJson) {
        setMenuOpen(false);
        const inp = $('imp');
        if (inp) { inp.value = ''; inp.click(); }
        return;
      } else if (t.id === 'menuBtn') {
        const m = $('appMenu');
        setMenuOpen(m ? m.hidden : false);
        return;
      } else if (d.look) {
        setTheme(d.look);
        return;
      } else if (t.id === 'navBackBtn') {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        setMenuOpen(false);
        st.tab = MAIN_TABS.includes(lastMainTab) ? lastMainTab : 'seance';
        window.scrollTo(0, 0);
        syncHeaderScroll();
      } else if (d.tab && TABS.includes(d.tab)) {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
        setMenuOpen(false);
        st.tab = d.tab;
        window.scrollTo(0, 0);
        syncHeaderScroll();
      } else return;

      save();
      render();
    });

    document.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.daily) {
        const fid = el.dataset.daily;
        if (complementIdSet().has(fid)) return;
        const raw = el.value.trim();
        const v = raw === '' ? 0 : Math.round(num(raw));
        if (!isFinite(v) || v < 0 || v > 2000) return;
        const defs = defaultDailyFoodMap();
        st.dailyFood = st.dailyFood || {};
        if (v === Math.round(defs[fid] || 0)) delete st.dailyFood[fid];
        else st.dailyFood[fid] = v;
        save();
        syncDailyFoodDom(fid, false);
        return;
      }
      if (el.id === 'myOnCardio' || el.id === 'myOffCardio') {
        const v = Math.round(num(el.value));
        if (!isFinite(v) || v < 0 || v > 180) return;
        st.cardio = st.cardio || {};
        st.cardio[el.id === 'myOnCardio' ? 'on' : 'off'] = v;
        save();
        renderCardio();
        return;
      }
      if (el.id === 'cardioMinIn') {
        const v = Math.round(num(el.value));
        if (!isFinite(v) || v < 0 || v > 180) return;
        const day = viewDay();
        st.cardio = st.cardio || {};
        st.cardio[day] = v;
        save();
        syncCardioDom(day, v);
        return;
      }
      if (el.dataset.load) {
        const v = num(el.value);
        if (el.value.trim() === '') delete st.loads[el.dataset.load];
        else if (isFinite(v) && v >= 0) {
          st.loads[el.dataset.load] = v;
          recordLoadHistory(el.dataset.load, v);
        }
        save();
      }
    });

    document.addEventListener('focusout', (e) => {
      const el = e.target;
      if (!el) return;
      if (el.dataset && el.dataset.daily) {
        const fid = el.dataset.daily;
        if (complementIdSet().has(fid)) return;
        const raw = el.value.trim();
        const parsed = raw === '' ? 0 : Math.round(num(raw));
        const clamped = isFinite(parsed) ? Math.max(0, Math.min(2000, parsed)) : 0;
        const defs = defaultDailyFoodMap();
        st.dailyFood = st.dailyFood || {};
        if (clamped === Math.round(defs[fid] || 0)) delete st.dailyFood[fid];
        else st.dailyFood[fid] = clamped;
        save();
        syncDailyFoodDom(fid, true);
        return;
      }
      if (el.id === 'myOnCardio') { el.value = String(cardioTarget('on')); return; }
      if (el.id === 'myOffCardio') { el.value = String(cardioTarget('off')); return; }
      if (el.id === 'cardioMinIn') { const day = viewDay(); syncCardioDom(day, cardioTarget(day)); return; }
      if (el.dataset && el.dataset.load) {
        const saved = st.loads[el.dataset.load];
        el.value = saved != null ? fmtKg(saved) : '';
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if ($('confirmSheet') && !$('confirmSheet').hidden) resolveConfirm(false);
        else if ($('appMenu') && !$('appMenu').hidden) setMenuOpen(false);
      }
    });

    if ($('groups')) {
      $('groups').addEventListener(
        'toggle',
        (e) => {
          const det = e.target;
          if (det && det.dataset && det.dataset.shopGroup) {
            shopGroupOpenPref[det.dataset.shopGroup] = det.open;
          }
        },
        true
      );
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (syncDayRollover()) save();
        render();
      }
    });

    const splitLabels = Object.keys(SESSIONS)
      .map((k) => SESSIONS[k].label || SESSIONS[k].short)
      .join(' · ');
    if (splitLabels) {
      if ($('copySplitSub')) $('copySplitSub').textContent = `${splitLabels}, charges & récup`;
    }

    if ($('imp')) {
      $('imp').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const data = JSON.parse(String(reader.result));
            const src = data && typeof data.state === 'object' && data.state ? data.state : data;
            if (!src || typeof src !== 'object' || Array.isArray(src)) {
              throw new Error('Format de sauvegarde invalide');
            }
            const hasSanteField =
              'loads' in src || 'dailyFood' in src || 'foods' in src || 'qty' in src || 'cycleStart' in src || 'dayKcal' in src || 'cart' in src || 'eaten' in src;
            if (!hasSanteField) {
              throw new Error('Ce fichier ne correspond pas à Mon Plan Santé');
            }
            Object.assign(st, src);
            st.dailyFood = st.dailyFood && typeof st.dailyFood === 'object' ? st.dailyFood : {};
            complementIdSet().forEach((cid) => {
              if (st.dailyFood[cid] != null) delete st.dailyFood[cid];
            });
            st.cardio = st.cardio && typeof st.cardio === 'object' ? st.cardio : {};
            st.cardioTier = st.cardioTier != null && isFinite(Number(st.cardioTier)) ? Math.max(0, Math.round(Number(st.cardioTier))) : null;
            st.cart = st.cart && typeof st.cart === 'object' ? st.cart : {};
            st.altParity = st.altParity && typeof st.altParity === 'object' ? st.altParity : {};
            st.loads = st.loads && typeof st.loads === 'object' ? st.loads : {};
            st.hist = st.hist && typeof st.hist === 'object' ? st.hist : {};
            if (!st.log || typeof st.log !== 'object') st.log = { date: getToday(), done: {}, reps: {} };
            if (TABS.indexOf(st.tab) < 0) st.tab = 'seance';
            if (data.theme === 'auto' || data.theme === 'light' || data.theme === 'dark') {
              setTheme(data.theme);
            }
            save();
            render();
            showToast('Sauvegarde importée');
          } catch (err) {
            showToast((err && err.message) || 'Fichier JSON invalide');
          }
        };
        reader.readAsText(file);
      });
    }

    setTheme(getTheme());
    render();
  }

  initApp();
})();
