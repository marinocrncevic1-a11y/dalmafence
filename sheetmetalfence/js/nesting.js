/* ============================================================================
 * nesting.js — 2D Sheet Metal Nesting Engine (MaxRects BSSF + 90° Rotation)
 * Packs all unfolded fence cassettes onto standard laser steel sheets
 * (2000×1000, 2500×1250, 3000×1500 mm) with kerf spacing & edge margin.
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY = 7850; // kg/m³

  const FORMATS = {
    '2000x1000': { id: '2000x1000', w: 2000, h: 1000, label: '2000 × 1000 mm' },
    '2500x1250': { id: '2500x1250', w: 2500, h: 1250, label: '2500 × 1250 mm' },
    '3000x1500': { id: '3000x1500', w: 3000, h: 1500, label: '3000 × 1500 mm' },
  };

  class MaxRectsBin {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.freeRects = [{ x: 0, y: 0, w: width, h: height }];
      this.usedRects = [];
    }

    findPosition(pw, ph) {
      let bestNode = null;
      let bestShort = Infinity;
      let bestLong = Infinity;

      for (const fr of this.freeRects) {
        if (fr.w >= pw && fr.h >= ph) {
          const leftH = Math.abs(fr.w - pw);
          const leftV = Math.abs(fr.h - ph);
          const shortSide = Math.min(leftH, leftV);
          const longSide = Math.max(leftH, leftV);
          if (shortSide < bestShort || (shortSide === bestShort && longSide < bestLong)) {
            bestNode = { x: fr.x, y: fr.y, w: pw, h: ph, rotated: false };
            bestShort = shortSide;
            bestLong = longSide;
          }
        }
        if (fr.w >= ph && fr.h >= pw) {
          const leftH = Math.abs(fr.w - ph);
          const leftV = Math.abs(fr.h - pw);
          const shortSide = Math.min(leftH, leftV);
          const longSide = Math.max(leftH, leftV);
          if (shortSide < bestShort || (shortSide === bestShort && longSide < bestLong)) {
            bestNode = { x: fr.x, y: fr.y, w: ph, h: pw, rotated: true };
            bestShort = shortSide;
            bestLong = longSide;
          }
        }
      }
      return bestNode;
    }

    place(node) {
      let i = 0;
      while (i < this.freeRects.length) {
        if (this.splitFreeNode(this.freeRects[i], node)) {
          this.freeRects.splice(i, 1);
        } else {
          i++;
        }
      }
      this.pruneFreeList();
      this.usedRects.push(node);
    }

    splitFreeNode(free, used) {
      if (used.x >= free.x + free.w || used.x + used.w <= free.x ||
          used.y >= free.y + free.h || used.y + used.h <= free.y) {
        return false;
      }
      if (used.x < free.x + free.w && used.x + used.w > free.x) {
        if (used.y > free.y && used.y < free.y + free.h) {
          this.freeRects.push({ x: free.x, y: free.y, w: free.w, h: used.y - free.y });
        }
        if (used.y + used.h < free.y + free.h) {
          this.freeRects.push({
            x: free.x, y: used.y + used.h,
            w: free.w, h: (free.y + free.h) - (used.y + used.h),
          });
        }
      }
      if (used.y < free.y + free.h && used.y + used.h > free.y) {
        if (used.x > free.x && used.x < free.x + free.w) {
          this.freeRects.push({ x: free.x, y: free.y, w: used.x - free.x, h: free.h });
        }
        if (used.x + used.w < free.x + free.w) {
          this.freeRects.push({
            x: used.x + used.w, y: free.y,
            w: (free.x + free.w) - (used.x + used.w), h: free.h,
          });
        }
      }
      return true;
    }

    pruneFreeList() {
      for (let i = 0; i < this.freeRects.length; i++) {
        for (let j = i + 1; j < this.freeRects.length; j++) {
          const a = this.freeRects[i], b = this.freeRects[j];
          if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h) {
            this.freeRects.splice(i, 1);
            i--;
            break;
          }
          if (b.x >= a.x && b.y >= a.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h) {
            this.freeRects.splice(j, 1);
            j--;
          }
        }
      }
    }
  }

  function packFormat(parts, formatObj, spacing, margin, thickness) {
    const usableW = formatObj.w - 2 * margin;
    const usableH = formatObj.h - 2 * margin;

    const instances = [];
    for (const part of parts) {
      const qty = Math.max(1, part.qty || 1);
      for (let k = 0; k < qty; k++) {
        instances.push({
          part,
          instanceIndex: k + 1,
          pw: part.width + spacing,
          ph: part.height + spacing,
          area: part.netAreaMm2 || (part.width * part.height),
        });
      }
    }

    instances.sort((a, b) => Math.max(b.pw, b.ph) - Math.max(a.pw, a.ph) || (b.pw * b.ph) - (a.pw * a.ph));

    const bins = [];
    const placementsByBin = [];
    let unplaced = 0;

    for (const inst of instances) {
      const fits0 = inst.part.width <= usableW + 0.05 && inst.part.height <= usableH + 0.05;
      const fits90 = inst.part.height <= usableW + 0.05 && inst.part.width <= usableH + 0.05;
      if (!fits0 && !fits90) {
        unplaced++;
        continue;
      }

      let placed = false;
      for (let b = 0; b < bins.length; b++) {
        const node = bins[b].findPosition(inst.pw, inst.ph) || bins[b].findPosition(inst.part.width, inst.part.height);
        if (node) {
          bins[b].place(node);
          placementsByBin[b].push({
            part: inst.part,
            instanceIndex: inst.instanceIndex,
            x: margin + node.x,
            y: margin + node.y,
            w: node.rotated ? inst.part.height : inst.part.width,
            h: node.rotated ? inst.part.width : inst.part.height,
            rotated: node.rotated,
          });
          placed = true;
          break;
        }
      }

      if (!placed) {
        const nb = new MaxRectsBin(usableW + spacing, usableH + spacing);
        const node = nb.findPosition(inst.pw, inst.ph) || nb.findPosition(inst.part.width, inst.part.height);
        if (!node) {
          unplaced++;
          continue;
        }
        nb.place(node);
        bins.push(nb);
        placementsByBin.push([{
          part: inst.part,
          instanceIndex: inst.instanceIndex,
          x: margin + node.x,
          y: margin + node.y,
          w: node.rotated ? inst.part.height : inst.part.width,
          h: node.rotated ? inst.part.width : inst.part.height,
          rotated: node.rotated,
        }]);
      }
    }

    const sheetAreaMm2 = formatObj.w * formatObj.h;
    const sheets = bins.map((_, idx) => {
      const pls = placementsByBin[idx];
      const usedAreaMm2 = pls.reduce((acc, p) => acc + (p.part.netAreaMm2 || p.w * p.h), 0);
      const utilPct = Math.min(99.9, (usedAreaMm2 / sheetAreaMm2) * 100);
      return {
        index: idx + 1,
        formatId: formatObj.id,
        label: formatObj.label,
        width: formatObj.w,
        height: formatObj.h,
        thickness,
        placements: pls,
        usedAreaMm2,
        utilizationPct: Math.round(utilPct * 10) / 10,
        scrapPct: Math.round((100 - utilPct) * 10) / 10,
      };
    });

    const totalSheetAreaMm2 = sheets.length * sheetAreaMm2;
    const totalUsedAreaMm2 = sheets.reduce((s, sh) => s + sh.usedAreaMm2, 0);
    const totalUtilPct = totalSheetAreaMm2 > 0 ? (totalUsedAreaMm2 / totalSheetAreaMm2) * 100 : 0;
    const grossWeightKg = (totalSheetAreaMm2 / 1e6) * (thickness / 1000) * STEEL_DENSITY;
    const netWeightKg = (totalUsedAreaMm2 / 1e6) * (thickness / 1000) * STEEL_DENSITY;

    return {
      feasible: unplaced === 0 && sheets.length > 0,
      unplaced,
      formatId: formatObj.id,
      formatLabel: formatObj.label,
      formatSummary: `${sheets.length}× ${formatObj.label}`,
      totalSheets: sheets.length,
      sheetMargin: margin,
      partSpacing: spacing,
      utilizationPct: Math.round(totalUtilPct * 10) / 10,
      scrapPct: Math.round((100 - totalUtilPct) * 10) / 10,
      grossWeightKg: Math.round(grossWeightKg * 10) / 10,
      netWeightKg: Math.round(netWeightKg * 10) / 10,
      totalSheetAreaM2: Math.round((totalSheetAreaMm2 / 1e6) * 100) / 100,
      sheets,
    };
  }

  function runNesting(parts, options) {
    const opts = options || {};
    const spacing = Math.max(2, Number(opts.partSpacing) || 8);
    const margin = Math.max(0, Number(opts.sheetMargin != null ? opts.sheetMargin : 10));
    const thickness = Number(opts.thickness) || 2;
    const reqFmt = opts.sheetFormat || 'auto';

    if (reqFmt !== 'auto' && FORMATS[reqFmt]) {
      const res = packFormat(parts, FORMATS[reqFmt], spacing, margin, thickness);
      if (res.feasible) return res;
      // Fall back to largest format if chosen format is physically too small
      return packFormat(parts, FORMATS['3000x1500'], spacing, margin, thickness);
    }

    // Auto: pick smallest total sheet area (lowest scrap) among all feasible formats
    const order = ['2000x1000', '2500x1250', '3000x1500'];
    let best = null;
    for (const id of order) {
      const cand = packFormat(parts, FORMATS[id], spacing, margin, thickness);
      if (!cand.feasible) continue;
      if (!best || cand.totalSheetAreaM2 < best.totalSheetAreaM2 - 0.01 ||
         (Math.abs(cand.totalSheetAreaM2 - best.totalSheetAreaM2) <= 0.01 && cand.utilizationPct > best.utilizationPct)) {
        best = cand;
      }
    }
    return best || packFormat(parts, FORMATS['3000x1500'], spacing, margin, thickness);
  }

  global.SMF = global.SMF || {};
  global.SMF.Nesting = { FORMATS, runNesting };
})(window);
