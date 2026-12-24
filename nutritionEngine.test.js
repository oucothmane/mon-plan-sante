const assert = require('assert');
const NE = require('./nutritionEngine.js');

// Cas 1 : P = 97 kg, phase = "cut", activityFactor = 1.45
{
  const profile97 = {
    age: 32,
    heightCm: 182,
    sex: 'male',
    currentWeightKg: 97,
    targetWeightKg: 82,
    phase: 'cut',
    activityFactor: 1.45,
    carbCyclingDeltaKcal: 150,
    kcalFloor: 2000
  };

  const t = NE.calculateTargets(profile97);
  assert.strictEqual(t.bmr, 1953, `Expected BMR 1953, got ${t.bmr}`);
  assert.strictEqual(t.tdee, 2832, `Expected TDEE ~2832, got ${t.tdee}`);
  assert.strictEqual(t.kcalOff, 2000, `Expected kcalOff 2000, got ${t.kcalOff}`);
  assert.strictEqual(t.kcalOn, 2300, `Expected kcalOn 2300, got ${t.kcalOn}`);
  assert.strictEqual(t.proteinG, 160, `Expected proteinG fixed at 160, got ${t.proteinG}`);
  assert.strictEqual(t.fatOnG, 95, `Expected fatOnG 95, got ${t.fatOnG}`);
  assert.strictEqual(t.fatOffG, 95, `Expected fatOffG 95, got ${t.fatOffG}`);
  assert(Math.abs(t.carbsOffG - 126) <= 1, `Expected carbsOffG ~126, got ${t.carbsOffG}`);
  assert(Math.abs(t.carbsOnG - 201) <= 1, `Expected carbsOnG ~201, got ${t.carbsOnG}`);
  assert(t.missingCardioKcal > 0, `Expected missingCardioKcal > 0, got ${t.missingCardioKcal}`);

  const planOff = NE.buildMealPlan(profile97, 'OFF');
  const planOn = NE.buildMealPlan(profile97, 'ON');

  assert(planOff.quantities.pastaG <= 90, 'OFF pastaG <= 90');
  assert(planOff.quantities.sweetPotatoG <= 150, 'OFF sweetPotatoG <= 150');
  assert(planOn.quantities.pastaG <= 90, 'ON pastaG <= 90');
  assert(planOn.quantities.sweetPotatoG <= 150, 'ON sweetPotatoG <= 150');
  assert(planOff.totals.p <= 165 && planOn.totals.p <= 170, 'Meal protein respects 160g target');

  const errOff = Math.abs(planOff.totals.kcal - t.kcalOff) / t.kcalOff;
  const errOn = Math.abs(planOn.totals.kcal - t.kcalOn) / t.kcalOn;
  assert(errOff <= 0.03, `OFF kcal error ${(errOff * 100).toFixed(2)}% > 3%`);
  assert(errOn <= 0.03, `ON kcal error ${(errOn * 100).toFixed(2)}% > 3%`);
  console.log('Cas 1 (97 kg) OK');
}

// Cas 2 : P = 82 kg, phase = "cut", activityFactor = 1.45
{
  const profile82 = {
    age: 32,
    heightCm: 182,
    sex: 'male',
    currentWeightKg: 82,
    targetWeightKg: 82,
    phase: 'cut',
    activityFactor: 1.45,
    carbCyclingDeltaKcal: 150,
    kcalFloor: 2000
  };

  const t = NE.calculateTargets(profile82);
  assert.strictEqual(t.proteinG, 160, `Expected proteinG fixed at 160, got ${t.proteinG}`);
  assert.strictEqual(t.fatOnG, 95, `Expected fatOnG 95, got ${t.fatOnG}`);
  assert.strictEqual(t.fatOffG, 95, `Expected fatOffG 95, got ${t.fatOffG}`);
  assert.strictEqual(t.kcalOff, 2000, `Expected kcalOff 2000, got ${t.kcalOff}`);
  assert.strictEqual(t.kcalOn, 2300, `Expected kcalOn 2300, got ${t.kcalOn}`);

  const planOn = NE.buildMealPlan(profile82, 'ON');
  assert(planOn.quantities.pastaG <= 90, 'ON pastaG <= 90');
  assert(planOn.quantities.sweetPotatoG <= 150, 'ON sweetPotatoG <= 150');
  assert(planOn.quantities.bananaG > 0, `Expected bananaG > 0 on 82kg ON day, got ${planOn.quantities.bananaG}`);

  const errOn = Math.abs(planOn.totals.kcal - t.kcalOn) / t.kcalOn;
  assert(errOn <= 0.03, `ON kcal error ${(errOn * 100).toFixed(2)}% > 3%`);
  console.log('Cas 2 (82 kg) OK');
}

// Angle mort 1 : Courses dynamiques (4 ON + 4 OFF = cycle 8 jours)
{
  const shop99 = NE.buildShoppingTotals({ ...NE.DEFAULT_PROFILE, currentWeightKg: 99, targetWeightKg: 82 }, 4, 4);
  const shop75 = NE.buildShoppingTotals({ ...NE.DEFAULT_PROFILE, currentWeightKg: 75, targetWeightKg: 75, fatTargetG: 70 }, 4, 4);
  assert.strictEqual(shop99.onDays, 4);
  assert.strictEqual(shop99.offDays, 4);
  assert(shop99.totals.olive_oil > shop75.totals.olive_oil, 'Oil shopping should drop when fatTargetG drops from 90g to 70g');
  console.log('Angle mort 1 (Courses 4 ON + 4 OFF dynamiques) OK');
}

// Angle mort 2 : Moyenne glissante 7 jours ignorant les jours sans repas cochés
{
  const entries = [
    { date: '2026-11-16', weightKg: 98.0, mealsChecked: 3 },
    { date: '2026-11-18', weightKg: 97.6, mealsChecked: 3 },
    { date: '2026-11-20', weightKg: 99.0, mealsChecked: 0 } // Repas non cochés -> ignoré !
  ];
  const roll = NE.computeRollingWeight(entries, 99, '2026-11-20');
  assert.strictEqual(roll.weightKg, 97.8, `Expected rolling avg 97.8, got ${roll.weightKg}`);
  assert.strictEqual(roll.ignoredCount, 1);
  console.log('Angle mort 2 (Moyenne glissante 7j sans yo-yo) OK');
}

