/* ============================================================================
 * view2d.js — Interactive 2D Laser Sheet Nesting & Flat-Pattern Bend Inspector
 * Renders exact CypCut contours (CUT = Green, Laser pattern cutouts,
 * Ø9/Ø8 mounting holes = Teal, Bend lines = Pink dashed), with hover tooltips.
 * ========================================================================== */
(function (global) {
  'use strict';

  class FenceView2D {
    constructor(canvasEl, tooltipEl) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.tooltip = tooltipEl;
      this.mode = 'nesting'; // 'nesting' | 'part'
      this.activeSheetIndex = 0;
      this.activePartIndex = 0;
      this.model = null;
      this.theme = 'dark';
      this._hitBoxes = [];

      this._bindEvents();
    }

    _bindEvents() {
      this.canvas.addEventListener('mousemove', (e) => {
        if (!this.tooltip || !this._hitBoxes.length) return;
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const hit = this._hitBoxes.find(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
        if (hit) {
          this.tooltip.style.display = 'block';
          this.tooltip.style.left = `${Math.min(rect.width - 240, mx + 14)}px`;
          this.tooltip.style.top = `${Math.max(8, my - 12)}px`;
          this.tooltip.innerHTML = hit.html;
        } else {
          this.tooltip.style.display = 'none';
        }
      });
      this.canvas.addEventListener('mouseleave', () => {
        if (this.tooltip) this.tooltip.style.display = 'none';
      });
    }

    setTheme(theme) { this.theme = theme; this.render(); }
    setMode(mode) { this.mode = mode; this.render(); }
    setSheetIndex(idx) { this.activeSheetIndex = idx; this.render(); }
    setPartIndex(idx) { this.activePartIndex = idx; this.render(); }

    setModel(model) {
      this.model = model;
      if (model && model.nesting && this.activeSheetIndex >= model.nesting.sheets.length) {
        this.activeSheetIndex = 0;
      }
      if (model && this.activePartIndex >= model.parts.length) {
        this.activePartIndex = 0;
      }
      this.render();
    }

    render() {
      if (!this.model || !this.canvas) return;
      const parent = this.canvas.parentElement;
      const cssW = Math.max(320, parent.clientWidth || 700);
      const cssH = Math.max(280, parent.clientHeight || 480);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;

      const ctx = this.ctx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._hitBoxes = [];

      const isLight = this.theme === 'light';
      ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.fillStyle = isLight ? 'rgba(20,38,34,0.08)' : 'rgba(212,175,55,0.08)';
      for (let gx = 20; gx < cssW; gx += 28) {
        for (let gy = 20; gy < cssH; gy += 28) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      if (this.mode === 'nesting') {
        this._renderNestingSheet(ctx, cssW, cssH, isLight);
      } else {
        this._renderSinglePart(ctx, cssW, cssH, isLight);
      }
    }

    _drawPart(ctx, part, ox, oy, scale, rotated, isLight) {
      const tx = (x, y) => {
        if (!rotated) return ox + x * scale;
        return ox + (part.height - y) * scale;
      };
      const ty = (x, y) => {
        if (!rotated) return oy + (part.height - y) * scale;
        return oy + (part.width - x) * scale;
      };

      // Helper to trace an ordered chain of LINE / ARC entities in part coordinates
      const traceEntChain = (ents) => {
        ctx.beginPath();
        let started = false;
        for (const p of ents) {
          if (p.type === 'LINE') {
            const x1 = tx(p.x1, p.y1), y1 = ty(p.x1, p.y1);
            const x2 = tx(p.x2, p.y2), y2 = ty(p.x2, p.y2);
            if (!started) { ctx.moveTo(x1, y1); started = true; }
            else ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
          } else if (p.type === 'ARC') {
            const steps = 12;
            let span = p.a1 - p.a0;
            if (span <= 0) span += 360;
            for (let k = 0; k <= steps; k++) {
              const rad = ((p.a0 + (span * k) / steps) * Math.PI) / 180;
              const px = tx(p.cx + p.r * Math.cos(rad), p.cy + p.r * Math.sin(rad));
              const py = ty(p.cx + p.r * Math.cos(rad), p.cy + p.r * Math.sin(rad));
              if (!started) { ctx.moveTo(px, py); started = true; }
              else ctx.lineTo(px, py);
            }
          }
        }
        ctx.closePath();
      };

      // Filled silhouette
      if (part.outer && part.outer.length) {
        traceEntChain(part.outer);
        ctx.fillStyle = isLight ? 'rgba(24, 66, 60, 0.10)' : 'rgba(52, 211, 153, 0.09)';
        ctx.fill();
        ctx.strokeStyle = isLight ? '#0e7c56' : '#34d399';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Pattern cutouts (CUT = Green / Dark cutout fill — native bezierCurveTo / exact ARC cutouts!)
      if (part.cutoutEnts && part.cutoutEnts.length) {
        traceEntChain(part.cutoutEnts);
        ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
        ctx.strokeStyle = isLight ? '#0e7c56' : '#34d399';
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();
      } else if (part.curveCutouts && part.curveCutouts.length) {
        ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
        ctx.strokeStyle = isLight ? '#0e7c56' : '#34d399';
        ctx.lineWidth = Math.max(0.85, Math.min(1.4, scale * 1.1));
        for (const clp of part.curveCutouts) {
          if (!clp || !clp.length) continue;
          ctx.beginPath();
          for (let i = 0; i < clp.length; i++) {
            const s = clp[i];
            if (i === 0) ctx.moveTo(tx(s[1], s[2]), ty(s[1], s[2]));
            if (s[0] === 'C') {
              ctx.bezierCurveTo(tx(s[3], s[4]), ty(s[3], s[4]), tx(s[5], s[6]), ty(s[5], s[6]), tx(s[7], s[8]), ty(s[7], s[8]));
            } else {
              ctx.lineTo(tx(s[3], s[4]), ty(s[3], s[4]));
            }
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (part.cutouts && part.cutouts.length) {
        ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
        ctx.strokeStyle = isLight ? '#0e7c56' : '#34d399';
        ctx.lineWidth = Math.max(0.85, Math.min(1.4, scale * 1.1));
        for (const lp of part.cutouts) {
          if (lp.length < 3) continue;
          ctx.beginPath();
          for (let i = 0; i < lp.length; i++) {
            const sx = tx(lp[i][0], lp[i][1]);
            const sy = ty(lp[i][0], lp[i][1]);
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Circular holes (Ø12 LED / Ø8 baseplate = Teal)
      if (part.holes && part.holes.length) {
        ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
        ctx.strokeStyle = isLight ? '#0f766e' : '#5eead4';
        ctx.lineWidth = 1.4;
        for (const h of part.holes) {
          const cx = tx(h.cx, h.cy), cy = ty(h.cx, h.cy);
          const r = Math.max(2.2, h.r * scale);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Vertical stadium mounting slots (9×30 mm = Teal)
      if (part.slots && part.slots.length) {
        ctx.fillStyle = isLight ? '#f3f1ec' : '#0b1211';
        ctx.strokeStyle = isLight ? '#0f766e' : '#5eead4';
        ctx.lineWidth = 1.4;
        for (const sl of part.slots) {
          const halfL = (sl.travel || 0) * 0.5;
          const rPx = Math.max(2.0, sl.r * scale);
          const c1x = tx(sl.cx, sl.cy + halfL), c1y = ty(sl.cx, sl.cy + halfL);
          const c2x = tx(sl.cx, sl.cy - halfL), c2y = ty(sl.cx, sl.cy - halfL);
          ctx.beginPath();
          if (!rotated) {
            ctx.arc(c1x, c1y, rPx, Math.PI, 0, false);
            ctx.arc(c2x, c2y, rPx, 0, Math.PI, false);
          } else {
            ctx.arc(c1x, c1y, rPx, Math.PI * 0.5, Math.PI * 1.5, false);
            ctx.arc(c2x, c2y, rPx, -Math.PI * 0.5, Math.PI * 0.5, false);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Bend lines (ENGRAVE / BEND = Pink dashed)
      if (part.bendLines && part.bendLines.length) {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = '#ff7fbf';
        ctx.lineWidth = 1.3;
        for (const b of part.bendLines) {
          ctx.beginPath();
          ctx.moveTo(tx(b.x1, b.y1), ty(b.x1, b.y1));
          ctx.lineTo(tx(b.x2, b.y2), ty(b.x2, b.y2));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _renderNestingSheet(ctx, cssW, cssH, isLight) {
      const n = this.model.nesting;
      if (!n || !n.sheets || !n.sheets.length) return;
      const sheet = n.sheets[this.activeSheetIndex] || n.sheets[0];

      const padX = 56, padY = 58;
      const scale = Math.min((cssW - padX * 2) / sheet.width, (cssH - padY * 2) / sheet.height);
      const drawW = sheet.width * scale;
      const drawH = sheet.height * scale;
      const ox = (cssW - drawW) / 2;
      const oy = (cssH - drawH) / 2 + 8;

      // Steel sheet background
      ctx.fillStyle = isLight ? '#e4e8e6' : '#13201e';
      ctx.strokeStyle = isLight ? '#6e7f7b' : '#c4a464';
      ctx.lineWidth = 1.6;
      ctx.fillRect(ox, oy, drawW, drawH);
      ctx.strokeRect(ox, oy, drawW, drawH);

      // Sheet margin
      const mPx = (n.sheetMargin || 10) * scale;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isLight ? 'rgba(20,38,34,0.22)' : 'rgba(196,164,100,0.25)';
      ctx.strokeRect(ox + mPx, oy + mPx, drawW - 2 * mPx, drawH - 2 * mPx);
      ctx.restore();

      // Header text
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      ctx.fillStyle = isLight ? '#162421' : '#e5c870';
      ctx.fillText(
        `LIM #${sheet.index}/${n.sheets.length} — ${sheet.label} (t = ${sheet.thickness} mm)  •  Iskorištenost: ${sheet.utilizationPct}%  •  Otpad: ${sheet.scrapPct}%`,
        ox, oy - 14
      );

      for (const pl of sheet.placements) {
        const px = ox + pl.x * scale;
        const py = oy + (sheet.height - pl.y - pl.h) * scale;
        this._drawPart(ctx, pl.part, px, py, scale, pl.rotated, isLight);

        this._hitBoxes.push({
          x: px, y: py, w: pl.w * scale, h: pl.h * scale,
          html: `<strong>${pl.part.name} (#${pl.instanceIndex})</strong><br/>` +
            `Razvijena mjera: ${pl.part.width} × ${pl.part.height} mm${pl.rotated ? ' (rot. 90°)' : ''}<br/>` +
            `Debljina: ${pl.part.thickness} mm • Savijanja: ${pl.part.bendsPerPc}×<br/>` +
            `Masa: ${pl.part.weightPerPcKg} kg • Rezanje: ${(pl.part.cutLengthMm / 1000).toFixed(1)} m`,
        });
      }
    }

    _renderSinglePart(ctx, cssW, cssH, isLight) {
      const part = this.model.parts[this.activePartIndex] || this.model.parts[0];
      if (!part) return;

      const padX = 74, padY = 74;
      const scale = Math.min((cssW - padX * 2) / part.width, (cssH - padY * 2) / part.height);
      const drawW = part.width * scale;
      const drawH = part.height * scale;
      const ox = (cssW - drawW) / 2;
      const oy = (cssH - drawH) / 2 + 6;

      this._drawPart(ctx, part, ox, oy, scale, false, isLight);

      // Header info
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      ctx.fillStyle = isLight ? '#162421' : '#e5c870';
      ctx.fillText(
        `${part.name}  •  Razvijeno: ${part.width} × ${part.height} mm  •  t=${part.thickness} mm  •  ${part.qty} kom`,
        24, 26
      );

      // Overall dimension lines (Width top, Height right)
      ctx.strokeStyle = isLight ? '#162421' : '#c4a464';
      ctx.fillStyle = isLight ? '#162421' : '#e5c870';
      ctx.lineWidth = 1;
      ctx.font = 'bold 11.5px Consolas, monospace';

      // Top width dim
      const dimY = oy - 18;
      ctx.beginPath();
      ctx.moveTo(ox, dimY); ctx.lineTo(ox + drawW, dimY);
      ctx.moveTo(ox, dimY - 4); ctx.lineTo(ox, dimY + 4);
      ctx.moveTo(ox + drawW, dimY - 4); ctx.lineTo(ox + drawW, dimY + 4);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillText(`${part.width} mm`, ox + drawW / 2, dimY - 6);

      // Right height dim
      const dimX = ox + drawW + 20;
      ctx.beginPath();
      ctx.moveTo(dimX, oy); ctx.lineTo(dimX, oy + drawH);
      ctx.moveTo(dimX - 4, oy); ctx.lineTo(dimX + 4, oy);
      ctx.moveTo(dimX - 4, oy + drawH); ctx.lineTo(dimX + 4, oy + drawH);
      ctx.stroke();
      ctx.save();
      ctx.translate(dimX + 14, oy + drawH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${part.height} mm`, 0, 0);
      ctx.restore();
      ctx.textAlign = 'left';

      // Bend & parametric hole/slot summary line
      if (part.faceRect && part.bendLines.length) {
        const fr = part.faceRect;
        const m = this.model.metrics;
        const slotH = Math.round((m.panelSlotTravel || 21) + (m.panelHoleDia || 9));
        ctx.font = '11px Consolas, monospace';
        ctx.fillStyle = '#ff7fbf';
        ctx.textAlign = 'center';
        ctx.fillText(
          `LICE: ${Math.round(fr.w)} × ${Math.round(fr.h)} mm · ${part.bendsPerPc}× sav. (${m.flangeDepth}${m.enableReturnLip ? '+' + m.returnLip + ' LED' : ''}) · Šlic ${m.panelHoleDia}×${slotH} @ ${m.holeFromEdge} mm · Ø${m.ledHoleDia || 12} @ ${m.ledHoleFromTop || 10} mm · Centar pera ${m.holeFromFront} mm`,
          ox + (fr.x0 + fr.w / 2) * scale,
          oy + drawH + 22
        );
        ctx.textAlign = 'left';
      }
    }
  }

  global.SMF = global.SMF || {};
  global.SMF.View2D = FenceView2D;
})(window);
