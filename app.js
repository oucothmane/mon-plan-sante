/* ==========================================================================
   Mon Plan Santé — Logique Apple Natif Premium (app.js)
   - Zéro valeur en dur : toutes les données lues depuis les 5 fichiers JSON
   - Repas (Anneau Santé, 4 macros à barres, validation 1-tap, swaps)
   - Split (Anneau Fitness, coches par série, minuteur repos flottant, charges ±)
   - Courses (filtre masquer cochés), Mes charges (deltas), Réglages (steppers)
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
  const n1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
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
  const LEAF =
    '<svg class="ic" width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21c1-6 5-10 14-14-1 9-5 13-11 13-1 0-2 0-3 1z"/><path d="M9 15l6-6"/></svg>';

  const REPAS_RING_CIRC = 194.78;
  const SESS_RING_CIRC = 182.21;

  const TITLES = {
    repas: 'Repas',
    recettes: 'Recettes',
    seance: 'Split',
    courses: 'Courses',
    charges: 'Mes charges',
    valeurs: 'Valeurs',
    kcal: 'Réglages'
  };

  // ==========================================================================
  // 2. CONFIGURATION CHARGÉE DEPUIS LES FICHIERS JSON
  // ==========================================================================

  const NE = window.NutritionEngine;
  const FOODS_DEFAULT = NE.FOOD_DB;
  let KCAL_MIN = NE.RULE_CONFIG.kcalMin;
  let KCAL_MAX = NE.RULE_CONFIG.kcalMax;
  let DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal || 2100;
  let PROTS = NE.RULE_CONFIG.proteinSwaps;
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
  let OFF_DAYS = [];
  let SHOP_RULES = null;
  let SPLIT_RULES = {};
  let DIGESTION_GUIDE = null;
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
    if (meals && meals.digestionGuide) DIGESTION_GUIDE = meals.digestionGuide;
    if (meals && meals.recipes) RECIPES = meals.recipes;
    if (courses && courses.shopRules) SHOP_RULES = courses.shopRules;
    if (split) applySplitConfig(split);

    KCAL_MIN = NE.RULE_CONFIG.kcalMin;
    KCAL_MAX = NE.RULE_CONFIG.kcalMax;
    DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal || 2100;
    PROTS = NE.RULE_CONFIG.proteinSwaps;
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
  const TABS = ['seance', 'repas', 'recettes', 'courses', 'charges', 'kcal', 'valeurs'];

  async function initApp() {
    await loadJsonConfigs();

    const initToday = getToday();
    let st = {
      day: 'on',
      tab: 'seance',
      eaten: {},
      eatenDate: initToday,
      cart: {},
      swap: {},
      cycleStart: null,
      dayAutoDate: '',
      viewIdx: 0,
      altParity: {},
      log: { date: initToday, done: {}, reps: {} },
      deloadUntil: null,
      loads: {},
      hist: {},
      shopDays: 8,
      foods: {},
      qty: {},
      dayKcal: null,
      cardio: {}
    };

    try {
      const raw = localStorage.getItem(KEY);
      if (raw) st = Object.assign(st, JSON.parse(raw));
    } catch (e) {}

    st.foods = st.foods || {};
    st.qty = st.qty || {};
    st.cardio = st.cardio || {};
    st.cart = st.cart || {};
    st.swap = st.swap || {};
    st.altParity = st.altParity || {};
    st.loads = st.loads || {};
    st.hist = st.hist || {};
    if (st.shopDays === 7 || st.shopDays === 3) st.shopDays = 8;
    delete st.profile;

    const SWAP_MIG = { poulet: 'chicken', dinde: 'turkey', cabillaud: 'cod', boeuf: 'beef5', pates: 'rice', pasta: 'rice' };
    Object.keys(st.swap).forEach((k) => {
      if (SWAP_MIG[st.swap[k]]) st.swap[k] = SWAP_MIG[st.swap[k]];
    });
    if (!st.v45SingleMode) {
      const oldPh = st.phase === 'maintien' ? 'maintien' : 'seche';
      if (st.targets && st.targets[oldPh] && isFinite(Number(st.targets[oldPh].on))) {
        const oldK = Math.round(Number(st.targets[oldPh].on));
        if (oldK >= 1400 && oldK <= KCAL_MAX && oldK !== DEFAULT_KCAL) st.dayKcal = oldK;
      }
      if (st.cardioTargets && st.cardioTargets[oldPh] && typeof st.cardioTargets[oldPh] === 'object') {
        st.cardio = Object.assign({}, st.cardioTargets[oldPh]);
      }
      if (st.qty && st.qty[oldPh] && typeof st.qty[oldPh] === 'object') {
        st.qty = Object.assign({}, st.qty[oldPh]);
      }
      delete st.phase;
      delete st.targets;
      delete st.cardioTargets;
      st.v45SingleMode = true;
    }
    if (!st.v46Defaults160P90L) { st.qty = {}; st.foods = {}; st.dayKcal = null; st.v46Defaults160P90L = true; }
    if (!st.v47Option2Defaults) { st.qty = {}; st.dayKcal = null; st.v47Option2Defaults = true; }
    if (!st.v48NoOatsSingleShaker) { st.qty = {}; st.dayKcal = null; st.v48NoOatsSingleShaker = true; }
    if (!st.v49PeanutButterShaker) { st.qty = {}; st.dayKcal = null; st.v49PeanutButterShaker = true; }
    if (!st.v50Whey30SingleMode) { st.qty = {}; st.dayKcal = null; st.v50Whey30SingleMode = true; }
    if (!st.v51ExactUserPlan) { st.qty = {}; st.dayKcal = null; st.v51ExactUserPlan = true; }
    if (!st.v52MedSauceCutCaps) { st.qty = {}; st.dayKcal = null; st.v52MedSauceCutCaps = true; }
    delete st.shakerVer;
    st.swap.grain = 'rice';
    ['pasta', 'muesli', 'rice_cake', 'oats', 'mustard', 'ketchup'].forEach((id) => {
      if (st.foods && st.foods[id]) delete st.foods[id];
      if (st.cart && st.cart[id]) delete st.cart[id];
    });
    if (st.qty) {
      Object.keys(st.qty).forEach((dy) => {
        if (st.qty[dy] && typeof st.qty[dy] === 'object') {
          delete st.qty[dy]['midi|ketchup'];
          delete st.qty[dy]['soir|ketchup'];
        }
      });
    }
    if (st.cart && st.cart.tomato_sauce) delete st.cart.tomato_sauce;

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

    const food = (id) => NE.getFood(id, st.foods);
    const profile = () =>
      Object.assign({}, NE.DEFAULT_PROFILE, {
        auto: true,
        dietAdhered: true,
        kcalFloor: KCAL_MIN
      });

    function customTarget() {
      const v = Number(st.dayKcal);
      return st.dayKcal != null && isFinite(v) && v >= 1400 && v <= KCAL_MAX ? Math.round(v) : null;
    }

    const tgt = () => {
      const c = customTarget();
      return c !== null ? c : DEFAULT_KCAL;
    };

    function engineProfile() {
      return Object.assign({}, profile(), {
        actualAvgIntakeKcal: tgt()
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
    // 6. MOTEUR DE CALCUL DES REPAS
    // ==========================================================================

    function qtyMap(day) {
      return (st.qty || {})[day] || {};
    }

    function buildDay(day) {
      const overrideKcal = tgt();
      const plan = NE.buildMealPlan(engineProfile(), day, {
        foodOverrides: st.foods,
        swaps: st.swap,
        overrideKcal
      });

      const ensureFood = (meal, f) => {
        const info = food(f);
        if (info && !meal.items.some((i) => i.f === f)) {
          meal.items.push({ f, n: info.n, g: 0, kcal: 0, p: 0, carbs: 0, l: 0, fib: 0 });
        }
      };
      const meta = NE.RULE_CONFIG.mealMeta || {};
      plan.meals.forEach((meal) => {
        const list = (meta[meal.id] && meta[meal.id].ensureFoods) || [];
        list.forEach((f) => ensureFood(meal, f));
      });

      const qm = qtyMap(day);
      let hasCustom = false;
      const tot = { kcal: 0, p: 0, g: 0, l: 0, fib: 0 };

      plan.meals.forEach((m) => {
        m.kcal = 0;
        m.items.forEach((i) => {
          const key = `${m.id}|${i.f}`;
          i.gAuto = i.g;
          if (qm[key] != null && isFinite(qm[key])) {
            i.g = Math.max(0, Math.round(qm[key]));
            i.custom = i.g !== i.gAuto;
            if (i.custom) hasCustom = true;
          }
          const F = food(i.f);
          const r = i.g / 100;
          i.kcal = F.kcal * r;
          m.kcal += i.kcal;
          tot.p += F.p * r;
          tot.g += F.g * r;
          tot.l += F.l * r;
          tot.fib += (F.fib || 0) * r;
        });
        tot.kcal += m.kcal;
      });

      return {
        meals: plan.meals,
        tot,
        target: plan.dayKcal,
        targetProt: plan.proteinTargetG,
        targetFat: plan.fatTargetG,
        targetCarbs: plan.carbsTargetG,
        fiberTargetG: plan.fiberTargetG,
        lowFiber: Math.round(tot.fib) < NE.RULE_CONFIG.fiber.minG,
        hasCustom,
        N: plan.targets
      };
    }

    // ==========================================================================
    // 7. COPIE REPAS & SPLIT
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

    function formatMealItems(meal) {
      const parts = [];
      (meal.items || []).forEach((i) => {
        if (!i || i.g <= 0) return;
        const F = food(i.f);
        if (!F || (F.hidden && i.f !== 'creatine')) return;
        parts.push(`${Math.round(i.g)} g ${F.n}`);
      });
      return parts.join(', ');
    }

    function formatAllMeals() {
      const P = buildDay(viewDay());
      const t = P.tot;
      const lines = [
        `Plan repas (${Math.round(t.kcal)} / ${Math.round(P.target)} kcal · P ${Math.round(t.p)} g · G ${Math.round(t.g)} g · L ${Math.round(t.l)} g · Fibres ${Math.round(t.fib)} g)`
      ];
      P.meals.forEach((m) => {
        const itemsTxt = formatMealItems(m);
        lines.push(`${m.num}. ${m.name} (${Math.round(m.kcal)} kcal) : ${itemsTxt}`);
      });
      return lines.join('\n');
    }

    async function copyAllMeals(btn) {
      const copied = await copyToClipboard(formatAllMeals());
      if (!copied) {
        showToast('Copie impossible sur ce navigateur');
        return;
      }
      showToast('Repas copiés');
      if (btn) {
        btn.classList.add('is-copied');
        const label = btn.querySelector('strong');
        if (label) label.textContent = 'Repas copiés ✓';
        if (btn._copyTimer) clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
          if (label) label.textContent = 'Copier les repas';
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
          const restStr = e.restTxt || fmtRest(e.rest);
          const muscle = e.m ? ` (${e.m})` : '';
          const ssTag = e.superset ? ` [Superset ${e.superset}]` : '';
          const numTxt = e.block || String(idx);
          lines.push(`${numTxt}. ${e.n}${muscle}${ssTag} — ${setsTxt} · ${e.rir} · ${restStr}${kgTxt}`);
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
            const restStr = e.restTxt || fmtRest(e.rest);
            lines.push(`- ${e.n} — ${e.sets} × ${e.reps} · ${e.rir} · ${restStr}${kgTxt}`);
          });
        });
      }

      if (RECOVERY.length) {
        lines.push('', 'Jours OFF (Routine Posture · ~12 min)');
        RECOVERY.forEach((routine, k) => {
          const items = routine.map((r) => `${r.n} (${r.d})`).join(', ');
          lines.push(RECOVERY.length > 1 ? `- Routine ${k + 1} : ${items}` : `- ${items}`);
        });
      }

      if (SPLIT_RULES && (SPLIT_RULES.progression || SPLIT_RULES.rest || SPLIT_RULES.posture || SPLIT_RULES.deload)) {
        lines.push('');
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
    // 8. RENDU : REPAS, RECETTES, CYCLE & SPLIT
    // ==========================================================================

    let swapOpen = null;

    function itemHint(i) {
      const eggG = 56.7;
      switch (i.f) {
        case 'eggs': {
          const n = Math.round((i.g / eggG) * 2) / 2;
          return `≈ ${String(n).replace('.', ',')} œuf${n > 1 ? 's' : ''}`;
        }
        case 'olive_oil':
          return i.g > 0 ? '≈ ' + spoon(i.g / 5) + ' c. à café' : '0 c. à café';
        case 'creatine':
          return 'dans le shaker';
        case 'berries':
          return i.g > 0 ? 'dans le shaker' : 'option glucides';
        case 'banana':
          return i.g >= 200
            ? '≈ 2 bananes'
            : i.g >= 150
            ? '≈ 1,5 banane'
            : i.g >= 100
            ? '≈ 1 banane moyenne'
            : i.g > 0
            ? '≈ ½ banane'
            : 'option glucides';
        case 'dark_choc': {
          const nc = Math.round(i.g / 5);
          return i.g > 0 ? `le matin · ${nc} carré${nc > 1 ? 's' : ''}` : 'option le matin';
        }
        case 'oats':
          return i.g > 0 ? 'dans le shaker' : 'option glucides';
        case 'peanut_butter':
          return i.g > 0 ? 'dans le shaker' : 'option +kcal';
        case 'mustard':
        case 'ketchup':
          return i.g > 0 ? 'sauce repas' : 'option sauce';
        default:
          return '';
      }
    }

    function qtyControl(i, m) {
      const key = `${m.id}|${i.f}`;
      const F = food(i.f);
      const stp = (F && F.step) || 5;
      const k = Math.round(((F ? F.kcal : 0) * i.g) / 100);
      return `<span class="item-q stepper">
        <button type="button" class="step-btn" data-qstep="${key}|-${stp}" aria-label="Moins"${i.g <= 0 ? ' disabled' : ''}>−</button>
        <span class="q-col">
          <span class="qty-wrap"><input type="text" inputmode="numeric" autocomplete="off" class="qty-in${i.custom ? ' is-custom' : ''}" data-qty="${key}" value="${i.g}" aria-label="${escHtml(F ? F.n : i.f)} en grammes"><i>g</i></span>
          <small data-qkcal="${key}">${k} kcal</small>
        </span>
        <button type="button" class="step-btn" data-qstep="${key}|${stp}" aria-label="Plus">+</button>
      </span>`;
    }

    function itemView(i, m) {
      const F = food(i.f);
      const zeroCls = i.g <= 0 ? ' is-zero' : '';
      if (i.f === 'creatine') {
        return `<li class="${zeroCls}">
          <span class="item-name"><span>${escHtml(F.n)}</span><small>dans le shaker</small></span>
          <span class="item-q"><span class="q-col"><b>${i.g} g</b></span></span>
        </li>`;
      }

      if (PROTS.some((x) => x[0] === i.f)) {
        const open = swapOpen === m.id;
        const chips = open
          ? `<div class="swap-chips" role="group" aria-label="Remplacer par">${PROTS.map(
              (x) =>
                `<button type="button" class="chip" data-swap="${m.id}|${x[0]}" aria-pressed="${
                  x[0] === i.f
                }">${escHtml(x[1])}</button>`
            ).join('')}</div>`
          : '';
        return `<li class="swap-li${zeroCls}">
          <div class="swap-row">
            <button type="button" class="swap-btn" data-swap-open="${m.id}" aria-expanded="${open}">
              <span class="item-name"><span>${escHtml(F.n)}</span><small>${
          open ? 'Choisis ta protéine' : 'Changer ▾'
        }</small></span>
            </button>
            ${qtyControl(i, m)}
          </div>${chips}
        </li>`;
      }

      const hint = itemHint(i);
      const key = `${m.id}|${i.f}`;
      return `<li class="${zeroCls}" data-item-li="${key}">
        <span class="item-name"><span>${escHtml(F.n)}</span>${hint ? `<small data-qhint="${key}">${escHtml(hint)}</small>` : ''}</span>
        ${qtyControl(i, m)}
      </li>`;
    }

    const mealOpenPref = {};

    function mealHTML(m, idx, firstUndoneIdx) {
      const done = !!st.eaten[m.id];
      const defaultOpen = idx === firstUndoneIdx;
      const isOpen = mealOpenPref[m.id] != null ? mealOpenPref[m.id] : defaultOpen;
      const supp = m.supps
        ? `<div class="supp">${PILL}<div><strong>${m.supps}</strong><span>${m.suppNote}</span></div></div>`
        : '';
      return `
        <article class="card meal${done ? ' is-done' : ''}${isOpen ? ' is-open' : ''}">
          <div class="meal-head">
            <button type="button" class="meal-check-btn" data-meal="${m.id}" aria-pressed="${done}" aria-label="${done ? 'Décocher' : 'Valider'} ${escHtml(m.name)}">${done ? CHECK_SM : m.num}</button>
            <button type="button" class="meal-toggle-btn" data-meal-toggle="${m.id}" aria-expanded="${isOpen}">
              <span class="meal-title"><h2>${escHtml(m.name)}</h2><span>${escHtml(m.sub)}</span></span>
              <span class="meal-kcal" data-mkcal="${m.id}">${fmt(m.kcal)} kcal</span>
              <span class="meal-chev" aria-hidden="true">${CHEVRON}</span>
            </button>
          </div>
          <div class="meal-body"${isOpen ? '' : ' hidden'}>
            <ul class="items">${m.items.map((i) => itemView(i, m)).join('')}</ul>
            ${supp}
            <div class="meal-foot">
              <button type="button" class="done-btn" data-meal="${m.id}" aria-pressed="${done}">${CHECK}<span>${
        done ? 'Repas validé' : 'Valider ce repas'
      }</span></button>
            </div>
          </div>
        </article>`;
    }

    function updateRepasSummary(P) {
      const t = P.tot;
      const curK = Math.round(t.kcal);
      const tgtK = Math.round(P.target);
      const diff = tgtK - curK;

      $('kcal').textContent = fmt(curK);
      $('kcalTarget').textContent = `/ ${fmt(tgtK)} kcal`;

      const diffEl = $('kcalDiff');
      diffEl.classList.remove('is-ok', 'is-over');
      if (Math.abs(diff) <= 35) {
        diffEl.textContent = 'Dans la cible ✓';
        diffEl.classList.add('is-ok');
      } else if (diff > 0) {
        diffEl.textContent = `Reste ${fmt(diff)} kcal`;
      } else {
        diffEl.textContent = `+${fmt(-diff)} kcal au-dessus`;
        diffEl.classList.add('is-over');
      }

      $('floorNote').hidden = !P.lowFiber;
      if (P.lowFiber) {
        $('floorNote').textContent = `Fibres basses (${Math.round(t.fib)} g / ${P.fiberTargetG} g) : ajoute un peu de légumes verts.`;
      }

      const tgtP = P.targetProt != null ? P.targetProt : P.N.proteinG;
      const tgtG = P.targetCarbs;
      const tgtL = P.targetFat != null ? P.targetFat : P.N.fatG;
      const tgtF = P.fiberTargetG;

      $('mP').textContent = `${Math.round(t.p)}/${tgtP}g`;
      $('mG').textContent = `${Math.round(t.g)}/${tgtG}g`;
      $('mL').textContent = `${Math.round(t.l)}/${tgtL}g`;
      $('mFib').textContent = `${Math.round(t.fib)}/${tgtF}g`;

      if ($('barMP')) $('barMP').style.width = Math.min(100, (t.p / Math.max(1, tgtP)) * 100) + '%';
      if ($('barMG')) $('barMG').style.width = Math.min(100, (t.g / Math.max(1, tgtG)) * 100) + '%';
      if ($('barML')) $('barML').style.width = Math.min(100, (t.l / Math.max(1, tgtL)) * 100) + '%';
      if ($('barMF')) $('barMF').style.width = Math.min(100, (t.fib / Math.max(1, tgtF)) * 100) + '%';

      const eaten = P.meals.reduce((a, m) => a + (st.eaten[m.id] ? m.kcal : 0), 0);
      const count = P.meals.filter((m) => st.eaten[m.id]).length;
      $('doneCount').textContent = `${count} / ${P.meals.length} repas`;
      $('eaten').textContent = `${fmt(eaten)} kcal mangés`;
      const eatenPct = curK > 0 ? Math.min(1, eaten / curK) : 0;
      if ($('repasRing')) {
        $('repasRing').style.strokeDashoffset = (REPAS_RING_CIRC * (1 - eatenPct)).toFixed(2);
        $('repasRing').classList.toggle('is-empty', eatenPct <= 0);
      }
      if ($('repasRingPct')) {
        $('repasRingPct').textContent = `${Math.round(eatenPct * 100)}%`;
      }
      $('resetQtyRow').hidden = !P.hasCustom;
    }

    function renderRepas() {
      const P = buildDay(viewDay());
      updateRepasSummary(P);
      let firstUndoneIdx = P.meals.findIndex((m) => !st.eaten[m.id]);
      if (firstUndoneIdx < 0) firstUndoneIdx = -1;
      $('meals').innerHTML = P.meals.map((m, idx) => mealHTML(m, idx, firstUndoneIdx)).join('');
    }

    function renderDigestion() {
      const box = $('digestionBox');
      if (!box) return;
      const g = DIGESTION_GUIDE;
      if (!g || !Array.isArray(g.sections) || !g.sections.length) {
        box.hidden = true;
        box.innerHTML = '';
        return;
      }
      box.hidden = false;
      const sectionsHtml = g.sections
        .map(
          (sec) => `
          <div class="digest-sec">
            <div class="digest-sec-head">
              <h3>${escHtml(sec.title)}</h3>
              ${sec.badge ? `<span class="digest-badge">${escHtml(sec.badge)}</span>` : ''}
            </div>
            <ul class="digest-list">
              ${(sec.tips || []).map((tip) => `<li>${escHtml(tip)}</li>`).join('')}
            </ul>
          </div>`
        )
        .join('');
      box.innerHTML = `
        <p class="sec-label">${escHtml(g.sectionLabel || 'Digestion')}</p>
        <details class="card meal digest-card">
          <summary class="meal-head">
            <span class="meal-num digest-ic" aria-hidden="true">${LEAF}</span>
            <div class="meal-title">
              <h2>${escHtml(g.title || 'Préparation digeste')}</h2>
              <span>${escHtml(g.sub || '')}</span>
            </div>
            <span class="meal-chev" aria-hidden="true">${CHEVRON}</span>
          </summary>
          <div class="meal-body digest-body">${sectionsHtml}</div>
        </details>`;
    }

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

    function exHTML(s, e, i, dl, slot, isNext) {
      const nSets = setsFor(e, dl);
      const tech = techOf(e, dl);
      const tSteps = techSteps(tech);
      const nNorm = tech ? nSets - tSteps : nSets;
      const donePrefix = e.altKey ? `${s}|${slot}|v${e.variantIdx}` : `${s}|${slot}`;
      const all = isExDone(donePrefix, e, dl);

      let doneNorm = 0;
      for (let k = 0; k < nNorm; k++) {
        if (st.log.done[`${donePrefix}|${k}`]) doneNorm++;
      }

      const dividerHtml = e.altKey && e.opt
        ? `<p class="sec-div">Fin de séance · Alternance</p>`
        : '';

      const id = donePrefix;
      const isOpen = exOpenPref[id] != null ? exOpenPref[id] : isNext && !all;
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

        S.ex.forEach((_, i) => {
          const e = resolveEx(s, i, vi);
          if (!e || (dl && (e.opt || e.skipDeload))) return;
          const prefix = e.altKey ? `${s}|${i}|v${e.variantIdx}` : `${s}|${i}`;
          const exDone = isExDone(prefix, e, dl);
          const isNext = !exDone && !foundNext;
          if (isNext) foundNext = true;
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

        $('exList').innerHTML = blocksHtml.join('');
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
            ? `Routine ${rIdx + 1}/${RECOVERY.length} · ${curSum} · ~12 min`
            : 'Posture & gainage à la maison · ~12 min';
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

      if ($('cardioCard')) {
        const day = viewDay();
        const min = cardioTarget(day);
        const cDone = !!st.log.done['CARDIO'];
        const sub =
          min <= 0
            ? 'Repos complet · 0 min prévue'
            : day === 'on'
            ? 'Marche / Vélo · Après séance ou journée'
            : 'Marche active · Récupération';
        $('cardioCard').innerHTML = `
          <p class="sec-label">Cardio</p>
          <section class="card panel cardio-card" aria-label="Cardio du jour">
            <div class="cardio-top">
              <div class="cardio-hero">
                <h2>Cardio du jour</h2>
                <p class="hint" id="cardioHint">${sub}</p>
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
    // 9. RENDU : COURSES (AVEC FILTRE MASQUER COCHÉS)
    // ==========================================================================

    const packs = (t, size, one, many) => {
      const n = Math.max(1, Math.ceil(t / size - 0.001));
      return `${n} ${n > 1 ? many : one}`;
    };
    const kgUp = (g) => String(Math.max(0.5, Math.ceil(g / 500) * 0.5)).replace('.', ',') + ' kg';

    function shopCounts() {
      const N = st.shopDays || 8;
      const ti = cycleIdx();
      let on = 0;
      for (let k = 0; k < N; k++) {
        const isOn =
          ti === null || !CYCLE.length
            ? (st.day === 'on') === (k % 2 === 0)
            : ((ti + k) % CYCLE.length) % 2 === 0;
        if (isOn) on++;
      }
      return { N, on, off: N - on };
    }

    function shopping() {
      const T = {};
      const C = shopCounts();
      [
        [buildDay('on'), C.on],
        [buildDay('off'), C.off]
      ].forEach((pair) => {
        pair[0].meals.forEach((m) =>
          m.items.forEach((i) => {
            T[i.f] = (T[i.f] || 0) + i.g * pair[1];
          })
        );
      });
      const g = (id) => Math.round(T[id] || 0);
      const rules = SHOP_RULES || {};
      const eggWeightG = Number(rules.eggWeightG) || 56.7;
      const eggBoxSize = Number(rules.eggBoxSize) || 12;
      const oilDensity = Number(rules.oilDensity) || 0.916;
      const ml = Math.round(g('olive_oil') / oilDensity / 5) * 5;
      const nEggs = Math.ceil(g('eggs') / eggWeightG - 0.001);
      const r = (id, n, need, buy) => ({ id, n, need, buy });

      const grocery = [];
      (rules.epicerie || []).forEach((it) => {
        if (it.type === 'oil') {
          if (ml > 0) {
            grocery.push(r(it.id, it.label, '~' + ml + ' ml', ml <= 500 ? '1 bouteille 50 cl' : '1 bouteille 1 L'));
          }
          return;
        }
        const amt = g(it.id);
        if (it.optional && amt <= 0) return;
        grocery.push(r(it.id, it.label, fmt(amt) + ' g', packs(amt, it.packSize, it.one, it.many)));
      });

      const freshItems = [];
      (rules.meats || []).forEach((x) => {
        const amt = g(x.id);
        if (amt > 0) {
          const buy = x.packSize ? packs(amt, x.packSize, x.one, x.many) : '≈ ' + kgUp(amt * (x.mult || 1));
          freshItems.push(r(x.id, x.label, fmt(amt) + ' g', buy));
        }
      });
      const nBoxes = Math.max(1, Math.ceil(nEggs / eggBoxSize));
      freshItems.push(
        r('oeufs', 'Œufs (calibre L)', nEggs + ' œufs', nBoxes + (nBoxes > 1 ? ` boîtes de ${eggBoxSize}` : ` boîte de ${eggBoxSize}`))
      );
      (rules.fresh || []).forEach((x) => {
        if (x.fixed) {
          freshItems.push(r(x.id, x.label, x.need || '', x.buy || 'Vérifier stock'));
          return;
        }
        const amt = g(x.id);
        if (amt > 0) {
          const buy = x.packSize ? packs(amt, x.packSize, x.one, x.many) : '≈ ' + kgUp(amt * (x.mult || 1));
          freshItems.push(r(x.id, x.label, fmt(amt) + ' g', buy));
        }
      });

      const spiceItems = (rules.assaisonnements || []).map((s) =>
        r(s.id, s.label, s.need || '', s.buy || 'Vérifier stock')
      );

      const compItems = (rules.complements || []).map((c) =>
        r(c.id, c.label, c.fromFood ? fmt(g(c.id)) + ' g' : c.need, c.buy || 'Vérifier stock')
      );

      const groups = [
        { title: 'Frais', items: freshItems },
        { title: 'Épicerie', items: grocery }
      ];
      if (spiceItems.length) {
        groups.push({ title: 'Épices & Assaisonnements', items: spiceItems });
      }
      groups.push({ title: 'Compléments', items: compItems });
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
          const isStockGroup = g.title === 'Épices & Assaisonnements' || g.title === 'Compléments';
          const isOpen =
            shopGroupOpenPref[g.title] != null ? shopGroupOpenPref[g.title] : !isStockGroup;
          const badgeTxt = isStockGroup
            ? `Stock · ${g.items.length}`
            : `${groupDone} / ${g.items.length}`;
          return `
            <details class="group group-fold${isStockGroup ? ' is-stock' : ''}" data-shop-group="${escHtml(g.title)}"${isOpen ? ' open' : ''}>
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
                  ${buyTxt ? `<span class="row-buy">${escHtml(buyTxt)}</span>` : ''}
                </button>`;
                })
                .join('')}</div>
            </details>`;
        })
        .join('') || `<section class="card panel"><p class="hint" style="text-align:center">Tout est dans le panier ✓</p></section>`;

      const C = shopCounts();
      $('cartBasis').textContent = `Pour ${C.N} jours (${C.on} ON · ${C.off} OFF)`;
      document
        .querySelectorAll('[data-shop]')
        .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shop) === C.N)));
      $('cartCount').textContent = `${count} / ${total}`;
      $('cartBar').style.width = total > 0 ? (count / total) * 100 + '%' : '0%';
      if ($('resetCart')) $('resetCart').hidden = count === 0;
      if ($('toggleHideCartBtn')) {
        $('toggleHideCartBtn').setAttribute('aria-pressed', String(hideCheckedCart));
        $('toggleHideCartBtn').textContent = hideCheckedCart ? 'Tout afficher' : 'Masquer cochés';
      }
    }

    const REF_KEYS = [
      ['kcal', 'kcal'],
      ['p', 'P'],
      ['g', 'G'],
      ['l', 'L']
    ];

    function foodRefGroups() {
      const order = NE.RULE_CONFIG.foodsGroupOrder || ['Protéines', 'Glucides', 'Lipides', 'Légumes'];
      const map = {};
      order.forEach((g) => { map[g] = []; });
      Object.keys(FOODS_DEFAULT).forEach((id) => {
        const F = FOODS_DEFAULT[id];
        if (!F || F.hidden) return;
        const g = F.group || 'Autres';
        if (!map[g]) map[g] = [];
        map[g].push(id);
      });
      return Object.keys(map)
        .filter((g) => map[g].length > 0)
        .map((g) => [g, map[g]]);
    }

    function buildFoodRef() {
      if (!$('foodRef')) return;
      $('foodRef').innerHTML = foodRefGroups()
        .map(
          ([g, list]) =>
            `<p class="ref-group">${escHtml(g)}</p>` +
            list
              .map((f) => {
                const F = food(f);
                return `<div class="ref-row"><span class="ref-name">${escHtml(F.n)} <small id="refTag-${f}"></small></span>
          <div class="ref-in">${REF_KEYS.map(
            ([k, lab]) =>
              `<label><small>${lab}</small><input type="text" inputmode="decimal" autocomplete="off" data-food="${f}|${k}" value="${
                k === 'kcal' ? Math.round(F[k]) : n1(F[k])
              }"></label>`
          ).join('')}</div></div>`;
              })
              .join('')
        )
        .join('');
    }

    function renderFoodRef() {
      if (!$('foodRef')) return;
      let any = false;
      foodRefGroups().forEach(([, list]) =>
        list.forEach((f) => {
          const mod = Object.keys((st.foods || {})[f] || {}).length > 0;
          any = any || mod;
          const tag = $('refTag-' + f);
          if (!tag) return;
          tag.textContent = mod ? 'modifié' : (FOODS_DEFAULT[f] && FOODS_DEFAULT[f].badge) || 'Table';
          tag.classList.toggle('is-mod', mod);
        })
      );
      if ($('resetFoods')) $('resetFoods').hidden = !any;
    }

    function customCardio(day) {
      const c = st.cardio && st.cardio[day];
      return c != null && isFinite(c) && c >= 0 ? c : null;
    }

    function cardioTarget(day) {
      const cust = customCardio(day);
      if (cust != null) return cust;
      const cCfg = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioTargets) || { on: 50, off: 30 };
      return day === 'on' ? Number(cCfg.on) || 0 : Number(cCfg.off) || 0;
    }

    function renderKcal() {
      const dayVal = tgt();
      const isCustom = customTarget() !== null;
      if ($('myDayKcal')) {
        if (document.activeElement !== $('myDayKcal')) $('myDayKcal').value = dayVal;
        $('myDayKcal').classList.toggle('is-custom', isCustom);
      }
      if ($('resetTargetsBtn')) $('resetTargetsBtn').hidden = !isCustom;

      if ($('kcalPreviewSub')) {
        const P = buildDay(viewDay());
        $('kcalPreviewSub').textContent = `Cible macros : ${P.targetProt}P · ${P.targetCarbs}G · ${P.targetFat}L`;
      }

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
              ? '#121110'
              : '#F6F3ED'
            : isDark
            ? '#121110'
            : '#F6F3ED';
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

    const MAIN_TABS = ['seance', 'repas', 'recettes', 'courses'];
    const MENU_TABS = ['charges', 'valeurs', 'kcal'];
    let lastMainTab = MAIN_TABS.includes(st.tab) ? st.tab : 'seance';

    function setMenuOpen(open) {
      const m = $('appMenu');
      const b = $('menuBtn');
      if (m) m.hidden = !open;
      if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function render() {
      $('app').dataset.day = viewDay();
      if (MAIN_TABS.includes(st.tab)) lastMainTab = st.tab;
      const raw = new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
      });
      $('date').textContent = raw.charAt(0).toUpperCase() + raw.slice(1);
      $('screenTitle').textContent = TITLES[st.tab] || 'Split';

      const inMenu = MENU_TABS.includes(st.tab);

      if ($('navBackBtn')) {
        $('navBackBtn').hidden = !inMenu;
        if (inMenu && $('navBackLabel')) {
          $('navBackLabel').textContent = TITLES[lastMainTab] || 'Split';
        }
      }
      if ($('date')) $('date').hidden = inMenu;

      if ($('menuBtn')) {
        $('menuBtn').classList.toggle('is-active', inMenu);
      }

      const hideCyc = inMenu || st.tab === 'recettes' || st.tab === 'courses';
      $('cycBar').hidden = hideCyc;

      TABS.forEach((t) => {
        if ($('view-' + t)) $('view-' + t).hidden = st.tab !== t;
      });
      document.querySelectorAll('.tab, .menu-item').forEach((b) => {
        if (b.dataset.tab === st.tab) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });

      if (!hideCyc) renderCycle();
      if (st.tab === 'repas') renderRepas();
      else if (st.tab === 'seance') renderSeance();
      else if (st.tab === 'courses') renderCourses();
      else if (st.tab === 'charges') renderCharges();
      else if (st.tab === 'valeurs') renderFoodRef();
      else if (st.tab === 'kcal') renderKcal();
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

    function syncFoodItemDom(day, mid, f, syncInputValue) {
      const key = `${mid}|${f}`;
      const P = buildDay(day);
      updateRepasSummary(P);
      const m = P.meals.find((x) => x.id === mid);
      const it = m && m.items.find((x) => x.f === f);
      if (it) {
        const input = document.querySelector(`[data-qty="${key}"]`);
        if (input) {
          if (syncInputValue) input.value = String(it.g);
          input.classList.toggle('is-custom', !!it.custom);
          const minusBtn = input.closest('.stepper') && input.closest('.stepper').querySelector('[data-qstep*="|-"]');
          if (minusBtn) minusBtn.disabled = it.g <= 0;
        }
        const li = document.querySelector(`[data-item-li="${key}"]`);
        if (li) li.classList.toggle('is-zero', it.g <= 0);
        const qk = document.querySelector(`[data-qkcal="${key}"]`);
        if (qk) qk.textContent = `${Math.round(it.kcal)} kcal`;
        const qh = document.querySelector(`[data-qhint="${key}"]`);
        if (qh) qh.textContent = itemHint(it);
      }
      if (m) {
        const mk = document.querySelector(`[data-mkcal="${mid}"]`);
        if (mk) mk.textContent = `${fmt(m.kcal)} kcal`;
      }
    }

    function syncCardioDom(day, min) {
      const inp = $('cardioMinIn');
      if (inp && document.activeElement !== inp) inp.value = String(min);
      const minusBtn = document.querySelector('#cardioCard [data-cstep="-5"]');
      const plusBtn = document.querySelector('#cardioCard [data-cstep="5"]');
      if (minusBtn) minusBtn.disabled = min <= 0;
      if (plusBtn) plusBtn.disabled = min >= 180;
      if ($('cardioHint')) {
        $('cardioHint').textContent =
          min <= 0
            ? 'Repos complet · 0 min prévue'
            : day === 'on'
            ? 'Marche / Vélo · Après séance ou journée'
            : 'Marche active · Récupération';
      }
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
      if (t.id === 'copyMealsBtn') { copyAllMeals(t); return; }
      if (t.id === 'copySplitBtn') { copyFullSplit(t); return; }
      if (t.id === 'resetTargetsBtn') {
        st.dayKcal = null;
        save();
        render();
        showToast('Kcal remises par défaut');
        return;
      } else if (t.id === 'resetCardioBtn') {
        st.cardio = {};
        save();
        render();
        showToast('Cardio remis par défaut');
        return;
      } else if (d.kstep) {
        const next = Math.max(1400, Math.min(KCAL_MAX, tgt() + Number(d.kstep)));
        st.dayKcal = next === DEFAULT_KCAL ? null : next;
        save();
        renderKcal();
        return;
      } else if (d.scstep) {
        const [dayKey, dv] = d.scstep.split('|');
        const next = Math.max(0, Math.min(180, cardioTarget(dayKey) + Number(dv)));
        st.cardio = st.cardio || {};
        st.cardio[dayKey] = next;
        save();
        renderKcal();
        return;
      } else if (d.shop) {
        st.shopDays = Number(d.shop);
      } else if (d.swapOpen) {
        swapOpen = swapOpen === d.swapOpen ? null : d.swapOpen;
        render();
        return;
      } else if (d.swap) {
        const [mid, f] = d.swap.split('|');
        st.swap[mid] = f;
        if (st.qty) {
          ['on', 'off'].forEach((dy) => {
            const qd = st.qty[dy];
            if (qd) PROTS.forEach(([fid]) => delete qd[`${mid}|${fid}`]);
          });
        }
        swapOpen = null;
      } else if (d.mealToggle) {
        const mid = d.mealToggle;
        const P = buildDay(viewDay());
        const idx = P.meals.findIndex((x) => x.id === mid);
        const firstUndoneIdx = P.meals.findIndex((x) => !st.eaten[x.id]);
        const curOpen = mealOpenPref[mid] != null ? mealOpenPref[mid] : idx === firstUndoneIdx;
        mealOpenPref[mid] = !curOpen;
        renderRepas();
        return;
      } else if (d.meal) {
        e.preventDefault();
        e.stopPropagation();
        st.eaten[d.meal] = !st.eaten[d.meal];
        delete mealOpenPref[d.meal];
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
      } else if (d.qstep) {
        const [mid, f, v] = d.qstep.split('|');
        const dv = Number(v);
        const day = viewDay();
        const P = buildDay(day);
        const m = P.meals.find((x) => x.id === mid);
        const it = m && m.items.find((x) => x.f === f);
        const ng = Math.max(0, Math.min(2000, (it ? it.g : 0) + dv));
        st.qty = st.qty || {};
        st.qty[day] = st.qty[day] || {};
        if (it && ng === it.gAuto) delete st.qty[day][`${mid}|${f}`];
        else st.qty[day][`${mid}|${f}`] = ng;
        save();
        syncFoodItemDom(day, mid, f, true);
        return;
      } else if (t.id === 'resetQty') {
        if (st.qty) delete st.qty[viewDay()];
        showToast('Grammes auto rétablis');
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
          if (isExDone(prefix, exo, deloadOn())) {
            delete exOpenPref[prefix];
            showToast(`${exo.n} terminé ✓`);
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
        if (loadIn) loadIn.value = fmtKg(nextKg);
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
      } else if (t.id === 'menuExportBtn') {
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
      } else if (t.id === 'menuImportBtn') {
        setMenuOpen(false);
        const inp = $('imp');
        if (inp) { inp.value = ''; inp.click(); }
        return;
      } else if (t.id === 'menuBtn') {
        const m = $('appMenu');
        setMenuOpen(m ? m.hidden : false);
        return;
      } else if (t.id === 'resetFoods') {
        const ok = await askConfirm({
          title: 'Valeurs par défaut ?',
          message: 'Toutes tes modifications nutritionnelles personnalisées seront réinitialisées.',
          confirmLabel: 'Réinitialiser',
          danger: true
        });
        if (!ok) return;
        st.foods = {};
        save();
        buildFoodRef();
        showToast('Valeurs par défaut rétablies');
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
      if (el.dataset.qty) {
        const key = el.dataset.qty;
        const day = viewDay();
        const raw = el.value.trim();
        const v = raw === '' ? 0 : Math.round(num(raw));
        if (!isFinite(v) || v < 0 || v > 2000) return;
        st.qty = st.qty || {};
        st.qty[day] = st.qty[day] || {};
        st.qty[day][key] = v;
        save();
        const [mid, f] = key.split('|');
        syncFoodItemDom(day, mid, f, false);
        return;
      }
      if (el.dataset.food) {
        const [f, k] = el.dataset.food.split('|');
        const v = num(el.value);
        st.foods = st.foods || {};
        const o = (st.foods[f] = Object.assign({}, st.foods[f]));
        if (el.value.trim() === '' || v === FOODS_DEFAULT[f][k]) delete o[k];
        else if (isFinite(v) && v >= 0 && v <= (k === 'kcal' ? 900 : 100)) o[k] = v;
        else return;
        if (!Object.keys(o).length) delete st.foods[f];
        save();
        renderFoodRef();
        return;
      }
      if (el.id === 'myDayKcal') {
        const v = Math.round(num(el.value));
        if (!isFinite(v) || v < 1400 || v > KCAL_MAX) return;
        st.dayKcal = v === DEFAULT_KCAL ? null : v;
        save();
        renderKcal();
        return;
      }
      if (el.id === 'myOnCardio' || el.id === 'myOffCardio') {
        const v = Math.round(num(el.value));
        if (!isFinite(v) || v < 0 || v > 180) return;
        st.cardio = st.cardio || {};
        st.cardio[el.id === 'myOnCardio' ? 'on' : 'off'] = v;
        save();
        renderKcal();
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
      if (el.dataset && el.dataset.qty) {
        const key = el.dataset.qty;
        const [mid, f] = key.split('|');
        const day = viewDay();
        const raw = el.value.trim();
        const parsed = raw === '' ? 0 : Math.round(num(raw));
        const clamped = isFinite(parsed) ? Math.max(0, Math.min(2000, parsed)) : 0;
        const P = buildDay(day);
        const m = P.meals.find((x) => x.id === mid);
        const it = m && m.items.find((x) => x.f === f);
        st.qty = st.qty || {};
        st.qty[day] = st.qty[day] || {};
        if (it && clamped === it.gAuto) delete st.qty[day][key];
        else st.qty[day][key] = clamped;
        save();
        syncFoodItemDom(day, mid, f, true);
        return;
      }
      if (el.dataset && el.dataset.food) {
        const [f, k] = el.dataset.food.split('|');
        const F = food(f);
        el.value = k === 'kcal' ? Math.round(F[k]) : n1(F[k]);
        return;
      }
      if (el.id === 'myDayKcal') { el.value = String(tgt()); return; }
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
      if ($('menuChargesSub')) $('menuChargesSub').textContent = `Carnet ${splitLabels}`;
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
              'loads' in src || 'foods' in src || 'qty' in src || 'cycleStart' in src || 'dayKcal' in src || 'cart' in src || 'eaten' in src;
            if (!hasSanteField) {
              throw new Error('Ce fichier ne correspond pas à Mon Plan Santé');
            }
            Object.assign(st, src);
            st.foods = st.foods && typeof st.foods === 'object' ? st.foods : {};
            st.qty = st.qty && typeof st.qty === 'object' ? st.qty : {};
            st.cardio = st.cardio && typeof st.cardio === 'object' ? st.cardio : {};
            st.cart = st.cart && typeof st.cart === 'object' ? st.cart : {};
            st.swap = st.swap && typeof st.swap === 'object' ? st.swap : {};
            st.altParity = st.altParity && typeof st.altParity === 'object' ? st.altParity : {};
            st.loads = st.loads && typeof st.loads === 'object' ? st.loads : {};
            st.hist = st.hist && typeof st.hist === 'object' ? st.hist : {};
            st.eaten = st.eaten && typeof st.eaten === 'object' ? st.eaten : {};
            if (!st.log || typeof st.log !== 'object') st.log = { date: getToday(), done: {}, reps: {} };
            if (data.theme === 'auto' || data.theme === 'light' || data.theme === 'dark') {
              setTheme(data.theme);
            }
            save();
            buildFoodRef();
            render();
            showToast('Sauvegarde importée');
          } catch (err) {
            showToast((err && err.message) || 'Fichier JSON invalide');
          }
        };
        reader.readAsText(file);
      });
    }

    buildFoodRef();
    renderDigestion();
    renderRecipes();
    setTheme(getTheme());
    render();
  }

  initApp();
})();