// Angle mort 3 : Swaps bœuf 5% & pâtes blanches compensés sur huile & poulet
{
  const p97 = { ...NE.DEFAULT_PROFILE, currentWeightKg: 97 };
  const baseOn = NE.buildMealPlan(p97, 'ON');
  const beefOn = NE.buildMealPlan(p97, 'ON', { swaps: { midi: 'beef5', soir: 'beef5' } });
  const pastaOn = NE.buildMealPlan(p97, 'ON');

  const baseOil = baseOn.quantities.oilMidiG + baseOn.quantities.oilSoirG;
  const beefOil = beefOn.quantities.oilMidiG + beefOn.quantities.oilSoirG;
  const baseAddedFat =
    baseOil + baseOn.quantities.walnutsG * 0.65 + baseOn.quantities.peanutButterG * 0.5 + baseOn.quantities.avocadoG * 0.15;
  const beefAddedFat =
    beefOil + beefOn.quantities.walnutsG * 0.65 + beefOn.quantities.peanutButterG * 0.5 + beefOn.quantities.avocadoG * 0.15;
  assert(beefAddedFat < baseAddedFat - 5, `Expected beef5 swap to reduce added fat (${beefAddedFat.toFixed(1)} vs ${baseAddedFat.toFixed(1)})`);
  assert(Math.abs(beefOn.totals.l - baseOn.totals.l) <= 5.5, `Beef5 fat drift too high: ${beefOn.totals.l} vs ${baseOn.totals.l}`);
  assert(Math.abs(beefOn.totals.kcal - baseOn.dayKcal) / baseOn.dayKcal <= 0.03, 'Beef5 kcal within 3%');

  const baseChicken = baseOn.quantities.chickenMidiG + baseOn.quantities.chickenSoirG;
  const pastaChicken = pastaOn.quantities.chickenMidiG + pastaOn.quantities.chickenSoirG;
  assert.strictEqual(pastaChicken, baseChicken, 'White pasta is always the default grain');
  const midiMeal = baseOn.meals.find((m) => m.id === 'midi');
  assert(midiMeal && midiMeal.items.some((i) => i.f === 'pasta'), 'Midi meal uses white pasta');
  assert(midiMeal && !midiMeal.items.some((i) => i.f === 'rice'), 'Midi meal has no rice');
  assert(pastaOn.totals.p >= 155 && pastaOn.totals.p <= 170, `Pasta protein ${pastaOn.totals.p} out of 155-170g range`);
  assert(Math.abs(pastaOn.totals.kcal - baseOn.dayKcal) / baseOn.dayKcal <= 0.03, 'Pasta kcal within 3%');
  assert.strictEqual(NE.RULE_CONFIG.kcalMin, 2000, 'kcalMin is 2000');
  assert.strictEqual(NE.RULE_CONFIG.defaultKcal, 2100, 'defaultKcal = 2100');
  assert.deepStrictEqual(NE.RULE_CONFIG.cardioTargets, { on: 40, off: 0 }, 'cardioTargets = 40 ON / 0 OFF');
  assert(
    NE.RULE_CONFIG.cardioOnDemand &&
      NE.RULE_CONFIG.cardioOnDemand.minutes === 30 &&
      /tapis incliné/i.test(NE.RULE_CONFIG.cardioOnDemand.title) &&
      /feu vert coach/i.test(NE.RULE_CONFIG.cardioOnDemand.tag) &&
      Array.isArray(NE.RULE_CONFIG.cardioOnDemand.excludeSessions) &&
      NE.RULE_CONFIG.cardioOnDemand.excludeSessions.includes('LEGS'),
    'cardioOnDemand defines 30 min incline treadmill on coach green light (excluding LEGS)'
  );
  console.log('Angle mort 3 (Swaps bœuf 5% & pâtes blanches sans dérive macros) OK:', {
    baseOil,
    beefOil,
    baseChicken,
    pastaChicken
  });
}

// Angle mort 4 : Fausse stagnation (Tour de taille en baisse & Sommeil < 7h)
{
  const pFloor = { ...NE.DEFAULT_PROFILE, currentWeightKg: 95, activityFactor: 1.45 };
  const waistGuard = NE.evaluateStagnation(pFloor, -0.1, -0.1, true, { waistDeltaCm: -1.0 });
  assert.strictEqual(waistGuard.status, 'recomp');
  assert.strictEqual(waistGuard.action, 'none');

  const sleepGuard = NE.evaluateStagnation(pFloor, -0.1, -0.1, true, { waistDeltaCm: 0, sleepUnder7h: true });
  assert.strictEqual(sleepGuard.status, 'sleep');
  assert.strictEqual(sleepGuard.action, 'none');
  console.log('Angle mort 4 (Garde-fous Tour de taille & Sommeil) OK');
}

// Angle mort 5 : Atterrissage 82 kg (~2500 kcal maintien bureau assis)
{
  const p82Cut = { ...NE.DEFAULT_PROFILE, currentWeightKg: 82, targetWeightKg: 82, phase: 'cut', extraDailySteps: 5000, extraWeeklyZone2Sessions: 2 };
  const ev = NE.evaluateStagnation(p82Cut, -0.6, -0.6, false);
  assert.strictEqual(ev.action, 'switch_maintain');
  assert(ev.message.includes('pâtes crues/j'), 'Landing advice mentions pasta grams');

  const tMaint = NE.calculateTargets({ ...p82Cut, phase: 'maintain' });
  assert(Math.abs(tMaint.tdee - 2500) <= 20, `Expected ~2500 kcal maintenance at 82kg desk job, got ${tMaint.tdee}`);
  console.log('Angle mort 5 (Atterrissage 82 kg -> ~2500 kcal maintien) OK:', {
    tdee: tMaint.tdee,
    advice: ev.message
  });
}

// Arbre de décision stagnation standard
{
  const pAbove = { ...NE.DEFAULT_PROFILE, currentWeightKg: 99, activityFactor: 1.65 };
  assert.strictEqual(NE.evaluateStagnation(pAbove, -0.2, -0.2, false).action, 'decrease_activity');

  const pFloor0 = { ...NE.DEFAULT_PROFILE, currentWeightKg: 97, activityFactor: 1.45, extraDailySteps: 0, extraWeeklyZone2Sessions: 0 };
  assert.strictEqual(NE.evaluateStagnation(pFloor0, -0.2, -0.2, false).action, 'add_steps');

  const pFloor1 = { ...pFloor0, extraDailySteps: 5000 };
  assert.strictEqual(NE.evaluateStagnation(pFloor1, -0.2, -0.2, false).action, 'add_zone2');

  const pFloor2 = { ...pFloor1, extraWeeklyZone2Sessions: 3 };
  assert.strictEqual(NE.evaluateStagnation(pFloor2, -0.2, -0.2, false).action, 'diet_break');

  assert.strictEqual(NE.evaluateStagnation(pFloor0, -1.3, -0.8, false).action, 'increase_activity');
  console.log('Stagnation tree OK');
}

// Cible calorique personnalisée (overrideKcal)
{
  const p97 = { ...NE.DEFAULT_PROFILE, currentWeightKg: 97, phase: 'cut' };
  const customOn = NE.buildMealPlan(p97, 'ON', { overrideKcal: 2150 });
  assert.strictEqual(customOn.dayKcal, 2150, `Expected dayKcal 2150, got ${customOn.dayKcal}`);
  const expectedCarbs = Math.round((2150 - customOn.targets.proteinG * 4 - customOn.targets.fatG * 9) / 4);
  assert.strictEqual(customOn.carbsTargetG, expectedCarbs, `Expected carbsTargetG ${expectedCarbs}, got ${customOn.carbsTargetG}`);
  const errCustom = Math.abs(customOn.totals.kcal - 2150) / 2150;
  assert(errCustom <= 0.03, `Custom kcal error ${(errCustom * 100).toFixed(2)}% > 3%`);
  console.log('Custom overrideKcal (2150 kcal) OK:', { dayKcal: customOn.dayKcal, totalKcal: Math.round(customOn.totals.kcal), carbsTargetG: customOn.carbsTargetG });
}

// Rythme de perte personnalisable (0.25 / 0.5 / 1.0 kg/sem) + plancher 2000 kcal + stagnation sur choix final
{
  const base97 = { ...NE.DEFAULT_PROFILE, currentWeightKg: 97, phase: 'cut' };
  const slow = NE.calculateTargets({ ...base97, weeklyLossTargetKg: 0.25 });
  const med = NE.calculateTargets({ ...base97, weeklyLossTargetKg: 0.5 });
  const fast = NE.calculateTargets({ ...base97, weeklyLossTargetKg: 1.0 });

  assert.strictEqual(slow.weeklyLossKg, 0.25);
  assert(slow.kcalOff > 2000 && slow.missingCardioKcal === 0, '0.25 kg/wk stays above floor with 0 cardio');
  assert.strictEqual(med.weeklyLossKg, 0.5);
  assert(med.kcalOff >= 2000, '0.5 kg/wk respects 2000 floor');
  assert.strictEqual(fast.weeklyLossKg, 1.0);
  assert.strictEqual(fast.kcalOff, 2000, '1.0 kg/wk enforces 2000 kcal floor');
  assert.strictEqual(fast.kcalOn, 2300, '1.0 kg/wk preserves +300 kcal ON carb cycling');
  assert(fast.missingCardioKcal > 400 && fast.recommendedExtraSteps >= 8000, '1.0 kg/wk recommends cardio compensation');
  assert.strictEqual(fast.isAggressiveLoss, true, '1.0 kg/wk at 97kg flagged > 1%/wk');

  // Stagnation quand le choix final perso est au-dessus du plancher (2200 OFF) -> baisse quantités
  const stagMargin = NE.evaluateStagnation(base97, -0.1, -0.1, true, { effectiveOffKcal: 2200 });
  assert.strictEqual(stagMargin.action, 'decrease_activity');
  assert(!/PAL/i.test(stagMargin.message + stagMargin.buttonLabel), 'No technical PAL jargon');

  // Stagnation au plancher (2000 OFF) -> pas/cardio, jamais baisse sous 2000
  const stagFloor = NE.evaluateStagnation(base97, -0.1, -0.1, true, { effectiveOffKcal: 2000 });
  assert.strictEqual(stagFloor.action, 'add_steps');
  console.log('Weekly loss rate + floor stagnation OK:', {
    slow: `${slow.kcalOn}/${slow.kcalOff}`,
    med: `${med.kcalOn}/${med.kcalOff}`,
    fast: `${fast.kcalOn}/${fast.kcalOff} (+${fast.recommendedExtraSteps} pas/j)`
  });
}

