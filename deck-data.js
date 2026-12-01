/* SibolTrack pitch deck: every number on the slides, with its source. Slides read them through [data-k].
   Never type a figure into index.html: add it here with a src, then bind it.
   Sources follow the concept paper's numbering (Submission/SibolTrack - Concept Paper (AIC-R4B-014).pdf). */
window.DECK = (function () {
  'use strict';
  const D = {
    meta: { mainSlides: 14, slotSeconds: 600, timerAmber: 480, timerRed: 570,
      src: 'DICT AIC 2026 mechanics: 8-10 min per team including the POC demo and Q&A' },

    coa: { certified: 85, measured: 52.2, sites: 940, alive: 52, lost: 33, allowed: 15,
      src: '[1] COA Performance Audit Report on the National Greening Program (PAO-2019-01), 2019: untenured sites issued Certificates of Site Development (>=85% survival) averaged 52.2% survival across 940 sites by 2018' },

    why: { rural4g: 60, gpsHigh: 6.7, gpsLow: 4.5, grid: 4, haPerRanger: 6063, rangerBenchLow: 500, rangerBenchHigh: 1000,
      src: '[6] Opensignal 2019 (MIMAROPA rural 4G below 60%); [7] Forestry (Oxford Academic), phone GNSS 4.5-6.7 m under canopy; [8] PENRO Marinduque, Brgy. Lupac planting 4 m x 4 m (Jun 2026); [9] Eco-Business, ~6,063 ha per ranger in MIMAROPA' },

    office: { survival: 80.3, pm: 1.2, n: 3132, src: 'Demo data, dashboard screen D2 (Wilson 90% interval over the validated ledger)' },

    tiers: { tapSecs: 12, snapSecs: 18, snapPct: 20, fullLow: 60, fullHigh: 90, auditPct: 3, avgSecs: 17,
      walkLow: 4, walkHigh: 10, findLow: 3, findHigh: 15, betweenLow: 7, betweenHigh: 25, perTreeLow: 25, perTreeHigh: 40, plotHoursLow: 4, plotHoursHigh: 5, workShare: 0.8, perDayLow: 300, perDayHigh: 550,
      src: 'Model, to be checked with the Plan 09 stopwatch pilot. At the tree: feature plan v1 (27 Nov 2026) section 3.4 tier times, ~17 s on the tier mix. Between trees: walking 4 m (the PENRO 4 x 4 m grid) at 0.4-1 m/s, flat to steep brushy slope = 4-10 s; finding a small seedling, clear ground to tall grass = 3-15 s. Per tree all in: 17 + 4 + 3 to 17 + 10 + 15 = ~25-40 s. A field day: 4-5 h in the plot after travel, 80% of it working (breaks, GPS warm-up, re-checks): 4 h x 0.8 / 40 s = ~290 and 5 h x 0.8 / 25 s = ~580, shown as ~300-550 trees per officer per day' },

    planting: { boxHa: 1.09, recordedHa: 1.05, seedlings: 625, lines: 25, boxSide: 25, spacing: 4, errLow: 2, errHigh: 6, gpsSecs: 10, aiSeen: 23, aiOf: 25,
      src: 'DEMO DATA, not field results: plot DEMO-BOA-D1 in the dashboard seed (625 recorded seedlings in 25 lines, outline 1.05 ha, GPS +/-2-6 m); the 25 x 25 box at 4 m assumes 1.09 ha. "~23 of 25" is an example of the AI line count: a preliminary estimate checked on the walk, it never changes official figures' },

    ngp: { spendB: 47.22, from: 2011, to: 2019, src: '[1] COA 2019: the NGP absorbed about PHP 47.22 billion in 2011-2019' },

    cost: { mbPerVisit: 0.57, mbFilmAll: 4.7, demoGB: 0.71, demoTrees: 1250, freeGB: 1, penroGBYr: 712, aiPer1000: 0.21,
      src: 'Feature plan v1 section 6 (model estimates; AI figure is Haiku 5.5, the pilot plan)' },

    team: { name: 'Agent 007', members: ['Robert Maestro Jr.', 'Raffy Francisco', 'Joshua Ramos', 'Johnpaul Auguis', 'Cresencio Basilan'],
      src: 'Team roster as of 27 Nov 2026' },
  };

  D.get = function (path) {
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), D);
  };

  /* self-check: the slides must never show numbers that contradict each other */
  D.verify = function () {
    const e = [];
    const c = D.coa;
    if (c.alive + c.lost + c.allowed !== 100) e.push('coa: alive + lost + allowed must be 100 seedlings');
    if (c.alive + c.lost !== c.certified) e.push('coa: alive + lost must equal the certified 85');
    if (Math.round(c.measured) !== c.alive) e.push('coa: the 52 dots must round the measured 52.2%');
    const t = D.tiers;
    if (!(t.tapSecs < t.snapSecs && t.snapSecs < t.fullLow && t.fullLow < t.fullHigh)) e.push('tiers: times must rise tap < snap < full');
    if (!(t.avgSecs > t.tapSecs && t.avgSecs < t.snapSecs)) e.push('tiers: the average must sit between tap and snap');
    if (t.walkLow + t.findLow !== t.betweenLow || t.walkHigh + t.findHigh !== t.betweenHigh) e.push('tiers: between-trees time must be walk + find');
    if (Math.abs(t.avgSecs + t.walkLow + t.findLow - t.perTreeLow) > 2 || Math.abs(t.avgSecs + t.walkHigh + t.findHigh - t.perTreeHigh) > 3) e.push('tiers: per-tree range must be capture + walk + find');
    const dayLo = t.plotHoursLow * 3600 * t.workShare / t.perTreeHigh, dayHi = t.plotHoursHigh * 3600 * t.workShare / t.perTreeLow;
    if (Math.abs(dayLo - t.perDayLow) / dayLo > 0.1 || Math.abs(dayHi - t.perDayHigh) / dayHi > 0.1) e.push('tiers: trees per day must follow from plot hours and per-tree time');
    if (D.meta.timerAmber >= D.meta.timerRed || D.meta.timerRed >= D.meta.slotSeconds) e.push('meta: timer zones out of order');
    const g = D.planting;
    if (!(g.recordedHa < g.boxHa)) e.push('planting: the recorded hectares must be below the assumed box');
    if (!(g.errLow < g.errHigh) || g.aiSeen > g.aiOf) e.push('planting: GPS range or AI line count out of order');
    if (D.team.members.length !== 5) e.push('team: the event requires 5 members');
    for (const [k, v] of Object.entries(D)) if (v && typeof v === 'object' && !Array.isArray(v) && !v.src) e.push(`${k}: missing src`);
    return e;
  };
  return D;
})();
