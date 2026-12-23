/* ============================================================================
 * viewTubes.js — Interactive 2D Fiber Tube-Laser Nesting Viewport (3 m & 6 m)
 *
 * Visualizes each raw steel tube stock bar (3000 mm / 6000 mm) with:
 *  - Exact millimeter ruler scale
 *  - Every nested leg piece labeled with cut length & start/end X coords
 *  - Kerf cut gaps between adjacent pieces
 *  - Reusable remnant / offcut section
 *  - Diagonal-hatched red 300 mm (30 cm) non-cuttable laser chuck dead zone
 *  - EN 10219 cross-section profile callout (W × D × wall + outer corner R)
 * ========================================================================== */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k in attrs) node.setAttribute(k, attrs[k]);
    }
    if (text != null) node.textContent = text;
    return node;
  }

  class ViewTubes {
    constructor(containerEl) {
      this.container = containerEl;
      this.model = null;
      this.svg = el('svg', {
        class: 'tube-nest-svg',
        preserveAspectRatio: 'xMidYMid meet',
      });
      this.container.appendChild(this.svg);
    }

    render(model) {
      this.model = model;
      this.svg.innerHTML = '';
      if (!model) return;

      const tn = model.tubeNesting;
      const isEn = model.cfg && model.cfg.lang === 'en';
      const d = model.dims;

      // Empty state when legs are turned off
      if (!d.enableLegs || !tn || tn.totalBars === 0) {
        this.svg.setAttribute('viewBox', '0 0 1000 500');
        const msg = isEn
          ? 'Enable "Include tube legs + feet/wheels" in the sidebar to generate 3 m / 6 m tube nesting & IGES (.igs) files.'
          : 'Uključite opciju „Uključi noge od cijevi + oslonac” u bočnoj traci za prikaz nestinga cijevi (3 m / 6 m) i IGES (.igs) izvoza.';
        this.svg.appendChild(el('text', {
          x: '500', y: '250', 'text-anchor': 'middle', class: 'tn-empty-msg', 'font-size': '18',
        }, msg));
        return;
      }

      const maxBarLen = Math.max(3000, ...tn.bars.map(b => b.lengthMm));
      const padL = 70;
      const padR = 250; // Room for cross-section callout on the right
      const barDrawMaxW = 980;
      const pxPerMm = barDrawMaxW / maxBarLen;
      const rowH = 152;
      const topY = 128;
      const totalW = padL + barDrawMaxW + padR;
      const totalH = Math.max(460, topY + tn.bars.length * rowH + 80);

      this.svg.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`);

      // Defs: diagonal red hazard hatch for the 300 mm (30 cm) laser chuck dead zone
      const defs = el('defs');
      const pat = el('pattern', {
        id: 'deadZoneHatch',
        width: '10',
        height: '10',
        patternUnits: 'userSpaceOnUse',
        patternTransform: 'rotate(45)',
      });
      pat.appendChild(el('rect', { width: '10', height: '10', fill: 'rgba(239, 68, 68, 0.22)' }));
      pat.appendChild(el('line', { x1: '0', y1: '0', x2: '0', y2: '10', stroke: '#ef4444', 'stroke-width': '3' }));
      defs.appendChild(pat);
      this.svg.appendChild(defs);

      // Header summary
      const rOutHdr = d.legTubeOuterRadius != null ? d.legTubeOuterRadius : d.legTubeWall * 2;
      const profStr = `${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (R=${Number(rOutHdr.toFixed(1))} mm)`;
      const title = isEn
        ? `TUBE LASER NESTING (IGES .igs READY) — PROFILE ${profStr}`
        : `NESTING CIJEVI ZA LASER (SPREMNO ZA IGES .igs) — PROFIL ${profStr}`;
      this.svg.appendChild(el('text', {
        x: padL, y: 44, class: 'tn-title', 'font-size': '20',
      }, title));

      const sub = isEn
        ? `Stock: ${tn.formatSummary} (${tn.totalStockM.toFixed(1)} m)  •  Utilization: ${tn.utilizationPct.toFixed(1)}%  •  Chuck dead zone: ${tn.deadZoneMm} mm (${(tn.deadZoneMm / 10).toFixed(0)} cm)/bar  •  Kerf: ${tn.kerfMm} mm`
        : `Šipke: ${tn.formatSummary} (${tn.totalStockM.toFixed(1)} m)  •  Iskorištenost: ${tn.utilizationPct.toFixed(1)}%  •  Mrtva zona čeljusti: ${tn.deadZoneMm} mm (${(tn.deadZoneMm / 10).toFixed(0)} cm)/šipki  •  Rez: ${tn.kerfMm} mm`;
      this.svg.appendChild(el('text', {
        x: padL, y: 70, class: 'tn-subtitle', 'font-size': '13.5',
      }, sub));

      // Legend pills
      const legY = 92;
      const drawLegend = (lx, cls, label) => {
        this.svg.appendChild(el('rect', { x: lx, y: legY - 10, width: 16, height: 12, rx: 2, class: cls }));
        this.svg.appendChild(el('text', { x: lx + 22, y: legY, class: 'tn-legend', 'font-size': '12' }, label));
      };
      drawLegend(padL, 'tn-piece-rect', isEn ? 'Cut tube piece (.igs)' : 'Izrezana noga (.igs)');
      drawLegend(padL + 195, 'tn-remnant-rect', isEn ? 'Reusable offcut' : 'Iskoristivi ostatak');
      this.svg.appendChild(el('rect', {
        x: padL + 375, y: legY - 10, width: 16, height: 12, rx: 2,
        fill: 'url(#deadZoneHatch)', stroke: '#ef4444', 'stroke-width': '1.2',
      }));
      this.svg.appendChild(el('text', {
        x: padL + 397, y: legY, class: 'tn-legend', 'font-size': '12',
      }, isEn
        ? `Laser chuck dead zone (${tn.deadZoneMm} mm = ${(tn.deadZoneMm / 10).toFixed(0)} cm — uncuttable)`
        : `Mrtva zona čeljusti (${tn.deadZoneMm} mm = ${(tn.deadZoneMm / 10).toFixed(0)} cm — laser ne reže)`
      ));

      // Render each Stock Bar
      const barH = 56;
      for (let i = 0; i < tn.bars.length; i++) {
        const bar = tn.bars[i];
        const y0 = topY + i * rowH;
        const barWpx = bar.lengthMm * pxPerMm;
        const deadWpx = bar.deadZoneMm * pxPerMm;
        const usableWpx = bar.usableLenMm * pxPerMm;

        // Bar header label
        const gapTag = (tn.kerfMm || 0) <= 0.001
          ? (isEn ? 'Common-line (0 mm gap)' : 'Zajednički rez (0 mm razmak)')
          : (isEn ? `Gap ${tn.kerfMm} mm` : `Razmak ${tn.kerfMm} mm`);
        const barHdr = isEn
          ? `BAR #${bar.index} • ${bar.spec.id.toUpperCase()} (${bar.lengthMm} mm) • ${bar.pieces.length} pcs • ${gapTag} • Util. ${bar.utilizationPct.toFixed(1)}% • Offcut ${Math.round(bar.remnantMm)} mm`
          : `ŠIPKA #${bar.index} • ${bar.spec.id.toUpperCase()} (${bar.lengthMm} mm) • ${bar.pieces.length} kom • ${gapTag} • Iskor. ${bar.utilizationPct.toFixed(1)}% • Ostatak ${Math.round(bar.remnantMm)} mm`;
        this.svg.appendChild(el('text', {
          x: padL, y: y0 - 12, class: 'tn-bar-hdr', 'font-size': '13.5',
        }, barHdr));

        // Base bar background (reusable remnant area)
        this.svg.appendChild(el('rect', {
          x: padL, y: y0, width: usableWpx.toFixed(1), height: barH, rx: 3,
          class: 'tn-remnant-rect',
        }));

        // Nested cut pieces along bar
        for (const p of bar.pieces) {
          const px = padL + p.xStart * pxPerMm;
          const pw = Math.max(4, p.lengthMm * pxPerMm);
          this.svg.appendChild(el('rect', {
            x: px.toFixed(1), y: y0, width: pw.toFixed(1), height: barH, rx: 2,
            class: 'tn-piece-rect',
          }));
          if (pw >= 52) {
            this.svg.appendChild(el('text', {
              x: (px + pw / 2).toFixed(1), y: (y0 + 23).toFixed(1),
              'text-anchor': 'middle', class: 'tn-piece-lbl', 'font-size': '11.5',
            }, p.label));
            this.svg.appendChild(el('text', {
              x: (px + pw / 2).toFixed(1), y: (y0 + 40).toFixed(1),
              'text-anchor': 'middle', class: 'tn-piece-dim', 'font-size': '11',
            }, `${Math.round(p.lengthMm)} mm${p.slots && p.slots.length ? ` • ${p.slots.length} utora` : ''}`));
          }
          // Draw laser-cut interlocking slots for combo castor bracket & gussets on corner leg tubes
          if (Array.isArray(p.slots) && p.slots.length > 0) {
            const profD = Math.max(20, (tn.profile && tn.profile.d) || 80);
            for (const sl of p.slots) {
              const sx = px + (sl.cx - sl.lenX / 2) * pxPerMm;
              const sw = Math.max(2.2, sl.lenX * pxPerMm);
              const sh = Math.max(3.0, (sl.lenZ / profD) * barH);
              const sy = y0 + barH / 2 + (sl.cz / profD) * barH - sh / 2;
              this.svg.appendChild(el('rect', {
                x: sx.toFixed(1), y: sy.toFixed(1), width: sw.toFixed(1), height: sh.toFixed(1), rx: 1,
                fill: '#021413', stroke: '#f3d98b', 'stroke-width': '1.1',
              }));
            }
          }
        }

        // Reusable offcut text if wide enough
        const remStartPx = padL + bar.usedSpanMm * pxPerMm;
        const remWpx = Math.max(0, usableWpx - bar.usedSpanMm * pxPerMm);
        if (remWpx >= 68 && bar.remnantMm >= 20) {
          this.svg.appendChild(el('text', {
            x: (remStartPx + remWpx / 2).toFixed(1), y: (y0 + 32).toFixed(1),
            'text-anchor': 'middle', class: 'tn-remnant-lbl', 'font-size': '11',
          }, `${isEn ? 'Offcut' : 'Ostatak'} ${Math.round(bar.remnantMm)} mm`));
        }

        // Mandatory 300 mm (30 cm) Rear Chuck Dead Zone (hatched red)
        if (deadWpx > 0.5) {
          const dzX = padL + usableWpx;
          this.svg.appendChild(el('rect', {
            x: dzX.toFixed(1), y: y0, width: deadWpx.toFixed(1), height: barH, rx: 2,
            fill: 'url(#deadZoneHatch)', stroke: '#ef4444', 'stroke-width': '1.6',
          }));
          // Vertical dashed cut-limit barrier line
          this.svg.appendChild(el('line', {
            x1: dzX.toFixed(1), y1: y0 - 6, x2: dzX.toFixed(1), y2: y0 + barH + 10,
            stroke: '#ef4444', 'stroke-width': '1.8', 'stroke-dasharray': '4 3',
          }));
          this.svg.appendChild(el('text', {
            x: (dzX + deadWpx / 2).toFixed(1), y: (y0 + 25).toFixed(1),
            'text-anchor': 'middle', class: 'tn-dead-lbl', 'font-size': '10.5',
          }, `${bar.deadZoneMm}`));
          this.svg.appendChild(el('text', {
            x: (dzX + deadWpx / 2).toFixed(1), y: (y0 + 40).toFixed(1),
            'text-anchor': 'middle', class: 'tn-dead-lbl', 'font-size': '9.5',
          }, isEn ? 'CHUCK' : 'ČELJUST'));
        }

        // Outer border of full raw stock bar
        this.svg.appendChild(el('rect', {
          x: padL, y: y0, width: barWpx.toFixed(1), height: barH, rx: 3,
          fill: 'none', stroke: '#94a3b8', 'stroke-width': '1.5',
        }));

        // Millimeter ruler below bar
        const rY = y0 + barH + 14;
        this.svg.appendChild(el('line', {
          x1: padL, y1: rY, x2: (padL + barWpx).toFixed(1), y2: rY,
          stroke: '#475569', 'stroke-width': '1',
        }));
        const tickStep = bar.lengthMm > 3500 ? 1000 : 500;
        for (let mm = 0; mm <= bar.lengthMm; mm += tickStep) {
          const tx = padL + mm * pxPerMm;
          this.svg.appendChild(el('line', {
            x1: tx.toFixed(1), y1: rY - 4, x2: tx.toFixed(1), y2: rY + 4,
            stroke: '#64748b', 'stroke-width': '1.2',
          }));
          this.svg.appendChild(el('text', {
            x: tx.toFixed(1), y: rY + 17, 'text-anchor': 'middle', class: 'tn-tick', 'font-size': '10.5',
          }, `${mm}`));
        }
        // Also mark exact dead-zone start mm
        if (bar.deadZoneMm > 0) {
          const dzX = padL + usableWpx;
          this.svg.appendChild(el('text', {
            x: dzX.toFixed(1), y: rY + 32, 'text-anchor': 'middle', class: 'tn-dead-tick', 'font-size': '10',
          }, `${isEn ? 'Max cut' : 'Limit reza'}: ${bar.usableLenMm} mm`));
        }
      }

      // Cross-Section Detail Box on the right (EN 10219 hollow SHS/RHS profile for IGES!)
      const csX = padL + barDrawMaxW + 40;
      const csY = topY;
      const csW = 180;
      const csH = 220;
      this.svg.appendChild(el('rect', {
        x: csX, y: csY, width: csW, height: csH, rx: 10, class: 'tn-section-card',
      }));
      this.svg.appendChild(el('text', {
        x: csX + csW / 2, y: csY + 24, 'text-anchor': 'middle', class: 'tn-bar-hdr', 'font-size': '12',
      }, isEn ? 'IGES 3D PROFILE' : 'IGES 3D PROFIL'));

      const maxDim = Math.max(d.legTubeW, d.legTubeD, 40);
      const scaleCs = 96 / maxDim;
      const ow = d.legTubeW * scaleCs;
      const oh = d.legTubeD * scaleCs;
      const wt = Math.max(3, d.legTubeWall * scaleCs);
      const rOutMm = Math.max(0.5, Math.min(d.legTubeOuterRadius != null ? d.legTubeOuterRadius : d.legTubeWall * 2, Math.min(d.legTubeW, d.legTubeD) * 0.44));
      const rOutPx = Math.max(1.5, rOutMm * scaleCs);
      const rInPx = Math.max(0.8, Math.max(0.4, rOutMm - d.legTubeWall) * scaleCs);
      const cx = csX + csW / 2;
      const cy = csY + 100;

      // Outer & inner tube cross-section
      this.svg.appendChild(el('rect', {
        x: (cx - ow / 2).toFixed(1), y: (cy - oh / 2).toFixed(1),
        width: ow.toFixed(1), height: oh.toFixed(1), rx: rOutPx.toFixed(1),
        class: 'tn-profile-outer',
      }));
      this.svg.appendChild(el('rect', {
        x: (cx - ow / 2 + wt).toFixed(1), y: (cy - oh / 2 + wt).toFixed(1),
        width: Math.max(4, ow - 2 * wt).toFixed(1), height: Math.max(4, oh - 2 * wt).toFixed(1),
        rx: rInPx.toFixed(1),
        class: 'tn-profile-inner',
      }));

      this.svg.appendChild(el('text', {
        x: cx, y: csY + 174, 'text-anchor': 'middle', class: 'tn-piece-lbl', 'font-size': '12.5',
      }, `${d.legTubeW} × ${d.legTubeD} × ${d.legTubeWall} mm`));
      this.svg.appendChild(el('text', {
        x: cx, y: csY + 194, 'text-anchor': 'middle', class: 'tn-tick', 'font-size': '10.5',
      }, `R_vanj = ${Number(rOutMm.toFixed(1))} mm`));
      this.svg.appendChild(el('text', {
        x: cx, y: csY + 210, 'text-anchor': 'middle', class: 'tn-tick', 'font-size': '10',
      }, 'IGES 5.3 (.igs) B-Rep'));
    }
  }

  global.WTG = global.WTG || {};
  global.WTG.ViewTubes = ViewTubes;
})(window);