// Tendance lissée EWMA & TDEE adaptatif réel (façon MacroFactor)
{
  const pts = [
    { date: '2026-11-10', weightKg: 98.0 },
    { date: '2026-11-12', weightKg: 97.7 },
    { date: '2026-11-14', weightKg: 97.5 },
    { date: '2026-11-16', weightKg: 98.7 }, // pic d'eau ponctuel +1,2 kg
    { date: '2026-11-18', weightKg: 97.3 }
  ];
  const trended = NE.computeWeightTrend(pts);
  assert(trended[3].trendKg < 98.3, `EWMA should smooth single-day water spike, got ${trended[3].trendKg}`);
  assert(trended[4].trendKg < trended[0].trendKg, 'Overall trend should stay downward');

  const weights = [
    { date: '2026-11-01', weightKg: 98.5 },
    { date: '2026-11-03', weightKg: 98.4 },
    { date: '2026-11-05', weightKg: 98.3 },
    { date: '2026-11-15', weightKg: 97.5 },
    { date: '2026-11-17', weightKg: 97.4 },
    { date: '2026-11-19', weightKg: 97.3 }
  ];
  const kcalLog = {};
  for (let d = 1; d <= 14; d++) {
    kcalLog[`2026-11-${String(d + 5).padStart(2, '0')}`] = d % 2 === 0 ? 2300 : 2000; // moy 2150 kcal
  }
  const ad = NE.estimateAdaptiveTDEE(weights, kcalLog, 2695, '2026-11-19');
  assert.strictEqual(ad.ready, true, 'Adaptive TDEE should be ready with 14 logged days + 2 weeks weights');
  assert.strictEqual(ad.confidence, 'high');
  assert(ad.adaptiveTdee >= 2650 && ad.adaptiveTdee <= 2760, `Expected adaptive TDEE ~2700, got ${ad.adaptiveTdee}`);

  const notReady = NE.estimateAdaptiveTDEE(weights, { '2026-11-19': 2150 }, 2695, '2026-11-19');
  assert.strictEqual(notReady.ready, false, 'Adaptive TDEE should not activate on 1 day');
  console.log('EWMA trend + Adaptive TDEE OK:', {
    spikeSmooth: `${pts[3].weightKg} -> ${trended[3].trendKg}`,
    adaptiveTdee: ad.adaptiveTdee,
    weeklyDeltaKg: ad.weeklyDeltaKg
  });
}

// Déficit/cardio basé sur ce que l'utilisateur mange réellement (2200 moy) + Maintien 2500/2300
{
  const p99 = { ...NE.DEFAULT_PROFILE, currentWeightKg: 99, phase: 'cut', weeklyLossTargetKg: 0.75, actualAvgIntakeKcal: 2200 };
  const t = NE.calculateTargets(p99);
  assert.strictEqual(t.effectiveIntakeKcal, 2200);
  assert.strictEqual(t.foodDeficit, t.tdee - 2200);
  assert.strictEqual(t.missingCardioKcal, Math.max(0, t.requiredDailyDeficit - (t.tdee - 2200)));

  const maint82On = NE.buildMealPlan({ ...NE.DEFAULT_PROFILE, currentWeightKg: 82, phase: 'maintain' }, 'ON', { overrideKcal: 2500 });
  const errM = Math.abs(maint82On.totals.kcal - 2500) / 2500;
  assert(errM <= 0.03, `Maintien 2500 ON kcal error ${(errM * 100).toFixed(2)}% > 3% (got ${Math.round(maint82On.totals.kcal)})`);
  console.log('Actual intake cardio + Maintien 2500 OK:', {
    foodDeficit: t.foodDeficit,
    missingCardioKcal: t.missingCardioKcal,
    extraSteps: t.recommendedExtraSteps,
    maint2500: Math.round(maint82On.totals.kcal)
  });
}

// Répartition cardio ON / OFF (40 min aller-retour salle en Jour ON + complément Jour OFF)
{
  const cut08 = NE.calculateTargets({
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 97,
    phase: 'cut',
    weeklyLossTargetKg: 0.8,
    actualAvgIntakeKcal: 2200
  });
  assert.strictEqual(cut08.recommendedCardioOnMin, 40, 'ON day carries the 40 min gym round-trip');
  assert(cut08.recommendedCardioOffMin >= 30 && cut08.recommendedCardioOffMin <= 60, 'OFF day carries complementary cardio up to 60 min');

  const cut078 = NE.calculateTargets({
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 97,
    phase: 'cut',
    actualAvgIntakeKcal: 2150
  });
  assert.strictEqual(cut078.recommendedCardioOnMin, 40, 'ON day stays at 40 min gym round-trip');
  assert.strictEqual(cut078.recommendedCardioOffMin, 40, 'OFF day lands at 40 min');

  const cut05 = NE.calculateTargets({
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 97,
    phase: 'cut',
    weeklyLossTargetKg: 0.5,
    actualAvgIntakeKcal: 2200
  });
  assert.strictEqual(cut05.recommendedCardioOnMin, 40, '40 min gym round-trip already covers light cardio');
  assert.strictEqual(cut05.recommendedCardioOffMin, 0, 'No extra OFF cardio needed when 40 min ON suffices');

  const maint = NE.calculateTargets({
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 97,
    phase: 'maintain',
    actualAvgIntakeKcal: 2400
  });
  assert.strictEqual(maint.recommendedCardioOnMin, 40, 'Maintien keeps 40 min gym round-trip on ON days');
  assert.strictEqual(maint.recommendedCardioOffMin, 0, 'Maintien requires 0 min on OFF days');
  console.log('Cardio ON/OFF split OK:', {
    cut08: `${cut08.recommendedCardioOnMin} ON / ${cut08.recommendedCardioOffMin} OFF`,
    cut078: `${cut078.recommendedCardioOnMin} ON / ${cut078.recommendedCardioOffMin} OFF`,
    cut05: `${cut05.recommendedCardioOnMin} ON / ${cut05.recommendedCardioOffMin} OFF`,
    maint: `${maint.recommendedCardioOnMin} ON / ${maint.recommendedCardioOffMin} OFF`
  });
}

