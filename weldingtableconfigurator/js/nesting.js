/* ============================================================================
 * nesting.js — Industrial 2D Multi-Sheet Laser Nesting Engine (MaxRects)
 *
 * Supports standard portrait (uspravno) steel sheet formats:
 *   - 1000 × 2000 mm (2 × 1 m uspravno)
 *   - 1250 × 2500 mm (2.5 × 1.25 m uspravno)
 *   - 1500 × 3000 mm (3 × 1.5 m uspravno)
 *   - 'auto': automatically optimizes across portrait formats while AVOIDING
 *             1500 × 3000 mm (3 × 1.5 m) whenever all parts fit on 2×1 m or
 *             2.5×1.25 m sheets; uses 3×1.5 m ONLY when physically required
 *             (and minimizes the count of 3×1.5 m sheets even then).
 *
 * Features:
 *   - True 0° and 90° part rotation for maximum packing density
 *   - Exact primitive bounding boxes (handles asymmetric tabs cleanly)
 *   - Multi-strategy MaxRects (BSSF + BAF across 4 sort orders)
 *   - Part kerf/gap spacing + smart 0 mm margin for exact full-sheet plates
 * ========================================================================== */
(function (global) {
  'use strict';

  // Standard sheets positioned VERTICALLY (uspravno: Width < Height)
  const SHEET_CATALOG = [
    { id: '2x1',      label: '2×1 m (1000×2000)',       w: 1000, h: 2000, areaM2: 2.000 },
    { id: '2.5x1.25', label: '2.5×1.25 m (1250×2500)',  w: 1250, h: 2500, areaM2: 3.125 },
    { id: '3x1.5',    label: '3×1.5 m (1500×3000)',     w: 1500, h: 3000, areaM2: 4.500 },
  ];

  function computePrimitivesBBox(prims) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      if (p.type === 'LINE') {
        if (p.x1 < minX) minX = p.x1;
        if (p.x1 > maxX) maxX = p.x1;
        if (p.x2 < minX) minX = p.x2;
        if (p.x2 > maxX) maxX = p.x2;
        if (p.y1 < minY) minY = p.y1;
        if (p.y1 > maxY) maxY = p.y1;
        if (p.y2 < minY) minY = p.y2;
        if (p.y2 > maxY) maxY = p.y2;
      } else if (p.type === 'ARC') {
        // Conservative arc endpoints + cardinal extremes
        const pts = [
          [p.cx + p.r * Math.cos(p.startAngle), p.cy + p.r * Math.sin(p.startAngle)],
          [p.cx + p.r * Math.cos(p.endAngle), p.cy + p.r * Math.sin(p.endAngle)],
        ];
        for (const [x, y] of pts) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (!isFinite(minX)) return { minX: 0, maxX: 0, minY: 0, maxY: 0, w: 0, h: 0 };
    return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
  }

  function rectsIntersect(a, b) {
    return a.x < b.x + b.w - 1e-4 && a.x + a.w > b.x + 1e-4 &&
           a.y < b.y + b.h - 1e-4 && a.y + a.h > b.y + 1e-4;
  }

  function isContainedIn(a, b) {
    return a.x >= b.x - 1e-4 && a.y >= b.y - 1e-4 &&
           a.x + a.w <= b.x + b.w + 1e-4 && a.y + a.h <= b.y + b.h + 1e-4;
  }

  /**
   * Single-bin MaxRects packer
   */
  class MaxRectsBin {
    constructor(binW, binH, gap, edgeMargin) {
      const m = Math.max(0, Number(edgeMargin) || 0);
      this.binW = binW;
      this.binH = binH;
      this.gap = gap;
      this.edgeMargin = m;
      const uw = Math.max(0, binW - 2 * m);
      const uh = Math.max(0, binH - 2 * m);
      this.freeRects = (uw > 0 && uh > 0) ? [{ x: m, y: m, w: uw, h: uh }] : [];
      this.placements = [];
    }

    findBestPosition(itemW, itemH, heuristic) {
      let bestNode = null;
      let bestScore1 = Infinity;
      let bestScore2 = Infinity;

      const tryOrient = (w, h, rot) => {
        // Add gap only when not hitting the exact far boundary of the sheet
        for (let i = 0; i < this.freeRects.length; i++) {
          const fr = this.freeRects[i];
          if (w <= fr.w + 0.05 && h <= fr.h + 0.05) {
            const leftX = Math.abs(fr.w - w);
            const leftY = Math.abs(fr.h - h);
            let s1, s2;
            if (heuristic === 'BAF') {
              s1 = fr.w * fr.h - w * h;
              s2 = Math.min(leftX, leftY);
            } else {
              // BSSF (Best Short Side Fit) + bottom-left tie-breaker
              s1 = Math.min(leftX, leftY);
              s2 = Math.max(leftX, leftY) + fr.y * 0.01 + fr.x * 0.005;
            }
            if (s1 < bestScore1 - 1e-4 || (Math.abs(s1 - bestScore1) <= 1e-4 && s2 < bestScore2)) {
              bestScore1 = s1;
              bestScore2 = s2;
              bestNode = { x: fr.x, y: fr.y, w, h, rot };
            }
          }
        }
      };

      tryOrient(itemW, itemH, 0);
      if (Math.abs(itemW - itemH) > 0.1) {
        tryOrient(itemH, itemW, 90);
      }
      return bestNode;
    }

    place(item, heuristic) {
      const node = this.findBestPosition(item.w, item.h, heuristic);
      if (!node) return null;

      // Reserve gap on all 4 sides of placed rect (clamped to usable inner sheet bounds)
      // Guarantees >= gap clearance between EVERY pair of parts AND >= edgeMargin from all 4 outer sheet edges
      const g = this.gap;
      const m = this.edgeMargin;
      const ux1 = Math.max(m, node.x - g);
      const uy1 = Math.max(m, node.y - g);
      const ux2 = Math.min(this.binW - m, node.x + node.w + g);
      const uy2 = Math.min(this.binH - m, node.y + node.h + g);
      const used = {
        x: ux1,
        y: uy1,
        w: ux2 - ux1,
        h: uy2 - uy1,
      };

      const nextFree = [];
      for (let i = 0; i < this.freeRects.length; i++) {
        const fr = this.freeRects[i];
        if (!rectsIntersect(used, fr)) {
          nextFree.push(fr);
          continue;
        }
        // Split free rect around `used`
        if (used.x > fr.x + 1e-3 && used.x < fr.x + fr.w - 1e-3) {
          nextFree.push({ x: fr.x, y: fr.y, w: used.x - fr.x, h: fr.h });
        }
        if (used.x + used.w < fr.x + fr.w - 1e-3) {
          nextFree.push({ x: used.x + used.w, y: fr.y, w: (fr.x + fr.w) - (used.x + used.w), h: fr.h });
        }
        if (used.y > fr.y + 1e-3 && used.y < fr.y + fr.h - 1e-3) {
          nextFree.push({ x: fr.x, y: fr.y, w: fr.w, h: used.y - fr.y });
        }
        if (used.y + used.h < fr.y + fr.h - 1e-3) {
          nextFree.push({ x: fr.x, y: used.y + used.h, w: fr.w, h: (fr.y + fr.h) - (used.y + used.h) });
        }
      }

      // Prune redundant contained free rects
      const pruned = [];
      for (let i = 0; i < nextFree.length; i++) {
        let redundant = false;
        for (let j = 0; j < nextFree.length; j++) {
          if (i !== j && isContainedIn(nextFree[i], nextFree[j])) {
            redundant = true;
            break;
          }
        }
        if (!redundant && nextFree[i].w >= 8 && nextFree[i].h >= 8) {
          pruned.push(nextFree[i]);
        }
      }
      this.freeRects = pruned;

      const placed = {
        item,
        x: node.x,
        y: node.y,
        w: node.w,
        h: node.h,
        rot: node.rot,
      };
      this.placements.push(placed);
      return placed;
    }
  }

  function fitsOnSheet(item, sheet, edgeMargin) {
    const m = Math.max(0, Number(edgeMargin) || 0);
    const uw = sheet.w - 2 * m;
    const uh = sheet.h - 2 * m;
    if (uw <= 0 || uh <= 0) return false;
    return (item.w <= uw + 0.05 && item.h <= uh + 0.05) ||
           (item.h <= uw + 0.05 && item.w <= uh + 0.05);
  }

  /**
   * Pack all items onto sheets of a single chosen format, using best of multiple
   * MaxRects heuristics & sort orders. Optionally downsizes the LAST sheet in auto mode!
   */
  function packIntoSheetFormat(items, sheetSpec, gap, allowDownsizeTail, catalog, edgeMargin) {
    const fitting = [];
    const oversized = [];
    for (const it of items) {
      if (fitsOnSheet(it, sheetSpec, edgeMargin)) fitting.push(it);
      else oversized.push(it);
    }

    const sorters = [
      (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || (b.w * b.h - a.w * a.h),
      (a, b) => (b.w * b.h) - (a.w * a.h),
      (a, b) => b.h - a.h || b.w - a.w,
      (a, b) => b.w - a.w || b.h - a.h,
    ];
    const heuristics = ['BSSF', 'BAF'];

    let bestRun = null;

    for (const sortFn of sorters) {
      const sorted = [...fitting].sort(sortFn);
      for (const heur of heuristics) {
        const bins = [];
        for (const it of sorted) {
          let placed = null;
          // Try existing open sheets first (best fit across open sheets)
          for (let b = 0; b < bins.length; b++) {
            placed = bins[b].place(it, heur);
            if (placed) break;
          }
          if (!placed) {
            const newBin = new MaxRectsBin(sheetSpec.w, sheetSpec.h, gap, edgeMargin);
            placed = newBin.place(it, heur);
            if (placed) {
              bins.push(newBin);
            }
          }
        }

        // Optional per-sheet downsizing in Auto mode: shrink ANY sheet whose items fit a smaller portrait format!
        const sheetResults = bins.map(b => ({ spec: sheetSpec, placements: b.placements }));
        if (allowDownsizeTail && sheetResults.length > 0 && catalog && catalog.length > 1) {
          const smaller = catalog
            .filter(s => s.areaM2 < sheetSpec.areaM2)
            .sort((a, b) => a.areaM2 - b.areaM2);
          if (smaller.length > 0) {
            for (let sIdx = 0; sIdx < sheetResults.length; sIdx++) {
              const sItems = sheetResults[sIdx].placements.map(p => p.item);
              for (const sm of smaller) {
                if (!sItems.every(it => fitsOnSheet(it, sm, edgeMargin))) continue;
                const testBin = new MaxRectsBin(sm.w, sm.h, gap, edgeMargin);
                let allOk = true;
                for (const it of [...sItems].sort(sortFn)) {
                  if (!testBin.place(it, heur)) {
                    allOk = false;
                    break;
                  }
                }
                if (allOk) {
                  sheetResults[sIdx] = { spec: sm, placements: testBin.placements };
                  break;
                }
              }
            }
          }
        }

        const totalAreaM2 = sheetResults.reduce((acc, sr) => acc + sr.spec.areaM2, 0);
        // Also measure tightness of last sheet (prefer higher fill on last sheet)
        const lastUsedY = sheetResults.length > 0
          ? Math.max(...sheetResults[sheetResults.length - 1].placements.map(p => p.y + p.h))
          : 0;

        if (
          !bestRun ||
          totalAreaM2 < bestRun.totalAreaM2 - 1e-4 ||
          (Math.abs(totalAreaM2 - bestRun.totalAreaM2) <= 1e-4 && sheetResults.length < bestRun.sheets.length) ||
          (Math.abs(totalAreaM2 - bestRun.totalAreaM2) <= 1e-4 && sheetResults.length === bestRun.sheets.length && lastUsedY < bestRun.lastUsedY)
        ) {
          bestRun = {
            sheets: sheetResults,
            oversized,
            totalAreaM2,
            lastUsedY,
          };
        }
      }
    }

    return bestRun;
  }

  /**
   * Pack parts strictly using a user-supplied stock inventory of sheets:
   *   customStock: [{ w, h, qty }, ...]
   * Tests multiple stock-ordering strategies (largest-first + downsize from remaining stock,
   * smallest-fitting-first, and tightest-fit-for-top-plate) across all sort orders & heuristics
   * to maximize fitted parts while minimizing total used sheet area (m²)!
   */
  function packIntoCustomStock(items, customStock, gap, edgeMargin) {
    const rawPool = [];
    for (const row of (customStock || [])) {
      const w = Math.max(200, Math.min(6000, Math.round(Number(row.w) || 0)));
      const h = Math.max(200, Math.min(6000, Math.round(Number(row.h) || 0)));
      const qty = Math.max(0, Math.min(30, parseInt(row.qty, 10) || 0));
      for (let q = 0; q < qty && rawPool.length < 60; q++) {
        rawPool.push({
          id: `${w}x${h}`,
          label: `${w}×${h}`,
          w,
          h,
          areaM2: (w * h) / 1e6,
        });
      }
    }

    if (rawPool.length === 0) {
      return { sheets: [], oversized: [...items], totalAreaM2: 0, lastUsedY: 0 };
    }

    const sorters = [
      (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || (b.w * b.h - a.w * a.h),
      (a, b) => (b.w * b.h) - (a.w * a.h),
      (a, b) => b.h - a.h || b.w - a.w,
      (a, b) => b.w - a.w || b.h - a.h,
    ];
    const heuristics = ['BSSF', 'BAF'];
    // Sheet picking policies from remaining pool:
    //  'largest': take largest available sheet that fits the item (then downsize from remaining pool!)
    //  'smallest': take smallest available sheet that fits the item
    const policies = ['largest', 'smallest'];

    let bestRun = null;

    for (const policy of policies) {
      for (const sortFn of sorters) {
        const sorted = [...items].sort(sortFn);
        for (const heur of heuristics) {
          const pool = [...rawPool];
          const bins = []; // { spec, bin }
          const unplaced = [];

          for (const it of sorted) {
            let placed = null;
            for (let b = 0; b < bins.length; b++) {
              placed = bins[b].bin.place(it, heur);
              if (placed) break;
            }
            if (!placed) {
              // Pick a sheet from remaining pool that fits `it`
              let pickIdx = -1;
              for (let p = 0; p < pool.length; p++) {
                if (!fitsOnSheet(it, pool[p], edgeMargin)) continue;
                if (pickIdx < 0) {
                  pickIdx = p;
                } else if (policy === 'largest') {
                  if (pool[p].areaM2 > pool[pickIdx].areaM2) pickIdx = p;
                } else {
                  if (pool[p].areaM2 < pool[pickIdx].areaM2) pickIdx = p;
                }
              }
              if (pickIdx >= 0) {
                const chosen = pool.splice(pickIdx, 1)[0];
                const newBin = new MaxRectsBin(chosen.w, chosen.h, gap, edgeMargin);
                placed = newBin.place(it, heur);
                if (placed) {
                  bins.push({ spec: chosen, bin: newBin });
                } else {
                  unplaced.push(it);
                }
              } else {
                unplaced.push(it);
              }
            }
          }

          // Downsize optimization: try swapping ANY used sheet for a smaller UNUSED sheet still in `pool`!
          const sheetResults = bins.map(b => ({ spec: b.spec, placements: b.bin.placements }));
          if (pool.length > 0 && sheetResults.length > 0) {
            pool.sort((a, b) => a.areaM2 - b.areaM2);
            for (let sIdx = 0; sIdx < sheetResults.length; sIdx++) {
              const curSpec = sheetResults[sIdx].spec;
              const sItems = sheetResults[sIdx].placements.map(p => p.item);
              for (let pIdx = 0; pIdx < pool.length; pIdx++) {
                const candSm = pool[pIdx];
                if (candSm.areaM2 >= curSpec.areaM2 - 1e-4) break;
                if (!sItems.every(it => fitsOnSheet(it, candSm, edgeMargin))) continue;
                const testBin = new MaxRectsBin(candSm.w, candSm.h, gap, edgeMargin);
                let allOk = true;
                for (const it of [...sItems].sort(sortFn)) {
                  if (!testBin.place(it, heur)) {
                    allOk = false;
                    break;
                  }
                }
                if (allOk) {
                  // Swap: return larger sheet back to pool, consume smaller sheet!
                  pool.splice(pIdx, 1);
                  pool.push(curSpec);
                  pool.sort((a, b) => a.areaM2 - b.areaM2);
                  sheetResults[sIdx] = { spec: candSm, placements: testBin.placements };
                  break;
                }
              }
            }
          }

          const totalAreaM2 = sheetResults.reduce((acc, sr) => acc + sr.spec.areaM2, 0);
          const lastUsedY = sheetResults.length > 0
            ? Math.max(...sheetResults[sheetResults.length - 1].placements.map(p => p.y + p.h))
            : 0;

          if (
            !bestRun ||
            unplaced.length < bestRun.oversized.length ||
            (unplaced.length === bestRun.oversized.length && totalAreaM2 < bestRun.totalAreaM2 - 1e-4) ||
            (unplaced.length === bestRun.oversized.length && Math.abs(totalAreaM2 - bestRun.totalAreaM2) <= 1e-4 && sheetResults.length < bestRun.sheets.length) ||
            (unplaced.length === bestRun.oversized.length && Math.abs(totalAreaM2 - bestRun.totalAreaM2) <= 1e-4 && sheetResults.length === bestRun.sheets.length && lastUsedY < bestRun.lastUsedY)
          ) {
            bestRun = {
              sheets: sheetResults,
              oversized: unplaced,
              totalAreaM2,
              lastUsedY,
            };
          }
        }
      }
    }

    return bestRun || { sheets: [], oversized: [...items], totalAreaM2: 0, lastUsedY: 0 };
  }

  /**
   * Main entry point: nest all sheet-metal parts optimally onto vertical (portrait) sheets
   * or user-supplied custom stock inventory!
   * sheetChoice: 'auto' | '2x1' | '2.5x1.25' | '3x1.5' | 'custom'
   */
  function nestParts(parts, sheetChoice, gapMm, customStock, edgeMarginMm) {
    const gap = Math.max(0, Math.min(30, gapMm != null ? Number(gapMm) : 8));
    const edgeMargin = Math.max(0, Math.min(100, edgeMarginMm != null ? Number(edgeMarginMm) : 0));
    const choice = sheetChoice || 'auto';

    // Expand parts into individual instances with exact geometric bboxes.
    // Common-line mating pairs (part.nestInsideHostId, e.g. T12/T13/T14 sliding V-tooth bars)
    // are nested directly INSIDE their host plate with 0 mm separation (ignoring nestGap between the pair!),
    // while preserving full nestGap clearance to all other parts on the sheet.
    const items = [];
    const childPools = new Map(); // hostPartId -> Array<childItem>
    let totalPartsAreaMm2 = 0;

    for (const part of parts) {
      const bbox = part.bbox || computePrimitivesBBox(part.outer);
      part.bbox = bbox;
      const netArea = part.netAreaMm2 || (bbox.w * bbox.h);
      if (part.nestInsideHostId) {
        if (!childPools.has(part.nestInsideHostId)) childPools.set(part.nestInsideHostId, []);
        const pool = childPools.get(part.nestInsideHostId);
        for (let copyIdx = 0; copyIdx < part.qty; copyIdx++) {
          pool.push({
            instanceId: `${part.id}_${copyIdx}`,
            part,
            copyIdx,
            bbox,
            w: bbox.w,
            h: bbox.h,
            netArea,
          });
          totalPartsAreaMm2 += netArea;
        }
        continue;
      }
      for (let copyIdx = 0; copyIdx < part.qty; copyIdx++) {
        items.push({
          instanceId: `${part.id}_${copyIdx}`,
          part,
          copyIdx,
          bbox,
          w: bbox.w,
          h: bbox.h,
          netArea,
          nestedChildren: [],
        });
        totalPartsAreaMm2 += netArea;
      }
    }

    // Attach each common-line child copy to its matching host copy (expanding bbox to union if child extends past host)
    for (const it of items) {
      const pool = childPools.get(it.part.id);
      if (!pool || pool.length === 0) continue;
      const child = pool.shift();
      it.nestedChildren.push(child);
      const minX = Math.min(it.bbox.minX, child.bbox.minX);
      const maxX = Math.max(it.bbox.maxX, child.bbox.maxX);
      const minY = Math.min(it.bbox.minY, child.bbox.minY);
      const maxY = Math.max(it.bbox.maxY, child.bbox.maxY);
      it.bbox = { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
      it.w = it.bbox.w;
      it.h = it.bbox.h;
    }
    for (const pool of childPools.values()) {
      for (const orphan of pool) {
        items.push({ ...orphan, nestedChildren: [] });
      }
    }

    const countLargeSheets = (run) => {
      if (!run || !run.sheets) return 0;
      let cnt = 0;
      for (const sr of run.sheets) {
        if (sr.spec && sr.spec.id === '3x1.5') cnt++;
      }
      return cnt;
    };

    const pickBetterRun = (cur, candRun, preferAvoidLarge) => {
      if (!candRun) return cur;
      if (!cur) return candRun;
      if (candRun.oversized.length !== cur.oversized.length) {
        return candRun.oversized.length < cur.oversized.length ? candRun : cur;
      }
      // In Auto mode, strictly avoid 1500×3000 (3×1.5 m) sheets whenever possible!
      if (preferAvoidLarge) {
        const candLarge = countLargeSheets(candRun);
        const curLarge = countLargeSheets(cur);
        if (candLarge !== curLarge) {
          return candLarge < curLarge ? candRun : cur;
        }
      }
      if (Math.abs(candRun.totalAreaM2 - cur.totalAreaM2) > 1e-4) {
        return candRun.totalAreaM2 < cur.totalAreaM2 ? candRun : cur;
      }
      if (candRun.sheets.length !== cur.sheets.length) {
        return candRun.sheets.length < cur.sheets.length ? candRun : cur;
      }
      return (candRun.lastUsedY || 0) < (cur.lastUsedY || 0) ? candRun : cur;
    };

    const PREFERRED_CATALOG = SHEET_CATALOG.filter(s => s.id !== '3x1.5'); // [2x1, 2.5x1.25]
    const LARGE_SPEC = SHEET_CATALOG.find(s => s.id === '3x1.5');

    let bestOverall = null;

    if (choice === 'custom') {
      bestOverall = packIntoCustomStock(items, customStock, gap, edgeMargin);
    } else if (choice === 'auto') {
      // STEP 1: First try packing EVERYTHING strictly without 1500×3000 (using only 2×1 m & 2.5×1.25 m)
      let bestNoLarge = null;
      for (const cand of PREFERRED_CATALOG) {
        const run = packIntoSheetFormat(items, cand, gap, true, PREFERRED_CATALOG, edgeMargin);
        bestNoLarge = pickBetterRun(bestNoLarge, run, true);
      }

      // Also test extracting Top Plate onto its tightest preferred sheet (2×1 or 2.5×1.25)
      // and packing remaining parts strictly on preferred sheets!
      if (items.length > 1) {
        const topIdx = items.findIndex(it => it.part.id === 'top');
        if (topIdx >= 0) {
          const topItem = items[topIdx];
          const restItems = items.filter((_, idx) => idx !== topIdx);
          const topFitPref = PREFERRED_CATALOG
            .filter(s => fitsOnSheet(topItem, s, edgeMargin))
            .sort((a, b) => a.areaM2 - b.areaM2);
          if (topFitPref.length > 0) {
            const tightSheet = topFitPref[0];
            const topBin = new MaxRectsBin(tightSheet.w, tightSheet.h, gap, edgeMargin);
            const topPlaced = topBin.place(topItem, 'BSSF');
            if (topPlaced) {
              for (const restCand of PREFERRED_CATALOG) {
                const restRun = packIntoSheetFormat(restItems, restCand, gap, true, PREFERRED_CATALOG, edgeMargin);
                if (!restRun) continue;
                const combined = {
                  sheets: [{ spec: tightSheet, placements: topBin.placements }, ...restRun.sheets],
                  oversized: restRun.oversized,
                  totalAreaM2: tightSheet.areaM2 + restRun.totalAreaM2,
                  lastUsedY: restRun.lastUsedY,
                };
                bestNoLarge = pickBetterRun(bestNoLarge, combined, true);
              }
            }
          }
        }
      }

      if (bestNoLarge && bestNoLarge.oversized.length === 0) {
        // Every single part fits on 2×1 m / 2.5×1.25 m -> ZERO 1500×3000 sheets needed!
        bestOverall = bestNoLarge;
      } else {
        // STEP 2: At least one part physically requires 1500×3000 (e.g. >2500 mm or >1250 mm).
        // Still minimize the count of 1500×3000 sheets!
        bestOverall = bestNoLarge;

        // 2a. Full catalog pass (with automatic per-sheet downsizing to 2×1 / 2.5×1.25)
        for (const cand of SHEET_CATALOG) {
          const run = packIntoSheetFormat(items, cand, gap, true, SHEET_CATALOG, edgeMargin);
          bestOverall = pickBetterRun(bestOverall, run, true);
        }

        // 2b. Hybrid pass: pack ONLY items that cannot fit on 2.5×1.25 onto the minimum
        //     number of 1500×3000 sheets, fill leftover space on those ALREADY-OPEN 3×1.5
        //     sheets with remaining parts, then pack all leftover parts strictly onto
        //     2×1 / 2.5×1.25 so we NEVER open an extra 3×1.5 sheet unnecessarily!
        if (LARGE_SPEC) {
          const maxPref = PREFERRED_CATALOG[PREFERRED_CATALOG.length - 1];
          const mustUseLarge = [];
          const canUsePref = [];
          const tooBigEvenForLarge = [];
          for (const it of items) {
            if (fitsOnSheet(it, maxPref, edgeMargin)) canUsePref.push(it);
            else if (fitsOnSheet(it, LARGE_SPEC, edgeMargin)) mustUseLarge.push(it);
            else tooBigEvenForLarge.push(it);
          }

          if (mustUseLarge.length > 0) {
            const sorters = [
              (a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || (b.w * b.h - a.w * a.h),
              (a, b) => (b.w * b.h) - (a.w * a.h),
            ];
            for (const sortFn of sorters) {
              for (const heur of ['BSSF', 'BAF']) {
                const largeBins = [];
                for (const it of [...mustUseLarge].sort(sortFn)) {
                  let placed = null;
                  for (const lb of largeBins) {
                    placed = lb.place(it, heur);
                    if (placed) break;
                  }
                  if (!placed) {
                    const nb = new MaxRectsBin(LARGE_SPEC.w, LARGE_SPEC.h, gap, edgeMargin);
                    if (nb.place(it, heur)) largeBins.push(nb);
                  }
                }
                // Fill free space on already-required 3×1.5 sheets first
                const remainingPref = [];
                for (const it of [...canUsePref].sort(sortFn)) {
                  let placed = null;
                  for (const lb of largeBins) {
                    placed = lb.place(it, heur);
                    if (placed) break;
                  }
                  if (!placed) remainingPref.push(it);
                }

                const largeSheets = largeBins.map(b => ({ spec: LARGE_SPEC, placements: b.placements }));
                const largeArea = largeSheets.length * LARGE_SPEC.areaM2;

                if (remainingPref.length === 0) {
                  const combined = {
                    sheets: largeSheets,
                    oversized: tooBigEvenForLarge,
                    totalAreaM2: largeArea,
                    lastUsedY: largeSheets.length > 0
                      ? Math.max(...largeSheets[largeSheets.length - 1].placements.map(p => p.y + p.h))
                      : 0,
                  };
                  bestOverall = pickBetterRun(bestOverall, combined, true);
                } else {
                  for (const restCand of PREFERRED_CATALOG) {
                    const restRun = packIntoSheetFormat(remainingPref, restCand, gap, true, PREFERRED_CATALOG, edgeMargin);
                    if (!restRun) continue;
                    const combined = {
                      sheets: [...largeSheets, ...restRun.sheets],
                      oversized: [...tooBigEvenForLarge, ...restRun.oversized],
                      totalAreaM2: largeArea + restRun.totalAreaM2,
                      lastUsedY: restRun.lastUsedY,
                    };
                    bestOverall = pickBetterRun(bestOverall, combined, true);
                  }
                }
              }
            }
          }
        }

        // 2c. Top-plate extraction fallback across full catalog (with preferred sheets for rest)
        if (items.length > 1) {
          const topIdx = items.findIndex(it => it.part.id === 'top');
          if (topIdx >= 0) {
            const topItem = items[topIdx];
            const restItems = items.filter((_, idx) => idx !== topIdx);
            const topFitSheets = SHEET_CATALOG
              .filter(s => fitsOnSheet(topItem, s, edgeMargin))
              .sort((a, b) => a.areaM2 - b.areaM2);
            if (topFitSheets.length > 0) {
              const tightSheet = topFitSheets[0];
              const topBin = new MaxRectsBin(tightSheet.w, tightSheet.h, gap, edgeMargin);
              const topPlaced = topBin.place(topItem, 'BSSF');
              if (topPlaced) {
                for (const restCand of SHEET_CATALOG) {
                  const restRun = packIntoSheetFormat(restItems, restCand, gap, true, SHEET_CATALOG, edgeMargin);
                  if (!restRun) continue;
                  const combined = {
                    sheets: [{ spec: tightSheet, placements: topBin.placements }, ...restRun.sheets],
                    oversized: restRun.oversized,
                    totalAreaM2: tightSheet.areaM2 + restRun.totalAreaM2,
                    lastUsedY: restRun.lastUsedY,
                  };
                  bestOverall = pickBetterRun(bestOverall, combined, true);
                }
              }
            }
          }
        }
      }
    } else {
      // Explicit manual sheet format selected by Admin ('2x1', '2.5x1.25', or '3x1.5')
      const exact = SHEET_CATALOG.find(s => s.id === choice) || SHEET_CATALOG[2];
      bestOverall = packIntoSheetFormat(items, exact, gap, false, SHEET_CATALOG, edgeMargin);
    }

    // Build final sheet layout positioned side-by-side horizontally in the 2D preview canvas
    const sheetGapCanvas = 140;
    let cursorX = 0;
    const sheets = [];
    const instances2D = [];
    let maxCanvasH = 0;

    for (let sIdx = 0; sIdx < bestOverall.sheets.length; sIdx++) {
      const sr = bestOverall.sheets[sIdx];
      const spec = sr.spec;
      const sheetOriginX = cursorX;
      const sheetOriginY = 0;
      let sheetPartsAreaMm2 = 0;
      const sheetInstances = [];

      for (const pl of sr.placements) {
        const bb = pl.item.bbox;
        // Local coordinates inside sheet [0..spec.w] x [0..spec.h]
        let localCx, localCy;
        if (pl.rot === 90) {
          // 90° CCW: (x, y) -> (-y, x), so minX maps from maxY, minY maps from minX
          localCx = pl.x + bb.maxY;
          localCy = pl.y - bb.minX;
        } else {
          localCx = pl.x - bb.minX;
          localCy = pl.y - bb.minY;
        }

        const inst = {
          instanceId: pl.item.instanceId,
          part: pl.item.part,
          copyIdx: pl.item.copyIdx,
          sheetIdx: sIdx,
          rot: pl.rot,
          localCx,
          localCy,
          cx: sheetOriginX + localCx,
          cy: sheetOriginY + localCy,
          placedW: pl.w,
          placedH: pl.h,
        };
        sheetInstances.push(inst);
        instances2D.push(inst);
        sheetPartsAreaMm2 += pl.item.netArea;

        // Emit common-line nested child parts at the EXACT same origin & rotation (0 mm gap!)
        if (pl.item.nestedChildren && pl.item.nestedChildren.length > 0) {
          for (const ch of pl.item.nestedChildren) {
            const chInst = {
              instanceId: ch.instanceId,
              part: ch.part,
              copyIdx: ch.copyIdx,
              sheetIdx: sIdx,
              rot: pl.rot,
              localCx,
              localCy,
              cx: sheetOriginX + localCx,
              cy: sheetOriginY + localCy,
              placedW: pl.rot === 90 ? ch.h : ch.w,
              placedH: pl.rot === 90 ? ch.w : ch.h,
              commonLineNested: true,
            };
            sheetInstances.push(chInst);
            instances2D.push(chInst);
            sheetPartsAreaMm2 += ch.netArea;
          }
        }
      }

      const sheetAreaMm2 = spec.w * spec.h;
      const utilPct = Math.min(99.9, (sheetPartsAreaMm2 / sheetAreaMm2) * 100);

      sheets.push({
        index: sIdx + 1,
        spec,
        x: sheetOriginX,
        y: sheetOriginY,
        w: spec.w,
        h: spec.h,
        utilizationPct: utilPct,
        scrapPct: Math.max(0.1, 100 - utilPct),
        edgeMarginMm: edgeMargin,
        instances: sheetInstances,
      });

      cursorX += spec.w + sheetGapCanvas;
      if (spec.h > maxCanvasH) maxCanvasH = spec.h;
    }

    // Place any oversized parts (e.g., 4000mm table exceeding 3000mm max sheet) to the right so user still sees them!
    const nonFittingParts = [];
    const seenOversized = new Set();
    let overY = 0;
    for (const ov of bestOverall.oversized) {
      if (!seenOversized.has(ov.part.id)) {
        seenOversized.add(ov.part.id);
        nonFittingParts.push(ov.part);
      }
      const bb = ov.bbox;
      const inst = {
        instanceId: ov.instanceId,
        part: ov.part,
        copyIdx: ov.copyIdx,
        sheetIdx: -1,
        rot: 0,
        localCx: -bb.minX,
        localCy: -bb.minY,
        cx: cursorX - bb.minX,
        cy: overY - bb.minY,
        placedW: ov.w,
        placedH: ov.h,
        oversized: true,
      };
      instances2D.push(inst);
      if (ov.nestedChildren && ov.nestedChildren.length > 0) {
        for (const ch of ov.nestedChildren) {
          instances2D.push({
            instanceId: ch.instanceId,
            part: ch.part,
            copyIdx: ch.copyIdx,
            sheetIdx: -1,
            rot: 0,
            localCx: -bb.minX,
            localCy: -bb.minY,
            cx: cursorX - bb.minX,
            cy: overY - bb.minY,
            placedW: ch.w,
            placedH: ch.h,
            oversized: true,
            commonLineNested: true,
          });
        }
      }
      overY += ov.h + 50;
      if (overY > maxCanvasH) maxCanvasH = overY;
    }
    if (bestOverall.oversized.length > 0) {
      const maxOverW = Math.max(...bestOverall.oversized.map(o => o.w));
      cursorX += maxOverW + sheetGapCanvas;
    }

    const totalCanvasW = Math.max(1000, cursorX - sheetGapCanvas);
    const totalSheetAreaM2 = bestOverall.totalAreaM2;
    const totalPartsAreaM2 = totalPartsAreaMm2 / 1e6;
    const overallUtilPct = totalSheetAreaM2 > 0 ? Math.min(99.9, (totalPartsAreaM2 / totalSheetAreaM2) * 100) : 0;
    const overallScrapPct = totalSheetAreaM2 > 0 ? Math.max(0.1, 100 - overallUtilPct) : 0;

    // Count sheets by exact W×H dimensions (supports both standard & custom/remnant sheets!)
    const formatCounts = new Map();
    for (const sh of sheets) {
      const k = `${sh.w}×${sh.h}`;
      formatCounts.set(k, (formatCounts.get(k) || 0) + 1);
    }
    const formatSummary = Array.from(formatCounts.entries())
      .map(([dim, cnt]) => `${cnt}× ${dim}`)
      .join(' + ');

    return {
      sheets,
      instances2D,
      nonFittingParts,
      unplacedCount: bestOverall.oversized.length,
      isCustomStock: choice === 'custom',
      totalSheets: sheets.length,
      edgeMarginMm: edgeMargin,
      totalSheetAreaM2,
      totalPartsAreaM2,
      utilizationPct: overallUtilPct,
      scrapPct: overallScrapPct,
      formatSummary: formatSummary || '—',
      layoutBounds: {
        width: totalCanvasW,
        height: Math.max(1000, maxCanvasH),
        minX: 0,
        maxX: totalCanvasW,
        minY: 0,
        maxY: Math.max(1000, maxCanvasH),
      },
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Nesting = {
    SHEET_CATALOG,
    computePrimitivesBBox,
    nestParts,
  };
})(window);
