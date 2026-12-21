/* ============================================================================
 * tubeNesting.js — 1D Tube Laser Nesting Engine (3 m & 6 m Stock Bars)
 *
 * Designed for fiber tube lasers (TubesT / CypTube / Bochu TubePro):
 *  - Standard raw bar lengths: 3000 mm (3 m) and 6000 mm (6 m)
 *  - Mandatory rear chuck dead zone (mrtva zona čeljusti): 300 mm (30 cm) default
 *    that the tube laser head CANNOT cut!
 *  - Configurable inter-piece kerf/gap (default 0 mm = common-line / zajednički rez)
 *  - 'auto' mode tests 3m-only, 6m-only, AND optimal mixed 6m + 3m combinations
 *    to minimize total purchased steel tube length (m) and scrap %!
 * ========================================================================== */
(function (global) {
  'use strict';

  const BAR_CATALOG = [
    { id: '3m', label: '3 m (3000 mm)', lengthMm: 3000 },
    { id: '6m', label: '6 m (6000 mm)', lengthMm: 6000 },
  ];

  /**
   * Pack an array of cut lengths (mm) onto bars of a fixed stock length using Best-Fit Decreasing.
   */
  function packFixedBarLength(cutsDesc, barSpec, deadZoneMm, kerfMm) {
    const usableLen = Math.max(0, barSpec.lengthMm - deadZoneMm);
    const bars = [];
    const oversized = [];

    for (const piece of cutsDesc) {
      if (piece.lengthMm > usableLen + 0.01) {
        oversized.push(piece);
        continue;
      }

      // Best-Fit: pick open bar that leaves the smallest non-negative remaining usable length
      let bestIdx = -1;
      let bestRem = Infinity;
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const needed = b.pieces.length > 0 ? (piece.lengthMm + kerfMm) : piece.lengthMm;
        const rem = usableLen - (b.usedMm + needed);
        if (rem >= -0.01 && rem < bestRem) {
          bestRem = rem;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        const b = bars[bestIdx];
        const startX = b.pieces.length > 0 ? (b.usedMm + kerfMm) : 0;
        b.pieces.push({
          ...piece,
          xStart: startX,
          xEnd: startX + piece.lengthMm,
        });
        b.usedMm = startX + piece.lengthMm;
      } else {
        bars.push({
          spec: barSpec,
          lengthMm: barSpec.lengthMm,
          deadZoneMm,
          usableLen,
          usedMm: piece.lengthMm,
          pieces: [{
            ...piece,
            xStart: 0,
            xEnd: piece.lengthMm,
          }],
        });
      }
    }

    return { bars, oversized };
  }

  /**
   * In 'auto' mode, try downsizing ANY bar whose pieces fit inside a shorter stock bar (e.g. 6m -> 3m).
   */
  function downsizeBars(bars, deadZoneMm, kerfMm) {
    const shortSpec = BAR_CATALOG[0]; // 3000 mm
    const shortUsable = Math.max(0, shortSpec.lengthMm - deadZoneMm);
    return bars.map((b) => {
      if (b.lengthMm > shortSpec.lengthMm && b.usedMm <= shortUsable + 0.01) {
        return {
          ...b,
          spec: shortSpec,
          lengthMm: shortSpec.lengthMm,
          usableLen: shortUsable,
        };
      }
      return b;
    });
  }

  /**
   * Main entry point:
   *  - pieces: [{ id, label, lengthMm }]
   *  - barChoice: 'auto' | '3m' | '6m'
   *  - deadZoneMm: default 300 (30 cm chuck tailing)
   *  - kerfMm: default 0 mm (common-line cut / bez razmaka između cijevi)
   */
  function nestTubes(pieces, barChoice, deadZoneMm, kerfMm, profileInfo) {
    const choice = barChoice || 'auto';
    const deadZone = Math.max(0, Math.min(800, deadZoneMm != null && !isNaN(Number(deadZoneMm)) ? Number(deadZoneMm) : 300));
    const kerf = Math.max(0, Math.min(30, kerfMm != null && !isNaN(Number(kerfMm)) ? Number(kerfMm) : 0));
    const prof = profileInfo || { w: 80, d: 80, wall: 4 };

    const cutsDesc = [...(pieces || [])].sort((a, b) => b.lengthMm - a.lengthMm);
    if (cutsDesc.length === 0) {
      return {
        bars: [],
        oversized: [],
        totalBars: 0,
        totalStockMm: 0,
        totalUsedMm: 0,
        totalDeadZoneMm: 0,
        totalRemnantMm: 0,
        utilizationPct: 0,
        scrapPct: 0,
        deadZoneMm: deadZone,
        kerfMm: kerf,
        profile: prof,
        formatSummary: '—',
      };
    }

    const candidates = choice === 'auto'
      ? [
          { spec: BAR_CATALOG[0], downsize: false }, // 3m only
          { spec: BAR_CATALOG[1], downsize: false }, // 6m only
          { spec: BAR_CATALOG[1], downsize: true },  // 6m + downsize tail/bars to 3m!
        ]
      : [{ spec: BAR_CATALOG.find(b => b.id === choice) || BAR_CATALOG[1], downsize: false }];

    let best = null;
    for (const cand of candidates) {
      const res = packFixedBarLength(cutsDesc, cand.spec, deadZone, kerf);
      const bars = cand.downsize ? downsizeBars(res.bars, deadZone, kerf) : res.bars;
      const totalStockMm = bars.reduce((acc, b) => acc + b.lengthMm, 0);
      if (
        !best ||
        res.oversized.length < best.oversized.length ||
        (res.oversized.length === best.oversized.length && totalStockMm < best.totalStockMm - 1) ||
        (res.oversized.length === best.oversized.length && Math.abs(totalStockMm - best.totalStockMm) <= 1 && bars.length < best.bars.length)
      ) {
        best = { bars, oversized: res.oversized, totalStockMm };
      }
    }

    let totalUsedMm = 0;
    let totalDeadZoneMm = 0;
    let totalRemnantMm = 0;

    const finalBars = best.bars.map((b, idx) => {
      const cutSum = b.pieces.reduce((s, p) => s + p.lengthMm, 0);
      const remnantMm = Math.max(0, b.usableLen - b.usedMm);
      const utilPct = b.lengthMm > 0 ? (cutSum / b.lengthMm) * 100 : 0;
      totalUsedMm += cutSum;
      totalDeadZoneMm += b.deadZoneMm;
      totalRemnantMm += remnantMm;
      return {
        index: idx + 1,
        spec: b.spec,
        lengthMm: b.lengthMm,
        deadZoneMm: b.deadZoneMm,
        usableLenMm: b.usableLen,
        usedSpanMm: b.usedMm,
        cutSumMm: cutSum,
        remnantMm,
        deadZoneStartMm: b.lengthMm - b.deadZoneMm,
        utilizationPct: utilPct,
        scrapPct: Math.max(0, 100 - utilPct),
        pieces: b.pieces,
      };
    });

    const totalStockMm = best.totalStockMm;
    const overallUtilPct = totalStockMm > 0 ? (totalUsedMm / totalStockMm) * 100 : 0;
    const overallScrapPct = totalStockMm > 0 ? Math.max(0, 100 - overallUtilPct) : 0;

    const counts = {};
    for (const b of finalBars) {
      counts[b.spec.id] = (counts[b.spec.id] || 0) + 1;
    }
    const formatSummary = BAR_CATALOG
      .filter(s => counts[s.id])
      .map(s => `${counts[s.id]}× ${s.id} (${s.lengthMm} mm)`)
      .join(' + ');

    return {
      bars: finalBars,
      oversized: best.oversized,
      totalBars: finalBars.length,
      totalStockMm,
      totalStockM: totalStockMm / 1000,
      totalUsedMm,
      totalDeadZoneMm,
      totalRemnantMm,
      utilizationPct: overallUtilPct,
      scrapPct: overallScrapPct,
      deadZoneMm: deadZone,
      kerfMm: kerf,
      profile: prof,
      formatSummary: formatSummary || '—',
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.TubeNesting = {
    BAR_CATALOG,
    nestTubes,
  };
})(window);