// Moyennes hebdomadaires stockées Semaine N (J0..J-6) & Semaine N-1 (J-7..J-13) + repli N -> N-1
{
  const weights = {
    '2026-11-08': 98.4,
    '2026-11-10': 98.2,
    '2026-11-12': 98.0, // Semaine N-1 (J-7..J-13 par rapport au 2026-11-21) -> moy 98.2
    '2026-11-15': 97.6,
    '2026-11-18': 97.4,
    '2026-11-21': 97.2  // Semaine N (J0..J-6 par rapport au 2026-11-21) -> moy 97.4
  };
  const avgs = NE.computeWeeklyAvgs(weights, null, '2026-11-21');
  assert.strictEqual(avgs.n.avg, 97.4);
  assert.strictEqual(avgs.n.n, 3);
  assert.strictEqual(avgs.n1.avg, 98.2);
  assert.strictEqual(avgs.n1.n, 3);
  assert.strictEqual(avgs.deltaKg, -0.8);

  // Repli si aucune pesée dans J-7..J-13 mais l'ancienne moyenne N (d'il y a 7 jours) bascule en N-1
  const prevOnlyN = NE.computeWeeklyAvgs({ '2026-11-14': 98.1 }, null, '2026-11-14');
  assert.strictEqual(prevOnlyN.n.avg, 98.1);
  const shifted = NE.computeWeeklyAvgs({ '2026-11-21': 97.7 }, prevOnlyN, '2026-11-21');
  assert.strictEqual(shifted.n.avg, 97.7);
  assert.strictEqual(shifted.n1.avg, 98.1, 'Old Semaine N should shift into Semaine N-1 after 7 days');
  assert.strictEqual(shifted.deltaKg, -0.4);

  // Modification / suppression de pesée
  const modified = NE.computeWeeklyAvgs({ '2026-11-21': 97.5 }, shifted, '2026-11-21');
  assert.strictEqual(modified.n.avg, 97.5);
  assert.strictEqual(modified.n1.avg, 98.1, 'Stored N-1 preserved within 7 days');
  assert.strictEqual(modified.deltaKg, -0.6);

  const deleted = NE.computeWeeklyAvgs({}, modified, '2026-11-21');
  assert.strictEqual(deleted.n, null);
  assert.strictEqual(deleted.n1.avg, 98.1);
  assert.strictEqual(deleted.deltaKg, null);

  console.log('Weekly avgs (Sem. N / Sem. N-1 + repli) OK:', {
    n: avgs.n.avg,
    n1: avgs.n1.avg,
    deltaKg: avgs.deltaKg,
    shiftedN1: shifted.n1.avg
  });
}

