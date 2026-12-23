/* ============================================================================
 * accessories.js — Zero-Bend Laser-Cut Fixturing Arsenal (T1–T10)
 *
 * 100% flat-sheet laser-cut steel assembled purely via precision tab-and-slot /
 * egg-crate joints — ZERO sheet bending (nema savijanja limova)!
 * Compact, high-utility lineup from simple daily workhorses to innovative
 * mechanisms, omitting bulky oversized blocks EXCEPT the universal Vice Mount!
 *
 * Every tool inherits the welding table's exact:
 *  - Sheet thickness (t = metalThickness)
 *  - Tab-and-slot clearance (c = jointClearance)
 *  - Dog-bone corner relief radius (reliefR = reliefDiameter / 2)
 *  - Recessed chamfered weld tabs (tabProtrusion, tabChamfer)
 *  - Standard fixture hole diameter & grid pitch (holeDiameter, pitch)
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6;

  // ==========================================================================
  // 10-Tool Zero-Bend Catalog (Simple -> 3D Precision -> Innovative + Vice)
  // ==========================================================================
  const CATALOG = [
    {
      id: 'cam_lock',
      code: 'T1',
      tier: 'simple',
      kind: 'flat',
      nameHr: 'Ekscentrični Brzi Stezač (Spiral Cam)',
      nameEn: 'Eccentric Quick Cam Clamp (Spiral)',
      funcHr: (d) => d.auto3D
        ? '1 pin + okret ručke = 24 mm trenutnog pritezanja! Za t < 10 mm: 4-dijelni dvokatni 3D sklop visine 36 mm bez savijanja.'
        : '1 pin + okret ručke = 24 mm trenutnog pritezanja profila uz graničnik — najbrži stezač za serijsko zavarivanje.',
      funcEn: (d) => d.auto3D
        ? '1 pin + hand twist = 24 mm instant wedging! At t < 10 mm: 4-part twin-deck 36 mm 3D assembly, zero bending.'
        : '1 pin + hand twist = 24 mm instant clamping against stops — fastest repeatable workholding on a fixture table.',
      subPartsCount: 1,
      dimsLabel: (d) => d.auto3D ? '115 × 96 × 36 mm (3D, 4 dij.)' : `115 × 96 × ${d.t} mm`,
    },
    {
      id: 'fence_stop_175',
      code: 'T2',
      tier: 'simple',
      kind: '3d',
      nameHr: '3D Ukrućeni L-Graničnik 190 mm',
      nameEn: '3D Gusseted L-Fence Stop 190 mm',
      funcHr: '4-dijelni samoukrućeni 3D graničnik (baza + okomiti zid s longo rupom + 2 trokutasta rebra) — bez savijanja, ide na ploču ili bok stola.',
      funcEn: '4-part self-gusseted 3D stop (slotted base + slotted upright wall + 2 end gussets) — zero bending, mounts on top or side skirt.',
      subPartsCount: 4,
      dimsLabel: (d) => `190 × ${Math.max(d.stripW + d.t + 10, 64)} × ${d.wall3DH} mm (4 dij.)`,
    },
    {
      id: 'corner_sq_150',
      code: 'T3',
      tier: 'simple',
      kind: '3d',
      nameHr: 'Kompaktni 3D Kutnik 150×150 (Vanjski + Unutarnji)',
      nameEn: 'Compact 3D 90° Square 150×150 (Outer + Inner)',
      funcHr: '5-dijelni kompaktni 90° kutnik s vanjskim i unutarnjim okomitim zidovima + urezanim rasterećenjem u kutu da var ne smeta.',
      funcEn: '5-part compact 90° square with both outer & inner tall walls + corner weld-relief chamfer so tacks never interfere.',
      subPartsCount: 5,
      dimsLabel: (d) => `150 × 150 × ${d.wall3DH} mm (5 dij.)`,
    },
    {
      id: 'v_cradle_110',
      code: 'T4',
      tier: '3d',
      kind: '3d',
      nameHr: '3D V-Prizma za Cijevi Ø16–160 mm',
      nameEn: '3D Self-Centering Pipe V-Cradle 110×100',
      funcHr: '5-dijelna 3D prizma sa 120° V-utorom i 5 rupa u bazi — centrira okrugle cijevi, šipke i kvadratne profile na 45° bez kotrljanja.',
      funcEn: '5-part 3D box cradle with 120° V-notch & 5-hole base — self-centers round pipe, bar & diamond-rotated square tube.',
      subPartsCount: 5,
      dimsLabel: () => '110 × 100 × 82 mm (5 dij.)',
    },
    {
      id: 'miter_jig_45',
      code: 'T5',
      tier: '3d',
      kind: '3d',
      nameHr: '3D Kosi Kutnik za Gerunge 45° / 135°',
      nameEn: '3D 45° / 135° Miter Jig Square',
      funcHr: '4-dijelni kompaktni 3D gerung kutnik sa zidovima na 0°, 90° i točno 45° (sva 3 zida s longo prorezima) za okvire i rukohvate.',
      funcEn: '4-part compact 3D miter jig with 0°, 90° & exact 45° slotted upright walls for dead-accurate mitered frames & handrails.',
      subPartsCount: 4,
      dimsLabel: (d) => `190 × 155 × ${d.wall3DH} mm (4 dij.)`,
    },
    {
      id: 'open_corner_160',
      code: 'T6',
      tier: '3d',
      kind: '3d',
      nameHr: 'Kompaktni Otvoreni "Mutant" Kutnik 160×160',
      nameEn: 'Compact Open-Corner "Mutant" Square 160×160',
      funcHr: '4-dijelni kompaktni kutnik s otvorenim 90° vrhom (44×44 mm) — zavariš sve 4 strane spoja bez skidanja kutnika + vertikalna longo rupa.',
      funcEn: '4-part compact square with 44×44 mm open 90° apex — weld all 4 sides without removing square + vertical wall longo slot.',
      subPartsCount: 4,
      dimsLabel: (d) => `160 × 160 × ${d.sqSmallW} mm (4 dij.)`,
    },
    {
      id: 'adj_angle_3d',
      code: 'T7',
      tier: 'innovative',
      kind: '3d',
      nameHr: '3D Podesivi Kutnik (Otvoreni & Zatvoreni kut)',
      nameEn: '3D Adjustable Angle Square (Acute & Obtuse)',
      funcHr: '7-dijelni mehanizam 100% od ravnog lima (0 savijanja): 2 koncentrična krila s lučnom 134° longo rupom — zaključava svaki kut <90° i >90°.',
      funcEn: '7-part zero-bend mechanism: 2 concentric 3D wings with continuous 134° curved arc-slot — locks any acute (<90°) or obtuse (>90°) angle.',
      subPartsCount: 7,
      dimsLabel: () => '210 × 210 × 48 mm (7 dij.)',
    },
    {
      id: 'wedge_clamp_3d',
      code: 'T8',
      tier: 'innovative',
      kind: '3d',
      nameHr: '3D Klin-Stega bez Navoja (10° Wedge Lock)',
      nameEn: '3D Threadless 10° Wedge-Lock Clamp',
      funcHr: 'Inovativni 6-dijelni samokočeći 10° klin bez navoja (nema zapecanja od špricanja vara!) — lagani udarac daje 5:1 silu stezanja profila.',
      funcEn: 'Innovative 6-part threadless 10° self-locking wedge clamp (immune to weld spatter!) — light tap delivers 5:1 clamping force.',
      subPartsCount: 6,
      dimsLabel: () => '164 × 92 × 48 mm (6 dij.)',
    },
    {
      id: 'side_holster_3d',
      code: 'T9',
      tier: 'innovative',
      kind: '3d',
      nameHr: '3D Stanica za Brusilicu, Gorionik i 4 Stege',
      nameEn: '3D Grinder, MIG/TIG Torch & 4-Clamp Holster',
      funcHr: '5-dijelni bočni nosač bez savijanja: U-ležište za brusilicu Ø125, otvor s prorezom za MIG/TIG gorionik i donja letva za 4 F-stege.',
      funcEn: '5-part zero-bend side rack: Ø125 angle grinder U-cradle, slotted MIG/TIG torch holster & lower 4-slot F-clamp hanger bar.',
      subPartsCount: 5,
      dimsLabel: () => '220 × 120 × 110 mm (5 dij.)',
    },
    {
      id: 'vice_mount_3d',
      code: 'T10',
      tier: 'vice',
      kind: '3d',
      nameHr: 'Univerzalni 3D Nosač za Moršu / Škripac',
      nameEn: 'Universal 3D Egg-Crate Bench Vice Mount',
      funcHr: '6-dijelni teški egg-crate stalak (0 savijanja): 5-pin baza za stol + 4 radijalne 45° X-longo rupe gore — paše SVAKA morša s pristupom ključu odozdo.',
      funcEn: '6-part heavy egg-crate pedestal (zero bends): 5-pin table base + 4 radial 45° X-slots on top — fits ANY bench vice with full wrench access underneath.',
      subPartsCount: 6,
      dimsLabel: () => '250 × 250 × 110 mm (6 dij.)',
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
        cam_lock: 2,
        fence_stop_175: 2,
        corner_sq_150: 2,
        v_cradle_110: 2,
        miter_jig_45: 1,
      },
    },
    pro: {
      id: 'pro',
      nameHr: 'Pro paket',
      nameEn: 'Pro Pack',
      items: {
        cam_lock: 2,
        fence_stop_175: 2,
        corner_sq_150: 2,
        v_cradle_110: 2,
        miter_jig_45: 2,
        open_corner_160: 2,
        adj_angle_3d: 1,
        wedge_clamp_3d: 2,
        side_holster_3d: 1,
      },
    },
    master: {
      id: 'master',
      nameHr: 'Majstor + Morša',
      nameEn: 'Master + Vice Pack',
      items: {
        cam_lock: 2,
        fence_stop_175: 2,
        corner_sq_150: 2,
        v_cradle_110: 2,
        miter_jig_45: 2,
        open_corner_160: 2,
        adj_angle_3d: 1,
        wedge_clamp_3d: 2,
        side_holster_3d: 1,
        vice_mount_3d: 1,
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
    const slotW = +(holeDia + 0.5).toFixed(2);
    const tabRecess = Math.round(Math.max(0.8, Math.min(4.0, t * 0.25)) * 10) / 10;
    const tabProtrusion = Math.round(Math.max(t * 0.55, t - tabRecess) * 10) / 10;
    const tabChamfer = Math.round(Math.max(0.6, Math.min(3.5, t * 0.20, tabProtrusion * 0.42)) * 10) / 10;
    const auto3D = t < 10;
    const wall3DH = Math.max(48, Math.ceil((t + slotW + 12) / 5) * 5);
    return { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, slotW, tabRecess, tabProtrusion, tabChamfer, auto3D, wall3DH };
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

  // Append clean OPEN inward perimeter notches along CCW edge (x1,y1)->(x2,y2)
  function appendOpenNotchedEdgePts(pts, x1, y1, x2, y2, features, notchDepth) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1e-4) return;
    const tx = (x2 - x1) / len, ty = (y2 - y1) / len;
    const inX = -ty, inY = tx;
    const pt = (s, d) => ({ x: x1 + tx * s + inX * d, y: y1 + ty * s + inY * d });
    const sorted = (features || [])
      .filter(f => f.lo > 0.5 && f.hi < len - 0.5 && f.hi > f.lo + 0.5)
      .sort((a, b) => a.lo - b.lo);
    pts.push(pt(0, 0));
    for (const f of sorted) {
      pts.push(pt(f.lo, 0), pt(f.lo, notchDepth), pt(f.hi, notchDepth), pt(f.hi, 0));
    }
    pts.push(pt(len, 0));
  }

  function pushOpenNotchedLinePrims(prims, x1, y1, x2, y2, features, notchDepth) {
    const tmp = [];
    appendOpenNotchedEdgePts(tmp, x1, y1, x2, y2, features, notchDepth);
    for (let i = 0; i < tmp.length - 1; i++) {
      const a = tmp[i], b = tmp[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
        prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
  }

  function normAngle2Pi(a) {
    const T = Math.PI * 2;
    let r = a % T;
    return r < 0 ? r + T : r;
  }

  // Exact vertical stadium/pill slot cutout (CCW)
  function buildVertPillSlotPrimitives(cx, cy, w, h) {
    const r = Math.max(1, w / 2);
    const halfStraight = Math.max(0.5, (h - w) / 2);
    const xL = cx - r, xR = cx + r;
    const yB = cy - halfStraight, yT = cy + halfStraight;
    return [
      { type: 'LINE', x1: xR, y1: yB, x2: xR, y2: yT },
      { type: 'ARC',  cx, cy: yT, r, startAngle: 0, endAngle: Math.PI, ccw: true },
      { type: 'LINE', x1: xL, y1: yT, x2: xL, y2: yB },
      { type: 'ARC',  cx, cy: yB, r, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
    ];
  }

  // Exact angled stadium/pill slot cutout at arbitrary angle (CCW, 100% watertight for 3D + DXF!)
  function buildAngledPillSlotPrimitives(cx, cy, len, w, ang) {
    const r = Math.max(1, w / 2);
    const hs = Math.max(0.5, (len - w) / 2);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const nx = -uy, ny = ux;
    const p1x = cx - ux * hs, p1y = cy - uy * hs;
    const p2x = cx + ux * hs, p2y = cy + uy * hs;
    const a2s = normAngle2Pi(ang - Math.PI / 2);
    const a2e = a2s + Math.PI;
    const a1s = normAngle2Pi(ang + Math.PI / 2);
    const a1e = a1s + Math.PI;
    return [
      { type: 'LINE', x1: p1x - nx * r, y1: p1y - ny * r, x2: p2x - nx * r, y2: p2y - ny * r },
      { type: 'ARC',  cx: p2x, cy: p2y, r, startAngle: a2s, endAngle: a2e, ccw: true },
      { type: 'LINE', x1: p2x + nx * r, y1: p2y + ny * r, x2: p1x + nx * r, y2: p1y + ny * r },
      { type: 'ARC',  cx: p1x, cy: p1y, r, startAngle: a1s, endAngle: a1e, ccw: true },
    ];
  }

  // Exact curved circular arc-slot cutout (4 native ARCs — 100% watertight!)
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

  // CCW rounded triangle window (for open clamp-access windows on flanges)
  function buildRoundedTriWindow(verts, cornerR) {
    const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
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
      data.push({ t1, t2, ox, oy, r: rSafe, a1: normAngle2Pi(Math.atan2(t1.y - oy, t1.x - ox)), a2: normAngle2Pi(Math.atan2(t2.y - oy, t2.x - ox)) });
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
   * Build exact laser-cut sub-part templates & 3D assemblies for every tool (T1–T10)
   */
  function buildToolTemplate(toolId, cfg, helpers) {
    const p = getAccessoryParams(cfg);
    const { t, c, reliefR, holeDia, pitch, stripW, sqSmallW, slotW } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    const subParts = [];
    const assembly3D = [];
    let anchorHole = [0, 0];

    if (toolId === 'cam_lock') {
      // ======================================================================
      // T1: ECCENTRIC QUICK CAM CLAMP (Archimedean Spiral + Lever Handle)
      //   - t <  10 mm: 4-part 3D Twin-Deck Spiral Cam (H = 36 mm, zero bend!)
      //   - t >= 10 mm: 1-part heavy solid spiral cam
      // ======================================================================
      const rMin = Math.max(24, Math.ceil(holeDia / 2 + 14));
      const rMax = rMin + 24;
      const camPts = [];
      const aSweepEnd = (262 * Math.PI) / 180;
      const spiralSteps = 34;
      for (let i = 0; i <= spiralSteps; i++) {
        const u = i / spiralSteps;
        const ang = u * aSweepEnd;
        const r = rMin + (rMax - rMin) * u;
        camPts.push({ x: r * Math.cos(ang), y: r * Math.sin(ang) });
      }
      const hAng = (298 * Math.PI) / 180;
      const hTipR = rMax + 15;
      const hCx = hTipR * Math.cos(hAng), hCy = hTipR * Math.sin(hAng);
      const hRad = 10.5;
      for (let i = 0; i <= 8; i++) {
        const a = (hAng - Math.PI * 0.48) + (Math.PI * 0.96) * (i / 8);
        camPts.push({ x: hCx + hRad * Math.cos(a), y: hCy + hRad * Math.sin(a) });
      }
      const aRet = (344 * Math.PI) / 180;
      camPts.push({ x: (rMin + 2) * Math.cos(aRet), y: (rMin + 2) * Math.sin(aRet) });

      const camW = Math.round(rMax + hTipR + hRad);
      const camH = Math.round(rMax * 2 + 14);
      const camHoles = [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }];
      anchorHole = [0, 0];

      if (p.auto3D) {
        const Hcam = 36;
        const slotLen = 14;
        const slot1X = -(holeDia / 2 + 13);
        const slot2Y = -(holeDia / 2 + 15);
        const camCutouts = [
          buildRectSlotPrimitives(slot1X, 0, slotLen + c, t + c, reliefR),
          buildRectSlotPrimitives(0, slot2Y, t + c, slotLen + c, reliefR),
        ];

        const ribW = 20;
        const yBotBody = -Hcam / 2 + t;
        const yTopBody =  Hcam / 2 - t;
        const rPts = [{ x: -ribW / 2, y: yBotBody }];
        pushAccChamferedTab(rPts, -slotLen / 2, yBotBody, slotLen / 2, yBotBody, p.tabProtrusion, p.tabChamfer);
        rPts.push({ x: ribW / 2, y: yBotBody }, { x: ribW / 2, y: yTopBody });
        pushAccChamferedTab(rPts, slotLen / 2, yTopBody, -slotLen / 2, yTopBody, p.tabProtrusion, p.tabChamfer);
        rPts.push({ x: -ribW / 2, y: yTopBody });

        subParts.push({
          subId: 'acc_t1_deck', codeName: 'T1 CAM DECK', width: camW, height: camH, perToolQty: 2, areaFactor: 0.62,
          outer: polygonToPrimitives(camPts, 0), cutouts: camCutouts, holes: camHoles, engrave: [],
        });
        subParts.push({
          subId: 'acc_t1_rib', codeName: 'T1 CAM RIB', width: ribW, height: Hcam, perToolQty: 2,
          outer: polygonToPrimitives(rPts, reliefR), cutouts: [], holes: [], engrave: [],
        });

        assembly3D.push({ subId: 'acc_t1_deck', orient: 'flat',   pos: [0, 0, t / 2],         explode: [  0,   0,  8] });
        assembly3D.push({ subId: 'acc_t1_rib',  orient: 'wallXZ', pos: [slot1X, 0, Hcam / 2], explode: [-16,   0, 26] });
        assembly3D.push({ subId: 'acc_t1_rib',  orient: 'wallYZ', pos: [0, slot2Y, Hcam / 2], explode: [  0, -16, 26] });
        assembly3D.push({ subId: 'acc_t1_deck', orient: 'flat',   pos: [0, 0, Hcam - t / 2],  explode: [  0,   0, 48] });
      } else {
        subParts.push({
          subId: 'acc_t1_deck', codeName: 'T1 SPIRAL CAM', width: camW, height: camH, perToolQty: 1, areaFactor: 0.62,
          outer: polygonToPrimitives(camPts, 0), cutouts: [], holes: camHoles, engrave: [],
        });
        assembly3D.push({ subId: 'acc_t1_deck', orient: 'flat', pos: [0, 0, t / 2], explode: [0, 0, 14] });
      }
    } else if (toolId === 'fence_stop_175') {
      // ======================================================================
      // T2: 3D GUSSETED L-FENCE STOP 190 mm (4-Part Self-Braced, Zero Bend!)
      //   Base (hole + longo slot) + Slotted Upright Wall + 2 End Triangular Gussets!
      // ======================================================================
      const L = 190;
      const W = Math.max(stripW + t + 10, 64);
      const wallH = p.wall3DH;
      const featY = -t / 2 - 4;
      const h1x = -L / 2 + 34; // -61 mm -> >= 12 mm clear of left gusset notch even on Ø28!
      const baseHoles = [{ x: h1x, y: featY, d: holeDia, kind: 'fixture' }];
      const baseCutouts = [buildPillSlotPrimitives(24, featY, 82, slotW)];
      anchorHole = [h1x, featY];

      const tabW = 26;
      const hNotch = (tabW + c) / 2;
      const gTabW = 16;
      const hgNotch = (gTabW + c) / 2;
      const notchD = t + c * 0.5;
      const tabXs = [-46, 46];
      const gTabY = Math.min(W / 2 - t - 12, featY + 12); // stays cleanly toward rear gusset zone

      // 1) Base Plate with clean OPEN edge notches on Top (+Y) & Right/Left ends!
      const bPts = [{ x: -L / 2, y: -W / 2 }];
      appendOpenNotchedEdgePts(
        bPts, L / 2, -W / 2, L / 2, W / 2,
        [{ lo: (gTabY - (-W / 2)) - hgNotch, hi: (gTabY - (-W / 2)) + hgNotch }],
        notchD
      );
      appendOpenNotchedEdgePts(
        bPts, L / 2, W / 2, -L / 2, W / 2,
        [...tabXs].reverse().map(tx => ({ lo: L / 2 - tx - hNotch, hi: L / 2 - tx + hNotch })),
        notchD
      );
      appendOpenNotchedEdgePts(
        bPts, -L / 2, W / 2, -L / 2, -W / 2,
        [{ lo: (W / 2 - gTabY) - hgNotch, hi: (W / 2 - gTabY) + hgNotch }],
        notchD
      );

      // 2) Upright Slotted Wall (spans x in [-L/2 + t .. +L/2 - t], side corner tabs into BOTH gussets!)
      const yBody = -wallH / 2 + t;
      const cZLo = yBody + 8, cZHi = Math.min(wallH / 2 - 6, yBody + 26);
      const wallSlotY = (yBody + wallH / 2) / 2;
      const wPts = [{ x: -L / 2 + t, y: yBody }];
      for (const tx of tabXs) {
        pushAccChamferedTab(wPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      }
      wPts.push({ x: L / 2 - t, y: yBody });
      pushAccChamferedTab(wPts, L / 2 - t, cZLo, L / 2 - t, cZHi, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: L / 2 - t, y: wallH / 2 }, { x: -L / 2 + t, y: wallH / 2 });
      pushAccChamferedTab(wPts, -L / 2 + t, cZHi, -L / 2 + t, cZLo, p.tabProtrusion, p.tabChamfer);
      const wallCutouts = (wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(0, wallSlotY, 96, slotW)] : [];

      // 3) Triangular End Gussets (×2, wallYZ at x = ±(L/2 - t/2), local x = flat y in [-W/2 .. +W/2])
      const gFrontY = Math.max(-W / 2 + 4, gTabY - 22);
      const gPts = [{ x: gFrontY, y: yBody }];
      pushAccChamferedTab(gPts, gTabY - gTabW / 2, yBody, gTabY + gTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      gPts.push(
        { x: W / 2, y: yBody },
        { x: W / 2, y: cZLo - c / 2 },
        { x: W / 2 - notchD, y: cZLo - c / 2 },
        { x: W / 2 - notchD, y: cZHi + c / 2 },
        { x: W / 2, y: cZHi + c / 2 },
        { x: W / 2, y: wallH / 2 },
        { x: W / 2 - t - 4, y: wallH / 2 },
        { x: gFrontY, y: yBody + 10 }
      );

      subParts.push({
        subId: 'acc_t2_base', codeName: 'T2 STOP BASE', width: L, height: W, perToolQty: 1,
        outer: polygonToPrimitives(bPts, reliefR), cutouts: baseCutouts, holes: baseHoles, engrave: [],
      });
      subParts.push({
        subId: 'acc_t2_wall', codeName: 'T2 STOP WALL', width: L, height: wallH, perToolQty: 1,
        outer: polygonToPrimitives(wPts, reliefR), cutouts: wallCutouts, holes: [], engrave: [],
      });
      subParts.push({
        subId: 'acc_t2_gusset', codeName: 'T2 GUSSET', width: Math.round(W / 2 - gFrontY), height: wallH, perToolQty: 2, areaFactor: 0.62,
        outer: polygonToPrimitives(gPts, reliefR), cutouts: [], holes: [], engrave: [],
      });

      assembly3D.push({ subId: 'acc_t2_base',   orient: 'flat',   pos: [0, 0, t / 2],               explode: [  0,  0,  8] });
      assembly3D.push({ subId: 'acc_t2_wall',   orient: 'wallXZ', pos: [0, W / 2 - t / 2, wallH / 2], explode: [  0, 22, 32] });
      assembly3D.push({ subId: 'acc_t2_gusset', orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wallH / 2], explode: [-24, 10, 32] });
      assembly3D.push({ subId: 'acc_t2_gusset', orient: 'wallYZ', pos: [ L / 2 - t / 2, 0, wallH / 2], explode: [ 24, 10, 32] });
    } else if (toolId === 'corner_sq_150') {
      // ======================================================================
      // T3: COMPACT 3D 90° SQUARE 150×150 (Outer + Inner 90° Walls + Weld Relief!)
      //   5-part zero-bend dual-wall L-square with inner & outer tall walls
      // ======================================================================
      const L = 150, H = 150;
      const wallH = p.wall3DH;
      const legW = Math.max(stripW + 2 * t + 14, 74);
      const xIn = -L / 2 + legW;
      const yIn = -H / 2 + legW;
      const cx0 = -L / 2 + legW / 2;
      const cy0 = -H / 2 + legW / 2;
      const lStep = pitch <= 100 ? pitch : 50;
      const lHoles = [{ x: cx0, y: cy0, d: holeDia, kind: 'fixture' }];
      if (cy0 + lStep <= H / 2 - 18) lHoles.push({ x: cx0, y: cy0 + lStep, d: holeDia, kind: 'fixture' });
      const slotCenter = Math.min(L / 2 - 36, cx0 + 58);
      const lCutouts = [buildPillSlotPrimitives(slotCenter, cy0, 52, slotW)];
      anchorHole = [cx0, cy0];

      const tabW = 20;
      const hNotch = (tabW + c) / 2;
      const notchD = t + c * 0.5;
      const yBody = -wallH / 2 + t;
      const cornerZLo = yBody + 8, cornerZHi = Math.min(wallH / 2 - 6, yBody + 26);

      const outerLongTabXs = [-34, 34];
      const outerShortTabYs = [-34, 34];
      const innerLongLen = L / 2 - (xIn - t);
      const innerLongMidX = ((xIn - t) + L / 2) / 2;
      const innerLongTabX = (xIn + L / 2) / 2;
      const innerShortLen = H / 2 - (yIn - t);
      const innerShortMidY = ((yIn - t) + H / 2) / 2;
      const innerShortTabY = (yIn + H / 2) / 2;

      // Base plate with clean OPEN edge notches on ALL 4 wall edges + 12 mm outer apex weld-relief chamfer!
      const lPts = [];
      appendOpenNotchedEdgePts(
        lPts, -L / 2 + 12, -H / 2, L / 2, -H / 2,
        outerLongTabXs.map(tx => ({ lo: tx - (-L / 2 + 12) - hNotch, hi: tx - (-L / 2 + 12) + hNotch })),
        notchD
      );
      appendOpenNotchedEdgePts(
        lPts, L / 2, yIn, xIn, yIn,
        [{ lo: L / 2 - innerLongTabX - hNotch, hi: L / 2 - innerLongTabX + hNotch }],
        notchD
      );
      appendOpenNotchedEdgePts(
        lPts, xIn, yIn, xIn, H / 2,
        [{ lo: innerShortTabY - yIn - hNotch, hi: innerShortTabY - yIn + hNotch }],
        notchD
      );
      appendOpenNotchedEdgePts(
        lPts, -L / 2, H / 2, -L / 2, -H / 2 + 12,
        [...outerShortTabYs].reverse().map(ty => ({ lo: H / 2 - ty - hNotch, hi: H / 2 - ty + hNotch })),
        notchD
      );

      // Outer Long Wall (starts cleanly after 12 mm weld-relief corner!)
      const olStart = -L / 2 + 12;
      const olLen = L / 2 - olStart;
      const olMid = (olStart + L / 2) / 2;
      const lwPts = [{ x: -olLen / 2, y: yBody }];
      for (const tx of outerLongTabXs) {
        const lx = tx - olMid;
        pushAccChamferedTab(lwPts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      }
      lwPts.push({ x: olLen / 2, y: yBody }, { x: olLen / 2, y: wallH / 2 }, { x: -olLen / 2, y: wallH / 2 });

      // Outer Short Wall (starts cleanly after 12 mm weld-relief corner!)
      const osStart = -H / 2 + 12;
      const osLen = H / 2 - osStart;
      const osMid = (osStart + H / 2) / 2;
      const swPts = [{ x: -osLen / 2, y: yBody }];
      for (const ty of outerShortTabYs) {
        const lx = ty - osMid;
        pushAccChamferedTab(swPts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      }
      swPts.push({ x: osLen / 2, y: yBody }, { x: osLen / 2, y: wallH / 2 }, { x: -osLen / 2, y: wallH / 2 });

      // Inner Long Wall + corner tab into Inner Short Wall
      const ilwPts = [{ x: -innerLongLen / 2 + t, y: yBody }];
      pushAccChamferedTab(ilwPts, innerLongTabX - innerLongMidX - tabW / 2, yBody, innerLongTabX - innerLongMidX + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      ilwPts.push({ x: innerLongLen / 2, y: yBody }, { x: innerLongLen / 2, y: wallH / 2 }, { x: -innerLongLen / 2 + t, y: wallH / 2 });
      pushAccChamferedTab(ilwPts, -innerLongLen / 2 + t, cornerZHi, -innerLongLen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);

      // Inner Short Wall + corner notch
      const iswPts = [{ x: -innerShortLen / 2, y: yBody }];
      pushAccChamferedTab(iswPts, innerShortTabY - innerShortMidY - tabW / 2, yBody, innerShortTabY - innerShortMidY + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      iswPts.push(
        { x: innerShortLen / 2, y: yBody }, { x: innerShortLen / 2, y: wallH / 2 }, { x: -innerShortLen / 2, y: wallH / 2 },
        { x: -innerShortLen / 2, y: cornerZHi + c / 2 },
        { x: -innerShortLen / 2 + notchD, y: cornerZHi + c / 2 },
        { x: -innerShortLen / 2 + notchD, y: cornerZLo - c / 2 },
        { x: -innerShortLen / 2, y: cornerZLo - c / 2 }
      );

      subParts.push({
        subId: 'acc_t3_base', codeName: 'T3 SQ150 BASE', width: L, height: H, perToolQty: 1, areaFactor: 0.72,
        outer: polygonToPrimitives(lPts, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [],
      });
      subParts.push({
        subId: 'acc_t3_out_l', codeName: 'T3 OUT WALL L', width: Math.round(olLen), height: wallH, perToolQty: 1,
        outer: polygonToPrimitives(lwPts, reliefR), cutouts: [], holes: [], engrave: [],
      });
      subParts.push({
        subId: 'acc_t3_out_s', codeName: 'T3 OUT WALL S', width: Math.round(osLen), height: wallH, perToolQty: 1,
        outer: polygonToPrimitives(swPts, reliefR), cutouts: [], holes: [], engrave: [],
      });
      subParts.push({
        subId: 'acc_t3_in_l', codeName: 'T3 IN WALL L', width: Math.round(innerLongLen), height: wallH, perToolQty: 1,
        outer: polygonToPrimitives(ilwPts, reliefR), cutouts: [], holes: [], engrave: [],
      });
      subParts.push({
        subId: 'acc_t3_in_s', codeName: 'T3 IN WALL S', width: Math.round(innerShortLen), height: wallH, perToolQty: 1,
        outer: polygonToPrimitives(iswPts, reliefR), cutouts: [], holes: [], engrave: [],
      });

      assembly3D.push({ subId: 'acc_t3_base',  orient: 'flat',   pos: [0, 0, t / 2],                          explode: [  0,   0,  8] });
      assembly3D.push({ subId: 'acc_t3_out_l', orient: 'wallXZ', pos: [olMid, -H / 2 + t / 2, wallH / 2],     explode: [  0, -24, 32] });
      assembly3D.push({ subId: 'acc_t3_out_s', orient: 'wallYZ', pos: [-L / 2 + t / 2, osMid, wallH / 2],     explode: [-24,   0, 32] });
      assembly3D.push({ subId: 'acc_t3_in_l',  orient: 'wallXZ', pos: [innerLongMidX, yIn - t / 2, wallH / 2], explode: [ 14,  22, 36] });
      assembly3D.push({ subId: 'acc_t3_in_s',  orient: 'wallYZ', pos: [xIn - t / 2, innerShortMidY, wallH / 2], explode: [ 22,  14, 36] });
    } else if (toolId === 'v_cradle_110') {
      // ======================================================================
      // T4: 3D SELF-CENTERING PIPE V-CRADLE 110×100 (5-Part Zero-Bend Box!)
      // ======================================================================
      const Sx = 110, Sy = 100, H = 82, Hs = 60;
      const baseTabW = 24;
      const hbt = baseTabW / 2;
      const hbn = (baseTabW + c) / 2;
      const bxIn = Sx / 2 - t, byIn = Sy / 2 - t;
      const bxOut = Sx / 2, byOut = Sy / 2;

      const bPts = [{ x: -bxIn, y: -byIn }];
      pushAccChamferedTab(bPts, -hbt, -byIn, hbt, -byIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: bxIn, y: -byIn });
      pushAccChamferedTab(bPts, bxIn, -hbt, bxIn, hbt, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: bxIn, y: byIn });
      pushAccChamferedTab(bPts, hbt, byIn, -hbt, byIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: -bxIn, y: byIn });
      pushAccChamferedTab(bPts, -bxIn, hbt, -bxIn, -hbt, p.tabProtrusion, p.tabChamfer);

      const bHoles = [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }];
      if (byIn >= 25 + holeDia / 2 + 2) {
        for (const sx of [-25, 25]) for (const sy of [-25, 25]) bHoles.push({ x: sx, y: sy, d: holeDia, kind: 'fixture' });
      }

      const vDrop = Math.round((Sx / 2 - 12) / Math.tan(60 * Math.PI / 180)); // 120° self-centering V-prism
      const cTabZLo = -H / 2 + 18, cTabZHi = -H / 2 + 44;
      const vPts = [
        { x: -bxIn, y: -H / 2 }, { x: -hbn, y: -H / 2 }, { x: -hbn, y: -H / 2 + t + c * 0.5 },
        { x:  hbn, y: -H / 2 + t + c * 0.5 }, { x: hbn, y: -H / 2 }, { x: bxIn, y: -H / 2 },
      ];
      pushAccChamferedTab(vPts, bxIn, cTabZLo, bxIn, cTabZHi, p.tabProtrusion, p.tabChamfer);
      vPts.push(
        { x: bxIn, y: H / 2 },
        { x: bxIn - 4, y: H / 2 }, { x: 0, y: H / 2 - vDrop }, { x: -bxIn + 4, y: H / 2 },
        { x: -bxIn, y: H / 2 }
      );
      pushAccChamferedTab(vPts, -bxIn, cTabZHi, -bxIn, cTabZLo, p.tabProtrusion, p.tabChamfer);

      const sOffY = -Hs / 2;
      const nLo = sOffY + 18 - c / 2, nHi = sOffY + 44 + c / 2;
      const sNotchX = byOut - (t + c * 0.5);
      const sPts = [
        { x: -byOut, y: sOffY }, { x: -hbn, y: sOffY }, { x: -hbn, y: sOffY + t + c * 0.5 },
        { x:  hbn, y: sOffY + t + c * 0.5 }, { x: hbn, y: sOffY }, { x: byOut, y: sOffY },
        { x: byOut, y: nLo }, { x: sNotchX, y: nLo }, { x: sNotchX, y: nHi }, { x: byOut, y: nHi },
        { x: byOut, y: Hs / 2 }, { x: -byOut, y: Hs / 2 },
        { x: -byOut, y: nHi }, { x: -sNotchX, y: nHi }, { x: -sNotchX, y: nLo }, { x: -byOut, y: nLo },
      ];

      subParts.push({
        subId: 'acc_t4_base', codeName: 'T4 V-BLK BASE', width: Sx, height: Sy, perToolQty: 1,
        outer: polygonToPrimitives(bPts, reliefR), cutouts: [], holes: bHoles, engrave: [],
      });
      subParts.push({
        subId: 'acc_t4_vwall', codeName: 'T4 V-CRADLE', width: Sx, height: H, perToolQty: 2,
        outer: polygonToPrimitives(vPts, reliefR), cutouts: [], holes: [{ x: 0, y: -8, d: holeDia, kind: 'fixture' }], engrave: [],
      });
      subParts.push({
        subId: 'acc_t4_side', codeName: 'T4 V-SIDE', width: Sy, height: Hs, perToolQty: 2,
        outer: polygonToPrimitives(sPts, reliefR), cutouts: [], holes: [{ x: 0, y: 2, d: holeDia, kind: 'fixture' }], engrave: [],
      });

      assembly3D.push({ subId: 'acc_t4_base',  orient: 'flat',   pos: [0, 0, t / 2],               explode: [  0,   0,  6] });
      assembly3D.push({ subId: 'acc_t4_vwall', orient: 'wallXZ', pos: [0, -Sy / 2 + t / 2, H / 2], explode: [  0, -26, 22] });
      assembly3D.push({ subId: 'acc_t4_vwall', orient: 'wallXZ', pos: [0,  Sy / 2 - t / 2, H / 2], explode: [  0,  26, 22] });
      assembly3D.push({ subId: 'acc_t4_side',  orient: 'wallYZ', pos: [-Sx / 2 + t / 2, 0, Hs / 2], explode: [-26,  0, 22] });
      assembly3D.push({ subId: 'acc_t4_side',  orient: 'wallYZ', pos: [ Sx / 2 - t / 2, 0, Hs / 2], explode: [ 26,  0, 22] });
    } else if (toolId === 'miter_jig_45') {
      // ======================================================================
      // T5: 3D 45° / 135° MITER JIG SQUARE (4-Part Zero-Bend, 0°+90°+45° Walls!)
      // ======================================================================
      const wallH = p.wall3DH;
      const L = 190, H = 155;
      const xL = -L / 2, xR = L / 2;
      const yB = -H / 2, yT = H / 2;
      // Exact 45.000° working face: (+95, -59.5) -> (-42, +77.5) => x + y = 35.5
      const p2 = { x: xR, y: -59.5 };
      const p3 = { x: -42, y: yT };
      const len45 = Math.hypot(p3.x - p2.x, p3.y - p2.y); // 137 * sqrt(2) = 193.75 mm
      const notchD = t + c * 0.5;

      const hx0 = -58, hy0 = -40;
      const mStep = pitch <= 100 ? pitch : 50;
      const mHoles = [{ x: hx0, y: hy0, d: holeDia, kind: 'fixture' }];
      for (let k = 1; k <= 2; k++) {
        const ny = hy0 + k * mStep;
        const dist45 = (35.5 - (hx0 + ny)) * Math.SQRT1_2;
        if (ny <= yT - holeDia / 2 - 8 && dist45 >= notchD + holeDia / 2 + 6) {
          mHoles.push({ x: hx0, y: ny, d: holeDia, kind: 'fixture' });
        }
      }
      const mCutouts = [];
      const cxMin = Math.max(-20, hx0 + holeDia / 2 + 12 + slotW / 2);
      const cxMax = 35.5 - hy0 - Math.SQRT2 * (notchD + slotW / 2 + 7);
      if (cxMax > cxMin + 8) {
        mCutouts.push(buildPillSlotPrimitives((cxMin + cxMax) / 2, hy0, (cxMax - cxMin) + slotW, slotW));
      }
      anchorHole = [hx0, hy0];

      const tabW = 24;
      const hNotch = (tabW + c) / 2;
      const yBody = -wallH / 2 + t;
      const cornerZLo = yBody + 8, cornerZHi = Math.min(wallH / 2 - 6, yBody + 26);
      const wallSlotY = (yBody + wallH / 2) / 2;
      const botTabXs = [-44, 44];
      const leftTabYs = [-34, 34];
      const sOff45 = len45 * 0.22;

      const mPts = [];
      appendOpenNotchedEdgePts(mPts, xL, yB, xR, yB, botTabXs.map(tx => ({ lo: tx - xL - hNotch, hi: tx - xL + hNotch })), notchD);
      appendOpenNotchedEdgePts(mPts, p2.x, p2.y, p3.x, p3.y, [
        { lo: len45 / 2 - sOff45 - hNotch, hi: len45 / 2 - sOff45 + hNotch },
        { lo: len45 / 2 + sOff45 - hNotch, hi: len45 / 2 + sOff45 + hNotch },
      ], notchD);
      appendOpenNotchedEdgePts(mPts, xL, yT, xL, yB, [...leftTabYs].reverse().map(ty => ({ lo: yT - ty - hNotch, hi: yT - ty + hNotch })), notchD);

      const bwPts = [{ x: xL + t, y: yBody }];
      for (const tx of botTabXs) pushAccChamferedTab(bwPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      bwPts.push({ x: xR, y: yBody }, { x: xR, y: wallH / 2 }, { x: xL + t, y: wallH / 2 });
      pushAccChamferedTab(bwPts, xL + t, cornerZHi, xL + t, cornerZLo, p.tabProtrusion, p.tabChamfer);
      const bwCutouts = (wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(6, wallSlotY, 96, slotW)] : [];

      const lwPts = [{ x: yB, y: yBody }];
      for (const ty of leftTabYs) pushAccChamferedTab(lwPts, ty - tabW / 2, yBody, ty + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      lwPts.push(
        { x: yT, y: yBody }, { x: yT, y: wallH / 2 }, { x: yB, y: wallH / 2 },
        { x: yB, y: cornerZHi + c / 2 }, { x: yB + notchD, y: cornerZHi + c / 2 },
        { x: yB + notchD, y: cornerZLo - c / 2 }, { x: yB, y: cornerZLo - c / 2 }
      );
      const lwCutouts = (wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(8, wallSlotY, 78, slotW)] : [];

      const w45Len = Math.round(len45 - 2 * t - 4);
      const d45Pts = [{ x: -w45Len / 2, y: yBody }];
      pushAccChamferedTab(d45Pts, -sOff45 - tabW / 2, yBody, -sOff45 + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      pushAccChamferedTab(d45Pts,  sOff45 - tabW / 2, yBody,  sOff45 + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      d45Pts.push({ x: w45Len / 2, y: yBody }, { x: w45Len / 2, y: wallH / 2 }, { x: -w45Len / 2, y: wallH / 2 });
      const d45Cutouts = (wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(0, wallSlotY, 96, slotW)] : [];

      subParts.push({ subId: 'acc_t5_base', codeName: 'T5 MITER BASE', width: L, height: H, perToolQty: 1, areaFactor: 0.68, outer: polygonToPrimitives(mPts, reliefR), cutouts: mCutouts, holes: mHoles, engrave: [] });
      subParts.push({ subId: 'acc_t5_w0',   codeName: 'T5 WALL 0°',    width: L, height: wallH, perToolQty: 1, outer: polygonToPrimitives(bwPts, reliefR), cutouts: bwCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t5_w90',  codeName: 'T5 WALL 90°',   width: H, height: wallH, perToolQty: 1, outer: polygonToPrimitives(lwPts, reliefR), cutouts: lwCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t5_w45',  codeName: 'T5 WALL 45°',   width: w45Len, height: wallH, perToolQty: 1, outer: polygonToPrimitives(d45Pts, reliefR), cutouts: d45Cutouts, holes: [], engrave: [] });

      const mid45X = (p2.x + p3.x) / 2 - (t / 2) * Math.SQRT1_2;
      const mid45Y = (p2.y + p3.y) / 2 - (t / 2) * Math.SQRT1_2;
      assembly3D.push({ subId: 'acc_t5_base', orient: 'flat',   pos: [0, 0, t / 2],              explode: [  0,   0, 10] });
      assembly3D.push({ subId: 'acc_t5_w0',   orient: 'wallXZ', pos: [0, yB + t / 2, wallH / 2], explode: [  0, -24, 34] });
      assembly3D.push({ subId: 'acc_t5_w90',  orient: 'wallYZ', pos: [xL + t / 2, 0, wallH / 2], explode: [-24,   0, 34] });
      assembly3D.push({ subId: 'acc_t5_w45',  orient: 'wallXZ', rotY: -Math.PI / 4, pos: [mid45X, mid45Y, wallH / 2], explode: [22, 22, 38] });
    } else if (toolId === 'open_corner_160') {
      // ======================================================================
      // T6: COMPACT OPEN-CORNER "MUTANT" SQUARE 160×160 (4-Part, Zero Bulk!)
      //   44×44 mm open 90° apex (weld all 4 sides in place!) + vertical longo slot
      // ======================================================================
      const L = 160, H = 160, W = sqSmallW;
      const apexCut = 44;
      const tabLen = 20, halfT = tabLen / 2, halfN = (tabLen + c) / 2;
      const notchD = t + c * 0.5;
      const botTabXs = [-L / 2 + apexCut + 24, L / 2 - 30];
      const wallTabZs = [apexCut + 24, H - 30];

      // 1) Side Flanges (×2) with clean OPEN perimeter notches + clamp window
      const fPts = [];
      appendOpenNotchedEdgePts(fPts, -L / 2 + apexCut, -H / 2, L / 2, -H / 2, botTabXs.map(bx => ({ lo: bx - (-L / 2 + apexCut) - halfN, hi: bx - (-L / 2 + apexCut) + halfN })), notchD);
      fPts.push({ x: L / 2, y: -H / 2 + 18 }, { x: -L / 2 + 18, y: H / 2 });
      appendOpenNotchedEdgePts(fPts, -L / 2, H / 2, -L / 2, -H / 2 + apexCut, [...wallTabZs].reverse().map(wz => ({ lo: H / 2 - (wz - H / 2) - halfN, hi: H / 2 - (wz - H / 2) + halfN })), notchD);
      fPts.push({ x: -L / 2 + apexCut, y: -H / 2 + apexCut });

      const fCutouts = [];
      const wA = { x: -L / 2 + 54, y: -H / 2 + 30 };
      const wB = { x:  L / 2 - 42, y: -H / 2 + 30 };
      const wC = { x: -L / 2 + 54, y:  H / 2 - 46 };
      if (wB.x - wA.x >= 44 && wC.y - wA.y >= 44) {
        const triWin = buildRoundedTriWindow([wA, wB, wC], 9);
        if (triWin.length > 0) {
          triWin.areaMm2 = 0.5 * (wB.x - wA.x) * (wC.y - wA.y);
          fCutouts.push(triWin);
        }
      }

      // 2) Bottom Base (×1) with centered longo slot
      const bStart = -L / 2 + apexCut, bEnd = L / 2 - 8;
      const bLen = bEnd - bStart, bMidX = (bStart + bEnd) / 2;
      const yIn = W / 2 - t;
      const bPts = [{ x: -bLen / 2, y: -yIn }];
      for (const bx of botTabXs) pushAccChamferedTab(bPts, bx - bMidX - halfT, -yIn, bx - bMidX + halfT, -yIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: bLen / 2, y: -yIn }, { x: bLen / 2, y: yIn });
      for (const bx of [...botTabXs].reverse()) pushAccChamferedTab(bPts, bx - bMidX + halfT, yIn, bx - bMidX - halfT, yIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: -bLen / 2, y: yIn });
      const baseCutouts = [buildPillSlotPrimitives(0, 0, Math.min(62, bLen - 26), slotW)];
      anchorHole = [bMidX, 0];

      // 3) Vertical Working Wall (×1) with continuous vertical longo slot!
      const wStartZ = apexCut, wEndZ = H - 8;
      const wH = wEndZ - wStartZ, wMidZ = (wStartZ + wEndZ) / 2;
      const xInW = W / 2 - t;
      const wPts = [{ x: -xInW, y: -wH / 2 }, { x: xInW, y: -wH / 2 }];
      for (const wz of wallTabZs) pushAccChamferedTab(wPts, xInW, wz - wMidZ - halfT, xInW, wz - wMidZ + halfT, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: xInW, y: wH / 2 }, { x: -xInW, y: wH / 2 });
      for (const wz of [...wallTabZs].reverse()) pushAccChamferedTab(wPts, -xInW, wz - wMidZ + halfT, -xInW, wz - wMidZ - halfT, p.tabProtrusion, p.tabChamfer);
      const wallCutouts = [buildVertPillSlotPrimitives(0, 0, slotW, Math.min(68, wH - 26))];

      subParts.push({ subId: 'acc_t6_flange', codeName: 'T6 MUTANT FLG', width: L, height: H, perToolQty: 2, areaFactor: 0.52, outer: polygonToPrimitives(fPts, reliefR), cutouts: fCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t6_base',   codeName: 'T6 MUTANT BASE', width: bLen, height: W, perToolQty: 1, outer: polygonToPrimitives(bPts, reliefR), cutouts: baseCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t6_wall',   codeName: 'T6 MUTANT WALL', width: W, height: wH, perToolQty: 1, outer: polygonToPrimitives(wPts, reliefR), cutouts: wallCutouts, holes: [], engrave: [] });

      assembly3D.push({ subId: 'acc_t6_flange', orient: 'wallXZ', pos: [0, -W / 2 + t / 2, H / 2], explode: [0, -28, 22] });
      assembly3D.push({ subId: 'acc_t6_flange', orient: 'wallXZ', pos: [0,  W / 2 - t / 2, H / 2], explode: [0,  28, 22] });
      assembly3D.push({ subId: 'acc_t6_base',   orient: 'flat',   pos: [bMidX, 0, t / 2],          explode: [0,   0,  6] });
      assembly3D.push({ subId: 'acc_t6_wall',   orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wMidZ], explode: [-28, 0, 22] });
    } else if (toolId === 'adj_angle_3d') {
      // ======================================================================
      // T7: 3D ADJUSTABLE WELDING SQUARE (7-Part Concentric, 100% Zero-Bend!)
      //   Acute (<90°) & Obtuse (>90°) locking via continuous 134° curved arc-slot!
      // ======================================================================
      const H = 48;
      const notchD = t + c * 0.5;
      const rIn = 34;
      const rInHole = rIn + Math.max(0.2, c);
      const rOut = Math.max(72, Math.ceil(rInHole + slotW + 20));
      const rRingMid = (rInHole + rOut) / 2;
      const armReach = 210;
      const armYTop = 36;
      const innerHalfChan = Math.max(24, armYTop - t);
      const armYBot = -innerHalfChan;
      const armW = armYTop - armYBot;
      const armXLeft = -36;
      const armXRight = innerHalfChan;
      const yBody = -H / 2 + t;
      const cornerZLo = yBody + 8;
      const cornerZHi = Math.min(H / 2 - 6, yBody + 26);

      const xOutBot = -Math.sqrt(Math.max(100, rOut * rOut - armYBot * armYBot));
      let aOutBot = Math.atan2(armYBot, xOutBot);
      if (aOutBot < 0) aOutBot += Math.PI * 2;
      const aRingEnd = (6 * Math.PI) / 180;
      const aInLeft = (172 * Math.PI) / 180;
      const pOutEndX = rOut * Math.cos(aRingEnd), pOutEndY = rOut * Math.sin(aRingEnd);
      const pInEndX = rInHole * Math.cos(aRingEnd), pInEndY = rInHole * Math.sin(aRingEnd);
      const pInLeftX = rInHole * Math.cos(aInLeft), pInLeftY = rInHole * Math.sin(aInLeft);

      const wingATabXs = [-160, -84];
      const hTabNotch = (24 + c) / 2;
      const hCapNotch = (22 + c) / 2;

      const wingABaseOuter = [
        { type: 'LINE', x1: -armReach, y1: armYBot, x2: xOutBot, y2: armYBot },
        { type: 'ARC',  cx: 0, cy: 0, r: rOut, startAngle: aOutBot, endAngle: aRingEnd, ccw: true },
        { type: 'LINE', x1: pOutEndX, y1: pOutEndY, x2: pInEndX, y2: pInEndY },
        { type: 'ARC',  cx: 0, cy: 0, r: rInHole, startAngle: aRingEnd, endAngle: aInLeft, ccw: false },
        { type: 'LINE', x1: pInLeftX, y1: pInLeftY, x2: -38, y2: armYTop },
      ];
      pushOpenNotchedLinePrims(wingABaseOuter, -38, armYTop, -armReach, armYTop, [...wingATabXs].reverse().map(tx => ({ lo: -38 - tx - hTabNotch, hi: -38 - tx + hTabNotch })), notchD);
      pushOpenNotchedLinePrims(wingABaseOuter, -armReach, armYTop, -armReach, armYBot, [{ lo: armYTop - hCapNotch, hi: armYTop + hCapNotch }], notchD);

      const wingACutouts = [
        buildPillSlotPrimitives(-128, 0, 104, slotW),
        buildArcSlotPrimitives(0, 0, rRingMid, slotW / 2, (218 * Math.PI) / 180, (352 * Math.PI) / 180),
      ];
      subParts.push({ subId: 'acc_t7_a_base', codeName: 'T7 WING-A BASE', width: armReach + rOut, height: rOut + armYTop, perToolQty: 1, areaFactor: 0.62, outer: wingABaseOuter, cutouts: wingACutouts, holes: [], engrave: [] });

      const wallALen = armReach - 38;
      const wallAMidX = (-armReach + (-38)) / 2;
      const waPts = [{ x: -wallALen / 2 + t, y: yBody }];
      for (const tx of wingATabXs) pushAccChamferedTab(waPts, tx - wallAMidX - 12, yBody, tx - wallAMidX + 12, yBody, p.tabProtrusion, p.tabChamfer);
      waPts.push({ x: wallALen / 2, y: yBody }, { x: wallALen / 2, y: H / 2 }, { x: -wallALen / 2 + t, y: H / 2 });
      pushAccChamferedTab(waPts, -wallALen / 2 + t, cornerZHi, -wallALen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);
      subParts.push({ subId: 'acc_t7_a_wall', codeName: 'T7 WING-A WALL', width: wallALen, height: H, perToolQty: 1, outer: polygonToPrimitives(waPts, reliefR), cutouts: [buildPillSlotPrimitives(0, 5, 108, slotW)], holes: [], engrave: [] });

      const wingACapMidY = (armYBot + armYTop) / 2;
      const caTabLX = 0 - wingACapMidY;
      const caPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(caPts, caTabLX - 11, yBody, caTabLX + 11, yBody, p.tabProtrusion, p.tabChamfer);
      caPts.push({ x: armW / 2, y: yBody }, { x: armW / 2, y: cornerZLo - c / 2 }, { x: armW / 2 - notchD, y: cornerZLo - c / 2 }, { x: armW / 2 - notchD, y: cornerZHi + c / 2 }, { x: armW / 2, y: cornerZHi + c / 2 }, { x: armW / 2, y: H / 2 }, { x: -armW / 2, y: H / 2 });
      subParts.push({ subId: 'acc_t7_a_cap', codeName: 'T7 WING-A CAP', width: armW, height: H, perToolQty: 1, outer: polygonToPrimitives(caPts, reliefR), cutouts: [], holes: [], engrave: [] });

      const yBJoinR = Math.sqrt(Math.max(25, rIn * rIn - armXRight * armXRight));
      const aBRight = Math.atan2(yBJoinR, armXRight);
      const aBLeft = (145 * Math.PI) / 180;
      const wingBTabYs = [84, 160];
      const wingBBaseOuter = [];
      pushOpenNotchedLinePrims(wingBBaseOuter, armXLeft, armReach, armXLeft, 38, [...wingBTabYs].reverse().map(ty => ({ lo: armReach - ty - hTabNotch, hi: armReach - ty + hTabNotch })), notchD);
      wingBBaseOuter.push(
        { type: 'LINE', x1: armXLeft, y1: 38, x2: rIn * Math.cos(aBLeft), y2: rIn * Math.sin(aBLeft) },
        { type: 'ARC',  cx: 0, cy: 0, r: rIn, startAngle: aBLeft, endAngle: aBRight, ccw: true },
        { type: 'LINE', x1: armXRight, y1: yBJoinR, x2: armXRight, y2: armReach }
      );
      pushOpenNotchedLinePrims(wingBBaseOuter, armXRight, armReach, armXLeft, armReach, [{ lo: armXRight - hCapNotch, hi: armXRight + hCapNotch }], notchD);
      subParts.push({ subId: 'acc_t7_b_base', codeName: 'T7 WING-B BASE', width: armW + rIn, height: armReach + rIn, perToolQty: 1, areaFactor: 0.65, outer: wingBBaseOuter, cutouts: [buildVertPillSlotPrimitives(0, 128, slotW, 104)], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [] });

      const wallBLen = armReach - 38;
      const wallBMidY = (38 + armReach) / 2;
      const wbPts = [{ x: -wallBLen / 2, y: yBody }];
      for (const ty of wingBTabYs) pushAccChamferedTab(wbPts, ty - wallBMidY - 12, yBody, ty - wallBMidY + 12, yBody, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: yBody });
      pushAccChamferedTab(wbPts, wallBLen / 2 - t, cornerZLo, wallBLen / 2 - t, cornerZHi, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: H / 2 }, { x: -wallBLen / 2, y: H / 2 });
      subParts.push({ subId: 'acc_t7_b_wall', codeName: 'T7 WING-B WALL', width: wallBLen, height: H, perToolQty: 1, outer: polygonToPrimitives(wbPts, reliefR), cutouts: [buildPillSlotPrimitives(0, 5, 108, slotW)], holes: [], engrave: [] });

      const wingBCapMidX = (armXLeft + armXRight) / 2;
      const cbTabLX = 0 - wingBCapMidX;
      const cbPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(cbPts, cbTabLX - 11, yBody, cbTabLX + 11, yBody, p.tabProtrusion, p.tabChamfer);
      cbPts.push({ x: armW / 2, y: yBody }, { x: armW / 2, y: H / 2 }, { x: -armW / 2, y: H / 2 }, { x: -armW / 2, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZLo - c / 2 }, { x: -armW / 2, y: cornerZLo - c / 2 });
      subParts.push({ subId: 'acc_t7_b_cap', codeName: 'T7 WING-B CAP', width: armW, height: H, perToolQty: 1, outer: polygonToPrimitives(cbPts, reliefR), cutouts: [], holes: [], engrave: [] });

      const rDisc = Math.min(43, Math.floor(rRingMid - slotW / 2 - 1.5));
      const discOuter = [
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: 0, endAngle: Math.PI, ccw: true },
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
      ];
      subParts.push({ subId: 'acc_t7_disc', codeName: 'T7 LOCK DISC', width: rDisc * 2, height: rDisc * 2, perToolQty: 1, areaFactor: 0.785, outer: discOuter, cutouts: [], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [] });

      const sx = 52, sy = -52;
      anchorHole = [sx, sy];
      assembly3D.push({ subId: 'acc_t7_a_base', orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [-16, -16, 8] });
      assembly3D.push({ subId: 'acc_t7_a_wall', orient: 'wallXZ', pos: [sx + wallAMidX, sy + armYTop - t / 2, H / 2],  explode: [-24,  10, 32] });
      assembly3D.push({ subId: 'acc_t7_a_cap',  orient: 'wallYZ', pos: [sx - armReach + t / 2, sy + wingACapMidY, H / 2], explode: [-42, -10, 32] });
      assembly3D.push({ subId: 'acc_t7_b_base', orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [ 16,  16, 14] });
      assembly3D.push({ subId: 'acc_t7_b_wall', orient: 'wallYZ', pos: [sx + armXLeft + t / 2, sy + wallBMidY, H / 2], explode: [-10,  24, 38] });
      assembly3D.push({ subId: 'acc_t7_b_cap',  orient: 'wallXZ', pos: [sx + wingBCapMidX, sy + armReach - t / 2, H / 2], explode: [ 10,  42, 38] });
      assembly3D.push({ subId: 'acc_t7_disc',   orient: 'flat',   pos: [sx, sy, t * 1.52],                             explode: [  0,   0, 62] });
    } else if (toolId === 'wedge_clamp_3d') {
      // ======================================================================
      // T8: 3D THREADLESS 10° WEDGE-LOCK CLAMP (6-Part Self-Locking, Zero Bend!)
      //   Sub-assembly A: Anchored Receiver Base (longo slot) + 10° Reaction Back Wall
      //   Sub-assembly B: Sliding 10° Twin-Deck Wedge Shoe + Inner Rib + Pressing Jaw!
      // ======================================================================
      const alpha = (10 * Math.PI) / 180;
      const cosA = Math.cos(alpha), sinA = Math.sin(alpha), tanA = Math.tan(alpha);
      const L = 164, H = 48;
      const xL = -L / 2, xR = L / 2;
      const yF = -38;
      const yBL = 22;
      const yBR = yBL + L * tanA; // +50.92 mm
      const lenB = L / cosA; // 166.53 mm
      const notchD = t + c * 0.5;
      const tabW = 24, hNotch = (tabW + c) / 2;
      const sOff = 38;

      // 1) Receiver Base Plate with clean OPEN edge notches along 10° back edge + 94 mm longo slot!
      const rbPts = [{ x: xL, y: yF }, { x: xR, y: yF }];
      appendOpenNotchedEdgePts(rbPts, xR, yBR, xL, yBL, [
        { lo: lenB / 2 - sOff - hNotch, hi: lenB / 2 - sOff + hNotch },
        { lo: lenB / 2 + sOff - hNotch, hi: lenB / 2 + sOff + hNotch },
      ], notchD);
      const rbCutouts = [buildPillSlotPrimitives(-10, -14, 94, slotW)];
      anchorHole = [-32, -14];

      // 2) Receiver 10° Reaction Back Wall (rotY = +alpha, 2 downward chamfered tabs)
      const bwLen = 152;
      const yBody = -H / 2 + t;
      const bwPts = [{ x: -bwLen / 2, y: yBody }];
      pushAccChamferedTab(bwPts, -sOff - tabW / 2, yBody, -sOff + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      pushAccChamferedTab(bwPts,  sOff - tabW / 2, yBody,  sOff + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      bwPts.push({ x: bwLen / 2, y: yBody }, { x: bwLen / 2, y: H / 2 }, { x: -bwLen / 2, y: H / 2 });

      // 3) Sliding 10° Twin-Deck Wedge Plates (×2, sits above Base from z = t + 0.6 to H = 48!)
      const zWBot = t + 0.6;
      const Hw = H - zWBot;
      const wMidYBack = (yBL + yBR) / 2 - t * cosA - 1.6;
      const wxL = -64, wxR = 64, wTapR = 88;
      const wyF = -16;
      const wyBL = wMidYBack + wxL * tanA;
      const wyBR = wMidYBack + wxR * tanA;
      const wTabW = 20, hwNotch = (wTabW + c) / 2;
      const wJawTabXs = [-32, 32];

      const wpPts = [];
      appendOpenNotchedEdgePts(wpPts, wxL, wyF, wxR, wyF, wJawTabXs.map(tx => ({ lo: tx - wxL - hwNotch, hi: tx - wxL + hwNotch })), notchD);
      // Integrated right-side hammer-tap tongue!
      wpPts.push(
        { x: wxR, y: wyF + 10 },
        { x: wTapR, y: wyF + 10 },
        { x: wTapR, y: wyBR - 10 },
        { x: wxR, y: wyBR - 10 },
        { x: wxR, y: wyBR },
        { x: wxL, y: wyBL }
      );
      const ribX = 20, ribY = 8, ribSlotLen = 16;
      const wpCutouts = [buildRectSlotPrimitives(ribX, ribY, t + c, ribSlotLen + c, reliefR)];

      // 4) Internal Wedge Spacer Rib (×1, wallYZ at x = ribX, connects bottom & top wedge decks!)
      const ribW = 22;
      const rBotB = -Hw / 2 + t, rTopB = Hw / 2 - t;
      const wrPts = [{ x: -ribW / 2, y: rBotB }];
      pushAccChamferedTab(wrPts, -ribSlotLen / 2, rBotB, ribSlotLen / 2, rBotB, p.tabProtrusion, p.tabChamfer);
      wrPts.push({ x: ribW / 2, y: rBotB }, { x: ribW / 2, y: rTopB });
      pushAccChamferedTab(wrPts, ribSlotLen / 2, rTopB, -ribSlotLen / 2, rTopB, p.tabProtrusion, p.tabChamfer);
      wrPts.push({ x: -ribW / 2, y: rTopB });

      // 5) Front Pressing Jaw (×1, wallXZ at y = wyF + t/2, locks BOTH wedge decks on bottom & top!)
      const jawLen = wxR - wxL;
      const jPts = [{ x: -jawLen / 2, y: rBotB }];
      for (const tx of wJawTabXs) pushAccChamferedTab(jPts, tx - wTabW / 2, rBotB, tx + wTabW / 2, rBotB, p.tabProtrusion, p.tabChamfer);
      jPts.push({ x: jawLen / 2, y: rBotB }, { x: jawLen / 2, y: rTopB });
      for (const tx of [...wJawTabXs].reverse()) pushAccChamferedTab(jPts, tx + wTabW / 2, rTopB, tx - wTabW / 2, rTopB, p.tabProtrusion, p.tabChamfer);
      jPts.push({ x: -jawLen / 2, y: rTopB });

      subParts.push({ subId: 'acc_t8_rbase', codeName: 'T8 WEDGE BASE', width: L, height: Math.round(yBR - yF), perToolQty: 1, areaFactor: 0.82, outer: polygonToPrimitives(rbPts, reliefR), cutouts: rbCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t8_rback', codeName: 'T8 RAMP WALL',  width: bwLen, height: H, perToolQty: 1, outer: polygonToPrimitives(bwPts, reliefR), cutouts: [], holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t8_wdeck', codeName: 'T8 WEDGE DECK', width: wTapR - wxL, height: Math.round(wyBR - wyF), perToolQty: 2, areaFactor: 0.72, outer: polygonToPrimitives(wpPts, reliefR), cutouts: wpCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t8_wrib',  codeName: 'T8 WEDGE RIB',  width: ribW, height: Math.round(Hw), perToolQty: 1, outer: polygonToPrimitives(wrPts, reliefR), cutouts: [], holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t8_wjaw',  codeName: 'T8 PRESS JAW',  width: jawLen, height: Math.round(Hw), perToolQty: 1, outer: polygonToPrimitives(jPts, reliefR), cutouts: [], holes: [], engrave: [] });

      const bwMidX = (t / 2) * sinA;
      const bwMidY = (yBL + yBR) / 2 - (t / 2) * cosA;
      assembly3D.push({ subId: 'acc_t8_rbase', orient: 'flat',   pos: [0, 0, t / 2],                        explode: [  0,  0,  6] });
      assembly3D.push({ subId: 'acc_t8_rback', orient: 'wallXZ', rotY: alpha, pos: [bwMidX, bwMidY, H / 2], explode: [  0, 22, 24] });
      assembly3D.push({ subId: 'acc_t8_wdeck', orient: 'flat',   pos: [0, 0, zWBot + t / 2],                explode: [ 18, -14, 24] });
      assembly3D.push({ subId: 'acc_t8_wrib',  orient: 'wallYZ', pos: [ribX, ribY, zWBot + Hw / 2],         explode: [ 22, -14, 38] });
      assembly3D.push({ subId: 'acc_t8_wjaw',  orient: 'wallXZ', pos: [0, wyF + t / 2, zWBot + Hw / 2],     explode: [ 18, -32, 38] });
      assembly3D.push({ subId: 'acc_t8_wdeck', orient: 'flat',   pos: [0, 0, H - t / 2],                    explode: [ 18, -14, 54] });
    } else if (toolId === 'side_holster_3d') {
      // ======================================================================
      // T9: 3D GRINDER, MIG/TIG TORCH & 4-CLAMP HOLSTER (5-Part Zero-Bend!)
      //   Mounts cleanly on table side skirt or edge; 0 bends, pure tab-and-slot!
      // ======================================================================
      const L = 220, D = 120, H = 110;
      const zDeck = 88;
      const zClamps = 28;
      const ribX = 92; // inset 18 mm from ±110 mm so every slot stays strictly inside solid steel!
      const deckTabXs = [-52, 52], deckTabW = 24;
      const clampTabXs = [-46, 46], clampTabW = 22;
      const ribBackZ = 54, ribBackTabH = 26;

      // 1) Back Mounting Wall (wallXZ at y = +D/2 - t/2, z = H/2)
      const backPts = [
        { x: -L / 2, y: -H / 2 }, { x: L / 2, y: -H / 2 },
        { x:  L / 2, y:  H / 2 }, { x: -L / 2, y:  H / 2 },
      ];
      const backCutouts = [
        // Top Deck rear slots (at z = zDeck -> ly = zDeck - H/2 = +33)
        buildRectSlotPrimitives(deckTabXs[0], zDeck - H / 2, deckTabW + c, t + c, reliefR),
        buildRectSlotPrimitives(deckTabXs[1], zDeck - H / 2, deckTabW + c, t + c, reliefR),
        // Side Rib rear vertical slots (at x = ±ribX, z = ribBackZ -> ly = -1)
        buildRectSlotPrimitives(-ribX, ribBackZ - H / 2, t + c, ribBackTabH + c, reliefR),
        buildRectSlotPrimitives( ribX, ribBackZ - H / 2, t + c, ribBackTabH + c, reliefR),
        // Lower F-Clamp bar rear slots (at z = zClamps -> ly = -27)
        buildRectSlotPrimitives(clampTabXs[0], zClamps - H / 2, clampTabW + c, t + c, reliefR),
        buildRectSlotPrimitives(clampTabXs[1], zClamps - H / 2, clampTabW + c, t + c, reliefR),
      ];
      const backHoles = [
        { x: -50, y: 2, d: holeDia, kind: 'fixture' },
        { x:  50, y: 2, d: holeDia, kind: 'fixture' },
      ];
      anchorHole = [-50, 0];

      // 2) Top Tool Deck (flat at z = zDeck, y in [-D/2 .. +D/2 - t]):
      //    Front (-Y) edge has OPEN U-cradle for Ø125 Angle Grinder (left) AND Slotted Ø42 MIG/TIG Torch Pocket (right)!
      const yBackD = D / 2 - t;
      const tdPts = [
        { x: -L / 2, y: -D / 2 },
        // Angle Grinder U-Cradle (58 mm wide, 74 mm deep!)
        { x: -74, y: -D / 2 }, { x: -74, y: 14 }, { x: -16, y: 14 }, { x: -16, y: -D / 2 },
        // MIG/TIG Torch Slotted Pocket (16 mm entry neck into Ø44 octagonal cradle centered at +48, +4!)
        { x: 40, y: -D / 2 }, { x: 40, y: -16 },
        { x: 26, y: -6 }, { x: 26, y: 14 }, { x: 38, y: 24 },
        { x: 58, y: 24 }, { x: 70, y: 14 }, { x: 70, y: -6 },
        { x: 56, y: -16 }, { x: 56, y: -D / 2 },
        { x: L / 2, y: -D / 2 }, { x: L / 2, y: yBackD },
      ];
      // Rear edge chamfered tabs into Back Wall (reversed CCW from +X to -X)
      for (const tx of [...deckTabXs].reverse()) {
        pushAccChamferedTab(tdPts, tx + deckTabW / 2, yBackD, tx - deckTabW / 2, yBackD, p.tabProtrusion, p.tabChamfer);
      }
      tdPts.push({ x: -L / 2, y: yBackD });

      // Side Rib top slots inside Top Deck (strictly clear of Grinder [-74..-16] & Torch [26..70]!)
      const ribTopTabY = -6, ribTopTabLen = 28;
      const tdCutouts = [
        buildRectSlotPrimitives(-ribX, ribTopTabY, t + c, ribTopTabLen + c, reliefR),
        buildRectSlotPrimitives( ribX, ribTopTabY, t + c, ribTopTabLen + c, reliefR),
      ];

      // 3) 2× Side Triangular Support Ribs (wallYZ at x = ±ribX, z in [0 .. zDeck - t/2], local x = flat y)
      const rH = zDeck - t / 2;
      const rMidZ = rH / 2;
      const rTopY = rH / 2;
      const rBotY = -rH / 2;
      const ribPts = [
        { x: -D / 2 + 10, y: rTopY - 12 },
        { x: yBackD - 18, y: rBotY },
        { x: yBackD, y: rBotY },
      ];
      // Rear vertical edge chamfered tab locking into Back Wall!
      pushAccChamferedTab(ribPts, yBackD, (ribBackZ - ribBackTabH / 2) - rMidZ, yBackD, (ribBackZ + ribBackTabH / 2) - rMidZ, p.tabProtrusion, p.tabChamfer);
      ribPts.push({ x: yBackD, y: rTopY });
      // Top horizontal edge chamfered tab locking UP into Top Deck!
      pushAccChamferedTab(ribPts, ribTopTabY + ribTopTabLen / 2, rTopY, ribTopTabY - ribTopTabLen / 2, rTopY, p.tabProtrusion, p.tabChamfer);
      ribPts.push({ x: -D / 2 + 10, y: rTopY });

      // 4) Lower 4-Slot F-Clamp Hanger Bar (flat at z = zClamps, tucked cleanly BETWEEN ribs x in [-82 .. +82]!)
      const cbHalfL = ribX - t - 4; // 80 mm
      const cbFrontY = 12; // 40 mm protrusion clear of rib hypotenuse!
      const slotCenters = [-54, -18, 18, 54];
      const cbPts = [{ x: -cbHalfL, y: cbFrontY }];
      for (const sc of slotCenters) {
        cbPts.push({ x: sc - 6, y: cbFrontY }, { x: sc - 6, y: cbFrontY + 22 }, { x: sc + 6, y: cbFrontY + 22 }, { x: sc + 6, y: cbFrontY });
      }
      cbPts.push({ x: cbHalfL, y: cbFrontY }, { x: cbHalfL, y: yBackD });
      for (const tx of [...clampTabXs].reverse()) {
        pushAccChamferedTab(cbPts, tx + clampTabW / 2, yBackD, tx - clampTabW / 2, yBackD, p.tabProtrusion, p.tabChamfer);
      }
      cbPts.push({ x: -cbHalfL, y: yBackD });

      subParts.push({ subId: 'acc_t9_back',   codeName: 'T9 BACK MOUNT', width: L, height: H, perToolQty: 1, outer: polygonToPrimitives(backPts, reliefR), cutouts: backCutouts, holes: backHoles, engrave: [] });
      subParts.push({ subId: 'acc_t9_deck',   codeName: 'T9 TOOL DECK',  width: L, height: D, perToolQty: 1, areaFactor: 0.72, outer: polygonToPrimitives(tdPts, reliefR), cutouts: tdCutouts, holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t9_rib',    codeName: 'T9 SIDE RIB',   width: D, height: Math.round(rH), perToolQty: 2, areaFactor: 0.56, outer: polygonToPrimitives(ribPts, reliefR), cutouts: [], holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t9_clamps', codeName: 'T9 CLAMP BAR',  width: Math.round(cbHalfL * 2), height: Math.round(yBackD - cbFrontY), perToolQty: 1, areaFactor: 0.78, outer: polygonToPrimitives(cbPts, reliefR), cutouts: [], holes: [], engrave: [] });

      assembly3D.push({ subId: 'acc_t9_back',   orient: 'wallXZ', pos: [0, D / 2 - t / 2, H / 2], explode: [  0,  26, 22] });
      assembly3D.push({ subId: 'acc_t9_deck',   orient: 'flat',   pos: [0, 0, zDeck],             explode: [  0, -14, 46] });
      assembly3D.push({ subId: 'acc_t9_rib',    orient: 'wallYZ', pos: [-ribX, 0, rMidZ],         explode: [-28, -10, 18] });
      assembly3D.push({ subId: 'acc_t9_rib',    orient: 'wallYZ', pos: [ ribX, 0, rMidZ],         explode: [ 28, -10, 18] });
      assembly3D.push({ subId: 'acc_t9_clamps', orient: 'flat',   pos: [0, 0, zClamps],           explode: [  0, -24, 10] });
    } else if (toolId === 'vice_mount_3d') {
      // ======================================================================
      // T10: UNIVERSAL 3D EGG-CRATE BENCH VICE MOUNT (250×250×110 mm, 6-Part!)
      //   The ONLY heavy/large tool in the lineup:
      //   - Bottom 5-pin table adapter plate (holes at (0,0) & (±100,±100) -> fits Sys 16, 22 & 28!)
      //   - 4 interlocking egg-crate core ribs at ±38 mm (# matrix, full wrench clearance outside!)
      //   - Top universal vice plate with 4 radial 45° X-longo slots + 2 axis slots (fits ANY vice!)
      // ======================================================================
      const Sbot = 250, Stop = 240, H = 110;
      const ribOff = 38;       // # core at ±38 mm (76×76 mm inner core, corner radius = 53.7 mm)
      const ribLen = 136;      // spans [-68 .. +68]
      const tabW = 34;         // centered tab [-17 .. +17] strictly between cross-slots at ±38!
      const crossSlotW = t + c;
      const halfH = (H - 2 * t) / 2;

      const sqChamf = (S, ch) => [
        { x: -S / 2 + ch, y: -S / 2 }, { x:  S / 2 - ch, y: -S / 2 },
        { x:  S / 2,      y: -S / 2 + ch }, { x:  S / 2,      y:  S / 2 - ch },
        { x:  S / 2 - ch, y:  S / 2 }, { x: -S / 2 + ch, y:  S / 2 },
        { x: -S / 2,      y:  S / 2 - ch }, { x: -S / 2,      y: -S / 2 + ch },
      ];

      // 1) Bottom Table Adapter Plate (250×250, 5 table-grid pin holes + 4 egg-crate tab slots)
      const botHoles = [
        { x: 0, y: 0, d: holeDia, kind: 'fixture' },
        { x: -100, y: -100, d: holeDia, kind: 'fixture' },
        { x:  100, y: -100, d: holeDia, kind: 'fixture' },
        { x:  100, y:  100, d: holeDia, kind: 'fixture' },
        { x: -100, y:  100, d: holeDia, kind: 'fixture' },
      ];
      const coreSlots = [
        buildRectSlotPrimitives(0, -ribOff, tabW + c, t + c, reliefR),
        buildRectSlotPrimitives(0,  ribOff, tabW + c, t + c, reliefR),
        buildRectSlotPrimitives(-ribOff, 0, t + c, tabW + c, reliefR),
        buildRectSlotPrimitives( ribOff, 0, t + c, tabW + c, reliefR),
      ];
      anchorHole = [0, 0];

      // 2) Top Universal Vice Plate (240×240, 4 radial 45° X-longo slots Ø136..Ø228 + 2 side slots + 4 core slots)
      const viceSlotW = 14; // M10 / M12 vice mounting bolts
      const topCutouts = [...coreSlots];
      const radMid = 88, radLen = 48; // spans R = 64 .. 112 mm (100% outside # core corner R = 53.7 mm!)
      for (const deg of [45, 135, 225, 315]) {
        const ang = (deg * Math.PI) / 180;
        topCutouts.push(buildAngledPillSlotPrimitives(radMid * Math.cos(ang), radMid * Math.sin(ang), radLen, viceSlotW, ang));
      }
      // Extra 2 slots for 3-bolt vises (front & back along Y axis, R = 74..106 mm!)
      topCutouts.push(
        buildVertPillSlotPrimitives(0, -90, viceSlotW, 34),
        buildVertPillSlotPrimitives(0,  90, viceSlotW, 34)
      );

      // 3) 2× Egg-Crate X-Ribs (downward half-height cross-slots from top edge at x = ±ribOff)
      const yB = -H / 2 + t, yT = H / 2 - t;
      const csHalf = crossSlotW / 2;
      const rxPts = [{ x: -ribLen / 2, y: yB }];
      pushAccChamferedTab(rxPts, -tabW / 2, yB, tabW / 2, yB, p.tabProtrusion, p.tabChamfer);
      rxPts.push({ x: ribLen / 2, y: yB }, { x: ribLen / 2, y: yT });
      // Top edge (right -> left) with downward cross-slot at +ribOff, center tab, downward cross-slot at -ribOff!
      rxPts.push({ x: ribOff + csHalf, y: yT }, { x: ribOff + csHalf, y: 0 }, { x: ribOff - csHalf, y: 0 }, { x: ribOff - csHalf, y: yT });
      pushAccChamferedTab(rxPts, tabW / 2, yT, -tabW / 2, yT, p.tabProtrusion, p.tabChamfer);
      rxPts.push({ x: -ribOff + csHalf, y: yT }, { x: -ribOff + csHalf, y: 0 }, { x: -ribOff - csHalf, y: 0 }, { x: -ribOff - csHalf, y: yT });
      rxPts.push({ x: -ribLen / 2, y: yT });

      // 4) 2× Egg-Crate Y-Ribs (upward half-height cross-slots from bottom edge at y = ±ribOff)
      const ryPts = [{ x: -ribLen / 2, y: yB }];
      ryPts.push({ x: -ribOff - csHalf, y: yB }, { x: -ribOff - csHalf, y: 0 }, { x: -ribOff + csHalf, y: 0 }, { x: -ribOff + csHalf, y: yB });
      pushAccChamferedTab(ryPts, -tabW / 2, yB, tabW / 2, yB, p.tabProtrusion, p.tabChamfer);
      ryPts.push({ x: ribOff - csHalf, y: yB }, { x: ribOff - csHalf, y: 0 }, { x: ribOff + csHalf, y: 0 }, { x: ribOff + csHalf, y: yB });
      ryPts.push({ x: ribLen / 2, y: yB }, { x: ribLen / 2, y: yT });
      pushAccChamferedTab(ryPts, tabW / 2, yT, -tabW / 2, yT, p.tabProtrusion, p.tabChamfer);
      ryPts.push({ x: -ribLen / 2, y: yT });

      subParts.push({ subId: 'acc_t10_bot',  codeName: 'T10 VICE BASE',  width: Sbot, height: Sbot, perToolQty: 1, areaFactor: 0.96, outer: polygonToPrimitives(sqChamf(Sbot, 14), 0), cutouts: coreSlots, holes: botHoles, engrave: [] });
      subParts.push({ subId: 'acc_t10_top',  codeName: 'T10 VICE TOP',   width: Stop, height: Stop, perToolQty: 1, areaFactor: 0.92, outer: polygonToPrimitives(sqChamf(Stop, 16), 0), cutouts: topCutouts, holes: [{ x: 0, y: 0, d: 24, kind: 'fixture' }], engrave: [] });
      subParts.push({ subId: 'acc_t10_ribx', codeName: 'T10 CORE RIB X', width: ribLen, height: H, perToolQty: 2, areaFactor: 0.88, outer: polygonToPrimitives(rxPts, reliefR), cutouts: [], holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t10_riby', codeName: 'T10 CORE RIB Y', width: ribLen, height: H, perToolQty: 2, areaFactor: 0.88, outer: polygonToPrimitives(ryPts, reliefR), cutouts: [], holes: [], engrave: [] });

      assembly3D.push({ subId: 'acc_t10_bot',  orient: 'flat',   pos: [0, 0, t / 2],         explode: [  0,   0,  6] });
      assembly3D.push({ subId: 'acc_t10_ribx', orient: 'wallXZ', pos: [0, -ribOff, H / 2],   explode: [  0, -24, 24] });
      assembly3D.push({ subId: 'acc_t10_ribx', orient: 'wallXZ', pos: [0,  ribOff, H / 2],   explode: [  0,  24, 24] });
      assembly3D.push({ subId: 'acc_t10_riby', orient: 'wallYZ', pos: [-ribOff, 0, H / 2],   explode: [-24,   0, 34] });
      assembly3D.push({ subId: 'acc_t10_riby', orient: 'wallYZ', pos: [ ribOff, 0, H / 2],   explode: [ 24,   0, 34] });
      assembly3D.push({ subId: 'acc_t10_top',  orient: 'flat',   pos: [0, 0, H - t / 2],     explode: [  0,   0, 62] });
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
      anchorHole,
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

    const activeUniqueCount = CATALOG.reduce((acc, m) => acc + ((parseInt(qtyMap[m.id], 10) || 0) > 0 ? 1 : 0), 0);

    for (const meta of CATALOG) {
      const qty = Math.max(0, Math.min(50, parseInt(qtyMap[meta.id], 10) || 0));
      const tpl = buildToolTemplate(meta.id, cfg, helpers);

      const effKind = (meta.kind === 'flat' && params.auto3D) ? '3d' : meta.kind;
      const effFuncHr = typeof meta.funcHr === 'function' ? meta.funcHr(params) : meta.funcHr;
      const effFuncEn = typeof meta.funcEn === 'function' ? meta.funcEn(params) : meta.funcEn;

      catalogDetails.push({
        id: meta.id,
        code: meta.code,
        tier: meta.tier,
        kind: effKind,
        nameHr: meta.nameHr,
        nameEn: meta.nameEn,
        funcHr: effFuncHr,
        funcEn: effFuncEn,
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

        const showCount = Math.min(qty, (meta.id === 'v_cradle_110' && activeUniqueCount <= 8) ? 2 : 1);
        for (let k = 0; k < showCount; k++) {
          active3DTools.push({
            toolId: meta.id,
            code: meta.code,
            nameHr: meta.nameHr,
            nameEn: meta.nameEn,
            kind: effKind,
            copyIdx: k,
            orderedQty: qty,
            subParts: tpl.subParts,
            assembly3D: tpl.assembly3D,
            anchorHole: tpl.anchorHole || [0, 0],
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
