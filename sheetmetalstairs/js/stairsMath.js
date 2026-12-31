/* ============================================================================
 * stairsMath.js — DALMAFENCE Sheet Metal Stairs Parametric Engineering Engine
 * Derived from SolidWorks master (skale aut dalmafence.SLDPRT):
 *   - Exact L-Profile Stringers (1× 90° bend: 300 mm web + 80 mm bottom flange)
 *   - Exact 2-Bend Folded Treads (front 50 mm lip + 20 mm return + main tread)
 *   - DIN 18065 / HRN & EN ISO 14122-3 Multi-Objective Stair Standard Solver
 *     with automatic "Zlatna sredina" (Golden Middle) compromise on tight/long terrain!
 *   - Exact zero-gap going math: when upper floor is top step, G = X / (N - 1)
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_M3 = 7850;
  const RAD2DEG = 180 / Math.PI;

  // Building Code Standards (DIN 18065 / HRN residential vs EN ISO 14122-3 industrial)
  const STANDARDS = {
    din18065: {
      id: 'din18065',
      labelHr: 'DIN 18065 / HRN (Stambene i glavne skale)',
      rMin: 140, rPrefMin: 165, rPrefMax: 190, rMax: 200, rTarget: 178,
      gMin: 230, gPrefMin: 260, gPrefMax: 300, gMax: 320, gTarget: 280,
      bMin: 600, bMax: 650, bTarget: 630,
      aMin: 25, aMax: 41,
      safetyTarget: 460,  // R + G ≈ 460 mm
      comfortTarget: 120, // G - R ≈ 120 mm
    },
    iso14122: {
      id: 'iso14122',
      labelHr: 'EN ISO 14122-3 (Industrijske / tehničke skale)',
      rMin: 140, rPrefMin: 160, rPrefMax: 200, rMax: 210, rTarget: 185,
      gMin: 210, gPrefMin: 230, gPrefMax: 310, gMax: 330, gTarget: 260,
      bMin: 600, bMax: 660, bTarget: 630,
      aMin: 28, aMax: 45,
      safetyTarget: 455,
      comfortTarget: 95,
    },
  };

  const CAD_PRESETS = {
    single_line: { labelHr: '1 linija (ravna)', wallSide: 'left',  pts: [[-2100, 0], [2100, 0]] },
    l_90:        { labelHr: 'L-90° (zid)',       wallSide: 'right', pts: [[-1400, 1100], [-1400, -1100], [1800, -1100]] },
    u_180:       { labelHr: 'U-180° (zid)',      wallSide: 'left',  pts: [[-1500, 1100], [1500, 1100], [1500, -1100], [-1500, -1100]] },
    z_shape:     { labelHr: 'Z-oblik (2× 90°)',  wallSide: 'right', pts: [[-1100, 1500], [-1100, -200], [900, -200], [900, -1800]] },
    angle_45:    { labelHr: '2× 45° zaokret',    wallSide: 'right', pts: [[-1600, 1100], [-1600, -200], [-300, -1500], [1500, -1500]] },
  };

  const TUBE_PROFILES = {
    '100x100': { id: '100x100', w: 100, h: 100, label: '100×100 mm' },
    '120x120': { id: '120x120', w: 120, h: 120, label: '120×120 mm' },
    '140x140': { id: '140x140', w: 140, h: 140, label: '140×140 mm' },
    '160x100': { id: '160x100', w: 100, h: 160, label: '160×100 mm' },
    '180x100': { id: '180x100', w: 100, h: 180, label: '180×100 mm' },
    '200x100': { id: '200x100', w: 100, h: 200, label: '200×100 mm' },
  };

  const DEFAULT_CONFIG = {
    standard: 'din18065',         // 'din18065' | 'iso14122'
    structureType: 'side_l',      // 'side_l' (Bočne L-obrazine) | 'central_tube' (Središnja cijev + isti stupići + U-lim)
    tubeProfile: '140x140',       // RHS/SHS profile used for BOTH central spine & vertical risers!
    spineClearanceMm: 60,         // Vertical clearance below tread top plate (60 mm -> clean air gap below 50 mm rear lip, ZERO tread notch!)
    shape: 'straight',            // 'straight' | 'l_shaped' | 'u_shaped' | 'custom_cad'
    turnStyle: 'winders',         // 'winders' (Trokut skale) | 'platform' (Ravni podest)
    flipLR: false,
    cadWallSide: 'left',          // 'left' | 'right' (default side for newly drawn wall lines)
    cadSegSides: [],              // Per-segment side override ['left' | 'right', ...] so EVERY line can independently be Vanjska or Unutarnja!
    cadWallPts: [[-2100, 0], [2100, 0]],
    useUpperFloorAsTopStep: true, // Upper floor = last step => treads = rises - 1, G = X / (N - 1)
    topSlabThickness: 220,        // Top concrete slab thickness (mm)

    // Primary Straight Dimensions (SolidWorks master defaults)
    totalHeight: 2918,            // Y (mm)
    totalRun: 4542,               // X (mm)
    totalWidth: 1000,             // W (mm)

    // L-Shaped / U-Shaped Plan Dimensions & Flight Distribution
    planLengthA: 3600,            // A (mm)
    planDepthB: 2600,             // B (mm)
    uGap: 140,                    // Well gap in U-shaped stair (mm)
    flightDistMode: 'auto',       // 'auto' | 'manual'
    lowerFlightTreads: 6,
    upperFlightTreads: 9,

    // Step count mode (Straight) — fully automatic by DIN 18065 / ISO 14122-3 standards
    stepCountMode: 'auto',        // 'auto' (Zlatna sredina po standardu) | 'manual'
    manualRises: 17,
    treadNosing: 0,               // Optional tread overlap / prepust (0..40 mm)

    // Sheet Metal & L-Profile Stringer (SolidWorks master)
    thickness: 4,                 // 4 | 5 | 6 mm
    sheetMaterial: 'black_steel', // 'black_steel' (S235/S355, O2) | 'galvanized_sheet' (DX51D 4 mm only, N2)
    autoBendRadius: true,         // R_in = 1.0 * t -> R_out = 2.0 * t (8 mm outer for 4 mm sheet!)
    bendRadius: 4.0,              // Inner bend radius (mm)
    kFactor: 0.50,
    reliefRatio: 0.50,
    stringerThroat: 20,           // Bottom clearance from step lowest corner to bottom L-flange (default 20 mm = 2 cm!)
    removeBottomNoseLeft: false,  // false = full sloped nose to floor (default); true = vertical Step-1 cut on Left L
    removeBottomNoseRight: false, // false = full sloped nose to floor (default); true = vertical Step-1 cut on Right L
    stringerHeight: 214,          // Auto-computed from step geometry + stringerThroat + t
    stringerFlange: 80,           // L-profile bottom inward flange (mm)
    stepFrontLip: 50,             // Folded tread front lip (mm)
    stepReturnLip: 20,            // Folded tread lower return (mm)

    // Tab & Slot & Modular Splitting
    tabCount: 2,
    tabLength: 30,
    tabChamfer: 1.5,              // 1.5 mm x 45° lead-in chamfer on outer tab corners!
    tabEdgeOffset: 20,
    tabClearance: 0.20,           // +0.20 mm clearance on EVERY side of the slot (30.4 x 4.4 mm for t=4)
    tabWeldPocket: 1.0,           // Tab depth = t - 1.0 mm (3.0 mm for 4 mm sheet -> 1 mm outer weld pocket!)
    enableSplit: true,
    maxSegmentLen: 1980,
    mountingHoleDia: 13.0,
    cornerFillet: 10.0,

    // Finish & Options
    treadSurface: 'smooth',
    railing: 'none',
    finish: 'ral9005',

    // Nesting & DXF
    sheetFormat: 'auto',
    partSpacing: 8,
    sheetMargin: 10,
    dxfLayerMode: 'cypcut2',
  };

  const FINISH_CATALOG = {
    raw:        { labelHr: 'Sirovi čelik (S235/S355)',             color: 0x5c646c, metalness: 0.82, roughness: 0.44, kind: 'raw',    eurPerM2: 0 },
    galvanized: { labelHr: 'Vruće cinčanje (HDG)',                 color: 0xc2cbd2, metalness: 0.84, roughness: 0.34, kind: 'galv',   eurPerM2: 24 },
    ral9005:    { labelHr: 'Plastifikacija RAL 9005 Crna mat',     color: 0x111317, metalness: 0.06, roughness: 0.84, kind: 'powder', eurPerM2: 28 },
    ral7016:    { labelHr: 'Plastifikacija RAL 7016 Antracit mat', color: 0x313b44, metalness: 0.07, roughness: 0.82, kind: 'powder', eurPerM2: 28 },
    ral8019:    { labelHr: 'Plastifikacija RAL 8019 Bronca mat',   color: 0x46352c, metalness: 0.08, roughness: 0.82, kind: 'powder', eurPerM2: 28 },
    ral9006:    { labelHr: 'Plastifikacija RAL 9006 Aluminij mat', color: 0xa4aaaf, metalness: 0.68, roughness: 0.46, kind: 'powder', eurPerM2: 30 },
    ral7035:    { labelHr: 'Plastifikacija RAL 7035 Siva mat',     color: 0xc5cbc7, metalness: 0.04, roughness: 0.84, kind: 'powder', eurPerM2: 28 },
    ral9003:    { labelHr: 'Plastifikacija RAL 9003 Bijela mat',   color: 0xededeb, metalness: 0.03, roughness: 0.82, kind: 'powder', eurPerM2: 30 },
  };

  const DEFAULT_ADMIN_PRICING = {
    steelEurPerKg: 1.65,         // €/kg crni čelični lim S235/S355 (bruto table)
    galvSteelEurPerKg: 1.95,     // €/kg pocinčani lim DX51D (4 mm)
    laserEurPerM4mm: 1.45,       // €/m 3 kW fiber-laser kisik O2 na 4 mm (skalira za 5 / 6 mm)
    laserN2SurchargePct: 32,     // % doplata na €/m kad se 4 mm pocinčani lim reže dušikom (N2)
    pierceEur: 0.08,             // €/proboj
    engraveEurPerM: 0.45,        // €/m graviranje oznaka/savijanja
    laserVendorSetupFee: 0,      // € fiksna priprema/program kooperanta
    laserVendorHourlyCost: 55,   // €/h interni trošak 3 kW fiber lasera s kisikom O2 (stroj+struja+O2+operater)
    laserVendorN2GasEurH: 22,    // €/h dodatni trošak visokotlačnog dušika N2 (14–16 bar)
    laserVendorVatPct: 25,       // % PDV koji kooperant (d.o.o.) zaračunava na fakturi
    bendEurBase: 1.40,           // €/savijanje na 4 mm (skalira +28% za 5–6 mm)
    marginPct: 65,               // % marža na direktne troškove (1.65x -> ista prodajna razina uz 0% PDV!)
    vatPct: 0,                   // % naš PDV (0% = izvan sustava PDV-a)
  };

  const SHEET_FORMATS = [
    { id: '2000x1000', label: '2000 × 1000 mm (Mali format)',    w: 2000, h: 1000 },
    { id: '2500x1250', label: '2500 × 1250 mm (Srednji format)', w: 2500, h: 1250 },
    { id: '3000x1500', label: '3000 × 1500 mm (Veliki format)',  w: 3000, h: 1500 },
  ];

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, dec = 2) { const p = Math.pow(10, dec); return Math.round(v * p) / p; }

  /* ==================== DIN 18065 / HRN + GOLDEN MIDDLE SOLVER ==================== */
  function evaluateStepCandidate(R, G, std) {
    const blondel = 2 * R + G;
    const safety = R + G;
    const comfort = G - R;
    const angleDeg = Math.atan2(R, G) * RAD2DEG;

    const rStrict = R >= std.rPrefMin && R <= std.rPrefMax;
    const gStrict = G >= std.gPrefMin && G <= std.gPrefMax;
    const bStrict = blondel >= std.bMin && blondel <= std.bMax;
    const aStrict = angleDeg >= std.aMin && angleDeg <= std.aMax;

    const rAllowed = R >= std.rMin && R <= std.rMax;
    const gAllowed = G >= std.gMin && G <= std.gMax;

    const isStrictCompliant = rStrict && gStrict && bStrict && aStrict;
    const isStandardCompliant = rAllowed && gAllowed && bStrict && aStrict;

    // Smooth multi-objective ergonomic cost (finds exact DIN ideal when possible,
    // and optimal balanced "Zlatna sredina" when terrain X/Y prevents strict compliance!)
    let penalty = 0;

    // Heavy penalties outside legal/ergonomic limits (steeply rising so neither R nor G collapses!)
    if (R < std.rMin) penalty += Math.pow(std.rMin - R, 2) * 1.4;
    else if (R > std.rMax) penalty += Math.pow(R - std.rMax, 2) * 1.6;
    else if (R < std.rPrefMin) penalty += (std.rPrefMin - R) * 6;
    else if (R > std.rPrefMax) penalty += (R - std.rPrefMax) * 8;

    if (G < std.gMin) penalty += Math.pow(std.gMin - G, 2) * 1.3;
    else if (G > std.gMax) penalty += Math.pow(G - std.gMax, 2) * 0.9;
    else if (G < std.gPrefMin) penalty += (std.gPrefMin - G) * 5;
    else if (G > std.gPrefMax) penalty += (G - std.gPrefMax) * 3.5;

    if (blondel < std.bMin) penalty += Math.pow(std.bMin - blondel, 2) * 0.8;
    else if (blondel > std.bMax) penalty += Math.pow(blondel - std.bMax, 2) * 0.8;

    // Fine-tuning preference toward golden targets (Blondel 630, Safety 460, Comfort 120)
    const idealErr =
      Math.abs(blondel - std.bTarget) * 1.8 +
      Math.abs(safety - std.safetyTarget) * 0.6 +
      Math.abs(comfort - std.comfortTarget) * 0.35 +
      Math.abs(R - std.rTarget) * 0.7 +
      Math.abs(G - std.gTarget) * 0.4;

    return {
      R, G, blondel, safety, comfort, angleDeg,
      isStrictCompliant, isStandardCompliant,
      rAllowed, gAllowed, bStrict, aStrict,
      score: penalty + idealErr,
    };
  }

  function buildEffectiveStandard(cfgOrStd) {
    if (cfgOrStd && typeof cfgOrStd === 'object' && cfgOrStd.rMin != null && cfgOrStd.bTarget != null && !cfgOrStd.totalHeight) {
      return cfgOrStd;
    }
    const stdId = (cfgOrStd && typeof cfgOrStd === 'object') ? cfgOrStd.standard : cfgOrStd;
    return STANDARDS[stdId] || STANDARDS.din18065;
  }

  /**
   * Solve optimal number of vertical rises N for given terrain (Y, X) and custom/standard bounds!
   */
  function solveOptimalRises(Y, X, useUpperFloor = true, standardOrCfg = 'din18065') {
    const std = buildEffectiveStandard(standardOrCfg);
    const minN = Math.max(3, Math.floor(Y / 245));
    const maxN = Math.min(34, Math.ceil(Y / 120));

    let bestStrict = null;
    let bestAllowed = null;
    let bestCompromise = null;

    for (let N = minN; N <= maxN; N++) {
      const treads = useUpperFloor ? (N - 1) : N;
      if (treads < 2) continue;
      const R = Y / N;
      const G = X / treads;
      const ev = evaluateStepCandidate(R, G, std);
      ev.rises = N;
      ev.treads = treads;

      if (ev.isStrictCompliant && (!bestStrict || ev.score < bestStrict.score)) bestStrict = ev;
      if (ev.isStandardCompliant && (!bestAllowed || ev.score < bestAllowed.score)) bestAllowed = ev;
      if (!bestCompromise || ev.score < bestCompromise.score) bestCompromise = ev;
    }

    const chosen = bestStrict || bestAllowed || bestCompromise || { rises: Math.max(3, Math.round(Y / std.rTarget)), treads: Math.max(2, Math.round(Y / std.rTarget) - (useUpperFloor ? 1 : 0)) };
    return chosen.rises;
  }

  /**
   * Compute ideal horizontal run X for height Y in the golden middle of [rMin..rMax] & [gMin..gMax].
   */
  function computeIdealRunForHeight(Y, useUpperFloor = true, standardOrCfg = 'din18065') {
    const std = buildEffectiveStandard(standardOrCfg);
    const idealN = Math.max(3, Math.round(Y / std.rTarget));
    const R = Y / idealN;
    const idealG = clamp(std.bTarget - 2 * R, std.gMin, std.gMax);
    const treads = useUpperFloor ? (idealN - 1) : idealN;
    return Math.round((treads * idealG) / 10) * 10;
  }

  /**
   * Compute inner-stringer tread width d_in (SteelCalcPro Side-Flat-Bars style, DIN 18065 >= ~95-115 mm)
   * and total L-winder turn span (W + 2.5 * d_in) for 5 balanced fanned winder treads!
   */
  function computeLWinderParams(W, planA, planB) {
    const rawDin = clamp(round(W * 0.11, 1), 95, 125);
    const maxByA = Math.max(60, (planA - W - 520) / 2.5);
    const maxByB = Math.max(60, (planB - W - 420) / 2.5);
    const dIn = round(Math.max(70, Math.min(rawDin, maxByA, maxByB)), 1);
    const turnSpan = round(W + 2.5 * dIn, 1);
    return { dIn, turnSpan, nWinders: 5 };
  }

  /**
   * Compute balanced 6-step U-winder parameters (EXACT same DIN 18065 & zero-post sheet-metal policy as L-Oblik!):
   * Inner U-well has 3 separate 1×90° L-stringer pieces (inWing + gap + inWing = 6 × dIn),
   * Outer U-wall has 3 separate 1×90° L-stringer pieces (turnDepth + planB + turnDepth).
   */
  function computeUWinderParams(W, planA, planB, uGap) {
    const gap = Math.max(120, Math.round(Math.max(uGap || 140, planB - 2 * W)));
    const landW = Math.max(planB, 2 * W + gap);
    const rawDin = clamp(round(W * 0.11, 1), 95, 125);
    const maxInWing = Math.max(90, planA - W - 560);
    const idealInWing = Math.max(90, (6 * rawDin - gap) / 2);
    const inWing = round(Math.min(idealInWing, maxInWing), 1);
    const dIn = round((2 * inWing + gap) / 6, 1);
    const turnDepth = round(W + inWing, 1);
    return { dIn, gap, landW, inWing, turnDepth, nWinders: 6 };
  }

  /**
   * Suggest ideal lower / upper tread split for L-Shaped or U-Shaped stairs
   */
  function suggestIdealDistribution(cfg) {
    const std = buildEffectiveStandard(cfg);
    const W = cfg.totalWidth;
    const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
    const isWinders = (cfg.turnStyle || 'winders') === 'winders';
    const turnRises = isWinders ? (cfg.shape === 'u_shaped' ? 6 : 5) : 1;

    let lowRun, upRun;
    if (cfg.shape === 'l_shaped' && isWinders) {
      const lw = computeLWinderParams(W, cfg.planLengthA, cfg.planDepthB);
      lowRun = Math.max(360, cfg.planDepthB - lw.turnSpan);
      upRun = Math.max(500, cfg.planLengthA - lw.turnSpan);
    } else if (cfg.shape === 'u_shaped' && isWinders) {
      const uw = computeUWinderParams(W, cfg.planLengthA, cfg.planDepthB, cfg.uGap);
      lowRun = Math.max(500, cfg.planLengthA - uw.turnDepth);
      upRun = Math.max(500, cfg.planLengthA - uw.turnDepth);
    } else {
      lowRun = cfg.shape === 'l_shaped' ? Math.max(600, cfg.planDepthB - W) : Math.max(600, cfg.planLengthA - W);
      upRun = Math.max(600, cfg.planLengthA - W);
    }

    let best = null;
    const minLow = (cfg.shape === 'l_shaped' && isWinders) ? 1 : 2;
    for (let nLow = minLow; nLow <= 16; nLow++) {
      for (let nUp = 2; nUp <= 16; nUp++) {
        const totalRises = nLow + turnRises + nUp + topAdj;
        const R = cfg.totalHeight / totalRises;
        if (R < 120 || R > 245) continue;
        const gLow = lowRun / nLow;
        const gUp = upRun / nUp;
        const evLow = evaluateStepCandidate(R, gLow, std);
        const evUp = evaluateStepCandidate(R, gUp, std);
        // Penalize mismatch between lower & upper flight tread depth so stride stays uniform!
        const mismatchPenalty = Math.abs(gLow - gUp) * 3.2;
        const totalScore = evLow.score + evUp.score + mismatchPenalty;
        if (!best || totalScore < best.totalScore) {
          best = { lowerFlightTreads: nLow, upperFlightTreads: nUp, totalRises, totalScore };
        }
      }
    }
    return best || { lowerFlightTreads: isWinders ? 3 : 6, upperFlightTreads: isWinders ? 8 : 9, totalRises: 17 };
  }

  /**
   * Exact ray-vs-axis-aligned-box boundary intersection for winder / triangular turn steps.
   */
  function rayHitBox(px, pz, dx, dz, uMin, uMax, vMin, vMax) {
    let tBest = Infinity, hitU = px, hitV = pz, edge = 0;
    const tryT = (tVal, u, v, e) => {
      if (tVal > 1e-6 && tVal < tBest) { tBest = tVal; hitU = u; hitV = v; edge = e; }
    };
    if (dx < -1e-7) { const t = (uMin - px) / dx; const v = pz + t * dz; if (v >= vMin - 1e-4 && v <= vMax + 1e-4) tryT(t, uMin, clamp(v, vMin, vMax), 0); }
    if (dz < -1e-7) { const t = (vMin - pz) / dz; const u = px + t * dx; if (u >= uMin - 1e-4 && u <= uMax + 1e-4) tryT(t, clamp(u, uMin, uMax), vMin, 1); }
    if (dx >  1e-7) { const t = (uMax - px) / dx; const v = pz + t * dz; if (v >= vMin - 1e-4 && v <= vMax + 1e-4) tryT(t, uMax, clamp(v, vMin, vMax), 2); }
    if (dz >  1e-7) { const t = (vMax - pz) / dz; const u = px + t * dx; if (u >= uMin - 1e-4 && u <= uMax + 1e-4) tryT(t, clamp(u, uMin, uMax), vMax, 3); }
    return { u: hitU, v: hitV, edge };
  }

  /**
   * Build exact gap-free fanned winder step polygons:
   * - L-shaped (SteelCalcPro Side-Stringer 5-step balanced fan!):
   *     Origin (0, 0) = outer corner O; inner corner I = (W, W); turnSpan = W + 2.5 * dIn.
   *     Equal inner-bar widths dIn (giving ONE straight constant-slope inner L-stringer per wing)
   *     and equal outer-bar widths dOut = 0.4 * turnSpan (giving ONE straight constant-slope outer L-stringer per wing)!
   * - U-shaped (6×30° = 180°): local box centered at (0, 0).
   */
  function buildWinderSteps(shape, landW, landD, startStepNum, baseY, riserH, dInOpt = 110) {
    const steps = [];

    if (shape === 'l_shaped') {
      const W = landW;
      const dIn = dInOpt;
      const L = W + 2.5 * dIn; // turnSpan along both outer walls (0..L)
      // 6 boundary points along INNER stringer (W, L) -> (W, W) -> (L, W)
      const pIn = [
        [W, W + 2.5 * dIn],
        [W, W + 1.5 * dIn],
        [W, W + 0.5 * dIn],
        [W + 0.5 * dIn, W],
        [W + 1.5 * dIn, W],
        [W + 2.5 * dIn, W],
      ];
      // 6 boundary points along OUTER stringer (0, L) -> (0, 0) -> (L, 0), 5 equal spans dOut = 0.4 * L!
      const pOut = [
        [0, L],
        [0, 0.6 * L],
        [0, 0.2 * L],
        [0.2 * L, 0],
        [0.6 * L, 0],
        [L, 0],
      ];
      const rawPolys = [
        [pIn[0], pOut[0], pOut[1], pIn[1]],                         // Winder 1 (lower leg)
        [pIn[1], pOut[1], pOut[2], pIn[2]],                         // Winder 2 (lower leg)
        [pIn[2], pOut[2], [0, 0], pOut[3], pIn[3], [W, W]],         // Winder 3 (symmetric 90° corner kite!)
        [pIn[3], pOut[3], pOut[4], pIn[4]],                         // Winder 4 (upper leg)
        [pIn[4], pOut[4], pOut[5], pIn[5]],                         // Winder 5 (upper leg)
      ];
      rawPolys.forEach((pts, idx) => {
        steps.push({
          index: idx + 1,
          stepNum: startStepNum + idx,
          elevationY: round(baseY + (idx + 1) * riserH, 2),
          pts: pts.map(([u, v]) => [round(u, 2), round(v, 2)]),
        });
      });
    } else {
      // U-shaped 180° balanced 6-step winder fan around an open inner U-well (ZERO center post, same DIN 18065 policy as L-Oblik!)
      const hW = landW / 2, hD = landD / 2;
      const gap = Math.max(120, typeof dInOpt === 'object' && dInOpt ? dInOpt.gap : 160);
      const inWing = Math.max(90, typeof dInOpt === 'object' && dInOpt ? dInOpt.inWing : (landD - (landW - gap) / 2));
      const hG = gap / 2, xIn = -hD + inWing;
      const polyOut = [[-hD, hW], [hD, hW], [hD, -hW], [-hD, -hW]];
      const polyIn  = [[-hD, hG], [xIn, hG], [xIn, -hG], [-hD, -hG]];

      const samplePolyRange = (poly, s0, s1) => {
        const cum = [0];
        for (let i = 0; i < poly.length - 1; i++) {
          cum.push(cum[i] + Math.hypot(poly[i + 1][0] - poly[i][0], poly[i + 1][1] - poly[i][1]));
        }
        const ptAt = (s) => {
          const sc = clamp(s, 0, cum[cum.length - 1]);
          for (let i = 0; i < poly.length - 1; i++) {
            if (sc <= cum[i + 1] + 1e-4) {
              const segL = Math.max(1e-6, cum[i + 1] - cum[i]);
              const fr = clamp((sc - cum[i]) / segL, 0, 1);
              return [poly[i][0] + (poly[i + 1][0] - poly[i][0]) * fr, poly[i][1] + (poly[i + 1][1] - poly[i][1]) * fr];
            }
          }
          return poly[poly.length - 1];
        };
        const out = [ptAt(s0)];
        for (let i = 1; i < poly.length - 1; i++) {
          if (cum[i] > s0 + 1 && cum[i] < s1 - 1) out.push(poly[i]);
        }
        out.push(ptAt(s1));
        return out;
      };

      const pOutTotal = 2 * landD + landW;
      const pInTotal  = 2 * inWing + gap;
      for (let i = 0; i < 6; i++) {
        const outChain = samplePolyRange(polyOut, (i / 6) * pOutTotal, ((i + 1) / 6) * pOutTotal);
        const inChain  = samplePolyRange(polyIn,  (i / 6) * pInTotal,  ((i + 1) / 6) * pInTotal);
        const poly = [...outChain, ...inChain.slice().reverse()];
        steps.push({
          index: i + 1,
          stepNum: startStepNum + i,
          elevationY: round(baseY + (i + 1) * riserH, 2),
          pts: poly.map(([u, v]) => [round(u, 2), round(v, 2)]),
        });
      }
    }
    return steps;
  }

  /**
   * Exact G1-tangent sweeping architectural top-edge transition bridging two coplanar slopes meeting at (0, 0):
   *   Left piece (x <= 0):  y = x * tan(alpha1)
   *   Right piece (x >= 0): y = x * tan(alpha2)
   * Intentionally rises generously above the treads ("L nosač preko gazišta") at the critical straight↔winder
   * transitions so the silhouette flows in a wide, luxury continuous sweep with ZERO tread protrusion!
   */
  function computeTopFilletArc(alpha1, alpha2, maxHoriz1, maxHoriz2, maxDipConvex = 6.0, maxRiseConcave = 45.0, segs = 16) {
    const dA = alpha2 - alpha1;
    if (Math.abs(dA) < 0.025) return null;
    const isConcave = dA > 0;

    if (!isConcave) {
      // Convex joint (m1 > m2, e.g. inner upper 57°->33° or outer lower 29°->19°):
      // Wide, sweeping raised-crown G1 cubic Hermite arch proudly rising over the tread corner for a fluid flow!
      const m1 = Math.tan(alpha1);
      const m2 = Math.tan(alpha2);
      const mSeam = m2 + 0.30 * (m1 - m2); // Smooth weighted transition slope keeping curvature ultra-gentle
      const L1 = Math.min(200, maxHoriz1 * 0.65);
      const L2 = Math.min(320, maxHoriz2 * 0.45);
      if (L1 < 25 || L2 < 25) return null;
      const hCrown = clamp(Math.abs(dA) * 38, 10.0, 22.0);
      const evalH = (x0, y0, s0, x1, y1, s1, t) => {
        const dx = x1 - x0, t2 = t * t, t3 = t2 * t;
        return [
          x0 + dx * t,
          (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * dx * s0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * dx * s1,
        ];
      };
      const leftPts = [], rightPts = [];
      for (let k = 0; k <= segs; k++) {
        const t = k / segs;
        leftPts.push(evalH(-L1, -m1 * L1, m1, 0, hCrown, mSeam, t));
        rightPts.push(evalH(0, hCrown, mSeam, L2, m2 * L2, m2, t));
      }
      return {
        R: round((L1 + L2) * 1.45, 0),
        ySeam: round(hCrown, 3),
        isConcave: false,
        leftPts,
        rightPts,
      };
    }

    // Concave joint (m2 > m1, e.g. inner lower 29°->57° or outer upper 19°->33°):
    // Huge sweeping tangent circular fillet arc rising proudly above the winder transition!
    const half = Math.abs(dA) / 2;
    const tanH = Math.tan(half);
    const secMinus1 = (1 / Math.cos(half)) - 1;

    const rMax1 = (maxHoriz1 * 0.62) / Math.max(1e-5, tanH * Math.cos(alpha1));
    const rMax2 = (maxHoriz2 * 0.62) / Math.max(1e-5, tanH * Math.cos(alpha2));
    const rMaxSag = maxRiseConcave / Math.max(1e-6, secMinus1);
    const R = Math.min(1050, rMax1, rMax2, rMaxSag);
    if (R < 30) return null;

    const dt = R * tanH;
    const p1x = -dt * Math.cos(alpha1), p1y = -dt * Math.sin(alpha1);
    const p2x =  dt * Math.cos(alpha2), p2y =  dt * Math.sin(alpha2);
    const cx = p1x - R * Math.sin(alpha1);
    const cy = p1y + R * Math.cos(alpha1);
    const inside = R * R - cx * cx;
    if (inside <= 0) return null;
    const ySeam = cy - Math.sqrt(inside);

    const th1 = Math.atan2(p1y - cy, p1x - cx);
    const thSeam = Math.atan2(ySeam - cy, -cx);
    const th2 = Math.atan2(p2y - cy, p2x - cx);

    const sampleArc = (aStart, aEnd, n) => {
      let diff = aEnd - aStart;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const a = aStart + (diff * k) / n;
        pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
      }
      return pts;
    };

    return {
      R: round(R, 0),
      ySeam: round(ySeam, 3),
      isConcave: true,
      leftPts: sampleArc(th1, thSeam, segs),
      rightPts: sampleArc(thSeam, th2, segs),
    };
  }

  /**
   * Solve ONE continuous, silky-smooth C1 sweeping ribbon for the ENTIRE outer or inner winder top edge,
   * running seamlessly from `lowFlight` (-dLow, slope aLow) across BOTH corner pieces (0..wingLen..2*wingLen)
   * and merging tangentially into `upFlight` (2*wingLen + dUp, slope aUp) — riding cleanly ABOVE all winder treads
   * with ZERO sharp "špic", ZERO kink, and ZERO tread protrusion for any stair dimensions!
   */
  function solveContinuousCornerTopCurve(aLow, aUp, wingLen, lowRun, upRun, yEntry, yEnd, winderCheckPts) {
    const m1 = Math.tan(aLow), m2 = Math.tan(aUp);
    const S = 2 * wingLen;
    if (S < 20 || yEnd <= yEntry) return null;

    const avgSlope = (yEnd - yEntry) / S;
    const isInnerSteep = avgSlope > (m1 + m2) * 0.5;

    // Convex corners round COMPLETELY INSIDE the winder zone (0.00 mm protrusion above the rectangular steps!):
    //   - INNER wall (steep winders): generous concave entry sweep, CONVEX exit -> dUp = 0, y(S) === yEnd, y'(S) === m2!
    //   - OUTER wall (gentle winders): CONVEX entry -> dLow = 0, y(0) === yEntry, y'(0) === m1; generous concave exit sweep!
    const dLow = isInnerSteep ? Math.min(360, Math.max(110, lowRun * 0.36)) : 0;
    const dUp  = isInnerSteep ? 0 : Math.min(360, Math.max(110, upRun * 0.36));
    const yStart  = yEntry - dLow * m1;
    const yFinish = yEnd + dUp * m2;

    const maxP0 = dLow > 0 ? Math.max(16, Math.min(62, dLow * m1 * 0.45)) : 0;
    const maxPS = dUp > 0  ? Math.max(16, Math.min(62, dUp * m2 * 0.45)) : 0;
    let p0 = dLow > 0 ? Math.min(20, maxP0) : 0;
    let pm = isInnerSteep ? 22 : 18;
    let pS = dUp > 0  ? Math.min(20, maxPS) : 0;

    const buildPchip = (pad0, padM, padS) => {
      // Build deduplicated strictly-increasing knot list (omitting zero-length endpoint spans!)
      //   - Long outer walls (S > 2400 mm): dual transition knots (~760 mm) so the back wall stays sleek & low!
      //   - Steep inner wall: knot at 0.36*S leaving 64% span for a gorgeous sweeping convex arc over top triangular steps!
      const xs = [], ys = [];
      if (dLow > 1) { xs.push(-dLow); ys.push(yStart); }
      xs.push(0); ys.push(yEntry + pad0);
      if (!isInnerSteep && S > 2400) {
        const uT = Math.min(S * 0.30, 760);
        xs.push(uT);     ys.push(yEntry + avgSlope * uT + padM);
        xs.push(S - uT); ys.push(yEntry + avgSlope * (S - uT) + padM);
      } else if (isInnerSteep && S > 240) {
        const uArc = S * 0.36;
        xs.push(uArc); ys.push(yEntry + avgSlope * uArc + padM);
      } else {
        xs.push(S * 0.5); ys.push((yEntry + yEnd) * 0.5 + padM);
      }
      xs.push(S); ys.push(yEnd + padS);
      if (dUp > 1)  { xs.push(S + dUp); ys.push(yFinish); }

      const nK = xs.length;
      const d = [];
      for (let i = 0; i < nK - 1; i++) {
        d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
      }
      // Exact straight-flight tangent slopes at both endpoints + weighted harmonic mean at interior knots
      const ms = new Array(nK).fill(0);
      ms[0] = m1;
      ms[nK - 1] = m2;
      for (let i = 1; i < nK - 1; i++) {
        const dL = d[i - 1], dR = d[i];
        if (dL <= 0 || dR <= 0) {
          ms[i] = 0;
        } else {
          const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]);
          const w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]);
          ms[i] = (w1 + w2) / (w1 / dL + w2 / dR);
        }
      }
      // Fritsch-Carlson monotonicity clamp on every interval (guarantees ZERO dip / ZERO overshoot / ZERO sharp spike!)
      for (let i = 0; i < nK - 1; i++) {
        if (d[i] <= 1e-6) {
          if (i > 0) ms[i] = 0;
          if (i + 1 < nK - 1) ms[i + 1] = 0;
        } else {
          const a = ms[i] / d[i], b = ms[i + 1] / d[i];
          const r2 = a * a + b * b;
          if (r2 > 9) {
            const tau = 3 / Math.sqrt(r2);
            if (i > 0) ms[i] = tau * a * d[i];
            if (i + 1 < nK - 1) ms[i + 1] = tau * b * d[i];
          }
        }
      }

      const evalY = (u) => {
        if (u <= xs[0]) return xs[0] === 0 ? yEntry : (yStart + m1 * (u - xs[0]));
        if (u >= xs[nK - 1]) return xs[nK - 1] === S ? yEnd : (yFinish + m2 * (u - xs[nK - 1]));
        let idx = 0;
        for (let i = 0; i < nK - 1; i++) {
          if (u <= xs[i + 1] + 1e-6) { idx = i; break; }
        }
        const h = xs[idx + 1] - xs[idx];
        const t = clamp((u - xs[idx]) / h, 0, 1);
        const t2 = t * t, t3 = t2 * t;
        const h00 = 2 * t3 - 3 * t2 + 1;
        const h10 = t3 - 2 * t2 + t;
        const h01 = -2 * t3 + 3 * t2;
        const h11 = t3 - t2;
        return h00 * ys[idx] + h10 * h * ms[idx] + h01 * ys[idx + 1] + h11 * h * ms[idx + 1];
      };
      return evalY;
    };

    // Iteratively ensure >= +12 mm clearance over EVERY interior winder step corner while keeping convex ends 100% flush!
    let evalY = buildPchip(p0, pm, pS);
    for (let iter = 0; iter < 6; iter++) {
      let maxDef0 = 0, maxDefM = 0, maxDefS = 0;
      for (const [uChk, yMinReq] of (winderCheckPts || [])) {
        // Endpoints at convex flush joints (u=0 on outer, u=S on inner) kiss the nosing line exactly at +0 mm!
        if (dLow === 0 && uChk < 1) continue;
        if (dUp === 0 && uChk > S - 1) continue;
        const def = (yMinReq + 12) - evalY(uChk);
        if (def > 0.2) {
          const fr = clamp(uChk / S, 0, 1);
          if (fr < 0.30 && dLow > 0) maxDef0 = Math.max(maxDef0, def);
          else if (fr > 0.70 && dUp > 0) maxDefS = Math.max(maxDefS, def);
          else maxDefM = Math.max(maxDefM, def);
        }
      }
      if (maxDef0 < 0.5 && maxDefM < 0.5 && maxDefS < 0.5) break;
      if (dLow > 0) p0 = Math.min(maxP0, p0 + maxDef0 * 1.15);
      pm = Math.min(95, pm + maxDefM * 1.15);
      if (dUp > 0) pS = Math.min(maxPS, pS + maxDefS * 1.15);
      evalY = buildPchip(p0, pm, pS);
    }

    const sampRel = (u0, u1, uRef, yRef, n) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const u = u0 + ((u1 - u0) * k) / n;
        pts.push([u - uRef, evalY(u) - yRef]);
      }
      return pts;
    };
    const sampAbs = (u0, u1, n) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const u = u0 + ((u1 - u0) * k) / n;
        pts.push([u - u0, evalY(u)]);
      }
      return pts;
    };

    return {
      evalY,
      sampAbs,
      lowEndPts:   dLow > 1 ? sampRel(-dLow, 0, 0, yEntry, 16) : null,
      wing1Full:   sampAbs(0, wingLen, 22),
      wing2Full:   sampAbs(wingLen, S, 22),
      upStartPts:  dUp > 1  ? sampRel(S, S + dUp, S, yEnd, 16) : null,
    };
  }

  /**
   * Unified Continuous C1 Fritsch-Carlson (PCHIP) Top-Edge Ribbon Solver for Custom CAD Multi-Corner Chains!
   * Handles 1 corner OR 2..N directly touching corners (when intermediate straight legs have 0 treads)
   * as ONE unbroken silky-smooth sweeping curve with ZERO kinks, ZERO vertical steps, and 0.00 mm protrusion
   * above adjacent rectangular steps!
   */
  function solveCustomCadWallChainRibbon(cornerEntries, hasPrevFl, aPrev, runPrev, hasNextFl, aNext, runNext, riserHeight) {
    if (!cornerEntries || !cornerEntries.length) return null;
    const nC = cornerEntries.length;
    const uOffsets = [];
    let S = 0;
    for (let i = 0; i < nC; i++) {
      uOffsets.push(S);
      S += Math.max(20, cornerEntries[i].len1) + Math.max(20, cornerEntries[i].len2);
    }
    if (S < 20) return null;

    const yEntry = cornerEntries[0].yEntry;
    const yEnd   = cornerEntries[nC - 1].yEnd;
    if (yEnd <= yEntry) return null;

    const firstTot = Math.max(20, cornerEntries[0].len1 + cornerEntries[0].len2);
    const lastTot  = Math.max(20, cornerEntries[nC - 1].len1 + cornerEntries[nC - 1].len2);
    const avgFirst = (cornerEntries[0].yEnd - cornerEntries[0].yEntry) / firstTot;
    const avgLast  = (cornerEntries[nC - 1].yEnd - cornerEntries[nC - 1].yEntry) / lastTot;

    const m1 = hasPrevFl ? Math.tan(aPrev) : avgFirst;
    const m2 = hasNextFl ? Math.tan(aNext) : avgLast;

    // Concave sweep onto real straight flight ONLY when that straight flight actually exists!
    const isConcaveStart = hasPrevFl && (avgFirst > m1 * 1.05);
    const isConcaveEnd   = hasNextFl && (avgLast  < m2 * 0.95);
    const dLow = isConcaveStart ? Math.min(360, Math.max(110, runPrev * 0.36)) : 0;
    const dUp  = isConcaveEnd   ? Math.min(360, Math.max(110, runNext * 0.36)) : 0;
    const yStart  = yEntry - dLow * m1;
    const yFinish = yEnd   + dUp  * m2;

    // Build all winder step checkpoints across the entire chain
    const checks = [];
    for (let ci = 0; ci < nC; ci++) {
      const ce = cornerEntries[ci];
      const u0 = uOffsets[ci];
      const Lc = Math.max(20, ce.len1) + Math.max(20, ce.len2);
      for (let k = 0; k <= ce.nW; k++) {
        checks.push([u0 + (k / ce.nW) * Lc, ce.yEntry + k * riserHeight]);
      }
    }

    // Build interior knot skeleton (u, baseY, pad, maxPad, fixed)
    const knots = [];
    if (dLow > 1) knots.push({ u: -dLow, baseY: yStart, pad: 0, maxPad: 0, fixed: true });
    const maxP0 = dLow > 0 ? Math.max(16, Math.min(62, dLow * m1 * 0.45)) : 0;
    knots.push({ u: 0, baseY: yEntry, pad: dLow > 0 ? Math.min(20, maxP0) : 0, maxPad: maxP0, fixed: dLow === 0 });

    for (let ci = 0; ci < nC; ci++) {
      const ce = cornerEntries[ci];
      const u0 = uOffsets[ci];
      const Lc = Math.max(20, ce.len1) + Math.max(20, ce.len2);
      const u1 = u0 + Lc;
      if (ci > 0) {
        knots.push({ u: u0, baseY: ce.yEntry, pad: 18, maxPad: 95, fixed: false });
      }
      const isLastConvex = (ci === nC - 1) && hasNextFl && !isConcaveEnd && (avgLast > m2 * 1.12);
      if (Lc > 2400 && (ce.yEnd - ce.yEntry) / Lc < Math.max(m1, m2) * 0.95) {
        const uT = Math.min(Lc * 0.30, 760);
        const sC = (ce.yEnd - ce.yEntry) / Lc;
        knots.push({ u: u0 + uT, baseY: ce.yEntry + sC * uT, pad: 18, maxPad: 95, fixed: false });
        knots.push({ u: u1 - uT, baseY: ce.yEntry + sC * (Lc - uT), pad: 18, maxPad: 95, fixed: false });
      } else if (isLastConvex && Lc > 240) {
        // Leave generous smooth arc span (~55–65% of final corner) so the convex exit sweeps visibly over the top triangular steps!
        const uArc = u0 + Lc * 0.36;
        const sC = (ce.yEnd - ce.yEntry) / Lc;
        knots.push({ u: uArc, baseY: ce.yEntry + sC * (uArc - u0), pad: 22, maxPad: 95, fixed: false });
      } else {
        knots.push({ u: (u0 + u1) * 0.5, baseY: (ce.yEntry + ce.yEnd) * 0.5, pad: 18, maxPad: 95, fixed: false });
      }
    }

    const maxPS = dUp > 0 ? Math.max(16, Math.min(62, dUp * m2 * 0.45)) : 0;
    knots.push({ u: S, baseY: yEnd, pad: dUp > 0 ? Math.min(20, maxPS) : 0, maxPad: maxPS, fixed: dUp === 0 });
    if (dUp > 1) knots.push({ u: S + dUp, baseY: yFinish, pad: 0, maxPad: 0, fixed: true });

    const buildPchip = () => {
      const nK = knots.length;
      const xs = knots.map(k => k.u);
      const ys = knots.map(k => k.baseY + k.pad);
      const d = [];
      for (let i = 0; i < nK - 1; i++) {
        d.push((ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]));
      }
      const ms = new Array(nK).fill(0);
      ms[0] = m1;
      ms[nK - 1] = m2;
      for (let i = 1; i < nK - 1; i++) {
        const dL = d[i - 1], dR = d[i];
        if (dL <= 0 || dR <= 0) {
          ms[i] = 0;
        } else {
          const w1 = 2 * (xs[i + 1] - xs[i]) + (xs[i] - xs[i - 1]);
          const w2 = (xs[i + 1] - xs[i]) + 2 * (xs[i] - xs[i - 1]);
          ms[i] = (w1 + w2) / (w1 / dL + w2 / dR);
        }
      }
      // Fritsch-Carlson monotonicity clamp (guarantees ZERO dip / ZERO overshoot / ZERO sharp spike!)
      for (let i = 0; i < nK - 1; i++) {
        if (d[i] <= 1e-6) {
          if (i > 0) ms[i] = 0;
          if (i + 1 < nK - 1) ms[i + 1] = 0;
        } else {
          const a = ms[i] / d[i], b = ms[i + 1] / d[i];
          const r2 = a * a + b * b;
          if (r2 > 9) {
            const tau = 3 / Math.sqrt(r2);
            if (i > 0) ms[i] = tau * a * d[i];
            if (i + 1 < nK - 1) ms[i + 1] = tau * b * d[i];
          }
        }
      }
      return (u) => {
        if (u <= xs[0]) return xs[0] === 0 ? yEntry : (yStart + m1 * (u - xs[0]));
        if (u >= xs[nK - 1]) return xs[nK - 1] === S ? yEnd : (yFinish + m2 * (u - xs[nK - 1]));
        let idx = 0;
        for (let i = 0; i < nK - 1; i++) {
          if (u <= xs[i + 1] + 1e-6) { idx = i; break; }
        }
        const h = xs[idx + 1] - xs[idx];
        const t = clamp((u - xs[idx]) / h, 0, 1);
        const t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * ys[idx]
             + (t3 - 2 * t2 + t) * h * ms[idx]
             + (-2 * t3 + 3 * t2) * ys[idx + 1]
             + (t3 - t2) * h * ms[idx + 1];
      };
    };

    // Iteratively guarantee >= +12 mm clearance above EVERY interior winder step across the entire chain!
    let evalY = buildPchip();
    for (let iter = 0; iter < 6; iter++) {
      const defs = new Array(knots.length).fill(0);
      let anyDef = false;
      for (const [uChk, yMinReq] of checks) {
        if (dLow === 0 && uChk < 1) continue;
        if (dUp === 0 && uChk > S - 1) continue;
        const def = (yMinReq + 12) - evalY(uChk);
        if (def > 0.3) {
          // Attribute deficit to nearest adjustable knot
          let bestK = -1, bestDist = Infinity;
          for (let ki = 0; ki < knots.length; ki++) {
            if (knots[ki].fixed) continue;
            const dist = Math.abs(knots[ki].u - uChk);
            if (dist < bestDist) { bestDist = dist; bestK = ki; }
          }
          if (bestK >= 0 && def > defs[bestK]) { defs[bestK] = def; anyDef = true; }
        }
      }
      if (!anyDef) break;
      for (let ki = 0; ki < knots.length; ki++) {
        if (defs[ki] > 0.3) knots[ki].pad = Math.min(knots[ki].maxPad, knots[ki].pad + defs[ki] * 1.15);
      }
      evalY = buildPchip();
    }

    const sampAbs = (u0, u1, n) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const u = u0 + ((u1 - u0) * k) / n;
        pts.push([u - u0, evalY(u)]);
      }
      return pts;
    };
    const sampRel = (u0, u1, uRef, yRef, n) => {
      const pts = [];
      for (let k = 0; k <= n; k++) {
        const u = u0 + ((u1 - u0) * k) / n;
        pts.push([u - uRef, evalY(u) - yRef]);
      }
      return pts;
    };

    const segBlends = cornerEntries.map((ce, ci) => {
      const u0 = uOffsets[ci];
      const l1 = Math.max(20, ce.len1);
      const l2 = Math.max(20, ce.len2);
      return {
        seg1: { fullPts: sampAbs(u0, u0 + l1, 22) },
        seg2: { fullPts: sampAbs(u0 + l1, u0 + l1 + l2, 22) },
      };
    });

    return {
      evalY,
      segBlends,
      lowEndPts:  dLow > 1 ? sampRel(-dLow, 0, 0, yEntry, 16) : null,
      upStartPts: dUp  > 1 ? sampRel(S, S + dUp, S, yEnd, 16) : null,
    };
  }

  /**
   * Build TRUE individual sheet-metal flat pattern (1× 90° bend on press brake) for one mitered corner L-profile piece,
   * with exact start/end vertical miter drops (d1, d2), smooth laser-cut continuous top-edge curve,
   * handedness mirroring (`mirrorY`), and real punched Tab & Slot laser cutouts!
   */
  function buildCornerLStringerPart(m, id, nameHr, horizRun, y1, d1, y2, d2, mirrorY, slotList, topBlend, flangeOpts) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const yb1 = y1 - d1, yb2 = y2 - d2;
    const capStart = (flangeOpts && flangeOpts.horzCapStart) ? Math.min(horizRun * 0.4, flangeOpts.horzCapStart) : 0;
    const capEnd = (flangeOpts && flangeOpts.horzCapEnd) ? Math.min(horizRun * 0.4, flangeOpts.horzCapEnd) : 0;
    const uBendStart = capStart;
    const uBendEnd = horizRun - capEnd;
    const bendHoriz = Math.max(20, uBendEnd - uBendStart);
    const dyBot = yb2 - yb1;
    const botSlopeLen = Math.hypot(bendHoriz, dyBot);
    const alphaBot = Math.atan2(dyBot, bendHoriz);
    const cosB = Math.cos(alphaBot), sinB = Math.sin(alphaBot);

    // Project any point (uHoriz, yWorld) into flat-pattern (sAlongBot, perpAboveBot) relative to (uBendStart, yb1)
    const toFlat = (uH, yW) => {
      const dx = uH - uBendStart, dy = yW - yb1;
      return {
        s: dx * cosB + dy * sinB,
        v: -dx * sinB + dy * cosB, // perpendicular height above bottom bend line
      };
    };

    const topWorldPts = [];
    if (topBlend && topBlend.fullPts && topBlend.fullPts.length) {
      for (const [uH, yW] of topBlend.fullPts) topWorldPts.push([uH, yW]);
    } else {
      if (topBlend && topBlend.startPts && topBlend.startPts.length) {
        for (const [dx, dy] of topBlend.startPts) topWorldPts.push([dx, y1 + dy]);
      } else {
        topWorldPts.push([0, y1]);
      }
      if (topBlend && topBlend.endPts && topBlend.endPts.length) {
        for (const [dx, dy] of topBlend.endPts) topWorldPts.push([horizRun + dx, y2 + dy]);
      } else {
        topWorldPts.push([horizRun, y2]);
      }
    }

    const topFlatPts = topWorldPts.map(([u, y]) => toFlat(u, y));
    const capStartPt = capStart > 0 ? toFlat(0, yb1 + t) : null;
    const capEndPt = capEnd > 0 ? toFlat(horizRun, yb2 + t) : null;
    let maxWebV = 60, sMin = 0, sMax = botSlopeLen;
    for (const p of [...topFlatPts, capStartPt, capEndPt].filter(Boolean)) {
      if (p.v > maxWebV) maxWebV = p.v;
      if (p.s < sMin) sMin = p.s;
      if (p.s > sMax) sMax = p.s;
    }
    const fBot = round(m.stringerFlange - BD / 2, 2);
    const flatH = round(fBot + maxWebV - BD / 2, 2);

    const flatW = round(sMax - sMin, 2);
    const xOf = (s) => round(s - sMin, 2);
    const yOf = (v) => round(fBot + Math.max(0, v - BD / 2), 2);

    const miterStart = (flangeOpts && flangeOpts.miter45Start && !capStart) ? Math.min(botSlopeLen * 0.4, fBot) : 0;
    const miterEnd = (flangeOpts && flangeOpts.miter45End && !capEnd) ? Math.min(botSlopeLen * 0.4, fBot) : 0;
    const rawPts = [
      { x: xOf(miterStart), y: 0 },
      { x: xOf(botSlopeLen - miterEnd), y: 0 },
      { x: xOf(botSlopeLen), y: fBot },
    ];
    if (capEndPt) rawPts.push({ x: xOf(capEndPt.s), y: yOf(capEndPt.v) });
    for (let i = topFlatPts.length - 1; i >= 0; i--) {
      rawPts.push({ x: xOf(topFlatPts[i].s), y: yOf(topFlatPts[i].v) });
    }
    if (capStartPt) rawPts.push({ x: xOf(capStartPt.s), y: yOf(capStartPt.v) });
    rawPts.push({ x: xOf(0), y: fBot });
    const finalPts = mirrorY ? rawPts.slice().reverse().map(p => ({ x: p.x, y: round(flatH - p.y, 2) })) : rawPts;
    const outer = [];
    for (let i = 0; i < finalPts.length; i++) {
      const a = finalPts[i], b = finalPts[(i + 1) % finalPts.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.1) outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }

    // Real punched Tab & Slot laser cutouts (+0.20 mm/side) projected onto this individual flat piece!
    const slotW = round(m.tabLength + 2 * m.tabClearance, 2);
    const slotH = round(t + 2 * m.tabClearance, 2);
    const cutouts = [];
    if (slotList && slotList.length) {
      for (const sl of slotList) {
        const fp = toFlat(sl.u, sl.y);
        const cx = xOf(fp.s);
        const cyBase = yOf(fp.v);
        if (cx > 14 && cx < flatW - 14 && cyBase > fBot + 8 && cyBase < flatH - 6) {
          const cy = mirrorY ? round(flatH - cyBase, 2) : cyBase;
          const ang = mirrorY ? alphaBot : -alphaBot;
          cutouts.push({
            kind: 'slot', cx, cy, w: slotW, h: slotH, angleRad: ang,
            primitives: rectSlotPrimitives(cx, cy, slotW, slotH, ang),
          });
        }
      }
    }

    const bendY = mirrorY ? round(flatH - fBot, 2) : fBot;
    const bendLines = [{ x1: xOf(0), y1: bendY, x2: xOf(botSlopeLen), y2: bendY, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` }];
    const outerLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const slotsLen = cutouts.length * 2 * (slotW + slotH);
    const areaMm2 = Math.max(1000, botSlopeLen * flatH - cutouts.length * slotW * slotH);
    return {
      id, nameHr, category: 'stringer', qty: 1,
      flatW, flatH, thickness: t, bends: 1,
      outer, cutouts, holes: [], bendLines,
      cutLengthMm: round(outerLen + slotsLen, 1),
      pierces: 1 + cutouts.length,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  function buildWinderStepPart(m, wStep) {
    const t = m.thickness;
    const lip = m.stepFrontLip;
    const pts = wStep.pts;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [u, v] of pts) {
      if (u < minU) minU = u; if (u > maxU) maxU = u;
      if (v < minV) minV = v; if (v > maxV) maxV = v;
    }
    const pad = lip - m.bendDeduction90 / 2;
    const flatW = round((maxU - minU) + 2 * pad, 2);
    const flatH = round((maxV - minV) + 2 * pad, 2);
    const localPts = pts.map(([u, v]) => ({ x: round(u - minU + pad, 2), y: round(v - minV + pad, 2) }));
    const outer = [];
    let perim = 0, polyArea = 0;
    for (let i = 0; i < localPts.length; i++) {
      const a = localPts[i], b = localPts[(i + 1) % localPts.length];
      outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      perim += Math.hypot(b.x - a.x, b.y - a.y);
      polyArea += (a.x * b.y - b.x * a.y) * 0.5;
    }
    const topArea = Math.abs(polyArea);
    const areaMm2 = topArea + perim * pad;
    return {
      id: `ZAVOJ_${wStep.index}`,
      nameHr: `Trokut / zavojno gazište #${wStep.stepNum} (savijeno ${lip} mm)`,
      category: 'tread',
      qty: 1,
      flatW, flatH, thickness: t, bends: 2,
      outer, cutouts: [], holes: [], bendLines: [],
      cutLengthMm: round(perim + 4 * pad, 1),
      pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  /* ==================== 2D PRIMITIVE HELPERS ==================== */
  function polygonToPrimitives(pts) {
    const prims = [];
    const n = pts.length;
    if (n < 3) return prims;
    const corners = pts.map((p, i) => {
      const prev = pts[(i - 1 + n) % n];
      const next = pts[(i + 1) % n];
      const r = p.r || 0;
      if (r <= 0.05) return { p, hasArc: false, start: p, end: p };
      const v1x = prev.x - p.x, v1y = prev.y - p.y;
      const v2x = next.x - p.x, v2y = next.y - p.y;
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      if (l1 < 1e-4 || l2 < 1e-4) return { p, hasArc: false, start: p, end: p };
      const u1x = v1x / l1, u1y = v1y / l1;
      const u2x = v2x / l2, u2y = v2y / l2;
      const halfA = Math.acos(clamp(u1x * u2x + u1y * u2y, -0.9999, 0.9999)) / 2;
      const tanH = Math.tan(halfA);
      if (tanH < 1e-4) return { p, hasArc: false, start: p, end: p };
      const dist = Math.min(r / tanH, l1 * 0.45, l2 * 0.45);
      const effR = dist * tanH;
      const t1 = { x: p.x + u1x * dist, y: p.y + u1y * dist };
      const t2 = { x: p.x + u2x * dist, y: p.y + u2y * dist };
      const bx = u1x + u2x, by = u1y + u2y, bl = Math.hypot(bx, by);
      if (bl < 1e-6) return { p, hasArc: false, start: p, end: p };
      const cd = effR / Math.sin(halfA);
      const cx = p.x + (bx / bl) * cd, cy = p.y + (by / bl) * cd;
      const a1 = Math.atan2(t1.y - cy, t1.x - cx);
      const a2 = Math.atan2(t2.y - cy, t2.x - cx);
      const ccw = ((t1.x - cx) * (t2.y - cy) - (t1.y - cy) * (t2.x - cx)) > 0;
      return { p, hasArc: true, start: t1, end: t2, cx, cy, r: effR, a1, a2, ccw };
    });
    for (let i = 0; i < n; i++) {
      const c = corners[i], nx = corners[(i + 1) % n];
      if (c.hasArc) prims.push({ type: 'ARC', cx: c.cx, cy: c.cy, r: c.r, startAngle: c.a1, endAngle: c.a2, ccw: c.ccw });
      if (Math.hypot(nx.start.x - c.end.x, nx.start.y - c.end.y) > 0.01) {
        prims.push({ type: 'LINE', x1: c.end.x, y1: c.end.y, x2: nx.start.x, y2: nx.start.y });
      }
    }
    return prims;
  }

  function rectSlotPrimitives(cx, cy, w, h, angleRad = 0) {
    const hw = w / 2, hh = h / 2;
    const c = Math.cos(angleRad), s = Math.sin(angleRad);
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({
      x: cx + lx * c - ly * s, y: cy + lx * s + ly * c,
    }));
    const prims = [];
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4];
      prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    return prims;
  }

  /* ==================== FLAT PATTERN BUILDERS ==================== */
  /**
   * 2-Bend Inverted-U Folded Sheet Metal Tread (exact SolidWorks Convert-Solid5: SharpBend9 + SharpBend10).
   * Cross-section: [Front 50 mm DOWN] --90° R6-- [Main Top Tread] --90° R6-- [Back 50 mm DOWN]
   * Flat height = (50 - BD/2) + (treadPlateDepth - BD) + (50 - BD/2) = treadPlateDepth + 2*50 - 2*BD
   */
  function buildTreadFlatPattern(m, treadPlateDepthMm, qty, idSuffix = '', labelExtra = '') {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const reliefW = round(m.reliefWidth, 2);
    const tabD = m.tabDepth;
    const tabL = m.tabLength;
    const tabOff = m.tabEdgeOffset;

    const segFront = Math.max(15, m.stepFrontLip - BD / 2);     // Front 50 mm downward flange
    const segTop   = Math.max(120, treadPlateDepthMm - BD);     // Main horizontal walking tread
    const segBack  = Math.max(15, m.stepFrontLip - BD / 2);     // Rear 50 mm downward flange

    const yB1 = segFront;
    const yB2 = yB1 + segTop;
    const flatH = yB2 + segBack;

    const bodyW = m.clearWidth;
    const totalW = bodyW + 2 * tabD;

    const usableSpan = segTop - 2 * tabOff;
    const tabsY = [];
    const nTabs = Math.max(1, Math.min(4, Math.round(m.tabCount)));
    if (usableSpan >= nTabs * tabL + (nTabs - 1) * 10) {
      if (nTabs === 1) {
        const mid = (yB1 + yB2) / 2;
        tabsY.push([mid - tabL / 2, mid + tabL / 2]);
      } else {
        const startY = yB1 + tabOff;
        const endY = yB2 - tabOff - tabL;
        for (let i = 0; i < nTabs; i++) {
          const ty0 = startY + (i / (nTabs - 1)) * (endY - startY);
          tabsY.push([ty0, ty0 + tabL]);
        }
      }
    } else {
      const mid = (yB1 + yB2) / 2;
      const safeL = Math.min(tabL, Math.max(15, segTop - 20));
      tabsY.push([mid - safeL / 2, mid + safeL / 2]);
    }

    const xL = tabD, xR = tabD + bodyW;
    const ch = Math.min(m.tabChamfer || 1.5, Math.max(0, tabD - 0.1), tabL * 0.35);
    const pts = [
      { x: xL + reliefW, y: 0 }, { x: xR - reliefW, y: 0 },
      { x: xR - reliefW, y: yB1 }, { x: xR, y: yB1 },
    ];
    // Right tabs with exact 1.5 mm x 45° lead-in chamfers on outer corners!
    for (const [ty0, ty1] of tabsY) {
      pts.push({ x: xR, y: ty0 });
      if (ch > 0.05) {
        pts.push({ x: totalW - ch, y: ty0 });
        pts.push({ x: totalW, y: ty0 + ch });
        pts.push({ x: totalW, y: ty1 - ch });
        pts.push({ x: totalW - ch, y: ty1 });
      } else {
        pts.push({ x: totalW, y: ty0 }, { x: totalW, y: ty1 });
      }
      pts.push({ x: xR, y: ty1 });
    }
    pts.push(
      { x: xR, y: yB2 }, { x: xR - reliefW, y: yB2 },
      { x: xR - reliefW, y: flatH }, { x: xL + reliefW, y: flatH },
      { x: xL + reliefW, y: yB2 }, { x: xL, y: yB2 }
    );
    // Left tabs with exact 1.5 mm x 45° lead-in chamfers on outer corners!
    for (let i = tabsY.length - 1; i >= 0; i--) {
      const [ty0, ty1] = tabsY[i];
      pts.push({ x: xL, y: ty1 });
      if (ch > 0.05) {
        pts.push({ x: ch, y: ty1 });
        pts.push({ x: 0, y: ty1 - ch });
        pts.push({ x: 0, y: ty0 + ch });
        pts.push({ x: ch, y: ty0 });
      } else {
        pts.push({ x: 0, y: ty1 }, { x: 0, y: ty0 });
      }
      pts.push({ x: xL, y: ty0 });
    }
    pts.push({ x: xL, y: yB1 }, { x: xL + reliefW, y: yB1 });

    const outer = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.01) outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }

    const bendLines = [yB1, yB2].map(yb => ({
      x1: xL, y1: yb, x2: xR, y2: yb, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}`,
    }));

    const cutLengthMm = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const areaMm2 = bodyW * flatH + 2 * tabsY.length * tabL * tabD;

    return {
      id: `GAZISTE${idSuffix}`,
      nameHr: `Savijeno gazište${labelExtra} (U-lim 2×90°, Tab & Slot)`,
      category: 'tread',
      qty,
      flatW: round(totalW, 2),
      flatH: round(flatH, 2),
      thickness: t,
      bends: 2,
      outer, cutouts: [], holes: [], bendLines,
      tabsYLocal: tabsY.map(([a, b]) => [a - yB1, b - yB1]),
      cutLengthMm: round(cutLengthMm, 1),
      pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  /**
   * Inverted-U Folded Sheet Metal Tread for Central-Spine Tube Stairs:
   * Exact same 2×90° downward 50 mm lips (R_in = t / R_out = 2t, full width W),
   * with 4 punched laser Tab & Slot openings (+0.20 mm/side) centered over the vertical riser's LEFT & RIGHT walls!
   */
  function buildCentralTubeTreadFlatPattern(m, treadPlateDepthMm, qty, idSuffix = '', labelExtra = '') {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const lip = m.stepFrontLip;
    const bodyW = m.totalWidth; // full stair width W (no side stringers!)
    const segFront = lip - BD / 2;
    const segTop = treadPlateDepthMm - BD;
    const segBack = lip - BD / 2;
    const flatH = segFront + segTop + segBack;
    const yB1 = segFront;
    const yB2 = segFront + segTop;
    const tubeW = m.tubeW || 140;
    const tubeD = Math.min(m.tubeH || 140, Math.max(80, treadPlateDepthMm - 24));
    // Clean symmetric 2×90° U-tread with ZERO notch on front or rear 50 mm downward lips (spine clears cleanly underneath!)
    const outer = polygonToPrimitives([
      { x: 0, y: 0, r: 0 }, { x: bodyW, y: 0, r: 0 }, { x: bodyW, y: flatH, r: 0 }, { x: 0, y: flatH, r: 0 },
    ]);
    const bendLines = [yB1, yB2].map(yb => ({
      x1: 0, y1: yb, x2: bodyW, y2: yb, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}`,
    }));

    // ALWAYS 2+2 = 4 LONG Laser-cut Tab & Slot holes (+0.20 mm/side) on vertical riser's LEFT & RIGHT walls (NEVER 1 per wall!)
    const topUsable = Math.max(44, tubeD - 4 * t - 20);
    const topGap = Math.max(12, Math.min(18, tubeD * 0.11));
    const topTabL = round(Math.min(68, Math.max(26, (topUsable - topGap) * 0.5)), 1);
    const topTabXOff = round((topTabL + topGap) * 0.5, 2);
    const slotW = round(t + 2 * m.tabClearance, 2); // along X (width of tube wall)
    const slotL = round(topTabL + 2 * m.tabClearance, 2); // along Y (step depth)
    const halfZW = Math.max(20, (tubeW - t) * 0.5);
    const yOffs = [-topTabXOff, topTabXOff];
    const cutouts = [];
    const yMid = yB1 + segTop * 0.5;
    for (const zSign of [-1, 1]) {
      const cx = round(bodyW * 0.5 + zSign * halfZW, 2);
      for (const dy of yOffs) {
        const cy = round(yMid + dy, 2);
        cutouts.push({
          kind: 'slot', cx, cy, w: slotW, h: slotL, angleRad: 0,
          primitives: rectSlotPrimitives(cx, cy, slotW, slotL, 0),
        });
      }
    }
    const perim = 2 * (bodyW + flatH) + cutouts.length * 2 * (slotW + slotL);
    const areaMm2 = bodyW * flatH - cutouts.length * slotW * slotL;
    return {
      id: `GAZISTE${idSuffix}`,
      nameHr: `Savijeno U-gazište za centralnu cijev${labelExtra} (${bodyW} mm, 2×90° ${lip}mm, 4× utor)`,
      category: 'tread',
      qty,
      flatW: round(bodyW, 2),
      flatH: round(flatH, 2),
      thickness: t,
      bends: 2,
      outer, cutouts, holes: [], bendLines,
      cutLengthMm: round(perim, 1),
      pierces: 1 + cutouts.length,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  /**
   * Central Sloped RHS/SHS Spine Tube Part (ALWAYS 2+2 = 4 transverse top-face Tab & Slot laser cutouts per vertical riser!)
   */
  function buildCentralSpineTubePart(m, id, nameHr, lengthMm, risersCount, qty = 1) {
    const t = m.thickness;
    const tw = m.tubeW || 140, th = m.tubeH || 140;
    const len = round(Math.max(120, lengthMm), 1);
    const flatH = round(2 * (tw + th) - 4 * m.bendDeduction90, 1);
    const outer = polygonToPrimitives([
      { x: 0, y: 0, r: 0 }, { x: len, y: 0, r: 0 }, { x: len, y: flatH, r: 0 }, { x: 0, y: flatH, r: 0 },
    ]);
    // ALWAYS 2+2 = 4 LONG transverse slots per vertical riser (Front & Rear walls, NEVER 1 per wall!)
    const botUsable = Math.max(44, tw - 4 * t - 20);
    const botGap = Math.max(12, Math.min(18, tw * 0.11));
    const botTabW = round(Math.min(68, Math.max(26, (botUsable - botGap) * 0.5)), 1);
    const botTabZOff = round((botTabW + botGap) * 0.5, 2);
    const slotW = round(botTabW + 2 * m.tabClearance, 2);
    const slotH = round(t * 1.15 + 2 * m.tabClearance, 2);
    const cutouts = [];
    const nRows = Math.max(0, risersCount * 2);
    for (let i = 0; i < nRows; i++) {
      const cx = round(((i + 0.5) / Math.max(1, nRows)) * len, 1);
      if (cx > 18 && cx < len - 18) {
        for (const zSgn of [-1, 1]) {
          const cy = round(tw * 0.5 + zSgn * botTabZOff, 1);
          cutouts.push({
            kind: 'slot', cx, cy, w: slotH, h: slotW, angleRad: 0,
            primitives: rectSlotPrimitives(cx, cy, slotH, slotW, 0),
          });
        }
      }
    }
    const crossAreaMm2 = tw * th - Math.max(0, tw - 2 * t) * Math.max(0, th - 2 * t);
    const massKgEach = round((crossAreaMm2 * len * 1e-9) * STEEL_DENSITY_KG_M3, 2);
    const cutLen = round(2 * (tw + th) * 2 + cutouts.length * 2 * (slotW + slotH), 1);
    return {
      id, nameHr, category: 'tube', qty,
      flatW: len, flatH: th, thickness: t, bends: 0,
      tubeProfile: m.tubeProfile, tubeW: tw, tubeH: th, tubeLenMm: len,
      outer, cutouts, holes: [], bendLines: [],
      cutLengthMm: cutLen, pierces: 2 + cutouts.length,
      areaMm2: round(2 * (tw + th) * len, 1),
      massKgEach,
    };
  }

  /**
   * Same-Size Vertical Mitered Riser Tube Part (Front & Rear bottom Tabs into central spine + Left & Right top Tabs into U-tread!)
   */
  function buildVerticalRiserTubePart(m, id, nameHr, hFrontMm, hRearMm, qty) {
    const t = m.thickness;
    const tw = m.tubeW || 140, th = m.tubeH || 140;
    const hMax = round(Math.max(45, hFrontMm, hRearMm), 1);
    const hAvg = round(Math.max(35, (hFrontMm + hRearMm) * 0.5), 1);
    const perim = 2 * (tw + th);
    const outer = polygonToPrimitives([
      { x: 0, y: 0, r: 0 }, { x: th, y: 0, r: 0 }, { x: th, y: hMax, r: 0 }, { x: 0, y: round(Math.max(30, hRearMm), 1), r: 0 },
    ]);
    const crossAreaMm2 = tw * th - Math.max(0, tw - 2 * t) * Math.max(0, th - 2 * t);
    const massKgEach = round((crossAreaMm2 * hAvg * 1e-9) * STEEL_DENSITY_KG_M3, 2);
    return {
      id, nameHr, category: 'tube', qty,
      flatW: th, flatH: hMax, thickness: t, bends: 0,
      tubeProfile: m.tubeProfile, tubeW: tw, tubeH: th, tubeLenMm: hMax,
      outer, cutouts: [], holes: [], bendLines: [],
      cutLengthMm: round(perim * 2.25, 1), pierces: 2,
      areaMm2: round(perim * hAvg, 1),
      massKgEach,
    };
  }

  /**
   * Heavy Central Anchor Plates (PL_GORNJA_C at upper AB slab + PL_DONJA_C at floor Y = 0, 4×Ø13 M12 + Tab & Slot!)
   */
  function buildCentralMountingPlates(m, topAngleRad) {
    const t = Math.max(8, m.thickness * 2); // heavy 8–12 mm central anchor plate
    const tw = m.tubeW || 140, th = m.tubeH || 140;
    const holeR = m.mountingHoleDia / 2;
    const makePlate = (id, nameHr, pw, ph) => {
      const outer = polygonToPrimitives([
        { x: 0, y: 0, r: 10 }, { x: pw, y: 0, r: 10 }, { x: pw, y: ph, r: 10 }, { x: 0, y: ph, r: 10 },
      ]);
      const mx = 28, my = 28;
      const holes = [
        { cx: mx, cy: my, r: holeR }, { cx: pw - mx, cy: my, r: holeR },
        { cx: pw - mx, cy: ph - my, r: holeR }, { cx: mx, cy: ph - my, r: holeR },
      ];
      const cutL = 2 * (pw + ph) + holes.length * 2 * Math.PI * holeR;
      const area = pw * ph - holes.length * Math.PI * holeR * holeR;
      return {
        id, nameHr, category: 'plate', qty: 1,
        flatW: round(pw, 1), flatH: round(ph, 1), thickness: m.thickness, bends: 0,
        outer, cutouts: [], holes, bendLines: [],
        cutLengthMm: round(cutL, 1), pierces: 1 + holes.length,
        areaMm2: round(area, 1),
        massKgEach: round((area * t * 1e-9) * STEEL_DENSITY_KG_M3, 2),
      };
    };
    const topH = Math.max(240, round(th / Math.cos(topAngleRad) + 70, 0));
    const botL = Math.max(360, round(th / Math.sin(Math.max(0.35, topAngleRad)) + th + 60, 0));
    const plateW = Math.max(220, tw + 90);
    return [
      makePlate('PL_GORNJA', `Gornja centralna sidrena ploča (${plateW}×${topH} mm, 4×Ø13 M12)`, plateW, topH),
      makePlate('PL_DONJA', `Donja centralna podna ploča (${plateW}×${botL} mm, 4×Ø13 M12 — pod stupić #1 + stopu kićme)`, plateW, botL),
    ];
  }

  /**
   * Modular L-Profile Left & Right Stringer segments (1× 90° bend at bottom inward flange).
   */
  function buildFlightStringerSegments(m, flight, treadPart, topBlends) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const webH = m.stringerHeight;
    const flangeW = m.stringerFlange;
    const totalSlope = flight.slopeLength;

    const fBot = flangeW - BD / 2;
    const webFlat = webH - BD / 2;
    const flatH = fBot + webFlat;
    const yBendBot = fBot;
    const yBendTop = flatH;

    const alpha = flight.angleRad;
    const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
    const nos = m.treadNosing || 0;
    const R = flight.riserHeight;
    const riseTotal = flight.riseTotal;
    const runTotal = flight.run;

    // Exact slope coordinates relative to Step 1 sharp nosing (-nos, R):
    //   x(s, v) = -nos + s*cosA + v*sinA
    //   y(s, v) = R    + s*sinA - v*cosA
    // Bottom floor seat cut (y = 0) computed independently per side (L / R):
    //   - default (removeBottomNose = false): full sloped nose continuing down to floor y = 0 (max stability)
    //   - removeBottomNose = true:            vertical front drop flush with Step 1 (x = -nos, y: R -> 0) + floor cut
    const sBotFloor = (webH * cosA - R) / sinA; // exact point where bottom bend line hits floor y = 0!
    // Top vertical plumb cut against upper concrete slab (x = runTotal, y <= riseTotal):
    const sTopTop = Math.min((runTotal + nos) / cosA, (riseTotal - R) / sinA);
    const sTopBot = ((runTotal + nos) - webH * sinA) / cosA;
    const usableSlope = Math.max(400, sTopTop);

    const segBounds = [0];
    if (m.enableSplit && m.maxSegmentLen >= 600 && usableSlope > m.maxSegmentLen) {
      const nSegs = Math.ceil(usableSlope / m.maxSegmentLen);
      let cur = m.maxSegmentLen;
      while (cur < usableSlope - 150) {
        segBounds.push(round(cur, 2));
        cur += m.maxSegmentLen;
      }
      if (usableSlope - segBounds[segBounds.length - 1] < 400 && nSegs >= 2) {
        segBounds.length = 1;
        for (let i = 1; i < nSegs; i++) segBounds.push(round((usableSlope * i) / nSegs, 2));
      }
    }
    segBounds.push(round(usableSlope, 2));

    const segments = [];
    const slotW = m.tabLength + 2 * m.tabClearance;
    const slotH = t + 2 * m.tabClearance;

    const treadMidS = [];
    for (let i = 1; i <= flight.treads; i++) {
      // Exact position of step i relative to Step 1 sharp nosing (-nos, R)
      const xFront = (i - 1) * flight.going - nos;
      const xCenter = xFront + flight.treadPlateDepth / 2;
      const yTop = i * R - t / 2;
      const sCenter = (xCenter + nos) * cosA + (yTop - R) * sinA;
      const distBelowTopEdge = (xCenter + nos) * sinA - (yTop - R) * cosA;
      treadMidS.push({ idx: i, sCenter, distBelowTopEdge });
    }

    const prefix = flight.tag ? `${flight.tag}_` : '';
    const titlePrefix = flight.labelHr ? ` (${flight.labelHr})` : '';
    const spliceR = m.mountingHoleDia / 2;

    const buildOneSideSeg = (si, side) => {
      const s0 = segBounds[si], s1 = segBounds[si + 1];
      const isFirst = si === 0, isLast = si === segBounds.length - 2;
      const isRight = side === 'R';
      const relief = round(m.reliefWidth, 2);
      const isUpperFlight = flight.id === 'upper' || ((flight.startY || 0) > 1);
      const cutNose = isUpperFlight || (isRight ? !!m.removeBottomNoseRight : !!m.removeBottomNoseLeft);
      const isSlopedFoot = !cutNose;
      const sBotUpperPlumb = -webH * Math.tan(alpha);
      const sBotFront = isUpperFlight ? sBotUpperPlumb : (isSlopedFoot ? (-R / sinA) : (-R * sinA));
      const vBotFront = isUpperFlight ? webH : (isSlopedFoot ? 0 : Math.min(webH - 1, R * cosA));

      // Local X origin shifts so first segment starts at x = 0
      const sOrig = isFirst ? Math.min(s0, sBotFront) : s0;
      const sRightMax = isLast ? Math.max(sTopTop, sTopBot) : s1;
      const segLen = round(sRightMax - sOrig, 2);

      const xTopL = round((isFirst ? 0 : s0) - sOrig, 2);
      const xTopR = round((isLast ? sTopTop : s1) - sOrig, 2);
      const xBotL = round((isFirst ? (isUpperFlight ? sBotUpperPlumb : Math.max(sBotFront + 10, sBotFloor)) : s0) - sOrig, 2);
      const xBotR = round((isLast ? (isUpperFlight ? sTopBot : Math.max(sBotFloor + 40, sTopBot)) : s1) - sOrig, 2);
      const xFlL = round(xBotL + (isFirst ? 0 : relief), 2);
      const xFlR = round(xBotR - (isLast ? 0 : relief), 2);
      const yFrontFloor = round(flatH - vBotFront, 2);

      const bSide = topBlends && topBlends[side];
      const endBlendPts = (isLast && bSide && bSide.endPts) ? bSide.endPts : null;
      const startBlendPts = (isFirst && bSide && bSide.startPts) ? bSide.startPts : null;

      const pts = [];
      pts.push({ x: xFlL, y: 0 });
      pts.push({ x: xFlR, y: 0 });
      pts.push({ x: xFlR, y: yBendBot });
      if (!isLast && xFlR !== xBotR) pts.push({ x: xBotR, y: yBendBot });
      if (endBlendPts && endBlendPts.length) {
        // Trace from seam (last pt, dx=0) back to tangent P1 (first pt, dx<0) along top edge
        for (let bi = endBlendPts.length - 1; bi >= 0; bi--) {
          const [dx, dy] = endBlendPts[bi];
          pts.push({
            x: round(xTopR + dx * cosA + dy * sinA, 2),
            y: round(flatH - dx * sinA + dy * cosA, 2),
          });
        }
      } else {
        pts.push({ x: xTopR, y: flatH });
      }
      if (isFirst && isUpperFlight) {
        if (startBlendPts && startBlendPts.length) {
          // Trace from tangent P2 (last pt, dx>0) back to seam (first pt, dx=0)
          for (let bi = startBlendPts.length - 1; bi >= 0; bi--) {
            const [dx, dy] = startBlendPts[bi];
            pts.push({
              x: round(xTopL + dx * cosA + dy * sinA, 2),
              y: round(flatH - dx * sinA + dy * cosA, 2),
            });
          }
        } else {
          pts.push({ x: xTopL, y: flatH });
        }
        pts.push({ x: xBotL, y: yBendBot });       // Clean vertical plumb miter cut meeting upper corner winder L-stringer!
      } else if (isFirst) {
        if (!isSlopedFoot) pts.push({ x: xTopL, y: flatH });
        pts.push({ x: 0, y: yFrontFloor });        // Floor front tip (sloped nose or vertical Step-1 drop at y = 0)
        pts.push({ x: xBotL, y: yBendBot });       // Horizontal floor seat cut along y = 0 -> bottom bend!
      } else {
        pts.push({ x: xTopL, y: flatH });
        pts.push({ x: xBotL, y: yBendBot });
        if (xFlL !== xBotL) pts.push({ x: xFlL, y: yBendBot });
      }

      const maxFlatY = Math.max(flatH, ...pts.map(p => p.y));
      const finalPts = isRight ? pts.slice().reverse().map(p => ({ x: p.x, y: round(maxFlatY - p.y, 2) })) : pts;
      const outer = [];
      for (let i = 0; i < finalPts.length; i++) {
        const a = finalPts[i], b = finalPts[(i + 1) % finalPts.length];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 0.05) outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }

      const cutouts = [];
      for (const st of treadMidS) {
        const halfP = flight.treadPlateDepth / 2;
        const tabOffs = treadPart.tabsYLocal.map(([a, b]) => ((a + b) / 2) - halfP);
        for (const u of tabOffs) {
          const sx = st.sCenter + u * cosA;
          const distBelowTop = st.distBelowTopEdge + u * sinA;
          const localX = sx - sOrig;
          const localYBase = yBendTop - distBelowTop;
          if (localX > 18 && localX < segLen - 18 && localYBase > yBendBot + 10 && localYBase < yBendTop - 6) {
            const cy = isRight ? round(maxFlatY - localYBase, 2) : round(localYBase, 2);
            const ang = isRight ? alpha : -alpha;
            cutouts.push({
              kind: 'slot', cx: round(localX, 2), cy,
              w: round(slotW, 2), h: round(slotH, 2), angleRad: ang,
              primitives: rectSlotPrimitives(localX, cy, slotW, slotH, ang),
            });
          }
        }
      }

      // Segmenti obrazine se vare sučeono (bez rupa za vijke na spojevima); Ø13 rupe idu samo na PL_GORNJA / PL_DONJA
      const holes = [];

      const bendY = isRight ? round(maxFlatY - yBendBot, 2) : yBendBot;
      const bendLines = [
        { x1: xBotL, y1: bendY, x2: xBotR, y2: bendY, angle: 90, dir: 'UP', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      ];

      const outerLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
      const slotsLen = cutouts.length * 2 * (slotW + slotH);
      const holesLen = holes.length * 2 * Math.PI * spliceR;
      const areaMm2 = segLen * maxFlatY - cutouts.length * slotW * slotH - holes.length * Math.PI * spliceR * spliceR;

      return {
        id: `OBR_${prefix}${isRight ? 'D' : 'L'}_S${si + 1}`,
        nameHr: `${isRight ? 'Desna' : 'Lijeva'} L-obrazina${titlePrefix} — Segm. ${si + 1}/${segBounds.length - 1}${isFirst && cutNose ? ' (bez špica)' : ''}`,
        category: 'stringer',
        side, segIndex: si, sStart: s0, sEnd: s1, qty: 1,
        flatW: round(segLen, 2), flatH: round(maxFlatY, 2), thickness: t, bends: 1,
        outer, cutouts, holes, bendLines,
        cutLengthMm: round(outerLen + slotsLen + holesLen, 1),
        pierces: 1 + cutouts.length + holes.length,
        areaMm2: round(areaMm2, 1),
        massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
      };
    };

    for (let si = 0; si < segBounds.length - 1; si++) {
      segments.push(buildOneSideSeg(si, 'L'));
      segments.push(buildOneSideSeg(si, 'R'));
    }
    return { segments, segBounds };
  }

  function buildLandingTray(m, lw, ld) {
    const t = m.thickness;
    const BD = m.bendDeduction90;
    const lip = 60;
    const flatW = round(lw + 2 * (lip - BD / 2), 2);
    const flatH = round(ld + 2 * (lip - BD / 2), 2);
    const notch = round(lip - BD / 2, 2);
    const pts = [
      { x: notch, y: 0 }, { x: flatW - notch, y: 0 },
      { x: flatW - notch, y: notch }, { x: flatW, y: notch },
      { x: flatW, y: flatH - notch }, { x: flatW - notch, y: flatH - notch },
      { x: flatW - notch, y: flatH }, { x: notch, y: flatH },
      { x: notch, y: flatH - notch }, { x: 0, y: flatH - notch },
      { x: 0, y: notch }, { x: notch, y: notch },
    ];
    const outer = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      outer.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    const bendLines = [
      { x1: notch, y1: notch, x2: flatW - notch, y2: notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: notch, y1: flatH - notch, x2: flatW - notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: notch, y1: notch, x2: notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
      { x1: flatW - notch, y1: notch, x2: flatW - notch, y2: flatH - notch, angle: 90, dir: 'DN', r: m.bendRadius, label: `90° R${m.bendRadius}` },
    ];
    const cutLen = outer.reduce((s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1), 0);
    const areaMm2 = flatW * flatH - 4 * notch * notch;
    return {
      id: 'PODEST',
      nameHr: `Savijeni čelični podest (${round(lw,0)}×${round(ld,0)} mm)`,
      category: 'landing', qty: 1,
      flatW, flatH, thickness: t, bends: 4,
      outer, cutouts: [], holes: [], bendLines,
      cutLengthMm: round(cutLen, 1), pierces: 1,
      areaMm2: round(areaMm2, 1),
      massKgEach: round((areaMm2 * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };
  }

  function buildMountingPlates(m, topAngleRad, botGoing) {
    const t = m.thickness;
    const plateW = m.stringerFlange;
    const topH = round(Math.max(180, m.stringerHeight / Math.cos(topAngleRad)), 2);
    const r = Math.min(m.cornerFillet, plateW * 0.25);
    const holeR = m.mountingHoleDia / 2;
    const d12 = Math.max(60, m.riserHeight - 50);
    const yTop1 = topH - 30;
    const yBot1 = Math.max(30, yTop1 - d12);
    const topHoles = [
      { cx: 25, cy: round(yBot1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yBot1, 2), r: holeR },
      { cx: 25, cy: round(yTop1, 2), r: holeR },
      { cx: round(plateW - 25, 2), cy: round(yTop1, 2), r: holeR },
    ];
    const topOuter = polygonToPrimitives([
      { x: 0, y: 0, r }, { x: plateW, y: 0, r }, { x: plateW, y: topH, r }, { x: 0, y: topH, r },
    ]);
    const topPerim = 2 * (plateW + topH) - (8 - 2 * Math.PI) * r + topHoles.length * 2 * Math.PI * holeR;
    const topArea = plateW * topH - topHoles.length * Math.PI * holeR * holeR;

    const topPlate = {
      id: 'PL_GORNJA',
      nameHr: 'Gornja priključna ploča (4×Ø13 M12)',
      category: 'plate', qty: 2,
      flatW: round(plateW, 2), flatH: round(topH, 2), thickness: t, bends: 0,
      outer: topOuter, cutouts: [], holes: topHoles, bendLines: [],
      cutLengthMm: round(topPerim, 1), pierces: 1 + topHoles.length,
      areaMm2: round(topArea, 1),
      massKgEach: round((topArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    const botL = round(Math.max(180, botGoing * 0.9), 2);
    const botHoles = [
      { cx: round(plateW / 2, 2), cy: 35, r: holeR },
      { cx: round(plateW / 2, 2), cy: round(botL - 35, 2), r: holeR },
    ];
    const botOuter = polygonToPrimitives([
      { x: 0, y: 0, r }, { x: plateW, y: 0, r }, { x: plateW, y: botL, r }, { x: 0, y: botL, r },
    ]);
    const botPerim = 2 * (plateW + botL) - (8 - 2 * Math.PI) * r + botHoles.length * 2 * Math.PI * holeR;
    const botArea = plateW * botL - botHoles.length * Math.PI * holeR * holeR;

    const botPlate = {
      id: 'PL_DONJA',
      nameHr: 'Donja podna sidrena ploča (2×Ø13 M12)',
      category: 'plate', qty: 2,
      flatW: round(plateW, 2), flatH: round(botL, 2), thickness: t, bends: 0,
      outer: botOuter, cutouts: [], holes: botHoles, bendLines: [],
      cutLengthMm: round(botPerim, 1), pierces: 1 + botHoles.length,
      areaMm2: round(botArea, 1),
      massKgEach: round((botArea * t * 1e-9) * STEEL_DENSITY_KG_M3, 3),
    };

    return [topPlate, botPlate];
  }

  /* ==================== MASTER MODEL SOLVER ==================== */
  function computeStairsModel(userCfg) {
    const cfg = Object.assign({}, DEFAULT_CONFIG, userCfg || {});
    const std = buildEffectiveStandard(cfg);
    cfg.rMin = std.rMin; cfg.rMax = std.rMax;
    cfg.gMin = std.gMin; cfg.gMax = std.gMax;

    cfg.shape = ['straight', 'l_shaped', 'u_shaped', 'custom_cad'].includes(cfg.shape) ? cfg.shape : 'straight';
    cfg.turnStyle = cfg.turnStyle === 'platform' ? 'platform' : 'winders';
    cfg.cadWallSide = cfg.cadWallSide === 'left' ? 'left' : 'right';
    if (!Array.isArray(cfg.cadWallPts) || cfg.cadWallPts.length < 2) {
      cfg.cadWallPts = CAD_PRESETS.z_shape.pts.map(p => [p[0], p[1]]);
    }
    cfg.totalHeight = clamp(Number(cfg.totalHeight) || 2918, 900, 5000);
    cfg.totalRun = clamp(Number(cfg.totalRun) || 4542, 1200, 9000);
    cfg.totalWidth = clamp(Number(cfg.totalWidth) || 1000, 600, 1600);
    cfg.planLengthA = clamp(Number(cfg.planLengthA) || 3600, cfg.totalWidth + 700, 7500);
    cfg.planDepthB = clamp(Number(cfg.planDepthB) || 2600, cfg.shape === 'u_shaped' ? cfg.totalWidth * 2 + 60 : cfg.totalWidth + 600, 6500);
    cfg.uGap = clamp(Number(cfg.uGap) || 140, 40, 1000);
    cfg.topSlabThickness = clamp(Number(cfg.topSlabThickness) || 220, 100, 400);
    cfg.treadNosing = clamp(Number(cfg.treadNosing) || 0, 0, 40);
    cfg.thickness = clamp(Number(cfg.thickness) || 4, 4, 6);
    cfg.sheetMaterial = (cfg.sheetMaterial === 'galvanized_sheet' && cfg.thickness === 4) ? 'galvanized_sheet' : 'black_steel';
    const isGalvSheet = cfg.sheetMaterial === 'galvanized_sheet';
    const sheetMaterialLabel = isGalvSheet ? 'Pocinčani lim DX51D (4 mm)' : 'Crni čelik S235/S355';
    const assistGas = isGalvSheet ? 'N2' : 'O2';
    const assistGasLabel = isGalvSheet ? 'Dušik (N₂ · 14–16 bar)' : 'Kisik (O₂)';
    cfg.kFactor = clamp(Number(cfg.kFactor) || 0.5, 0.25, 0.55);
    cfg.reliefRatio = clamp(Number(cfg.reliefRatio) || 0.5, 0.1, 1.5);
    cfg.bendRadius = cfg.autoBendRadius ? round(cfg.thickness * 1.0, 2) : clamp(Number(cfg.bendRadius) || 4, 1.5, 16);
    cfg.stringerThroat = clamp(Number(cfg.stringerThroat ?? 20), 5, 200);
    cfg.removeBottomNoseLeft = !!cfg.removeBottomNoseLeft;
    cfg.removeBottomNoseRight = !!cfg.removeBottomNoseRight;
    cfg.stringerFlange = clamp(Number(cfg.stringerFlange) || 80, 50, 130);
    cfg.stepFrontLip = clamp(Number(cfg.stepFrontLip) || 50, 30, 80);
    cfg.stepReturnLip = clamp(Number(cfg.stepReturnLip) || 20, 12, 45);
    cfg.tabCount = clamp(Math.round(Number(cfg.tabCount) || 2), 1, 4);
    cfg.tabLength = clamp(Number(cfg.tabLength) || 30, 15, 60);
    cfg.tabChamfer = clamp(Number(cfg.tabChamfer ?? 1.5), 0, 5);
    cfg.tabClearance = clamp(Number(cfg.tabClearance) || 0.2, 0.05, 0.5);
    cfg.maxSegmentLen = clamp(Number(cfg.maxSegmentLen) || 1980, 1000, 2980);
    cfg.partSpacing = clamp(Number(cfg.partSpacing) || 8, 2, 25);
    cfg.sheetMargin = clamp(Number(cfg.sheetMargin) || 10, 5, 30);

    // Sheet metal bending & thickness-scaled Tab & Slot weld pocket / chamfer rules:
    //   t=4mm -> pocket 1.0mm, tab 3.0mm, C1.5
    //   t=5mm -> pocket 1.5mm, tab 3.5mm, C1.75
    //   t=6mm -> pocket 2.0mm, tab 4.0mm, C2.0
    const bendAllowance90 = (Math.PI / 2) * (cfg.bendRadius + cfg.kFactor * cfg.thickness);
    const ossb90 = cfg.bendRadius + cfg.thickness;
    const bendDeduction90 = 2 * ossb90 - bendAllowance90;
    const reliefWidth = cfg.reliefRatio * cfg.thickness;
    const clearWidth = cfg.totalWidth - 2 * cfg.thickness;
    const autoWeldPocket = round(Math.max(1.0, 0.5 * cfg.thickness - 1.0), 2);
    const tabDepth = round(Math.max(2.0, cfg.thickness - autoWeldPocket), 2);
    const autoTabChamfer = round(tabDepth * 0.5, 2);
    cfg.tabWeldPocket = autoWeldPocket;
    cfg.tabChamfer = autoTabChamfer;

    const flights = [];
    let landing = null;
    let customCad = null;
    let totalRises = 17;
    let totalVisibleTreads = 16;

    if (cfg.shape === 'straight') {
      totalRises = cfg.stepCountMode === 'auto'
        ? solveOptimalRises(cfg.totalHeight, cfg.totalRun, cfg.useUpperFloorAsTopStep, cfg)
        : clamp(Math.round(Number(cfg.manualRises) || 17), 3, 34);
      const riserHeight = cfg.totalHeight / totalRises;
      totalVisibleTreads = cfg.useUpperFloorAsTopStep ? (totalRises - 1) : totalRises;

      // EXACT ZERO-GAP GOING: X is spanned cleanly by all `totalVisibleTreads` horizontal goings!
      const going = cfg.totalRun / totalVisibleTreads;
      const treadPlateDepth = going + cfg.treadNosing;

      // True step pitch angle is atan2(R, G) — matches the stringer angle along the step noses!
      const stepAngleRad = Math.atan2(riserHeight, going);
      const slopeLength = Math.hypot(cfg.totalRun, cfg.useUpperFloorAsTopStep ? (cfg.totalHeight - riserHeight) : cfg.totalHeight) + Math.hypot(going, riserHeight) * (cfg.useUpperFloorAsTopStep ? 1 : 0);

      const ev = evaluateStepCandidate(riserHeight, going, std);
      flights.push({
        id: 'main', tag: '', labelHr: '',
        rises: totalRises, treads: totalVisibleTreads,
        run: cfg.totalRun, riseTotal: cfg.totalHeight,
        riserHeight, going, treadDepth: going, treadPlateDepth,
        slopeLength: Math.hypot(cfg.totalRun, cfg.totalHeight),
        angleRad: stepAngleRad,
        angleDeg: round(stepAngleRad * RAD2DEG, 2),
        blondel: round(ev.blondel, 1),
        safety: round(ev.safety, 1),
        comfort: round(ev.comfort, 1),
        evalResult: ev,
        startY: 0,
      });
    } else if (cfg.shape === 'l_shaped') {
      const isWinders = cfg.turnStyle === 'winders';
      const lw = isWinders ? computeLWinderParams(cfg.totalWidth, cfg.planLengthA, cfg.planDepthB) : null;
      const turnRises = isWinders ? 5 : 1;
      if (cfg.flightDistMode === 'auto') {
        const sug = suggestIdealDistribution(cfg);
        cfg.lowerFlightTreads = sug.lowerFlightTreads;
        cfg.upperFlightTreads = sug.upperFlightTreads;
      }
      const nLow = clamp(Math.round(Number(cfg.lowerFlightTreads) || (isWinders ? 3 : 6)), isWinders ? 1 : 2, 16);
      const nUp = clamp(Math.round(Number(cfg.upperFlightTreads) || (isWinders ? 8 : 9)), 2, 16);
      cfg.lowerFlightTreads = nLow;
      cfg.upperFlightTreads = nUp;
      const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
      totalRises = nLow + turnRises + nUp + topAdj;
      const riserHeight = cfg.totalHeight / totalRises;
      const turnEntryY = (nLow + 1) * riserHeight;
      const turnExitY = (nLow + turnRises) * riserHeight;

      const landW = cfg.totalWidth, landD = cfg.totalWidth;
      const turnSpan = isWinders ? lw.turnSpan : landW;
      const lowRun = Math.max(360, cfg.planDepthB - turnSpan);
      const upRun = Math.max(500, cfg.planLengthA - turnSpan);
      const lowRise = turnEntryY;
      const upRise = cfg.totalHeight - turnExitY;

      const lowGoing = lowRun / nLow;
      const upGoing = upRun / nUp;

      const lowAngle = Math.atan2(riserHeight, lowGoing);
      const upAngle = Math.atan2(riserHeight, upGoing);
      const evLow = evaluateStepCandidate(riserHeight, lowGoing, std);
      const evUp = evaluateStepCandidate(riserHeight, upGoing, std);

      flights.push({
        id: 'lower', tag: 'DONJI', labelHr: 'Donji krak',
        rises: nLow + 1, treads: nLow, run: lowRun, riseTotal: lowRise,
        riserHeight, going: lowGoing, treadDepth: lowGoing, treadPlateDepth: lowGoing + cfg.treadNosing,
        slopeLength: Math.hypot(lowRun, lowRise),
        angleRad: lowAngle, angleDeg: round(lowAngle * RAD2DEG, 2),
        blondel: round(evLow.blondel, 1), safety: round(evLow.safety, 1), comfort: round(evLow.comfort, 1),
        evalResult: evLow, startY: 0,
      });
      flights.push({
        id: 'upper', tag: 'GORNJI', labelHr: 'Gornji krak',
        rises: nUp + topAdj, treads: nUp, run: upRun, riseTotal: upRise,
        riserHeight, going: upGoing, treadDepth: upGoing, treadPlateDepth: upGoing + cfg.treadNosing,
        slopeLength: Math.hypot(upRun, upRise),
        angleRad: upAngle, angleDeg: round(upAngle * RAD2DEG, 2),
        blondel: round(evUp.blondel, 1), safety: round(evUp.safety, 1), comfort: round(evUp.comfort, 1),
        evalResult: evUp, startY: turnExitY,
      });
      const winderSteps = isWinders ? buildWinderSteps('l_shaped', landW, landD, nLow + 1, nLow * riserHeight, riserHeight, lw.dIn) : [];
      landing = {
        width: landW, depth: landD,
        turnStyle: cfg.turnStyle, turnRises,
        dIn: isWinders ? lw.dIn : 0,
        turnSpan: round(turnSpan, 1),
        elevationY: round(turnEntryY, 1),
        exitY: round(turnExitY, 1),
        winderSteps,
      };
      totalVisibleTreads = nLow + nUp + (isWinders ? turnRises : 0);
    } else if (cfg.shape === 'custom_cad') {
      // HYBRID 3D CAD POLYLINE STAIR SOLVER (Per-segment Vanjska / Unutarnja line offset!)
      // Supports ANY number of legs, left/right 90° turns (I, L, U, Z, S, 3-turn C) AND custom angles (45°/135°)!
      const W = cfg.totalWidth;
      const isWinders = cfg.turnStyle === 'winders';

      // 1. Clean consecutive duplicate points (< 80 mm) -> user's exact drawn reference polyline drawnPts
      const rawPts = (cfg.cadWallPts || []).map(p => [Number(p[0]) || 0, Number(p[1]) || 0]);
      const drawnPts = [];
      for (const pt of rawPts) {
        if (drawnPts.length === 0 || Math.hypot(pt[0] - drawnPts[drawnPts.length - 1][0], pt[1] - drawnPts[drawnPts.length - 1][1]) >= 80) {
          drawnPts.push([round(pt[0], 1), round(pt[1], 1)]);
        }
      }
      if (drawnPts.length < 2) {
        drawnPts.length = 0;
        drawnPts.push([-2100, 0], [2100, 0]);
      }

      const nSeg = drawnPts.length - 1;
      const segDirs = [], segNorms = [], drawnLens = [];
      for (let i = 0; i < nSeg; i++) {
        const dx = drawnPts[i + 1][0] - drawnPts[i][0], dz = drawnPts[i + 1][1] - drawnPts[i][1];
        const L = Math.max(100, Math.hypot(dx, dz));
        const tx = dx / L, tz = dz / L;
        // Fixed Right-of-travel unit normal N_R = (-tz, tx) in XZ plane!
        segDirs.push([tx, tz]);
        segNorms.push([-tz, tx]);
        drawnLens.push(L);
      }

      // Compute turn direction at every interior vertex k = 1..nSeg-1 so each segment knows which side makes it Vanjska vs Unutarnja
      const turnSigns = [];
      for (let k = 1; k < nSeg; k++) {
        const T0 = segDirs[k - 1], T1 = segDirs[k];
        const cosA = clamp(T0[0] * T1[0] + T0[1] * T1[1], -0.985, 0.9999);
        const turnRad = Math.acos(cosA);
        const cross = T0[0] * T1[1] - T0[1] * T1[0];
        turnSigns.push((turnRad >= 0.08 && Math.abs(cross) >= 1e-4) ? Math.sign(cross) : 0);
      }

      const segSides = [], outerSides = [], isOuterLines = [], inwardNorms = [];
      const baseL = [], baseR = [];
      for (let i = 0; i < nSeg; i++) {
        const rawSide = (Array.isArray(cfg.cadSegSides) && (cfg.cadSegSides[i] === 'left' || cfg.cadSegSides[i] === 'right'))
          ? cfg.cadSegSides[i]
          : (cfg.cadWallSide === 'left' ? 'left' : 'right');
        segSides.push(rawSide);
        let oSide = 'left';
        if (i < nSeg - 1 && turnSigns[i] !== 0) oSide = turnSigns[i] > 0 ? 'right' : 'left';
        else if (i > 0 && turnSigns[i - 1] !== 0) oSide = turnSigns[i - 1] > 0 ? 'right' : 'left';
        outerSides.push(oSide);
        isOuterLines.push(rawSide === oSide);
        const NR = segNorms[i];
        inwardNorms.push(rawSide === 'right' ? [NR[0], NR[1]] : [-NR[0], -NR[1]]);
        // Corridor edges: V_L (left-of-travel edge) & V_R (right-of-travel edge, always +W*N_R from V_L!)
        if (rawSide === 'right') {
          baseL.push([drawnPts[i][0], drawnPts[i][1]]);
          baseR.push([drawnPts[i][0] + W * NR[0], drawnPts[i][1] + W * NR[1]]);
        } else {
          baseL.push([drawnPts[i][0] - W * NR[0], drawnPts[i][1] - W * NR[1]]);
          baseR.push([drawnPts[i][0], drawnPts[i][1]]);
        }
      }

      // 2. Intersect corridor edges to obtain continuous Left-of-travel (P = V_L) and Right-of-travel (Q = V_R) miter polylines!
      const intersect2D = (aPt, aDir, bPt, bDir, fallbackPt) => {
        const denom = aDir[0] * bDir[1] - aDir[1] * bDir[0];
        if (Math.abs(denom) < 1e-4) return fallbackPt;
        const rx = bPt[0] - aPt[0], rz = bPt[1] - aPt[1];
        const t = (rx * bDir[1] - rz * bDir[0]) / denom;
        const px = aPt[0] + t * aDir[0], pz = aPt[1] + t * aDir[1];
        if (!Number.isFinite(px) || !Number.isFinite(pz)) return fallbackPt;
        return [round(px, 2), round(pz, 2)];
      };

      const P = new Array(nSeg + 1); // V_L (Left-of-travel wall, inward normal = +N_R => sideSign = +1!)
      const Q = new Array(nSeg + 1); // V_R (Right-of-travel wall, inward normal = -N_R)
      const sideSign = 1;
      P[0] = [baseL[0][0], baseL[0][1]];
      Q[0] = [baseR[0][0], baseR[0][1]];
      P[nSeg] = [baseL[nSeg - 1][0] + drawnLens[nSeg - 1] * segDirs[nSeg - 1][0], baseL[nSeg - 1][1] + drawnLens[nSeg - 1] * segDirs[nSeg - 1][1]];
      Q[nSeg] = [baseR[nSeg - 1][0] + drawnLens[nSeg - 1] * segDirs[nSeg - 1][0], baseR[nSeg - 1][1] + drawnLens[nSeg - 1] * segDirs[nSeg - 1][1]];

      const cornerMeta = []; // one per interior vertex k = 1..nSeg-1
      for (let k = 1; k < nSeg; k++) {
        const T0 = segDirs[k - 1], T1 = segDirs[k];
        const N0 = segNorms[k - 1];
        const cosA = clamp(T0[0] * T1[0] + T0[1] * T1[1], -0.985, 0.9999);
        const turnRad = Math.acos(cosA);
        const denom = T0[0] * T1[1] - T0[1] * T1[0];
        const endL0 = [baseL[k - 1][0] + drawnLens[k - 1] * T0[0], baseL[k - 1][1] + drawnLens[k - 1] * T0[1]];
        const endR0 = [baseR[k - 1][0] + drawnLens[k - 1] * T0[0], baseR[k - 1][1] + drawnLens[k - 1] * T0[1]];
        if (turnRad < 0.08 || Math.abs(denom) < 1e-4) {
          P[k] = [(endL0[0] + baseL[k][0]) / 2, (endL0[1] + baseL[k][1]) / 2];
          Q[k] = [(endR0[0] + baseR[k][0]) / 2, (endR0[1] + baseR[k][1]) / 2];
          cornerMeta.push({ k, active: false, turnRad: 0, pIsOuter: true, miterDist: 0, nW: 0, innerExt: 0, outerExt: 0 });
          continue;
        }
        P[k] = intersect2D(baseL[k - 1], T0, baseL[k], T1, endL0);
        Q[k] = intersect2D(baseR[k - 1], T0, baseR[k], T1, endR0);
        // pIsOuter: true if V_L (left-of-travel wall) bends around the OUTSIDE of the turn (right turn => T1 · N_R > 0)
        const pIsOuter = (T1[0] * N0[0] + T1[1] * N0[1]) > 0;
        const miterDist = clamp(W * Math.tan(turnRad / 2), 0, W * 1.9);
        const turnDeg = turnRad * RAD2DEG;
        const nW = isWinders ? (turnDeg < 62 ? 3 : 5) : 1;
        const dInBase = isWinders ? 110 : 0;
        const innerExt = isWinders ? (nW * 0.5) * dInBase : Math.max(0, turnDeg < 75 ? 90 : 0);
        const outerExt = miterDist + innerExt;
        cornerMeta.push({
          k, active: true, turnRad, turnDeg: round(turnDeg, 1), pIsOuter, miterDist, nW, dIn: dInBase,
          innerExt, innerExtIn: innerExt, innerExtOut: innerExt, outerExt,
        });
      }

      // Exact corridor lengths along V_L between consecutive miter corners (handles mixed Vanjska/Unutarnja transitions automatically!)
      const segLens = [];
      for (let i = 0; i < nSeg; i++) {
        const T = segDirs[i];
        const lCor = (P[i + 1][0] - P[i][0]) * T[0] + (P[i + 1][1] - P[i][1]) * T[1];
        segLens.push(Math.max(80, lCor));
      }

      // If two same-direction 90° corners sit tightly back-to-back forming a compact 180° U-turn, use 3 + 3 = 6 balanced winders
      // (matching DIN 18065 & our U-Oblik standard instead of stuffing 10 steep winders into a narrow U-gap!)
      if (isWinders) {
        for (let i = 1; i < nSeg - 1; i++) {
          const cStart = cornerMeta[i - 1], cEnd = cornerMeta[i];
          if (cStart && cStart.active && cEnd && cEnd.active && cStart.pIsOuter === cEnd.pIsOuter) {
            const minSpan = (cStart.pIsOuter ? cStart.miterDist : 0) + (cEnd.pIsOuter ? cEnd.miterDist : 0) + 460;
            if (segLens[i] < minSpan && cStart.nW === 5 && cEnd.nW === 5) {
              cStart.nW = 3; cEnd.nW = 3;
            }
          }
        }
      }

      // 3. Independently trim ONLY the touching wing (innerExtOut / innerExtIn) on tight segments so free outer legs keep full 275 mm smooth curve wings!
      const trimStartP = new Array(nSeg).fill(0);
      const trimEndP   = new Array(nSeg).fill(0);
      const trimStartQ = new Array(nSeg).fill(0);
      const trimEndQ   = new Array(nSeg).fill(0);

      for (let i = 0; i < nSeg; i++) {
        const cStart = i > 0 ? cornerMeta[i - 1] : null;
        const cEnd   = i < nSeg - 1 ? cornerMeta[i] : null;
        const reqStart = (cStart && cStart.active) ? (cStart.pIsOuter ? (cStart.miterDist + cStart.innerExtOut) : cStart.innerExtOut) : 0;
        const reqEnd   = (cEnd && cEnd.active)     ? (cEnd.pIsOuter   ? (cEnd.miterDist   + cEnd.innerExtIn)    : cEnd.innerExtIn)    : 0;
        if (reqStart + reqEnd > segLens[i]) {
          const availInner = Math.max(0, segLens[i]
            - ((cStart && cStart.active && cStart.pIsOuter) ? cStart.miterDist : 0)
            - ((cEnd && cEnd.active && cEnd.pIsOuter) ? cEnd.miterDist : 0));
          const curInner = ((cStart && cStart.active) ? cStart.innerExtOut : 0) + ((cEnd && cEnd.active) ? cEnd.innerExtIn : 0);
          if (curInner > 1e-3) {
            const scaleIn = clamp(availInner / curInner, 0, 1);
            if (cStart && cStart.active) cStart.innerExtOut = Math.max(0, cStart.innerExtOut * scaleIn);
            if (cEnd && cEnd.active)     cEnd.innerExtIn    = Math.max(0, cEnd.innerExtIn    * scaleIn);
          }
        }
      }

      for (const cm of cornerMeta) {
        if (!cm.active) continue;
        const prevIdx = cm.k - 1, nextIdx = cm.k;
        const outIn  = cm.miterDist + Math.max(0, cm.innerExtIn);
        const outOut = cm.miterDist + Math.max(0, cm.innerExtOut);
        cm.innerExt = (cm.innerExtIn + cm.innerExtOut) * 0.5;
        cm.outerExt = cm.miterDist + cm.innerExt;
        cm.dIn = isWinders ? round((cm.innerExtIn + cm.innerExtOut) / cm.nW, 1) : 0;
        trimEndP[prevIdx]   = cm.pIsOuter ? outIn  : cm.innerExtIn;
        trimEndQ[prevIdx]   = cm.pIsOuter ? cm.innerExtIn  : outIn;
        trimStartP[nextIdx] = cm.pIsOuter ? outOut : cm.innerExtOut;
        trimStartQ[nextIdx] = cm.pIsOuter ? cm.innerExtOut : outOut;
      }

      // 4. Build straight leg descriptors (exact entry/exit points on Wall A = P and Wall B = Q, clamped so a stub < W never folds backwards!)
      const legs = [];
      for (let i = 0; i < nSeg; i++) {
        const T = segDirs[i], N = segNorms[i];
        let tS = trimStartP[i], tE = trimEndP[i];
        if (tS + tE > segLens[i]) {
          const sum = Math.max(1e-3, tS + tE);
          tS = segLens[i] * (tS / sum);
          tE = segLens[i] - tS;
        }
        const pS = [P[i][0] + tS * T[0], P[i][1] + tS * T[1]];
        const pE = [P[i + 1][0] - tE * T[0], P[i + 1][1] - tE * T[1]];
        // Keep Q endpoints strictly between Q[i] and Q[i+1] so corner inner polylines NEVER self-intersect!
        const qSegDx = Q[i + 1][0] - Q[i][0], qSegDz = Q[i + 1][1] - Q[i][1];
        const qSegLen = Math.max(1e-3, Math.hypot(qSegDx, qSegDz));
        const projQ = (pt) => clamp(((pt[0] - Q[i][0]) * qSegDx + (pt[1] - Q[i][1]) * qSegDz) / (qSegLen * qSegLen), 0, 1);
        const fQs = projQ([pS[0] + W * N[0], pS[1] + W * N[1]]);
        const fQe = Math.max(fQs, projQ([pE[0] + W * N[0], pE[1] + W * N[1]]));
        const qS = [Q[i][0] + fQs * qSegDx, Q[i][1] + fQs * qSegDz];
        const qE = [Q[i][0] + fQe * qSegDx, Q[i][1] + fQe * qSegDz];
        const runLen = Math.max(0, (pE[0] - pS[0]) * T[0] + (pE[1] - pS[1]) * T[1]);
        const cS = [(pS[0] + qS[0]) / 2, (pS[1] + qS[1]) / 2];
        const cE = [(pE[0] + qE[0]) / 2, (pE[1] + qE[1]) / 2];
        legs.push({
          index: i, pStart: pS, pEnd: pE, qStart: qS, qEnd: qE, cStart: cS, cEnd: cE,
          dir: T, norm: N, inwardNorm: inwardNorms[i],
          wallLen: segLens[i], drawnLen: drawnLens[i],
          segSide: segSides[i], outerSide: outerSides[i], isOuterLine: isOuterLines[i],
          runLen: round(runLen, 1),
          treads: 0, startY: 0, endY: 0, riseTotal: 0, going: 0, angleRad: 0, angleDeg: 0,
        });
      }

      // 5. Global DIN 18065 / HRN Golden Middle step distribution across all straight legs + corners
      const activeCorners = cornerMeta.filter(c => c.active);
      const totalCornerRises = activeCorners.reduce((s, c) => s + c.nW, 0);
      const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
      const straightRunTotal = legs.reduce((s, l) => s + (l.runLen >= 160 ? l.runLen : 0), 0);
      const idealRises = clamp(Math.round(cfg.totalHeight / std.rTarget), Math.max(4, totalCornerRises + topAdj + 1), 36);
      let bestN = idealRises, bestScore = Infinity;
      for (let candN = Math.max(totalCornerRises + topAdj + 1, 4); candN <= 36; candN++) {
        const strTreads = candN - totalCornerRises - topAdj;
        if (strTreads < 1 && straightRunTotal >= 180) continue;
        const R = cfg.totalHeight / candN;
        const G = strTreads > 0 ? (straightRunTotal / strTreads) : std.gTarget;
        const ev = evaluateStepCandidate(R, G, std);
        if (ev.score < bestScore) { bestScore = ev.score; bestN = candN; }
      }
      const targetStrTreads = Math.max(0, bestN - totalCornerRises - topAdj);
      const activeLegs = legs.filter(l => l.runLen >= 160);
      if (activeLegs.length > 0 && targetStrTreads > 0) {
        let assigned = 0;
        for (const lg of activeLegs) {
          lg.treads = Math.max(1, Math.round((lg.runLen / Math.max(1, straightRunTotal)) * targetStrTreads));
          assigned += lg.treads;
        }
        // Adjust largest leg(s) so total straight treads match targetStrTreads
        let diff = targetStrTreads - assigned;
        const sortedLegs = activeLegs.slice().sort((a, b) => b.runLen - a.runLen);
        let guard = 0;
        while (diff !== 0 && guard++ < 40) {
          for (const lg of sortedLegs) {
            if (diff === 0) break;
            if (diff > 0) { lg.treads++; diff--; }
            else if (lg.treads > 1) { lg.treads--; diff++; }
          }
          if (diff < 0 && sortedLegs.every(l => l.treads <= 1)) break;
        }
      }
      const sumStraightTreads = legs.reduce((s, l) => s + l.treads, 0);
      totalRises = sumStraightTreads + totalCornerRises + topAdj;
      const riserHeight = cfg.totalHeight / totalRises;
      totalVisibleTreads = sumStraightTreads + (isWinders ? totalCornerRises : 0);

      // 6. Walk sequentially along legs & corners to assign exact elevations, slopes & winder polygons!
      const samplePoly2D = (ptsArr, s0, s1) => {
        const cum = [0];
        for (let i = 0; i < ptsArr.length - 1; i++) {
          cum.push(cum[i] + Math.hypot(ptsArr[i + 1][0] - ptsArr[i][0], ptsArr[i + 1][1] - ptsArr[i][1]));
        }
        const tot = cum[cum.length - 1];
        const ptAt = (s) => {
          const sc = clamp(s, 0, tot);
          for (let i = 0; i < ptsArr.length - 1; i++) {
            if (sc <= cum[i + 1] + 1e-4) {
              const segL = Math.max(1e-6, cum[i + 1] - cum[i]);
              const fr = clamp((sc - cum[i]) / segL, 0, 1);
              return [ptsArr[i][0] + (ptsArr[i + 1][0] - ptsArr[i][0]) * fr, ptsArr[i][1] + (ptsArr[i + 1][1] - ptsArr[i][1]) * fr];
            }
          }
          return ptsArr[ptsArr.length - 1];
        };
        const out = [ptAt(s0)];
        for (let i = 1; i < ptsArr.length - 1; i++) {
          if (cum[i] > s0 + 1 && cum[i] < s1 - 1) out.push(ptsArr[i]);
        }
        out.push(ptAt(s1));
        return out;
      };

      let curStep = 0;
      const cadCorners = [];
      for (let i = 0; i < nSeg; i++) {
        const lg = legs[i];
        lg.startStep = curStep;
        lg.startY = curStep * riserHeight;
        if (lg.treads > 0) {
          lg.going = lg.runLen / lg.treads;
          lg.angleRad = Math.atan2(riserHeight, lg.going);
          lg.angleDeg = round(lg.angleRad * RAD2DEG, 2);
          const isLastLeg = (i === nSeg - 1);
          const legRises = lg.treads + (isLastLeg ? topAdj : 1);
          lg.riseTotal = legRises * riserHeight;
          curStep += lg.treads;
          lg.endY = curStep * riserHeight;
          const ev = evaluateStepCandidate(riserHeight, lg.going, std);
          const fObj = {
            id: i === 0 ? 'lower' : (isLastLeg ? 'upper' : `mid_${i}`),
            tag: `K${i + 1}`,
            labelHr: `Krak ${i + 1}`,
            legIndex: i,
            rises: legRises,
            treads: lg.treads,
            run: lg.runLen,
            riseTotal: lg.riseTotal,
            riserHeight,
            going: lg.going,
            treadDepth: lg.going,
            treadPlateDepth: lg.going + cfg.treadNosing,
            slopeLength: Math.hypot(lg.runLen, lg.riseTotal),
            angleRad: lg.angleRad,
            angleDeg: lg.angleDeg,
            blondel: round(ev.blondel, 1),
            safety: round(ev.safety, 1),
            comfort: round(ev.comfort, 1),
            evalResult: ev,
            startY: lg.startY,
          };
          lg.flight = fObj;
          flights.push(fObj);
        } else {
          // Zero-tread straight connector (e.g. tight U-turn where two 90° corners touch!)
          lg.going = std.gTarget;
          lg.angleRad = Math.atan2(riserHeight, std.gTarget);
          lg.angleDeg = round(lg.angleRad * RAD2DEG, 2);
          lg.endY = lg.startY;
        }

        // Corner k = i + 1 following leg i
        if (i < nSeg - 1) {
          const cm = cornerMeta[i];
          if (cm && cm.active) {
            const nextLg = legs[i + 1];
            const pEntry = lg.pEnd, qEntry = lg.qEnd;
            const pExit  = nextLg.pStart, qExit = nextLg.qStart;
            const pCor = P[cm.k], qCor = Q[cm.k];
            const lenP1 = Math.hypot(pCor[0] - pEntry[0], pCor[1] - pEntry[1]);
            const lenP2 = Math.hypot(pExit[0] - pCor[0], pExit[1] - pCor[1]);
            const lenQ1 = Math.hypot(qCor[0] - qEntry[0], qCor[1] - qEntry[1]);
            const lenQ2 = Math.hypot(qExit[0] - qCor[0], qExit[1] - qCor[1]);

            const yEntryTop = (curStep + 1) * riserHeight; // exact top nosing height of winder #1!
            const yEndTop = (curStep + 1 + cm.nW) * riserHeight;
            const winderSteps = [];
            if (isWinders) {
              const polyP = [pEntry, pCor, pExit];
              const polyQ = [qEntry, qCor, qExit];
              const totP = lenP1 + lenP2, totQ = lenQ1 + lenQ2;
              for (let wi = 0; wi < cm.nW; wi++) {
                const f0 = wi / cm.nW, f1 = (wi + 1) / cm.nW;
                const arcP = samplePoly2D(polyP, f0 * totP, f1 * totP);
                const arcQ = samplePoly2D(polyQ, f0 * totQ, f1 * totQ).reverse();
                // Ensure consistent winding for ExtrudeGeometry
                const pts = arcP.concat(arcQ);
                winderSteps.push({
                  index: wi + 1,
                  cornerIndex: cadCorners.length + 1,
                  stepNum: curStep + wi + 1,
                  elevationY: round((curStep + wi + 1) * riserHeight, 2),
                  pts,
                  uP0: f0 * totP, uP1: f1 * totP,
                  uQ0: f0 * totQ, uQ1: f1 * totQ,
                });
              }
            }
            const cObj = {
              index: cadCorners.length + 1,
              vertexIndex: cm.k,
              prevLegIndex: i,
              nextLegIndex: i + 1,
              turnRad: cm.turnRad,
              turnDeg: cm.turnDeg,
              pIsOuter: cm.pIsOuter,
              turnStyle: cfg.turnStyle,
              nW: cm.nW,
              pEntry, pCor, pExit,
              qEntry, qCor, qExit,
              lenP1, lenP2, lenQ1, lenQ2,
              yEntry: yEntryTop,
              yMid: yEntryTop + (cm.nW * 0.5) * riserHeight,
              yEnd: yEndTop,
              platformY: (curStep + 1) * riserHeight,
              winderSteps,
              blendsP: null, blendsQ: null,
            };
            cadCorners.push(cObj);
            curStep += cm.nW;
          }
        }
      }

      // Guarantee at least one flight entry for downstream metrics/HUD
      if (flights.length === 0) {
        const gDef = std.gTarget;
        const aDef = Math.atan2(riserHeight, gDef);
        const ev = evaluateStepCandidate(riserHeight, gDef, std);
        flights.push({
          id: 'lower', tag: 'K1', labelHr: 'Krak 1', legIndex: 0,
          rises: totalRises, treads: 0, run: straightRunTotal, riseTotal: cfg.totalHeight,
          riserHeight, going: gDef, treadDepth: gDef, treadPlateDepth: gDef + cfg.treadNosing,
          slopeLength: Math.hypot(straightRunTotal, cfg.totalHeight),
          angleRad: aDef, angleDeg: round(aDef * RAD2DEG, 2),
          blondel: round(ev.blondel, 1), safety: round(ev.safety, 1), comfort: round(ev.comfort, 1),
          evalResult: ev, startY: 0,
        });
      }

      // Compute overall XZ footprint bounds for 2D plan & 3D camera framing
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const pt of drawnPts.concat(P, Q)) {
        if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minZ) minZ = pt[1]; if (pt[1] > maxZ) maxZ = pt[1];
      }
      customCad = {
        drawnPts,
        wallPts: P,
        oppPts: Q,
        segSides,
        sideSign,
        legs,
        corners: cadCorners,
        totalCornerRises,
        bounds: {
          minX, maxX, minZ, maxZ,
          w: Math.max(400, maxX - minX),
          d: Math.max(400, maxZ - minZ),
          cx: (minX + maxX) / 2,
          cz: (minZ + maxZ) / 2,
        },
      };
      // Populate synthetic landing summary for compliance/BOM compatibility
      landing = {
        width: W, depth: W, turnStyle: cfg.turnStyle, turnRises: totalCornerRises,
        elevationY: cadCorners.length ? cadCorners[0].yEntry : cfg.totalHeight / 2,
        exitY: cadCorners.length ? cadCorners[cadCorners.length - 1].yEnd : cfg.totalHeight / 2,
        winderSteps: cadCorners.reduce((arr, c) => arr.concat(c.winderSteps), []),
      };
    } else {
      // U-Shaped (180° return)
      const isWinders = cfg.turnStyle === 'winders';
      const turnRises = isWinders ? 6 : 1;
      if (cfg.flightDistMode === 'auto') {
        const sug = suggestIdealDistribution(cfg);
        cfg.lowerFlightTreads = sug.lowerFlightTreads;
        cfg.upperFlightTreads = sug.upperFlightTreads;
      }
      const nLow = clamp(Math.round(Number(cfg.lowerFlightTreads) || (isWinders ? 5 : 7)), 2, 16);
      const nUp = clamp(Math.round(Number(cfg.upperFlightTreads) || (isWinders ? 5 : 8)), 2, 16);
      cfg.lowerFlightTreads = nLow;
      cfg.upperFlightTreads = nUp;
      const topAdj = cfg.useUpperFloorAsTopStep ? 1 : 0;
      totalRises = nLow + turnRises + nUp + topAdj;
      const riserHeight = cfg.totalHeight / totalRises;
      const turnEntryY = (nLow + 1) * riserHeight;
      const turnExitY = (nLow + turnRises) * riserHeight;

      const uw = isWinders ? computeUWinderParams(cfg.totalWidth, cfg.planLengthA, cfg.planDepthB, cfg.uGap) : null;
      const landDepth = isWinders ? uw.turnDepth : cfg.totalWidth;
      const landWidth = isWinders ? uw.landW : Math.max(cfg.totalWidth * 2 + cfg.uGap, cfg.planDepthB);
      cfg.planDepthB = landWidth;
      cfg.uGap = round(landWidth - cfg.totalWidth * 2, 0);

      const flightRun = Math.max(500, cfg.planLengthA - landDepth);
      const lowRise = turnEntryY, upRise = cfg.totalHeight - turnExitY;
      const lowGoing = flightRun / nLow;
      const upGoing = flightRun / nUp;
      const lowAngle = Math.atan2(riserHeight, lowGoing);
      const upAngle = Math.atan2(riserHeight, upGoing);
      const evLow = evaluateStepCandidate(riserHeight, lowGoing, std);
      const evUp = evaluateStepCandidate(riserHeight, upGoing, std);

      flights.push({
        id: 'lower', tag: 'DONJI', labelHr: 'Donji krak',
        rises: nLow + 1, treads: nLow, run: flightRun, riseTotal: lowRise,
        riserHeight, going: lowGoing, treadDepth: lowGoing, treadPlateDepth: lowGoing + cfg.treadNosing,
        slopeLength: Math.hypot(flightRun, lowRise),
        angleRad: lowAngle, angleDeg: round(lowAngle * RAD2DEG, 2),
        blondel: round(evLow.blondel, 1), safety: round(evLow.safety, 1), comfort: round(evLow.comfort, 1),
        evalResult: evLow, startY: 0,
      });
      flights.push({
        id: 'upper', tag: 'GORNJI', labelHr: 'Gornji krak',
        rises: nUp + topAdj, treads: nUp, run: flightRun, riseTotal: upRise,
        riserHeight, going: upGoing, treadDepth: upGoing, treadPlateDepth: upGoing + cfg.treadNosing,
        slopeLength: Math.hypot(flightRun, upRise),
        angleRad: upAngle, angleDeg: round(upAngle * RAD2DEG, 2),
        blondel: round(evUp.blondel, 1), safety: round(evUp.safety, 1), comfort: round(evUp.comfort, 1),
        evalResult: evUp, startY: turnExitY,
      });
      const winderSteps = isWinders ? buildWinderSteps('u_shaped', landWidth, landDepth, nLow + 1, nLow * riserHeight, riserHeight, uw) : [];
      landing = {
        width: landWidth, depth: landDepth,
        gap: isWinders ? uw.gap : cfg.uGap,
        inWing: isWinders ? uw.inWing : 0,
        dIn: isWinders ? uw.dIn : 0,
        turnStyle: cfg.turnStyle, turnRises,
        elevationY: round(turnEntryY, 1),
        exitY: round(turnExitY, 1),
        winderSteps,
      };
      totalVisibleTreads = nLow + nUp + (isWinders ? turnRises : 0);
    }

    // Evaluate overall compliance across all flights
    const mainFl = flights[flights.length - 1];
    const riserHeight = mainFl.riserHeight;
    const going = mainFl.going;
    const treadPlateDepth = mainFl.treadPlateDepth;
    const angleRad = mainFl.angleRad;
    const angleDeg = mainFl.angleDeg;
    const blondel = mainFl.blondel;
    const totalSlopeLength = flights.reduce((s, f) => s + f.slopeLength, 0);

    const allStrict = flights.every(f => f.evalResult.isStrictCompliant);
    const allStandard = flights.every(f => f.evalResult.isStandardCompliant);

    const minGoing = Math.min(...flights.map(f => f.going));
    const maxGoing = Math.max(...flights.map(f => f.going));
    const maxAngle = Math.max(...flights.map(f => f.angleDeg));
    const turnRises = cfg.shape === 'straight' ? 0 : (landing ? landing.turnRises : 1);
    const topAdjAll = cfg.useUpperFloorAsTopStep ? 1 : 0;
    const currentTotalRun = flights.reduce((s, f) => s + f.run, 0);

    const minNForR = Math.max(3, Math.ceil(cfg.totalHeight / std.rMax));
    const maxNForR = Math.max(minNForR, Math.floor(cfg.totalHeight / std.rMin));
    const minTreadsNeeded = Math.max(2, minNForR - turnRises - topAdjAll);
    const maxTreadsAllowed = Math.max(minTreadsNeeded, maxNForR - turnRises - topAdjAll);
    const minFeasibleRun = Math.round((minTreadsNeeded * std.gMin) / 10) * 10;
    const maxFeasibleRun = Math.round((maxTreadsAllowed * std.gMax) / 10) * 10;
    const idealTotalRun = Math.round((Math.max(2, Math.round(cfg.totalHeight / std.rTarget) - turnRises - topAdjAll) * std.gTarget) / 10) * 10;
    const idealRunForTerrain = cfg.shape === 'straight'
      ? computeIdealRunForHeight(cfg.totalHeight, cfg.useUpperFloorAsTopStep, cfg)
      : idealTotalRun;

    let lengthAdvice = 'ok'; // 'ok' | 'longer' | 'shorter'
    let lengthDeltaMm = 0;
    let lengthHintHr = '';
    if (!allStandard) {
      if (minGoing < std.gMin || riserHeight > std.rMax || currentTotalRun < minFeasibleRun) {
        lengthAdvice = 'longer';
        lengthDeltaMm = Math.max(40, Math.round((Math.max(minFeasibleRun, currentTotalRun + 40) - currentTotalRun) / 10) * 10);
        lengthHintHr = `Skale trebaju biti DUŽE za min. +${lengthDeltaMm} mm (idealno ukupno ~${idealRunForTerrain} mm).`;
      } else if (maxGoing > std.gMax || riserHeight < std.rMin || currentTotalRun > maxFeasibleRun) {
        lengthAdvice = 'shorter';
        lengthDeltaMm = Math.max(40, Math.round((currentTotalRun - Math.min(maxFeasibleRun, currentTotalRun - 40)) / 10) * 10);
        lengthHintHr = `Skale trebaju biti KRAĆE za min. −${lengthDeltaMm} mm (idealno ukupno ~${idealRunForTerrain} mm).`;
      }
    }

    // Smart shape-upgrade suggestion when terrain deviates too far from Golden Middle!
    let recommendedShape = null; // null | 'l_shaped' | 'u_shaped' | 'u_winders'
    let shapeAdviceHr = '';
    const severeSteep = (minGoing < std.gMin - 15) || (riserHeight > std.rMax + 10) || (maxAngle > 41.5) || (lengthAdvice === 'longer' && lengthDeltaMm >= 260);
    if (severeSteep) {
      if (cfg.shape === 'straight') {
        recommendedShape = 'l_shaped';
        shapeAdviceHr = 'Preveliko odstupanje od zlatne sredine za ravne skale — preporuka: prebaciti na L-Oblik (90° s 5 zavojnih gazišta) radi uštede prostora i ugodnijeg koraka!';
      } else if (cfg.shape === 'l_shaped') {
        recommendedShape = 'u_shaped';
        shapeAdviceHr = 'Prostor je preuzak i za L-oblik — preporuka: prebaciti na U-Oblik (180° sa 6 trokut skala) da se visina i dubina vrate u zlatnu sredinu!';
      } else if (cfg.shape === 'u_shaped' && cfg.turnStyle === 'platform') {
        recommendedShape = 'u_winders';
        shapeAdviceHr = 'Prebaci U-zaokret s Platforme na Trokut skale (6 zavojnih koraka) kako bi se gazišta vratila u zlatnu sredinu!';
      }
    }

    let complianceMode = 'standard'; // 'strict' | 'standard' | 'compromise'
    let complianceTitleHr = '';
    let complianceDetailHr = '';

    if (allStrict) {
      complianceMode = 'strict';
      complianceTitleHr = `✓ Zlatna sredina (unutar granica ${std.rMin}–${std.rMax} / ${std.gMin}–${std.gMax} mm)`;
      complianceDetailHr = `R = ${round(riserHeight,1)} mm • G = ${round(going,1)} mm • Blondel 2R+G = ${blondel} mm • Nagib ${angleDeg}°.`;
    } else if (allStandard) {
      complianceMode = 'standard';
      complianceTitleHr = `✓ Unutar zadanih granica (${std.rMin}–${std.rMax} / ${std.gMin}–${std.gMax} mm)`;
      complianceDetailHr = `R = ${round(riserHeight,1)} mm • G = ${round(going,1)} mm • Blondel 2R+G = ${blondel} mm.`;
    } else {
      complianceMode = 'compromise';
      const reasons = [];
      if (riserHeight > std.rMax) reasons.push(`R=${round(riserHeight,1)} > max ${std.rMax}`);
      if (riserHeight < std.rMin) reasons.push(`R=${round(riserHeight,1)} < min ${std.rMin}`);
      if (minGoing < std.gMin) reasons.push(`G=${round(minGoing,1)} < min ${std.gMin}`);
      if (maxGoing > std.gMax) reasons.push(`G=${round(maxGoing,1)} > max ${std.gMax}`);
      if (!reasons.length && (blondel < std.bMin || blondel > std.bMax)) reasons.push(`2R+G=${blondel} izvan ${std.bMin}–${std.bMax}`);
      complianceTitleHr = reasons.length
        ? `⚠ Izvan granica — Zlatna sredina (${reasons.join(', ')})`
        : `⚠ Prilagođeno prostoru — Zlatna sredina (2R+G=${blondel} mm)`;
      complianceDetailHr = [lengthHintHr, shapeAdviceHr].filter(Boolean).join(' ');
    }

    // AUTO-COMPUTED L-PROFILE HEIGHT:
    // Top edge kisses theoretical sharp front nosing corner of every step;
    // Bottom inner face of L-flange sits exactly `stringerThroat` (default 20 mm = 2 cm) below lowest rear corner of step!
    //   deltaN = (R + stepFrontLip) * cos(alpha) + nosing * sin(alpha)
    //   h_L = deltaN + stringerThroat + t
    let maxTreadPerpDepth = 0;
    for (const fl of flights) {
      const dPerp = (fl.riserHeight + cfg.stepFrontLip) * Math.cos(fl.angleRad) + cfg.treadNosing * Math.sin(fl.angleRad);
      if (dPerp > maxTreadPerpDepth) maxTreadPerpDepth = dPerp;
    }
    const autoStringerHeight = round(maxTreadPerpDepth + cfg.stringerThroat + cfg.thickness, 1);
    cfg.stringerHeight = autoStringerHeight;
    const stringerClearanceMm = round(cfg.stringerThroat, 1);
    const minRecommendedStringerH = autoStringerHeight;
    const headroomMm = round(cfg.totalHeight - cfg.topSlabThickness - riserHeight * 1.5, 0);

    const statusOf = (val, okLo, okHi, warnLo, warnHi) => {
      if (val >= okLo && val <= okHi) return 'ok';
      if (val >= warnLo && val <= warnHi) return 'warn';
      return 'bad';
    };

    const isCentralTube = cfg.structureType === 'central_tube';
    const tubeSpec = TUBE_PROFILES[cfg.tubeProfile] || TUBE_PROFILES['140x140'];
    const spineClearanceMm = clamp(Number(cfg.spineClearanceMm ?? 60), 50, 120);
    // Clean un-notched symmetric 50 mm U-treads: central spine stays strictly >= 10 mm BELOW the rear 50 mm downward lip!
    const spineOffsetV = round(
      riserHeight + Math.max(cfg.thickness + spineClearanceMm, cfg.stepFrontLip + 10) + cfg.treadNosing * Math.tan(angleRad),
      1
    );
    // Tube-to-Tread Top Tabs: SHORTER (50% of sheet thickness t) + generous 45° chamfer for deep flush weld without bulky bead!
    const tubeTopTabDepth = round(cfg.thickness * 0.50, 2);
    const tubeTopTabChamfer = round(Math.min(tubeTopTabDepth * 0.78, cfg.thickness * 0.38), 2);
    // Tube-to-Tube Bottom Tabs (cijev na cijev): DEEPER (2.5×t = 10 / 12.5 / 15 mm) locking straight through spine wall into hollow interior!
    const tubeBotTabDepth = round(cfg.thickness * 2.5, 1);
    const tubeBotTabChamfer = round(Math.min(tubeBotTabDepth * 0.30, cfg.thickness * 0.62), 1);

    const metrics = {
      standard: cfg.standard,
      standardLabelHr: std.labelHr,
      structureType: isCentralTube ? 'central_tube' : 'side_l',
      tubeProfile: tubeSpec.id,
      tubeLabel: tubeSpec.label,
      tubeW: tubeSpec.w,
      tubeH: tubeSpec.h,
      spineClearanceMm,
      spineOffsetV,
      tubeTopTabDepth,
      tubeTopTabChamfer,
      tubeBotTabDepth,
      tubeBotTabChamfer,
      complianceMode,
      complianceTitleHr,
      complianceDetailHr,
      idealRunForTerrain,
      lengthAdvice,
      lengthDeltaMm,
      lengthHintHr,
      recommendedShape,
      shapeAdviceHr,
      rMin: std.rMin, rMax: std.rMax,
      gMin: std.gMin, gMax: std.gMax,
      shape: cfg.shape,
      turnStyle: cfg.turnStyle,
      totalHeight: cfg.totalHeight,
      totalRun: cfg.shape === 'straight' ? cfg.totalRun : cfg.planLengthA,
      planLengthA: cfg.planLengthA,
      planDepthB: cfg.planDepthB,
      uGap: cfg.uGap,
      totalWidth: cfg.totalWidth,
      clearWidth: round(clearWidth, 2),
      topSlabThickness: cfg.topSlabThickness,
      treadNosing: cfg.treadNosing,
      thickness: cfg.thickness,
      sheetMaterial: cfg.sheetMaterial,
      sheetMaterialLabel,
      assistGas,
      assistGasLabel,
      laserPowerKw: 3,
      bendRadius: cfg.bendRadius,
      outerBendRadius: round(cfg.bendRadius + cfg.thickness, 2),
      kFactor: cfg.kFactor,
      reliefRatio: cfg.reliefRatio,
      reliefWidth: round(reliefWidth, 2),
      bendAllowance90: round(bendAllowance90, 3),
      ossb90: round(ossb90, 3),
      bendDeduction90: round(bendDeduction90, 3),
      rises: totalRises,
      brojs: totalRises + 1,
      visibleTreads: totalVisibleTreads,
      riserHeight: round(riserHeight, 2),
      treadDepth: round(going, 2),
      treadPlateDepth: round(treadPlateDepth, 2),
      slopeStep: round(Math.hypot(going, riserHeight), 2),
      slopeLength: round(totalSlopeLength, 2),
      angleRad, angleDeg, blondel,
      safety: mainFl.safety,
      comfort: mainFl.comfort,
      blondelStatus: statusOf(blondel, std.bMin, std.bMax, std.bMin - 30, std.bMax + 30),
      riserStatus: statusOf(riserHeight, std.rPrefMin, std.rPrefMax, std.rMin, std.rMax),
      goingStatus: statusOf(going, std.gPrefMin, std.gPrefMax, std.gMin, std.gMax),
      angleStatus: statusOf(angleDeg, std.aMin, std.aMax, std.aMin - 4, std.aMax + 5),
      stringerClearanceMm,
      stringerFitOk: true,
      minRecommendedStringerH,
      headroomMm,
      stringerThroat: cfg.stringerThroat,
      removeBottomNoseLeft: cfg.removeBottomNoseLeft,
      removeBottomNoseRight: cfg.removeBottomNoseRight,
      treadPerpDepthMm: round(maxTreadPerpDepth, 1),
      stringerHeight: cfg.stringerHeight,
      stringerFlange: cfg.stringerFlange,
      stepFrontLip: cfg.stepFrontLip,
      stepReturnLip: cfg.stepReturnLip,
      tabCount: cfg.tabCount,
      tabLength: cfg.tabLength,
      tabChamfer: round(cfg.tabChamfer, 2),
      tabDepth: round(tabDepth, 2),
      tabEdgeOffset: cfg.tabEdgeOffset,
      tabClearance: cfg.tabClearance,
      tabWeldPocket: cfg.tabWeldPocket,
      maxSegmentLen: cfg.maxSegmentLen,
      enableSplit: cfg.enableSplit,
      mountingHoleDia: cfg.mountingHoleDia,
      cornerFillet: cfg.cornerFillet,
      d12Offset: round(Math.max(60, riserHeight - 50), 2),
    };

    // Build all sheet metal flat patterns + shared smooth rounded top-joint transitions & bottom weld bridge plates
    const parts = [];
    const flightSegBounds = [];
    let topJointBlends = null;
    let bottomBridges = null;

    if (isCentralTube) {
      // CENTRAL MONO-STRINGER TUBE CONSTRUCTION (Sloped RHS Spine + Same-Size Vertical Risers + Inverted-U Treads + Dual Tab & Slot!)
      const tw = tubeSpec.w, th = tubeSpec.h;
      const pushFlightTubeParts = (fl, suf, lbl, extraRunMm = 0, extraRisers = 0) => {
        if (!fl || fl.treads <= 0) { flightSegBounds.push([0, 1]); return; }
        flightSegBounds.push([0, fl.slopeLength]);
        const tanF = Math.tan(fl.angleRad);
        const tubeD = Math.min(th, Math.max(80, fl.treadPlateDepth - 24));
        const hRear = Math.max(25, spineOffsetV - (fl.riserHeight * 0.5 + cfg.thickness) - (tubeD * 0.5) * tanF);
        const hFront = hRear + tubeD * tanF;
        const isGroundFl = (fl.startY || 0) <= 1;
        const pBaseT = Math.max(8, cfg.thickness * 2);
        const xStartSpine = isGroundFl ? (-cfg.treadNosing + fl.treadPlateDepth * 0.5 + tubeD * 0.5) : 0;
        const runTotalMm = Math.max(100, fl.run - xStartSpine + Math.max(0, extraRunMm));
        const spineLen = Math.max(250, Math.hypot(runTotalMm, runTotalMm * tanF));
        const upperRisersCount = Math.max(0, (isGroundFl ? fl.treads - 1 : fl.treads) + Math.max(0, extraRisers));
        parts.push(
          buildCentralSpineTubePart(metrics, `CIJEV_CENT${suf}`, `Centralna kosa cijev ${tubeSpec.label}×${cfg.thickness}${lbl} (1 komad u komadu, 2+2 Tab & Slot)`, spineLen, upperRisersCount, 1)
        );
        if (isGroundFl) {
          const h1 = Math.max(40, round(fl.riserHeight - cfg.thickness - pBaseT, 1));
          parts.push(
            buildVerticalRiserTubePart(metrics, `CIJEV_STUP1${suf}`, `Podni okomiti stupić #1 cijevi ${tubeSpec.label}×${cfg.thickness}${lbl} (do poda, 2+2 Tab & Slot gore)`, h1, h1, 1)
          );
          if (fl.treads > 1) {
            parts.push(
              buildVerticalRiserTubePart(metrics, `CIJEV_STUP${suf}`, `Okomiti stupić cijevi ${tubeSpec.label}×${cfg.thickness}${lbl} (2+2 dugi ±X dolje, 2+2 kratki ±Z gore)`, hFront, hRear, fl.treads - 1)
            );
          }
        } else {
          parts.push(
            buildVerticalRiserTubePart(metrics, `CIJEV_STUP${suf}`, `Okomiti stupić cijevi ${tubeSpec.label}×${cfg.thickness}${lbl} (2+2 dugi ±X dolje, 2+2 kratki ±Z gore)`, hFront, hRear, fl.treads)
          );
        }
        parts.push(buildCentralTubeTreadFlatPattern(metrics, fl.treadPlateDepth, fl.treads, suf, lbl));
      };

      if (cfg.shape === 'straight') {
        pushFlightTubeParts(mainFl, '', '');
      } else if (cfg.shape === 'custom_cad' && customCad) {
        // EXACTLY 1 unbroken straight central spine tube per CAD leg (ZERO redundant corner stub pieces!)
        for (const lg of customCad.legs) {
          const prevCor = customCad.corners.find(c => c.nextLegIndex === lg.index);
          const nextCor = customCad.corners.find(c => c.prevLegIndex === lg.index);
          const cPrev = prevCor ? [(prevCor.pCor[0] + prevCor.qCor[0]) * 0.5, (prevCor.pCor[1] + prevCor.qCor[1]) * 0.5] : lg.cStart;
          const cNext = nextCor ? [(nextCor.pCor[0] + nextCor.qCor[0]) * 0.5, (nextCor.pCor[1] + nextCor.qCor[1]) * 0.5] : lg.cEnd;
          const extStart = prevCor ? Math.hypot(lg.cStart[0] - cPrev[0], lg.cStart[1] - cPrev[1]) : 0;
          const extEnd   = nextCor ? Math.hypot(cNext[0] - lg.cEnd[0], cNext[1] - lg.cEnd[1]) : 0;
          const extraW   = (prevCor ? Math.ceil((prevCor.nW || 0) * 0.5) : 0) + (nextCor ? Math.floor((nextCor.nW || 0) * 0.5) : 0);
          if (lg.flight && lg.flight.treads > 0) {
            pushFlightTubeParts(lg.flight, `_${lg.flight.tag}`, ` (${lg.flight.labelHr})`, extStart + extEnd, extraW);
          } else {
            const hSpan = Math.max(150, Math.hypot(cNext[0] - cPrev[0], cNext[1] - cPrev[1]));
            const dySpan = Math.max(0, (nextCor ? nextCor.yMid : lg.endY) - (prevCor ? prevCor.yMid : lg.startY));
            parts.push(
              buildCentralSpineTubePart(metrics, `CIJEV_CENT_K${lg.index + 1}`, `Centralna kosa cijev ${tubeSpec.label}×${cfg.thickness} (Krak ${lg.index + 1}, u komadu)`, Math.hypot(hSpan, dySpan), Math.max(1, extraW), 1)
            );
          }
        }
        for (const cor of customCad.corners) {
          if (cor.turnStyle === 'winders' && cor.winderSteps.length) {
            parts.push(buildVerticalRiserTubePart(metrics, `CIJEV_STUP_K${cor.index}`, `Okomiti stupići zaokreta ${tubeSpec.label}×${cfg.thickness} (Kut ${cor.index})`, spineClearanceMm + 65, spineClearanceMm + 15, cor.winderSteps.length));
            for (const ws of cor.winderSteps) {
              parts.push(Object.assign(buildWinderStepPart(metrics, ws), {
                id: `ZAVOJ_K${cor.index}_${ws.index}`,
                nameHr: `Zavojno U-gazište #${ws.stepNum} (Kut ${cor.index}, Tab & Slot)`,
              }));
            }
          }
        }
      } else {
        // L-Oblik: ONLY 2 continuous straight central spine tubes meeting at ONE 90° miter corner (NO extra corner stub!)
        // U-Oblik: ONLY 3 continuous straight central spine tubes (lower + 1 cross-bridge CIJEV_KUT + upper)!
        const flLow = flights[0], flUp = flights[1];
        const isL = cfg.shape === 'l_shaped';
        const turnSpanMm = landing ? (landing.turnSpan || landing.width) : cfg.totalWidth;
        const extLowMm = landing ? (isL ? Math.max(0, turnSpanMm - landing.depth * 0.5) : Math.max(0, landing.depth - cfg.totalWidth * 0.5)) : 0;
        const extUpMm  = landing ? (isL ? Math.max(0, turnSpanMm - landing.width * 0.5) : Math.max(0, landing.depth - cfg.totalWidth * 0.5)) : 0;
        const nTurnR = landing ? (landing.turnRises || 1) : 0;
        pushFlightTubeParts(flLow, '_D', ' (Donji krak do kuta)', extLowMm, isL ? Math.ceil(nTurnR * 0.5) : Math.floor(nTurnR / 3));
        pushFlightTubeParts(flUp, '_G', ' (Gornji krak od kuta)', extUpMm, isL ? Math.floor(nTurnR * 0.5) : Math.floor(nTurnR / 3));
        if (landing) {
          if (!isL) {
            // U-Oblik ONLY: 1 single straight cross-bridge central spine tube between the two parallel flights!
            const bridgeHoriz = Math.max(200, cfg.planDepthB - cfg.totalWidth);
            const bridgeRise = Math.max(0, ((landing.exitY || landing.elevationY) - landing.elevationY) * 0.44);
            parts.push(buildCentralSpineTubePart(metrics, 'CIJEV_KUT', `Središnja spojna cijev U-zaokreta ${tubeSpec.label}×${cfg.thickness} (1 komad most)`, Math.hypot(bridgeHoriz, bridgeRise), Math.max(2, Math.ceil(nTurnR / 3)), 1));
          }
          if (landing.turnStyle === 'winders' && landing.winderSteps && landing.winderSteps.length) {
            parts.push(buildVerticalRiserTubePart(metrics, 'CIJEV_STUP_ZAV', `Okomiti stupići zaokreta ${tubeSpec.label}×${cfg.thickness} (2+2 Tab & Slot)`, spineClearanceMm + 70, spineClearanceMm + 15, landing.winderSteps.length));
            for (const ws of landing.winderSteps) {
              parts.push(buildWinderStepPart(metrics, ws));
            }
          } else {
            parts.push(buildLandingTray(metrics, landing.width, landing.depth));
          }
        }
      }
      parts.push(...buildCentralMountingPlates(metrics, flights[flights.length - 1].angleRad));
    } else if (cfg.shape === 'straight') {
      const treadPart = buildTreadFlatPattern(metrics, mainFl.treadPlateDepth, mainFl.treads);
      const { segments, segBounds } = buildFlightStringerSegments(metrics, mainFl, treadPart);
      flightSegBounds.push(segBounds);
      parts.push(treadPart, ...segments);
    } else if (cfg.shape === 'custom_cad' && customCad) {
      // Build REAL sheet-metal flat patterns (treads, modular L-stringers, C1 smooth corner L-pieces, winder treads & corner plates!)
      const tM = metrics.thickness, flW = metrics.stringerFlange, rCorner = 4;
      const legBlends = customCad.legs.map(() => ({ L: {}, R: {} }));

      // 1. Group consecutive touching corners (separated by zero-tread legs) into unbroken chains and solve
      //    ONE silky-smooth Fritsch-Carlson C1 top ribbon per chain on BOTH Wall P (Left) and Wall Q (Right)!
      const cornerChains = [];
      let curChain = [];
      for (let ci = 0; ci < customCad.corners.length; ci++) {
        const cor = customCad.corners[ci];
        if (curChain.length === 0) {
          curChain.push(cor);
        } else {
          const prevCor = curChain[curChain.length - 1];
          const midLg = customCad.legs[cor.prevLegIndex];
          const touchesPrev = (prevCor.nextLegIndex === cor.prevLegIndex) && (!midLg || !midLg.flight || midLg.treads <= 0);
          if (touchesPrev) {
            curChain.push(cor);
          } else {
            cornerChains.push(curChain);
            curChain = [cor];
          }
        }
      }
      if (curChain.length) cornerChains.push(curChain);

      const sideP = customCad.sideSign > 0 ? 'L' : 'R';
      const sideQ = customCad.sideSign > 0 ? 'R' : 'L';

      for (const chain of cornerChains) {
        const firstCor = chain[0], lastCor = chain[chain.length - 1];
        const prevLg = customCad.legs[firstCor.prevLegIndex];
        const nextLg = customCad.legs[lastCor.nextLegIndex];
        const hasPrevFl = !!(prevLg && prevLg.flight && prevLg.treads > 0);
        const hasNextFl = !!(nextLg && nextLg.flight && nextLg.treads > 0);
        const aPrev = hasPrevFl ? prevLg.angleRad : Math.atan2(riserHeight, std.gTarget);
        const aNext = hasNextFl ? nextLg.angleRad : Math.atan2(riserHeight, std.gTarget);
        const runPrev = hasPrevFl ? prevLg.runLen : 0;
        const runNext = hasNextFl ? nextLg.runLen : 0;

        const entriesP = chain.map(c => ({ len1: c.lenP1, len2: c.lenP2, yEntry: c.yEntry, yEnd: c.yEnd, nW: c.nW }));
        const entriesQ = chain.map(c => ({ len1: c.lenQ1, len2: c.lenQ2, yEntry: c.yEntry, yEnd: c.yEnd, nW: c.nW }));
        const ribP = solveCustomCadWallChainRibbon(entriesP, hasPrevFl, aPrev, runPrev, hasNextFl, aNext, runNext, riserHeight);
        const ribQ = solveCustomCadWallChainRibbon(entriesQ, hasPrevFl, aPrev, runPrev, hasNextFl, aNext, runNext, riserHeight);

        if (ribP) {
          chain.forEach((c, idx) => { c.blendsP = ribP.segBlends[idx]; });
          if (hasPrevFl && ribP.lowEndPts)  legBlends[firstCor.prevLegIndex][sideP].endPts   = ribP.lowEndPts;
          if (hasNextFl && ribP.upStartPts) legBlends[lastCor.nextLegIndex][sideP].startPts  = ribP.upStartPts;
        }
        if (ribQ) {
          chain.forEach((c, idx) => { c.blendsQ = ribQ.segBlends[idx]; });
          if (hasPrevFl && ribQ.lowEndPts)  legBlends[firstCor.prevLegIndex][sideQ].endPts   = ribQ.lowEndPts;
          if (hasNextFl && ribQ.upStartPts) legBlends[lastCor.nextLegIndex][sideQ].startPts  = ribQ.upStartPts;
        }

        // Compute smooth continuous vertical bottom drops across every corner in the chain (zero bottom step!)
        const minCornerDrop = riserHeight + metrics.stepFrontLip + metrics.stringerThroat + tM;
        const dropStart = hasPrevFl ? (metrics.stringerHeight / Math.cos(aPrev)) : Math.max(metrics.stringerHeight * 1.12, minCornerDrop);
        const dropEnd   = hasNextFl ? (metrics.stringerHeight / Math.cos(aNext)) : Math.max(metrics.stringerHeight * 1.12, minCornerDrop);
        const chainDrops = [];
        for (let ci = 0; ci < chain.length; ci++) {
          const c = chain[ci];
          const steepRun = Math.max(120, Math.min(c.lenP1 + c.lenP2, c.lenQ1 + c.lenQ2));
          const steepAng = Math.atan2(c.yEnd - c.yEntry, steepRun);
          const dropSteep = (metrics.stringerHeight * 0.90) / Math.max(0.56, Math.cos(steepAng));
          chainDrops.push(Math.max(dropStart, dropEnd, minCornerDrop, dropSteep));
        }
        for (let ci = 0; ci < chain.length; ci++) {
          const c = chain[ci];
          c.dropPrev = ci === 0 ? dropStart : Math.max(chainDrops[ci - 1], chainDrops[ci]);
          c.dropCor  = chainDrops[ci];
          c.dropNext = ci === chain.length - 1 ? dropEnd : Math.max(chainDrops[ci], chainDrops[ci + 1]);
        }
      }

      // Build winder step flat patterns, corner L-stringer flat patterns & 80×80 R4 corner plates!
      for (const cor of customCad.corners) {
        const dropPrev = cor.dropPrev, dropNext = cor.dropNext, dropCor = cor.dropCor;

        const slP1 = [], slP2 = [], slQ1 = [], slQ2 = [];
        const addEdgeSlots = (u0, u1, len1, arr1, arr2, ySl) => {
          const span = Math.max(0, u1 - u0);
          if (span < 45) return;
          const fracs = span > 190 ? [0.28, 0.72] : [0.5];
          for (const fr of fracs) {
            const u = u0 + span * fr;
            if (u <= len1) arr1.push({ u, y: ySl });
            else arr2.push({ u: u - len1, y: ySl });
          }
        };
        for (const ws of cor.winderSteps) {
          parts.push(Object.assign(buildWinderStepPart(metrics, ws), {
            id: `ZAVOJ_K${cor.index}_${ws.index}`,
            nameHr: `Zavojno gazište #${ws.stepNum} (Kut ${cor.index}, ${cor.turnDeg}°)`,
          }));
          const ySl = ws.elevationY - tM / 2;
          addEdgeSlots(ws.uP0, ws.uP1, cor.lenP1, slP1, slP2, ySl);
          addEdgeSlots(ws.uQ0, ws.uQ1, cor.lenQ1, slQ1, slQ2, ySl);
        }
        cor.slots = { p1: slP1, p2: slP2, q1: slQ1, q2: slQ2 };

        const mirP = customCad.sideSign < 0;
        const mirQ = !mirP;
        const capP = cor.pIsOuter && Math.abs(cor.turnDeg - 90) < 12;
        const capQ = !cor.pIsOuter && Math.abs(cor.turnDeg - 90) < 12;
        parts.push(
          buildCornerLStringerPart(metrics, `OBR_KUT${cor.index}_Z1`, `Vanjska/Zidna L-obrazina Kuta ${cor.index} — Dio 1 (1×90°)`, cor.lenP1, cor.yEntry, dropPrev, cor.yMid, dropCor, mirP, slP1, cor.blendsP.seg1, capP ? { horzCapEnd: flW } : null),
          buildCornerLStringerPart(metrics, `OBR_KUT${cor.index}_Z2`, `Vanjska/Zidna L-obrazina Kuta ${cor.index} — Dio 2 (1×90°)`, cor.lenP2, cor.yMid, dropCor, cor.yEnd, dropNext, mirP, slP2, cor.blendsP.seg2, capP ? { horzCapStart: flW } : null),
          buildCornerLStringerPart(metrics, `OBR_KUT${cor.index}_U1`, `Suprotna L-obrazina Kuta ${cor.index} — Dio 1 (1×90°)`, cor.lenQ1, cor.yEntry, dropPrev, cor.yMid, dropCor, mirQ, slQ1, cor.blendsQ.seg1, capQ ? { horzCapEnd: flW } : null),
          buildCornerLStringerPart(metrics, `OBR_KUT${cor.index}_U2`, `Suprotna L-obrazina Kuta ${cor.index} — Dio 2 (1×90°)`, cor.lenQ2, cor.yMid, dropCor, cor.yEnd, dropNext, mirQ, slQ2, cor.blendsQ.seg2, capQ ? { horzCapStart: flW } : null)
        );
        // Horizontal 80×80 R4 corner plates (matching our SolidWorks workshop standard!)
        const gusOuter = polygonToPrimitives([
          { x: 0, y: 0, r: 0 }, { x: flW, y: 0, r: rCorner }, { x: flW, y: flW, r: 0 }, { x: 0, y: flW, r: rCorner },
        ]);
        const gusArea = flW * flW - 2 * (1 - Math.PI / 4) * rCorner * rCorner;
        const gusCut  = 4 * flW - 2 * (2 - Math.PI / 2) * rCorner;
        parts.push({
          id: `PL_KUT_${cor.index}`,
          nameHr: `Donje kutne zavarne ploče Kuta ${cor.index} (${flW}×${flW} mm, R${rCorner})`,
          category: 'plate', qty: 2,
          flatW: flW, flatH: flW, thickness: tM, bends: 0,
          outer: gusOuter, cutouts: [], holes: [], bendLines: [],
          cutLengthMm: round(gusCut, 1), pierces: 1,
          areaMm2: round(gusArea, 1),
          massKgEach: round((gusArea * tM * 1e-9) * STEEL_DENSITY_KG_M3, 3),
        });
      }
      customCad.legBlends = legBlends;

      // 2. Build straight flight treads & modular L-profile stringer segments for every active leg
      for (const fl of flights) {
        if (fl.treads <= 0) { flightSegBounds.push([0, 1]); continue; }
        const treadPart = buildTreadFlatPattern(metrics, fl.treadPlateDepth, fl.treads, `_${fl.tag}`, ` (${fl.labelHr})`);
        const { segments, segBounds } = buildFlightStringerSegments(metrics, fl, treadPart, legBlends[fl.legIndex] || null);
        flightSegBounds.push(segBounds);
        parts.push(treadPart, ...segments);
      }
    } else {
      const flLow = flights[0], flUp = flights[1];
      let lowTreadPart, upTreadPart;
      if (Math.abs(flLow.treadPlateDepth - flUp.treadPlateDepth) < 1.5) {
        lowTreadPart = buildTreadFlatPattern(metrics, (flLow.treadPlateDepth + flUp.treadPlateDepth) / 2, flLow.treads + flUp.treads);
        upTreadPart = lowTreadPart;
        parts.push(lowTreadPart);
      } else {
        lowTreadPart = buildTreadFlatPattern(metrics, flLow.treadPlateDepth, flLow.treads, '_D', ' (Donji krak)');
        upTreadPart = buildTreadFlatPattern(metrics, flUp.treadPlateDepth, flUp.treads, '_G', ' (Gornji krak)');
        parts.push(lowTreadPart, upTreadPart);
      }

      if (landing.turnStyle === 'winders' && landing.winderSteps && landing.winderSteps.length) {
        const winderParts = landing.winderSteps.map(ws => buildWinderStepPart(metrics, ws));
        const cornerStringers = [];
        if (cfg.shape === 'l_shaped' && landing.dIn > 0) {
          const dropLow = metrics.stringerHeight / Math.cos(flLow.angleRad);
          const dropUp = metrics.stringerHeight / Math.cos(flUp.angleRad);
          const yEntry = landing.elevationY;
          const yMid = yEntry + 2.5 * metrics.riserHeight;
          const yEnd = yEntry + 5.0 * metrics.riserHeight;
          const W = landing.width, L = landing.turnSpan, tM = metrics.thickness;
          const innerRun = 2.5 * landing.dIn;
          const steepAngL = Math.atan2(yEnd - yEntry, Math.max(120, 2 * innerRun));
          const dropSteepL = (metrics.stringerHeight * 0.90) / Math.max(0.56, Math.cos(steepAngL));
          const dropCorner = Math.max(dropLow, dropUp, metrics.riserHeight + metrics.stepFrontLip + metrics.stringerThroat + metrics.thickness, dropSteepL);

          // Solve ONE continuous silky-smooth C1 top ribbon for OUTER stringer AND ONE for INNER stringer!
          // Rides cleanly OVER all 5 winder treads ("da prati liniju skala kao jedna linija", ZERO špic, ZERO protrusion!)
          const Rstep = metrics.riserHeight;
          const outChecks = [
            [0, yEntry],
            [0.4 * L, yEntry + 1 * Rstep],
            [0.8 * L, yEntry + 2 * Rstep],
            [1.0 * L, yEntry + 2 * Rstep],
            [1.2 * L, yEntry + 3 * Rstep],
            [1.6 * L, yEntry + 4 * Rstep],
            [2.0 * L, yEnd],
          ];
          const inChecks = [
            [0, yEntry],
            [0.4 * innerRun, yEntry + 1 * Rstep],
            [0.8 * innerRun, yEntry + 2 * Rstep],
            [1.0 * innerRun, yEntry + 2 * Rstep],
            [1.2 * innerRun, yEntry + 3 * Rstep],
            [1.6 * innerRun, yEntry + 4 * Rstep],
            [2.0 * innerRun, yEnd],
          ];
          const outRibbon = solveContinuousCornerTopCurve(flLow.angleRad, flUp.angleRad, L, flLow.run, flUp.run, yEntry, yEnd, outChecks);
          const inRibbon  = solveContinuousCornerTopCurve(flLow.angleRad, flUp.angleRad, innerRun, flLow.run, flUp.run, yEntry, yEnd, inChecks);

          topJointBlends = {
            lowFlight: { L: { endPts: outRibbon ? outRibbon.lowEndPts : null }, R: { endPts: inRibbon ? inRibbon.lowEndPts : null } },
            upFlight:  { L: { startPts: outRibbon ? outRibbon.upStartPts : null }, R: { startPts: inRibbon ? inRibbon.upStartPts : null } },
            outLow: { fullPts: outRibbon ? outRibbon.wing1Full : null },
            outUp:  { fullPts: outRibbon ? outRibbon.wing2Full : null },
            inLow:  { fullPts: inRibbon ? inRibbon.wing1Full : null },
            inUp:   { fullPts: inRibbon ? inRibbon.wing2Full : null },
          };

          // Collect exact Tab & Slot positions per individual corner L-stringer piece (matching 3D!)
          const slOutLow = [], slOutUp = [], slInLow = [], slInUp = [];
          for (const ws of landing.winderSteps) {
            const ySlot = ws.elevationY - tM / 2;
            for (let i = 0; i < ws.pts.length; i++) {
              const [x1, z1] = ws.pts[i], [x2, z2] = ws.pts[(i + 1) % ws.pts.length];
              const elen = Math.hypot(x2 - x1, z2 - z1);
              if (elen < 45) continue;
              const fracs = elen > 190 ? [0.28, 0.72] : [0.5];
              if (Math.abs(x1) < 1 && Math.abs(x2) < 1) fracs.forEach(f => slOutLow.push({ u: L - (z1 + (z2 - z1) * f), y: ySlot }));
              else if (Math.abs(z1) < 1 && Math.abs(z2) < 1) fracs.forEach(f => slOutUp.push({ u: x1 + (x2 - x1) * f, y: ySlot }));
              else if (Math.abs(x1 - W) < 1 && Math.abs(x2 - W) < 1) fracs.forEach(f => slInLow.push({ u: L - (z1 + (z2 - z1) * f), y: ySlot }));
              else if (Math.abs(z1 - W) < 1 && Math.abs(z2 - W) < 1) fracs.forEach(f => slInUp.push({ u: (x1 + (x2 - x1) * f) - W, y: ySlot }));
            }
          }

          // 1. Laser-cut Inner 90° Bottom Corner Closing Plate (PL_KUT_UNUT — SolidWorks style 80×80 square with crisp R4 rounded corner!)
          const flW = metrics.stringerFlange;
          const rCorner = 4;
          const gusOuter = polygonToPrimitives([
            { x: 0, y: 0, r: 0 },
            { x: flW, y: 0, r: rCorner },
            { x: flW, y: flW, r: 0 },
            { x: 0, y: flW, r: rCorner },
          ]);
          const gusArea = flW * flW - 2 * (1 - Math.PI / 4) * rCorner * rCorner;
          const gusCut = 4 * flW - 2 * (2 - Math.PI / 2) * rCorner;
          const innerCornerGusset = {
            id: 'PL_KUT_UNUT',
            nameHr: `Donja kutna zavarna ploča unutarnjeg 90° kuta (${flW}×${flW} mm, zaobljen kantun R${rCorner})`,
            category: 'plate', qty: 1,
            flatW: flW, flatH: flW, thickness: tM, bends: 0,
            outer: gusOuter, cutouts: [], holes: [], bendLines: [],
            cutLengthMm: round(gusCut, 1), pierces: 1,
            areaMm2: round(gusArea, 1),
            massKgEach: round((gusArea * tM * 1e-9) * STEEL_DENSITY_KG_M3, 3),
          };

          const outerCornerGusset = Object.assign({}, innerCornerGusset, {
            id: 'PL_KUT_VANJ',
            nameHr: `Donja horizontalna kutna ploča vanjskog 90° kuta (${flW}×${flW} mm, zaobljen kantun R${rCorner})`,
          });

          bottomBridges = {
            rCorner,
            inLow: null,
            inUp: null,
            lowFlight: null,
            upFlight: null,
          };

          cornerStringers.push(
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_VANJ_D', 'Vanjska L-obrazina zaokreta — Komad 1 (Donji dio, 1×90°)', L, yEntry, dropLow, yMid, dropCorner, false, slOutLow, topJointBlends.outLow, { horzCapEnd: flW }),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_VANJ_G', 'Vanjska L-obrazina zaokreta — Komad 2 (Gornji dio, 1×90°)', L, yMid, dropCorner, yEnd, dropUp, false, slOutUp, topJointBlends.outUp, { horzCapStart: flW }),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_UNUT_D', 'Unutarnja L-obrazina zaokreta — Komad 3 (Donji dio, 1×90°)', innerRun, yEntry, dropLow, yMid, dropCorner, true, slInLow, topJointBlends.inLow),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_UNUT_G', 'Unutarnja L-obrazina zaokreta — Komad 4 (Gornji dio, 1×90°)', innerRun, yMid, dropCorner, yEnd, dropUp, true, slInUp, topJointBlends.inUp),
            innerCornerGusset,
            outerCornerGusset
          );
        } else if (cfg.shape === 'u_shaped') {
          // EXACT SAME POLICY AS L-OBLIK:
          //   - ZERO center post! 3 separate outer 1×90° L-stringers + 3 separate inner 1×90° L-stringers
          //   - ONE continuous silky-smooth C1 top ribbon on BOTH outer & inner U-walls (over all 6 winder treads!)
          //   - 4 matching horizontal 80×80 R4 corner plates (PL_KUT_VANJ_1/2 + PL_KUT_UNUT_1/2)
          //   - Real punched Tab & Slot laser cutouts on every single piece!
          const dropLow = metrics.stringerHeight / Math.cos(flLow.angleRad);
          const dropUp  = metrics.stringerHeight / Math.cos(flUp.angleRad);
          const Rstep = metrics.riserHeight;
          const yEntry = landing.elevationY;
          const yEnd = yEntry + 6.0 * Rstep; // exact top height of Upper Tread #1 (0.00 mm step!)
          const D = landing.depth, Bw = landing.width, tM = metrics.thickness, flW = metrics.stringerFlange;
          const gapU = landing.gap || 160, inW = landing.inWing || 250;
          const hD = D / 2, hW = Bw / 2, hG = gapU / 2, xIn = -hD + inW;

          const outTot = 2 * D + Bw;
          const inTot  = 2 * inW + gapU;
          const steepAngU = Math.atan2(yEnd - yEntry, Math.max(120, inTot));
          const dropSteepU = (metrics.stringerHeight * 0.90) / Math.max(0.56, Math.cos(steepAngU));
          const dropCorner = Math.max(dropLow, dropUp, metrics.riserHeight + metrics.stepFrontLip + metrics.stringerThroat + metrics.thickness, dropSteepU);
          const yO1 = yEntry + (D / outTot) * 6 * Rstep;
          const yO2 = yEntry + ((D + Bw) / outTot) * 6 * Rstep;
          const yI1 = yEntry + (inW / inTot) * 6 * Rstep;
          const yI2 = yEntry + ((inW + gapU) / inTot) * 6 * Rstep;

          // Build continuous C1 outer & inner ribbons over all 6 winder steps!
          const outChecks = [], inChecks = [];
          for (let k = 0; k <= 6; k++) {
            outChecks.push([(k / 6) * outTot, yEntry + k * Rstep]);
            inChecks.push([(k / 6) * inTot,  yEntry + k * Rstep]);
          }
          const outRibbon = solveContinuousCornerTopCurve(flLow.angleRad, flUp.angleRad, outTot / 2, flLow.run, flUp.run, yEntry, yEnd, outChecks);
          const inRibbon  = solveContinuousCornerTopCurve(flLow.angleRad, flUp.angleRad, inTot / 2,  flLow.run, flUp.run, yEntry, yEnd, inChecks);

          topJointBlends = {
            lowFlight: { L: { endPts: inRibbon ? inRibbon.lowEndPts : null }, R: { endPts: outRibbon ? outRibbon.lowEndPts : null } },
            upFlight:  { L: { startPts: inRibbon ? inRibbon.upStartPts : null }, R: { startPts: outRibbon ? outRibbon.upStartPts : null } },
            u1:    { fullPts: outRibbon ? outRibbon.sampAbs(0, D, 18) : null },
            u2:    { fullPts: outRibbon ? outRibbon.sampAbs(D, D + Bw, 24) : null },
            u3:    { fullPts: outRibbon ? outRibbon.sampAbs(D + Bw, outTot, 18) : null },
            uInD:  { fullPts: inRibbon ? inRibbon.sampAbs(0, inW, 16) : null },
            uInS:  { fullPts: inRibbon ? inRibbon.sampAbs(inW, inW + gapU, 12) : null },
            uInG:  { fullPts: inRibbon ? inRibbon.sampAbs(inW + gapU, inTot, 16) : null },
          };

          // Collect exact punched Tab & Slot positions on all 6 U-corner L-stringers!
          const slU1 = [], slU2 = [], slU3 = [], slInD = [], slInS = [], slInG = [];
          for (const ws of landing.winderSteps) {
            const ySlot = ws.elevationY - tM / 2;
            for (let i = 0; i < ws.pts.length; i++) {
              const [x1, z1] = ws.pts[i], [x2, z2] = ws.pts[(i + 1) % ws.pts.length];
              const elen = Math.hypot(x2 - x1, z2 - z1);
              if (elen < 45) continue;
              const fracs = elen > 190 ? [0.28, 0.72] : [0.5];
              if (Math.abs(z1 - hW) < 1 && Math.abs(z2 - hW) < 1) fracs.forEach(f => slU1.push({ u: (x1 + (x2 - x1) * f) + hD, y: ySlot }));
              else if (Math.abs(x1 - hD) < 1 && Math.abs(x2 - hD) < 1) fracs.forEach(f => slU2.push({ u: hW - (z1 + (z2 - z1) * f), y: ySlot }));
              else if (Math.abs(z1 + hW) < 1 && Math.abs(z2 + hW) < 1) fracs.forEach(f => slU3.push({ u: hD - (x1 + (x2 - x1) * f), y: ySlot }));
              else if (Math.abs(z1 - hG) < 1 && Math.abs(z2 - hG) < 1 && x1 <= xIn + 1 && x2 <= xIn + 1) fracs.forEach(f => slInD.push({ u: (x1 + (x2 - x1) * f) + hD, y: ySlot }));
              else if (Math.abs(x1 - xIn) < 1 && Math.abs(x2 - xIn) < 1 && Math.abs(z1) <= hG + 1 && Math.abs(z2) <= hG + 1) fracs.forEach(f => slInS.push({ u: hG - (z1 + (z2 - z1) * f), y: ySlot }));
              else if (Math.abs(z1 + hG) < 1 && Math.abs(z2 + hG) < 1 && x1 <= xIn + 1 && x2 <= xIn + 1) fracs.forEach(f => slInG.push({ u: xIn - (x1 + (x2 - x1) * f), y: ySlot }));
            }
          }

          // 4 identical horizontal 80×80 R4 corner plates (2 outer + 2 inner)
          const rCorner = 4;
          const gusOuter = polygonToPrimitives([
            { x: 0, y: 0, r: 0 }, { x: flW, y: 0, r: rCorner }, { x: flW, y: flW, r: 0 }, { x: 0, y: flW, r: rCorner },
          ]);
          const gusArea = flW * flW - 2 * (1 - Math.PI / 4) * rCorner * rCorner;
          const gusCut  = 4 * flW - 2 * (2 - Math.PI / 2) * rCorner;
          const makeUPlate = (id, nameHr, qty = 2) => ({
            id, nameHr, category: 'plate', qty,
            flatW: flW, flatH: flW, thickness: tM, bends: 0,
            outer: gusOuter, cutouts: [], holes: [], bendLines: [],
            cutLengthMm: round(gusCut, 1), pierces: 1,
            areaMm2: round(gusArea, 1),
            massKgEach: round((gusArea * tM * 1e-9) * STEEL_DENSITY_KG_M3, 3),
          });
          bottomBridges = { rCorner, inLow: null, inUp: null, lowFlight: null, upFlight: null };

          cornerStringers.push(
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U1', 'Vanjska L-obrazina U-zaokreta — Komad 1 (Donji bok, 1×90°)', D, yEntry, dropLow, yO1, dropCorner, true, slU1, topJointBlends.u1, { horzCapEnd: flW }),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U2', 'Vanjska L-obrazina U-zaokreta — Komad 2 (Stražnji zid, 1×90°)', Bw, yO1, dropCorner, yO2, dropCorner, true, slU2, topJointBlends.u2, { horzCapStart: flW, horzCapEnd: flW }),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U3', 'Vanjska L-obrazina U-zaokreta — Komad 3 (Gornji bok, 1×90°)', D, yO2, dropCorner, yEnd, dropUp, true, slU3, topJointBlends.u3, { horzCapStart: flW }),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U_UNUT_D', 'Unutarnja L-obrazina U-zaokreta — Komad 4 (Donji krak, 1×90°)', inW, yEntry, dropLow, yI1, dropCorner, false, slInD, topJointBlends.uInD),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U_UNUT_S', 'Unutarnja L-obrazina U-zaokreta — Komad 5 (Srednji most, 1×90°)', gapU, yI1, dropCorner, yI2, dropCorner, false, slInS, topJointBlends.uInS),
            buildCornerLStringerPart(metrics, 'OBR_ZAVOJ_U_UNUT_G', 'Unutarnja L-obrazina U-zaokreta — Komad 6 (Gornji krak, 1×90°)', inW, yI2, dropCorner, yEnd, dropUp, false, slInG, topJointBlends.uInG),
            makeUPlate('PL_KUT_VANJ', `Donja horizontalna kutna ploča vanjskih 90° kutova (${flW}×${flW} mm, R${rCorner})`, 2),
            makeUPlate('PL_KUT_UNUT', `Donja horizontalna kutna ploča unutarnjih 90° kutova (${flW}×${flW} mm, R${rCorner})`, 2)
          );
        }
        const sLow = buildFlightStringerSegments(metrics, flLow, lowTreadPart, topJointBlends ? topJointBlends.lowFlight : null);
        const sUp = buildFlightStringerSegments(metrics, flUp, upTreadPart, topJointBlends ? topJointBlends.upFlight : null);
        flightSegBounds.push(sLow.segBounds, sUp.segBounds);
        parts.push(...sLow.segments, ...sUp.segments, ...cornerStringers, ...winderParts);
      } else {
        const sLow = buildFlightStringerSegments(metrics, flLow, lowTreadPart);
        const sUp = buildFlightStringerSegments(metrics, flUp, upTreadPart);
        flightSegBounds.push(sLow.segBounds, sUp.segBounds);
        parts.push(...sLow.segments, ...sUp.segments, buildLandingTray(metrics, landing.width, landing.depth));
      }
    }

    if (!isCentralTube) {
      parts.push(...buildMountingPlates(metrics, flights[flights.length - 1].angleRad, flights[0].going));
    }

    // When L-Oblik or U-Oblik turn side is mirrored (flipLR), mirror asymmetric 2D flat patterns
    // along X = flatW / 2 so laser-cut DXF blanks & bend lines match the chosen Left/Right turn 100%!
    if ((cfg.shape === 'l_shaped' || cfg.shape === 'u_shaped') && cfg.flipLR) {
      const mirrorPrim = (p, w) => {
        if (p.type === 'LINE') {
          return { type: 'LINE', x1: w - p.x1, y1: p.y1, x2: w - p.x2, y2: p.y2 };
        }
        if (p.type === 'ARC') {
          return {
            type: 'ARC',
            cx: w - p.cx, cy: p.cy, r: p.r,
            startAngle: Math.PI - p.startAngle,
            endAngle: Math.PI - p.endAngle,
            ccw: !p.ccw,
          };
        }
        return p;
      };
      for (const p of parts) {
        if (!p || !p.flatW) continue;
        if (/^(ZAVOJ_|OBR_)/.test(p.id)) {
          const w = p.flatW;
          if (Array.isArray(p.outer)) p.outer = p.outer.map(pr => mirrorPrim(pr, w));
          if (Array.isArray(p.cutouts)) {
            p.cutouts = p.cutouts.map(c => {
              if (Array.isArray(c)) return c.map(pr => mirrorPrim(pr, w));
              if (c && Array.isArray(c.primitives)) {
                return Object.assign({}, c, {
                  cx: typeof c.cx === 'number' ? (w - c.cx) : c.cx,
                  angleRad: typeof c.angleRad === 'number' ? (-c.angleRad) : c.angleRad,
                  primitives: c.primitives.map(pr => mirrorPrim(pr, w)),
                });
              }
              return c;
            });
          }
          if (Array.isArray(p.holes)) p.holes = p.holes.map(h => Object.assign({}, h, { x: w - h.x }));
          if (Array.isArray(p.bendLines)) {
            p.bendLines = p.bendLines.map(b => Object.assign({}, b, { x1: w - b.x1, x2: w - b.x2 }));
          }
        }
      }
    }

    let totalPieces = 0, totalNetWeightKg = 0, totalAreaM2 = 0, totalCutLengthM = 0, totalPierces = 0, totalBends = 0, totalEngraveLengthM = 0;
    for (const p of parts) {
      totalPieces += p.qty;
      totalNetWeightKg += p.massKgEach * p.qty;
      totalAreaM2 += (p.areaMm2 * 1e-6) * p.qty;
      totalCutLengthM += (p.cutLengthMm / 1000) * p.qty;
      totalPierces += p.pierces * p.qty;
      totalBends += p.bends * p.qty;
      totalEngraveLengthM += (0.18 + (p.bends || 0) * 0.04) * p.qty;
    }

    const landingPostWeightKg = landing ? round(((landing.elevationY / 1000) * 2 * 9.4), 1) : 0;

    const sheetOnlyParts = parts.filter(p => p.category !== 'tube');
    const tubeWeightKg = parts.filter(p => p.category === 'tube').reduce((s, p) => s + p.massKgEach * p.qty, 0);
    const nesting = (global.SMS && global.SMS.Nesting && sheetOnlyParts.length > 0)
      ? global.SMS.Nesting.nestParts(sheetOnlyParts, {
          sheetFormat: cfg.sheetFormat, partSpacing: cfg.partSpacing,
          sheetMargin: cfg.sheetMargin, thickness: cfg.thickness,
        })
      : null;

    const grossWeightKg = round((nesting ? nesting.grossWeightKg : totalNetWeightKg * 1.28) + tubeWeightKg * 1.08, 1);
    const finishInfo = FINISH_CATALOG[cfg.finish] || FINISH_CATALOG.ral9005;

    const pr = Object.assign({}, DEFAULT_ADMIN_PRICING, cfg.adminPricing || {});
    const steelEurPerKg = Math.max(0, Number(isGalvSheet ? pr.galvSteelEurPerKg : pr.steelEurPerKg));
    const laserBase4 = Math.max(0, Number(pr.laserEurPerM4mm));
    const laserThicknessScale = cfg.thickness === 4 ? 1.0 : (cfg.thickness === 5 ? 1.207 : 1.483);
    const laserN2SurchargePct = clamp(Number(pr.laserN2SurchargePct ?? 32), 0, 150);
    const laserGasMult = isGalvSheet ? (1 + laserN2SurchargePct / 100) : 1.0;
    const laserEurPerM = round(laserBase4 * laserThicknessScale * laserGasMult, 2);
    const pierceEur = Math.max(0, Number(pr.pierceEur));
    const engraveEurPerM = Math.max(0, Number(pr.engraveEurPerM));
    const laserVendorSetupFee = Math.max(0, Number(pr.laserVendorSetupFee) || 0);
    const laserVendorHourlyCost = Math.max(10, Number(pr.laserVendorHourlyCost) || 55);
    const laserVendorN2GasEurH = Math.max(0, Number(pr.laserVendorN2GasEurH ?? 22));
    const laserVendorEffectiveHourlyCost = round(laserVendorHourlyCost + (isGalvSheet ? laserVendorN2GasEurH : 0), 2);
    const laserVendorVatPct = clamp(Number(pr.laserVendorVatPct ?? 25), 0, 50);
    const bendBase = Math.max(0, Number(pr.bendEurBase));
    const bendEur = round(cfg.thickness >= 5 ? bendBase * 1.285 : bendBase, 2);
    const marginPct = clamp(Number(pr.marginPct ?? 65), 0, 400);
    const vatPct = clamp(Number(pr.vatPct ?? 0), 0, 50);

    const landingWeldBonus = landing ? 240 : 0;
    const totalStringerSegments = flightSegBounds.reduce((s, b) => s + (b.length - 1), 0);
    const weldAssemblyEur = 220 + totalVisibleTreads * 14 + Math.max(0, totalStringerSegments - 1) * 35 + landingWeldBonus;

    const materialCost = (grossWeightKg + landingPostWeightKg) * steelEurPerKg;

    // Separate Outsourced 3 kW Fiber-Laser Subcontract Cost (O2 mild steel / N2 4 mm galvanized)
    const laserSubcontractCutCost = round(totalCutLengthM * laserEurPerM, 2);
    const laserSubcontractPierceCost = round(totalPierces * pierceEur, 2);
    const laserSubcontractEngraveCost = round(totalEngraveLengthM * engraveEurPerM, 2);
    const laserSubcontractSetupCost = round(laserVendorSetupFee, 2);
    const laserSubcontractTotal = round(
      laserSubcontractCutCost + laserSubcontractPierceCost + laserSubcontractEngraveCost + laserSubcontractSetupCost,
      2
    );
    const laserSubcontractGross = round(laserSubcontractTotal * (1 + laserVendorVatPct / 100), 2);
    const laserCost = laserSubcontractTotal;

    // Estimated Laser Subcontractor Real Operating Cost & Profit (3 kW Fiber Laser: O2 for black steel, N2 for 4 mm galvanized)
    const nestedSheetsCount = nesting ? Math.max(1, nesting.totalSheets || 1) : 1;
    const cutSpeedMMin = isGalvSheet
      ? 1.75                                                              // 3 kW N2 high-pressure on 4 mm galvanized
      : (cfg.thickness === 4 ? 2.80 : (cfg.thickness === 5 ? 2.30 : 1.90)); // 3 kW O2 on 4 / 5 / 6 mm mild steel
    const pierceSecEach = isGalvSheet
      ? 0.55
      : (cfg.thickness === 4 ? 0.40 : (cfg.thickness === 5 ? 0.50 : 0.65));
    const sheetsHandlingMin = 12 + nestedSheetsCount * 4;
    const laserRunMinutes = round(
      (totalCutLengthM / cutSpeedMMin) + ((totalPierces * pierceSecEach) / 60) + (totalEngraveLengthM / 12) + sheetsHandlingMin,
      1
    );
    const laserRunHours = round(laserRunMinutes / 60, 3);
    const laserVendorN2GasCost = isGalvSheet ? round(laserRunHours * laserVendorN2GasEurH, 2) : 0;
    const laserVendorInternalCost = round(laserRunHours * laserVendorEffectiveHourlyCost, 2);
    const laserVendorProfit = round(laserSubcontractTotal - laserVendorInternalCost, 2);
    const laserVendorMarginPct = laserSubcontractTotal > 0 ? round((laserVendorProfit / laserSubcontractTotal) * 100, 1) : 0;
    const laserEffectiveHourlyRate = laserRunHours > 0 ? round(laserSubcontractTotal / laserRunHours, 2) : 0;

    const bendingCost = totalBends * bendEur;
    const surfaceAreaBothSidesM2 = totalAreaM2 * 2;
    const finishEurPerM2 = (isGalvSheet && cfg.finish === 'galvanized') ? 0 : finishInfo.eurPerM2;
    const finishCost = surfaceAreaBothSidesM2 * finishEurPerM2;

    const railingSides = cfg.railing === 'both' ? 2 : (cfg.railing === 'none' ? 0 : 1);
    const railingLengthM = ((totalSlopeLength + (landing ? landing.width : 0)) / 1000) * railingSides;
    const railingCost = railingLengthM * 135;
    const railingWeightKg = railingLengthM * 9.5;

    let treadSurfaceCost = 0;
    if (cfg.treadSurface === 'checkered') treadSurfaceCost = totalVisibleTreads * 12 + (landing ? 65 : 0);
    if (cfg.treadSurface === 'wood_inlay') treadSurfaceCost = totalVisibleTreads * 48 + (landing ? 190 : 0);

    const fabAndFinishCost = round(bendingCost + weldAssemblyEur + finishCost + railingCost + treadSurfaceCost, 2);
    const directCost = round(materialCost + laserSubcontractTotal + fabAndFinishCost, 2);
    const directCostWithVendorVat = round(materialCost + laserSubcontractGross + fabAndFinishCost, 2);

    // Dalmafence nije u sustavu PDV-a (vatPct = 0): zadržavamo ukupnu prodajnu razinu (1.65x), sav iznos ostaje u prihodu/profitu
    const priceNet = Math.round((directCost * (1 + marginPct / 100)) / 10) * 10;
    const vatAmount = round(priceNet * (vatPct / 100), 2);
    const priceGross = round(priceNet + vatAmount, 2);
    const profit = round(priceNet - directCost, 2);
    const profitAfterVendorVat = round(priceNet - directCostWithVendorVat, 2);
    const profitMarginOnRevenuePct = priceNet > 0 ? round((profit / priceNet) * 100, 1) : 0;

    const quote = {
      materialCost: round(materialCost, 2),
      steelEurPerKg,
      sheetMaterial: cfg.sheetMaterial,
      sheetMaterialLabel,
      assistGas, assistGasLabel, laserPowerKw: 3,
      laserCost: round(laserCost, 2),
      laserEurPerM, pierceEur, engraveEurPerM, laserN2SurchargePct,
      totalEngraveLengthM: round(totalEngraveLengthM, 2),
      laserSubcontractCutCost, laserSubcontractPierceCost, laserSubcontractEngraveCost,
      laserSubcontractSetupCost, laserSubcontractTotal, laserSubcontractGross, laserVendorVatPct,
      cutSpeedMMin: round(cutSpeedMMin, 2),
      laserRunMinutes, laserRunHours,
      laserVendorHourlyCost, laserVendorN2GasEurH, laserVendorEffectiveHourlyCost, laserVendorN2GasCost,
      laserVendorInternalCost, laserVendorProfit, laserVendorMarginPct, laserEffectiveHourlyRate,
      bendingCost: round(bendingCost, 2), weldAssemblyEur: round(weldAssemblyEur, 2),
      finishCost: round(finishCost, 2), railingCost: round(railingCost, 2),
      treadSurfaceCost: round(treadSurfaceCost, 2), fabAndFinishCost,
      directCost, directCostWithVendorVat,
      marginPct, profit, profitAfterVendorVat, profitMarginOnRevenuePct,
      marginEur: profit, priceNet, vatPct, vatAmount, priceGross,
      netWeightKg: round(totalNetWeightKg + landingPostWeightKg + railingWeightKg, 1),
      sheetNetWeightKg: round(totalNetWeightKg, 1),
      grossWeightKg: round(grossWeightKg, 1),
      railingWeightKg: round(railingWeightKg, 1),
      surfaceAreaM2: round(surfaceAreaBothSidesM2, 2),
      totalCutLengthM: round(totalCutLengthM, 1),
      totalPierces, totalBends, totalPieces,
      stringerSegmentsPerSide: totalStringerSegments,
    };

    return {
      cfg, std, metrics, flights, landing, customCad, topJointBlends, bottomBridges,
      segBounds: flightSegBounds[0], flightSegBounds,
      parts, nesting, quote, finishInfo,
    };
  }

  global.SMS = global.SMS || {};
  global.SMS.Math = {
    STANDARDS, DEFAULT_CONFIG, DEFAULT_ADMIN_PRICING, FINISH_CATALOG, SHEET_FORMATS, CAD_PRESETS, TUBE_PROFILES, STEEL_DENSITY_KG_M3,
    solveOptimalRises, solveAutoRises: solveOptimalRises, computeTopFilletArc,
    computeIdealRunForHeight, suggestIdealDistribution, computeStairsModel, round, clamp,
  };
})(window);