// Macros personnalisées (165 g prot max + 100 g lipides + reste en glucides) et respect des limites aliments
{
  const customMacroProfile = {
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 99,
    proteinTargetG: 165,
    fatTargetG: 100
  };
  const t = NE.calculateTargets(customMacroProfile);
  assert.strictEqual(t.proteinG, 165);
  assert.strictEqual(t.fatG, 100);
  assert.strictEqual(t.carbsOnG, Math.round((t.kcalOn - 165 * 4 - 100 * 9) / 4));
  assert.strictEqual(t.carbsOffG, Math.round((t.kcalOff - 165 * 4 - 100 * 9) / 4));

  const onPlan = NE.buildMealPlan(customMacroProfile, 'ON');
  const offPlan = NE.buildMealPlan(customMacroProfile, 'OFF');
  [onPlan, offPlan].forEach((pl) => {
    assert(pl.totals.p <= 175, `${pl.dayType} protein ${pl.totals.p} exceeded 175g max`);
    if (pl.dayType === 'ON') assert(pl.totals.l >= 84, `${pl.dayType} fat ${pl.totals.l} < 84g`);
    assert(Math.abs(pl.totals.kcal - pl.dayKcal) / pl.dayKcal <= 0.03, `${pl.dayType} kcal drift > 3%`);
    assert(pl.quantities.pastaG <= 120, 'pasta <= 120');
    assert(pl.quantities.sweetPotatoG <= 150, 'sweetPotato <= 150');
    assert(pl.quantities.raisinsG <= 50, 'raisins <= 50');
    assert.strictEqual(pl.quantities.oatsG, 0, 'oats === 0');
    assert.strictEqual(pl.quantities.peanutButterG, 0, 'peanut_butter === 0');
    assert(pl.quantities.walnutsG <= 85, 'walnuts <= 85');
    assert(pl.quantities.avocadoG <= 100, 'avocado <= 100');
  });

  // Cas lipides bas (65 g) et protéines personnalisées (140 g)
  const lowFatPlan = NE.buildMealPlan(
    { ...NE.DEFAULT_PROFILE, proteinTargetG: 140, fatTargetG: 65 },
    'OFF',
    { overrideKcal: 2000 }
  );
  assert(lowFatPlan.totals.p <= 155, `LowFat protein ${lowFatPlan.totals.p} > 155`);
  assert(lowFatPlan.totals.l <= 82, `LowFat fat ${lowFatPlan.totals.l} > 82`);
  assert(Math.abs(lowFatPlan.totals.kcal - 2000) / 2000 <= 0.03, 'LowFat kcal drift > 3%');

  console.log('Custom proteinTargetG / fatTargetG + food limits OK:', {
    carbsOnG: t.carbsOnG,
    carbsOffG: t.carbsOffG,
    onP: Math.round(onPlan.totals.p),
    onL: Math.round(onPlan.totals.l),
    offP: Math.round(offPlan.totals.p),
    offL: Math.round(offPlan.totals.l)
  });

  // Macros distinctes Jour ON vs Jour OFF
  const splitProfile = {
    ...NE.DEFAULT_PROFILE,
    currentWeightKg: 99,
    proteinOnG: 165,
    fatOnG: 80,
    proteinOffG: 160,
    fatOffG: 105
  };
  const splitOn = NE.buildMealPlan(splitProfile, 'ON');
  const splitOff = NE.buildMealPlan(splitProfile, 'OFF');
  assert.strictEqual(splitOn.proteinTargetG, 165);
  assert.strictEqual(splitOn.fatTargetG, 80);
  assert.strictEqual(splitOff.proteinTargetG, 160);
  assert.strictEqual(splitOff.fatTargetG, 105);
  assert(splitOn.totals.p <= 182 && Math.abs(splitOn.totals.kcal - splitOn.dayKcal) / splitOn.dayKcal <= 0.03);
  assert(splitOff.totals.p <= 165 && Math.abs(splitOff.totals.kcal - splitOff.dayKcal) / splitOff.dayKcal <= 0.03);
  console.log('Distinct ON/OFF macro targets OK');

  // Vérification des valeurs par défaut (160 g prot, 95 g lipides fixes ON/OFF)
  ['cut', 'maintain'].forEach((ph) => {
    const defT = NE.calculateTargets({ ...NE.DEFAULT_PROFILE, phase: ph });
    assert.strictEqual(defT.proteinOnG, 160);
    assert.strictEqual(defT.proteinOffG, 160);
    assert.strictEqual(defT.fatOnG, 95);
    assert.strictEqual(defT.fatOffG, 95);
  });
  console.log('Default macros (160P / 95L ON & OFF) OK');

  // Vérification lecture des 5 JSON et absence de valeurs figées dans le code
  const fs = require('fs');
  const rulesJson = JSON.parse(fs.readFileSync('./plan-rules.json', 'utf8'));
  const foodsJson = JSON.parse(fs.readFileSync('./foods.json', 'utf8'));
  const mealsJson = JSON.parse(fs.readFileSync('./meals.json', 'utf8'));
  const coursesJson = JSON.parse(fs.readFileSync('./courses.json', 'utf8'));
  const splitJson = JSON.parse(fs.readFileSync('./split.json', 'utf8'));

  assert.strictEqual(NE.RULE_CONFIG.kcalMin, rulesJson.kcalMin);
  assert.strictEqual(NE.RULE_CONFIG.defaultKcal, rulesJson.defaultKcal);
  assert.strictEqual(NE.RULE_CONFIG.sauceReserveKcal, rulesJson.sauceReserveKcal);
  assert(!rulesJson.kcalPresets, 'Single mode (no kcalPresets)');
  assert.deepStrictEqual(NE.RULE_CONFIG.cardioTargets, rulesJson.cardioTargets);
  assert.deepStrictEqual(NE.RULE_CONFIG.cardioOnDemand, rulesJson.cardioOnDemand);
  assert.deepStrictEqual(NE.RULE_CONFIG.cardioProtocol, rulesJson.cardioProtocol);
  assert(
    NE.RULE_CONFIG.cardioProtocol &&
      Array.isArray(NE.RULE_CONFIG.cardioProtocol.tiers) &&
      NE.RULE_CONFIG.cardioProtocol.tiers.length === 3 &&
      NE.RULE_CONFIG.cardioProtocol.tiers[0].level === 'Palier 0' &&
      NE.RULE_CONFIG.cardioProtocol.tiers[1].level === 'Palier 1' &&
      NE.RULE_CONFIG.cardioProtocol.tiers[2].level === 'Palier 2' &&
      NE.RULE_CONFIG.cardioProtocol.tiers.every((tier) => typeof tier.shortTag === 'string' && typeof tier.badge === 'string') &&
      typeof NE.RULE_CONFIG.cardioProtocol.onHint === 'string' &&
      typeof NE.RULE_CONFIG.cardioProtocol.offHint === 'string' &&
      typeof NE.RULE_CONFIG.cardioProtocol.trigger === 'string',
    'cardioProtocol defines hints, trigger, and 3 tiers (Palier 0, 1, 2) with shortTag and badge'
  );
  const indexHtml = fs.readFileSync('./index.html', 'utf8');
  const appJs = fs.readFileSync('./app.js', 'utf8');
  const menuMatch = indexHtml.match(/id="appMenu"[\s\S]*?<\/nav>/);
  const tabsMatch = indexHtml.match(/<nav class="tabs"[\s\S]*?<\/nav>/);
  const viewSeanceMatch = indexHtml.match(/id="view-seance"[\s\S]*?id="view-courses"/);
  const viewKcalMatch = indexHtml.match(/id="view-kcal"[\s\S]*?id="view-charges"/);
  const viewCardioMatch = indexHtml.match(/id="view-cardio"[\s\S]*?<\/main>/);
  assert(
    tabsMatch &&
      /data-tab="seance"/.test(tabsMatch[0]) &&
      /data-tab="courses"/.test(tabsMatch[0]) &&
      /data-tab="cardio"/.test(tabsMatch[0]) &&
      /data-tab="kcal"/.test(tabsMatch[0]) &&
      !/data-tab="repas"/.test(tabsMatch[0]),
    'bottom .tabs contains Split, Courses, Cardio, Réglages (and not Repas)'
  );
  assert(
    !/id="view-repas"/.test(indexHtml) &&
      !/id="view-valeurs"/.test(indexHtml) &&
      /id="view-courses"/.test(indexHtml) &&
      /id="view-quotidien"/.test(indexHtml) &&
      /id="view-recettes"/.test(indexHtml) &&
      /id="recipesList"/.test(indexHtml) &&
      /id="dailyFoodsList"/.test(indexHtml) &&
      /id="complementsTimingBox"/.test(indexHtml),
    'index.html removes Repas/Valeurs and includes Courses + Par jour (view-quotidien) + Recettes (view-recettes)'
  );
  assert(
    menuMatch &&
      /data-look="dark"/.test(menuMatch[0]) &&
      !/data-tab="courses"/.test(menuMatch[0]) &&
      !/data-tab="charges"/.test(menuMatch[0]) &&
      !/data-tab="cardio"/.test(menuMatch[0]) &&
      !/data-tab="valeurs"/.test(menuMatch[0]) &&
      !/data-tab="kcal"/.test(menuMatch[0]) &&
      !/menuExportBtn/.test(menuMatch[0]) &&
      !/menuImportBtn/.test(menuMatch[0]),
    'appMenu contains only Apparence without duplicate tab items'
  );
  assert(
    viewCardioMatch &&
      /id="cardioCard"/.test(viewCardioMatch[0]) &&
      /id="cardioBonusBox"/.test(viewCardioMatch[0]) &&
      /id="cardioPlanBox"/.test(viewCardioMatch[0]) &&
      /id="myOnCardio"/.test(viewCardioMatch[0]),
    'view-cardio groups cardioCard, cardioBonusBox, cardioPlanBox, and myOnCardio'
  );
  assert(viewSeanceMatch && !/id="cardioCard"/.test(viewSeanceMatch[0]), 'view-seance no longer contains cardioCard');
  assert(
    viewKcalMatch &&
      !/id="myOnCardio"/.test(viewKcalMatch[0]) &&
      !/id="myDayKcal"/.test(viewKcalMatch[0]) &&
      !/id="copyMealsBtn"/.test(viewKcalMatch[0]) &&
      /id="copyCoursesBtn"/.test(viewKcalMatch[0]) &&
      !/data-look=/.test(viewKcalMatch[0]),
    'view-kcal has copyCoursesBtn/copySplitBtn without myDayKcal, copyMealsBtn, myOnCardio, or duplicate theme switcher'
  );
  assert(
    /function complementIdSet\(\)/.test(appJs) &&
      /function renderQuotidien\(\)/.test(appJs) &&
      /function renderComplementsTiming\(\)/.test(appJs) &&
      !/fromFood/.test(appJs),
    'app.js implements Par jour and keeps all supplements outside food calculations'
  );
  assert.strictEqual(Object.keys(NE.FOOD_DB).length, Object.keys(foodsJson.foods).length);
  assert(!NE.RULE_CONFIG.grainSwaps && !rulesJson.grainSwaps, 'No grainSwaps option');
  assert(NE.FOOD_DB.pasta && !NE.FOOD_DB.pasta_semi && !NE.FOOD_DB.rice && NE.FOOD_DB.kiwi && NE.FOOD_DB.peanut_butter && NE.FOOD_DB.peanut_butter.hidden && NE.FOOD_DB.oats.hidden && NE.FOOD_DB.mustard.hidden && NE.FOOD_DB.ketchup.hidden, 'Pasta & kiwi active; peanut butter, oats, mustard & ketchup hidden; no pasta_semi or rice');
  assert(NE.FOOD_DB.pasta.kcal === 354 && NE.FOOD_DB.pasta.p === 20 && NE.FOOD_DB.pasta.g === 63 && NE.FOOD_DB.pasta.l === 1.7 && NE.FOOD_DB.pasta.fib === 3.1, 'Barilla Protein+ exact label macros');
  assert(mealsJson.mealMeta && mealsJson.mealMeta.midi && mealsJson.mealMeta.collation && mealsJson.mealMeta.soir, 'meals.json has 3-prise mealMeta');
  assert(!mealsJson.mealMeta.collation.versions, 'Shaker has a single version (no versions selector)');
  assert(!mealsJson.mealMeta.collation.ensureFoods.includes('oats'), 'Shaker ensureFoods does not include oats');
  assert(!mealsJson.mealMeta.collation.ensureFoods.includes('peanut_butter'), 'Shaker ensureFoods does not include peanut_butter');
  assert(mealsJson.mealMeta.soir.ensureFoods.includes('kiwi'), 'Soir ensureFoods includes kiwi');
  assert(!mealsJson.mealMeta.midi.ensureFoods.includes('mustard') && !mealsJson.mealMeta.midi.ensureFoods.includes('ketchup'), 'Midi excludes mustard and ketchup');
  assert(!mealsJson.mealMeta.soir.ensureFoods.includes('mustard') && !mealsJson.mealMeta.soir.ensureFoods.includes('ketchup'), 'Soir excludes mustard and ketchup');
  assert(
    mealsJson.digestionGuide &&
      Array.isArray(mealsJson.digestionGuide.sections) &&
      mealsJson.digestionGuide.sections.some((s) => /pâtes/i.test(s.title)) &&
      !mealsJson.digestionGuide.sections.some((s) => /\briz\b/i.test(s.title)) &&
      !mealsJson.digestionGuide.sections.some((s) => /avoine/i.test(s.title)),
    'meals.json includes digestionGuide with pâtes and without riz/avoine'
  );
  assert(
    mealsJson.recipes &&
      Array.isArray(mealsJson.recipes.items) &&
      mealsJson.recipes.items.some((r) => /ninja speedi/i.test(r.gear)) &&
      mealsJson.recipes.items.some((r) => /blender/i.test(r.gear)) &&
      mealsJson.recipes.items.some((r) => /casserole/i.test(r.gear)),
    'meals.json includes recipes for Ninja Speedi, Blender & Casserole'
  );
  assert(
    mealsJson.dailySchedule &&
      Array.isArray(mealsJson.dailySchedule.slots) &&
      mealsJson.dailySchedule.slots.length === 4 &&
      mealsJson.dailySchedule.slots.some((s) => /matin/i.test(s.label)) &&
      mealsJson.dailySchedule.slots.some((s) => /soir/i.test(s.label) && /kiwi/i.test(s.detail)) &&
      mealsJson.recipes.items
        .filter((r) => ['midi', 'shaker', 'soir'].includes(r.id))
        .every((r) => Array.isArray(r.steps) && r.steps.length === 3),
    'meals.json includes 4-slot dailySchedule and simplified 3-step midi/shaker/soir recipes'
  );
  assert(
    coursesJson.shopRules &&
      Array.isArray(coursesJson.shopRules.epicerie) &&
      coursesJson.shopRules.epicerie.some((e) => e.id === 'pasta' && e.packSize === 400 && e.optional === true) &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'pasta_semi') &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'rice') &&
      coursesJson.shopRules.epicerie.some((e) => e.id === 'tomato_sauce' && e.fixed === true) &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'oats') &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'mustard') &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'ketchup') &&
      !coursesJson.shopRules.epicerie.some((e) => e.id === 'peanut_butter') &&
      coursesJson.shopRules.fresh.some((f) => f.id === 'salade' && f.fixed) &&
      coursesJson.shopRules.fresh.some((f) => f.id === 'kiwi' && f.unitWeightG === 75) &&
      coursesJson.shopRules.fresh.some((f) => f.id === 'citrons' && f.fixed) &&
      coursesJson.shopRules.fresh.some((f) => f.id === 'yaourt_nature' && f.fixed && /salade/i.test(f.need)) &&
      coursesJson.shopRules.complements.some((c) => c.id === 'psyllium') &&
      coursesJson.shopRules.complements.every((c) => !c.fromFood && typeof c.slot === 'string' && c.slot.length > 0 && typeof c.when === 'string' && c.when.length > 0 && typeof c.need === 'string' && c.need.length > 0) &&
      Array.isArray(coursesJson.shopRules.assaisonnements) &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'curcuma') &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'gingembre') &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'cumin') &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'herbes') &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'cannelle') &&
      coursesJson.shopRules.assaisonnements.some((a) => a.id === 'vinaigre') &&
      !coursesJson.shopRules.assaisonnements.some((a) => a.id === 'paprika_fume') &&
      !coursesJson.shopRules.assaisonnements.some((a) => a.id === 'laurier') &&
      coursesJson.shopRules.assaisonnements.length === 7,
    'courses.json keeps all complements outside food calculation with explicit slot/when/need timing, and maintains food & spice rules'
  );
  assert(splitJson.sessions && Array.isArray(splitJson.cycleKeys), 'split.json has sessions and cycleKeys');
  assert.deepStrictEqual(
    splitJson.cycleKeys,
    ['PUSH', null, 'PULL', null, 'LEGS', null],
    '6-day PPL cycleKeys (PUSH · Off · PULL · Off · LEGS · Off)'
  );
  assert.deepStrictEqual(
    Object.keys(splitJson.sessions),
    ['PUSH', 'PULL', 'LEGS'],
    '3 sessions (PUSH, PULL, LEGS)'
  );
  assert(
    splitJson.tech &&
      splitJson.tech.D &&
      splitJson.tech.D.k === 'D' &&
      splitJson.tech.D.N === 'Dropset' &&
      splitJson.tech.D.steps === 1,
    'split.json defines Dropset tech D (1 step)'
  );
  assert(
    splitJson.altExercises &&
      Array.isArray(splitJson.altExercises.forearms) &&
      splitJson.altExercises.forearms.length === 2 &&
      splitJson.altExercises.forearms[0].n === 'Wrist Curls haltères' &&
      splitJson.altExercises.forearms[1].n === 'Reverse Wrist Curls haltères' &&
      splitJson.altExercises.forearms.every(
        (x) =>
          x.sets === 2 &&
          x.rest === 60 &&
          x.tempo === '2-1-1' &&
          x.opt === true &&
          x.skipDeload === true
      ),
    'split.json defines alternating forearms finisher (Wrist Curls ⇄ Reverse Wrist Curls, 2 sets)'
  );
  const twoSetExercises = new Set([
    'Pec-Deck',
    'Extensions triceps corde poulie haute',
    'Rowing unilatéral machine',
    'Curl marteau',
    'Leg Extension',
    'Leg Curl'
  ]);
  ['PUSH', 'PULL', 'LEGS'].forEach((k) => {
    const sess = splitJson.sessions[k];
    assert(sess, `Missing session ${k}`);
    assert.strictEqual(
      sess.sub,
      '6 blocs · 16 séries + 1 dropset',
      `${k} sub should be 6 blocs · 16 séries + 1 dropset`
    );
    assert.strictEqual(sess.ex.length, 7, `${k} exercise count (6 blocs + 1 alternating forearms finisher)`);
    assert.deepStrictEqual(sess.ex[6], { altKey: 'forearms' }, `${k} ends with alternating forearms finisher`);
    let totalSets = 0;
    let dropsetCount = 0;
    sess.ex.slice(0, 6).forEach((x) => {
      const expectedSets = twoSetExercises.has(x.n) ? 2 : 3;
      assert.strictEqual(x.sets, expectedSets, `${k} ${x.n}: expected ${expectedSets} sets`);
      const expectedTempo = x.poly ? '2-0-X' : '2-1-1';
      assert.strictEqual(x.tempo, expectedTempo, `${k} ${x.n}: expected tempo ${expectedTempo}`);
      const isHeavyLowerPoly = x.n === 'Presse à cuisses' || x.n === 'Soulevé de terre roumain';
      const isShortIso = x.m === 'Mollets';
      const expectedRest = isHeavyLowerPoly ? 150 : x.poly ? 120 : isShortIso ? 60 : 90;
      assert.strictEqual(x.rest, expectedRest, `${k} ${x.n}: expected ${expectedRest}s rest`);
      if (x.tech) {
        assert.strictEqual(x.tech, 'D', `${k} ${x.n}: expected tech D`);
        dropsetCount++;
      }
      totalSets += x.sets;
    });
    assert.strictEqual(totalSets, 16, `${k} should have 16 main sets, got ${totalSets}`);
    assert.strictEqual(dropsetCount, 1, `${k} should have 1 dropset, got ${dropsetCount}`);
  });
  assert(
    splitJson.sessions.PUSH.ex[0].n === 'Développé incliné' &&
      splitJson.sessions.PUSH.ex[0].defaultKg === 60 &&
      splitJson.sessions.PUSH.ex[1].n === 'Développé couché' &&
      splitJson.sessions.PUSH.ex[1].defaultKg === 60 &&
      splitJson.sessions.PUSH.ex[2].n === 'Pec-Deck' &&
      splitJson.sessions.PUSH.ex[2].sets === 2 &&
      splitJson.sessions.PUSH.ex[2].defaultKg === 45 &&
      splitJson.sessions.PUSH.ex[3].n === 'Élévations latérales haltères' &&
      splitJson.sessions.PUSH.ex[3].tech === 'D' &&
      splitJson.sessions.PUSH.ex[4].n === 'Barre au front haltères' &&
      splitJson.sessions.PUSH.ex[4].defaultKg === 12 &&
      splitJson.sessions.PUSH.ex[5].n === 'Extensions triceps corde poulie haute' &&
      splitJson.sessions.PUSH.ex[5].sets === 2 &&
      splitJson.sessions.PUSH.ex[5].defaultKg === 25,
    'PUSH matches PPL spec (6 blocs · 16 séries + dropset Élév. latérales + finisher Avant-bras 2s)'
  );
  assert(
    splitJson.sessions.PULL.ex[0].n === 'Tirage vertical prise neutre' &&
      splitJson.sessions.PULL.ex[0].defaultKg === 70 &&
      splitJson.sessions.PULL.ex[1].n === 'Rowing large' &&
      splitJson.sessions.PULL.ex[1].defaultKg === 60 &&
      splitJson.sessions.PULL.ex[2].n === 'Rowing unilatéral machine' &&
      splitJson.sessions.PULL.ex[2].sets === 2 &&
      splitJson.sessions.PULL.ex[2].poly === true &&
      splitJson.sessions.PULL.ex[3].n === 'Face Pull poulie haute corde' &&
      splitJson.sessions.PULL.ex[3].tech === 'D' &&
      splitJson.sessions.PULL.ex[4].n === 'Curl poulie basse barre EZ' &&
      splitJson.sessions.PULL.ex[4].defaultKg === 17 &&
      splitJson.sessions.PULL.ex[5].n === 'Curl marteau' &&
      splitJson.sessions.PULL.ex[5].sets === 2 &&
      splitJson.sessions.PULL.ex[5].defaultKg === 19,
    'PULL matches PPL spec (6 blocs · 16 séries + dropset Face Pull + finisher Avant-bras 2s)'
  );
  assert(
    splitJson.sessions.LEGS.ex[0].n === 'Presse à cuisses' &&
      splitJson.sessions.LEGS.ex[0].defaultKg === 140 &&
      splitJson.sessions.LEGS.ex[0].stepKg === 5 &&
      splitJson.sessions.LEGS.ex[1].n === 'Soulevé de terre roumain' &&
      splitJson.sessions.LEGS.ex[1].rir === 'RIR 2 strict' &&
      splitJson.sessions.LEGS.ex[1].defaultKg === 60 &&
      splitJson.sessions.LEGS.ex[1].stepKg === 5 &&
      splitJson.sessions.LEGS.ex[2].n === 'Leg Extension' &&
      splitJson.sessions.LEGS.ex[2].sets === 2 &&
      splitJson.sessions.LEGS.ex[2].defaultKg === 50 &&
      splitJson.sessions.LEGS.ex[3].n === 'Leg Curl' &&
      splitJson.sessions.LEGS.ex[3].sets === 2 &&
      splitJson.sessions.LEGS.ex[3].defaultKg === 55 &&
      splitJson.sessions.LEGS.ex[4].n === 'Step-up haltères' &&
      splitJson.sessions.LEGS.ex[4].poly === true &&
      splitJson.sessions.LEGS.ex[5].n === 'Mollets debout' &&
      splitJson.sessions.LEGS.ex[5].defaultKg === 40 &&
      splitJson.sessions.LEGS.ex[5].tech === 'D',
    'LEGS matches PPL spec (6 blocs · 16 séries incl. Step-up + dropset Mollets + finisher Avant-bras 2s)'
  );
  assert.strictEqual(splitJson.recovery.length, 2, '2 alternating OFF-day Posture routines (~14 min)');
  assert.strictEqual(splitJson.recoveryDuration, '~14 min', 'recoveryDuration is ~14 min');
  splitJson.recovery.forEach((routine, idx) => {
    assert.strictEqual(routine.length, 6, `Posture routine ${idx + 1} has 6 items`);
    assert(
      /pectoraux/i.test(routine[0].n) &&
        /psoas/i.test(routine[1].n) &&
        /levé de bassin/i.test(routine[2].n) &&
        /^2\s*×\s*12–15\s*reps/.test(routine[2].d) &&
        /bassin rétroversé/i.test(routine[2].d) &&
        /anaconda/i.test(routine[4].n) &&
        /bird dog/i.test(routine[5].n) &&
        /bras et jambe opposés/i.test(routine[5].d),
      `Posture routine ${idx + 1} covers common posture items`
    );
  });
  assert(
    /planche/i.test(splitJson.recovery[0][3].n) &&
      /^2\s*×\s*45–60\s*s/.test(splitJson.recovery[0][3].d) &&
      /alternance/i.test(splitJson.recovery[0][3].tag) &&
      /planche latérale/i.test(splitJson.recovery[1][3].n) &&
      /^2\s*×\s*30\s*s\s*\/\s*côté/.test(splitJson.recovery[1][3].d) &&
      /alternance/i.test(splitJson.recovery[1][3].tag),
    'OFF-day routines alternate Gainage planche and Planche latérale'
  );
  const mealsText = JSON.stringify({ recipes: mealsJson.recipes, digestionGuide: mealsJson.digestionGuide });
  assert(!/\briz\b/i.test(mealsText), 'meals.json recipes & digestionGuide must not mention riz');
  assert(!/avoine/i.test(mealsText), 'meals.json recipes & digestionGuide must not mention avoine');
  assert(!/ketchup/i.test(mealsText), 'meals.json recipes & digestionGuide must not mention ketchup');
  assert(!/cacahu|beurre/i.test(mealsText), 'meals.json recipes & digestionGuide must not mention beurre de cacahuète');
  assert(/vinaigrette méditerranéenne/i.test(mealsText), 'meals.json recipes & digestionGuide include vinaigrette méditerranéenne');
  const yogurtIdx = mealsJson.recipes.items.findIndex((r) => r.id === 'sauce_yaourt');
  const yogurtSauce = mealsJson.recipes.items[yogurtIdx];
  assert(
    yogurtSauce &&
      /yaourt/i.test(yogurtSauce.title) &&
      /salade/i.test(yogurtSauce.sub) &&
      /salade/i.test(yogurtSauce.steps.join(' ')) &&
      yogurtSauce.ingredients.some((i) => /yaourt nature.*fromage blanc/i.test(i)) &&
      yogurtSauce.ingredients.some((i) => /moutarde/i.test(i)) &&
      yogurtSauce.ingredients.some((i) => /citron/i.test(i)) &&
      yogurtSauce.ingredients.some((i) => /ciboulette/i.test(i)),
    'meals.json recipes include sauce au yaourt citronnée et herbes for salade'
  );
  const tomatoIdx = mealsJson.recipes.items.findIndex((r) => r.id === 'sauce_tomate');
  const tomatoSauce = mealsJson.recipes.items[tomatoIdx];
  assert(
    tomatoSauce &&
      tomatoIdx === yogurtIdx + 1 &&
      /tomate/i.test(tomatoSauce.title) &&
      tomatoSauce.ingredients.some((i) => /tomate nature/i.test(i)) &&
      tomatoSauce.ingredients.some((i) => /origan|thym|basilic/i.test(i)) &&
      Array.isArray(tomatoSauce.steps) &&
      tomatoSauce.steps.length === 3,
    'meals.json recipes include sauce_tomate right after sauce_yaourt with 3 steps'
  );
  const vinIdx = mealsJson.recipes.items.findIndex((r) => r.id === 'sauce_vinaigrette');
  const vinSauce = mealsJson.recipes.items[vinIdx];
  assert(
    vinSauce &&
      vinIdx === tomatoIdx + 1 &&
      vinSauce.num === '6' &&
      /vinaigrette/i.test(vinSauce.title) &&
      vinSauce.ingredients.some((i) => /huile d’olive/i.test(i)) &&
      Array.isArray(vinSauce.steps) &&
      vinSauce.steps.length === 3,
    'meals.json recipes include sauce_vinaigrette (#6) right after sauce_tomate with 3 steps'
  );
  assert(
    /sauce au yaourt citronnée et herbes/i.test(JSON.stringify(mealsJson.digestionGuide)),
    'meals.json digestionGuide includes sauce au yaourt citronnée et herbes'
  );
  assert(
    /sauce tomate nature aux herbes/i.test(JSON.stringify(mealsJson.digestionGuide)),
    'meals.json digestionGuide includes sauce tomate nature aux herbes'
  );
  assert(
    mealsJson.recipes.items.some((r) => /Ninja Speedi/i.test(r.gear) && /Casserole/i.test(r.gear)),
    'meals.json recipes cover Ninja Speedi + Casserole'
  );
  {
    const midiRec = mealsJson.recipes.items.find((r) => r.id === 'midi');
    const soirRec = mealsJson.recipes.items.find((r) => r.id === 'soir');
    assert(midiRec && !/poivron/i.test(JSON.stringify(midiRec)), 'Midi pasta recipe must not include poivrons');
    assert(soirRec && /salade/i.test(JSON.stringify(soirRec)) && /poivron/i.test(JSON.stringify(soirRec)), 'Soir recipe pairs poivrons with salade');
  }
  console.log('5 JSON sources + 6-day 3-session PPL split.json (6 blocs, 16 séries + 1 dropset, alternance Avant-bras 2s, 6-item Posture OFF) + healthy recipes verified OK');

  // Vérification exacte du plan par défaut (1993 kcal aliments pesés + ~107 kcal marge sauces = 2100 kcal · P 157 g · G 145 g · L 85 g · Fibres 22 g) :
  // - Midi (677 kcal + ~40 kcal sauce tomate) : 150 g poulet, 90 g pâtes Barilla Protein+, 20 g huile (zéro poivron)
  // - Shaker (459 kcal) : 30 g whey, 5 g créatine, 100 g fruits rouges, 120 g banane, 30 g noix
  // - Soir (857 kcal + salade/sauce) : 170 g œufs, 150 g poulet, 150 g patate douce, salade verte + 150 g poivrons, 20 g huile, 150 g kiwis (2 kiwis)
  assert.deepStrictEqual(NE.RULE_CONFIG.cutFoodCaps, rulesJson.cutFoodCaps);
  const foodBudget = Math.max(NE.RULE_CONFIG.kcalMin, NE.RULE_CONFIG.defaultKcal - (NE.RULE_CONFIG.sauceReserveKcal || 0));
  assert.strictEqual(foodBudget, 2000, 'default food budget leaves 100 kcal for sauces');
  const plansDefault = ['ON', 'OFF'].map((dt) => {
    const pl = NE.buildMealPlan({ ...NE.DEFAULT_PROFILE }, dt, { overrideKcal: foodBudget });
    assert.strictEqual(pl.meals.length, 3, `${dt}: expected 3 prises (2 meals + shaker)`);
    const midi = pl.meals.find((m) => m.id === 'midi');
    const collation = pl.meals.find((m) => m.id === 'collation');
    const soir = pl.meals.find((m) => m.id === 'soir');
    assert(!midi.items.some((i) => i.f === 'eggs'), `${dt}: eggs should not be in midi`);
    assert(soir.items.some((i) => i.f === 'eggs' && i.g === 170), `${dt}: eggs (170g) should be in soir`);
    assert(!midi.items.some((i) => i.f === 'veggies'), `${dt}: poivrons should not be in midi`);
    assert(soir.items.some((i) => i.f === 'veggies' && i.g === 150), `${dt}: poivrons (150g) should be in soir`);
    assert(!midi.items.some((i) => i.f === 'kiwi'), `${dt}: kiwi should not be in midi`);
    assert(!collation.items.some((i) => i.f === 'kiwi'), `${dt}: kiwi should not be in shaker`);
    assert(soir.items.some((i) => i.f === 'kiwi' && i.g === 150), `${dt}: kiwi (150g = 2 kiwis) should be in soir`);
    assert(midi.items.some((i) => i.f === 'chicken' && i.g === 150), `${dt}: chicken (150g) should be in midi`);
    assert(soir.items.some((i) => i.f === 'chicken' && i.g === 150), `${dt}: chicken (150g) should be in soir`);
    assert(collation.items.some((i) => i.f === 'whey' && i.g === 30), `${dt}: whey (30g) should be in shaker`);
    assert(!collation.items.some((i) => i.f === 'peanut_butter'), `${dt}: peanut_butter should not be in shaker`);
    assert.strictEqual(Math.round(pl.totals.kcal), 1993, `${dt}: kcal ${Math.round(pl.totals.kcal)} !== 1993`);
    assert.strictEqual(Math.round(pl.totals.p), 157, `${dt}: protein ${Math.round(pl.totals.p)} !== 157`);
    assert.strictEqual(Math.round(pl.totals.g), 145, `${dt}: carbs ${Math.round(pl.totals.g)} !== 145`);
    assert.strictEqual(Math.round(pl.totals.l), 85, `${dt}: fat ${Math.round(pl.totals.l)} !== 85`);
    assert.strictEqual(Math.round(pl.totals.fib), 22, `${dt}: fiber ${Math.round(pl.totals.fib)} !== 22`);
    assert.strictEqual(pl.quantities.oilMidiG, 20, `${dt}: oilMidi !== 20g`);
    assert.strictEqual(pl.quantities.oilSoirG, 20, `${dt}: oilSoir !== 20g`);
    assert.strictEqual(pl.quantities.mustardMidiG, 0, `${dt}: mustardMidi !== 0g`);
    assert.strictEqual(pl.quantities.ketchupMidiG, 0, `${dt}: ketchupMidi !== 0g`);
    assert.strictEqual(pl.quantities.mustardSoirG, 0, `${dt}: mustardSoir !== 0g`);
    assert.strictEqual(pl.quantities.ketchupSoirG, 0, `${dt}: ketchupSoir !== 0g`);
    assert(!midi.items.some((i) => i.f === 'mustard'), `${dt}: mustard should not be in midi`);
    assert(!soir.items.some((i) => i.f === 'mustard'), `${dt}: mustard should not be in soir`);
    assert(!midi.items.some((i) => i.f === 'ketchup'), `${dt}: ketchup should not be in midi`);
    assert(!soir.items.some((i) => i.f === 'ketchup'), `${dt}: ketchup should not be in soir`);
    assert(!midi.items.some((i) => i.f === 'tomato_sauce'), `${dt}: tomato_sauce should not be in midi`);
    assert.strictEqual(pl.quantities.grainId, 'pasta', `${dt}: default grainId !== pasta`);
    assert.strictEqual(pl.quantities.pastaG, 90, `${dt}: pasta ${pl.quantities.pastaG}g !== 90g`);
    assert.strictEqual(pl.quantities.sweetPotatoG, 150, `${dt}: sweet_potato ${pl.quantities.sweetPotatoG}g !== 150g`);
    assert.strictEqual(pl.quantities.kiwiSoirG, 150, `${dt}: kiwiSoir ${pl.quantities.kiwiSoirG}g !== 150g`);
    assert(pl.quantities.veggiesMidiG === 0 && pl.quantities.veggiesSoirG === 150, `${dt}: veggies should be 0g midi / 150g soir`);
    assert.strictEqual(pl.quantities.oatsG, 0, `${dt}: 0 oats`);
    assert.strictEqual(pl.quantities.peanutButterG, 0, `${dt}: 0 peanut butter`);
    assert.strictEqual(pl.quantities.bananaG, 120, `${dt}: 1 banana (120g)`);
    assert.strictEqual(pl.quantities.walnutsG, 30, `${dt}: 30g walnuts`);
    return pl;
  });

  const sig = (meal) => meal.items.map((i) => `${i.f}:${i.g}`).join(',');
  ['midi', 'collation', 'soir'].forEach((id) => {
    assert.strictEqual(
      sig(plansDefault[0].meals.find((m) => m.id === id)),
      sig(plansDefault[1].meals.find((m) => m.id === id)),
      `default ON & OFF ${id} must be identical`
    );
  });
  console.log('Exact default plan (1993 kcal + ~107 kcal sauces = 2100 kcal · 157P / 145G / 85L · 22g fib) verified OK');
}

