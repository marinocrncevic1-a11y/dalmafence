/* ============================================================================
 * view2d.js — Interactive 2D Laser Sheet Nesting & Flat-Pattern Bend Inspector
 * Renders exact CypCut contours (CUT = Green, ENGRAVE/BEND = Pink dashed),
 * Tab & Slot cutouts, Ø13 holes, bend annotations, and sheet utilization.
 * ========================================================================== */
(function (global) {
  'use strict';

  class StairsView2D {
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
          this.tooltip.style.left = `${Math.min(rect.width - 230, mx + 14)}px`;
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

    setTheme(theme) {
      this.theme = theme;
      this.render();
    }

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

    setMode(mode) {
      this.mode = mode;
      this.render();
    }

    setSheetIndex(idx) {
      this.activeSheetIndex = idx;
      this.render();
    }

    setPartIndex(idx) {
      this.activePartIndex = idx;
      this.render();
    }

    _drawPrim(ctx, p, sx, sy, scale, flipH) {
      const tx = (x) => sx + x * scale;
      const ty = (y) => sy + (flipH - y) * scale;
      if (p.type === 'LINE') {
        ctx.beginPath();
        ctx.moveTo(tx(p.x1), ty(p.y1));
        ctx.lineTo(tx(p.x2), ty(p.y2));
        ctx.stroke();
      } else if (p.type === 'ARC') {
        // Note: Y is inverted on canvas -> angles flip sign and ccw flips!
        ctx.beginPath();
        ctx.arc(tx(p.cx), ty(p.cy), p.r * scale, -p.startAngle, -p.endAngle, p.ccw);
        ctx.stroke();
      }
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

      // Subtle CAD dot grid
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

      // Steel sheet plate background
      ctx.fillStyle = isLight ? '#e4e8e6' : '#13201e';
      ctx.strokeStyle = isLight ? '#6e7f7b' : '#c4a464';
      ctx.lineWidth = 1.6;
      ctx.fillRect(ox, oy, drawW, drawH);
      ctx.strokeRect(ox, oy, drawW, drawH);

      // Sheet margin dashed border
      const mPx = (n.sheetMargin || 10) * scale;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = isLight ? 'rgba(20,38,34,0.22)' : 'rgba(196,164,100,0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + mPx, oy + mPx, drawW - mPx * 2, drawH - mPx * 2);
      ctx.restore();

      // Sheet dimension labels
      ctx.fillStyle = isLight ? '#162421' : '#e5c870';
      ctx.font = '600 12px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`LIM #${sheet.index}  •  ${sheet.width} × ${sheet.height} mm  •  t = ${this.model.metrics.thickness} mm  •  Iskorištenost: ${sheet.utilizationPct}%`, cssW / 2, oy - 16);

      ctx.fillStyle = isLight ? '#4b5e5a' : '#8aa39e';
      ctx.font = '11px JetBrains Mono, Consolas, monospace';
      ctx.fillText(`${sheet.width} mm`, ox + drawW / 2, oy + drawH + 20);

      ctx.save();
      ctx.translate(ox - 18, oy + drawH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${sheet.height} mm`, 0, 0);
      ctx.restore();

      const tp = global.SMS.Nesting.transformPoint;
      const tpr = global.SMS.Nesting.transformPrimitive;

      const cutColor = isLight ? '#0d7a3e' : '#34d399';
      const fillByCat = {
        tread: isLight ? 'rgba(13, 122, 62, 0.10)' : 'rgba(52, 211, 153, 0.10)',
        stringer: isLight ? 'rgba(166, 133, 70, 0.14)' : 'rgba(212, 175, 55, 0.13)',
        plate: isLight ? 'rgba(31, 100, 92, 0.16)' : 'rgba(94, 234, 212, 0.15)',
      };
      const bendColor = isLight ? '#c02678' : '#ff7fbf';

      for (const pl of sheet.placements) {
        const part = pl.part;
        const bx = ox + pl.x * scale;
        const by = oy + (sheet.height - (pl.y + pl.h)) * scale;
        const bw = pl.w * scale;
        const bh = pl.h * scale;

        // Subtle fill box
        ctx.fillStyle = fillByCat[part.category] || fillByCat.tread;
        ctx.fillRect(bx, by, bw, bh);

        // Outer CUT contour
        ctx.strokeStyle = cutColor;
        ctx.lineWidth = 1.35;
        for (const p of part.outer) {
          this._drawPrim(ctx, tpr(p, part, pl.x, pl.y, pl.rotated), ox, oy, scale, sheet.height);
        }

        // Interior slots CUT
        ctx.strokeStyle = isLight ? '#b83232' : '#fb7185';
        ctx.lineWidth = 1.1;
        for (const c of (part.cutouts || [])) {
          for (const p of c.primitives) {
            this._drawPrim(ctx, tpr(p, part, pl.x, pl.y, pl.rotated), ox, oy, scale, sheet.height);
          }
        }

        // Holes Ø13 CUT
        ctx.strokeStyle = isLight ? '#0d7a3e' : '#5eead4';
        ctx.lineWidth = 1.2;
        for (const h of (part.holes || [])) {
          const pt = tp(h.cx, h.cy, part, pl.x, pl.y, pl.rotated);
          ctx.beginPath();
          ctx.arc(ox + pt.x * scale, oy + (sheet.height - pt.y) * scale, Math.max(1.5, h.r * scale), 0, Math.PI * 2);
          ctx.stroke();
        }

        // Bend lines (ENGRAVE pink dashed)
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = bendColor;
        ctx.lineWidth = 1.05;
        for (const b of (part.bendLines || [])) {
          const p1 = tp(b.x1, b.y1, part, pl.x, pl.y, pl.rotated);
          const p2 = tp(b.x2, b.y2, part, pl.x, pl.y, pl.rotated);
          ctx.beginPath();
          ctx.moveTo(ox + p1.x * scale, oy + (sheet.height - p1.y) * scale);
          ctx.lineTo(ox + p2.x * scale, oy + (sheet.height - p2.y) * scale);
          ctx.stroke();
        }
        ctx.restore();

        // Label inside part
        if (bw > 38 && bh > 16) {
          ctx.save();
          ctx.fillStyle = isLight ? '#162421' : '#f3e7c6';
          ctx.font = `600 ${Math.max(8, Math.min(11, bh * 0.35))}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.translate(bx + bw / 2, by + bh / 2);
          if (bh > bw * 1.6) ctx.rotate(-Math.PI / 2);
          ctx.fillText(pl.label, 0, 0);
          ctx.restore();
        }

        this._hitBoxes.push({
          x: bx, y: by, w: bw, h: bh,
          html: `<strong>${pl.label}</strong><br>${part.nameHr}<br>Razvijeno: ${part.flatW} × ${part.flatH} mm<br>Savijanja: ${part.bends}× 90° (R${this.model.metrics.bendRadius}, K=${this.model.metrics.kFactor})<br>Masa: ${part.massKgEach} kg`,
        });
      }
    }

    _renderSinglePart(ctx, cssW, cssH, isLight) {
      const part = this.model.parts[this.activePartIndex] || this.model.parts[0];
      if (!part) return;
      const m = this.model.metrics;

      const padX = 72, padY = 66;
      const scale = Math.min((cssW - padX * 2) / part.flatW, (cssH - padY * 2) / part.flatH);
      const drawW = part.flatW * scale;
      const drawH = part.flatH * scale;
      const ox = (cssW - drawW) / 2;
      const oy = (cssH - drawH) / 2 + 6;

      // Bounding box helper
      ctx.fillStyle = isLight ? 'rgba(24,66,60,0.05)' : 'rgba(52,211,153,0.07)';
      ctx.fillRect(ox, oy, drawW, drawH);

      // Outer CUT
      ctx.strokeStyle = isLight ? '#0d7a3e' : '#34d399';
      ctx.lineWidth = 2;
      for (const p of part.outer) {
        this._drawPrim(ctx, p, ox, oy, scale, part.flatH);
      }

      // Slots
      ctx.strokeStyle = isLight ? '#b83232' : '#fb7185';
      ctx.lineWidth = 1.6;
      for (const c of (part.cutouts || [])) {
        for (const p of c.primitives) {
          this._drawPrim(ctx, p, ox, oy, scale, part.flatH);
        }
      }

      // Holes
      ctx.strokeStyle = isLight ? '#0d7a3e' : '#5eead4';
      ctx.lineWidth = 1.6;
      for (const h of (part.holes || [])) {
        ctx.beginPath();
        ctx.arc(ox + h.cx * scale, oy + (part.flatH - h.cy) * scale, Math.max(2.5, h.r * scale), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Bend lines with labels
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = isLight ? '#c02678' : '#ff7fbf';
      ctx.lineWidth = 1.5;
      for (const b of (part.bendLines || [])) {
        const yPx = oy + (part.flatH - b.y1) * scale;
        ctx.beginPath();
        ctx.moveTo(ox + b.x1 * scale, yPx);
        ctx.lineTo(ox + b.x2 * scale, oy + (part.flatH - b.y2) * scale);
        ctx.stroke();

        ctx.fillStyle = isLight ? '#c02678' : '#ff99cc';
        ctx.font = '600 10px JetBrains Mono, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`▲ ${b.dir} ${b.angle}° R${b.r} (K=${m.kFactor})`, ox + 8, yPx - 4);
      }
      ctx.restore();

      // Header & overall dimensions
      ctx.fillStyle = isLight ? '#162421' : '#e5c870';
      ctx.font = '700 13px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${part.id} — ${part.nameHr} (×${part.qty} kom)`, cssW / 2, oy - 26);

      ctx.fillStyle = isLight ? '#4b5e5a' : '#a6c4bf';
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText(`t = ${part.thickness} mm  |  K = ${m.kFactor}  |  R = ${m.bendRadius} mm  |  BA = ${m.bendAllowance90} mm  |  BD = ${m.bendDeduction90} mm`, cssW / 2, oy - 10);

      // Width dimension
      ctx.fillStyle = isLight ? '#162421' : '#d6bc86';
      ctx.font = '600 12px JetBrains Mono, monospace';
      ctx.fillText(`↔ ${part.flatW} mm`, ox + drawW / 2, oy + drawH + 22);

      // Height dimension
      ctx.save();
      ctx.translate(ox - 20, oy + drawH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`↕ ${part.flatH} mm`, 0, 0);
      ctx.restore();
    }
  }

  global.SMS = global.SMS || {};
  global.SMS.View2D = StairsView2D;
})(window);
