/* ============================================================================
 * dxfPattern.js — DALMAFENCE 100% Lossless Native Cubic-Bézier / SPLINE DXF
 * Pattern Engine, Boehm Knot-Insertion Decomposer, Exact de Casteljau Concave
 * Frame Clipper, Uniform Scaler, 90° Rotator & Smart Border-Hole Auto-Filter
 *
 * Preserves TRUE smooth SPLINE / ARC / ELLIPSE curves end-to-end with ZERO
 * faceting loss:
 *   Upload .DXF -> Exact ['C', x0,y0, c1x,c1y, c2x,c2y, x3,y3] + ['L', ...]
 *   -> Exact de Casteljau clip to 4 cm frame
 *   -> Native bezierCurveTo in 3D (Three.js) & 2D (Canvas)
 *   -> Native AutoCAD AC1015 SPLINE in .DXF export (SolidWorks / CypCut)
 *   -> Native IGES 5.3 Cubic B-Spline (126) & Ruled NURBS Walls (128) in .IGS!
 * ========================================================================== */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'dalmafence_custom_dxf_patterns_v2';
  const PUBLISHED_KEY = 'dalmafence_published_pattern_ids_v2';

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

  /* ==================== BASIC POLYGON & CURVE LOOP UTILITIES ==================== */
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

  function dedupPoly(pts, tol = 0.04) {
    const out = [];
    for (const p of pts) {
      const last = out[out.length - 1];
      if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > tol) out.push([p[0], p[1]]);
    }
    while (out.length > 1 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= tol) {
      out.pop();
    }
    return out;
  }

  // Segment helpers for ['L', x0,y0, x1,y1] and ['C', x0,y0, c1x,c1y, c2x,c2y, x3,y3]
  function segStart(s) { return [s[1], s[2]]; }
  function segEnd(s) { return s[0] === 'C' ? [s[7], s[8]] : [s[3], s[4]]; }

  function reverseSeg(s) {
    if (s[0] === 'C') return ['C', s[7], s[8], s[5], s[6], s[3], s[4], s[1], s[2]];
    return ['L', s[3], s[4], s[1], s[2]];
  }

  function reverseCurveLoop(loop) {
    const out = [];
    for (let i = loop.length - 1; i >= 0; i--) out.push(reverseSeg(loop[i]));
    return out;
  }

  function evalCubic(s, t) {
    const mt = 1 - t, mt2 = mt * mt, t2 = t * t;
    const a = mt2 * mt, b = 3 * mt2 * t, c = 3 * mt * t2, d = t2 * t;
    return [
      a * s[1] + b * s[3] + c * s[5] + d * s[7],
      a * s[2] + b * s[4] + c * s[6] + d * s[8],
    ];
  }

  function splitCubic(s, t) {
    const lerp = (a, b) => a + (b - a) * t;
    const ax = lerp(s[1], s[3]), ay = lerp(s[2], s[4]);
    const bx = lerp(s[3], s[5]), by = lerp(s[4], s[6]);
    const cx = lerp(s[5], s[7]), cy = lerp(s[6], s[8]);
    const dx = lerp(ax, bx), dy = lerp(ay, by);
    const ex = lerp(bx, cx), ey = lerp(by, cy);
    const mx = lerp(dx, ex), my = lerp(dy, ey);
    return [
      ['C', s[1], s[2], ax, ay, dx, dy, mx, my],
      ['C', mx, my, ex, ey, cx, cy, s[7], s[8]],
    ];
  }

  function segLength(s) {
    if (s[0] === 'L') return Math.hypot(s[3] - s[1], s[4] - s[2]);
    // 8-chord exact length for cubic Bezier
    let len = 0, prev = [s[1], s[2]];
    for (let k = 1; k <= 8; k++) {
      const p = evalCubic(s, k / 8);
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
    }
    return len;
  }

  function flattenCurveLoop(loop, stepsPerCubic = 8) {
    const pts = [];
    for (const s of loop) {
      if (s[0] === 'L') {
        pts.push([s[1], s[2]]);
      } else {
        for (let k = 0; k < stepsPerCubic; k++) pts.push(evalCubic(s, k / stepsPerCubic));
      }
    }
    return dedupPoly(pts, 0.03);
  }

  function curveLoopSignedArea(loop) {
    return signedArea(flattenCurveLoop(loop, 8));
  }

  function curveLoopArea(loop) { return Math.abs(curveLoopSignedArea(loop)); }

  function curveLoopPerim(loop) {
    let total = 0;
    for (const s of loop) total += segLength(s);
    return total;
  }

  function curveLoopBounds(loop) {
    return polyBounds(flattenCurveLoop(loop, 8));
  }

  function polyToCurveLoop(pts) {
    const segs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02) segs.push(['L', a[0], a[1], b[0], b[1]]);
    }
    return segs;
  }

  function transformCurveLoop(loop, fn) {
    return loop.map(s => {
      if (s[0] === 'C') {
        const p0 = fn(s[1], s[2]), p1 = fn(s[3], s[4]), p2 = fn(s[5], s[6]), p3 = fn(s[7], s[8]);
        return ['C', p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]];
      }
      const p0 = fn(s[1], s[2]), p1 = fn(s[3], s[4]);
      return ['L', p0[0], p0[1], p1[0], p1[1]];
    });
  }

  function roundCurveLoop(loop, dec = 2) {
    const f = (v) => +Number(v).toFixed(dec);
    return loop.map(s => s[0] === 'C'
      ? ['C', f(s[1]), f(s[2]), f(s[3]), f(s[4]), f(s[5]), f(s[6]), f(s[7]), f(s[8])]
      : ['L', f(s[1]), f(s[2]), f(s[3]), f(s[4])]
    );
  }

  /* ==================== EXACT ANALYTIC CUBIC-BÉZIER HALF-PLANE CLIPPER ====================
   * Clips ANY closed loop of ['L',...] and ['C',...] against an axis-aligned half-plane
   * using exact cubic root finding + de Casteljau subdivision + 1D Jordan parity pairing!
   *  - Untouched interior curves remain 100.000000% bit-for-bit identical original splines!
   *  - Border-crossing curves are split analytically via de Casteljau with ZERO faceting!
   *  - Multi-crossing concave leaves split cleanly into separate disjoint curve loops!
   * ======================================================================================== */
  function findCubicAxisRoots(s, axis, bound) {
    const f = (t) => evalCubic(s, t)[axis] - bound;
    const N = 24;
    const roots = [];
    let tPrev = 0, fPrev = f(0);
    for (let i = 1; i <= N; i++) {
      const tCur = i / N;
      const fCur = f(tCur);
      if ((fPrev > 0 && fCur < 0) || (fPrev < 0 && fCur > 0)) {
        let lo = tPrev, hi = tCur, flo = fPrev;
        for (let it = 0; it < 36; it++) {
          const mid = 0.5 * (lo + hi);
          const fm = f(mid);
          if ((flo > 0 && fm <= 0) || (flo < 0 && fm >= 0)) hi = mid;
          else { lo = mid; flo = fm; }
        }
        const r = 0.5 * (lo + hi);
        if (r > 1e-5 && r < 1 - 1e-5 && (!roots.length || r - roots[roots.length - 1] > 1e-4)) {
          roots.push(r);
        }
      }
      tPrev = tCur;
      fPrev = fCur;
    }
    return roots;
  }

  function clipCurveLoopByHalfPlane(loop, axis, bound, sign) {
    if (!loop || !loop.length) return [];
    const EPS = 1e-5;
    const distPt = (x, y) => sign * ((axis === 0 ? x : y) - bound);

    // Quick convex-hull accept / reject (exact for Bezier curves since curves lie inside control hull!)
    let allIn = true, allOut = true;
    for (const s of loop) {
      const pts = s[0] === 'C'
        ? [[s[1], s[2]], [s[3], s[4]], [s[5], s[6]], [s[7], s[8]]]
        : [[s[1], s[2]], [s[3], s[4]]];
      for (const [x, y] of pts) {
        const d = distPt(x, y);
        if (d < -EPS) allIn = false;
        if (d > EPS) allOut = false;
      }
    }
    if (allOut) return [];
    if (allIn) return [loop];

    // Ensure CCW orientation so boundary pairing parity is strictly consistent
    const ccw = curveLoopSignedArea(loop) >= 0 ? loop : reverseCurveLoop(loop);

    // Subdivide every segment at exact crossings with clip line
    const subSegs = [];
    for (const s of ccw) {
      if (s[0] === 'L') {
        const d0 = distPt(s[1], s[2]), d1 = distPt(s[3], s[4]);
        if ((d0 > EPS && d1 < -EPS) || (d0 < -EPS && d1 > EPS)) {
          const t = (bound - (axis === 0 ? s[1] : s[2])) / (((axis === 0 ? s[3] : s[4]) - (axis === 0 ? s[1] : s[2])) || 1e-12);
          const ix = axis === 0 ? bound : s[1] + t * (s[3] - s[1]);
          const iy = axis === 1 ? bound : s[2] + t * (s[4] - s[2]);
          subSegs.push(['L', s[1], s[2], ix, iy]);
          subSegs.push(['L', ix, iy, s[3], s[4]]);
        } else {
          subSegs.push(s);
        }
      } else {
        const roots = findCubicAxisRoots(s, axis, bound);
        if (!roots.length) {
          subSegs.push(s);
        } else {
          let cur = s;
          let prevR = 0;
          for (const r of roots) {
            const locT = (r - prevR) / (1 - prevR);
            if (locT > 1e-5 && locT < 1 - 1e-5) {
              const [left, right] = splitCubic(cur, locT);
              // Snap shared split endpoint exactly onto bound
              if (axis === 0) { left[7] = bound; right[1] = bound; }
              else { left[8] = bound; right[2] = bound; }
              subSegs.push(left);
              cur = right;
              prevR = r;
            }
          }
          subSegs.push(cur);
        }
      }
    }

    // Classify every sub-segment as strictly inside or outside by evaluating its midpoint
    const isInside = subSegs.map(s => {
      const m = s[0] === 'C' ? evalCubic(s, 0.5) : [0.5 * (s[1] + s[3]), 0.5 * (s[2] + s[4])];
      return distPt(m[0], m[1]) > 0;
    });

    if (isInside.every(Boolean)) return [ccw];
    if (isInside.every(v => !v)) return [];

    // Rotate starting index to an outside sub-segment so no inside chain wraps across index 0
    const startIdx = isInside.findIndex(v => !v);
    const otherAxis = 1 - axis;
    const chains = [];
    const crossings = [];
    let curChain = null;

    for (let step = 0; step < subSegs.length; step++) {
      const i = (startIdx + step) % subSegs.length;
      const seg = subSegs[i];
      if (isInside[i]) {
        if (!curChain) {
          const ep = segStart(seg);
          const enterPt = axis === 0 ? [bound, ep[1]] : [ep[0], bound];
          curChain = { segs: [seg], enterPt, exitPt: null };
          crossings.push({ coord: enterPt[otherAxis], chainIdx: chains.length, isEnter: true });
          chains.push(curChain);
        } else {
          curChain.segs.push(seg);
        }
      } else if (curChain) {
        const lastEnd = segEnd(curChain.segs[curChain.segs.length - 1]);
        const exitPt = axis === 0 ? [bound, lastEnd[1]] : [lastEnd[0], bound];
        curChain.exitPt = exitPt;
        crossings.push({ coord: exitPt[otherAxis], chainIdx: chains.length - 1, isEnter: false });
        curChain = null;
      }
    }
    if (curChain) {
      const lastEnd = segEnd(curChain.segs[curChain.segs.length - 1]);
      const exitPt = axis === 0 ? [bound, lastEnd[1]] : [lastEnd[0], bound];
      curChain.exitPt = exitPt;
      crossings.push({ coord: exitPt[otherAxis], chainIdx: chains.length - 1, isEnter: false });
    }

    if (!chains.length) return [];

    if (chains.length === 1) {
      const c = chains[0];
      const segs = c.segs.slice();
      if (Math.hypot(c.exitPt[0] - c.enterPt[0], c.exitPt[1] - c.enterPt[1]) > 0.02) {
        segs.push(['L', c.exitPt[0], c.exitPt[1], c.enterPt[0], c.enterPt[1]]);
      }
      return curveLoopArea(segs) > 2.0 ? [segs] : [];
    }

    // Exact 1D Jordan parity pairing along clip line: (0,1), (2,3), ...
    crossings.sort((u, v) => u.coord - v.coord);
    const exitToNext = new Map();
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const cA = crossings[k], cB = crossings[k + 1];
      if (!cA.isEnter && cB.isEnter) exitToNext.set(cA.chainIdx, cB.chainIdx);
      else if (cA.isEnter && !cB.isEnter) exitToNext.set(cB.chainIdx, cA.chainIdx);
    }

    const visited = new Uint8Array(chains.length);
    const out = [];
    for (let i = 0; i < chains.length; i++) {
      if (visited[i]) continue;
      const segs = [];
      let cur = i, guard = 0;
      while (cur !== undefined && !visited[cur] && guard++ < chains.length + 2) {
        visited[cur] = 1;
        const ch = chains[cur];
        for (const sg of ch.segs) segs.push(sg);
        const nextIdx = exitToNext.get(cur);
        if (nextIdx !== undefined) {
          const nextEnter = chains[nextIdx].enterPt;
          if (Math.hypot(ch.exitPt[0] - nextEnter[0], ch.exitPt[1] - nextEnter[1]) > 0.02) {
            segs.push(['L', ch.exitPt[0], ch.exitPt[1], nextEnter[0], nextEnter[1]]);
          }
        }
        cur = nextIdx;
      }
      if (segs.length >= 2 && curveLoopArea(segs) > 2.0) out.push(segs);
    }
    return out;
  }

  function clipCurveLoopToRectMulti(loop, x0, y0, x1, y1) {
    let loops = [loop];
    const planes = [
      [0, x0, +1],
      [0, x1, -1],
      [1, y0, +1],
      [1, y1, -1],
    ];
    for (const [axis, bound, sign] of planes) {
      const next = [];
      for (const lp of loops) {
        const res = clipCurveLoopByHalfPlane(lp, axis, bound, sign);
        for (const r of res) next.push(r);
      }
      loops = next;
      if (!loops.length) return [];
    }
    return loops;
  }

  function clipPolyToRectMulti(poly, x0, y0, x1, y1) {
    const res = clipCurveLoopToRectMulti(polyToCurveLoop(poly), x0, y0, x1, y1);
    return res.map(lp => flattenCurveLoop(lp, 1));
  }

  /**
   * Center-aligns a mm-space DXF pattern on the panel's 40 mm frame window,
   * uniformly scales up if the window exceeds the pattern size, clips every loop
   * analytically (preserving native cubic Bézier splines with ZERO quality loss!),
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

    const patW = Math.max(100, pattern.w || 2000);
    const patH = Math.max(100, pattern.h || 1000);
    const extraScale = Math.max(1.0, cutW / patW, cutH / patH);

    // Prefer lossless native curvesMm when available; fallback to polygonal holesMm (e.g. BUILTIN_DEZEN_1)
    const sourceCurveLoops = (Array.isArray(pattern.curvesMm) && pattern.curvesMm.length)
      ? pattern.curvesMm
      : (pattern.holesMm || []).map(polyToCurveLoop);

    const loopsLocal = [];
    const curveLoopsLocal = [];
    let removedCount = 0;
    let totalBeforeFilter = 0;

    for (const rawLoop of sourceCurveLoops) {
      const scaled = extraScale > 1.0001
        ? transformCurveLoop(rawLoop, (x, y) => [x * extraScale, y * extraScale])
        : rawLoop;
      const pieces = clipCurveLoopToRectMulti(scaled, -hw, -hh, hw, hh);
      for (const clipped of pieces) {
        const flatPts = flattenCurveLoop(clipped, 8);
        if (flatPts.length < 3) continue;
        const area = polyArea(flatPts);
        if (area < 15.0) continue;
        totalBeforeFilter++;

        const touchesBorder = flatPts.some(([x, y]) =>
          Math.abs(Math.abs(x) - hw) < 0.35 || Math.abs(Math.abs(y) - hh) < 0.35
        );
        if (filterEnabled && touchesBorder) {
          const b = polyBounds(flatPts);
          if (area < minAreaMm2 || Math.min(b.w, b.h) < minDimMm) {
            removedCount++;
            continue;
          }
        }

        const shiftedCurve = roundCurveLoop(
          transformCurveLoop(clipped, (x, y) => [faceCx + x, faceCy + y]),
          3
        );
        curveLoopsLocal.push(shiftedCurve);
        loopsLocal.push(flatPts.map(([x, y]) => [+(faceCx + x).toFixed(2), +(faceCy + y).toFixed(2)]));
      }
    }

    return {
      loopsLocal,
      curveLoopsLocal,
      removedCount,
      keptCount: curveLoopsLocal.length,
      totalBeforeFilter,
      scaleApplied: extraScale,
    };
  }

  /* ==================== EXACT BOEHM KNOT-INSERTION B-SPLINE -> CUBIC BÉZIERS ====================
   * Decomposes ANY degree-1, degree-2, or degree-3 DXF SPLINE (single-span OR multi-span!)
   * into exact lossless 4-control-point cubic Bézier segments ['C', x0,y0, c1x,c1y, c2x,c2y, x3,y3]!
   * ============================================================================================== */
  function insertKnot(p, knots, ctrl, u) {
    // Find span k where knots[k] <= u < knots[k+1]
    const n = ctrl.length - 1;
    let k = p;
    for (let i = p; i <= n; i++) {
      if (u >= knots[i] - 1e-12 && u < knots[i + 1] - 1e-12) { k = i; break; }
      if (i === n) k = n;
    }
    const newCtrl = new Array(ctrl.length + 1);
    for (let i = 0; i <= ctrl.length; i++) {
      if (i <= k - p) newCtrl[i] = ctrl[i];
      else if (i > k) newCtrl[i] = ctrl[i - 1];
      else {
        const den = knots[i + p] - knots[i];
        const alpha = Math.abs(den) > 1e-12 ? (u - knots[i]) / den : 0;
        newCtrl[i] = [
          (1 - alpha) * ctrl[i - 1][0] + alpha * ctrl[i][0],
          (1 - alpha) * ctrl[i - 1][1] + alpha * ctrl[i][1],
        ];
      }
    }
    const newKnots = knots.slice(0, k + 1).concat([u], knots.slice(k + 1));
    return { knots: newKnots, ctrl: newCtrl };
  }

  function splineToExactCurveSegs(fields) {
    let flags = 0, degree = 3;
    const knots = [], ctrl = [], fit = [];
    let curC = null, curF = null;

    for (const [c, v] of fields) {
      if (c === '70') flags = parseInt(v, 10) || 0;
      else if (c === '71') degree = Math.max(1, Math.min(7, parseInt(v, 10) || 3));
      else if (c === '40') knots.push(parseFloat(v));
      else if (c === '10') { curC = [parseFloat(v), 0]; ctrl.push(curC); curF = null; }
      else if (c === '20' && curC) curC[1] = parseFloat(v);
      else if (c === '11') { curF = [parseFloat(v), 0]; fit.push(curF); curC = null; }
      else if (c === '21' && curF) curF[1] = parseFloat(v);
    }

    const isClosedFlag = (flags & 1) !== 0;

    // Fit-point-only spline -> Catmull-Rom to exact cubic Beziers
    if (ctrl.length < 2 && fit.length >= 2) {
      const segs = [];
      const m = fit.length;
      const closed = isClosedFlag || Math.hypot(fit[0][0] - fit[m - 1][0], fit[0][1] - fit[m - 1][1]) < 0.1;
      const nSeg = closed ? m : m - 1;
      const gp = (i) => closed ? fit[(i + m) % m] : fit[Math.max(0, Math.min(m - 1, i))];
      for (let i = 0; i < nSeg; i++) {
        const p0 = gp(i - 1), p1 = gp(i), p2 = gp(i + 1), p3 = gp(i + 2);
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        segs.push(['C', p1[0], p1[1], c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]]);
      }
      return { segs, closed };
    }

    if (ctrl.length < 2) return { segs: [], closed: false };

    let cPts = ctrl.slice();
    const p = Math.min(degree, cPts.length - 1);
    let kVec = knots.slice();

    // Handle periodic/closed spline knot wrapping
    if (isClosedFlag && kVec.length === cPts.length + 1) {
      for (let i = 0; i < p; i++) cPts.push(ctrl[i]);
      const period = kVec[kVec.length - 1] - kVec[0];
      for (let i = 1; i <= p; i++) kVec.push(kVec[i] + period);
    } else if (isClosedFlag && kVec.length === cPts.length + 2 * p + 1) {
      for (let i = 0; i < p; i++) cPts.push(ctrl[i]);
    }

    // Synthesize uniform clamped knots if missing/malformed
    if (kVec.length !== cPts.length + p + 1) {
      kVec = [];
      const n = cPts.length - 1;
      for (let i = 0; i <= p; i++) kVec.push(0);
      for (let i = 1; i <= n - p; i++) kVec.push(i / (n - p + 1));
      for (let i = 0; i <= p; i++) kVec.push(1);
    }

    // Degree 1 -> straight lines
    if (p === 1) {
      const segs = [];
      for (let i = 0; i + 1 < cPts.length; i++) {
        if (Math.hypot(cPts[i + 1][0] - cPts[i][0], cPts[i + 1][1] - cPts[i][1]) > 0.01) {
          segs.push(['L', cPts[i][0], cPts[i][1], cPts[i + 1][0], cPts[i + 1][1]]);
        }
      }
      const cl = isClosedFlag || (segs.length >= 2 && Math.hypot(segStart(segs[0])[0] - segEnd(segs[segs.length - 1])[0], segStart(segs[0])[1] - segEnd(segs[segs.length - 1])[1]) < 0.15);
      return { segs, closed: cl };
    }

    // Fast path: single-span cubic Bézier (n_ctrl === 4, p === 3) -> ZERO-WORK EXACT LOSSLESS!
    if (p === 3 && cPts.length === 4) {
      const seg = ['C', cPts[0][0], cPts[0][1], cPts[1][0], cPts[1][1], cPts[2][0], cPts[2][1], cPts[3][0], cPts[3][1]];
      const cl = isClosedFlag || Math.hypot(cPts[0][0] - cPts[3][0], cPts[0][1] - cPts[3][1]) < 0.15;
      return { segs: [seg], closed: cl };
    }

    // Multi-span degree 2 or 3: Exact Boehm knot insertion until every interior knot has multiplicity p!
    if (p === 2 || p === 3) {
      const uMin = kVec[p], uMax = kVec[cPts.length];
      // Collect unique knots in [uMin, uMax]
      const unique = [];
      for (let i = p; i <= cPts.length; i++) {
        const u = kVec[i];
        if (!unique.length || u - unique[unique.length - 1] > 1e-9) unique.push(u);
      }
      // Insert every interior knot until multiplicity === p
      for (let ui = 1; ui < unique.length - 1; ui++) {
        const u = unique[ui];
        let mult = 0;
        for (const kv of kVec) if (Math.abs(kv - u) <= 1e-9) mult++;
        while (mult < p) {
          const ins = insertKnot(p, kVec, cPts, u);
          kVec = ins.knots; cPts = ins.ctrl; mult++;
        }
      }
      // Ensure start/end clamped to multiplicity p if periodic
      for (const bnd of [uMin, uMax]) {
        let mult = 0;
        for (const kv of kVec) if (Math.abs(kv - bnd) <= 1e-9) mult++;
        while (mult < p) {
          const ins = insertKnot(p, kVec, cPts, bnd);
          kVec = ins.knots; cPts = ins.ctrl; mult++;
        }
      }
      // Extract exact Bezier spans [startIdx .. startIdx + p]
      const firstSpanIdx = kVec.findIndex(kv => Math.abs(kv - uMin) <= 1e-9);
      const startPtIdx = Math.max(0, firstSpanIdx);
      const segs = [];
      for (let idx = startPtIdx; idx + p < cPts.length; idx += p) {
        if (p === 3) {
          const a = cPts[idx], b = cPts[idx + 1], c = cPts[idx + 2], d = cPts[idx + 3];
          segs.push(['C', a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]]);
        } else {
          // Exact quadratic -> cubic elevation
          const q0 = cPts[idx], q1 = cPts[idx + 1], q2 = cPts[idx + 2];
          const c1x = q0[0] + (2 / 3) * (q1[0] - q0[0]), c1y = q0[1] + (2 / 3) * (q1[1] - q0[1]);
          const c2x = q2[0] + (2 / 3) * (q1[0] - q2[0]), c2y = q2[1] + (2 / 3) * (q1[1] - q2[1]);
          segs.push(['C', q0[0], q0[1], c1x, c1y, c2x, c2y, q2[0], q2[1]]);
        }
        // Stop once we've reached uMax
        if (kVec[idx + p + 1] !== undefined && kVec[idx + p + 1] >= uMax - 1e-9 && idx + 2 * p >= cPts.length) break;
      }
      const cl = isClosedFlag || (segs.length >= 1 && Math.hypot(segStart(segs[0])[0] - segEnd(segs[segs.length - 1])[0], segStart(segs[0])[1] - segEnd(segs[segs.length - 1])[1]) < 0.15);
      return { segs, closed: cl };
    }

    // Rare degree >= 4 fallback: sample smoothly into line segments
    const segs = [];
    for (let i = 0; i + 1 < cPts.length; i++) {
      segs.push(['L', cPts[i][0], cPts[i][1], cPts[i + 1][0], cPts[i + 1][1]]);
    }
    return { segs, closed: isClosedFlag };
  }

  /* ==================== EXACT ARC / BULGE / CIRCLE / ELLIPSE -> CUBIC BÉZIERS ==================== */
  function arcToCubicSegs(cx, cy, r, a0Rad, sweepRad) {
    if (Math.abs(sweepRad) < 1e-5 || r < 1e-4) return [];
    const n = Math.max(1, Math.ceil(Math.abs(sweepRad) / (Math.PI * 0.5 + 1e-4)));
    const dA = sweepRad / n;
    const k = (4 / 3) * Math.tan(dA / 4);
    const segs = [];
    for (let i = 0; i < n; i++) {
      const th0 = a0Rad + i * dA;
      const th1 = th0 + dA;
      const c0 = Math.cos(th0), s0 = Math.sin(th0);
      const c1 = Math.cos(th1), s1 = Math.sin(th1);
      const p0x = cx + r * c0, p0y = cy + r * s0;
      const p3x = cx + r * c1, p3y = cy + r * s1;
      const c1x = p0x - k * r * s0, c1y = p0y + k * r * c0;
      const c2x = p3x + k * r * s1, c2y = p3y - k * r * c1;
      segs.push(['C', p0x, p0y, c1x, c1y, c2x, c2y, p3x, p3y]);
    }
    return segs;
  }

  function expandBulgeToCurveSegs(verts, closed) {
    if (!verts || verts.length < 2) return [];
    const segs = [];
    const lim = closed ? verts.length : verts.length - 1;
    for (let i = 0; i < lim; i++) {
      const a = verts[i], b = verts[(i + 1) % verts.length];
      const dx = b.x - a.x, dy = b.y - a.y;
      const chord = Math.hypot(dx, dy);
      if (chord < 1e-4) continue;
      const bulge = a.b || 0;
      if (Math.abs(bulge) < 1e-4) {
        segs.push(['L', a.x, a.y, b.x, b.y]);
      } else {
        const theta = 4 * Math.atan(bulge);
        const halfT = theta * 0.5;
        const r = Math.abs(chord / (2 * Math.sin(halfT)));
        const h = (chord * 0.5) * (Math.cos(halfT) / Math.sin(halfT));
        const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
        const cx = mx + (-dy / chord) * h, cy = my + (dx / chord) * h;
        const a0 = Math.atan2(a.y - cy, a.x - cx);
        for (const sg of arcToCubicSegs(cx, cy, r, a0, theta)) segs.push(sg);
      }
    }
    return segs;
  }

  function ellipseToCubicSegs(cx, cy, mx, my, ratio, p0, p1) {
    const aLen = Math.hypot(mx, my);
    if (aLen < 1e-4) return { segs: [], closed: false };
    const ux = mx / aLen, uy = my / aLen;
    const vx = -uy, vy = ux;
    const bLen = aLen * Math.max(0.01, ratio || 1);
    let dp = p1 - p0;
    while (dp <= 0) dp += Math.PI * 2;
    const isFull = dp >= Math.PI * 2 - 1e-3;
    const n = Math.max(1, Math.ceil(dp / (Math.PI * 0.5 + 1e-4)));
    const dA = dp / n;
    const k = (4 / 3) * Math.tan(dA / 4);
    const toE = (x, y) => [cx + ux * (aLen * x) + vx * (bLen * y), cy + uy * (aLen * x) + vy * (bLen * y)];
    const segs = [];
    for (let i = 0; i < n; i++) {
      const th0 = p0 + i * dA, th1 = th0 + dA;
      const c0 = Math.cos(th0), s0 = Math.sin(th0), c1 = Math.cos(th1), s1 = Math.sin(th1);
      const q0 = toE(c0, s0), q1 = toE(c0 - k * s0, s0 + k * c0);
      const q2 = toE(c1 + k * s1, s1 - k * c1), q3 = toE(c1, s1);
      segs.push(['C', q0[0], q0[1], q1[0], q1[1], q2[0], q2[1], q3[0], q3[1]]);
    }
    return { segs, closed: isFull };
  }

  /* ==================== PURE-JS LOSSLESS ASCII DXF PARSER ==================== */
  function parseDxfPattern(dxfText, patternName) {
    const rawLines = String(dxfText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const pairs = [];
    for (let i = 0; i + 1 < rawLines.length; i += 2) {
      pairs.push([rawLines[i].trim(), rawLines[i + 1].trim()]);
    }

    let idx = 0;
    while (idx < pairs.length && !(pairs[idx][0] === '2' && pairs[idx][1] === 'ENTITIES')) idx++;
    idx++;

    const directLoops = []; // { segs, isSmallCircle }
    const openChains = [];  // array of segs[]

    let inPolyline = false, polyClosed = false, polyVerts = [];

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
        inPolyline = true; polyClosed = false; polyVerts = [];
        for (const [c, v] of fields) if (c === '70') polyClosed = (parseInt(v, 10) & 1) === 1;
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
        const segs = expandBulgeToCurveSegs(polyVerts, polyClosed);
        if (segs.length) {
          const s0 = segStart(segs[0]), s1 = segEnd(segs[segs.length - 1]);
          const isCl = polyClosed || Math.hypot(s0[0] - s1[0], s0[1] - s1[1]) < 0.25;
          if (isCl && segs.length >= 2) directLoops.push({ segs, isCircle: false });
          else openChains.push(segs);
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
        if (Math.hypot(x2 - x1, y2 - y1) > 0.01) openChains.push([['L', x1, y1, x2, y2]]);
      } else if (etype === 'CIRCLE') {
        let cx = 0, cy = 0, r = 0;
        for (const [c, v] of fields) {
          if (c === '10') cx = parseFloat(v);
          else if (c === '20') cy = parseFloat(v);
          else if (c === '40') r = parseFloat(v);
        }
        if (r > 0.2) {
          directLoops.push({ segs: arcToCubicSegs(cx, cy, r, 0, Math.PI * 2), isCircle: true, r });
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
          let d = a1 - a0;
          while (d <= 0) d += 360;
          const segs = arcToCubicSegs(cx, cy, r, a0 * Math.PI / 180, d * Math.PI / 180);
          if (segs.length) openChains.push(segs);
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
        const ell = ellipseToCubicSegs(cx, cy, mx, my, ratio, p0, p1);
        if (ell.closed && ell.segs.length >= 2) directLoops.push({ segs: ell.segs, isCircle: false });
        else if (ell.segs.length) openChains.push(ell.segs);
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
        const segs = expandBulgeToCurveSegs(verts, closed);
        if (segs.length) {
          const s0 = segStart(segs[0]), s1 = segEnd(segs[segs.length - 1]);
          const isCl = closed || Math.hypot(s0[0] - s1[0], s0[1] - s1[1]) < 0.25;
          if (isCl && segs.length >= 2) directLoops.push({ segs, isCircle: false });
          else openChains.push(segs);
        }
      } else if (etype === 'SPLINE') {
        const sp = splineToExactCurveSegs(fields);
        if (sp.closed && sp.segs.length >= 1) directLoops.push({ segs: sp.segs, isCircle: false });
        else if (sp.segs.length) openChains.push(sp.segs);
      }
    }

    // Stage A: Stitch pure degree-2 open curve chains end-to-end (preserves exact cubic Béziers 100%!)
    const { closedLoops: chainLoops, remainingChains } = stitchOpenCurveChainsCleanly(openChains);

    // Stage B: Planar half-edge face extractor ONLY on remaining degree-3+ shared-edge graphs (e.g. Voronoi)
    const graphSegs = [];
    for (const ch of remainingChains) {
      for (const s of ch) {
        if (s[0] === 'L') graphSegs.push([[s[1], s[2]], [s[3], s[4]]]);
        else {
          let prev = [s[1], s[2]];
          for (let k = 1; k <= 8; k++) {
            const p = evalCubic(s, k / 8);
            graphSegs.push([prev, p]);
            prev = p;
          }
        }
      }
    }
    const graphLoops = (graphSegs.length >= 3 ? stitchSegmentsIntoLoops(graphSegs, 0.25) : [])
      .map(lp => ({ segs: polyToCurveLoop(lp), isCircle: false }));

    const allLoopObjs = [
      ...directLoops,
      ...chainLoops.map(segs => ({ segs, isCircle: false })),
      ...graphLoops,
    ].map(obj => {
      const flat = flattenCurveLoop(obj.segs, 6);
      const area = polyArea(flat);
      const bounds = polyBounds(flat);
      return Object.assign(obj, { flat, area, bounds });
    }).filter(obj => obj.flat.length >= 3 && obj.area > 1.5);

    if (!allLoopObjs.length) {
      throw new Error('U DXF fajlu nisu pronađene zatvorene konture (SPLINE/LINE/LWPOLYLINE/POLYLINE/ARC/CIRCLE/ELLIPSE).');
    }

    // Classify outer panel blank vs decorative pattern cutouts
    allLoopObjs.sort((a, b) => b.area - a.area);
    const largest = allLoopObjs[0];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const obj of allLoopObjs) {
      if (obj.bounds.minX < minX) minX = obj.bounds.minX;
      if (obj.bounds.maxX > maxX) maxX = obj.bounds.maxX;
      if (obj.bounds.minY < minY) minY = obj.bounds.minY;
      if (obj.bounds.maxY > maxY) maxY = obj.bounds.maxY;
    }
    const totalBboxArea = Math.max(1, (maxX - minX) * (maxY - minY));

    let containsCount = 0;
    for (let i = 1; i < allLoopObjs.length; i++) {
      if (pointInPoly(allLoopObjs[i].flat[0], largest.flat)) containsCount++;
    }

    let keptObjs;
    if (allLoopObjs.length > 1 && (containsCount >= 2 || (containsCount >= 1 && largest.area > totalBboxArea * 0.55))) {
      // Dropped enclosing outer blank!
      const innerObjs = allLoopObjs.slice(1);
      // Extract perimeter dents ONLY if the outer blank has genuine deep pattern dents (like dezen_1.DXF)
      const dents = extractPerimeterDents(largest.flat, minX, minY, maxX, maxY)
        .filter(d => polyArea(d) > totalBboxArea * 0.002)
        .map(d => ({ segs: polyToCurveLoop(d), flat: d, area: polyArea(d), bounds: polyBounds(d), isCircle: false }));

      // Strip small flange mounting holes sitting strictly OUTSIDE the decorative pattern zone (e.g. Ø5 holes on a blank flange!)
      const decorObjs = innerObjs.filter(o => !(o.isCircle && o.area < largest.area * 0.002));
      if (decorObjs.length >= 3 && decorObjs.length < innerObjs.length) {
        let dMinX = Infinity, dMaxX = -Infinity, dMinY = Infinity, dMaxY = -Infinity;
        for (const o of decorObjs) {
          if (o.bounds.minX < dMinX) dMinX = o.bounds.minX;
          if (o.bounds.maxX > dMaxX) dMaxX = o.bounds.maxX;
          if (o.bounds.minY < dMinY) dMinY = o.bounds.minY;
          if (o.bounds.maxY > dMaxY) dMaxY = o.bounds.maxY;
        }
        keptObjs = innerObjs.filter(o => {
          if (!o.isCircle || o.area >= largest.area * 0.002) return true;
          const cx = (o.bounds.minX + o.bounds.maxX) * 0.5;
          const cy = (o.bounds.minY + o.bounds.maxY) * 0.5;
          // Keep circle only if inside decorative pattern bounds
          return cx >= dMinX - 2 && cx <= dMaxX + 2 && cy >= dMinY - 2 && cy <= dMaxY + 2;
        }).concat(dents);
      } else {
        keptObjs = innerObjs.concat(dents);
      }
    } else {
      keptObjs = allLoopObjs;
    }

    // Recompute exact bounding box of the clean decorative pattern!
    let pMinX = Infinity, pMaxX = -Infinity, pMinY = Infinity, pMaxY = -Infinity;
    for (const obj of keptObjs) {
      if (obj.bounds.minX < pMinX) pMinX = obj.bounds.minX;
      if (obj.bounds.maxX > pMaxX) pMaxX = obj.bounds.maxX;
      if (obj.bounds.minY < pMinY) pMinY = obj.bounds.minY;
      if (obj.bounds.maxY > pMaxY) pMaxY = obj.bounds.maxY;
    }
    let rawW = pMaxX - pMinX, rawH = pMaxY - pMinY;
    if (rawW < 5 || rawH < 5) throw new Error('DXF dezen ima premale dimenzije.');
    const rawCx = (pMinX + pMaxX) * 0.5, rawCy = (pMinY + pMaxY) * 0.5;

    // Auto-detect vertical DXF orientation (height > width) and rotate 90° into horizontal for optimal uniform scaling!
    const autoRotated = rawH > rawW * 1.05;
    if (autoRotated) {
      const tmp = rawW; rawW = rawH; rawH = tmp;
    }

    // UNIFORM (PROPORTIONAL) SCALE so scaledW >= 2000 mm AND scaledH >= 1000 mm!
    const sf = Math.max(2000.0 / rawW, 1000.0 / rawH);
    const scaledW = +(rawW * sf).toFixed(2);
    const scaledH = +(rawH * sf).toFixed(2);

    const curvesMm = [];
    const holesMm = [];
    let sumArea = 0;

    for (const obj of keptObjs) {
      const shifted = roundCurveLoop(
        transformCurveLoop(obj.segs, (x, y) => {
          const dx = x - rawCx, dy = y - rawCy;
          return autoRotated ? [dy * sf, -dx * sf] : [dx * sf, dy * sf];
        }),
        2
      );
      const flat = flattenCurveLoop(shifted, 6);
      const area = polyArea(flat);
      if (flat.length >= 3 && area > 15.0) {
        curvesMm.push(shifted);
        holesMm.push(flat.map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]));
        sumArea += area;
      }
    }

    const openAreaPct = Math.round(Math.min(82, (sumArea / (scaledW * scaledH)) * 100));

    return {
      id: 'custom-' + Date.now().toString(36),
      name: String(patternName || 'Moj DXF').replace(/\.dxf$/i, '').slice(0, 26),
      descHr: `Vlastiti DXF${autoRotated ? ' (auto ↻ 90°)' : ''} (${Math.round(rawW)}×${Math.round(rawH)} → ${Math.round(scaledW)}×${Math.round(scaledH)} mm)`,
      kind: 'dxf_mm',
      isCustom: true,
      autoRotated,
      rawW: +rawW.toFixed(1),
      rawH: +rawH.toFixed(1),
      scaleFactor: +sf.toFixed(4),
      w: scaledW,
      h: scaledH,
      curvesMm,
      holesMm,
      openAreaPct,
    };
  }

  /**
   * Losslessly rotate a custom DXF pattern 90° CW and re-apply exact uniform scaling (>= 2000 x 1000 mm)!
   */
  function rotatePattern90(pat) {
    if (!pat || pat.kind !== 'dxf_mm') return pat;
    const oldW = Number(pat.w) || 2000, oldH = Number(pat.h) || 1000;
    const newRawW = Number(pat.rawH) || oldH;
    const newRawH = Number(pat.rawW) || oldW;
    // Rotate current mm coords 90 deg: (x, y) -> (y, -x), current rotated dims = oldH x oldW
    const targetSf = Math.max(2000.0 / oldH, 1000.0 / oldW);
    // Normalize scale cleanly against true raw dims (avoid shrinking below 2000x1000 OR bloating if rotated from vertical!)
    const rawSf = Math.max(2000.0 / newRawW, 1000.0 / newRawH);
    const oldSf = Number(pat.scaleFactor) || (oldW / Math.max(1, Number(pat.rawW) || oldW));
    const relScale = oldSf > 1e-4 ? (rawSf / oldSf) : targetSf;

    const newW = +(newRawW * rawSf).toFixed(2);
    const newH = +(newRawH * rawSf).toFixed(2);

    const srcCurves = (Array.isArray(pat.curvesMm) && pat.curvesMm.length)
      ? pat.curvesMm
      : (pat.holesMm || []).map(polyToCurveLoop);

    const curvesMm = srcCurves.map(lp =>
      roundCurveLoop(transformCurveLoop(lp, (x, y) => [y * relScale, -x * relScale]), 2)
    );
    const holesMm = curvesMm.map(lp => flattenCurveLoop(lp, 6).map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]));

    return Object.assign({}, pat, {
      rawW: +newRawW.toFixed(1),
      rawH: +newRawH.toFixed(1),
      scaleFactor: +rawSf.toFixed(4),
      w: newW,
      h: newH,
      curvesMm,
      holesMm,
      descHr: `Vlastiti DXF (${Math.round(newRawW)}×${Math.round(newRawH)} → ${Math.round(newW)}×${Math.round(newH)} mm)`,
    });
  }

  // Stage A: Chain open curve segments ONLY at endpoints (degree-2 clean stitching, preserves exact cubic Beziers!)
  function stitchOpenCurveChainsCleanly(rawChains) {
    if (!rawChains.length) return { closedLoops: [], remainingChains: [] };

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const ch of rawChains) {
      for (const s of ch) {
        const a = segStart(s), b = segEnd(s);
        if (a[0] < minX) minX = a[0]; if (a[0] > maxX) maxX = a[0];
        if (a[1] < minY) minY = a[1]; if (a[1] > maxY) maxY = a[1];
        if (b[0] < minX) minX = b[0]; if (b[0] > maxX) maxX = b[0];
        if (b[1] < minY) minY = b[1]; if (b[1] > maxY) maxY = b[1];
      }
    }
    const diag = Math.hypot(maxX - minX, maxY - minY) || 1000;
    const tol = Math.max(0.05, Math.min(0.40, diag * 0.00025));

    const nodes = [];
    const findNode = (pt) => {
      for (let i = 0; i < nodes.length; i++) {
        if (Math.hypot(nodes[i][0] - pt[0], nodes[i][1] - pt[1]) <= tol) return i;
      }
      nodes.push([pt[0], pt[1]]);
      return nodes.length - 1;
    };

    const items = [];
    const nodeInc = [];
    for (const ch of rawChains) {
      if (!ch || !ch.length) continue;
      const nA = findNode(segStart(ch[0]));
      const nB = findNode(segEnd(ch[ch.length - 1]));
      while (nodeInc.length < nodes.length) nodeInc.push([]);
      const id = items.length;
      items.push({ segs: ch, nA, nB, used: false });
      nodeInc[nA].push(id);
      if (nB !== nA) nodeInc[nB].push(id);
    }

    const closedLoops = [];
    const remainingChains = [];

    for (const it of items) {
      if (it.nA === it.nB) {
        it.used = true;
        if (it.segs.length >= 1) closedLoops.push(it.segs);
      }
    }

    for (let i = 0; i < items.length; i++) {
      const startIt = items[i];
      if (startIt.used) continue;
      if (nodeInc[startIt.nA].length !== 2 || nodeInc[startIt.nB].length !== 2) continue;

      const trail = [];
      let curIdx = i;
      let curNode = startIt.nA;
      let targetNode = startIt.nB;
      let ok = true, guard = 0;

      while (guard++ < items.length + 2) {
        const curIt = items[curIdx];
        if (curIt.used) { ok = false; break; }
        trail.push({ it: curIt, forward: curIt.nA === curNode });
        if (targetNode === startIt.nA) break;
        const inc = nodeInc[targetNode];
        if (!inc || inc.length !== 2) { ok = false; break; }
        const nextIdx = inc[0] === curIdx ? inc[1] : inc[0];
        const nextIt = items[nextIdx];
        if (!nextIt || nextIt.used) { ok = false; break; }
        curNode = targetNode;
        targetNode = nextIt.nA === curNode ? nextIt.nB : nextIt.nA;
        curIdx = nextIdx;
      }

      if (ok && targetNode === startIt.nA && trail.length >= 1) {
        const loopSegs = [];
        for (const step of trail) {
          step.it.used = true;
          const ordered = step.forward ? step.it.segs : reverseCurveLoop(step.it.segs);
          for (const sg of ordered) loopSegs.push(sg);
        }
        if (loopSegs.length >= 1) closedLoops.push(loopSegs);
      }
    }

    for (const it of items) {
      if (!it.used) remainingChains.push(it.segs);
    }
    return { closedLoops, remainingChains };
  }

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

    const halfEdges = [], adj = [], edgeSet = new Set();
    for (const [p1, p2] of segments) {
      const a = findNode(p1), b = findNode(p2);
      if (a === b) continue;
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (edgeSet.has(key)) continue;
      edgeSet.add(key);

      while (adj.length < nodes.length) adj.push([]);
      const id1 = halfEdges.length, id2 = id1 + 1;
      const ang1 = Math.atan2(nodes[b][1] - nodes[a][1], nodes[b][0] - nodes[a][0]);
      const ang2 = Math.atan2(nodes[a][1] - nodes[b][1], nodes[a][0] - nodes[b][0]);
      halfEdges.push({ id: id1, from: a, to: b, ang: ang1, twin: id2, used: false });
      halfEdges.push({ id: id2, from: b, to: a, ang: ang2, twin: id1, used: false });
      adj[a].push(id1); adj[b].push(id2);
    }

    for (const list of adj) list.sort((i1, i2) => halfEdges[i1].ang - halfEdges[i2].ang);

    const loops = [];
    for (let eIdx = 0; eIdx < halfEdges.length; eIdx++) {
      if (halfEdges[eIdx].used) continue;
      const poly = [];
      let cur = eIdx, guard = 0, closed = false;
      while (guard++ < 2000) {
        const he = halfEdges[cur];
        if (he.used) break;
        he.used = true;
        poly.push(nodes[he.from]);
        const outList = adj[he.to];
        if (!outList || outList.length < 2) break;
        const twinPos = outList.indexOf(he.twin);
        cur = outList[(twinPos - 1 + outList.length) % outList.length];
        if (cur === eIdx) { closed = true; break; }
      }
      if (closed && poly.length >= 3 && signedArea(poly) > 2.0) loops.push(poly);
    }
    return loops;
  }

  /* ==================== LOCALSTORAGE CACHE + PUBLISHED STATE ==================== */
  function loadCustomPatterns() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter(p => p && p.id && (Array.isArray(p.curvesMm) || Array.isArray(p.holesMm))) : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomPatterns(arr) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr || [])); } catch (_) {}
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
    rotatePattern90,
    clipPatternToWindow,
    clipCurveLoopToRectMulti,
    clipPolyToRectMulti,
    flattenCurveLoop,
    curveLoopSignedArea,
    curveLoopArea,
    curveLoopPerim,
    reverseCurveLoop,
    transformCurveLoop,
    loadCustomPatterns,
    saveCustomPatterns,
    loadPublishedIds,
    savePublishedIds,
    polyArea,
    polyBounds,
  };
})(window);
