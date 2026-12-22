/* ============================================================================
 * view2d.js — Interactive SVG 2D Laser CAD Viewport
 *
 * Features:
 *  - Exact SVG path rendering of LINE + native ARC dog-bone reliefs
 *  - Smooth zoom-to-cursor (wheel) & drag pan + Reset Zoom / Fit-to-View
 *  - Hover Part Highlighting + Floating Part Info Tooltip
 *  - Interactive "Holes" Delete Tool (click any hole to remove across copies)
 *  - Interactive "Ruler" Measurement Tool (Shift ortho-snap, ESC cancel,
 *    automatic snap to hole centers & corners)
 * ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) {
        node.setAttribute(k, attrs[k]);
      }
    }
    return node;
  }

  function normalizeAngle(a) {
    const TWO_PI = Math.PI * 2;
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  /**
   * Transform a local CAD point (x, y) by optional 90° CCW rotation and translation (ox, oy).
   */
  function transformPt(x, y, ox, oy, rot) {
    if (rot === 90) {
      return { x: ox - y, y: oy + x };
    }
    return { x: ox + x, y: oy + y };
  }

  /**
   * Convert array of CAD primitives (Y-up) into SVG path `d` string (Y-down).
   * Applies optional 90° CCW rotation around (0, 0), offsets by (ox, oy) in CAD coordinates,
   * then maps (x, y) -> (x, -y).
   */
  function primsToSvgPath(prims, ox, oy, rot) {
    if (!prims || prims.length === 0) return '';
    const d = [];
    let hasStart = false;
    const angleOff = rot === 90 ? Math.PI / 2 : 0;

    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      if (p.type === 'LINE') {
        const p1 = transformPt(p.x1, p.y1, ox, oy, rot);
        const p2 = transformPt(p.x2, p.y2, ox, oy, rot);
        const x1 = p1.x, y1 = -p1.y;
        const x2 = p2.x, y2 = -p2.y;
        if (!hasStart) {
          d.push(`M ${x1.toFixed(3)} ${y1.toFixed(3)}`);
          hasStart = true;
        } else {
          d.push(`L ${x1.toFixed(3)} ${y1.toFixed(3)}`);
        }
        d.push(`L ${x2.toFixed(3)} ${y2.toFixed(3)}`);
      } else if (p.type === 'ARC') {
        const c = transformPt(p.cx, p.cy, ox, oy, rot);
        const sa = p.startAngle + angleOff;
        const ea = p.endAngle + angleOff;
        const sx = c.x + p.r * Math.cos(sa);
        const sy = -(c.y + p.r * Math.sin(sa));
        const ex = c.x + p.r * Math.cos(ea);
        const ey = -(c.y + p.r * Math.sin(ea));
        const sweep = p.ccw
          ? normalizeAngle(p.endAngle - p.startAngle)
          : normalizeAngle(p.startAngle - p.endAngle);
        const largeArc = sweep > Math.PI ? 1 : 0;
        const sweepFlag = p.ccw ? 0 : 1; // Y-flip inverts angular handedness

        if (!hasStart) {
          d.push(`M ${sx.toFixed(3)} ${sy.toFixed(3)}`);
          hasStart = true;
        }
        d.push(`A ${p.r.toFixed(3)} ${p.r.toFixed(3)} 0 ${largeArc} ${sweepFlag} ${ex.toFixed(3)} ${ey.toFixed(3)}`);
      }
    }
    d.push('Z');
    return d.join(' ');
  }

  class View2D {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.onRemoveHole = options.onRemoveHole || (() => {});
      this.onHoverPart = options.onHoverPart || (() => {});
      this.onToolChange = options.onToolChange || (() => {});

      this.model = null;
      this.activeTool = 'none'; // 'none' | 'holes' | 'ruler'
      this.hoveredInstanceId = null;

      // ViewBox in SVG units (1 unit = 1 mm)
      this.vb = { x: -1200, y: -2000, w: 2400, h: 4000 };
      this.hasInitialFit = false;

      // Panning state
      this.isPanning = false;
      this.panStartClient = null;
      this.panStartVb = null;

      // Ruler state
      this.rulerStart = null; // { x, y } in CAD mm
      this.rulerEnd = null;
      this.rulerPinned = false;
      this.shiftDown = false;
      this.snapPoints = [];

      this._buildDOM();
      this._bindEvents();
    }

    _buildDOM() {
      this.svg = el('svg', {
        class: 'cad-svg',
        preserveAspectRatio: 'xMidYMid meet',
      });
      this.gridLayer = el('g', { class: 'cad-grid-layer' });
      this.sheetsLayer = el('g', { class: 'cad-sheets-layer' });
      this.partsLayer = el('g', { class: 'cad-parts-layer' });
      this.overlayLayer = el('g', { class: 'cad-overlay-layer' });

      this.svg.appendChild(this.gridLayer);
      this.svg.appendChild(this.sheetsLayer);
      this.svg.appendChild(this.partsLayer);
      this.svg.appendChild(this.overlayLayer);
      this.container.appendChild(this.svg);
    }

    _bindEvents() {
      // Wheel zoom toward cursor
      this.svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const pt = this._clientToSvg(e.clientX, e.clientY);
        const factor = e.deltaY > 0 ? 1.14 : 1 / 1.14;
        const newW = Math.max(40, Math.min(30000, this.vb.w * factor));
        const newH = Math.max(40, Math.min(30000, this.vb.h * factor));
        const ratioX = (pt.x - this.vb.x) / this.vb.w;
        const ratioY = (pt.y - this.vb.y) / this.vb.h;
        this.vb.x = pt.x - ratioX * newW;
        this.vb.y = pt.y - ratioY * newH;
        this.vb.w = newW;
        this.vb.h = newH;
        this._applyViewBox();
      }, { passive: false });

      // Pointer down for pan or ruler
      this.svg.addEventListener('pointerdown', (e) => {
        if (e.button === 1 || (e.button === 0 && this.activeTool === 'none')) {
          this.isPanning = true;
          this.panStartClient = { x: e.clientX, y: e.clientY };
          this.panStartVb = { ...this.vb };
          this.svg.classList.add('is-panning');
          this.svg.setPointerCapture(e.pointerId);
          return;
        }
        if (e.button === 0 && this.activeTool === 'ruler') {
          const cadPt = this._getSnappedCadPoint(e.clientX, e.clientY);
          if (!this.rulerStart || this.rulerPinned) {
            this.rulerStart = cadPt;
            this.rulerEnd = cadPt;
            this.rulerPinned = false;
          } else {
            this.rulerEnd = this._applyShiftOrtho(this.rulerStart, cadPt);
            this.rulerPinned = true;
          }
          this._renderRuler();
        }
      });

      this.svg.addEventListener('pointermove', (e) => {
        if (this.isPanning && this.panStartClient) {
          const rect = this.svg.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;
          // Preserve aspect ratio scale
          const scale = Math.max(this.vb.w / rect.width, this.vb.h / rect.height);
          const dx = (e.clientX - this.panStartClient.x) * scale;
          const dy = (e.clientY - this.panStartClient.y) * scale;
          this.vb.x = this.panStartVb.x - dx;
          this.vb.y = this.panStartVb.y - dy;
          this._applyViewBox();
          return;
        }
        if (this.activeTool === 'ruler' && this.rulerStart && !this.rulerPinned) {
          const cadPt = this._getSnappedCadPoint(e.clientX, e.clientY);
          this.rulerEnd = this._applyShiftOrtho(this.rulerStart, cadPt);
          this._renderRuler();
        }
      });

      const endPan = () => {
        if (this.isPanning) {
          this.isPanning = false;
          this.svg.classList.remove('is-panning');
        }
      };
      this.svg.addEventListener('pointerup', endPan);
      this.svg.addEventListener('pointercancel', endPan);
      this.svg.addEventListener('pointerleave', () => {
        endPan();
        this.onHoverPart(null, null);
      });

      window.addEventListener('keydown', (e) => {
        if (e.key === 'Shift') this.shiftDown = true;
        if (e.key === 'Escape') {
          if (this.activeTool === 'ruler') {
            if (this.rulerStart) {
              this.rulerStart = null;
              this.rulerEnd = null;
              this.rulerPinned = false;
              this._renderRuler();
            } else {
              this.setTool('none');
            }
          } else if (this.activeTool === 'holes') {
            this.setTool('none');
          }
        }
      });
      window.addEventListener('keyup', (e) => {
        if (e.key === 'Shift') this.shiftDown = false;
      });
    }

    _clientToSvg(clientX, clientY) {
      const pt = this.svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const ctm = this.svg.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const res = pt.matrixTransform(ctm.inverse());
      return { x: res.x, y: res.y };
    }

    _getSnappedCadPoint(clientX, clientY) {
      const svgPt = this._clientToSvg(clientX, clientY);
      const raw = { x: svgPt.x, y: -svgPt.y };
      const snapTol = Math.max(4, this.vb.w * 0.012);
      let best = raw;
      let bestD = snapTol;
      for (let i = 0; i < this.snapPoints.length; i++) {
        const sp = this.snapPoints[i];
        const d = Math.hypot(sp.x - raw.x, sp.y - raw.y);
        if (d < bestD) {
          bestD = d;
          best = sp;
        }
      }
      return best;
    }

    _applyShiftOrtho(start, end) {
      if (!this.shiftDown) return end;
      const dx = Math.abs(end.x - start.x);
      const dy = Math.abs(end.y - start.y);
      return dx >= dy ? { x: end.x, y: start.y } : { x: start.x, y: end.y };
    }

    setTool(tool) {
      this.activeTool = tool;
      this.svg.classList.toggle('tool-holes', tool === 'holes');
      this.svg.classList.toggle('tool-ruler', tool === 'ruler');
      if (tool !== 'ruler') {
        this.rulerStart = null;
        this.rulerEnd = null;
        this.rulerPinned = false;
        this._renderRuler();
      }
      this.onToolChange(tool);
    }

    fitToView() {
      if (!this.model) return;
      const b = this.model.layoutBounds;
      const padX = Math.max(160, b.width * 0.12);
      const padTop = Math.max(240, b.height * 0.14);
      const padBot = Math.max(150, b.height * 0.08);
      this.vb = {
        x: b.minX - padX,
        y: -(b.maxY + padTop),
        w: b.width + padX * 2,
        h: b.height + padTop + padBot,
      };
      this._applyViewBox();
      this.hasInitialFit = true;
    }

    _applyViewBox() {
      this.svg.setAttribute('viewBox', `${this.vb.x.toFixed(2)} ${this.vb.y.toFixed(2)} ${this.vb.w.toFixed(2)} ${this.vb.h.toFixed(2)}`);
      this._renderRuler();
    }

    render(model, forceFit) {
      this.model = model;
      this.sheetsLayer.innerHTML = '';
      this.partsLayer.innerHTML = '';
      this.snapPoints = [];

      const strokeBase = Math.max(1.2, Math.min(3.2, model.layoutBounds.width * 0.001));
      const isEn = model.cfg && model.cfg.lang === 'en';

      // Render Portrait Steel Sheet Frames behind parts
      if (model.nesting && model.nesting.sheets && model.nesting.sheets.length > 0) {
        for (const sh of model.nesting.sheets) {
          const sx = sh.x;
          const sy = -(sh.y + sh.h);
          const sg = el('g', { class: 'cad-sheet-group' });

          sg.appendChild(el('rect', {
            x: sx.toFixed(1),
            y: sy.toFixed(1),
            width: sh.w.toFixed(1),
            height: sh.h.toFixed(1),
            class: 'cad-sheet-rect',
          }));

          // Optional inner sheet-edge margin guide (Admin Razmak od ruba lima)
          const edgeM = Number(sh.edgeMarginMm) || 0;
          if (edgeM > 0 && sh.w > 2 * edgeM && sh.h > 2 * edgeM) {
            sg.appendChild(el('rect', {
              x: (sx + edgeM).toFixed(1),
              y: (sy + edgeM).toFixed(1),
              width: (sh.w - 2 * edgeM).toFixed(1),
              height: (sh.h - 2 * edgeM).toFixed(1),
              fill: 'none',
              stroke: 'rgba(212, 175, 55, 0.55)',
              'stroke-width': '2',
              'stroke-dasharray': '14 8',
            }));
          }

          // Sheet origin datum mark (0,0 at bottom-left)
          const originY = -sh.y;
          sg.appendChild(el('circle', {
            cx: sx.toFixed(1),
            cy: originY.toFixed(1),
            r: '14',
            class: 'cad-sheet-origin',
          }));

          // Crisp header above the top edge of the vertical sheet
          const headerTxt = isEn
            ? `SHEET #${sh.index} • ${sh.w}×${sh.h} mm (portrait) • ${sh.utilizationPct.toFixed(1)}%`
            : `LIM #${sh.index} • ${sh.w}×${sh.h} mm (uspravno) • ${sh.utilizationPct.toFixed(1)}%`;
          const hdrSize = Math.max(26, Math.min(48, sh.w * 0.036));
          const lbl = el('text', {
            x: (sx + 4).toFixed(1),
            y: (sy - 24).toFixed(1),
            class: 'cad-sheet-label',
            'font-size': hdrSize.toFixed(1),
          });
          lbl.textContent = headerTxt;
          sg.appendChild(lbl);

          // Dimension callout at bottom edge
          const footTxt = `${sh.w} mm (širina) × ${sh.h} mm (visina) • ${sh.instances.length} ${isEn ? 'pcs' : 'dij.'}`;
          const footLbl = el('text', {
            x: (sx + sh.w / 2).toFixed(1),
            y: (originY + hdrSize * 1.15).toFixed(1),
            'text-anchor': 'middle',
            class: 'cad-sheet-sublabel',
            'font-size': (hdrSize * 0.78).toFixed(1),
          });
          footLbl.textContent = footTxt;
          sg.appendChild(footLbl);

          this.sheetsLayer.appendChild(sg);

          // Sheet corners as ruler snap points
          this.snapPoints.push(
            { x: sh.x, y: sh.y },
            { x: sh.x + sh.w, y: sh.y },
            { x: sh.x + sh.w, y: sh.y + sh.h },
            { x: sh.x, y: sh.y + sh.h }
          );
        }
      }

      for (let idx = 0; idx < model.instances2D.length; idx++) {
        const inst = model.instances2D[idx];
        const part = inst.part;
        const rot = inst.rot || 0;
        const placedW = inst.placedW || (rot === 90 ? part.height : part.width);
        const placedH = inst.placedH || (rot === 90 ? part.width : part.height);
        const bb = part.bbox;
        const boxMinX = bb
          ? (rot === 90 ? inst.cx - bb.maxY : inst.cx + bb.minX)
          : (inst.cx - placedW / 2);
        const boxMinY = bb
          ? (rot === 90 ? inst.cy + bb.minX : inst.cy + bb.minY)
          : (inst.cy - placedH / 2);

        const clsList = ['cad-part-group'];
        if (inst.oversized) clsList.push('is-oversized');
        if (part.isAccessory) clsList.push('is-accessory');
        const g = el('g', {
          class: clsList.join(' '),
          'data-instance': inst.instanceId,
          'data-part': part.id,
        });

        // Snap corners for ruler
        this.snapPoints.push(
          { x: boxMinX, y: boxMinY },
          { x: boxMinX + placedW, y: boxMinY },
          { x: boxMinX + placedW, y: boxMinY + placedH },
          { x: boxMinX, y: boxMinY + placedH },
          { x: boxMinX + placedW / 2, y: boxMinY + placedH / 2 }
        );

        // 1. Outer cut path (also fill surface for hover hit-testing)
        const outerD = primsToSvgPath(part.outer, inst.cx, inst.cy, rot);
        const outerPath = el('path', {
          d: outerD,
          class: 'cad-outer',
          'stroke-width': strokeBase,
        });
        g.appendChild(outerPath);

        // 2. Engraving lines (grid + optional part name stroke text)
        if (part.engrave.length > 0) {
          const engD = [];
          for (let i = 0; i < part.engrave.length; i++) {
            const e = part.engrave[i];
            const p1 = transformPt(e.x1, e.y1, inst.cx, inst.cy, rot);
            const p2 = transformPt(e.x2, e.y2, inst.cx, inst.cy, rot);
            engD.push(`M ${p1.x.toFixed(2)} ${(-p1.y).toFixed(2)} L ${p2.x.toFixed(2)} ${(-p2.y).toFixed(2)}`);
          }
          g.appendChild(el('path', {
            d: engD.join(' '),
            class: 'cad-engrave',
            'stroke-width': strokeBase * 0.65,
          }));
        }

        // 3. Internal cutouts (tab slots & lifting slots) rendered in red/accent
        if (part.cutouts.length > 0) {
          const cutD = [];
          for (let c = 0; c < part.cutouts.length; c++) {
            cutD.push(primsToSvgPath(part.cutouts[c], inst.cx, inst.cy, rot));
          }
          g.appendChild(el('path', {
            d: cutD.join(' '),
            class: 'cad-slot',
            'stroke-width': strokeBase * 0.95,
          }));
        }

        // 4. Holes (fixture, leg mount, custom)
        const holesG = el('g', { class: 'cad-holes-group' });
        for (let i = 0; i < part.holes.length; i++) {
          const h = part.holes[i];
          const hp = transformPt(h.x, h.y, inst.cx, inst.cy, rot);
          const hx = hp.x;
          const hy = -hp.y;
          const cls = h.kind === 'custom'
            ? 'cad-hole cad-hole-custom'
            : (h.kind === 'leg' ? 'cad-hole cad-hole-leg' : 'cad-hole');
          const circle = el('circle', {
            cx: hx.toFixed(2),
            cy: hy.toFixed(2),
            r: (h.d / 2).toFixed(2),
            class: cls,
            'stroke-width': strokeBase * 0.85,
          });
          circle.addEventListener('click', (e) => {
            if (this.activeTool !== 'holes') return;
            e.stopPropagation();
            this.onRemoveHole({
              key: h.key,
              part: part.id,
              partLabel: part.codeName,
              x: Math.round(h.x * 10) / 10,
              y: Math.round(h.y * 10) / 10,
              customId: h.customId || null,
            });
          });
          holesG.appendChild(circle);

          // Add hole center as snap point for ruler (limit on huge tables for speed)
          if (this.snapPoints.length < 2500) {
            this.snapPoints.push({ x: hp.x, y: hp.y });
          }
        }
        g.appendChild(holesG);

        // 5. Subtle on-canvas CAD label (only when Name Engraving is OFF so text doesn't double-up)
        if (!model.cfg.enableNameEngraving) {
          const verticalText = placedH > placedW * 1.45;
          const longDim = verticalText ? placedH : placedW;
          const shortDim = verticalText ? placedW : placedH;
          const maxFitW = Math.max(6, (longDim - 16) / (part.codeName.length * 0.64));
          const fontSize = Math.max(6, Math.min(34, shortDim * 0.22, maxFitW));
          if (verticalText) {
            const lx = boxMinX + placedW * 0.5 + fontSize * 0.35;
            const ly = -(boxMinY + 12);
            const label = el('text', {
              x: lx.toFixed(1),
              y: ly.toFixed(1),
              transform: `rotate(-90 ${lx.toFixed(1)} ${ly.toFixed(1)})`,
              class: 'cad-part-label',
              'font-size': fontSize.toFixed(1),
            });
            label.textContent = part.codeName;
            g.appendChild(label);
          } else {
            const label = el('text', {
              x: (boxMinX + 8).toFixed(1),
              y: (-(boxMinY + 8)).toFixed(1),
              class: 'cad-part-label',
              'font-size': fontSize.toFixed(1),
            });
            label.textContent = part.codeName;
            g.appendChild(label);
          }
        }

        // Hover highlighting & tooltip
        g.addEventListener('pointerenter', (e) => {
          if (this.activeTool !== 'none') return;
          g.classList.add('is-hovered');
          this.onHoverPart(part, { x: e.clientX, y: e.clientY });
        });
        g.addEventListener('pointermove', (e) => {
          if (this.activeTool !== 'none') return;
          this.onHoverPart(part, { x: e.clientX, y: e.clientY });
        });
        g.addEventListener('pointerleave', () => {
          g.classList.remove('is-hovered');
          this.onHoverPart(null, null);
        });

        this.partsLayer.appendChild(g);
      }

      if (!this.hasInitialFit || forceFit) {
        this.fitToView();
      }
      this._renderRuler();
    }

    _renderRuler() {
      this.overlayLayer.innerHTML = '';
      if (!this.rulerStart || !this.rulerEnd || !this.model) return;

      const s = this.rulerStart;
      const e = this.rulerEnd;
      const sx = s.x, sy = -s.y;
      const ex = e.x, ey = -e.y;
      const dx = Math.abs(e.x - s.x);
      const dy = Math.abs(e.y - s.y);
      const dist = Math.hypot(dx, dy);

      const unit = this.model.cfg.unit || 'mm';
      const uLbl = global.WTG.I18N.unitLabel(unit);
      const fmt = (v) => global.WTG.I18N.fmtNum(v, unit, unit === 'inch' ? 3 : 1);

      const scaleUnit = Math.max(1, this.vb.w / 600);
      const rDot = 4.5 * scaleUnit;
      const sw = 1.8 * scaleUnit;
      const fontSize = 13 * scaleUnit;

      // Dashed X/Y delta guides
      if (dx > 0.5 && dy > 0.5) {
        this.overlayLayer.appendChild(el('line', {
          x1: sx, y1: sy, x2: ex, y2: sy,
          class: 'ruler-guide',
          'stroke-width': sw * 0.7,
          'stroke-dasharray': `${4 * scaleUnit} ${4 * scaleUnit}`,
        }));
        this.overlayLayer.appendChild(el('line', {
          x1: ex, y1: sy, x2: ex, y2: ey,
          class: 'ruler-guide',
          'stroke-width': sw * 0.7,
          'stroke-dasharray': `${4 * scaleUnit} ${4 * scaleUnit}`,
        }));
      }

      // Main measurement line
      this.overlayLayer.appendChild(el('line', {
        x1: sx, y1: sy, x2: ex, y2: ey,
        class: 'ruler-line',
        'stroke-width': sw,
      }));
      this.overlayLayer.appendChild(el('circle', { cx: sx, cy: sy, r: rDot, class: 'ruler-dot' }));
      this.overlayLayer.appendChild(el('circle', { cx: ex, cy: ey, r: rDot, class: 'ruler-dot' }));

      // Measurement badge
      const mx = (sx + ex) / 2;
      const my = (sy + ey) / 2 - 14 * scaleUnit;
      const txtStr = `${fmt(dist)} ${uLbl}  (ΔX ${fmt(dx)}, ΔY ${fmt(dy)})`;
      const padX = 10 * scaleUnit;
      const boxW = txtStr.length * fontSize * 0.6 + padX * 2;
      const boxH = fontSize * 1.75;

      this.overlayLayer.appendChild(el('rect', {
        x: mx - boxW / 2,
        y: my - boxH / 2,
        width: boxW,
        height: boxH,
        rx: 5 * scaleUnit,
        class: 'ruler-badge-bg',
      }));
      const txt = el('text', {
        x: mx,
        y: my + fontSize * 0.35,
        'text-anchor': 'middle',
        'font-size': fontSize,
        class: 'ruler-badge-text',
      });
      txt.textContent = txtStr;
      this.overlayLayer.appendChild(txt);
    }
  }

  global.WTG = global.WTG || {};
  global.WTG.View2D = View2D;
})(window);
