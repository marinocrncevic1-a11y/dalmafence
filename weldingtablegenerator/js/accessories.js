/* ============================================================================
 * accessories.js — BP Tables Tab-and-Slot & Fireball-Inspired Fixturing Arsenal
 *
 * Every tool uses the EXACT same:
 *  - Sheet thickness (t = metalThickness)
 *  - Interlocking tab-and-slot joint clearance (c = jointClearance)
 *  - Native circular ARC dog-bone reliefs (reliefR = reliefDiameter / 2)
 *  - Siegmund fixture hole diameter & grid pitch (holeDiameter, pitch)
 * as the configured welding table!
 *
 * Joint architecture modeled directly on Blackdown Precision Tables (BP Tables):
 *  - Through-slot mortise & tenon perimeter tabs (self-squaring 90° box squares)
 *  - Stepped external corner finger tabs & base-to-wall center notches (V-Block & Risers)
 *  - Creative Fireball Tool-inspired problem solvers:
 *      * Open-corner "Mutant" 3D square (weld all 4 sides of a corner!)
 *      * 30°/60°/90° "Minion" picket/fence layout square
 *      * Pivoting 0°–90° "Magic" protractor square (curved ARC-slot + pink ENGRAVE ticks!)
 *      * Multi-height stepped tooth block + fence stop + universal vice mount
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6;

  // ==========================================================================
  // 10-Tool Modular Interlocking Fixturing Catalog
  // ==========================================================================
  const CATALOG = [
    {
      id: 'bp_vblock_100',
      code: 'A1',
      kind: '3d',
      nameHr: 'BP 3D V-Blok Prizma 100×100',
      nameEn: 'BP 3D V-Block Cradle 100×100',
      funcHr: '5-dijelni 3D box spoj sa zupcima i 131° V-utorom za cijevi Ø16–150 mm + 5 rupa u bazi',
      funcEn: '5-part interlocking box with 131° self-centering pipe V-notch & 5-hole base',
      subPartsCount: 5,
      dimsLabel: () => '100 × 100 × 90 mm',
    },
    {
      id: 'bp_sq3d_200',
      code: 'A2',
      kind: '3d',
      nameHr: 'BP 3D Kutnik 200×200 (Box)',
      nameEn: 'BP 3D Box Square 200×200',
      funcHr: '4-dijelni BP box spoj s prolaznim utorima, otvoren za stege i prorezima na licu',
      funcEn: '4-part BP through-slot box square, open hypotenuse for clamps, holes + slots',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × 200 × ${d.sqSmallW} mm`,
    },
    {
      id: 'bp_sq3d_300',
      code: 'A3',
      kind: '3d',
      nameHr: 'BP 3D Veliki Kutnik 300×300',
      nameEn: 'BP 3D Monster Box Square 300×300',
      funcHr: '4-dijelni teški BP 300×300 box kutnik s 3 zupca po rubu, mrežom rupa i 4 proreza',
      funcEn: '4-part heavy-duty 300×300 BP box square with 3 tabs/edge, hole grid & 4 slots',
      subPartsCount: 4,
      dimsLabel: () => '300 × 300 × 100 mm',
    },
    {
      id: 'fb_mutant_250',
      code: 'A4',
      kind: '3d',
      nameHr: 'Mutant 3D Otvoreni Kutnik 250',
      nameEn: 'Mutant Open-Corner 3D Square 250',
      funcHr: 'Fireball pristup: izrezani 90° vrh (55×55) za zavarivanje svih 4 strana kuta bez skidanja!',
      funcEn: 'Fireball-style open 90° apex (55×55 cutout) — weld all 4 sides of corner in place!',
      subPartsCount: 4,
      dimsLabel: (d) => `250 × 250 × ${d.sqLargeW} mm`,
    },
    {
      id: 'fb_minion_150',
      code: 'A5',
      kind: '3d',
      nameHr: 'Minion 30°/60°/90° Kutnik',
      nameEn: 'Minion 30°/60°/90° Fence Square',
      funcHr: '3-dijelni 3D T-spoj za ograde, razmake prečki i kuteve 30° / 60° / 90° u uskim prostorima',
      funcEn: '3-part 3D T-interlock square for picket spacing & 30°/60°/90° tight-space setups',
      subPartsCount: 3,
      dimsLabel: (d) => `160 × 140 × ${d.sqSmallW} mm`,
    },
    {
      id: 'fb_magic_angle',
      code: 'A6',
      kind: '3d',
      nameHr: 'Magic Podesivi Kutomjer 0°–90°',
      nameEn: 'Magic Adjustable Angle 0°–90°',
      funcHr: 'Zakretni 2-dijelni kutomjer s lučnim prorezom i graviranim kutevima 15°–75° za BILO KOJI kut!',
      funcEn: 'Pivoting 2-part protractor with curved arc-slot & engraved 15°–75° ticks for ANY angle!',
      subPartsCount: 2,
      dimsLabel: (d) => `220 × 220 × ${d.t} mm (2 dij.)`,
    },
    {
      id: 'bp_riser_200',
      code: 'A7',
      kind: '3d',
      nameHr: 'BP 3D Kocka / Produžetak 200',
      nameEn: 'BP 3D Riser & Extension 200×100',
      funcHr: '5-dijelna kutija sa zupcima i rupama na svih 5 lica — podizač, visoki graničnik ili produžetak',
      funcEn: '5-part finger-jointed riser block with holes on all 5 faces — elevate or extend table',
      subPartsCount: 5,
      dimsLabel: () => '200 × 100 × 100 mm',
    },
    {
      id: 'bp_vice_200',
      code: 'A8',
      kind: '3d',
      nameHr: 'BP 3D Nosač Škripca 200×200',
      nameEn: 'BP 3D Vice Mount Box 200×200',
      funcHr: '5-dijelno postolje za brzu montažu radioničkog škripca (4 duga proreza) na ploču ili bočnicu',
      funcEn: '5-part tab-and-slot pedestal with 4 universal vice mounting slots for tabletop or skirt',
      subPartsCount: 5,
      dimsLabel: () => '200 × 200 × 150 mm',
    },
    {
      id: 'fb_step_stop',
      code: 'A9',
      kind: 'flat',
      nameHr: 'Graničnik + Stepenasti Blok',
      nameEn: 'Fence Stop + Stepped Tooth Block',
      funcHr: 'Par: dugi graničnik 200 mm (klizni prorez) + Fireball stepenasti blok (10/20/30/40 mm visine)',
      funcEn: 'Pair: 200 mm slotted fence stop + Fireball multi-height stepped tooth block (10–40 mm)',
      subPartsCount: 2,
      dimsLabel: (d) => `200×${d.stripW} + 120×70 mm`,
    },
    {
      id: 'bp_flat_lsq',
      code: 'A10',
      kind: 'flat',
      nameHr: 'Ravni L-Kutnik 300×200 + Most',
      nameEn: 'Flat L-Square 300×200 + Bridge',
      funcHr: 'Plošni 90° L-kutnik (mreža rupa + prorezi) + stezni most 250 mm za gornje pritezanje okvira',
      funcEn: 'Flat 90° L-square (holes + slots) + 250 mm overhead bridge clamp bar for frames',
      subPartsCount: 2,
      dimsLabel: (d) => `300×200 + 250×${d.stripW + 5} mm`,
    },
  ];

  // ==========================================================================
  // Ready-Made Packages (Paketi alata)
  // ==========================================================================
  const PACKAGES = {
    none: {
      id: 'none',
      nameHr: 'Bez pribora',
      nameEn: 'No tools',
      items: {},
    },
    starter: {
      id: 'starter',
      nameHr: 'Start paket',
      nameEn: 'Starter Pack',
      items: {
        bp_vblock_100: 2,
        bp_sq3d_200: 2,
        fb_step_stop: 2,
        bp_flat_lsq: 2,
      },
    },
    pro: {
      id: 'pro',
      nameHr: 'Pro paket',
      nameEn: 'Pro Pack',
      items: {
        bp_vblock_100: 2,
        bp_sq3d_200: 2,
        bp_sq3d_300: 2,
        fb_mutant_250: 2,
        fb_minion_150: 2,
        fb_magic_angle: 1,
        bp_riser_200: 2,
        fb_step_stop: 3,
      },
    },
    master: {
      id: 'master',
      nameHr: 'Majstor paket',
      nameEn: 'Master Pack',
      items: {
        bp_vblock_100: 4,
        bp_sq3d_200: 2,
        bp_sq3d_300: 4,
        fb_mutant_250: 2,
        fb_minion_150: 2,
        fb_magic_angle: 2,
        bp_riser_200: 2,
        bp_vice_200: 1,
        fb_step_stop: 3,
        bp_flat_lsq: 2,
      },
    },
  };

  function getDefaultQuantities() {
    const out = {};
    for (const item of CATALOG) out[item.id] = 0;
    return out;
  }

  function detectActivePackage(qtyMap) {
    const q = qtyMap || {};
    for (const pkgKey of Object.keys(PACKAGES)) {
      const pkg = PACKAGES[pkgKey].items;
      let match = true;
      for (const item of CATALOG) {
        const cur = Math.max(0, parseInt(q[item.id], 10) || 0);
        const exp = pkg[item.id] || 0;
        if (cur !== exp) {
          match = false;
          break;
        }
      }
      if (match) return pkgKey;
    }
    return 'custom';
  }

  function getAccessoryParams(cfg) {
    const t = Math.max(2, Math.min(30, Number(cfg.metalThickness) || 8));
    const c = Math.max(0, Math.min(2.5, Number(cfg.jointClearance) || 0.2));
    const reliefR = Math.max(0.5, (Number(cfg.reliefDiameter) || 2) / 2);
    const holeDia = Math.max(6, Math.min(40, Number(cfg.holeDiameter) || 16));
    const pitch = Math.max(25, Math.min(200, Number(cfg.pitch) || 50));
    const stripW = Math.max(50, Math.ceil((holeDia + 28) / 5) * 5);
    const sqSmallW = Math.max(60, stripW + 10);
    const sqLargeW = Math.max(70, stripW + 15);
    const slotW = +(holeDia + 0.5).toFixed(2);
    const tabRecess = Math.round(Math.max(0.8, Math.min(4.0, t * 0.25)) * 10) / 10;
    const tabProtrusion = Math.round(Math.max(t * 0.55, t - tabRecess) * 10) / 10;
    const tabChamfer = Math.round(Math.max(0.6, Math.min(3.5, t * 0.20, tabProtrusion * 0.42)) * 10) / 10;
    return { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, sqLargeW, slotW, tabRecess, tabProtrusion, tabChamfer };
  }

  function pushAccChamferedTab(pts, ax, ay, bx, by, depth, chamfer) {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.2 || depth <= 0.1) return;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const nx = ty;
    const ny = -tx;
    const ch = Math.max(0, Math.min(Number(chamfer) || 0, depth * 0.45, len * 0.28));
    pts.push({ x: ax, y: ay });
    if (ch > 0.15) {
      pts.push({ x: ax + nx * (depth - ch), y: ay + ny * (depth - ch) });
      pts.push({ x: ax + tx * ch + nx * depth, y: ay + ty * ch + ny * depth });
      pts.push({ x: bx - tx * ch + nx * depth, y: by - ty * ch + ny * depth });
      pts.push({ x: bx + nx * (depth - ch), y: by + ny * (depth - ch) });
    } else {
      pts.push({ x: ax + nx * depth, y: ay + ny * depth });
      pts.push({ x: bx + nx * depth, y: by + ny * depth });
    }
    pts.push({ x: bx, y: by });
  }

  // Exact curved circular arc-slot cutout (4 native CCW/CW circular ARCs — 100% watertight!)
  function buildArcSlotPrimitives(cx, cy, R, halfW, aStart, aEnd) {
    const rOut = R + halfW;
    const rIn = Math.max(2, R - halfW);
    const capEndX = cx + R * Math.cos(aEnd);
    const capEndY = cy + R * Math.sin(aEnd);
    const capStartX = cx + R * Math.cos(aStart);
    const capStartY = cy + R * Math.sin(aStart);
    return [
      { type: 'ARC', cx, cy, r: rOut, startAngle: aStart, endAngle: aEnd, ccw: true },
      { type: 'ARC', cx: capEndX, cy: capEndY, r: halfW, startAngle: aEnd, endAngle: aEnd + Math.PI, ccw: true },
      { type: 'ARC', cx, cy, r: rIn, startAngle: aEnd, endAngle: aStart, ccw: false },
      { type: 'ARC', cx: capStartX, cy: capStartY, r: halfW, startAngle: aStart + Math.PI, endAngle: aStart + Math.PI * 2, ccw: true },
    ];
  }

  // Build a CCW rounded triangle cutout (for open BP triangular flange weight/clamp windows)
  function buildRoundedTriWindow(verts, cornerR) {
    const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const normA = (a) => { const T = Math.PI * 2; let r = a % T; return r < 0 ? r + T : r; };
    const data = [];
    for (let i = 0; i < 3; i++) {
      const pPrev = verts[(i + 2) % 3], pCur = verts[i], pNext = verts[(i + 1) % 3];
      const lIn = dist(pPrev, pCur), lOut = dist(pCur, pNext);
      if (lIn < 5 || lOut < 5) return [];
      const v1x = (pPrev.x - pCur.x) / lIn, v1y = (pPrev.y - pCur.y) / lIn;
      const v2x = (pNext.x - pCur.x) / lOut, v2y = (pNext.y - pCur.y) / lOut;
      const alpha = Math.acos(Math.max(-0.999, Math.min(0.999, v1x * v2x + v1y * v2y))) / 2;
      const tanA = Math.tan(alpha), sinA = Math.sin(alpha);
      const rSafe = Math.min(cornerR, Math.min(lIn, lOut) * 0.32 * tanA);
      const d = rSafe / tanA;
      const t1 = { x: pCur.x + v1x * d, y: pCur.y + v1y * d };
      const t2 = { x: pCur.x + v2x * d, y: pCur.y + v2y * d };
      const bx = v1x + v2x, by = v1y + v2y, bl = Math.hypot(bx, by) || 1;
      const ox = pCur.x + (bx / bl) * (rSafe / sinA);
      const oy = pCur.y + (by / bl) * (rSafe / sinA);
      data.push({ t1, t2, ox, oy, r: rSafe, a1: normA(Math.atan2(t1.y - oy, t1.x - ox)), a2: normA(Math.atan2(t2.y - oy, t2.x - ox)) });
    }
    const prims = [];
    for (let i = 0; i < 3; i++) {
      const cur = data[i], nxt = data[(i + 1) % 3];
      prims.push({ type: 'LINE', x1: cur.t2.x, y1: cur.t2.y, x2: nxt.t1.x, y2: nxt.t1.y });
      if (nxt.r > 0.3) {
        prims.push({ type: 'ARC', cx: nxt.ox, cy: nxt.oy, r: nxt.r, startAngle: nxt.a1, endAngle: nxt.a2, ccw: true });
      }
    }
    return prims;
  }

  /**
   * Helper: build a 4-Plate BP Tables Interlocking Triangular Box Square (BPT-WS-90 / S / Mutant!)
   *  - 2× Triangular side flanges (with perimeter through-slots + central clamp window)
   *  - 1× Bottom horizontal working wall (tabs locking into BOTH flanges + corner lock + slots)
   *  - 1× Vertical working wall (tabs locking into BOTH flanges + corner lock + Siegmund holes)
   *  - Optional `openApex` (Fireball Mutant style 55×55 corner weld-access cutout!)
   */
  function buildBPBoxSquare(opts, p, helpers) {
    const { idPref, prefix, L, H, W, tabCount, openApex } = opts;
    const { t, c, reliefR, holeDia, pitch, slotW, tabProtrusion, tabChamfer } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    const subParts = [];
    const assembly3D = [];

    const apexCut = openApex ? 55 : 0; // Fireball Mutant open weld-access corner!
    const tabLen = Math.min(28, Math.max(16, Math.round((L - apexCut) / (tabCount * 3.1))));
    const halfT = tabLen / 2;
    const halfN = (tabLen + c) / 2;
    const cornerTabW = Math.min(22, Math.max(14, Math.round((W - 2 * t) * 0.38)));

    // Tab positions along bottom wall X in [-L/2 + apexCut + 26 .. +L/2 - 34]
    const botTabXs = [];
    const xStart = -L / 2 + apexCut + Math.max(26, t + 16);
    const xEnd = L / 2 - 36;
    for (let i = 0; i < tabCount; i++) {
      botTabXs.push(tabCount === 1 ? (xStart + xEnd) / 2 : xStart + (xEnd - xStart) * (i / (tabCount - 1)));
    }
    // Tab positions along vertical wall Z in [apexCut + 26 .. H - 36]
    const wallTabZs = [];
    const zStart = apexCut + Math.max(26, t + 16);
    const zEnd = H - 36;
    for (let i = 0; i < tabCount; i++) {
      wallTabZs.push(tabCount === 1 ? (zStart + zEnd) / 2 : zStart + (zEnd - zStart) * (i / (tabCount - 1)));
    }

    // 1) TRIANGULAR SIDE FLANGES (×2, local X in [-L/2, +L/2], local Y in [-H/2, +H/2])
    const fPts = [];
    if (apexCut > 0) {
      // Mutant open-apex notch right at bottom-left (-L/2, -H/2) so welder accesses all 4 sides of joint!
      fPts.push(
        { x: -L / 2 + apexCut, y: -H / 2 },
        { x:  L / 2,           y: -H / 2 },
        { x:  L / 2,           y: -H / 2 + 22 },
        { x: -L / 2 + 22,      y:  H / 2 },
        { x: -L / 2,           y:  H / 2 },
        { x: -L / 2,           y: -H / 2 + apexCut },
        { x: -L / 2 + apexCut, y: -H / 2 + apexCut }
      );
    } else {
      fPts.push(
        { x: -L / 2,      y: -H / 2 },
        { x:  L / 2,      y: -H / 2 },
        { x:  L / 2,      y: -H / 2 + 22 },
        { x: -L / 2 + 22, y:  H / 2 },
        { x: -L / 2,      y:  H / 2 }
      );
    }

    const flangeCutouts = [];
    // Bottom through-slots at y = -H/2 + t/2
    for (const bx of botTabXs) {
      flangeCutouts.push(buildRectSlotPrimitives(bx, -H / 2 + t / 2, tabLen + c, t + c, reliefR));
    }
    // Vertical through-slots at x = -L/2 + t/2
    for (const wz of wallTabZs) {
      flangeCutouts.push(buildRectSlotPrimitives(-L / 2 + t / 2, wz - H / 2, t + c, tabLen + c, reliefR));
    }
    // Central triangular clamp-access & weight-reduction window
    const padWin = Math.max(38, apexCut > 0 ? apexCut + 18 : 38);
    if (L >= 190 && H >= 190) {
      const wA = { x: -L / 2 + padWin, y: -H / 2 + (apexCut > 0 ? padWin * 0.65 : 36) };
      const wB = { x:  L / 2 - 58,     y: -H / 2 + (apexCut > 0 ? padWin * 0.65 : 36) };
      const wC = { x: -L / 2 + padWin, y:  H / 2 - 58 };
      if (wB.x - wA.x >= 55 && wC.y - wA.y >= 55) {
        const triWin = buildRoundedTriWindow([wA, wB, wC], 12);
        if (triWin.length > 0) {
          triWin.areaMm2 = 0.5 * (wB.x - wA.x) * (wC.y - wA.y);
          flangeCutouts.push(triWin);
        }
      }
    }

    subParts.push({
      subId: `${idPref}_flange`,
      codeName: `${prefix} FLANGE`,
      width: L,
      height: H,
      perToolQty: 2,
      areaFactor: 0.54,
      outer: polygonToPrimitives(fPts, reliefR),
      cutouts: flangeCutouts,
      holes: [],
      engrave: [],
    });

    // 2) BOTTOM WORKING FACE (×1, spans X in [-L/2 + apexCut, +L/2 - 12], Y in [-W/2, +W/2])
    const bStart = -L / 2 + apexCut;
    const bEnd = L / 2 - 10;
    const bLen = bEnd - bStart;
    const bMidX = (bStart + bEnd) / 2;
    const yIn = W / 2 - t;
    const bPts = [{ x: -bLen / 2, y: -yIn }];
    // Bottom (-Y) edge recessed chamfered tabs protruding by tabProtrusion
    for (const bx of botTabXs) {
      const lx = bx - bMidX;
      if (lx - halfT <= -bLen / 2 + 2 || lx + halfT >= bLen / 2 - 2) continue;
      pushAccChamferedTab(bPts, lx - halfT, -yIn, lx + halfT, -yIn, tabProtrusion, tabChamfer);
    }
    bPts.push({ x: bLen / 2, y: -yIn }, { x: bLen / 2, y: yIn });
    // Top (+Y) edge recessed chamfered tabs protruding by tabProtrusion (reversed)
    for (const bx of [...botTabXs].reverse()) {
      const lx = bx - bMidX;
      if (lx - halfT <= -bLen / 2 + 2 || lx + halfT >= bLen / 2 - 2) continue;
      pushAccChamferedTab(bPts, lx + halfT, yIn, lx - halfT, yIn, tabProtrusion, tabChamfer);
    }
    // Left heel corner notch if closed apex (interlocks cleanly with Vertical Wall)
    if (apexCut === 0) {
      bPts.push(
        { x: -bLen / 2, y: yIn },
        { x: -bLen / 2, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + t + c * 0.5, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + t + c * 0.5, y: -(cornerTabW / 2 + c / 2) },
        { x: -bLen / 2, y: -(cornerTabW / 2 + c / 2) }
      );
    } else {
      bPts.push({ x: -bLen / 2, y: yIn });
    }

    const baseCutouts = [];
    const baseHoles = [];
    const innerW = W - 2 * t;
    if (bLen >= 140) {
      const sLen = Math.min(72, bLen * 0.34);
      if (innerW >= slotW * 2 + 18) {
        // Two parallel rows of slots (like BP 300×300×100!)
        const rowOff = Math.min(25, innerW * 0.27);
        baseCutouts.push(
          buildPillSlotPrimitives(-bLen * 0.16, -rowOff, sLen, slotW),
          buildPillSlotPrimitives(-bLen * 0.16,  rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24, -rowOff, sLen, slotW),
          buildPillSlotPrimitives( bLen * 0.24,  rowOff, sLen, slotW)
        );
      } else {
        baseCutouts.push(buildPillSlotPrimitives(bLen * 0.12, 0, sLen, slotW));
        baseHoles.push({ x: -bLen * 0.26, y: 0, d: holeDia, kind: 'fixture' });
      }
    } else {
      baseCutouts.push(buildPillSlotPrimitives(0, 0, Math.min(62, bLen * 0.5), slotW));
    }

    subParts.push({
      subId: `${idPref}_base`,
      codeName: `${prefix} BASE`,
      width: bLen,
      height: W,
      perToolQty: 1,
      outer: polygonToPrimitives(bPts, reliefR),
      cutouts: baseCutouts,
      holes: baseHoles,
      engrave: [],
    });

    // 3) VERTICAL WORKING FACE (×1, spans Z in [apexCut .. H - 10], local X = global Y in [-W/2, +W/2])
    const wStartZ = apexCut;
    const wEndZ = H - 10;
    const wH = wEndZ - wStartZ;
    const wMidZ = (wStartZ + wEndZ) / 2;
    const xInW = W / 2 - t;
    const wPts = [];
    // Bottom edge with centered recessed chamfered corner tab dropping into Base heel notch (if closed apex)
    if (apexCut === 0) {
      wPts.push({ x: -xInW, y: -wH / 2 + t });
      pushAccChamferedTab(wPts, -cornerTabW / 2, -wH / 2 + t, cornerTabW / 2, -wH / 2 + t, tabProtrusion, tabChamfer);
      wPts.push({ x: xInW, y: -wH / 2 + t });
    } else {
      wPts.push({ x: -xInW, y: -wH / 2 }, { x: xInW, y: -wH / 2 });
    }
    // Right (+X) edge recessed chamfered tabs protruding by tabProtrusion
    for (const wz of wallTabZs) {
      const ly = wz - wMidZ;
      if (ly - halfT <= -wH / 2 + t + 1 || ly + halfT >= wH / 2 - 2) continue;
      pushAccChamferedTab(wPts, xInW, ly - halfT, xInW, ly + halfT, tabProtrusion, tabChamfer);
    }
    wPts.push({ x: xInW, y: wH / 2 }, { x: -xInW, y: wH / 2 });
    // Left (-X) edge recessed chamfered tabs protruding by tabProtrusion (reversed)
    for (const wz of [...wallTabZs].reverse()) {
      const ly = wz - wMidZ;
      if (ly - halfT <= -wH / 2 + t + 1 || ly + halfT >= wH / 2 - 2) continue;
      pushAccChamferedTab(wPts, -xInW, ly + halfT, -xInW, ly - halfT, tabProtrusion, tabChamfer);
    }

    // Dense Siegmund hole grid on vertical working face
    const wallHoles = [];
    const hStep = Math.min(pitch, 50);
    const colXs = innerW >= holeDia * 2 + 24 ? [-Math.min(25, innerW * 0.27), Math.min(25, innerW * 0.27)] : [0];
    for (let z = wStartZ + Math.max(25, t + holeDia * 0.9); z <= wEndZ - Math.max(22, holeDia * 0.8); z += hStep) {
      const ly = z - wMidZ;
      for (const hx of colXs) {
        wallHoles.push({ x: hx, y: ly, d: holeDia, kind: 'fixture' });
      }
    }

    subParts.push({
      subId: `${idPref}_wall`,
      codeName: `${prefix} WALL`,
      width: W,
      height: wH,
      perToolQty: 1,
      outer: polygonToPrimitives(wPts, reliefR),
      cutouts: [],
      holes: wallHoles,
      engrave: [],
    });

    // Exact 3D interlocked assembly transforms
    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0, -W / 2 + t / 2, H / 2], explode: [0, -34, 24] });
    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0,  W / 2 - t / 2, H / 2], explode: [0,  34, 24] });
    assembly3D.push({ subId: `${idPref}_base`,   orient: 'flat',   pos: [bMidX, 0, t / 2],          explode: [0,   0,  6] });
    assembly3D.push({ subId: `${idPref}_wall`,   orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wMidZ], explode: [-34, 0, 24] });

    return { subParts, assembly3D };
  }

  /**
   * Build exact laser-cut sub-part templates & 3D assemblies for any tool in CATALOG
   */
  function buildToolTemplate(toolId, cfg, helpers) {
    const p = getAccessoryParams(cfg);
    const { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, sqLargeW, slotW } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    let subParts = [];
    let assembly3D = [];

    const rectPoly = (w, h) => [
      { x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 },
      { x:  w / 2, y:  h / 2 }, { x: -w / 2, y:  h / 2 },
    ];

    if (toolId === 'bp_vblock_100') {
      // ======================================================================
      // A1: BP 3D V-BLOCK 100×100 (Exact BPT-VB-100 5-part tab-and-slot box!)
      //   - 1× 5-hole square base with 4 centered perimeter tabs
      //   - 2× V-notch walls (131° self-centering pipe cradle + bottom notch + stepped corner tabs)
      //   - 2× Side walls (bottom notch + matching corner finger notches + central hole)
      // ======================================================================
      const S = 100, H = 90, Hs = 68;
      const baseTabW = 24;
      const hbt = baseTabW / 2;
      const hbn = (baseTabW + c) / 2;
      const bIn = S / 2 - t;
      const bOut = S / 2;

      // 1) BASE PLATE (×1) with 4 perimeter tabs + 5 Siegmund holes
      const bPts = [
        { x: -bIn, y: -bIn }, { x: -hbt, y: -bIn }, { x: -hbt, y: -bOut }, { x: hbt, y: -bOut }, { x: hbt, y: -bIn }, { x: bIn, y: -bIn },
        { x: bIn, y: -hbt }, { x: bOut, y: -hbt }, { x: bOut, y: hbt }, { x: bIn, y: hbt }, { x: bIn, y: bIn },
        { x: hbt, y: bIn }, { x: hbt, y: bOut }, { x: -hbt, y: bOut }, { x: -hbt, y: bIn }, { x: -bIn, y: bIn },
        { x: -bIn, y: hbt }, { x: -bOut, y: hbt }, { x: -bOut, y: -hbt }, { x: -bIn, y: -hbt },
      ];
      const bHoles = [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }];
      if (bIn >= 25 + holeDia / 2 + 2) {
        for (const sx of [-25, 25]) {
          for (const sy of [-25, 25]) bHoles.push({ x: sx, y: sy, d: holeDia, kind: 'fixture' });
        }
      }
      subParts.push({
        subId: 'acc_vb_base', codeName: 'A1 V-BLK BASE', width: S, height: S, perToolQty: 1,
        outer: polygonToPrimitives(bPts, reliefR), cutouts: [], holes: bHoles, engrave: [],
      });

      // 2) V-NOTCH WALLS (×2): 131° V-notch on top, bottom center notch for base tab, stepped corner finger tabs
      const vDrop = Math.round((S / 2 - 12) / Math.tan((131 / 2) * Math.PI / 180)); // exact 131° V-angle (~18 mm drop)
      const cTabZLo = -H / 2 + 22, cTabZHi = -H / 2 + 48;
      const vPts = [
        { x: -bIn, y: -H / 2 }, { x: -hbn, y: -H / 2 }, { x: -hbn, y: -H / 2 + t + c * 0.5 },
        { x:  hbn, y: -H / 2 + t + c * 0.5 }, { x: hbn, y: -H / 2 }, { x: bIn, y: -H / 2 },
        // Right stepped corner finger tab
        { x: bIn, y: cTabZLo }, { x: bOut, y: cTabZLo }, { x: bOut, y: cTabZHi }, { x: bIn, y: cTabZHi },
        { x: bIn, y: H / 2 },
        // 131° self-centering V-notch across top edge
        { x:  bIn - 4, y: H / 2 }, { x: 0, y: H / 2 - vDrop }, { x: -bIn + 4, y: H / 2 },
        { x: -bIn, y: H / 2 },
        // Left stepped corner finger tab
        { x: -bIn, y: cTabZHi }, { x: -bOut, y: cTabZHi }, { x: -bOut, y: cTabZLo }, { x: -bIn, y: cTabZLo },
      ];
      subParts.push({
        subId: 'acc_vb_vwall', codeName: 'A1 V-BLK CRADLE', width: S, height: H, perToolQty: 2,
        outer: polygonToPrimitives(vPts, reliefR), cutouts: [], holes: [{ x: 0, y: -6, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      // 3) SIDE WALLS (×2): bottom center notch + matching corner finger notches + central locating hole
      const sOffY = -Hs / 2;
      const nLo = sOffY + 22 - c / 2, nHi = sOffY + 48 + c / 2;
      const sNotchX = bOut - (t + c * 0.5);
      const sPts = [
        { x: -bOut, y: sOffY }, { x: -hbn, y: sOffY }, { x: -hbn, y: sOffY + t + c * 0.5 },
        { x:  hbn, y: sOffY + t + c * 0.5 }, { x: hbn, y: sOffY }, { x: bOut, y: sOffY },
        { x: bOut, y: nLo }, { x: sNotchX, y: nLo }, { x: sNotchX, y: nHi }, { x: bOut, y: nHi },
        { x: bOut, y: Hs / 2 }, { x: -bOut, y: Hs / 2 },
        { x: -bOut, y: nHi }, { x: -sNotchX, y: nHi }, { x: -sNotchX, y: nLo }, { x: -bOut, y: nLo },
      ];
      subParts.push({
        subId: 'acc_vb_side', codeName: 'A1 V-BLK SIDE', width: S, height: Hs, perToolQty: 2,
        outer: polygonToPrimitives(sPts, reliefR), cutouts: [], holes: [{ x: 0, y: 4, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      assembly3D.push({ subId: 'acc_vb_base',  orient: 'flat',   pos: [0, 0, t / 2],              explode: [0, 0, 6] });
      assembly3D.push({ subId: 'acc_vb_vwall', orient: 'wallXZ', pos: [0, -S / 2 + t / 2, H / 2], explode: [0, -28, 22] });
      assembly3D.push({ subId: 'acc_vb_vwall', orient: 'wallXZ', pos: [0,  S / 2 - t / 2, H / 2], explode: [0,  28, 22] });
      assembly3D.push({ subId: 'acc_vb_side',  orient: 'wallYZ', pos: [-S / 2 + t / 2, 0, Hs / 2], explode: [-28, 0, 22] });
      assembly3D.push({ subId: 'acc_vb_side',  orient: 'wallYZ', pos: [ S / 2 - t / 2, 0, Hs / 2], explode: [ 28, 0, 22] });
    } else if (toolId === 'bp_sq3d_200') {
      const res = buildBPBoxSquare({ idPref: 'acc_bpsq200', prefix: 'A2 BP-SQ200', L: 200, H: 200, W: sqSmallW, tabCount: 2, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'bp_sq3d_300') {
      const res = buildBPBoxSquare({ idPref: 'acc_bpsq300', prefix: 'A3 BP-SQ300', L: 300, H: 300, W: 100, tabCount: 3, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'fb_mutant_250') {
      const res = buildBPBoxSquare({ idPref: 'acc_mutant250', prefix: 'A4 MUTANT', L: 250, H: 250, W: sqLargeW, tabCount: 2, openApex: true }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D;
    } else if (toolId === 'fb_minion_150') {
      // ======================================================================
      // A5: FIREBALL MINION 30°/60°/90° 3D T-INTERLOCK FENCE SQUARE (3 parts!)
      //   - 1× 30°-60°-90° triangular central web with bottom & vertical through-tabs
      //   - 2× Perpendicular reference flanges (bottom 160×W + vertical 140×W) with center through-slots
      // ======================================================================
      const B = 160, H = 140, W = sqSmallW;
      const tabL = 34;
      const bTabX = 10;
      const wTabZ = H * 0.54;
      // 1) BOTTOM FLANGE (×1)
      const bfCut = [
        buildRectSlotPrimitives(bTabX, 0, tabL + c, t + c, reliefR),
        buildRectSlotPrimitives(-B / 2 + t / 2, 0, t + c, Math.min(24, W * 0.36) + c, reliefR),
      ];
      const bfHoles = [{ x: -B / 2 + 44, y: 0, d: holeDia, kind: 'fixture' }, { x: B / 2 - 28, y: 0, d: holeDia, kind: 'fixture' }];
      subParts.push({
        subId: 'acc_min_base', codeName: 'A5 MINION BASE', width: B, height: W, perToolQty: 1,
        outer: polygonToPrimitives(rectPoly(B, W), 0), cutouts: bfCut, holes: bfHoles, engrave: [],
      });
      // 2) VERTICAL FLANGE (×1)
      const hct = Math.min(24, W * 0.36) / 2;
      const wfPts = [
        { x: -W / 2, y: -H / 2 + t }, { x: -hct, y: -H / 2 + t }, { x: -hct, y: -H / 2 },
        { x:  hct, y: -H / 2 }, { x: hct, y: -H / 2 + t }, { x: W / 2, y: -H / 2 + t },
        { x:  W / 2, y: H / 2 }, { x: -W / 2, y: H / 2 },
      ];
      const wfCut = [buildRectSlotPrimitives(0, wTabZ - H / 2, t + c, tabL + c, reliefR)];
      const wfHoles = [{ x: 0, y: H / 2 - 24, d: holeDia, kind: 'fixture' }, { x: 0, y: -H / 2 + 34, d: holeDia, kind: 'fixture' }];
      subParts.push({
        subId: 'acc_min_wall', codeName: 'A5 MINION WALL', width: W, height: H, perToolQty: 1,
        outer: polygonToPrimitives(wfPts, reliefR), cutouts: wfCut, holes: wfHoles, engrave: [],
      });
      // 3) 30°/60°/90° INTERLOCKED CENTRAL WEB (×1)
      const gW = B - 10, gH = H - 10;
      const gxL = -gW / 2, gx0 = gxL + t, gxR = gW / 2;
      const gyB = -gH / 2, gy0 = gyB + t, gyT = gH / 2;
      const btLX = gx0 + (bTabX - (-B / 2 + t));
      const wtLY = gy0 + (wTabZ - t);
      const webPts = [
        { x: gx0, y: gy0 }, { x: btLX - tabL / 2, y: gy0 }, { x: btLX - tabL / 2, y: gyB },
        { x: btLX + tabL / 2, y: gyB }, { x: btLX + tabL / 2, y: gy0 }, { x: gxR, y: gy0 },
        { x: gxR, y: gy0 + 16 }, // 30°/60° hypotenuse runs cleanly up to top apex
        { x: gx0 + 16, y: gyT }, { x: gx0, y: gyT },
        { x: gx0, y: wtLY + tabL / 2 }, { x: gxL, y: wtLY + tabL / 2 },
        { x: gxL, y: wtLY - tabL / 2 }, { x: gx0, y: wtLY - tabL / 2 },
      ];
      subParts.push({
        subId: 'acc_min_web', codeName: 'A5 MINION 30-60', width: gW, height: gH, perToolQty: 1, areaFactor: 0.55,
        outer: polygonToPrimitives(webPts, reliefR), cutouts: [], holes: [{ x: gx0 + 38, y: gy0 + 36, d: 28, kind: 'fixture' }], engrave: [],
      });
      assembly3D.push({ subId: 'acc_min_base', orient: 'flat',   pos: [0, 0, t / 2],              explode: [0, 0, 8] });
      assembly3D.push({ subId: 'acc_min_wall', orient: 'wallYZ', pos: [-B / 2 + t / 2, 0, H / 2], explode: [-28, 0, 24] });
      assembly3D.push({ subId: 'acc_min_web',  orient: 'wallXZ', pos: [-B / 2 + gW / 2, 0, gH / 2], explode: [18, 0, 38] });
    } else if (toolId === 'fb_magic_angle') {
      // ======================================================================
      // A6: FIREBALL MAGIC / BPT-WS-ADJ PIVOTING PROTRACTOR 0°–90° (2 parts!)
      //   - Part 1: Quarter-circle protractor base (220×220) with TRUE curved circular
      //             arc-slot (0°–90°) + pink ENGRAVE degree ticks (15°, 30°, 45°, 60°, 75°)!
      //   - Part 2: Pivoting 250×52 slotted fence arm locking at ANY angle 0°–90°!
      // ======================================================================
      const S = 220;
      const pivX = -S / 2 + 34, pivY = -S / 2 + 34;
      const arcR = 128;
      // Quarter-circle outer contour centered at (pivX, pivY)
      const qR = 178;
      const baseOuter = [
        { type: 'LINE', x1: -S / 2, y1: -S / 2, x2: pivX + qR, y2: -S / 2 },
        { type: 'LINE', x1: pivX + qR, y1: -S / 2, x2: pivX + qR, y2: pivY },
        { type: 'ARC',  cx: pivX, cy: pivY, r: qR, startAngle: 0, endAngle: Math.PI / 2, ccw: true },
        { type: 'LINE', x1: pivX, y1: pivY + qR, x2: -S / 2, y2: pivY + qR },
        { type: 'LINE', x1: -S / 2, y1: pivY + qR, x2: -S / 2, y2: -S / 2 },
      ];
      const baseCutouts = [
        buildArcSlotPrimitives(pivX, pivY, arcR, slotW / 2, (8 * Math.PI) / 180, (82 * Math.PI) / 180),
      ];
      const baseHoles = [
        { x: pivX, y: pivY, d: holeDia, kind: 'fixture' },
        { x: pivX + 50, y: pivY, d: holeDia, kind: 'fixture' },
        { x: pivX, y: pivY + 50, d: holeDia, kind: 'fixture' },
      ];
      // CypCut Pink ENGRAVE degree tick lines at 15°, 30°, 45°, 60°, 75°!
      const eng = [];
      for (const deg of [15, 30, 45, 60, 75]) {
        const rad = (deg * Math.PI) / 180;
        const r1 = arcR + slotW / 2 + 5;
        const r2 = r1 + (deg === 45 ? 18 : 11);
        eng.push({
          x1: pivX + r1 * Math.cos(rad), y1: pivY + r1 * Math.sin(rad),
          x2: pivX + r2 * Math.cos(rad), y2: pivY + r2 * Math.sin(rad),
        });
      }
      subParts.push({
        subId: 'acc_magic_base', codeName: 'A6 MAGIC ARC', width: S, height: S, perToolQty: 1, areaFactor: 0.78,
        outer: baseOuter, cutouts: baseCutouts, holes: baseHoles, engrave: eng,
      });

      const armL = 240, armW = stripW;
      const armCutouts = [buildPillSlotPrimitives(34, 0, Math.min(115, armL * 0.48), slotW)];
      const armHoles = [{ x: -armL / 2 + 28, y: 0, d: holeDia, kind: 'fixture' }];
      subParts.push({
        subId: 'acc_magic_arm', codeName: 'A6 MAGIC ARM', width: armL, height: armW, perToolQty: 1,
        outer: polygonToPrimitives(rectPoly(armL, armW), 0), cutouts: armCutouts, holes: armHoles, engrave: [],
      });

      assembly3D.push({ subId: 'acc_magic_base', orient: 'flat', pos: [0, 0, t / 2],        explode: [0, 0, 8] });
      assembly3D.push({ subId: 'acc_magic_arm',  orient: 'flat', pos: [16, -24, t * 1.55], explode: [0, 0, 42] });
    } else if (toolId === 'bp_riser_200' || toolId === 'bp_vice_200') {
      // ======================================================================
      // A7: BP 3D RISER 200×100×100 (5-part finger-jointed box)
      // A8: BP 3D VICE MOUNT 200×200×150 (5-part slotted vice pedestal box!)
      // ======================================================================
      const isVice = toolId === 'bp_vice_200';
      const RL = 200, RW = isVice ? 200 : 100, RH = isVice ? 150 : 100;
      const idPref = isVice ? 'acc_vice' : 'acc_riser';
      const prefix = isVice ? 'A8 VICE' : 'A7 RISER';
      const topTabW = 36;
      const longTabXs = [-52, 52];
      const shortTabYs = isVice ? [-52, 52] : [0];
      const cornerZs = isVice ? [34, 98] : [26, 66];
      const cornerTabH = isVice ? 22 : 18;
      const halfN = (topTabW + c) / 2, halfT = topTabW / 2;
      const cHalfT = cornerTabH / 2, cHalfN = (cornerTabH + c) / 2;

      // 1) TOP PLATE with edge notches on all 4 sides
      const tPts = [{ x: -RL / 2, y: -RW / 2 }];
      for (const tx of longTabXs) {
        tPts.push({ x: tx - halfN, y: -RW / 2 }, { x: tx - halfN, y: -RW / 2 + t + c * 0.5 }, { x: tx + halfN, y: -RW / 2 + t + c * 0.5 }, { x: tx + halfN, y: -RW / 2 });
      }
      tPts.push({ x: RL / 2, y: -RW / 2 });
      for (const ty of shortTabYs) {
        tPts.push({ x: RL / 2, y: ty - halfN }, { x: RL / 2 - (t + c * 0.5), y: ty - halfN }, { x: RL / 2 - (t + c * 0.5), y: ty + halfN }, { x: RL / 2, y: ty + halfN });
      }
      tPts.push({ x: RL / 2, y: RW / 2 });
      for (const tx of [...longTabXs].reverse()) {
        tPts.push({ x: tx + halfN, y: RW / 2 }, { x: tx + halfN, y: RW / 2 - (t + c * 0.5) }, { x: tx - halfN, y: RW / 2 - (t + c * 0.5) }, { x: tx - halfN, y: RW / 2 });
      }
      tPts.push({ x: -RL / 2, y: RW / 2 });
      for (const ty of [...shortTabYs].reverse()) {
        tPts.push({ x: -RL / 2, y: ty + halfN }, { x: -RL / 2 + (t + c * 0.5), y: ty + halfN }, { x: -RL / 2 + (t + c * 0.5), y: ty - halfN }, { x: -RL / 2, y: ty - halfN });
      }

      const topCutouts = [];
      const topHoles = [];
      if (isVice) {
        // 4 universal M12/M14 bench-vice mounting slots!
        for (const sx of [-48, 48]) {
          for (const sy of [-48, 48]) {
            topCutouts.push(buildPillSlotPrimitives(sx, sy, 52, 13.5));
          }
        }
        topHoles.push({ x: 0, y: 0, d: holeDia, kind: 'fixture' });
      } else if (pitch <= 60) {
        for (const hx of [-75, -25, 25, 75]) {
          for (const hy of [-25, 25]) {
            if (Math.abs(hx) + holeDia / 2 < RL / 2 - t - 4 && Math.abs(hy) + holeDia / 2 < RW / 2 - t - 4) {
              topHoles.push({ x: hx, y: hy, d: holeDia, kind: 'fixture' });
            }
          }
        }
      } else {
        topHoles.push({ x: -50, y: 0, d: holeDia, kind: 'fixture' }, { x: 50, y: 0, d: holeDia, kind: 'fixture' });
      }
      subParts.push({
        subId: `${idPref}_top`, codeName: `${prefix} TOP`, width: RL, height: RW, perToolQty: 1,
        outer: polygonToPrimitives(tPts, reliefR), cutouts: topCutouts, holes: topHoles, engrave: [],
      });

      // 2) LONG SIDE (×2) — recessed chamfered tabs for weld pocket & easy flush-grinding
      const yB = -RH / 2, ySh = RH / 2 - t;
      const xIn = RL / 2 - t;
      const lsPts = [{ x: -xIn, y: yB }, { x: xIn, y: yB }];
      for (const cz of cornerZs) {
        const ly = yB + cz;
        pushAccChamferedTab(lsPts, xIn, ly - cHalfT, xIn, ly + cHalfT, p.tabProtrusion, p.tabChamfer);
      }
      lsPts.push({ x: xIn, y: ySh });
      for (const tx of [...longTabXs].reverse()) {
        pushAccChamferedTab(lsPts, tx + halfT, ySh, tx - halfT, ySh, p.tabProtrusion, p.tabChamfer);
      }
      lsPts.push({ x: -xIn, y: ySh });
      for (const cz of [...cornerZs].reverse()) {
        const ly = yB + cz;
        pushAccChamferedTab(lsPts, -xIn, ly + cHalfT, -xIn, ly - cHalfT, p.tabProtrusion, p.tabChamfer);
      }
      const lsHoles = [];
      const rowYs = isVice ? [-25, 25] : [0];
      const colXs = pitch <= 60 ? [-50, 0, 50] : [-50, 50];
      for (const hy of rowYs) for (const hx of colXs) lsHoles.push({ x: hx, y: hy, d: holeDia, kind: 'fixture' });
      subParts.push({
        subId: `${idPref}_long`, codeName: `${prefix} LONG`, width: RL, height: RH, perToolQty: 2,
        outer: polygonToPrimitives(lsPts, reliefR), cutouts: [], holes: lsHoles, engrave: [],
      });

      // 3) SHORT SIDE (×2)
      const sxOut = RW / 2, sxNotch = RW / 2 - (t + c * 0.5);
      const ssPts = [{ x: -sxOut, y: yB }, { x: sxOut, y: yB }];
      for (const cz of cornerZs) {
        const ly = yB + cz;
        ssPts.push({ x: sxOut, y: ly - cHalfN }, { x: sxNotch, y: ly - cHalfN }, { x: sxNotch, y: ly + cHalfN }, { x: sxOut, y: ly + cHalfN });
      }
      ssPts.push({ x: sxOut, y: ySh });
      for (const ty of [...shortTabYs].reverse()) {
        pushAccChamferedTab(ssPts, ty + halfT, ySh, ty - halfT, ySh, p.tabProtrusion, p.tabChamfer);
      }
      ssPts.push({ x: -sxOut, y: ySh });
      for (const cz of [...cornerZs].reverse()) {
        const ly = yB + cz;
        ssPts.push({ x: -sxOut, y: ly + cHalfN }, { x: -sxNotch, y: ly + cHalfN }, { x: -sxNotch, y: ly - cHalfN }, { x: -sxOut, y: ly - cHalfN });
      }
      const ssHoles = isVice ? lsHoles : [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }];
      subParts.push({
        subId: `${idPref}_short`, codeName: `${prefix} SHORT`, width: RW, height: RH, perToolQty: 2,
        outer: polygonToPrimitives(ssPts, reliefR), cutouts: [], holes: ssHoles, engrave: [],
      });

      assembly3D.push({ subId: `${idPref}_top`,   orient: 'flat',   pos: [0, 0, RH - t / 2],          explode: [0, 0, 52] });
      assembly3D.push({ subId: `${idPref}_long`,  orient: 'wallXZ', pos: [0, -RW / 2 + t / 2, RH / 2], explode: [0, -32, 22] });
      assembly3D.push({ subId: `${idPref}_long`,  orient: 'wallXZ', pos: [0,  RW / 2 - t / 2, RH / 2], explode: [0,  32, 22] });
      assembly3D.push({ subId: `${idPref}_short`, orient: 'wallYZ', pos: [-RL / 2 + t / 2, 0, RH / 2], explode: [-32, 0, 22] });
      assembly3D.push({ subId: `${idPref}_short`, orient: 'wallYZ', pos: [ RL / 2 - t / 2, 0, RH / 2], explode: [ 32, 0, 22] });
    } else if (toolId === 'fb_step_stop') {
      // ======================================================================
      // A9: FIREBALL FENCE STOP 200 + MULTI-HEIGHT STEPPED TOOTH BLOCK (2 flat parts!)
      // ======================================================================
      const L = 200, W = stripW;
      subParts.push({
        subId: 'acc_fence_200', codeName: 'A9 FENCE 200', width: L, height: W, perToolQty: 1,
        outer: polygonToPrimitives(rectPoly(L, W), 0),
        cutouts: [buildPillSlotPrimitives(32, 0, Math.min(92, L * 0.45), slotW)],
        holes: [{ x: -L / 2 + 26, y: 0, d: holeDia, kind: 'fixture' }, { x: -L / 2 + 26 + Math.min(pitch, 50), y: 0, d: holeDia, kind: 'fixture' }],
        engrave: [],
      });
      // Stepped Tooth Block (120×70 with 4 precision height steps: 40/50/60/70 mm along top!)
      const sbL = 120, sbH = 70;
      const sbPts = [
        { x: -60, y: -35 }, { x: 60, y: -35 },
        { x:  60, y:  35 }, { x: 30, y:  35 },
        { x:  30, y:  25 }, { x:  0, y:  25 },
        { x:   0, y:  15 }, { x: -30, y: 15 },
        { x: -30, y:   5 }, { x: -60, y:  5 },
      ];
      subParts.push({
        subId: 'acc_step_blk', codeName: 'A9 STEP BLOCK', width: sbL, height: sbH, perToolQty: 1, areaFactor: 0.78,
        outer: polygonToPrimitives(sbPts, 0),
        cutouts: [buildPillSlotPrimitives(8, -14, 56, slotW)],
        holes: [], engrave: [],
      });
      assembly3D.push({ subId: 'acc_fence_200', orient: 'flat', pos: [0, -36, t / 2], explode: [0, -18, 16] });
      assembly3D.push({ subId: 'acc_step_blk',  orient: 'flat', pos: [0,  36, t / 2], explode: [0,  18, 16] });
    } else if (toolId === 'bp_flat_lsq') {
      // ======================================================================
      // A10: BP FLAT L-SQUARE 300×200 + OVERHEAD CLAMP BRIDGE 250 (2 flat parts!)
      // ======================================================================
      const L = 300, H = 200, legW = stripW;
      const lPts = [
        { x: -L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 + legW },
        { x: -L / 2 + legW, y: -H / 2 + legW }, { x: -L / 2 + legW, y: H / 2 }, { x: -L / 2, y: H / 2 },
      ];
      const cx0 = -L / 2 + legW / 2, cy0 = -H / 2 + legW / 2;
      const lHoles = [
        { x: cx0, y: cy0, d: holeDia, kind: 'fixture' },
        { x: cx0, y: Math.min(H / 2 - 25, cy0 + Math.min(pitch, 100)), d: holeDia, kind: 'fixture' },
        { x: cx0 + Math.min(pitch, 100), y: cy0, d: holeDia, kind: 'fixture' },
      ];
      subParts.push({
        subId: 'acc_flsq_300', codeName: 'A10 L-SQ 300', width: L, height: H, perToolQty: 1, areaFactor: 0.48,
        outer: polygonToPrimitives(lPts, reliefR),
        cutouts: [buildPillSlotPrimitives(L / 2 - 65, cy0, 86, slotW)],
        holes: lHoles, engrave: [],
      });
      const brL = 250, brW = stripW + 5;
      subParts.push({
        subId: 'acc_bridge', codeName: 'A10 BRIDGE 250', width: brL, height: brW, perToolQty: 1,
        outer: polygonToPrimitives(rectPoly(brL, brW), 0),
        cutouts: [buildPillSlotPrimitives(0, 0, 120, slotW)],
        holes: [{ x: -brL / 2 + 26, y: 0, d: holeDia, kind: 'fixture' }, { x: brL / 2 - 26, y: 0, d: holeDia, kind: 'fixture' }],
        engrave: [],
      });
      assembly3D.push({ subId: 'acc_flsq_300', orient: 'flat', pos: [0, 0, t / 2],       explode: [0, 0, 14] });
      assembly3D.push({ subId: 'acc_bridge',   orient: 'flat', pos: [20, 45, t / 2],     explode: [0, 26, 28] });
    }

    // Compute exact per-tool steel weight, cut length, holes
    let unitWeightKg = 0;
    let unitCutLengthMm = 0;
    let unitHolesCount = 0;
    let totalSubParts = 0;

    for (const sp of subParts) {
      const grossArea = sp.width * sp.height * (sp.areaFactor || 1);
      let holeArea = 0, holePerim = 0;
      for (const h of sp.holes) {
        const r = h.d / 2;
        holeArea += Math.PI * r * r;
        holePerim += Math.PI * h.d;
      }
      let cutoutPerim = 0, cutoutArea = 0;
      for (const co of sp.cutouts) {
        cutoutPerim += helpers.primitivesLength(co);
        if (typeof co.areaMm2 === 'number' && co.areaMm2 > 0) {
          cutoutArea += co.areaMm2;
          continue;
        }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pr of co) {
          if (pr.type === 'LINE') {
            minX = Math.min(minX, pr.x1, pr.x2); maxX = Math.max(maxX, pr.x1, pr.x2);
            minY = Math.min(minY, pr.y1, pr.y2); maxY = Math.max(maxY, pr.y1, pr.y2);
          } else if (pr.type === 'ARC') {
            minX = Math.min(minX, pr.cx - pr.r); maxX = Math.max(maxX, pr.cx + pr.r);
            minY = Math.min(minY, pr.cy - pr.r); maxY = Math.max(maxY, pr.cy + pr.r);
          }
        }
        if (isFinite(minX)) cutoutArea += (maxX - minX) * (maxY - minY) * 0.65;
      }
      const outerPerim = helpers.primitivesLength(sp.outer);
      const netArea = Math.max(grossArea * 0.22, grossArea - holeArea - cutoutArea);
      const spWeightKg = netArea * t * STEEL_DENSITY_KG_PER_MM3;
      const spCutMm = outerPerim + cutoutPerim + holePerim;

      sp.netAreaMm2 = netArea;
      sp.unitWeightKg = spWeightKg;
      sp.unitCutLengthMm = spCutMm;
      sp.unitEngraveMm = 0;

      unitWeightKg += spWeightKg * sp.perToolQty;
      unitCutLengthMm += spCutMm * sp.perToolQty;
      unitHolesCount += sp.holes.length * sp.perToolQty;
      totalSubParts += sp.perToolQty;
    }

    return {
      toolId,
      params: p,
      subParts,
      assembly3D,
      unitWeightKg,
      unitCutLengthMm,
      unitHolesCount,
      totalSubParts,
    };
  }

  function generateAccessories(cfg, helpers) {
    const qtyMap = cfg.accessories || {};
    const params = getAccessoryParams(cfg);
    const catalogDetails = [];
    const activeParts = [];
    const active3DTools = [];

    let totalToolCount = 0;
    let totalLaserParts = 0;
    let totalWeightKg = 0;
    let totalCutLengthMm = 0;
    let totalHolesCount = 0;

    for (const meta of CATALOG) {
      const qty = Math.max(0, Math.min(50, parseInt(qtyMap[meta.id], 10) || 0));
      const tpl = buildToolTemplate(meta.id, cfg, helpers);

      catalogDetails.push({
        id: meta.id,
        code: meta.code,
        kind: meta.kind,
        nameHr: meta.nameHr,
        nameEn: meta.nameEn,
        funcHr: meta.funcHr,
        funcEn: meta.funcEn,
        dimsText: meta.dimsLabel(params),
        subPartsPerTool: tpl.totalSubParts,
        qty,
        unitWeightKg: tpl.unitWeightKg,
        totalWeightKg: tpl.unitWeightKg * qty,
        unitCutLengthMm: tpl.unitCutLengthMm,
        totalCutLengthMm: tpl.unitCutLengthMm * qty,
        unitHolesCount: tpl.unitHolesCount,
        totalHolesCount: tpl.unitHolesCount * qty,
        subParts: tpl.subParts,
      });

      if (qty > 0) {
        totalToolCount += qty;
        totalWeightKg += tpl.unitWeightKg * qty;
        totalCutLengthMm += tpl.unitCutLengthMm * qty;
        totalHolesCount += tpl.unitHolesCount * qty;

        for (const sp of tpl.subParts) {
          const spQty = sp.perToolQty * qty;
          totalLaserParts += spQty;
          activeParts.push({
            id: sp.subId,
            codeName: sp.codeName,
            isAccessory: true,
            accessoryId: meta.id,
            accessoryNameHr: meta.nameHr,
            accessoryNameEn: meta.nameEn,
            width: sp.width,
            height: sp.height,
            qty: spQty,
            outer: sp.outer,
            cutouts: sp.cutouts,
            holes: sp.holes,
            engrave: sp.engrave ? [...sp.engrave] : [],
            netAreaMm2: sp.netAreaMm2,
            unitWeightKg: sp.unitWeightKg,
            totalWeightKg: sp.unitWeightKg * spQty,
            unitCutLengthMm: sp.unitCutLengthMm,
            unitEngraveMm: 0,
          });
        }

        // Display up to 1–2 assembled 3D showcase copies of each tool cleanly on tabletop!
        const showCount = Math.min(qty, meta.id === 'bp_vblock_100' ? 2 : 1);
        for (let k = 0; k < showCount; k++) {
          active3DTools.push({
            toolId: meta.id,
            code: meta.code,
            nameHr: meta.nameHr,
            nameEn: meta.nameEn,
            kind: meta.kind,
            copyIdx: k,
            orderedQty: qty,
            subParts: tpl.subParts,
            assembly3D: tpl.assembly3D,
          });
        }
      }
    }

    return {
      activePackage: detectActivePackage(qtyMap),
      params,
      catalogDetails,
      activeParts,
      active3DTools,
      totalToolCount,
      totalLaserParts,
      totalWeightKg,
      totalCutLengthMm,
      totalHolesCount,
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Accessories = {
    CATALOG,
    PACKAGES,
    getDefaultQuantities,
    detectActivePackage,
    getAccessoryParams,
    generateAccessories,
  };
})(window);
