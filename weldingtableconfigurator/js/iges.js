/* ============================================================================
 * iges.js — Pure-JS IGES 5.3 (.igs) 3D B-Rep Solid Shell Exporter for Tube Lasers
 *
 * Exports watertight 3D hollow rectangular/square steel tubes (EN 10219 SHS/RHS
 * with exact rational NURBS rounded outer & inner corners) directly compatible with:
 *   - TubesT / CypTube / Bochu TubePro (fiber tube laser CAM)
 *   - SolidWorks, AutoCAD, FreeCAD, Inventor, Rhino, Lantek Flex3D
 *
 * Geometry emitted per tube piece (aligned along X-axis, units = mm):
 *   - 8 outer lateral surfaces (4 flat Type 128 + 4 exact 90° rational arc Type 128)
 *   - 8 inner bore surfaces    (4 flat Type 128 + 4 exact 90° rational arc Type 128)
 *   - 2 hollow end-cap faces   (Type 144 Trimmed Surface with Type 142/102/126 loops)
 * ========================================================================== */
(function (global) {
  'use strict';

  const SQRT2_HALF = Math.SQRT1_2; // 0.7071067811865476

  function padRight(str, len) {
    const s = String(str);
    return s.length >= len ? s.slice(0, len) : s + ' '.repeat(len - s.length);
  }

  function padLeft(str, len) {
    const s = String(str);
    return s.length >= len ? s.slice(s.length - len) : ' '.repeat(len - s.length) + s;
  }

  function hollerith(str) {
    const s = String(str || '');
    return `${s.length}H${s}`;
  }

  function n(v) {
    // Clean compact decimal formatting (up to 6 decimal places, no trailing zeros)
    const r = Math.abs(v) < 1e-9 ? 0 : Number(v);
    const s = r.toFixed(6).replace(/\.?0+$/, '');
    return s === '-0' ? '0' : s;
  }

  function igesTimestamp() {
    const d = new Date();
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    const h = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    const sc = String(d.getSeconds()).padStart(2, '0');
    return `${y}${mo}${da}.${h}${mi}${sc}`;
  }

  /**
   * Build the 8 profile segments (4 straight sides + 4 exact 90° rounded corners)
   * of a centered rectangle [W x D] with corner radius R in the YZ plane (CCW when viewed from +X).
   */
  function buildRoundedRectProfileYZ(W, D, R) {
    const hw = W / 2;
    const hd = D / 2;
    const r = Math.max(0.4, Math.min(R, hw - 0.5, hd - 0.5));
    const yL = -hw, yR = hw, zB = -hd, zT = hd;

    return [
      // Bottom flat: (yL+r, zB) -> (yR-r, zB)
      { type: 'line', pts: [[yL + r, zB], [yR - r, zB]] },
      // Bottom-right 90° corner arc
      { type: 'arc',  pts: [[yR - r, zB], [yR, zB], [yR, zB + r]] },
      // Right flat: (yR, zB+r) -> (yR, zT-r)
      { type: 'line', pts: [[yR, zB + r], [yR, zT - r]] },
      // Top-right 90° corner arc
      { type: 'arc',  pts: [[yR, zT - r], [yR, zT], [yR - r, zT]] },
      // Top flat: (yR-r, zT) -> (yL+r, zT)
      { type: 'line', pts: [[yR - r, zT], [yL + r, zT]] },
      // Top-left 90° corner arc
      { type: 'arc',  pts: [[yL + r, zT], [yL, zT], [yL, zT - r]] },
      // Left flat: (yL, zT-r) -> (yL, zB+r)
      { type: 'line', pts: [[yL, zT - r], [yL, zB + r]] },
      // Bottom-left 90° corner arc
      { type: 'arc',  pts: [[yL, zB + r], [yL, zB], [yL + r, zB]] },
    ];
  }

  /**
   * Lightweight IGES 5.3 Writer
   */
  class IgesWriter {
    constructor(productId, fileName, maxCoord) {
      this.productId = productId || 'Dalmafence_Tube';
      this.fileName = fileName || 'tube.igs';
      this.maxCoord = Math.max(1000, maxCoord || 6000);
      this.startLines = [
        'DALMAFENCE WELDING TABLE CONFIGURATOR - TUBE LASER IGES 5.3 (MM)',
        'COMPATIBLE WITH TUBEST / CYPTUBE / BOCHU TUBEPRO / SOLIDWORKS / FREECAD',
      ];
      this.dLines = [];
      this.pLines = [];
    }

    /**
     * Add an IGES entity (D-entry + wrapped P-data lines) and return its 1-based odd DE pointer.
     */
    addEntity(entityType, paramTokens, opts) {
      const o = opts || {};
      const dePtr = this.dLines.length + 1; // odd 1-based line number
      const pStart = this.pLines.length + 1;

      // Wrap parameter tokens cleanly within 64 columns without breaking tokens
      const fullStr = paramTokens.join(',') + ';';
      const chunks = [];
      let cur = '';
      const parts = fullStr.split(',');
      for (let i = 0; i < parts.length; i++) {
        const piece = i < parts.length - 1 ? parts[i] + ',' : parts[i];
        if (cur.length + piece.length <= 64) {
          cur += piece;
        } else {
          if (cur.length > 0) chunks.push(cur);
          cur = piece;
        }
      }
      if (cur.length > 0) chunks.push(cur);

      for (let i = 0; i < chunks.length; i++) {
        const pSeq = this.pLines.length + 1;
        this.pLines.push(
          padRight(chunks[i], 64) + ' ' + padLeft(dePtr, 7) + 'P' + padLeft(pSeq, 7)
        );
      }

      const status = o.subordinate ? '01010000' : '00000000'; // 01=blanked, 01=physically dependent
      const color = o.color != null ? o.color : 3; // 3 = Green (cutting)
      const label = padRight(o.label || '', 8);
      const level = o.level != null ? o.level : 1;

      const d1 =
        padLeft(entityType, 8) +
        padLeft(pStart, 8) +
        padLeft(0, 8) +
        padLeft(1, 8) +
        padLeft(level, 8) +
        padLeft(0, 8) +
        padLeft(0, 8) +
        padLeft(0, 8) +
        padLeft(status, 8) +
        'D' +
        padLeft(dePtr, 7);

      const d2 =
        padLeft(entityType, 8) +
        padLeft(0, 8) +
        padLeft(color, 8) +
        padLeft(chunks.length, 8) +
        padLeft(o.form || 0, 8) +
        '        ' +
        '        ' +
        label +
        padLeft(0, 8) +
        'D' +
        padLeft(dePtr + 1, 7);

      this.dLines.push(d1, d2);
      return dePtr;
    }

    /**
     * Add a Type 128 NURBS extruded lateral wall surface for one YZ profile segment along X in [x0, x1].
     */
    addExtrudedSegmentSurface(seg, x0, x1, label, color) {
      const isArc = seg.type === 'arc';
      const K1 = isArc ? 2 : 1;
      const K2 = 1;
      const M1 = isArc ? 2 : 1;
      const M2 = 1;
      const prop3 = isArc ? 0 : 1; // 0 = rational (exact arc), 1 = polynomial (flat face)

      const knotsU = isArc ? ['0', '0', '0', '1', '1', '1'] : ['0', '0', '1', '1'];
      const knotsV = ['0', '0', '1', '1'];
      const wRow = isArc ? ['1', n(SQRT2_HALF), '1'] : ['1', '1'];
      const weights = [...wRow, ...wRow];

      const ctrl = [];
      // j = 0 (x = x0), i = 0..K1
      for (const [y, z] of seg.pts) {
        ctrl.push(n(x0), n(y), n(z));
      }
      // j = 1 (x = x1), i = 0..K1
      for (const [y, z] of seg.pts) {
        ctrl.push(n(x1), n(y), n(z));
      }

      return this.addEntity(128, [
        '128', String(K1), String(K2), String(M1), String(M2),
        '0', '0', String(prop3), '0', '0',
        ...knotsU, ...knotsV,
        ...weights,
        ...ctrl,
        '0', '1', '0', '1',
      ], { label, color, subordinate: false });
    }

    /**
     * Add a Type 126 NURBS curve (used for both 2D parametric (u, v, 0) and 3D model-space loops).
     */
    addNurbsCurve(isArc, pts3d, normal) {
      const K = isArc ? 2 : 1;
      const M = isArc ? 2 : 1;
      const prop3 = isArc ? 0 : 1;
      const knots = isArc ? ['0', '0', '0', '1', '1', '1'] : ['0', '0', '1', '1'];
      const weights = isArc ? ['1', n(SQRT2_HALF), '1'] : ['1', '1'];
      const coords = [];
      for (const p of pts3d) {
        coords.push(n(p[0]), n(p[1]), n(p[2]));
      }
      return this.addEntity(126, [
        '126', String(K), String(M),
        '1', '0', String(prop3), '0',
        ...knots,
        ...weights,
        ...coords,
        '0', '1',
        n(normal[0]), n(normal[1]), n(normal[2]),
      ], { label: 'CRV', color: 3, subordinate: true });
    }

    /**
     * Add a hollow end-cap face (Type 144 Trimmed Surface) at x = xCap bounded by outer & inner profiles.
     */
    addHollowEndCap(xCap, W, D, outerSegs, innerSegs, color) {
      const pad = 2.0;
      const yMin = -W / 2 - pad, yMax = W / 2 + pad;
      const zMin = -D / 2 - pad, zMax = D / 2 + pad;
      const ySpan = yMax - yMin;
      const zSpan = zMax - zMin;

      // Base bilinear plane Type 128 at x = xCap (subordinate to Type 144)
      const planeDE = this.addEntity(128, [
        '128', '1', '1', '1', '1',
        '0', '0', '1', '0', '0',
        '0', '0', '1', '1',
        '0', '0', '1', '1',
        '1', '1', '1', '1',
        n(xCap), n(yMin), n(zMin),
        n(xCap), n(yMax), n(zMin),
        n(xCap), n(yMin), n(zMax),
        n(xCap), n(yMax), n(zMax),
        '0', '1', '0', '1',
      ], { label: 'CAP_PLN', color, subordinate: true });

      const buildLoop142 = (segs) => {
        const bCurveDEs = [];
        const cCurveDEs = [];
        for (const seg of segs) {
          const isArc = seg.type === 'arc';
          const pts2d = seg.pts.map(([y, z]) => [(y - yMin) / ySpan, (z - zMin) / zSpan, 0]);
          const pts3d = seg.pts.map(([y, z]) => [xCap, y, z]);
          bCurveDEs.push(this.addNurbsCurve(isArc, pts2d, [0, 0, 1]));
          cCurveDEs.push(this.addNurbsCurve(isArc, pts3d, [1, 0, 0]));
        }
        const comp2dDE = this.addEntity(102, ['102', String(bCurveDEs.length), ...bCurveDEs.map(String)], {
          label: 'LOOP2D', color, subordinate: true,
        });
        const comp3dDE = this.addEntity(102, ['102', String(cCurveDEs.length), ...cCurveDEs.map(String)], {
          label: 'LOOP3D', color, subordinate: true,
        });
        return this.addEntity(142, ['142', '0', String(planeDE), String(comp2dDE), String(comp3dDE), '2'], {
          label: 'TRIM', color, subordinate: true,
        });
      };

      const outer142 = buildLoop142(outerSegs);
      const inner142 = buildLoop142(innerSegs);

      // Type 144 Trimmed Parametric Surface (1 outer boundary + 1 inner hollow cutout)
      return this.addEntity(144, [
        '144', String(planeDE), '1', '1', String(outer142), String(inner142),
      ], { label: 'END_CAP', color, subordinate: false });
    }

    /**
     * Add a flat bilinear Type 128 rectangle defined by 4 corners: p00, p10, p01, p11.
     */
    addFlatQuadSurface(p00, p10, p01, p11, label, color) {
      return this.addEntity(128, [
        '128', '1', '1', '1', '1',
        '0', '0', '1', '0', '0',
        '0', '0', '1', '1',
        '0', '0', '1', '1',
        '1', '1', '1', '1',
        n(p00[0]), n(p00[1]), n(p00[2]),
        n(p10[0]), n(p10[1]), n(p10[2]),
        n(p01[0]), n(p01[1]), n(p01[2]),
        n(p11[0]), n(p11[1]), n(p11[2]),
        '0', '1', '0', '1',
      ], { label, color, subordinate: false });
    }

    /**
     * Add a flat wall face at y = yPlane spanning x in [xStart, xEnd], z in [zMin, zMax]
     * with rectangular through-wall laser cutout slots (Type 144 Trimmed Surface)!
     */
    addSlottedWallFace(yPlane, xStart, xEnd, zMin, zMax, worldSlots, label, color) {
      const xSpan = Math.max(1e-3, xEnd - xStart);
      const zSpan = Math.max(1e-3, zMax - zMin);

      const planeDE = this.addEntity(128, [
        '128', '1', '1', '1', '1',
        '0', '0', '1', '0', '0',
        '0', '0', '1', '1',
        '0', '0', '1', '1',
        '1', '1', '1', '1',
        n(xStart), n(yPlane), n(zMin),
        n(xEnd),   n(yPlane), n(zMin),
        n(xStart), n(yPlane), n(zMax),
        n(xEnd),   n(yPlane), n(zMax),
        '0', '1', '0', '1',
      ], { label: 'WALL_PLN', color, subordinate: true });

      const buildRectLoop142 = (xa, xb, za, zb, ccw) => {
        const corners = ccw
          ? [[xa, za], [xb, za], [xb, zb], [xa, zb]]
          : [[xa, za], [xa, zb], [xb, zb], [xb, za]];
        const bCurveDEs = [];
        const cCurveDEs = [];
        for (let i = 0; i < 4; i++) {
          const [x0, z0] = corners[i];
          const [x1, z1] = corners[(i + 1) % 4];
          const p2d = [
            [(x0 - xStart) / xSpan, (z0 - zMin) / zSpan, 0],
            [(x1 - xStart) / xSpan, (z1 - zMin) / zSpan, 0],
          ];
          const p3d = [
            [x0, yPlane, z0],
            [x1, yPlane, z1],
          ];
          bCurveDEs.push(this.addNurbsCurve(false, p2d, [0, 0, 1]));
          cCurveDEs.push(this.addNurbsCurve(false, p3d, [0, 1, 0]));
        }
        const comp2dDE = this.addEntity(102, ['102', '4', ...bCurveDEs.map(String)], {
          label: 'SL2D', color, subordinate: true,
        });
        const comp3dDE = this.addEntity(102, ['102', '4', ...cCurveDEs.map(String)], {
          label: 'SL3D', color, subordinate: true,
        });
        return this.addEntity(142, ['142', '0', String(planeDE), String(comp2dDE), String(comp3dDE), '2'], {
          label: 'STRIM', color, subordinate: true,
        });
      };

      const outer142 = buildRectLoop142(xStart, xEnd, zMin, zMax, true);
      const inner142s = worldSlots.map(s => buildRectLoop142(s.x0, s.x1, s.z0, s.z1, false));

      return this.addEntity(144, [
        '144', String(planeDE), '1', String(inner142s.length), String(outer142), ...inner142s.map(String),
      ], { label, color, subordinate: false });
    }

    /**
     * Add ONE complete 3D hollow SHS/RHS steel tube running along X in [xStart, xEnd].
     * Optional `slots` array ([{ cx, cz, lenX, lenZ }] relative to xStart) cuts watertight
     * through-wall laser slots on the +Y flat wall (for interlocking castor bracket & gusset tabs!).
     */
    addHollowTube(W, D, wall, xStart, xEnd, slots, outerRadius) {
      const wEff = Math.max(10, Number(W) || 80);
      const dEff = Math.max(10, Number(D) || 80);
      const wallEff = Math.max(1, Math.min(Math.min(wEff, dEff) * 0.35, Number(wall) || 4));
      // Use explicit Admin outer corner radius R if provided, else EN 10219 default R_out = 2*t
      const reqOuterR = (outerRadius != null && isFinite(Number(outerRadius))) ? Number(outerRadius) : (wallEff * 2.0);
      const rOut = Math.max(0.4, Math.min(reqOuterR, Math.min(wEff, dEff) * 0.44));
      const rIn = Math.max(0.4, rOut - wallEff);
      const wIn = wEff - 2 * wallEff;
      const dIn = dEff - 2 * wallEff;

      const outerSegs = buildRoundedRectProfileYZ(wEff, dEff, rOut);
      const innerSegs = buildRoundedRectProfileYZ(wIn, dIn, rIn);

      // Prepare valid world-space slots on the +Y flat face (segment index 2: y = +wEff/2, z in [-dEff/2+rOut, +dEff/2-rOut])
      const zFlatMin = -dEff / 2 + rOut;
      const zFlatMax =  dEff / 2 - rOut;
      const worldSlots = [];
      if (Array.isArray(slots) && slots.length > 0) {
        for (const s of slots) {
          const sx0 = xStart + s.cx - s.lenX / 2;
          const sx1 = xStart + s.cx + s.lenX / 2;
          const sz0 = s.cz - s.lenZ / 2;
          const sz1 = s.cz + s.lenZ / 2;
          if (sx0 > xStart + 1 && sx1 < xEnd - 1 && sz0 > zFlatMin + 0.5 && sz1 < zFlatMax - 0.5 && sx1 > sx0 + 0.5 && sz1 > sz0 + 0.5) {
            worldSlots.push({ x0: sx0, x1: sx1, z0: sz0, z1: sz1 });
          }
        }
      }

      for (let idx = 0; idx < outerSegs.length; idx++) {
        if (idx === 2 && worldSlots.length > 0) {
          this.addSlottedWallFace(wEff / 2, xStart, xEnd, zFlatMin, zFlatMax, worldSlots, 'TUBE_OUT', 3);
        } else {
          this.addExtrudedSegmentSurface(outerSegs[idx], xStart, xEnd, 'TUBE_OUT', 3);
        }
      }
      for (let idx = 0; idx < innerSegs.length; idx++) {
        if (idx === 2 && worldSlots.length > 0) {
          this.addSlottedWallFace(wIn / 2, xStart, xEnd, zFlatMin, zFlatMax, worldSlots, 'TUBE_IN', 3);
        } else {
          this.addExtrudedSegmentSurface(innerSegs[idx], xStart, xEnd, 'TUBE_IN', 3);
        }
      }

      // 4 watertight through-wall pocket side faces for each rectangular laser slot
      if (worldSlots.length > 0) {
        const yIn = wIn / 2;
        const yOut = wEff / 2;
        for (const s of worldSlots) {
          this.addFlatQuadSurface([s.x0, yIn, s.z0], [s.x0, yOut, s.z0], [s.x0, yIn, s.z1], [s.x0, yOut, s.z1], 'SLOT_W', 3);
          this.addFlatQuadSurface([s.x1, yIn, s.z0], [s.x1, yOut, s.z0], [s.x1, yIn, s.z1], [s.x1, yOut, s.z1], 'SLOT_W', 3);
          this.addFlatQuadSurface([s.x0, yIn, s.z0], [s.x1, yIn, s.z0], [s.x0, yOut, s.z0], [s.x1, yOut, s.z0], 'SLOT_W', 3);
          this.addFlatQuadSurface([s.x0, yIn, s.z1], [s.x1, yIn, s.z1], [s.x0, yOut, s.z1], [s.x1, yOut, s.z1], 'SLOT_W', 3);
        }
      }

      // Two watertight hollow end-cap faces at xStart and xEnd
      this.addHollowEndCap(xStart, wEff, dEff, outerSegs, innerSegs, 3);
      this.addHollowEndCap(xEnd, wEff, dEff, outerSegs, innerSegs, 3);
    }

    /**
     * Serialize complete 80-column fixed-width IGES 5.3 ASCII file.
     */
    build() {
      const sLines = this.startLines.map((txt, idx) =>
        padRight(txt, 72) + 'S' + padLeft(idx + 1, 7)
      );

      const ts = igesTimestamp();
      const globalFields = [
        '1H,',
        '1H;',
        hollerith(this.productId),
        hollerith(this.fileName),
        hollerith('Dalmafence_WTG_CAD'),
        hollerith('IGES_5.3_JS'),
        '32',
        '38',
        '6',
        '308',
        '15',
        hollerith(this.productId),
        '1.0',
        '2',          // Units = Millimeters (MM)
        '2HMM',       // Unit Name = MM
        '1',
        '0.1',
        hollerith(ts),
        '0.001',      // Min resolution = 0.001 mm
        n(this.maxCoord),
        hollerith('Dalmafence'),
        hollerith('Dalmafence'),
        '11',         // IGES Version 5.3
        '0',
        hollerith(ts),
      ];
      const gStr = globalFields.join(',') + ';';
      const gChunks = [];
      let gCur = '';
      const gParts = gStr.split(',');
      for (let i = 0; i < gParts.length; i++) {
        const piece = i < gParts.length - 1 ? gParts[i] + ',' : gParts[i];
        if (gCur.length + piece.length <= 72) {
          gCur += piece;
        } else {
          if (gCur.length > 0) gChunks.push(gCur);
          gCur = piece;
        }
      }
      if (gCur.length > 0) gChunks.push(gCur);

      const gLines = gChunks.map((chunk, idx) =>
        padRight(chunk, 72) + 'G' + padLeft(idx + 1, 7)
      );

      const tLine =
        'S' + padLeft(sLines.length, 7) +
        'G' + padLeft(gLines.length, 7) +
        'D' + padLeft(this.dLines.length, 7) +
        'P' + padLeft(this.pLines.length, 7) +
        ' '.repeat(40) +
        'T' + padLeft(1, 7);

      return [...sLines, ...gLines, ...this.dLines, ...this.pLines, tLine, ''].join('\r\n');
    }
  }

  /**
   * Export ONE single cut leg tube as IGES 5.3 (.igs) along X in [0, lengthMm].
   * Optional `slots` cuts matching through-wall tab slots for the combo castor bracket & gussets!
   */
  function exportSingleTubeIGS(W, D, wall, lengthMm, fileName, slots, outerRadius) {
    const rOutVal = (outerRadius != null && isFinite(Number(outerRadius))) ? Number(outerRadius) : (Number(wall) || 4) * 2;
    const fn = fileName || `CIJEV_${Math.round(W)}x${Math.round(D)}x${wall}_L${Math.round(lengthMm)}mm.igs`;
    const w = new IgesWriter(`SHS_${Math.round(W)}x${Math.round(D)}x${wall}`, fn, Math.max(1000, lengthMm));
    const slotNote = (Array.isArray(slots) && slots.length > 0) ? ` | LASER SLOTS: ${slots.length}` : '';
    w.startLines.push(`PROFILE: SHS/RHS ${W}x${D}x${wall} MM (R_OUT=${n(rOutVal)} MM) | CUT LENGTH: ${Math.round(lengthMm)} MM${slotNote}`);
    w.addHollowTube(W, D, wall, 0, lengthMm, slots, rOutVal);
    return w.build();
  }

  /**
   * Export ONE nested stock bar (3 m or 6 m) as IGES 5.3 (.igs) containing all cut tubes
   * laid out sequentially along X starting at X=0, leaving the final 300 mm (30 cm) dead zone uncut!
   */
  function exportNestedBarIGS(bar, W, D, wall, fileName, outerRadius) {
    const rOutVal = (outerRadius != null && isFinite(Number(outerRadius))) ? Number(outerRadius) : (Number(wall) || 4) * 2;
    const fn = fileName || `NEST_CIJEV_${bar.index}_${bar.spec.id}_${Math.round(W)}x${Math.round(D)}x${wall}.igs`;
    const w = new IgesWriter(`BAR${bar.index}_${bar.spec.id}_${Math.round(W)}x${Math.round(D)}x${wall}`, fn, bar.lengthMm);
    const gapMm = bar.pieces.length > 1 ? Math.max(0, Math.round((bar.pieces[1].xStart - bar.pieces[0].xEnd) * 100) / 100) : 0;
    const gapNote = gapMm <= 0.001 ? 'COMMON-LINE CUT (0 MM GAP)' : `INTER-PIECE GAP: ${gapMm} MM`;
    const totalSlots = bar.pieces.reduce((acc, p) => acc + (Array.isArray(p.slots) ? p.slots.length : 0), 0);
    w.startLines.push(
      `BAR #${bar.index}: ${bar.lengthMm} MM STOCK | USABLE: ${bar.usableLenMm} MM | CHUCK DEAD ZONE: ${bar.deadZoneMm} MM | ${gapNote}`
    );
    w.startLines.push(
      `PROFILE: ${W}x${D}x${wall} MM (R_OUT=${n(rOutVal)} MM) | PIECES: ${bar.pieces.length} | SLOTS: ${totalSlots} | UTILIZATION: ${bar.utilizationPct.toFixed(1)}%`
    );
    for (const p of bar.pieces) {
      w.addHollowTube(W, D, wall, p.xStart, p.xEnd, p.slots, rOutVal);
    }
    return w.build();
  }

  global.WTG = global.WTG || {};
  global.WTG.IGES = {
    IgesWriter,
    exportSingleTubeIGS,
    exportNestedBarIGS,
  };
})(window);
