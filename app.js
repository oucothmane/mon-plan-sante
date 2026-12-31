(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const dayNo = (s) => { const p = s.split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5); };
  const fromNo = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const dateOf = (s) => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const longDate = (s) => dateOf(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = (s) => dateOf(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const getToday = () => ymd(new Date());
  const num = (v) => parseFloat(String(v || '').replace(',', '.'));
  const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
  const fmtKg = (v) => String(v).replace('.', ',');
  const spoon = (x) => String(Math.max(0.5, Math.round(x * 2) / 2)).replace('.', ',');
  const fmtRest = (s) => (s >= 60 ? Math.floor(s / 60) + '′' + (s % 60 ? pad(s % 60) : '') : s + ' s');
  const cleanTitle = (s) => String(s || '').replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '').trim();
  const escHtml = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const CHECK = '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const CHECK_SM = '<svg class="ic" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const CLOCK = '<svg class="ic" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg>';
  const CHEVRON = '<svg class="ic chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const CHEVRON_R = '<svg class="ic chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

  const SESS_RING_CIRC = 182.21;
  const TITLES = {
    seance: 'Split',
    charges: 'Mes charges',
    courses: 'Courses',
    quotidien: 'Par jour',
    recettes: 'Recettes',
    cardio: 'Cardio',
    kcal: 'Réglages'
  };

  // ---------- Config chargée depuis les 5 fichiers JSON ----------

  const NE = window.NutritionEngine;
  let KCAL_MIN = NE.RULE_CONFIG.kcalMin;
  let KCAL_MAX = NE.RULE_CONFIG.kcalMax;
  let DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal;
  let TECH = {};
  let DELOAD_MAX_SETS = 2;
  let DEFAULT_STEP_KG = 2.5;
  let SESSIONS = {};
  let ALT_EX = {};
  let DEFAULT_KG = {};
  let STEP_KG = {};
  let CYCLE = [];
  let RECOVERY = [];
  let RECOVERY_DURATION = '';
  let OFF_DAYS = [];
  let SHOP_RULES = null;
  let SPLIT_RULES = {};
  let RECIPES = null;

  const techSteps = (t) => (t ? t.steps || 2 : 0);
  const techOf = (e, dl) => (dl ? null : TECH[e.tech] || null);
  const defKg = (e) => DEFAULT_KG[e.n];
  const stepFor = (e) => STEP_KG[e.n] || DEFAULT_STEP_KG;
  const onDaysList = () => CYCLE.map((x, k) => (x ? k : -1)).filter((k) => k >= 0);

  function normalizeEx(raw) {
    const t = raw.tech ? TECH[raw.tech] : null;
    const item = {
      block: raw.block || '',
      m: raw.m || '',
      n: raw.n || '',
      short: raw.short || '',
      note: raw.note || '',
      sets: (Number(raw.sets) || 3) + (t ? techSteps(t) : 0),
      reps: raw.reps || '',
      rir: raw.rir || '',
      tempo: raw.tempo || '',
      rest: Number(raw.rest) || 90,
      restTxt: raw.restTxt || '',
      opt: !!raw.opt,
      skipDeload: !!raw.skipDeload,
      poly: !!raw.poly,
      superset: raw.superset || '',
      supersetHead: raw.supersetHead || ''
    };
    if (raw.tech) item.tech = raw.tech;
    if (raw.defaultKg != null) DEFAULT_KG[item.n] = Number(raw.defaultKg);
    if (raw.stepKg != null) STEP_KG[item.n] = Number(raw.stepKg);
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
    RECOVERY_DURATION = split.recoveryDuration || '';
    OFF_DAYS = CYCLE.map((x, k) => (x ? -1 : k)).filter((k) => k >= 0);

    SESSIONS = {}; ALT_EX = {}; DEFAULT_KG = {}; STEP_KG = {};
    Object.keys(split.altExercises || {}).forEach((k) => {
      if (Array.isArray(split.altExercises[k])) ALT_EX[k] = split.altExercises[k].map(normalizeEx);
    });
    Object.keys(split.sessions || {}).forEach((k) => {
      const s = split.sessions[k];
      SESSIONS[k] = {
        day: s.day || '',
        short: s.short || k,
        label: s.label || s.short || k,
        title: s.title || k,
        sub: s.sub || '',
        ex: (s.ex || []).map((r) => (r.altKey && ALT_EX[r.altKey]) ? { isAlt: true, altKey: r.altKey, variants: ALT_EX[r.altKey] } : normalizeEx(r))
      };
    });
  }

  async function loadJsonConfigs() {
    if (typeof fetch !== 'function') return;
    const fj = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [rules, foods, meals, courses, split] = await Promise.all([
      fj('./plan-rules.json'), fj('./foods.json'), fj('./meals.json'), fj('./courses.json'), fj('./split.json')
    ]);
    if (rules) NE.applyConfig(rules);
    if (foods && foods.foods) NE.applyConfig({ foods: foods.foods, foodsGroupOrder: foods.groupOrder });
    if (meals && meals.mealMeta) NE.applyConfig({ mealMeta: meals.mealMeta });
    if (meals && meals.recipes) RECIPES = meals.recipes;
    if (courses && courses.shopRules) SHOP_RULES = courses.shopRules;
    if (split) applySplitConfig(split);

    KCAL_MIN = NE.RULE_CONFIG.kcalMin;
    KCAL_MAX = NE.RULE_CONFIG.kcalMax;
    DEFAULT_KCAL = NE.RULE_CONFIG.defaultKcal;
  }

  // ---------- Sheets & Dynamic Island Rest Timer ----------

  let confirmResolver = null;
  function syncBodyLock() {
    const has = ['cycleSheet', 'recipeSheet', 'appMenu', 'confirmSheet'].some((id) => $(id) && !$(id).hidden);
    document.body.style.overflow = has ? 'hidden' : '';
  }

  function setSheetOpen(id, open) {
    const el = $(id);
    if (!el) return;
    el.hidden = !open;
    if (id === 'cycleSheet' && $('cyclePillBtn')) $('cyclePillBtn').setAttribute('aria-expanded', String(!!open));
    if (id === 'appMenu' && $('openThemeSheetBtn')) $('openThemeSheetBtn').setAttribute('aria-expanded', String(!!open));
    syncBodyLock();
  }

  function askConfirm({ title, message, confirmLabel = 'Confirmer', danger = false }) {
    $('confirmTitle').textContent = title || 'Confirmer';
    $('confirmMsg').textContent = message || '';
    const okBtn = $('confirmOkBtn');
    okBtn.textContent = confirmLabel;
    okBtn.className = 'btn' + (danger ? ' is-danger' : '');
    $('confirmSheet').hidden = false;
    syncBodyLock();
    okBtn.focus();
    return new Promise((r) => { confirmResolver = r; });
  }

  function resolveConfirm(ans) {
    $('confirmSheet').hidden = true;
    syncBodyLock();
    if (confirmResolver) { const fn = confirmResolver; confirmResolver = null; fn(!!ans); }
  }

  function playBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + 0.36);
    } catch (e) {}
  }

  let restState = { total: 0, endAt: 0, label: '', iv: null };
  function stopRestTimer() {
    if (restState.iv) clearInterval(restState.iv);
    restState = { total: 0, endAt: 0, label: '', iv: null };
    $('restIsland').hidden = true;
    $('app').classList.remove('has-rest-timer');
  }

  function renderRestTimer() {
    if (!restState.endAt) return;
    const remSec = Math.max(0, Math.ceil((restState.endAt - Date.now()) / 1000));
    $('restTimerVal').textContent = `${Math.floor(remSec / 60)}:${pad(remSec % 60)}`;
    $('restTimerLabel').textContent = restState.label || 'Repos';
    if (restState.total > 0) $('restRingFg').style.strokeDashoffset = (88 * (1 - Math.max(0, Math.min(1, remSec / restState.total)))).toFixed(2);
    if (remSec <= 0) {
      playBeep();
      if (navigator.vibrate) try { navigator.vibrate([120, 60, 120]); } catch (e) {}
      stopRestTimer();
    }
  }

  function startRestTimer(seconds, label) {
    const sec = Math.max(10, Math.round(Number(seconds) || 90));
    if (restState.iv) clearInterval(restState.iv);
    restState = { total: sec, endAt: Date.now() + sec * 1000, label: label || 'Repos', iv: null };
    $('restIsland').hidden = false;
    $('app').classList.add('has-rest-timer');
    renderRestTimer();
    restState.iv = setInterval(renderRestTimer, 250);
  }

  function adjustRestTimer(deltaSec) {
    if (!restState.endAt) return;
    const nextEnd = restState.endAt + deltaSec * 1000;
    const remSec = Math.max(0, Math.ceil((nextEnd - Date.now()) / 1000));
    if (remSec <= 0) { stopRestTimer(); return; }
    restState.endAt = nextEnd;
    if (remSec > restState.total) restState.total = remSec;
    renderRestTimer();
  }

  // ---------- App Init & State ----------

  const KEY = 'mon-plan-repas-v1';
  const TABS = ['seance', 'charges', 'courses', 'quotidien', 'recettes', 'cardio', 'kcal'];
  const MAIN_TABS = ['seance', 'courses', 'cardio', 'kcal'];
  const TAB_GROUP = { seance: 'seance', charges: 'seance', courses: 'courses', quotidien: 'courses', recettes: 'courses', cardio: 'cardio', kcal: 'kcal' };
  const SUB_NAVS = {
    seance: [['seance', 'Séance'], ['charges', 'Mes charges']],
    courses: [['courses', 'Liste'], ['quotidien', 'Par jour'], ['recettes', 'Recettes']]
  };

  async function initApp() {
    await loadJsonConfigs();

    const initToday = getToday();
    let st = {
      day: 'on', tab: 'seance', cart: {}, dailyFood: {}, cycleStart: null, dayAutoDate: '',
      viewIdx: 0, altParity: {}, log: { date: initToday, done: {}, reps: {} },
      deloadUntil: null, loads: {}, hist: {}, shopDays: 8, cardio: {}, cardioTier: null,
      cardioLog: {}, cardioDur: {}
    };
    try { const raw = localStorage.getItem(KEY); if (raw) st = Object.assign(st, JSON.parse(raw)); } catch (e) {}

    st.dailyFood = (st.dailyFood && typeof st.dailyFood === 'object') ? st.dailyFood : {};
    st.cardio = (st.cardio && typeof st.cardio === 'object') ? st.cardio : {};
    st.cardioLog = (st.cardioLog && typeof st.cardioLog === 'object' && !Array.isArray(st.cardioLog)) ? st.cardioLog : {};
    st.cardioDur = (st.cardioDur && typeof st.cardioDur === 'object' && !Array.isArray(st.cardioDur)) ? st.cardioDur : {};
    if (st.log && st.log.date === initToday && st.log.done && !st.cardioLog[initToday]) {
      const hadWalk = !!st.log.done['CARDIO'];
      const hadBonus = !!st.log.done['CARDIO_BONUS'];
      if (hadWalk || hadBonus) {
        const mig = { go: hadWalk, back: hadWalk, extra: {} };
        if (hadBonus) {
          const acts = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioActivities) || [];
          const defAct = acts[0] || { id: 'incline', defaultMin: 30 };
          mig.extra[defAct.id] = Number(defAct.defaultMin) || 30;
        }
        st.cardioLog[initToday] = mig;
      }
    }
    st.cart = st.cart || {};
    st.altParity = st.altParity || {};
    st.loads = st.loads || {};
    st.hist = st.hist || {};
    if (st.shopDays === 7 || st.shopDays === 3) st.shopDays = 8;
    delete st.profile;

    if (!st.v45SingleMode) {
      const oldPh = st.phase === 'maintien' ? 'maintien' : 'seche';
      if (st.cardioTargets && st.cardioTargets[oldPh] && typeof st.cardioTargets[oldPh] === 'object') st.cardio = Object.assign({}, st.cardioTargets[oldPh]);
      delete st.phase; delete st.targets; delete st.cardioTargets;
      st.v45SingleMode = true;
    }
    delete st.shakerVer;
    ['rice', 'pasta_semi', 'muesli', 'rice_cake', 'oats', 'mustard', 'ketchup', 'peanut_butter', 'whey', 'creatine'].forEach((id) => {
      if (st.dailyFood[id] != null) delete st.dailyFood[id];
      if (id !== 'whey' && id !== 'creatine' && st.cart[id]) delete st.cart[id];
    });

    const splitSig = CYCLE.join(',');
    if (CYCLE.length && (st.cycleLen !== CYCLE.length || st.splitSig !== splitSig)) {
      st.cycleLen = CYCLE.length; st.splitSig = splitSig; st.cycleStart = null; st.viewIdx = 0; st.dayAutoDate = ''; st.altParity = {};
      st.log = { date: getToday(), done: {}, reps: {} };
    }
    if (!st.v53SplitFirst) { st.tab = 'seance'; st.v53SplitFirst = true; }
    if (st.tab === 'valeurs') st.tab = 'quotidien';
    if (!TABS.includes(st.tab)) st.tab = 'seance';

    let hideCheckedCart = false;
    let peek = null;
    const exOpenPref = {};
    const shopGroupOpenPref = {};

    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const food = (id) => NE.getFood(id);
    const engineProfile = () => Object.assign({}, NE.DEFAULT_PROFILE, { auto: true, dietAdhered: true, kcalFloor: KCAL_MIN, actualAvgIntakeKcal: DEFAULT_KCAL });

    function cycleIdx() {
      if (!st.cycleStart || !CYCLE.length) return null;
      return (((dayNo(getToday()) - dayNo(st.cycleStart)) % CYCLE.length) + CYCLE.length) % CYCLE.length;
    }
    function syncDay() {
      const i = cycleIdx();
      if (i === null) return;
      st.day = i % 2 === 0 ? 'on' : 'off';
      st.dayAutoDate = getToday();
    }
    function setTodayAs(i) { st.cycleStart = fromNo(dayNo(getToday()) - i); syncDay(); }
    function shiftCycle() { if (!st.cycleStart) return; st.cycleStart = fromNo(dayNo(st.cycleStart) + 1); syncDay(); st.viewIdx = cycleIdx(); }

    function syncDayRollover() {
      const curDay = getToday();
      let changed = false;
      if (st.eatenDate !== curDay) { st.eaten = {}; st.eatenDate = curDay; changed = true; }
      if (!st.log || st.log.date !== curDay) { st.log = { date: curDay, done: {}, reps: {} }; changed = true; }
      st.log.reps = st.log.reps || {};
      if (st.deloadUntil && dayNo(curDay) >= dayNo(st.deloadUntil)) { st.deloadUntil = null; changed = true; }
      if (st.cardioLog && typeof st.cardioLog === 'object') {
        const curNo = dayNo(curDay);
        Object.keys(st.cardioLog).forEach((dk) => {
          const dn = dayNo(dk);
          if (!isFinite(dn) || curNo - dn > 45) { delete st.cardioLog[dk]; changed = true; }
        });
      }
      const ti = cycleIdx();
      if (ti !== null && st.dayAutoDate !== curDay) { st.viewIdx = ti; syncDay(); peek = null; changed = true; }
      else if (ti !== null) st.viewIdx = ti;
      return changed;
    }
    syncDayRollover(); save();

    const viewIdx = () => { const ti = cycleIdx(); return peek !== null && ti !== null ? peek : ti; };
    const viewDay = () => { const v = viewIdx(); return v === null ? st.day : (v % 2 === 0 ? 'on' : 'off'); };
    const activeViewIdx = () => { const ti = cycleIdx(); return ti !== null ? viewIdx() : (st.viewIdx || 0); };
    const deloadOn = () => !!st.deloadUntil && dayNo(getToday()) < dayNo(st.deloadUntil);
    const setsFor = (e, dl) => (dl ? Math.min(DELOAD_MAX_SETS, e.sets) : e.sets);

    function recordLoadHistory(name, kg) {
      if (!name || !isFinite(Number(kg))) return;
      const d = getToday();
      const v = Math.round(Number(kg) * 100) / 100;
      const list = Array.isArray(st.hist[name]) ? st.hist[name] : (st.hist[name] = []);
      const last = list[list.length - 1];
      if (last && last.d === d) last.kg = v;
      else { list.push({ d, kg: v }); if (list.length > 24) list.splice(0, list.length - 24); }
    }
    const lastTime = (n) => { const h = st.hist[n] || []; return h.length ? h[h.length - 1] : null; };
    const loadDelta = (n) => {
      const h = st.hist[n] || [];
      if (h.length < 2) return null;
      const d = Math.round((Number(h[h.length - 1].kg) - Number(h[h.length - 2].kg)) * 100) / 100;
      return isFinite(d) && d !== 0 ? d : null;
    };

    // ---------- Food / Shopping ----------

    function complementIdSet() {
      const set = new Set(['whey', 'creatine']);
      ((SHOP_RULES && SHOP_RULES.complements) || []).forEach((c) => { if (c && c.id) set.add(c.id); });
      return set;
    }

    function defaultDailyFoodMap() {
      const compIds = complementIdSet();
      const reserve = Math.max(0, Number(NE.RULE_CONFIG && NE.RULE_CONFIG.sauceReserveKcal) || 0);
      const minK = Number(NE.RULE_CONFIG && NE.RULE_CONFIG.kcalMin) || 0;
      const plan = NE.buildMealPlan(engineProfile(), 'on', { overrideKcal: Math.max(minK, DEFAULT_KCAL - reserve) });
      const map = {};
      (plan.meals || []).forEach((m) => (m.items || []).forEach((i) => {
        if (!i || !i.f || compIds.has(i.f)) return;
        map[i.f] = (map[i.f] || 0) + (Number(i.g) || 0);
      }));
      Object.keys(map).forEach((k) => { map[k] = Math.round(map[k]); });
      return map;
    }

    function dailyFoodGrams(id, defs) {
      if (complementIdSet().has(id)) return 0;
      const c = st.dailyFood && st.dailyFood[id];
      if (c != null && isFinite(Number(c)) && Number(c) >= 0) return Math.round(Number(c));
      return Math.round((defs || defaultDailyFoodMap())[id] || 0);
    }

    function hasCustomDailyFood(defs) {
      const d = defs || defaultDailyFoodMap();
      const compIds = complementIdSet();
      return Object.keys(st.dailyFood || {}).some((id) => !compIds.has(id) && isFinite(Number(st.dailyFood[id])) && Math.round(Number(st.dailyFood[id])) !== Math.round(d[id] || 0));
    }

    function dailyFoodSections() {
      const rules = SHOP_RULES || {};
      const compIds = complementIdSet();
      const fresh = [];
      (rules.meats || []).forEach((x) => { if (x && x.id && !compIds.has(x.id)) fresh.push({ id: x.id, label: x.label, rule: x, kind: 'meat' }); });
      fresh.push({ id: 'eggs', label: (food('eggs') && food('eggs').n) || 'Œufs entiers', rule: { id: 'eggs', eggWeightG: Number(rules.eggWeightG), eggBoxSize: Number(rules.eggBoxSize) }, kind: 'eggs' });
      (rules.fresh || []).forEach((x) => { if (x && x.id && !x.fixed && !compIds.has(x.id)) fresh.push({ id: x.id, label: x.label, rule: x, kind: 'fresh' }); });
      const epicerie = [];
      (rules.epicerie || []).forEach((x) => { if (x && x.id && !x.fixed && !compIds.has(x.id)) epicerie.push({ id: x.id, label: x.label, rule: x, kind: x.type === 'oil' ? 'oil' : 'epicerie' }); });
      return [{ title: 'Frais', items: fresh }, { title: 'Épicerie', items: epicerie }];
    }

    function dailyUnitHint(id, g, rule) {
      if (g <= 0) return '';
      const rules = SHOP_RULES || {};
      if (id === 'eggs') {
        const w = Number((rule && rule.eggWeightG) || rules.eggWeightG) || 56.7;
        const n = Math.round((g / w) * 2) / 2;
        return `≈ ${String(n).replace('.', ',')} œuf${n > 1 ? 's' : ''}/j`;
      }
      if (id === 'olive_oil') return `≈ ${spoon(g / 5)} c. à café/j`;
      if (rule && rule.unitWeightG) {
        const n = Math.round((g / rule.unitWeightG) * 2) / 2;
        return `≈ ${String(n).replace('.', ',')} ${n > 1 ? (rule.unitMany || rule.unitOne) : rule.unitOne}/j`;
      }
      if (id === 'banana') return g >= 200 ? '≈ 2 bananes/j' : g >= 150 ? '≈ 1,5 banane/j' : g >= 100 ? '≈ 1 banane/j' : '≈ ½ banane/j';
      return '';
    }

    const packs = (t, s, one, many) => { const n = Math.max(1, Math.ceil(t / s - 0.001)); return `${n} ${n > 1 ? many : one}`; };
    const kgUp = (g) => String(Math.max(0.5, Math.ceil(g / 500) * 0.5)).replace('.', ',') + ' kg';

    function estimateFoodBuy(entry, totalG) {
      const rules = SHOP_RULES || {};
      const x = entry.rule || {};
      if (totalG <= 0) return { need: '0 g', buy: '' };
      if (entry.id === 'eggs') {
        const w = Number(x.eggWeightG || rules.eggWeightG) || 56.7;
        const bs = Number(x.eggBoxSize || rules.eggBoxSize) || 12;
        const nE = Math.ceil(totalG / w - 0.001);
        const nB = Math.max(1, Math.ceil(nE / bs));
        return { need: `${nE} œufs`, buy: `${nB} ${nB > 1 ? `boîtes de ${bs}` : `boîte de ${bs}`}` };
      }
      if (entry.kind === 'oil' || x.type === 'oil') {
        const ml = Math.round(totalG / (Number(rules.oilDensity) || 0.916) / 5) * 5;
        return { need: `~${ml} ml`, buy: ml <= 500 ? '1 bouteille 50 cl' : '1 bouteille 1 L' };
      }
      if (x.unitWeightG) {
        const cnt = Math.max(1, Math.ceil(totalG / x.unitWeightG - 0.001));
        return { need: `${fmt(totalG)} g`, buy: `${cnt} ${cnt > 1 ? (x.unitMany || x.unitOne) : x.unitOne}` };
      }
      return { need: `${fmt(totalG)} g`, buy: x.packSize ? packs(totalG, x.packSize, x.one, x.many) : '≈ ' + kgUp(totalG * (x.mult || 1)) };
    }

    function dailyStepGrams(id, curG, dir) {
      const rules = SHOP_RULES || {};
      if (id === 'eggs') {
        const w = Number(rules.eggWeightG) || 56.7;
        return Math.round(Math.max(0, Math.min(20, Math.round(curG / w) + (dir > 0 ? 1 : -1))) * w);
      }
      const F = food(id);
      return Math.max(0, Math.min(2000, curG + (dir > 0 ? ((F && F.step) || 10) : -((F && F.step) || 10))));
    }

    function shopping() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const rules = SHOP_RULES || {};
      const T = {};
      dailyFoodSections().forEach((sec) => sec.items.forEach((it) => { T[it.id] = dailyFoodGrams(it.id, defs) * N; }));
      const g = (id) => Math.round(T[id] || 0);
      const r = (id, n, need, buy, extra) => Object.assign({ id, n, need, buy }, extra || {});

      const grocery = [];
      (rules.epicerie || []).forEach((it) => {
        if (it.fixed) { grocery.push(r(it.id, it.label, it.need || '', it.buy || 'Vérifier stock')); return; }
        const amt = g(it.id);
        if (amt > 0) { const e = estimateFoodBuy({ id: it.id, rule: it, kind: it.type === 'oil' ? 'oil' : 'epicerie' }, amt); grocery.push(r(it.id, it.label, e.need, e.buy)); }
      });
      const freshItems = [];
      (rules.meats || []).forEach((x) => { const amt = g(x.id); if (amt > 0) { const e = estimateFoodBuy({ id: x.id, rule: x, kind: 'meat' }, amt); freshItems.push(r(x.id, x.label, e.need, e.buy)); } });
      if (g('eggs') > 0) { const e = estimateFoodBuy({ id: 'eggs', rule: rules, kind: 'eggs' }, g('eggs')); freshItems.push(r('oeufs', 'Œufs (calibre L)', e.need, e.buy)); }
      (rules.fresh || []).forEach((x) => {
        if (x.fixed) { freshItems.push(r(x.id, x.label, x.need || '', x.buy || 'Vérifier stock')); return; }
        const amt = g(x.id);
        if (amt > 0) { const e = estimateFoodBuy({ id: x.id, rule: x, kind: 'fresh' }, amt); freshItems.push(r(x.id, x.label, e.need, e.buy)); }
      });
      const spiceItems = (rules.assaisonnements || []).map((s) => r(s.id, s.label, s.need || '', s.buy || 'Vérifier stock'));
      const compItems = (rules.complements || []).map((c) => r(c.id, c.label, [c.when, c.need].filter(Boolean).join(' · '), c.slot || '', { isTiming: true }));

      const groups = [{ title: 'Frais', items: freshItems }, { title: 'Épicerie', items: grocery }];
      if (spiceItems.length) groups.push({ title: 'Épices & Assaisonnements', items: spiceItems, isStock: true });
      if (compItems.length) groups.push({ title: 'Compléments', items: compItems, isComplements: true });
      return groups;
    }

    // ---------- Clipboard ----------

    async function copyToClipboard(text) {
      try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) {}
      const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove(); return ok;
    }

    function activeCardioTierIdx() {
      const tiers = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol && NE.RULE_CONFIG.cardioProtocol.tiers) || [];
      if (!tiers.length) return 0;
      if (st.cardioTier != null && isFinite(Number(st.cardioTier))) {
        const idx = Math.round(Number(st.cardioTier));
        if (idx >= 0 && idx < tiers.length) return idx;
      }
      const d = tiers.findIndex((t) => t.active);
      return d >= 0 ? d : 0;
    }

    function formatShoppingText() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const lines = [`Courses pour ${N} jours (compléments hors calcul)`];
      const daily = [];
      dailyFoodSections().forEach((s) => s.items.forEach((e) => {
        const gD = dailyFoodGrams(e.id, defs);
        if (gD > 0) { const h = dailyUnitHint(e.id, gD, e.rule); daily.push(`- ${e.label} : ${fmt(gD)} g/j${h ? ` (${h})` : ''}`); }
      }));
      if (daily.length) lines.push('', 'Aliments par jour', ...daily);
      shopping().forEach((g) => {
        if (!g.items.length) return;
        lines.push('', g.title);
        g.items.forEach((i) => { const d = [i.need, i.buy && i.buy !== 'Vérifier stock' ? i.buy : ''].filter(Boolean).join(' · '); lines.push(`- ${i.n}${d ? ` : ${d}` : ''}`); });
      });
      return lines.join('\n');
    }

    function formatFullSplit() {
      const keys = Object.keys(SESSIONS);
      const labels = keys.map((k) => SESSIONS[k].label || SESSIONS[k].short || k);
      const lines = [`Split ${labels.join(' / ')} — ${CYCLE.length} jours (1 ON / 1 OFF)`];
      const seenAlt = new Set(); const altGroups = [];
      keys.forEach((sk) => {
        const S = SESSIONS[sk];
        lines.push('', `${cleanTitle(S.title)}${S.day ? ` (${S.day})` : ''}`);
        if (S.sub) lines.push(S.sub);
        let idx = 1;
        (S.ex || []).forEach((raw) => {
          if (raw.isAlt) {
            const vars = raw.variants || [];
            if (vars.length && vars.every((v) => v.opt)) { if (!seenAlt.has(raw.altKey)) { seenAlt.add(raw.altKey); altGroups.push(raw); } return; }
            if (vars.length) { const e0 = vars[0]; lines.push(`${idx}. ${vars.map((v) => v.n).join(' ⇄ ')} — ${e0.sets} × ${e0.reps} · ${e0.rir} · ${e0.restTxt || fmtRest(e0.rest)}`); idx++; }
            return;
          }
          const tech = techOf(raw, false); const tS = techSteps(tech);
          const sTxt = tech ? `${raw.sets - tS} × ${raw.reps} + ${tech.n}` : `${raw.sets} × ${raw.reps}`;
          const kg = st.loads[raw.n] != null ? st.loads[raw.n] : defKg(raw);
          lines.push(`${raw.block || idx}. ${raw.n}${raw.m ? ` (${raw.m})` : ''} — ${sTxt} · ${raw.rir}${raw.tempo ? ` · Tempo ${raw.tempo}` : ''} · ${raw.restTxt || fmtRest(raw.rest)}${kg != null ? ` · ${fmtKg(kg)} kg` : ''}`);
          idx++;
        });
      });
      if (altGroups.length) {
        lines.push('', 'Fin de séance (alternance 1 séance sur 2)');
        altGroups.forEach((g) => g.variants.forEach((e) => { const kg = st.loads[e.n] != null ? st.loads[e.n] : defKg(e); lines.push(`- ${e.n} — ${e.sets} × ${e.reps} · ${e.rir} · ${e.restTxt || fmtRest(e.rest)}${kg != null ? ` · ${fmtKg(kg)} kg` : ''}`); }));
      }
      if (RECOVERY.length) {
        lines.push('', `Jours OFF (Routine Posture · ${RECOVERY_DURATION})`);
        RECOVERY.forEach((r, k) => lines.push(`- ${RECOVERY.length > 1 ? `Routine ${k + 1} : ` : ''}${r.map((i) => `${i.n} (${i.d})`).join(', ')}`));
      }
      const cCfg = NE.RULE_CONFIG && NE.RULE_CONFIG.cardioTargets;
      const cActs = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioActivities) || [];
      const cTiers = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol && NE.RULE_CONFIG.cardioProtocol.tiers) || [];
      const aT = cTiers[activeCardioTierIdx()];
      if (cCfg || cActs.length || aT) {
        const p = [];
        if (cCfg) p.push(`ON ${Number(cCfg.on) || 0} min · OFF ${Number(cCfg.off) || 0} min`);
        if (aT && aT.level) p.push(`${aT.level}${aT.shortTag ? ` (${aT.shortTag})` : ''}`);
        if (cActs.length) p.push(`Options : ${cActs.map((a) => a.title).join(' / ')}`);
        lines.push('', `Cardio : ${p.join(' · ')}`);
      }
      return lines.join('\n');
    }

    // ---------- Workout Rendering ----------

    function altVariantIdx(altKey, vi, len) {
      if (!len) return 0;
      const mDays = CYCLE.map((sk, k) => (sk && SESSIONS[sk] && (SESSIONS[sk].ex || []).some((it) => it && it.altKey === altKey)) ? k : -1).filter((k) => k >= 0);
      const days = mDays.length ? mDays : onDaysList();
      const pos = days.indexOf(vi);
      if (pos < 0) return 0;
      const ti = cycleIdx();
      let cNum = 0;
      if (ti !== null && st.cycleStart && CYCLE.length) { cNum = Math.floor((dayNo(getToday()) - dayNo(st.cycleStart)) / CYCLE.length); if (vi < ti) cNum += 1; }
      return (((cNum * days.length + pos + ((st.altParity && Number(st.altParity[altKey])) || 0)) % len) + len) % len;
    }

    function recoveryIdxFor(vi) {
      if (!RECOVERY.length) return 0;
      const pos = OFF_DAYS.indexOf(vi);
      if (pos < 0) return 0;
      const ti = cycleIdx();
      let cNum = 0;
      if (ti !== null && st.cycleStart && CYCLE.length) { cNum = Math.floor((dayNo(getToday()) - dayNo(st.cycleStart)) / CYCLE.length); if (vi < ti) cNum += 1; }
      return (((cNum * OFF_DAYS.length + pos + ((st.altParity && Number(st.altParity.recovery)) || 0)) % RECOVERY.length) + RECOVERY.length) % RECOVERY.length;
    }

    const resolveEx = (s, slot, vi) => {
      const it = SESSIONS[s] && SESSIONS[s].ex[Number(slot)];
      if (!it) return null;
      if (it.isAlt) {
        const vIdx = altVariantIdx(it.altKey, vi != null ? vi : activeViewIdx(), it.variants.length);
        return Object.assign({ altKey: it.altKey, variantIdx: vIdx, variants: it.variants }, it.variants[vIdx]);
      }
      return it;
    };

    function isExDone(prefix, e, dl) {
      const nNorm = setsFor(e, dl) - techSteps(techOf(e, dl));
      for (let k = 0; k < nNorm; k++) if (!st.log.done[`${prefix}|${k}`]) return false;
      return true;
    }

    function isExFullyDone(prefix, e, dl) {
      if (!isExDone(prefix, e, dl)) return false;
      const t = techOf(e, dl); const ts = techSteps(t);
      if (t && ts > 0 && !st.log.done[`${prefix}|${setsFor(e, dl) - ts}`]) return false;
      return true;
    }

    function buildCycleTilesHtml(ti, vi) {
      return CYCLE.map((s, k) => `<button type="button" class="cyc-tile${s ? ' is-train' : ''}${k === ti ? ' is-now' : ''}${k === vi && vi !== ti ? ' is-peek' : ''}" data-cyc="${k}">
        <small>J${k + 1}</small><strong>${s ? escHtml(SESSIONS[s].short) : 'OFF'}</strong>
      </button>`).join('');
    }

    function renderCycle() {
      const ti = cycleIdx();
      const vi = viewIdx();
      const ask = ti === null;
      const N = CYCLE.length;
      const S = !ask && CYCLE[vi] ? SESSIONS[CYCLE[vi]] : null;

      $('cyclePillText').textContent = ask ? 'Choisir jour' : `J${vi + 1} · ${S ? S.short : 'OFF'}`;
      $('cycleSheetSub').textContent = ask ? 'Choisis le jour correspondant à aujourd’hui' : (vi !== ti ? `Aperçu J${vi + 1}/${N} (aujourd’hui J${ti + 1})` : `Aujourd’hui · Jour ${ti + 1} sur ${N}`);
      $('strip').innerHTML = buildCycleTilesHtml(ti, vi);
      $('onboardingStrip').innerHTML = buildCycleTilesHtml(null, -1);
      $('todayActs').hidden = ask || vi !== ti;
      $('peekBanner').hidden = ask || vi === ti || (st.tab !== 'seance' && st.tab !== 'cardio');
      if (!ask) {
        $('peekText').textContent = `Aperçu J${vi + 1} (${S ? S.short : 'OFF'})`;
        $('backBtn').textContent = `Revenir à J${ti + 1}`;
      }
      const dl = deloadOn();
      $('cycleDeloadBtn').setAttribute('aria-checked', String(dl));
      $('cycleDeloadTitle').textContent = N ? `Mode deload (${N} jours)` : 'Mode deload';
      $('cycleDeloadText').textContent = dl ? `Actif jusqu’au ${longDate(fromNo(dayNo(st.deloadUntil) - 1))}` : `${DELOAD_MAX_SETS} séries / exo · RIR allégé`;
    }

    function exHTML(s, e, i, dl, slot, isNext) {
      const nSets = setsFor(e, dl);
      const tech = techOf(e, dl);
      const tSteps = techSteps(tech);
      const nNorm = tech ? nSets - tSteps : nSets;
      const prefix = e.altKey ? `${s}|${slot}|v${e.variantIdx}` : `${s}|${slot}`;
      const all = isExDone(prefix, e, dl);
      const fully = isExFullyDone(prefix, e, dl);
      let doneNorm = 0; for (let k = 0; k < nNorm; k++) if (st.log.done[`${prefix}|${k}`]) doneNorm++;

      const divider = e.altKey && e.opt ? `<p class="sec-div">Fin de séance · Alternance</p>` : '';
      const isOpen = exOpenPref[prefix] != null ? exOpenPref[prefix] : (isNext && !fully);
      const kgVal = st.loads[e.n] != null ? st.loads[e.n] : defKg(e);
      const kgStr = kgVal != null ? `${fmtKg(kgVal)} kg` : '';
      const numLbl = e.block || (e.opt ? '+' : String(i + 1));

      if (!isOpen) {
        const meta = all ? [e.m, 'Terminé', kgStr].filter(Boolean) : [e.m, doneNorm > 0 ? `${doneNorm}/${nNorm}` : '', `${nNorm} × ${e.reps}`, kgStr].filter(Boolean);
        return divider + `<article class="ex is-folded${all ? ' is-done' : ''}">
          <button type="button" class="ex-fold" data-unfold="${prefix}" data-open="0" aria-expanded="false">
            <span class="ex-num">${all ? CHECK_SM : escHtml(numLbl)}</span>
            <span class="ex-fold-txt"><span class="ex-fold-name">${escHtml(e.n)}</span><small class="ex-fold-meta">${escHtml(meta.join(' · '))}</small></span>
            ${CHEVRON}
          </button>
        </article>`;
      }

      const otherAlt = e.altKey && e.variants && e.variants.length > 1 ? e.variants[(e.variantIdx + 1) % e.variants.length] : null;
      const lt = lastTime(e.n);
      const restStr = e.restTxt || fmtRest(e.rest);
      const typeTag = e.altKey ? '<span class="ex-type is-alt">Alternance</span>' : e.superset ? '<span class="ex-type is-ss">Superset</span>' : e.poly ? '<span class="ex-type is-poly">Poly</span>' : '<span class="ex-type">Iso</span>';
      const rirClean = dl ? (e.poly ? 'Deload · RIR 4' : 'Deload · RIR 3') : String(e.rir || '').replace(/\s*\+\s*(Dropset|Rest-pause)/i, '');

      const setPills = [];
      for (let k = 0; k < nNorm; k++) {
        const d = !!st.log.done[`${prefix}|${k}`];
        setPills.push(`<button type="button" class="set-pill" data-set="${prefix}|${k}" data-rest-sec="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}" aria-pressed="${d}">${d ? CHECK : `S${k + 1}`}</button>`);
      }
      if (tech && tSteps > 0) {
        const dd = !!st.log.done[`${prefix}|${nNorm}`];
        setPills.push(`<button type="button" class="set-pill is-tech" data-set="${prefix}|${nNorm}" data-rest-sec="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}" aria-pressed="${dd}">${dd ? CHECK : escHtml(tech.k || 'Drop')}</button>`);
      }

      return divider + `<article class="ex${all ? ' is-done' : ''}${isNext && !all ? ' is-next' : ''}">
        <div class="ex-head">
          <span class="ex-num">${all ? CHECK_SM : escHtml(numLbl)}</span>
          <div class="ex-title">
            <div class="ex-eyebrow">${e.m ? `<span>${escHtml(e.m)}</span>` : ''}${typeTag}</div>
            <h3>${escHtml(e.n)}</h3>
          </div>
          <button type="button" class="ex-chev-btn" data-unfold="${prefix}" data-open="1" aria-label="Replier">${CHEVRON}</button>
        </div>
        <div class="ex-chips">
          <span class="ex-chip is-vol">${nNorm} × ${escHtml(e.reps)}</span>
          ${rirClean ? `<span class="ex-chip">${escHtml(rirClean)}</span>` : ''}
          ${e.tempo ? `<span class="ex-chip">Tempo ${escHtml(e.tempo)}</span>` : ''}
          <button type="button" class="rest-pill" data-rest-start="${e.rest}" data-rest-label="${escHtml(e.short || e.n)}">${CLOCK}${escHtml(restStr)}</button>
          ${tech ? `<span class="ex-chip is-tech">${escHtml(tSteps > 1 ? `${tech.N} ×${tSteps}` : tech.N)}</span>` : ''}
        </div>
        ${e.note && !(e.superset && /^Superset\b/i.test(e.note)) ? `<p class="ex-note">${escHtml(e.note)}</p>` : ''}
        <div class="set-pills" role="group" aria-label="Séries">${setPills.join('')}</div>
        <div class="ex-row">
          <div class="load-row">
            <button type="button" class="plus-btn" data-minus="${s}|${slot}">−${fmtKg(stepFor(e))}</button>
            <span class="load-wrap"><input id="load-${s}-${slot}" type="text" inputmode="decimal" autocomplete="off" placeholder="${defKg(e) != null ? fmtKg(defKg(e)) : '0'}" data-load="${escHtml(e.n)}" value="${st.loads[e.n] != null ? fmtKg(st.loads[e.n]) : ''}" aria-label="Charge en kg"><i>kg</i></span>
            <button type="button" class="plus-btn" data-plus="${s}|${slot}">+${fmtKg(stepFor(e))}</button>
          </div>
          <button type="button" class="done-btn" data-setall="${prefix}" aria-pressed="${all}">${CHECK}<span>${all ? 'Validé' : 'Valider'}</span></button>
        </div>
        ${tech && tech.tip ? `<p class="ex-tech-tip">${escHtml(tech.tip)}</p>` : ''}
        ${lt || otherAlt ? `<div class="ex-foot"><span class="ex-last">${lt ? `Dernière : ${fmtKg(lt.kg)} kg · ${escHtml(shortDate(lt.d))}` : ''}</span>${otherAlt ? `<button type="button" class="link-btn" data-alt="${e.altKey}">⇄ ${escHtml(otherAlt.short || otherAlt.n)}</button>` : ''}</div>` : ''}
      </article>`;
    }

    function renderSeance() {
      const ti = cycleIdx();
      const vi = activeViewIdx();
      const dl = deloadOn();
      const s = CYCLE[vi];
      $('cycleOnboarding').hidden = ti !== null;
      $('sessionBox').hidden = !s;
      $('recoveryBox').hidden = !!s;

      if (s) {
        const S = SESSIONS[s];
        let total = 0, done = 0, hasFin = false, finSets = 0;
        const mVol = [], mMap = {}, ssGroups = {}, ssOrder = [];

        S.ex.forEach((_, i) => {
          const e = resolveEx(s, i, vi);
          if (!e || (dl && e.skipDeload)) return;
          if (e.opt) { if (!dl) { hasFin = true; finSets += setsFor(e, dl); } return; }
          const tech = techOf(e, dl); const tS = techSteps(tech);
          const n = setsFor(e, dl) - tS;
          const prefix = e.altKey ? `${s}|${i}|v${e.variantIdx}` : `${s}|${i}`;
          if (e.superset) {
            if (!ssGroups[e.superset]) {
              ssGroups[e.superset] = []; ssOrder.push(e.superset);
              if (!mMap[e.superset]) { mMap[e.superset] = { m: e.superset, sets: 0, techSteps: 0, techK: '' }; mVol.push(mMap[e.superset]); }
            }
            ssGroups[e.superset].push({ n, prefix }); return;
          }
          for (let k = 0; k < n; k++) { total++; if (st.log.done[`${prefix}|${k}`]) done++; }
          if (e.m) {
            if (!mMap[e.m]) { mMap[e.m] = { m: e.m, sets: 0, techSteps: 0, techK: '' }; mVol.push(mMap[e.m]); }
            mMap[e.m].sets += n;
            if (tS > 0) { mMap[e.m].techSteps += tS; mMap[e.m].techK = tech.k || 'D'; }
          }
        });

        ssOrder.forEach((ssName) => {
          const g = ssGroups[ssName];
          const tours = g.reduce((mx, x) => Math.max(mx, x.n), 0);
          total += tours;
          for (let k = 0; k < tours; k++) if (g.every((x) => k >= x.n || !!st.log.done[`${x.prefix}|${k}`])) done++;
          if (mMap[ssName]) mMap[ssName].sets += tours;
        });

        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        $('deloadTag').hidden = !dl;
        $('sessDayBadge').textContent = `Jour ON · J${vi + 1}`;
        $('sessTitle').textContent = cleanTitle(S.title);
        $('setCount').textContent = `${done} / ${total} séries`;
        $('sessSub').textContent = dl ? 'Deload · RIR 4 poly · RIR 3 iso' : (SPLIT_RULES.restShort || SPLIT_RULES.rest || '');
        $('sessRing').style.strokeDashoffset = (SESS_RING_CIRC * (1 - pct / 100)).toFixed(2);
        $('sessRing').classList.toggle('is-empty', pct <= 0);
        $('sessPct').textContent = `${pct}%`;
        $('sessPills').innerHTML = mVol.map((mv) => `<span class="sess-pill">${escHtml(mv.m)} <b>${mv.sets}${mv.techSteps ? `+${mv.techSteps}${escHtml(mv.techK)}` : ''}</b></span>`).join('') +
          (hasFin ? `<span class="sess-pill is-alt">+ Avant-bras <b>${finSets}</b></span>` : '');

        const blocks = [];
        let foundNext = false, nextSS = null, curSS = null, curCards = [], curHead = '', curRest = 60, curRestTxt = '';
        const flush = () => {
          if (!curSS || !curCards.length) return;
          blocks.push(`<section class="superset-group"><div class="superset-bar"><span class="superset-title">${escHtml(curHead)}</span><button type="button" class="rest-pill" data-rest-start="${curRest}" data-rest-label="Superset ${escHtml(curSS)}">${CLOCK}${escHtml(curRestTxt)}</button></div>${curCards.join('')}</section>`);
          curSS = null; curCards = [];
        };

        S.ex.forEach((_, i) => {
          const e = resolveEx(s, i, vi);
          if (!e || (dl && (e.opt || e.skipDeload))) return;
          const prefix = e.altKey ? `${s}|${i}|v${e.variantIdx}` : `${s}|${i}`;
          const exDone = isExFullyDone(prefix, e, dl);
          let isNext = false;
          if (!exDone && !foundNext) { isNext = true; foundNext = true; if (e.superset) nextSS = e.superset; }
          else if (!exDone && nextSS && e.superset === nextSS) isNext = true;
          const html = exHTML(s, e, i, dl, String(i), isNext);
          if (e.superset) {
            if (curSS && curSS !== e.superset) flush();
            if (!curSS) { curSS = e.superset; curHead = e.supersetHead || `Superset ${e.superset}`; curRest = e.rest || 60; curRestTxt = e.restTxt || fmtRest(curRest); }
            curCards.push(html);
          } else { flush(); blocks.push(html); }
        });
        flush();

        $('exList').innerHTML = (total > 0 && done >= total ? `<div class="sess-complete-banner">Séance terminée ✓ · ${done} / ${total} séries</div>` : '') + blocks.join('');
        renderSeanceCardio();
      } else {
        const rIdx = recoveryIdxFor(vi);
        const recs = RECOVERY[rIdx] || [];
        let recDone = 0;
        $('recList').innerHTML = recs.map((r, i) => {
          const d = !!(st.log.done[`R|${rIdx}|${i}`] || st.log.done['R|' + i]);
          if (d) recDone++;
          return `<button type="button" class="check-row" data-rec="${rIdx}|${i}" aria-pressed="${d}">
            <span class="check-circle">${CHECK_SM}</span>
            <span class="row-main"><span class="row-name-line"><span class="row-name">${escHtml(r.n)}</span>${r.tag ? `<span class="rec-tag${/alternance/i.test(r.tag) ? ' is-alt' : ''}">${escHtml(r.tag)}</span>` : ''}</span><small>${escHtml(r.d)}</small></span>
          </button>`;
        }).join('');
        const sum = (l) => l.filter((x) => x.short || /alternance/i.test(x.tag || '')).map((x) => x.short || x.n).join(' + ');
        $('recSub').textContent = sum(recs) ? `Routine ${rIdx + 1}/${RECOVERY.length} · ${sum(recs)} · ${RECOVERY_DURATION}` : `Posture & gainage · ${RECOVERY_DURATION}`;
        $('recCount').textContent = recs.length && recDone === recs.length ? 'Validé ✓' : `${recDone} / ${recs.length}`;
        $('recBar').style.width = recs.length ? `${(recDone / recs.length) * 100}%` : '0%';
        if (RECOVERY.length > 1) {
          const nxt = (rIdx + 1) % RECOVERY.length;
          $('recFoot').hidden = false;
          $('recFoot').innerHTML = `<span>Alternance 1 OFF sur 2</span><button type="button" class="link-btn" data-recalt="1">⇄ ${escHtml(sum(RECOVERY[nxt] || []) || `Routine ${nxt + 1}`)}</button>`;
        } else $('recFoot').hidden = true;
      }
    }

    function renderCharges() {
      const labels = Object.keys(SESSIONS).map((k) => SESSIONS[k].label || SESSIONS[k].short);
      $('loadsSummaryTitle').textContent = labels.length ? `Mes charges (${labels.join(' · ')})` : 'Mes charges';
      const row = (e) => {
        const cur = st.loads[e.n]; const lt = lastTime(e.n); const delta = loadDelta(e.n);
        return `<div class="loads-row"><span>${escHtml(e.n)}</span><span class="loads-right">
          ${delta != null ? `<span class="load-delta ${delta > 0 ? 'is-up' : 'is-down'}">${delta > 0 ? '+' : ''}${fmtKg(delta)}</span>` : ''}
          ${cur != null ? `<b>${fmtKg(cur)} kg</b>` : (defKg(e) != null ? `<small>${fmtKg(defKg(e))} kg</small>` : '—')}
          ${lt ? `<small>${escHtml(shortDate(lt.d))}</small>` : ''}
        </span></div>`;
      };
      const altCnt = {};
      Object.keys(SESSIONS).forEach((k) => (SESSIONS[k].ex || []).forEach((r) => { if (r.isAlt) altCnt[r.altKey] = (altCnt[r.altKey] || 0) + 1; }));
      const seen = new Set(); const alts = [];
      const html = Object.keys(SESSIONS).map((k) => {
        const S = SESSIONS[k]; const rows = [];
        S.ex.forEach((raw) => {
          if (raw.isAlt) {
            const v = raw.variants || [];
            if ((v.length && v.every((x) => x.opt)) || (altCnt[raw.altKey] || 0) > 1) { if (!seen.has(raw.altKey)) { seen.add(raw.altKey); alts.push(raw); } return; }
            v.forEach((x) => rows.push(row(x))); return;
          }
          rows.push(row(raw));
        });
        return `<p class="sec-label">${escHtml(cleanTitle(S.title))}</p><div class="grouped-card">${rows.join('')}</div>`;
      }).join('');
      const altHtml = alts.map((g) => `<p class="sec-label">Alternance fin de séance</p><div class="grouped-card">${g.variants.map(row).join('')}</div>`).join('');
      $('loadsSummary').innerHTML = html + altHtml;
    }

    // ---------- Courses, Par jour, Recettes ----------

    function renderCourses() {
      const N = st.shopDays || 8;
      const groups = shopping();
      let total = 0, count = 0;
      groups.forEach((g) => g.items.forEach((r) => { total++; if (st.cart[r.id]) count++; }));

      document.querySelectorAll('[data-shop]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shop) === N)));
      $('cartBasis').textContent = `Pour ${N} jours · basé sur « Par jour »`;
      $('cartCount').textContent = `${count} / ${total}`;
      $('cartBar').style.width = total ? `${(count / total) * 100}%` : '0%';
      $('resetCart').hidden = count === 0;
      $('toggleHideCartBtn').setAttribute('aria-pressed', String(hideCheckedCart));
      $('toggleHideCartBtn').textContent = hideCheckedCart ? 'Tout afficher' : 'Masquer cochés';

      $('groups').innerHTML = groups.map((g) => {
        const vis = hideCheckedCart ? g.items.filter((r) => !st.cart[r.id]) : g.items;
        if (!vis.length) return '';
        const gDone = g.items.filter((r) => !!st.cart[r.id]).length;
        const isOpen = shopGroupOpenPref[g.title] != null ? shopGroupOpenPref[g.title] : !g.isStock;
        const badge = g.isComplements ? `Hors calcul · ${g.items.length}` : g.isStock ? `Stock · ${g.items.length}` : `${gDone} / ${g.items.length}`;
        return `<details class="group-fold" data-shop-group="${escHtml(g.title)}"${isOpen ? ' open' : ''}>
          <summary><h2>${escHtml(g.title)}</h2><span class="group-badge">${escHtml(badge)}</span>${CHEVRON}</summary>
          <div class="grouped-card">${vis.map((r) => {
            const d = !!st.cart[r.id];
            const buy = r.buy && r.buy !== 'Vérifier stock' ? r.buy : '';
            return `<button type="button" class="check-row" data-cart="${escHtml(r.id)}" aria-pressed="${d}">
              <span class="check-circle">${CHECK_SM}</span>
              <span class="row-main"><span class="row-name">${escHtml(r.n)}</span><small>${escHtml(r.need)}</small></span>
              ${buy ? `<span class="row-buy${r.isTiming ? ' is-timing' : ''}">${escHtml(buy)}</span>` : ''}
            </button>`;
          }).join('')}</div>
        </details>`;
      }).join('') || `<section class="card panel"><p class="section-sub" style="text-align:center">Tout est dans le panier ✓</p></section>`;
    }

    function dailySubText(entry, gDay, days) {
      if (gDay <= 0) return '0 g/j · exclu de la liste';
      const hint = dailyUnitHint(entry.id, gDay, entry.rule);
      const est = estimateFoodBuy(entry, gDay * days);
      const proj = `× ${days} j → ${est.need}${est.buy ? ` (${est.buy})` : ''}`;
      return hint ? `${hint} · ${proj}` : proj;
    }

    function renderComplementsTiming() {
      const rules = SHOP_RULES || {};
      const comps = Array.isArray(rules.complements) ? rules.complements : [];
      if (!comps.length) { $('complementsTimingBox').innerHTML = ''; return; }
      const order = [], map = {};
      comps.forEach((c) => { const k = c.slot || 'Quotidien'; if (!map[k]) { map[k] = []; order.push(k); } map[k].push(c); });
      $('complementsTimingBox').innerHTML = `<p class="sec-label">Compléments · Hors calcul</p>
        <section class="card panel">
          <ol class="timeline">${order.map((slot) => `<li class="tl-item">
            <div class="tl-dot-col"><span class="tl-dot"></span><span class="tl-line"></span></div>
            <div class="tl-content">
              <div class="tl-head"><span class="tl-slot">${escHtml(slot)}</span><span class="rec-tag">${map[slot].length} prise${map[slot].length > 1 ? 's' : ''}</span></div>
              ${map[slot].map((c) => `<div class="tl-entry"><strong>${escHtml(c.label)}</strong> · ${escHtml([c.when, c.need].filter(Boolean).join(' · '))}</div>`).join('')}
            </div>
          </li>`).join('')}</ol>
          ${rules.complementsHydration ? `<div class="water-box"><strong>Hydratation</strong>${escHtml(rules.complementsHydration)}</div>` : ''}
        </section>`;
    }

    function renderQuotidien() {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      document.querySelectorAll('[data-shop]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.shop) === N)));
      $('dailyBasisSub').textContent = `Estime tes courses (${N} j) · Compléments hors calcul`;
      $('resetDailyBtn').hidden = !hasCustomDailyFood(defs);

      $('dailyFoodsList').innerHTML = dailyFoodSections().map((sec) => `<p class="sec-label">${escHtml(sec.title)}</p>
        <div class="grouped-card">${sec.items.map((e) => {
          const gD = dailyFoodGrams(e.id, defs);
          const custom = gD !== Math.round(defs[e.id] || 0);
          return `<div class="daily-row${gD <= 0 ? ' is-zero' : ''}" data-daily-row="${escHtml(e.id)}">
            <div class="daily-main"><span class="daily-name">${escHtml(e.label)}</span><small class="daily-sub" data-daily-sub="${escHtml(e.id)}">${escHtml(dailySubText(e, gD, N))}</small></div>
            <span class="stepper">
              <button type="button" class="step-btn" data-dstep="${escHtml(e.id)}|-1"${gD <= 0 ? ' disabled' : ''}>−</button>
              <span class="qty-wrap"><input type="text" inputmode="numeric" autocomplete="off" class="${custom ? 'is-custom' : ''}" data-daily="${escHtml(e.id)}" value="${gD}" aria-label="${escHtml(e.label)} en grammes"><i>g</i></span>
              <button type="button" class="step-btn" data-dstep="${escHtml(e.id)}|1">+</button>
            </span>
          </div>`;
        }).join('')}</div>`).join('');

      renderComplementsTiming();
    }

    function syncDailyFoodDom(id, syncVal) {
      const N = st.shopDays || 8;
      const defs = defaultDailyFoodMap();
      const gD = dailyFoodGrams(id, defs);
      let entry = null;
      dailyFoodSections().forEach((s) => s.items.forEach((it) => { if (it.id === id) entry = it; }));
      const inp = document.querySelector(`[data-daily="${id}"]`);
      if (inp) {
        if (syncVal) inp.value = String(gD);
        inp.classList.toggle('is-custom', gD !== Math.round(defs[id] || 0));
        const m = inp.closest('.stepper') && inp.closest('.stepper').querySelector('[data-dstep*="|-1"]');
        if (m) m.disabled = gD <= 0;
      }
      const r = document.querySelector(`[data-daily-row="${id}"]`);
      if (r) r.classList.toggle('is-zero', gD <= 0);
      const sub = document.querySelector(`[data-daily-sub="${id}"]`);
      if (sub && entry) sub.textContent = dailySubText(entry, gD, N);
      $('resetDailyBtn').hidden = !hasCustomDailyFood(defs);
    }

    function renderRecipes() {
      const R = RECIPES;
      if (!R || !Array.isArray(R.items) || !R.items.length) { $('recipesList').innerHTML = ''; return; }
      const gear = (R.gear || []).map((g) => `<span class="recipe-pill">${escHtml(g)}</span>`).join('');
      $('recipesList').innerHTML = `<section class="card panel">
        <h2 style="margin:0;font-family:var(--font-display);font-size:18px">${escHtml(R.introTitle || 'Recettes')}</h2>
        <p class="section-sub">${escHtml(R.introSub || '')}</p>
        ${gear ? `<div class="recipe-gear-row">${gear}</div>` : ''}
      </section>
      <p class="sec-label">Mes recettes</p>` +
        R.items.map((rec, idx) => `<button type="button" class="recipe-card-btn" data-open-recipe="${idx}">
          <span class="recipe-num">${escHtml(rec.num || String(idx + 1))}</span>
          <span class="recipe-meta-txt"><strong>${escHtml(rec.title)}</strong><span>${escHtml([rec.time, rec.gear, rec.mode].filter(Boolean).join(' · ') || rec.sub || '')}</span></span>
          ${CHEVRON_R}
        </button>`).join('');
    }

    function openRecipeSheet(idx) {
      const rec = RECIPES && RECIPES.items && RECIPES.items[idx];
      if (!rec) return;
      $('recipeSheetTitle').textContent = rec.title || 'Recette';
      $('recipeSheetSub').textContent = [rec.time, rec.gear, rec.mode].filter(Boolean).join(' · ') || rec.sub || '';
      $('recipeSheetBody').innerHTML = `
        ${(rec.ingredients || []).length ? `<div class="sheet-group"><span class="sec-label">Ingrédients</span><div class="recipe-ings">${rec.ingredients.map((i) => `<span class="recipe-ing">${escHtml(i)}</span>`).join('')}</div></div>` : ''}
        <div class="sheet-group"><span class="sec-label">Préparation</span><ol class="recipe-steps">${(rec.steps || []).map((s, k) => `<li><span class="step-idx">${k + 1}</span><span>${escHtml(s)}</span></li>`).join('')}</ol></div>
        ${rec.tip ? `<div class="recipe-tip"><strong>Astuce</strong>${escHtml(rec.tip)}</div>` : ''}`;
      setSheetOpen('recipeSheet', true);
    }

    // ---------- Cardio ----------

    const customCardio = (d) => { const c = st.cardio && st.cardio[d]; return c != null && isFinite(c) && c >= 0 ? c : null; };
    function cardioTarget(d) {
      const c = customCardio(d); if (c != null) return c;
      const cfg = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioTargets) || {};
      return d === 'on' ? (Number(cfg.on) || 0) : (Number(cfg.off) || 0);
    }
    function cardioHintFor(d, m) {
      const p = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol) || {};
      return m <= 0 ? (p.offHint || '') : (d === 'on' ? (p.onHint || '') : (p.offCustomHint || ''));
    }

    function getCardioWalkCfg() {
      const cfg = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioWalk) || {};
      const cfgOut = Number(cfg.outboundMin);
      const cfgRet = Number(cfg.returnMin);
      const onTarget = cardioTarget('on');
      const useCfg = isFinite(cfgOut) && isFinite(cfgRet) && cfgOut >= 0 && cfgRet >= 0 && (cfgOut + cfgRet === onTarget);
      const outMin = useCfg ? cfgOut : Math.floor(onTarget / 2);
      const retMin = useCfg ? cfgRet : Math.ceil(onTarget / 2);
      return {
        outMin,
        retMin,
        totalMin: outMin + retMin,
        label: cfg.label || 'Trajet salle',
        outLabel: cfg.outboundLabel || 'Aller',
        retLabel: cfg.returnLabel || 'Retour'
      };
    }

    function getCardioActivities() {
      return (NE.RULE_CONFIG && Array.isArray(NE.RULE_CONFIG.cardioActivities)) ? NE.RULE_CONFIG.cardioActivities : [];
    }

    function getTodayCardioEntry(create) {
      const dk = getToday();
      const raw = st.cardioLog && st.cardioLog[dk];
      if (raw && typeof raw === 'object') {
        if (!raw.extra || typeof raw.extra !== 'object' || Array.isArray(raw.extra)) raw.extra = {};
        return raw;
      }
      const fresh = { go: false, back: false, extra: {} };
      if (create) { st.cardioLog[dk] = fresh; }
      return fresh;
    }

    function activityDurationFor(act) {
      const saved = st.cardioDur && st.cardioDur[act.id];
      if (saved != null && isFinite(Number(saved)) && Number(saved) > 0) return Math.round(Number(saved));
      return Number(act.defaultMin) || 30;
    }

    function cardioDayMinutes(entry) {
      if (!entry || typeof entry !== 'object') return 0;
      const walk = getCardioWalkCfg();
      let sum = (entry.go ? walk.outMin : 0) + (entry.back ? walk.retMin : 0);
      const extra = entry.extra && typeof entry.extra === 'object' ? entry.extra : {};
      Object.keys(extra).forEach((k) => { const v = Number(extra[k]); if (isFinite(v) && v > 0) sum += v; });
      return sum;
    }

    function cardioWeekStats() {
      const todayNo = dayNo(getToday());
      let totalMin = 0, extraSessions = 0, daysActive = 0;
      for (let i = 0; i < 7; i++) {
        const entry = st.cardioLog && st.cardioLog[fromNo(todayNo - i)];
        if (!entry || typeof entry !== 'object') continue;
        const mins = cardioDayMinutes(entry);
        if (mins > 0) { totalMin += mins; daysActive++; }
        const extra = entry.extra && typeof entry.extra === 'object' ? entry.extra : {};
        Object.keys(extra).forEach((k) => { if (Number(extra[k]) > 0) extraSessions++; });
      }
      return { totalMin, extraSessions, daysActive };
    }

    function cardioSummaryParts(entry) {
      if (!entry || typeof entry !== 'object') return [];
      const walk = getCardioWalkCfg();
      const parts = [];
      if (entry.go && entry.back) parts.push(`Trajet ${walk.outMin}+${walk.retMin} min`);
      else if (entry.go) parts.push(`${walk.outLabel} ${walk.outMin} min`);
      else if (entry.back) parts.push(`${walk.retLabel} ${walk.retMin} min`);
      const acts = getCardioActivities();
      const extra = entry.extra && typeof entry.extra === 'object' ? entry.extra : {};
      Object.keys(extra).forEach((id) => {
        const mins = Number(extra[id]);
        if (!(isFinite(mins) && mins > 0)) return;
        const act = acts.find((a) => a.id === id);
        parts.push(`${act ? act.title : id} ${mins} min`);
      });
      return parts;
    }

    function syncCardioSettingsInputs() {
      const cOn = cardioTarget('on'), cOff = cardioTarget('off');
      if (document.activeElement !== $('myOnCardio')) $('myOnCardio').value = cOn;
      $('myOnCardio').classList.toggle('is-custom', customCardio('on') !== null);
      if (document.activeElement !== $('myOffCardio')) $('myOffCardio').value = cOff;
      $('myOffCardio').classList.toggle('is-custom', customCardio('off') !== null);
      $('resetCardioBtn').hidden = customCardio('on') === null && customCardio('off') === null;
    }

    function renderSeanceCardio() {
      const box = $('seanceCardioBox');
      if (!box) return;
      const walk = getCardioWalkCfg();
      const acts = getCardioActivities();
      const entry = getTodayCardioEntry(false);
      const doneMin = cardioDayMinutes(entry);
      const parts = cardioSummaryParts(entry);
      const walkAll = !!entry.go && !!entry.back;
      const walkPartial = (!!entry.go || !!entry.back) && !walkAll;
      const walkCls = walkAll ? ' is-done' : (walkPartial ? ' is-partial' : '');
      const walkState = walkAll ? `${walk.totalMin}′ ✓` : walkPartial ? `${entry.go ? walk.outLabel : walk.retLabel}` : `${walk.outMin}+${walk.retMin}′`;

      const actBtns = acts.map((act) => {
        const logged = Number(entry.extra && entry.extra[act.id]) || 0;
        const active = logged > 0;
        const dur = active ? logged : activityDurationFor(act);
        return `<button type="button" class="cardio-qbtn${active ? ' is-done' : ''}" data-cardio-extra="${escHtml(act.id)}" aria-pressed="${active}">
          <strong>${escHtml(act.short || act.title)}</strong>
          <span>${dur}′${active ? ' ✓' : ''}</span>
        </button>`;
      }).join('');

      box.innerHTML = `<section class="card panel seance-cardio-card" aria-label="Cardio du jour">
        <div class="seance-cardio-head">
          <div>
            <h3 class="seance-cardio-title">Cardio du jour · ${doneMin} min</h3>
            <p class="seance-cardio-meta">${escHtml(parts.length ? parts.join(' · ') : `Objectif trajet ${walk.outMin}+${walk.retMin} min`)}</p>
          </div>
          <button type="button" class="link-btn" data-tab="cardio">Détails →</button>
        </div>
        <div class="cardio-quick-grid">
          <button type="button" class="cardio-qbtn${walkCls}" data-cardio-walk="both" aria-pressed="${walkAll}">
            <strong>Trajet</strong>
            <span>${escHtml(walkState)}</span>
          </button>
          ${actBtns}
        </div>
      </section>`;
    }

    function renderCardio() {
      syncCardioSettingsInputs();
      const day = viewDay();
      const targetMin = cardioTarget(day);
      const walk = getCardioWalkCfg();
      const acts = getCardioActivities();
      const entry = getTodayCardioEntry(false);
      const doneMin = cardioDayMinutes(entry);
      const parts = cardioSummaryParts(entry);
      const week = cardioWeekStats();
      const proto = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol) || {};
      const tiers = Array.isArray(proto.tiers) ? proto.tiers : [];
      const tIdx = activeCardioTierIdx();
      const activeTier = tiers[tIdx] || null;
      const sKey = CYCLE[activeViewIdx()];
      const sessLabel = day === 'on' && sKey && SESSIONS[sKey] ? ` · ${SESSIONS[sKey].short}` : '';
      const walkAll = !!entry.go && !!entry.back;
      const pct = targetMin > 0 ? Math.min(100, Math.round((doneMin / targetMin) * 100)) : 0;
      const extraLabel = week.extraSessions > 1 ? 'séances extra' : 'séance extra';
      const walkSectionHtml = walk.totalMin > 0 ? `<div class="cardio-walk-row">
        <button type="button" class="cardio-walk-btn${entry.go ? ' is-done' : ''}" data-cardio-walk="go" aria-pressed="${!!entry.go}">
          <span>${entry.go ? '✓ ' : ''}${escHtml(walk.outLabel)}</span>
          <span class="walk-min">${walk.outMin} min</span>
        </button>
        <button type="button" class="cardio-walk-btn${entry.back ? ' is-done' : ''}" data-cardio-walk="back" aria-pressed="${!!entry.back}">
          <span>${entry.back ? '✓ ' : ''}${escHtml(walk.retLabel)}</span>
          <span class="walk-min">${walk.retMin} min</span>
        </button>
      </div>` : '';

      $('cardioCard').innerHTML = `<section class="hero-card">
        <div class="cardio-top">
          <div>
            <span class="day-badge">Jour ${day === 'on' ? 'ON' : 'OFF'}${escHtml(sessLabel)}</span>
            <div class="cardio-min-big" id="cardioBigVal">${doneMin} min</div>
            <p class="section-sub" id="cardioHint">${escHtml(parts.length ? parts.join(' · ') : cardioHintFor(day, targetMin))}</p>
          </div>
          ${day === 'on' && walk.totalMin > 0
            ? `<button type="button" class="cardio-done-btn${walkAll ? ' is-done' : ''}" data-cardio-walk="both" aria-pressed="${walkAll}">${CHECK_SM}<span>${walkAll ? 'Validé' : `Valider ${walk.totalMin}′`}</span></button>`
            : '<span class="rec-tag">Repos</span>'}
        </div>
        ${targetMin > 0 ? `<div class="track" aria-hidden="true"><span style="width:${pct}%"></span></div>` : ''}
        ${walkSectionHtml}
        <div class="cardio-week-strip">
          <span>7 derniers jours</span>
          <span><strong>${week.totalMin} min</strong> · ${week.extraSessions} ${extraLabel}</span>
        </div>
      </section>`;

      if (acts.length) {
        const isCaution = day === 'on' && sKey && acts.some((a) => Array.isArray(a.cautionSessions) && a.cautionSessions.includes(sKey));
        const noteText = day === 'off'
          ? 'Repos conseillé aujourd’hui — option libre si tu veux bouger.'
          : (isCaution ? 'Privilégie fin de Push ou Pull — possible en léger si tu veux.' : '');
        const actCards = acts.map((act) => {
          const logged = Number(entry.extra && entry.extra[act.id]) || 0;
          const active = logged > 0;
          const curDur = active ? logged : activityDurationFor(act);
          const presets = Array.isArray(act.presets) && act.presets.length ? act.presets : [20, 30, 45];
          return `<section class="card panel cardio-act-card${active ? ' is-done' : ''}">
            <div class="cardio-act-head">
              <div>
                <div class="cardio-act-title">${escHtml(act.title)}</div>
                ${act.detail ? `<p class="section-sub">${escHtml(act.detail)}</p>` : ''}
              </div>
              <button type="button" class="cardio-done-btn${active ? ' is-done' : ''}" data-cardio-extra="${escHtml(act.id)}" aria-pressed="${active}">${active ? `${CHECK_SM}<span>Validé</span>` : '<span>+ Ajouter</span>'}</button>
            </div>
            <div class="cardio-presets" role="group" aria-label="Durée ${escHtml(act.title)}">
              ${presets.map((m) => `<button type="button" class="cardio-preset-btn" data-cardio-preset="${escHtml(act.id)}|${Number(m)}" aria-pressed="${curDur === Number(m)}">${Number(m)}′</button>`).join('')}
            </div>
          </section>`;
        }).join('');
        $('cardioBonusBox').innerHTML = `<p class="sec-label">Séance en plus (optionnelle)</p>
          ${noteText ? `<p class="cardio-trigger">${escHtml(noteText)}</p>` : ''}
          ${actCards}`;
      } else $('cardioBonusBox').innerHTML = '';

      if (tiers.length) {
        const tierLabel = activeTier && activeTier.level ? ` · ${activeTier.level}` : '';
        $('cardioPlanBox').innerHTML = `<details class="card cardio-details">
          <summary class="cardio-details-sum">
            <span>Protocole &amp; paliers${escHtml(tierLabel)}</span>
            <svg class="ic chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>
          </summary>
          <div class="cardio-details-body">
            ${tiers.map((t, i) => `<button type="button" class="tier-card${i === tIdx ? ' is-active' : ''}" data-cardio-tier="${i}" aria-pressed="${i === tIdx}">
              <span class="tier-head"><span class="tier-level">${escHtml(t.level || '')}</span><span class="rec-tag${i === tIdx ? ' is-alt' : ''}">${i === tIdx ? 'Actif ✓' : escHtml(t.badge || 'Activer')}</span></span>
              <strong>${escHtml(t.title || '')}</strong>
              ${t.detail ? `<span class="tier-detail">${escHtml(t.detail)}</span>` : ''}
            </button>`).join('')}
            ${proto.trigger ? `<p class="cardio-trigger">${escHtml(proto.trigger)}</p>` : ''}
          </div>
        </details>`;
      } else $('cardioPlanBox').innerHTML = '';
    }

    // ---------- Theme, Toast & Render ----------

    const THEME_KEY = 'mon-plan-sante-apparence';
    let currentTheme = 'auto';
    const getTheme = () => { try { const v = localStorage.getItem(THEME_KEY); return (v === 'light' || v === 'dark') ? v : 'auto'; } catch (e) { return 'auto'; } };
    function setTheme(mode) {
      const m = (mode === 'light' || mode === 'dark') ? mode : 'auto';
      currentTheme = m;
      if (m === 'auto') document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', m);
      try { localStorage.setItem(THEME_KEY, m); } catch (e) {}
      if ($('currentThemeLabel')) {
        $('currentThemeLabel').textContent = m === 'dark' ? 'Sombre (OLED)' : (m === 'light' ? 'Clair' : 'Automatique (système)');
      }
      document.querySelectorAll('[data-look]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === m)));
      const isDark = m === 'dark' || (m === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
      document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
        meta.setAttribute('content', m === 'auto' ? (/dark/.test(meta.media) ? '#000000' : '#F2F2F7') : (isDark ? '#000000' : '#F2F2F7'));
      });
    }
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onC = () => { if (currentTheme === 'auto') setTheme('auto'); };
      if (mq.addEventListener) mq.addEventListener('change', onC); else if (mq.addListener) mq.addListener(onC);
    }

    window.addEventListener('scroll', () => $('topHeader').classList.toggle('is-scrolled', window.scrollY > 12), { passive: true });

    let toastT = null;
    function showToast(msg) {
      const el = $('toast'); if (!el || !msg) return;
      el.textContent = msg; el.hidden = false; el.classList.remove('is-show'); void el.offsetWidth; el.classList.add('is-show');
      if (toastT) clearTimeout(toastT);
      toastT = setTimeout(() => { el.classList.remove('is-show'); setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 220); }, 2000);
    }

    function render() {
      $('app').dataset.day = viewDay();
      const groupTab = TAB_GROUP[st.tab] || 'seance';
      const rawDate = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      $('date').textContent = rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
      $('screenTitle').textContent = TITLES[st.tab] || 'Split';

      const showCyc = st.tab === 'seance' || st.tab === 'cardio';
      $('cyclePillBtn').hidden = !showCyc;
      renderCycle();

      const subItems = SUB_NAVS[groupTab];
      if (subItems) {
        $('subNavWrap').hidden = false;
        $('subNavBar').classList.toggle('three', subItems.length === 3);
        $('subNavBar').innerHTML = subItems.map(([id, lbl]) => `<button type="button" class="${st.tab === id ? 'is-active' : ''}" data-tab="${id}" aria-pressed="${st.tab === id}">${escHtml(lbl)}</button>`).join('');
      } else $('subNavWrap').hidden = true;

      TABS.forEach((t) => { $('view-' + t).hidden = st.tab !== t; });
      document.querySelectorAll('.tab').forEach((b) => {
        if (b.dataset.tab === groupTab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      });

      const splitLabels = Object.keys(SESSIONS).map((k) => SESSIONS[k].label || SESSIONS[k].short).join(' · ');
      if (splitLabels) $('copySplitSub').textContent = `${splitLabels}, charges & récup`;

      if (st.tab === 'seance') renderSeance();
      else if (st.tab === 'charges') renderCharges();
      else if (st.tab === 'courses') renderCourses();
      else if (st.tab === 'quotidien') renderQuotidien();
      else if (st.tab === 'recettes') renderRecipes();
      else if (st.tab === 'cardio') renderCardio();
    }

    // ---------- Events ----------

    document.addEventListener('click', async (e) => {
      const t = e.target.closest('button'); if (!t) return;
      const d = t.dataset;

      if (t.id === 'confirmOkBtn') { resolveConfirm(true); return; }
      if (t.id === 'confirmCancelBtn' || t.id === 'confirmScrim') { resolveConfirm(false); return; }
      if (t.id === 'cyclePillBtn') { setSheetOpen('cycleSheet', $('cycleSheet').hidden); return; }
      if (t.id === 'cycleScrim' || t.id === 'cycleCloseBtn') { setSheetOpen('cycleSheet', false); return; }
      if (t.id === 'openThemeSheetBtn') { setSheetOpen('appMenu', $('appMenu').hidden); return; }
      if (t.id === 'appMenuScrim' || t.id === 'appMenuCloseBtn') { setSheetOpen('appMenu', false); return; }
      if (t.id === 'recipeScrim' || t.id === 'recipeCloseBtn') { setSheetOpen('recipeSheet', false); return; }
      if (d.openRecipe != null) { openRecipeSheet(Number(d.openRecipe)); return; }

      if (t.id === 'restCloseBtn') { stopRestTimer(); return; }
      if (d.tadj) { adjustRestTimer(Number(d.tadj)); return; }
      if (d.restStart) { startRestTimer(Number(d.restStart), d.restLabel || 'Repos'); return; }

      if (t.id === 'toggleHideCartBtn') { hideCheckedCart = !hideCheckedCart; renderCourses(); return; }
      if (t.id === 'copyCoursesBtn') {
        const ok = await copyToClipboard(formatShoppingText());
        showToast(ok ? 'Courses copiées ✓' : 'Copie impossible');
        if (ok) { t.classList.add('is-copied'); t.querySelector('strong').textContent = 'Courses copiées ✓'; setTimeout(() => { t.classList.remove('is-copied'); t.querySelector('strong').textContent = 'Copier les courses'; }, 1800); }
        return;
      }
      if (t.id === 'copySplitBtn') {
        const ok = await copyToClipboard(formatFullSplit());
        showToast(ok ? 'Split copié ✓' : 'Copie impossible');
        if (ok) { t.classList.add('is-copied'); t.querySelector('strong').textContent = 'Split copié ✓'; setTimeout(() => { t.classList.remove('is-copied'); t.querySelector('strong').textContent = 'Copier le split'; }, 1800); }
        return;
      }
      if (d.exportJson) {
        const payload = JSON.stringify({ app: 'Mon Plan Santé', version: 1, exportedAt: new Date().toISOString(), theme: currentTheme, state: st }, null, 2) + '\n';
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([payload], { type: 'application/json' })); a.download = `mon-plan-sante-${getToday()}.json`;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        showToast('Sauvegarde JSON téléchargée'); return;
      }
      if (d.importJson) { $('imp').value = ''; $('imp').click(); return; }
      if (d.look) { setTheme(d.look); return; }

      if (t.id === 'resetDailyBtn') { st.dailyFood = {}; save(); render(); showToast('Quantités par jour réinitialisées'); return; }
      if (t.id === 'resetCardioBtn') { st.cardio = {}; save(); renderCardio(); showToast('Cardio remis par défaut'); return; }
      if (d.scstep) { const [dk, dv] = d.scstep.split('|'); st.cardio[dk] = Math.max(0, Math.min(180, cardioTarget(dk) + Number(dv))); save(); renderCardio(); return; }
      if (d.shop) { st.shopDays = Number(d.shop); }
      else if (d.dstep) {
        const [fid, dir] = d.dstep.split('|'); if (!fid || complementIdSet().has(fid)) return;
        const defs = defaultDailyFoodMap(); const ng = dailyStepGrams(fid, dailyFoodGrams(fid, defs), Number(dir));
        if (ng === Math.round(defs[fid] || 0)) delete st.dailyFood[fid]; else st.dailyFood[fid] = ng;
        save(); syncDailyFoodDom(fid, true); return;
      } else if (d.cart) { st.cart[d.cart] = !st.cart[d.cart]; save(); renderCourses(); return; }
      else if (t.id === 'resetCart') { st.cart = {}; hideCheckedCart = false; showToast('Panier réinitialisé'); }
      else if (d.cyc) {
        const i = Number(d.cyc); const ti = cycleIdx();
        if (ti === null) { setTodayAs(i); st.viewIdx = i; } else peek = i === ti ? null : i;
        setSheetOpen('cycleSheet', false);
      } else if (t.id === 'shiftBtn') { peek = null; shiftCycle(); setSheetOpen('cycleSheet', false); showToast('Cycle décalé d’un jour'); }
      else if (t.id === 'changeDayBtn') { peek = null; st.cycleStart = null; st.dayAutoDate = ''; setSheetOpen('cycleSheet', false); }
      else if (t.id === 'backBtn') { peek = null; }
      else if (t.id === 'cycleDeloadBtn') {
        const next = !deloadOn();
        st.deloadUntil = next ? fromNo(dayNo(getToday()) + CYCLE.length) : null;
        showToast(next ? `Deload activé (${CYCLE.length} jours)` : 'Deload désactivé');
      } else if (d.alt) {
        const len = (ALT_EX[d.alt] && ALT_EX[d.alt].length) || 2;
        st.altParity[d.alt] = ((Number(st.altParity[d.alt]) || 0) + 1) % len;
        const vi = activeViewIdx(); const s = CYCLE[vi];
        if (s && SESSIONS[s]) {
          const slot = SESSIONS[s].ex.findIndex((x) => x && x.altKey === d.alt);
          if (slot >= 0) { const nx = resolveEx(s, slot, vi); if (nx) { exOpenPref[`${s}|${slot}|v${nx.variantIdx}`] = true; showToast(`Alternance : ${nx.short || nx.n}`); } }
        }
      } else if (d.set) {
        const next = !st.log.done[d.set]; st.log.done[d.set] = next;
        const p = d.set.split('|'); const prefix = p.slice(0, -1).join('|');
        const exo = resolveEx(p[0], p[1], activeViewIdx());
        if (exo && next) {
          const kg = st.loads[exo.n] != null ? st.loads[exo.n] : defKg(exo);
          if (kg != null) recordLoadHistory(exo.n, kg);
          if (isExFullyDone(prefix, exo, deloadOn())) { delete exOpenPref[prefix]; showToast(`${exo.n} terminé ✓`); }
          const rs = Number(d.restSec) || 0; if (rs > 0) startRestTimer(rs, d.restLabel || exo.short || exo.n);
        }
      } else if (d.setall) {
        const [sk, slot] = d.setall.split('|'); const exo = resolveEx(sk, slot, activeViewIdx()); if (!exo) return;
        const dl = deloadOn(); const nS = setsFor(exo, dl); const wasAll = isExDone(d.setall, exo, dl);
        for (let k = 0; k < nS; k++) st.log.done[`${d.setall}|${k}`] = !wasAll;
        if (!wasAll) { const kg = st.loads[exo.n] != null ? st.loads[exo.n] : defKg(exo); if (kg != null) recordLoadHistory(exo.n, kg); showToast(`${exo.n} validé ✓`); }
        delete exOpenPref[d.setall];
      } else if (d.cardioWalk) {
        const entry = getTodayCardioEntry(true);
        const walk = getCardioWalkCfg();
        let msg = '';
        if (d.cardioWalk === 'both') {
          const next = !(entry.go && entry.back);
          entry.go = next; entry.back = next;
          msg = next ? `Trajet ${walk.outMin}+${walk.retMin} min validé ✓` : 'Trajet décoché';
        } else if (d.cardioWalk === 'go') {
          entry.go = !entry.go;
          msg = entry.go ? `${walk.outLabel} ${walk.outMin} min validé ✓` : `${walk.outLabel} décoché`;
        } else if (d.cardioWalk === 'back') {
          entry.back = !entry.back;
          msg = entry.back ? `${walk.retLabel} ${walk.retMin} min validé ✓` : `${walk.retLabel} décoché`;
        }
        save(); renderCardio(); renderSeanceCardio(); showToast(msg); return;
      } else if (d.cardioExtra) {
        const actId = d.cardioExtra;
        const act = getCardioActivities().find((a) => a.id === actId);
        if (!act) return;
        const entry = getTodayCardioEntry(true);
        const wasOn = Number(entry.extra[actId]) > 0;
        if (wasOn) {
          delete entry.extra[actId];
          showToast(`${act.title} retiré`);
        } else {
          const dur = activityDurationFor(act);
          entry.extra[actId] = dur;
          showToast(`${act.title} ${dur} min validé ✓`);
        }
        save(); renderCardio(); renderSeanceCardio(); return;
      } else if (d.cardioPreset) {
        const [actId, minRaw] = d.cardioPreset.split('|');
        const mins = Math.round(Number(minRaw));
        const act = getCardioActivities().find((a) => a.id === actId);
        if (!act || !isFinite(mins) || mins <= 0) return;
        st.cardioDur[actId] = mins;
        const entry = getTodayCardioEntry(false);
        if (entry.extra && Number(entry.extra[actId]) > 0) {
          entry.extra[actId] = mins;
          st.cardioLog[getToday()] = entry;
          showToast(`${act.title} mis à ${mins} min`);
        }
        save(); renderCardio(); renderSeanceCardio(); return;
      } else if (d.cardioTier != null) {
        const idx = Math.round(Number(d.cardioTier));
        const tiers = (NE.RULE_CONFIG && NE.RULE_CONFIG.cardioProtocol && NE.RULE_CONFIG.cardioProtocol.tiers) || [];
        if (idx >= 0 && idx < tiers.length) { st.cardioTier = idx; save(); renderCardio(); showToast(`${tiers[idx].level || 'Palier'} activé ✓`); }
        return;
      } else if (d.plus || d.minus) {
        const p = (d.minus || d.plus).split('|'); const exo = resolveEx(p[0], p[1], activeViewIdx()); if (!exo) return;
        const cur = isFinite(num(st.loads[exo.n])) ? num(st.loads[exo.n]) : (defKg(exo) || 0);
        const nxt = Math.max(0, Math.round((cur + (d.minus ? -stepFor(exo) : stepFor(exo))) * 100) / 100);
        st.loads[exo.n] = nxt; recordLoadHistory(exo.n, nxt); save();
        const inp = $(`load-${p[0]}-${p[1]}`);
        if (inp) { inp.value = fmtKg(nxt); const last = inp.closest('.ex').querySelector('.ex-last'); if (last) last.textContent = `Dernière : ${fmtKg(nxt)} kg · ${shortDate(getToday())}`; }
        return;
      } else if (d.unfold) { exOpenPref[d.unfold] = d.open !== '1'; render(); return; }
      else if (d.rec) {
        const k = 'R|' + d.rec; const leg = d.rec.split('|')[1];
        const next = !(st.log.done[k] || (leg != null && st.log.done['R|' + leg]));
        st.log.done[k] = next; if (leg != null) delete st.log.done['R|' + leg];
        save(); t.setAttribute('aria-pressed', String(next));
        const btns = $('recList').querySelectorAll('[data-rec]');
        const done = Array.from(btns).filter((b) => b.getAttribute('aria-pressed') === 'true').length;
        $('recCount').textContent = btns.length && done === btns.length ? 'Validé ✓' : `${done} / ${btns.length}`;
        $('recBar').style.width = btns.length ? `${(done / btns.length) * 100}%` : '0%';
        return;
      } else if (d.recalt) {
        if (RECOVERY.length > 1) { st.altParity.recovery = ((Number(st.altParity.recovery) || 0) + 1) % RECOVERY.length; showToast('Routine OFF alternée'); }
      } else if (d.tab && TABS.includes(d.tab)) {
        if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
        st.tab = d.tab; window.scrollTo(0, 0); $('topHeader').classList.remove('is-scrolled');
      } else return;

      save(); render();
    });

    document.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.daily) {
        const fid = el.dataset.daily; if (complementIdSet().has(fid)) return;
        const v = el.value.trim() === '' ? 0 : Math.round(num(el.value));
        if (!isFinite(v) || v < 0 || v > 2000) return;
        const defs = defaultDailyFoodMap();
        if (v === Math.round(defs[fid] || 0)) delete st.dailyFood[fid]; else st.dailyFood[fid] = v;
        save(); syncDailyFoodDom(fid, false);
      } else if (el.id === 'myOnCardio' || el.id === 'myOffCardio') {
        const v = Math.round(num(el.value)); if (!isFinite(v) || v < 0 || v > 180) return;
        st.cardio[el.id === 'myOnCardio' ? 'on' : 'off'] = v; save(); renderCardio(); renderSeanceCardio();
      } else if (el.dataset.load) {
        const v = num(el.value);
        if (el.value.trim() === '') delete st.loads[el.dataset.load];
        else if (isFinite(v) && v >= 0) { st.loads[el.dataset.load] = v; recordLoadHistory(el.dataset.load, v); }
        save();
      }
    });

    document.addEventListener('focusout', (e) => {
      const el = e.target;
      if (el.dataset && el.dataset.daily && !complementIdSet().has(el.dataset.daily)) {
        const fid = el.dataset.daily; const p = el.value.trim() === '' ? 0 : Math.round(num(el.value));
        const cl = isFinite(p) ? Math.max(0, Math.min(2000, p)) : 0;
        const defs = defaultDailyFoodMap();
        if (cl === Math.round(defs[fid] || 0)) delete st.dailyFood[fid]; else st.dailyFood[fid] = cl;
        save(); syncDailyFoodDom(fid, true);
      } else if (el.id === 'myOnCardio') el.value = String(cardioTarget('on'));
      else if (el.id === 'myOffCardio') el.value = String(cardioTarget('off'));
      else if (el.dataset && el.dataset.load) el.value = st.loads[el.dataset.load] != null ? fmtKg(st.loads[el.dataset.load]) : '';
    });

    $('groups').addEventListener('toggle', (e) => {
      if (e.target && e.target.dataset && e.target.dataset.shopGroup) shopGroupOpenPref[e.target.dataset.shopGroup] = e.target.open;
    }, true);

    $('imp').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          const src = (data && typeof data.state === 'object' && data.state) ? data.state : data;
          if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error('Format invalide');
          const ok = ['loads', 'dailyFood', 'foods', 'qty', 'cycleStart', 'dayKcal', 'cart', 'eaten'].some((k) => k in src);
          if (!ok) throw new Error('Fichier non reconnu');
          Object.assign(st, src);
          st.dailyFood = (st.dailyFood && typeof st.dailyFood === 'object') ? st.dailyFood : {};
          complementIdSet().forEach((c) => { if (st.dailyFood[c] != null) delete st.dailyFood[c]; });
          st.cardio = (st.cardio && typeof st.cardio === 'object') ? st.cardio : {};
          st.cardioLog = (st.cardioLog && typeof st.cardioLog === 'object' && !Array.isArray(st.cardioLog)) ? st.cardioLog : {};
          st.cardioDur = (st.cardioDur && typeof st.cardioDur === 'object' && !Array.isArray(st.cardioDur)) ? st.cardioDur : {};
          st.cardioTier = st.cardioTier != null && isFinite(Number(st.cardioTier)) ? Math.max(0, Math.round(Number(st.cardioTier))) : null;
          st.cart = (st.cart && typeof st.cart === 'object') ? st.cart : {};
          st.altParity = (st.altParity && typeof st.altParity === 'object') ? st.altParity : {};
          st.loads = (st.loads && typeof st.loads === 'object') ? st.loads : {};
          st.hist = (st.hist && typeof st.hist === 'object') ? st.hist : {};
          if (!st.log || typeof st.log !== 'object') st.log = { date: getToday(), done: {}, reps: {} };
          if (!TABS.includes(st.tab)) st.tab = 'seance';
          if (data.theme === 'auto' || data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
          save(); render(); showToast('Sauvegarde importée');
        } catch (err) { showToast((err && err.message) || 'Fichier JSON invalide'); }
      };
      reader.readAsText(file);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!$('confirmSheet').hidden) resolveConfirm(false);
      else if (!$('appMenu').hidden) setSheetOpen('appMenu', false);
      else if (!$('recipeSheet').hidden) setSheetOpen('recipeSheet', false);
      else if (!$('cycleSheet').hidden) setSheetOpen('cycleSheet', false);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { if (syncDayRollover()) save(); render(); }
    });

    setTheme(getTheme());
    render();
  }

  initApp();
})();
