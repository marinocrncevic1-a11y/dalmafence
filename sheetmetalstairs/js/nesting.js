/* ============================================================================
 * nesting.js — 2D Sheet Metal Nesting Engine (MaxRects BSSF + 90° Rotation)
 * Packs all unfolded stair parts onto standard steel sheets (2000×1000,
 * 2500×1250, 3000×1500 mm) with laser kerf/spacing & edge margin.
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY = 7850; // kg/m³

  const FORMATS = {
    '2000x1000': { id: '2000x1000', w: 2000, h: 1000, label: '2000 × 1000 mm' },
    '2500x1250': { id: '2500x1250', w: 2500, h: 1250, label: '2500 × 1250 mm' },
    '3000x1500': { id: '3000x1500', w: 3000, h: 1500, label: '3000 × 1500 mm' },
  };

  /**
   * MaxRects Best-Short-Side-Fit (BSSF) bin packer for a single sheet bin.
   */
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
        // Orientation 0°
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
        // Orientation 90°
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

  /**
   * Transform a 2D point from part local space [0..part.flatW] x [0..part.flatH]
   * into sheet space with optional 90° CCW rotation and offset (ox, oy).
   */
  function transformPoint(x, y, part, ox, oy, rotated) {
    if (!rotated) {
      return { x: ox + x, y: oy + y };
    }
    // 90° CCW rotation mapped back into [0..part.flatH] x [0..part.flatW]
    return { x: ox + (part.flatH - y), y: oy + x };
  }

  function transformPrimitive(p, part, ox, oy, rotated) {
    if (p.type === 'LINE') {
      const a = transformPoint(p.x1, p.y1, part, ox, oy, rotated);
      const b = transformPoint(p.x2, p.y2, part, ox, oy, rotated);
      return { type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    }
    if (p.type === 'ARC') {
      const c = transformPoint(p.cx, p.cy, part, ox, oy, rotated);
      const rotAdd = rotated ? Math.PI / 2 : 0;
      return {
        type: 'ARC',
        cx: c.x, cy: c.y, r: p.r,
        startAngle: p.startAngle + rotAdd,
        endAngle: p.endAngle + rotAdd,
        ccw: p.ccw,
      };
    }
    return p;
  }

  function packIntoFormat(instances, fmt, opts) {
    const margin = opts.sheetMargin || 10;
    const spacing = opts.partSpacing || 8;
    const usableW = fmt.w - 2 * margin + spacing;
    const usableH = fmt.h - 2 * margin + spacing;

    // Check if any part cannot fit even alone on this sheet format
    for (const inst of instances) {
      const pw = inst.part.flatW + spacing;
      const ph = inst.part.flatH + spacing;
      const fits0 = pw <= usableW + 0.01 && ph <= usableH + 0.01;
      const fits90 = ph <= usableW + 0.01 && pw <= usableH + 0.01;
      if (!fits0 && !fits90) {
        return { feasible: false, oversizedPart: inst.part.id };
      }
    }

    const bins = [];
    const sheets = [];

    for (const inst of instances) {
      const pw = inst.part.flatW + spacing;
      const ph = inst.part.flatH + spacing;

      let placed = false;
      for (let bi = 0; bi < bins.length; bi++) {
        const node = bins[bi].findPosition(pw, ph);
        if (node) {
          bins[bi].place(node);
          sheets[bi].placements.push({
            instanceId: inst.instanceId,
            label: inst.label,
            part: inst.part,
            x: margin + node.x,
            y: margin + node.y,
            w: node.rotated ? inst.part.flatH : inst.part.flatW,
            h: node.rotated ? inst.part.flatW : inst.part.flatH,
            rotated: node.rotated,
          });
          placed = true;
          break;
        }
      }

      if (!placed) {
        const bin = new MaxRectsBin(usableW, usableH);
        const node = bin.findPosition(pw, ph);
        if (!node) {
          return { feasible: false, oversizedPart: inst.part.id };
        }
        bin.place(node);
        bins.push(bin);
        sheets.push({
          index: sheets.length + 1,
          formatId: fmt.id,
          formatLabel: fmt.label,
          width: fmt.w,
          height: fmt.h,
          placements: [{
            instanceId: inst.instanceId,
            label: inst.label,
            part: inst.part,
            x: margin + node.x,
            y: margin + node.y,
            w: node.rotated ? inst.part.flatH : inst.part.flatW,
            h: node.rotated ? inst.part.flatW : inst.part.flatH,
            rotated: node.rotated,
          }],
        });
      }
    }

    // Compute utilization & weight metrics per sheet
    const t = opts.thickness || 4;
    let totalPartArea = 0;
    let totalSheetArea = 0;

    for (const sh of sheets) {
      const sheetArea = sh.width * sh.height;
      const partArea = sh.placements.reduce((s, pl) => s + pl.part.areaMm2, 0);
      sh.utilizationPct = Math.round((partArea / sheetArea) * 1000) / 10;
      sh.scrapPct = Math.round((100 - sh.utilizationPct) * 10) / 10;
      sh.grossWeightKg = Math.round((sheetArea * t * 1e-9 * STEEL_DENSITY) * 10) / 10;
      sh.netWeightKg = Math.round((partArea * t * 1e-9 * STEEL_DENSITY) * 10) / 10;
      totalPartArea += partArea;
      totalSheetArea += sheetArea;
    }

    const utilizationPct = totalSheetArea > 0 ? Math.round((totalPartArea / totalSheetArea) * 1000) / 10 : 0;
    const grossWeightKg = Math.round((totalSheetArea * t * 1e-9 * STEEL_DENSITY) * 10) / 10;
    const netWeightKg = Math.round((totalPartArea * t * 1e-9 * STEEL_DENSITY) * 10) / 10;

    return {
      feasible: true,
      formatId: fmt.id,
      formatLabel: fmt.label,
      sheetWidth: fmt.w,
      sheetHeight: fmt.h,
      totalSheets: sheets.length,
      sheets,
      utilizationPct,
      scrapPct: Math.round((100 - utilizationPct) * 10) / 10,
      grossWeightKg,
      netWeightKg,
      totalSheetAreaM2: Math.round((totalSheetArea * 1e-6) * 100) / 100,
      partSpacing: spacing,
      sheetMargin: margin,
      formatSummary: `${sheets.length}× ${fmt.label}`,
    };
  }

  function nestParts(parts, opts) {
    const o = Object.assign({ sheetFormat: 'auto', partSpacing: 8, sheetMargin: 10, thickness: 4 }, opts || {});

    // Expand part quantities into individual instances and sort largest-area / longest-side first
    const instances = [];
    for (const p of parts) {
      for (let i = 1; i <= p.qty; i++) {
        instances.push({
          instanceId: `${p.id}_${i}`,
          label: p.qty > 1 ? `${p.id} ${i}/${p.qty}` : p.id,
          part: p,
        });
      }
    }
    instances.sort((a, b) => {
      const la = Math.max(a.part.flatW, a.part.flatH);
      const lb = Math.max(b.part.flatW, b.part.flatH);
      if (Math.abs(lb - la) > 40) return lb - la;
      return (b.part.flatW * b.part.flatH) - (a.part.flatW * a.part.flatH);
    });

    if (o.sheetFormat && o.sheetFormat !== 'auto' && FORMATS[o.sheetFormat]) {
      const res = packIntoFormat(instances, FORMATS[o.sheetFormat], o);
      if (res.feasible) return res;
      // Fallback to largest format if selected sheet is too small for an unsplit stringer
      const fallback = packIntoFormat(instances, FORMATS['3000x1500'], o);
      if (fallback.feasible) {
        fallback.fallbackNotice = `Format ${o.sheetFormat} je premali za dio ${res.oversizedPart}; automatski prebačeno na 3000×1500 mm.`;
        return fallback;
      }
      return res;
    }

    // Auto mode: test all 3 standard formats and pick the one with minimum total sheet area (lowest scrap)
    const candidates = ['2000x1000', '2500x1250', '3000x1500']
      .map(id => packIntoFormat(instances, FORMATS[id], o))
      .filter(r => r.feasible);

    if (candidates.length === 0) {
      // Dynamic custom oversized sheet if user disabled splitting on huge stairs
      let maxW = 3000, maxH = 1500;
      for (const inst of instances) {
        maxW = Math.max(maxW, Math.ceil((Math.max(inst.part.flatW, inst.part.flatH) + 40) / 100) * 100);
        maxH = Math.max(maxH, Math.ceil((Math.min(inst.part.flatW, inst.part.flatH) + 40) / 100) * 100);
      }
      const customFmt = { id: `${maxW}x${maxH}`, w: maxW, h: maxH, label: `${maxW} × ${maxH} mm (Specijalni lim)` };
      return packIntoFormat(instances, customFmt, o);
    }

    candidates.sort((a, b) => {
      if (Math.abs(a.totalSheetAreaM2 - b.totalSheetAreaM2) > 0.15) {
        return a.totalSheetAreaM2 - b.totalSheetAreaM2;
      }
      return b.utilizationPct - a.utilizationPct;
    });

    return candidates[0];
  }

  global.SMS = global.SMS || {};
  global.SMS.Nesting = {
    FORMATS,
    nestParts,
    transformPoint,
    transformPrimitive,
  };
})(window);
