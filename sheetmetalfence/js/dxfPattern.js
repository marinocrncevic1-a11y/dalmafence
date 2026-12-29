/* ============================================================================
 * dxfPattern.js — DALMAFENCE CAD-Grade DXF Pattern Importer, Smooth NURBS
 * B-Spline / Arc / Polyline / Ellipse Evaluator, Uniform Scaler, Center-Aligner,
 * Exact Multi-Component Concave Rectangle Clipper & Smart Border-Hole Filter
 *
 * Supported DXF Entities (ASCII DXF R12 – 2024):
 *  - SPLINE (exact Cox-de Boor rational & non-rational B-Splines + fit-point fallback)
 *  - LWPOLYLINE (closed & open, exact arc bulges)
 *  - POLYLINE + VERTEX + SEQEND (classic R12/Corel/Illustrator curved polylines)
 *  - ARC, CIRCLE, ELLIPSE, LINE
 *
 * Rules enforced on every DXF pattern:
 *  1. Uniform (proportional) scale so width >= 2000 mm AND height >= 1000 mm
 *     (scales up uniformly if a panel opening is even larger).
 *  2. Exact midpoint alignment: pattern center (0,0) -> frame window center.
 *  3. Exact concave-safe multi-component Boolean clip to the 40 mm frame window
 *     (zero border bridges, zero double lines, zero overhangs).
 *  4. Smart auto-filter for tiny edge-clipped remnants along the 40 mm border:
 *     removes border-touching chips with area < minBorderAreaCm2 (default 18 cm2)
 *     OR min dimension < minBorderDimMm (default 25 mm).
 * ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dalmafence_custom_dxf_patterns_v1';
  const PUBLISHED_KEY = 'dalmafence_published_pattern_ids_v1';

  // Exact 50-void uniformly scaled (x1.041667 -> 2041.67 x 1000.0 mm) geometry from user's dezen_1.DXF
  const BUILTIN_DEZEN_1 = {
    id: 'dxf-1',
    name: 'Dezen 1 (DXF)',
    descHr: 'Geometrijski poligoni (stvarni DXF · 4 cm okvir)',
    kind: 'dxf_mm',
    rawW: 1960,
    rawH: 960,
    w: 2041.67,
    h: 1000.0,
    holesMm: [
      [[1020.83,197.92],[895.69,61.9],[837.36,156.09],[911.99,230.92],[1020.83,242.46]],
      [[1020.83,-56.82],[939.16,-9.31],[1020.83,53.11]],
      [[1020.83,-208.36],[843.93,-82.01],[891.55,-35.34],[1020.83,-160.07]],
      [[1020.83,-444.26],[881.41,-477.31],[1020.83,-372.02]],
      [[1020.83,328.43],[889.35,280.38],[859.84,365.07],[949.5,480.0],[1020.83,461.55]],
      [[653.69,-97.94],[947.76,-258.25],[679.74,-332.05]],
      [[920.28,-345.42],[778.35,-496.19],[737.89,-495.04],[713.74,-384.12]],
      [[869.88,500.0],[800.25,452.6],[637.22,492.33],[805.84,500.0]],
      [[654.75,-26.74],[665.23,123.57],[805.1,101.39],[833.88,17.27],[769.66,-78.51]],
      [[754.27,192.03],[440.26,200.95],[559.21,305.77],[791.44,271.92]],
      [[298.22,500.0],[460.54,489.45],[764.8,379.41],[689.73,357.44],[340.93,374.88],[260.71,500.0]],
      [[634.34,-413.3],[672.5,-494.32],[559.21,-475.84]],
      [[558.22,-144.1],[612.77,-274.67],[488.87,-186.17]],
      [[463.77,124.99],[600.3,137.08],[598.61,-1.36]],
      [[581.99,-375.49],[526.12,-438.88],[391.85,-342.15],[452.61,-232.97]],
      [[542.63,-80.45],[438.0,-155.45],[367.61,-87.54],[494.24,21.07]],
      [[356.96,-496.19],[366.93,-392.97],[468.54,-494.3]],
      [[443.32,300.38],[180.28,19.3],[123.94,185.87],[197.61,242.9],[384.12,297.96]],
      [[186.09,-22.66],[368.76,137.51],[428.72,81.07],[322.25,-71.94]],
      [[407.01,-200.28],[356.96,-288.75],[272.57,-197.51],[336.5,-133.4]],
      [[-18.01,-244.53],[21.18,-171.39],[238.19,-221.03],[322.25,-329.63],[184.35,-359.19]],
      [[188.72,-472.51],[191.72,-417.0],[309.51,-385.98],[298.94,-495.47]],
      [[291.42,-105.1],[244.13,-176.97],[103.25,-147.63],[176.31,-59.43]],
      [[272.57,338.97],[156.61,307.11],[225.39,438.4]],
      [[76.69,500.0],[168.13,489.52],[134.55,392.36],[51.86,500.0]],
      [[64.48,-136.18],[-57.14,-21.99],[51.94,153.0],[139.99,-7.63]],
      [[-11.08,-491.88],[-78.08,-282.24],[98.83,-411.11],[111.23,-462.17]],
      [[-137.67,500.0],[1.84,462.09],[101.97,330.04],[84.71,280.57],[-107.09,328.13],[-148.41,500.0]],
      [[28.11,236.97],[-86.01,22.94],[-145.96,251.64]],
      [[-95.72,-212.19],[-237.33,-173.99],[-258.68,-88.47],[-83.79,-65.2],[-19.68,-142.04]],
      [[-256.65,-461.1],[-127.92,-324.42],[-90.08,-495.47]],
      [[-238.62,-37.33],[-323.9,165.56],[-205.49,243.12],[-128.96,-32.86]],
      [[-481.27,-411.85],[-318.11,-263.29],[-145.96,-268.64],[-393.88,-453.76]],
      [[-336.39,500.0],[-217.55,482.71],[-233.22,340.87],[-344.33,414.01],[-357.36,500.0]],
      [[-433.76,200.95],[-399.27,374.88],[-259.26,256.14]],
      [[-300.82,-13.17],[-315.05,-102.54],[-405.84,0.11],[-363.45,109.79]],
      [[-577.72,-38.89],[-461.05,-46.78],[-330.77,-177.7],[-424.15,-241.65]],
      [[-584.25,19.3],[-468.2,168.09],[-399.31,140.0],[-471.77,36.05]],
      [[-425.93,500.0],[-416.8,446.31],[-544.23,395.68],[-707.71,381.26],[-707.04,468.74],[-451.93,500.0]],
      [[-640.43,-477.68],[-571.81,-420.72],[-436.23,-494.37]],
      [[-458.12,370.6],[-544.23,166.78],[-599.12,111.12],[-650.47,290.26]],
      [[-475.83,-269.63],[-582.04,-352.38],[-531.59,-207.04]],
      [[-572.56,-170.93],[-637.4,-329.63],[-688.2,-177.69],[-620.9,-106.76]],
      [[-822.27,-388.94],[-658.5,-411.35],[-701.7,-474.95],[-781.55,-480.65]],
      [[-978.06,216.13],[-754.93,248.64],[-675.48,68.12]],
      [[-975.41,146.04],[-713.09,-40.46],[-722.19,-124.47],[-824.06,-97.94]],
      [[-748.86,-175.08],[-751.44,-340.99],[-883.79,-296.31],[-828.26,-164.07]],
      [[-987.23,270.69],[-925.03,474.05],[-797.11,499.16],[-820.83,350.47]],
      [[-925.35,-368.5],[-855.3,-480.71],[-967.23,-455.5],[-999.46,-345.08]],
      [[-889.3,-173.45],[-996.98,-292.78],[-973.96,-7.63]],
    ],
  };

  /* ==================== BASIC 2D POLYGON UTILITIES ==================== */
  function signedArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
      a += x1 * y2 - x2 * y1;
    }
    return 0.5 * a;
  }

  function polyArea(pts) { return Math.abs(signedArea(pts)); }

  function polyBounds(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  function pointInPoly(pt, poly) {
    let inside = false;
    const [px, py] = pt;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  function dedupPoly(pts, tol = 0.05) {
    const out = [];
    for (const p of pts) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > tol) {
        out.push([p[0], p[1]]);
      }
    }
    while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= tol) {
      out.pop();
    }
    return out;
  }

  // Ramer-Douglas-Peucker simplification for open polyline or closed polygon
  function rdpOpen(pts, eps) {
    if (pts.length <= 2) return pts.slice();
    const a = pts[0], b = pts[pts.length - 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let maxD2 = -1, idx = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const px = pts[i][0] - a[0], py = pts[i][1] - a[1];
      let d2;
      if (len2 < 1e-12) {
        d2 = px * px + py * py;
      } else {
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2));
        const ex = px - t * dx, ey = py - t * dy;
        d2 = ex * ex + ey * ey;
      }
      if (d2 > maxD2) { maxD2 = d2; idx = i; }
    }
    if (maxD2 > eps * eps) {
      const left = rdpOpen(pts.slice(0, idx + 1), eps);
      const right = rdpOpen(pts.slice(idx), eps);
      return left.slice(0, -1).concat(right);
    }
    return [a, b];
  }

  function simplifyClosedPoly(pts, eps) {
    const clean = dedupPoly(pts, Math.max(0.02, eps * 0.2));
    if (clean.length <= 4) return clean;
    // Split at the two farthest vertices to avoid artificial seam kink
    let iFar = 0, maxD = -1;
    const p0 = clean[0];
    for (let i = 1; i < clean.length; i++) {
      const d = Math.hypot(clean[i][0] - p0[0], clean[i][1] - p0[1]);
      if (d > maxD) { maxD = d; iFar = i; }
    }
    if (iFar <= 1 || iFar >= clean.length - 1) {
      const simp = rdpOpen([...clean, clean[0]], eps);
      simp.pop();
      return simp.length >= 3 ? simp : clean;
    }
    const h1 = rdpOpen(clean.slice(0, iFar + 1), eps);
    const h2 = rdpOpen([...clean.slice(iFar), clean[0]], eps);
    const merged = h1.slice(0, -1).concat(h2.slice(0, -1));
    return merged.length >= 3 ? merged : clean;
  }

  /* ==================== EXACT CONCAVE MULTI-COMPONENT HALF-PLANE CLIPPER ====================
   * Splits ANY simple (even deeply concave!) polygon against an axis-aligned half-plane:
   *   - axis = 0 (X) or 1 (Y)
   *   - sign = +1 (keep coord >= bound) or -1 (keep coord <= bound)
   * Unlike Sutherland-Hodgman, when a concave leaf crosses the 4 cm frame edge multiple times,
   * this emits EVERY separate lobe as its own clean closed polygon with ZERO border bridges!
   * ========================================================================================== */
  function clipPolyByHalfPlane(poly, axis, bound, sign) {
    if (!poly || poly.length < 3) return [];
    const EPS = 1e-6;
    const dist = (p) => sign * (p[axis] - bound);

    // Quick accept / reject
    let allIn = true, anyIn = false;
    for (const p of poly) {
      const d = dist(p);
      if (d < -EPS) allIn = false;
      if (d > EPS) anyIn = true;
    }
    if (!anyIn) return [];
    if (allIn) return [poly];

    // Ensure CCW orientation so boundary pairing parity is strictly consistent
    const ccw = signedArea(poly) >= 0 ? poly.slice() : poly.slice().reverse();
    // Perturb vertices lying EXACTLY on the clip line by tiny epsilon into inside to prevent degenerate tangency
    const pts = ccw.map(p => {
      if (Math.abs(dist(p)) <= EPS) {
        const q = [p[0], p[1]];
        q[axis] = bound + sign * 1e-4;
        return q;
      }
      return p;
    });

    const n = pts.length;
    const insideFlags = pts.map(p => dist(p) > 0);
    const otherAxis = 1 - axis;

    // Walk polygon and extract every inside chain [enterPt, ...interiorVerts..., exitPt]
    // Find an outside vertex to start cleanly so no inside chain is split across index 0
    let startIdx = insideFlags.findIndex(f => !f);
    if (startIdx === -1) return [ccw];

    const chains = [];
    const crossings = []; // { coord, chainIdx, isEnter }

    let curChain = null;
    for (let step = 0; step < n; step++) {
      const i = (startIdx + step) % n;
      const j = (i + 1) % n;
      const a = pts[i], b = pts[j];
      const inA = insideFlags[i], inB = insideFlags[j];

      if (!inA && inB) {
        const t = (bound - a[axis]) / ((b[axis] - a[axis]) || 1e-12);
        const ip = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        ip[axis] = bound;
        const cIdx = chains.length;
        curChain = { pts: [ip, b], enterCoord: ip[otherAxis], exitCoord: 0, enterPt: ip, exitPt: null };
        chains.push(curChain);
        crossings.push({ coord: ip[otherAxis], chainIdx: cIdx, isEnter: true });
      } else if (inA && inB) {
        if (curChain) curChain.pts.push(b);
      } else if (inA && !inB) {
        const t = (bound - a[axis]) / ((b[axis] - a[axis]) || 1e-12);
        const ip = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        ip[axis] = bound;
        if (curChain) {
          curChain.pts.push(ip);
          curChain.exitCoord = ip[otherAxis];
          curChain.exitPt = ip;
          crossings.push({ coord: ip[otherAxis], chainIdx: chains.length - 1, isEnter: false });
          curChain = null;
        }
      }
    }

    if (!chains.length) return [];
    if (chains.length === 1) {
      const clean = dedupPoly(chains[0].pts, 0.05);
      return clean.length >= 3 && polyArea(clean) > 2.0 ? [clean] : [];
    }

    // Sort all 2k crossings along the clip line: consecutive pairs (0,1), (2,3), ... are true inside boundary spans!
    crossings.sort((u, v) => u.coord - v.coord);

    // Build exit -> next enter adjacency via sorted boundary pairs
    const exitToNextEnter = new Map();
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const cA = crossings[k], cB = crossings[k + 1];
      if (!cA.isEnter && cB.isEnter) exitToNextEnter.set(cA.chainIdx, cB.chainIdx);
      else if (cA.isEnter && !cB.isEnter) exitToNextEnter.set(cB.chainIdx, cA.chainIdx);
    }

    // Trace every disjoint closed component
    const visited = new Uint8Array(chains.length);
    const results = [];
    for (let i = 0; i < chains.length; i++) {
      if (visited[i]) continue;
      const loopPts = [];
      let cur = i;
      let guard = 0;
      while (cur !== undefined && !visited[cur] && guard++ < chains.length + 2) {
        visited[cur] = 1;
        for (const p of chains[cur].pts) loopPts.push(p);
        cur = exitToNextEnter.get(cur);
      }
      const clean = dedupPoly(loopPts, 0.05);
      if (clean.length >= 3 && polyArea(clean) > 2.0) {
        results.push(clean.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));
      }
    }
    return results;
  }

  function clipPolyToRectMulti(poly, x0, y0, x1, y1) {
    let polys = [poly];
    const planes = [
      [0, x0, +1],
      [0, x1, -1],
      [1, y0, +1],
      [1, y1, -1],
    ];
    for (const [axis, bound, sign] of planes) {
      const next = [];
      for (const p of polys) {
        const res = clipPolyByHalfPlane(p, axis, bound, sign);
        for (const r of res) next.push(r);
      }
      polys = next;
      if (!polys.length) return [];
    }
    return polys;
  }

  /**
   * Center-aligns a mm-space DXF pattern on the panel's 40 mm frame window,
   * uniformly scales up if the window exceeds the pattern size, clips every hole
   * cleanly (splitting concave border-crossing leaves into clean separate pieces!),
   * and applies the smart small-border-hole auto-filter!
   */
  function clipPatternToWindow(pattern, panelW, panelH, frameMargin, filterOpts) {
    const mx = Math.min(frameMargin, panelW * 0.15);
    const my = Math.min(frameMargin, panelH * 0.15);
    const cutW = Math.max(40, panelW - 2 * mx);
    const cutH = Math.max(40, panelH - 2 * my);
    const hw = cutW * 0.5, hh = cutH * 0.5;
    const faceCx = panelW * 0.5, faceCy = panelH * 0.5;

    const minAreaMm2 = Math.max(0, Number(filterOpts && filterOpts.minBorderAreaCm2 != null ? filterOpts.minBorderAreaCm2 : 18)) * 100.0;
    const minDimMm = Math.max(0, Number(filterOpts && filterOpts.minBorderDimMm != null ? filterOpts.minBorderDimMm : 25));
    const filterEnabled = !(filterOpts && filterOpts.enabled === false);

    // If panel window is larger than the >=2000x1000 pattern, scale up uniformly so it always covers!
    const patW = Math.max(100, pattern.w || 2000);
    const patH = Math.max(100, pattern.h || 1000);
    const extraScale = Math.max(1.0, cutW / patW, cutH / patH);

    const loopsLocal = [];
    let removedCount = 0;
    let totalBeforeFilter = 0;

    for (const rawHole of (pattern.holesMm || [])) {
      const scaled = extraScale > 1.0001
        ? rawHole.map(([x, y]) => [x * extraScale, y * extraScale])
        : rawHole;
      const pieces = clipPolyToRectMulti(scaled, -hw, -hh, hw, hh);
      for (const clipped of pieces) {
        if (clipped.length < 3) continue;
        const area = polyArea(clipped);
        if (area < 15.0) continue; // ignore numerical zero-area sliver
        totalBeforeFilter++;

        // Check if this hole touches the 40 mm frame border (created/clipped by the frame!)
        const touchesBorder = clipped.some(([x, y]) =>
          Math.abs(Math.abs(x) - hw) < 0.35 || Math.abs(Math.abs(y) - hh) < 0.35
        );
        if (filterEnabled && touchesBorder) {
          const b = polyBounds(clipped);
          if (area < minAreaMm2 || Math.min(b.w, b.h) < minDimMm) {
            removedCount++;
            continue;
          }
        }

        // Shift centered [-hw..+hw, -hh..+hh] into panel-face local [0..panelW, 0..panelH]
        loopsLocal.push(clipped.map(([x, y]) => [+(faceCx + x).toFixed(2), +(faceCy + y).toFixed(2)]));
      }
    }

    return {
      loopsLocal,
      removedCount,
      keptCount: loopsLocal.length,
      totalBeforeFilter,
      scaleApplied: extraScale,
    };
  }

  /* ==================== EXACT NURBS / B-SPLINE EVALUATOR (COX-DE BOOR) ==================== */
  function evalBSplinePoint(p, knots, ctrl, weights, u) {
    const n = ctrl.length - 1;
    // Find knot span k such that knots[k] <= u < knots[k+1]
    let k = p;
    if (u >= knots[n + 1] - 1e-10) {
      k = n;
      while (k > p && knots[k] >= knots[n + 1] - 1e-10) k--;
    } else {
      let lo = p, hi = n + 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (u < knots[mid]) hi = mid;
        else lo = mid;
      }
      k = lo;
    }

    // Cox-de Boor in homogeneous coordinates [w*x, w*y, w]
    const d = [];
    for (let j = 0; j <= p; j++) {
      const idx = Math.max(0, Math.min(n, k - p + j));
      const w = (weights && weights[idx] != null) ? weights[idx] : 1.0;
      d.push([ctrl[idx][0] * w, ctrl[idx][1] * w, w]);
    }
    for (let r = 1; r <= p; r++) {
      for (let j = p; j >= r; j--) {
        const leftIdx = k - p + j;
        const rightIdx = k + 1 + j - r;
        const den = knots[rightIdx] - knots[leftIdx];
        const alpha = Math.abs(den) > 1e-12 ? (u - knots[leftIdx]) / den : 0;
        const prev = d[j - 1], cur = d[j];
        d[j] = [
          (1 - alpha) * prev[0] + alpha * cur[0],
          (1 - alpha) * prev[1] + alpha * cur[1],
          (1 - alpha) * prev[2] + alpha * cur[2],
        ];
      }
    }
    const res = d[p];
    const w = Math.abs(res[2]) > 1e-12 ? res[2] : 1.0;
    return [res[0] / w, res[1] / w];
  }

  function sampleDxfSpline(fields) {
    let flags = 0;
    let degree = 3;
    const knots = [];
    const weights = [];
    const ctrl = [];
    const fit = [];
    let curC = null, curF = null;

    for (const [c, v] of fields) {
      if (c === '70') flags = parseInt(v, 10) || 0;
      else if (c === '71') degree = Math.max(1, Math.min(7, parseInt(v, 10) || 3));
      else if (c === '40') knots.push(parseFloat(v));
      else if (c === '41') weights.push(parseFloat(v));
      else if (c === '10') { curC = [parseFloat(v), 0]; ctrl.push(curC); curF = null; }
      else if (c === '20' && curC) curC[1] = parseFloat(v);
      else if (c === '11') { curF = [parseFloat(v), 0]; fit.push(curF); curC = null; }
      else if (c === '21' && curF) curF[1] = parseFloat(v);
    }

    const isClosedFlag = (flags & 1) !== 0;

    // Fallback: fit-point-only spline (Catmull-Rom smooth interpolation)
    if (ctrl.length < 2 && fit.length >= 2) {
      const pts = [];
      const m = fit.length;
      const closed = isClosedFlag || Math.hypot(fit[0][0] - fit[m - 1][0], fit[0][1] - fit[m - 1][1]) < 0.1;
      const segCount = closed ? m : m - 1;
      const getP = (idx) => closed ? fit[(idx + m) % m] : fit[Math.max(0, Math.min(m - 1, idx))];
      for (let i = 0; i < segCount; i++) {
        const p0 = getP(i - 1), p1 = getP(i), p2 = getP(i + 1), p3 = getP(i + 2);
        const steps = 6;
        for (let s = 0; s < steps; s++) {
          const t = s / steps, t2 = t * t, t3 = t2 * t;
          const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
          const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
          pts.push([x, y]);
        }
      }
      if (!closed) pts.push(fit[m - 1]);
      return { pts, closed };
    }

    if (ctrl.length < 2) return { pts: [], closed: false };

    let cPts = ctrl.slice();
    let wArr = weights.length === ctrl.length ? weights.slice() : null;
    const p = Math.min(degree, cPts.length - 1);

    // Handle periodic / closed DXF splines whose knot count = nCtrl + p + 1 OR nCtrl + 2*p + 1
    let kVec = knots.slice();
    if (isClosedFlag && kVec.length === cPts.length + 1) {
      // Unclamped periodic spline: wrap first p control points & extend knots
      for (let i = 0; i < p; i++) {
        cPts.push(ctrl[i]);
        if (wArr) wArr.push(weights[i]);
      }
      const period = kVec[kVec.length - 1] - kVec[0];
      for (let i = 1; i <= p; i++) {
        kVec.push(kVec[i] + period);
      }
    } else if (isClosedFlag && kVec.length === cPts.length + 2 * p + 1) {
      // SolidWorks / OpenCASCADE periodic spline: knots already include periodic wrap, wrap first p control points
      for (let i = 0; i < p; i++) {
        cPts.push(ctrl[i]);
        if (wArr) wArr.push(weights[i]);
      }
    }

    // Validate knot vector length = cPts.length + p + 1; synthesize clamped uniform knots if malformed
    if (kVec.length !== cPts.length + p + 1) {
      kVec = [];
      const n = cPts.length - 1;
      for (let i = 0; i <= p; i++) kVec.push(0);
      const interior = n - p;
      for (let i = 1; i <= interior; i++) kVec.push(i / (interior + 1));
      for (let i = 0; i <= p; i++) kVec.push(1);
    }

    const uMin = kVec[p];
    const uMax = kVec[cPts.length];
    if (!(uMax > uMin)) return { pts: cPts, closed: isClosedFlag };

    // Collect distinct active knot spans in [uMin, uMax] and evaluate smoothly per span!
    const spans = [uMin];
    for (let i = p + 1; i <= cPts.length; i++) {
      if (kVec[i] > spans[spans.length - 1] + 1e-9 && kVec[i] <= uMax + 1e-9) {
        spans.push(Math.min(uMax, kVec[i]));
      }
    }
    if (spans.length < 2) spans.push(uMax);

    const stepsPerSpan = Math.max(4, Math.min(10, Math.ceil(64 / spans.length)));
    const pts = [];
    for (let s = 0; s < spans.length - 1; s++) {
      const a = spans[s], b = spans[s + 1];
      const endK = (s === spans.length - 2) ? stepsPerSpan : stepsPerSpan - 1;
      for (let k = 0; k <= endK; k++) {
        const u = a + (b - a) * (k / stepsPerSpan);
        pts.push(evalBSplinePoint(p, kVec, cPts, wArr, u));
      }
    }

    const closed = isClosedFlag || (pts.length >= 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.2);
    return { pts, closed };
  }

  /* ==================== BULGE / ARC / ELLIPSE SAMPLERS ==================== */
  function expandBulgePolyline(verts, closed) {
    if (!verts || verts.length < 2) return [];
    const pts = [];
    const lim = closed ? verts.length : verts.length - 1;
    for (let k = 0; k < lim; k++) {
      const a = verts[k], b = verts[(k + 1) % verts.length];
      if (k === 0) pts.push([a.x, a.y]);
      const bulge = a.b || 0;
      if (Math.abs(bulge) < 1e-4) {
        pts.push([b.x, b.y]);
        continue;
      }
      const dx = b.x - a.x, dy = b.y - a.y;
      const chord = Math.hypot(dx, dy);
      if (chord < 1e-5) continue;
      const theta = 4 * Math.atan(bulge);
      const halfT = theta * 0.5;
      const r = Math.abs(chord / (2 * Math.sin(halfT)));
      const cotHalf = Math.cos(halfT) / Math.sin(halfT);
      const h = (chord * 0.5) * cotHalf;
      const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
      const nx = -dy / chord, ny = dx / chord;
      const cx = mx + nx * h, cy = my + ny * h;
      const a0 = Math.atan2(a.y - cy, a.x - cx);
      const steps = Math.max(4, Math.min(28, Math.ceil(Math.abs(theta) / 0.18)));
      for (let s = 1; s <= steps; s++) {
        if (s === steps) pts.push([b.x, b.y]);
        else {
          const ang = a0 + theta * (s / steps);
          pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
        }
      }
    }
    return pts;
  }

  function sampleArcChain(cx, cy, r, a0Deg, a1Deg) {
    let d = a1Deg - a0Deg;
    while (d <= 0) d += 360;
    const n = Math.max(6, Math.min(36, Math.ceil(d / 10)));
    const pts = [];
    for (let k = 0; k <= n; k++) {
      const a = (a0Deg + d * (k / n)) * (Math.PI / 180);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  function sampleEllipse(cx, cy, mx, my, ratio, p0, p1) {
    const aLen = Math.hypot(mx, my);
    if (aLen < 1e-4) return { pts: [], closed: false };
    const ux = mx / aLen, uy = my / aLen;
    const vx = -uy, vy = ux;
    const bLen = aLen * Math.max(0.01, ratio || 1);
    let dp = p1 - p0;
    while (dp <= 0) dp += Math.PI * 2;
    const isFull = dp >= Math.PI * 2 - 1e-3;
    const steps = Math.max(12, Math.min(48, Math.ceil(dp / 0.16)));
    const pts = [];
    for (let k = 0; k <= (isFull ? steps - 1 : steps); k++) {
      const t = p0 + dp * (k / steps);
      const cs = Math.cos(t), sn = Math.sin(t);
      pts.push([cx + ux * (aLen * cs) + vx * (bLen * sn), cy + uy * (aLen * cs) + vy * (bLen * sn)]);
    }
    return { pts, closed: isFull };
  }

  /* ==================== PURE-JS CAD-GRADE ASCII DXF PARSER ==================== */
  function parseDxfPattern(dxfText, patternName) {
    const rawLines = String(dxfText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const pairs = [];
    for (let i = 0; i + 1 < rawLines.length; i += 2) {
      pairs.push([rawLines[i].trim(), rawLines[i + 1].trim()]);
    }

    // Locate ENTITIES section
    let idx = 0;
    while (idx < pairs.length && !(pairs[idx][0] === '2' && pairs[idx][1] === 'ENTITIES')) idx++;
    idx++;

    const directLoops = []; // already-closed contours (preserved intact, never mangled!)
    const openChains = [];  // ordered point chains (open SPLINE, ARC, open LWPOLYLINE, LINE)

    // Classic R12 POLYLINE state machine
    let inPolyline = false;
    let polyClosed = false;
    let polyVerts = [];

    while (idx < pairs.length) {
      const [code, val] = pairs[idx];
      if (code === '0' && val === 'ENDSEC') break;
      if (code !== '0') { idx++; continue; }

      const etype = val;
      idx++;
      const fields = [];
      while (idx < pairs.length && pairs[idx][0] !== '0') {
        fields.push(pairs[idx]);
        idx++;
      }

      if (etype === 'POLYLINE') {
        inPolyline = true;
        polyClosed = false;
        polyVerts = [];
        for (const [c, v] of fields) {
          if (c === '70') polyClosed = (parseInt(v, 10) & 1) === 1;
        }
        continue;
      } else if (etype === 'VERTEX' && inPolyline) {
        let x = 0, y = 0, b = 0;
        for (const [c, v] of fields) {
          if (c === '10') x = parseFloat(v);
          else if (c === '20') y = parseFloat(v);
          else if (c === '42') b = parseFloat(v);
        }
        polyVerts.push({ x, y, b });
        continue;
      } else if (etype === 'SEQEND' && inPolyline) {
        inPolyline = false;
        if (polyVerts.length >= 2) {
          const pts = expandBulgePolyline(polyVerts, polyClosed);
          const isCl = polyClosed || (pts.length >= 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.25);
          if (isCl && pts.length >= 3) directLoops.push(dedupPoly(pts, 0.04));
          else if (pts.length >= 2) openChains.push(pts);
        }
        polyVerts = [];
        continue;
      }

      if (etype === 'LINE') {
        let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
        for (const [c, v] of fields) {
          if (c === '10') x1 = parseFloat(v);
          else if (c === '20') y1 = parseFloat(v);
          else if (c === '11') x2 = parseFloat(v);
          else if (c === '21') y2 = parseFloat(v);
        }
        if (Math.hypot(x2 - x1, y2 - y1) > 0.02) openChains.push([[x1, y1], [x2, y2]]);
      } else if (etype === 'CIRCLE') {
        let cx = 0, cy = 0, r = 0;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '40') r = parseFloat(v);
        }
        if (r > 0.3) {
          const pts = [];
          const n = 28;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2;
            pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
          }
          directLoops.push(pts);
        }
      } else if (etype === 'ARC') {
        let cx = 0, cy = 0, r = 0, a0 = 0, a1 = 0;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '40') r = parseFloat(v);
          else if (c === '50') a0 = parseFloat(v);
          else if (c === '51') a1 = parseFloat(v);
        }
        if (r > 0.1) {
          const pts = sampleArcChain(cx, cy, r, a0, a1);
          if (pts.length >= 2) openChains.push(pts);
        }
      } else if (etype === 'ELLIPSE') {
        let cx = 0, cy = 0, mx = 1, my = 0, ratio = 1, p0 = 0, p1 = Math.PI * 2;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '11') mx = parseFloat(v);
          else if (c === '21') my = parseFloat(v);
          else if (c === '40') ratio = parseFloat(v);
          else if (c === '41') p0 = parseFloat(v);
          else if (c === '42') p1 = parseFloat(v);
        }
        const ell = sampleEllipse(cx, cy, mx, my, ratio, p0, p1);
        if (ell.closed && ell.pts.length >= 3) directLoops.push(dedupPoly(ell.pts, 0.04));
        else if (ell.pts.length >= 2) openChains.push(ell.pts);
      } else if (etype === 'LWPOLYLINE') {
        let closed = false;
        const verts = [];
        let curV = null;
        for (const [c, v] of fields) {
          if (c === '70') closed = (parseInt(v, 10) & 1) === 1;
          else if (c === '10') { curV = { x: parseFloat(v), y: 0, b: 0 }; verts.push(curV); }
          else if (c === '20' && curV) curV.y = parseFloat(v);
          else if (c === '42' && curV) curV.b = parseFloat(v);
        }
        if (verts.length >= 2) {
          const pts = expandBulgePolyline(verts, closed);
          const isCl = closed || (pts.length >= 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.25);
          if (isCl && pts.length >= 3) directLoops.push(dedupPoly(pts, 0.04));
          else if (pts.length >= 2) openChains.push(pts);
        }
      } else if (etype === 'SPLINE') {
        const sp = sampleDxfSpline(fields);
        if (sp.closed && sp.pts.length >= 3) directLoops.push(dedupPoly(sp.pts, 0.04));
        else if (sp.pts.length >= 2) openChains.push(sp.pts);
      }
    }

    // Two-stage clean topology stitching on open chains:
    //  Stage A: Stitch pure degree-2 open curve chains end-to-end (preserves smooth curves 100%!)
    //  Stage B: Run planar half-edge face extractor ONLY on remaining degree-3+ shared-edge graphs (e.g. Voronoi)
    const { closedLoops: chainLoops, remainingChains } = stitchOpenChainsCleanly(openChains);
    const graphSegs = [];
    for (const ch of remainingChains) {
      for (let k = 0; k + 1 < ch.length; k++) {
        if (Math.hypot(ch[k + 1][0] - ch[k][0], ch[k + 1][1] - ch[k][1]) > 0.05) {
          graphSegs.push([ch[k], ch[k + 1]]);
        }
      }
    }
    const graphLoops = graphSegs.length >= 3 ? stitchSegmentsIntoLoops(graphSegs, 0.25) : [];

    const allPolys = [...directLoops, ...chainLoops, ...graphLoops]
      .map(lp => dedupPoly(lp, 0.04))
      .filter(lp => lp.length >= 3 && polyArea(lp) > 2.0);

    if (!allPolys.length) {
      throw new Error('U DXF fajlu nisu pronađene zatvorene konture (LINE/LWPOLYLINE/POLYLINE/ARC/CIRCLE/SPLINE/ELLIPSE).');
    }

    // Overall bounding box & midpoint of the entire raw DXF pattern
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const lp of allPolys) {
      for (const [x, y] of lp) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    const rawW = maxX - minX, rawH = maxY - minY;
    if (rawW < 5 || rawH < 5) throw new Error('DXF dezen ima premale dimenzije.');
    const rawCx = (minX + maxX) * 0.5, rawCy = (minY + maxY) * 0.5;

    // Classify outer frame vs cutout holes:
    // If the largest polygon encloses other polygons (or covers >= 60% of bbox AND contains >= 1 hole), drop it as outer frame!
    allPolys.sort((a, b) => polyArea(b) - polyArea(a));
    const largest = allPolys[0];
    const largestArea = polyArea(largest);
    let containsCount = 0;
    for (let i = 1; i < allPolys.length; i++) {
      if (pointInPoly(allPolys[i][0], largest)) containsCount++;
    }
    let holePolys;
    if (allPolys.length > 1 && (containsCount >= 2 || (containsCount >= 1 && largestArea > rawW * rawH * 0.55))) {
      const dents = extractPerimeterDents(largest, minX, minY, maxX, maxY);
      holePolys = [...allPolys.slice(1), ...dents];
    } else {
      holePolys = allPolys;
    }

    // UNIFORM (PROPORTIONAL) SCALE so scaledW >= 2000 mm AND scaledH >= 1000 mm!
    const sf = Math.max(2000.0 / rawW, 1000.0 / rawH);
    const scaledW = +(rawW * sf).toFixed(2);
    const scaledH = +(rawH * sf).toFixed(2);

    // Center at (0,0), scale uniformly, and simplify with tight 0.35 mm chord tolerance (silky smooth + compact KV payload!)
    const holesMm = [];
    let sumArea = 0;
    for (const lp of holePolys) {
      const scaled = lp.map(([x, y]) => [(x - rawCx) * sf, (y - rawCy) * sf]);
      const simp = simplifyClosedPoly(scaled, 0.35);
      if (simp.length >= 3 && polyArea(simp) > 15.0) {
        const rounded = simp.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]);
        holesMm.push(rounded);
        sumArea += polyArea(rounded);
      }
    }

    const openAreaPct = Math.round(Math.min(82, (sumArea / (scaledW * scaledH)) * 100));

    return {
      id: 'custom-' + Date.now().toString(36),
      name: String(patternName || 'Moj DXF').replace(/\.dxf$/i, '').slice(0, 26),
      descHr: `Vlastiti DXF (${Math.round(rawW)}×${Math.round(rawH)} → ${Math.round(scaledW)}×${Math.round(scaledH)} mm)`,
      kind: 'dxf_mm',
      isCustom: true,
      rawW: +rawW.toFixed(1),
      rawH: +rawH.toFixed(1),
      scaleFactor: +sf.toFixed(4),
      w: scaledW,
      h: scaledH,
      holesMm,
      openAreaPct,
    };
  }

  // Stage A: Chain open curves ONLY at endpoints (degree-2 clean stitching, never fuses interior curve points!)
  function stitchOpenChainsCleanly(rawChains) {
    if (!rawChains.length) return { closedLoops: [], remainingChains: [] };

    // Estimate adaptive endpoint tolerance from bounding box
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const ch of rawChains) {
      for (const [x, y] of ch) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    const diag = Math.hypot(maxX - minX, maxY - minY) || 1000;
    const tol = Math.max(0.05, Math.min(0.45, diag * 0.00025));

    const nodes = [];
    const findNode = (pt) => {
      for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]) <= tol) return i;
      }
      nodes.push([pt[0], pt[1]]);
      return nodes.length - 1;
    };

    const items = [];
    const nodeInc = []; // array of chain indices meeting each endpoint node
    for (let i = 0; i < rawChains.length; i++) {
      const ch = rawChains[i];
      if (!ch || ch.length < 2) continue;
      const nA = findNode(ch[0]);
      const nB = findNode(ch[ch.length - 1]);
      while (nodeInc.length < nodes.length) nodeInc.push([]);
      const id = items.length;
      items.push({ pts: ch, nA, nB, used: false });
      nodeInc[nA].push(id);
      if (nB !== nA) nodeInc[nB].push(id);
    }

    const closedLoops = [];
    const remainingChains = [];

    // 1. Self-closed single chains
    for (const it of items) {
      if (it.nA === it.nB) {
        it.used = true;
        if (it.pts.length >= 3) closedLoops.push(it.pts);
      }
    }

    // 2. Trace pure degree-2 closed loops (every curved leaf built from multiple open SPLINEs/ARCs!)
    for (let i = 0; i < items.length; i++) {
      const startIt = items[i];
      if (startIt.used) continue;
      // Only start clean degree-2 chaining if both endpoints have degree <= 2
      if (nodeInc[startIt.nA].length !== 2 || nodeInc[startIt.nB].length !== 2) continue;

      const trail = [];
      let curIt = startIt;
      let curNode = startIt.nA;
      let targetNode = startIt.nB;
      let ok = true;
      let guard = 0;

      while (guard++ < items.length + 2) {
        if (curIt.used) { ok = false; break; }
        trail.push({ it: curIt, forward: curIt.nA === curNode });
        if (targetNode === startIt.nA) break;
        const inc = nodeInc[targetNode];
        if (!inc || inc.length !== 2) { ok = false; break; }
        const nextIdx = inc[0] === items.indexOf(curIt) ? inc[1] : inc[0];
        const nextIt = items[nextIdx];
        if (!nextIt || nextIt.used) { ok = false; break; }
        curNode = targetNode;
        targetNode = nextIt.nA === curNode ? nextIt.nB : nextIt.nA;
        curIt = nextIt;
      }

      if (ok && targetNode === startIt.nA && trail.length >= 1) {
        const loopPts = [];
        for (const step of trail) {
          step.it.used = true;
          const pts = step.forward ? step.it.pts : step.it.pts.slice().reverse();
          for (let k = (loopPts.length ? 1 : 0); k < pts.length; k++) loopPts.push(pts[k]);
        }
        if (loopPts.length >= 3) closedLoops.push(loopPts);
      }
    }

    for (const it of items) {
      if (!it.used) remainingChains.push(it.pts);
    }
    return { closedLoops, remainingChains };
  }

  // Extract inward perimeter dents when an outer DXF contour has notches along the bounding box edges
  function extractPerimeterDents(outerPoly, minX, minY, maxX, maxY) {
    const tol = Math.max(1.0, Math.min(maxX - minX, maxY - minY) * 0.005);
    const onBox = (p) =>
      Math.abs(p[0] - minX) < tol || Math.abs(p[0] - maxX) < tol ||
      Math.abs(p[1] - minY) < tol || Math.abs(p[1] - maxY) < tol;

    const n = outerPoly.length;
    const isB = outerPoly.map(onBox);
    if (isB.every(Boolean)) return [];

    const dents = [];
    const visited = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (isB[i] || visited[i]) continue;
      let start = i;
      while (!isB[start]) {
        start = (start - 1 + n) % n;
        if (start === i) return [];
      }
      const chain = [outerPoly[start]];
      let cur = (start + 1) % n;
      while (!isB[cur] && cur !== start) {
        visited[cur] = 1;
        chain.push(outerPoly[cur]);
        cur = (cur + 1) % n;
      }
      chain.push(outerPoly[cur]);
      if (chain.length >= 3) {
        const p0 = chain[0], p1 = chain[chain.length - 1];
        const sameEdge =
          (Math.abs(p0[0] - minX) < tol && Math.abs(p1[0] - minX) < tol) ||
          (Math.abs(p0[0] - maxX) < tol && Math.abs(p1[0] - maxX) < tol) ||
          (Math.abs(p0[1] - minY) < tol && Math.abs(p1[1] - minY) < tol) ||
          (Math.abs(p0[1] - maxY) < tol && Math.abs(p1[1] - maxY) < tol);
        if (!sameEdge) {
          const cx = (Math.abs(p0[0] - minX) < tol || Math.abs(p1[0] - minX) < tol) ? minX : maxX;
          const cy = (Math.abs(p0[1] - minY) < tol || Math.abs(p1[1] - minY) < tol) ? minY : maxY;
          chain.push([cx, cy]);
        }
        if (polyArea(chain) > 20.0) dents.push(chain);
      }
    }
    return dents;
  }

  // Stage B: Planar half-edge cycle extractor (for shared-edge Voronoi/mesh graphs like dezen_1.DXF)
  function stitchSegmentsIntoLoops(segments, tol) {
    if (!segments.length) return [];
    const nodes = [];
    const findNode = (pt) => {
      for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]) <= tol) return i;
      }
      nodes.push([pt[0], pt[1]]);
      return nodes.length - 1;
    };

    const halfEdges = [];
    const adj = [];
    const edgeSet = new Set();

    for (const [p1, p2] of segments) {
      const a = findNode(p1), b = findNode(p2);
      if (a === b) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);

      while (adj.length < nodes.length) adj.push([]);
      const id1 = halfEdges.length;
      const id2 = id1 + 1;
      const ang1 = Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]);
      const ang2 = Math.atan2(nodes[a][1] - nodes[b][1], nodes[a][0] - nodes[b][0]);
      halfEdges.push({ id: id1, from: a, to: b, ang: ang1, twin: id2, used: false });
      halfEdges.push({ id: id2, from: b, to: a, ang: ang2, twin: id1, used: false });
      adj[a].push(id1);
      adj[b].push(id2);
    }

    for (const list of adj) {
      list.sort((i1, i2) => halfEdges[i1].ang - halfEdges[i2].ang);
    }

    const loops = [];
    for (let eIdx = 0; eIdx < halfEdges.length; eIdx++) {
      if (halfEdges[eIdx].used) continue;
      const poly = [];
      let cur = eIdx;
      let guard = 0;
      let closed = false;
      while (guard++ < 2000) {
        const he = halfEdges[cur];
        if (he.used) break;
        he.used = true;
        poly.push(nodes[he.from]);
        const outList = adj[he.to];
        if (!outList || outList.length < 2) break;
        const twinPos = outList.indexOf(he.twin);
        const nextIdx = outList[(twinPos - 1 + outList.length) % outList.length];
        cur = nextIdx;
        if (cur === eIdx) { closed = true; break; }
      }
      if (closed && poly.length >= 3) {
        if (signedArea(poly) > 2.0) loops.push(poly);
      }
    }
    return loops;
  }

  /* ==================== LOCALSTORAGE CACHE + PUBLISHED STATE ==================== */
  function loadCustomPatterns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(p => p && p.id && Array.isArray(p.holesMm)) : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomPatterns(arr) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr || []));
    } catch (_) {}
  }

  function loadPublishedIds() {
    try {
      const raw = localStorage.getItem(PUBLISHED_KEY);
      if (!raw) return null;
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.map(String) : null;
    } catch (_) {
      return null;
    }
  }

  function savePublishedIds(ids) {
    try {
      if (ids === null || ids === undefined) localStorage.removeItem(PUBLISHED_KEY);
      else localStorage.setItem(PUBLISHED_KEY, JSON.stringify(Array.from(new Set(ids.map(String)))));
    } catch (_) {}
  }

  global.SMF = global.SMF || {};
  global.SMF.DxfPattern = {
    BUILTIN_DEZEN_1,
    parseDxfPattern,
    clipPatternToWindow,
    clipPolyToRectMulti,
    loadCustomPatterns,
    saveCustomPatterns,
    loadPublishedIds,
    savePublishedIds,
    polyArea,
    polyBounds,
  };
})(window);
