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

  const DEFAULT_CONFIG = {
    standard: 'din18065',         // 'din18065' | 'iso14122'
    shape: 'straight',            // 'straight' | 'l_shaped' | 'u_shaped'
    turnStyle: 'winders',         // 'winders' (Trokut skale 3/6 kom — DEFAULT!) | 'platform' (Ravni podest)
    flipLR: false,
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
    const maxDLow = Math.min(720, Math.max(80, lowRun * 0.72));
    const maxDUp  = Math.min(820, Math.max(80, upRun * 0.48));
    const totalSpan2W = 2 * wingLen;

    let best = null;
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const dLow = (maxDLow * (0.30 + 0.70 * (i / steps)));
      for (let j = 0; j <= steps; j++) {
        const dUp = (maxDUp * (0.30 + 0.70 * (j / steps)));
        const L1 = dLow + wingLen;
        const L2 = wingLen + dUp;
        const yStart = yEntry - dLow * m1;
        const yFinish = yEnd + dUp * m2;
        // Solve exact C1 2-piece quadratic spline meeting at u = wingLen with shared (yMid, mMid):
        const mMid = (yFinish - yStart - 0.5 * L1 * m1 - 0.5 * L2 * m2) / (0.5 * (L1 + L2));
        if (mMid < 0.08) continue; // keep strictly rising everywhere!
        const yMid = yStart + 0.5 * L1 * (m1 + mMid);
        const aQ1 = (mMid - m1) / (2 * L1);
        const aQ2 = (m2 - mMid) / (2 * L2);
        const evalBase = (u) => {
          if (u <= wingLen) {
            const s = u + dLow;
            return yStart + m1 * s + aQ1 * s * s;
          }
          const s = u - wingLen;
          return yMid + mMid * s + aQ2 * s * s;
        };

        // Compute minimum smooth sin^2 boost (preserves exact C1 tangent at both endpoints!) so curve clears ALL treads by >= 8 mm
        const spanAll = L1 + L2;
        let boost = 0;
        for (const [uChk, yMinReq] of winderCheckPts) {
          const frac = clamp((uChk + dLow) / spanAll, 0.04, 0.96);
          const s2 = Math.sin(Math.PI * frac);
          const w = s2 * s2;
          const def = (yMinReq + 8) - evalBase(uChk);
          if (def > 0 && w > 0.05) {
            const reqBoost = def / w;
            if (reqBoost > boost) boost = reqBoost;
          }
        }
        // Score: prefer gentle curvature, minimal extra boost, and clean visual flow
        const curvCost = (Math.abs(aQ1) + Math.abs(aQ2)) * 90000;
        const score = curvCost + boost * 2.2 + Math.abs(dLow - dUp) * 0.04;
        if (!best || score < best.score) {
          best = { mode: 'q2', dLow, dUp, L1, L2, spanAll, yStart, yMid, mMid, aQ1, aQ2, boost, score };
        }
      }
    }

    // Fallback for long shallow turns (e.g. U-Oblik 180° outer wall where avgSlope < m1/2):
    // Exact 3-piece C1 smooth tangent-arc ribbon (Entry Blend -> Gentle Rising Middle -> Exit Blend)!
    // Always strictly rising, silky smooth, ZERO kink, ZERO tread protrusion!
    if (!best) {
      for (let i = 0; i <= 5; i++) {
        const dLow = maxDLow * (0.35 + 0.65 * (i / 5));
        for (let j = 0; j <= 5; j++) {
          const dUp = maxDUp * (0.35 + 0.65 * (j / 5));
          for (const eFrac of [0.18, 0.28, 0.38]) {
            const e1 = Math.min(wingLen * 0.92, totalSpan2W * eFrac);
            const e2 = Math.min(wingLen * 0.92, totalSpan2W * eFrac);
            const T1 = dLow + e1;
            const T2 = e2 + dUp;
            const M = Math.max(0, totalSpan2W - e1 - e2);
            const yStart = yEntry - dLow * m1;
            const yFinish = yEnd + dUp * m2;
            const denom = 0.5 * T1 + M + 0.5 * T2;
            const mMid = (yFinish - yStart - 0.5 * T1 * m1 - 0.5 * T2 * m2) / Math.max(1, denom);
            if (mMid < 0.04) continue;
            const aQ1 = (mMid - m1) / (2 * T1);
            const aQ2 = (m2 - mMid) / (2 * T2);
            const yE1 = yStart + 0.5 * T1 * (m1 + mMid);
            const yE2 = yE1 + M * mMid;
            const evalBase = (u) => {
              if (u <= e1) {
                const s = u + dLow;
                return yStart + m1 * s + aQ1 * s * s;
              }
              if (u <= totalSpan2W - e2) {
                return yE1 + mMid * (u - e1);
              }
              const s = u - (totalSpan2W - e2);
              return yE2 + mMid * s + aQ2 * s * s;
            };
            const spanAll = dLow + totalSpan2W + dUp;
            let boost = 0;
            for (const [uChk, yMinReq] of winderCheckPts) {
              const frac = clamp((uChk + dLow) / spanAll, 0.04, 0.96);
              const s2 = Math.sin(Math.PI * frac);
              const w = s2 * s2;
              const def = (yMinReq + 10) - evalBase(uChk);
              if (def > 0 && w > 0.04) {
                const reqBoost = def / w;
                if (reqBoost > boost) boost = reqBoost;
              }
            }
            const curvCost = (Math.abs(aQ1) + Math.abs(aQ2)) * 90000;
            const score = curvCost + boost * 1.8 + Math.abs(dLow - dUp) * 0.04;
            if (!best || score < best.score) {
              best = { mode: 'q3', dLow, dUp, e1, e2, yStart, yE1, yE2, mMid, aQ1, aQ2, spanAll, boost, score };
            }
          }
        }
      }
    }
    if (!best) return null;

    const evalY = (u) => {
      let base;
      if (best.mode === 'q3') {
        if (u <= best.e1) {
          const s = u + best.dLow;
          base = best.yStart + m1 * s + best.aQ1 * s * s;
        } else if (u <= totalSpan2W - best.e2) {
          base = best.yE1 + best.mMid * (u - best.e1);
        } else {
          const s = u - (totalSpan2W - best.e2);
          base = best.yE2 + best.mMid * s + best.aQ2 * s * s;
        }
      } else {
        base = (u <= wingLen)
          ? (best.yStart + m1 * (u + best.dLow) + best.aQ1 * (u + best.dLow) * (u + best.dLow))
          : (best.yMid + best.mMid * (u - wingLen) + best.aQ2 * (u - wingLen) * (u - wingLen));
      }
      const frac = clamp((u + best.dLow) / best.spanAll, 0, 1);
      const s = Math.sin(Math.PI * frac);
      return base + best.boost * s * s;
    };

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
      lowEndPts:   sampRel(-best.dLow, 0, 0, yEntry, 16),              // relative to (run, yEntry) on lowFlight
      wing1Full:   sampAbs(0, wingLen, 22),                            // (uLocal 0..wingLen, yWorld) on wing 1
      wing2Full:   sampAbs(wingLen, totalSpan2W, 22),                  // (uLocal 0..wingLen, yWorld) on wing 2
      upStartPts:  sampRel(totalSpan2W, totalSpan2W + best.dUp, totalSpan2W, yEnd, 16), // relative to (0, yEnd) on upFlight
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
      const isUpperFlight = flight.id === 'upper';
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

    cfg.shape = ['straight', 'l_shaped', 'u_shaped'].includes(cfg.shape) ? cfg.shape : 'straight';
    cfg.turnStyle = cfg.turnStyle === 'platform' ? 'platform' : 'winders';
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
      complianceTitleHr = `⚠ Izvan granica — Zlatna sredina (${reasons.join(', ')})`;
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

    const metrics = {
      standard: cfg.standard,
      standardLabelHr: std.labelHr,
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

    if (cfg.shape === 'straight') {
      const treadPart = buildTreadFlatPattern(metrics, mainFl.treadPlateDepth, mainFl.treads);
      const { segments, segBounds } = buildFlightStringerSegments(metrics, mainFl, treadPart);
      flightSegBounds.push(segBounds);
      parts.push(treadPart, ...segments);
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
          const dropCorner = Math.max(dropLow, dropUp, metrics.riserHeight + metrics.stepFrontLip + metrics.stringerThroat + metrics.thickness);
          const yEntry = landing.elevationY;
          const yMid = yEntry + 2.5 * metrics.riserHeight;
          const yEnd = yEntry + 5.0 * metrics.riserHeight;
          const W = landing.width, L = landing.turnSpan, tM = metrics.thickness;
          const innerRun = 2.5 * landing.dIn;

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
          const dropCorner = Math.max(dropLow, dropUp, metrics.riserHeight + metrics.stepFrontLip + metrics.stringerThroat + metrics.thickness);
          const Rstep = metrics.riserHeight;
          const yEntry = landing.elevationY;
          const yEnd = yEntry + 6.0 * Rstep; // exact top height of Upper Tread #1 (0.00 mm step!)
          const D = landing.depth, Bw = landing.width, tM = metrics.thickness, flW = metrics.stringerFlange;
          const gapU = landing.gap || 160, inW = landing.inWing || 250;
          const hD = D / 2, hW = Bw / 2, hG = gapU / 2, xIn = -hD + inW;

          const outTot = 2 * D + Bw;
          const inTot  = 2 * inW + gapU;
          const yO1 = yEntry + (D / outTot) * 6 * Rstep;
          const yO2 = yEntry + ((D + Bw) / outTot) * 6 * Rstep;
          const yI1 = yEntry + (inW / inTot) * 6 * Rstep;
          const yI2 = yEntry + ((inW + gapU) / inTot) * 6 * Rstep;

          // Build continuous C1 outer & inner ribbons using EXACT 3D winder tread vertices along U1/U2/U3 and InD/InS/InG!
          const outChecks = [[0, yEntry], [outTot, yEnd]];
          const inChecks  = [[0, yEntry], [inTot,  yEnd]];
          for (const ws of landing.winderSteps) {
            const yTop = ws.elevationY;
            for (const [vx, vz] of ws.pts) {
              if (Math.abs(vz - hW) < 2) outChecks.push([vx + hD, yTop]);
              if (Math.abs(vx - hD) < 2) outChecks.push([D + (hW - vz), yTop]);
              if (Math.abs(vz + hW) < 2) outChecks.push([D + Bw + (hD - vx), yTop]);
              if (Math.abs(vz - hG) < 2 && vx <= xIn + 2) inChecks.push([vx + hD, yTop]);
              if (Math.abs(vx - xIn) < 2 && Math.abs(vz) <= hG + 2) inChecks.push([inW + (hG - vz), yTop]);
              if (Math.abs(vz + hG) < 2 && vx <= xIn + 2) inChecks.push([inW + gapU + (xIn - vx), yTop]);
            }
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

    parts.push(...buildMountingPlates(metrics, flights[flights.length - 1].angleRad, flights[0].going));

    // When L-Oblik or U-Oblik turn side is mirrored (flipLR), mirror asymmetric 2D flat patterns
    // along X = flatW / 2 so laser-cut DXF blanks & bend lines match the chosen Left/Right turn 100%!
    if (cfg.shape !== 'straight' && cfg.flipLR) {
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

    const nesting = (global.SMS && global.SMS.Nesting)
      ? global.SMS.Nesting.nestParts(parts, {
          sheetFormat: cfg.sheetFormat, partSpacing: cfg.partSpacing,
          sheetMargin: cfg.sheetMargin, thickness: cfg.thickness,
        })
      : null;

    const grossWeightKg = nesting ? nesting.grossWeightKg : totalNetWeightKg * 1.28;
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
      cfg, std, metrics, flights, landing, topJointBlends, bottomBridges,
      segBounds: flightSegBounds[0], flightSegBounds,
      parts, nesting, quote, finishInfo,
    };
  }

  global.SMS = global.SMS || {};
  global.SMS.Math = {
    STANDARDS, DEFAULT_CONFIG, DEFAULT_ADMIN_PRICING, FINISH_CATALOG, SHEET_FORMATS, STEEL_DENSITY_KG_M3,
    solveOptimalRises, solveAutoRises: solveOptimalRises, computeTopFilletArc,
    computeIdealRunForHeight, suggestIdealDistribution, computeStairsModel, round, clamp,
  };
})(window);
