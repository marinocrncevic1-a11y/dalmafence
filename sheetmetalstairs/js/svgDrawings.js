/* ============================================================================
 * svgDrawings.js — Crisp SteelCalcPro-Style 2D Vector SVG Technical Drawings
 * Generates:
 *   1. Stringer C-Channel Cross-Section SVG (sidebar profile preview)
 *   2. Overview SVG (Side Elevation for Straight; Top Plan + Elevation for L & U)
 *   3. Zoomed Step Detail SVG (G, R, 50mm lip, 20mm return, Tab & Slot ±0.2, h, α)
 *   4. Fabrication Assembly Drawings (Elevation + Marks/Angles, Plan, PL-G, PL-D)
 * ========================================================================== */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function svgDimArrow(x1, y1, x2, y2, label, color = '#d6bc86', textOff = -7, rotate = false) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return '';
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const ah = 5, aw = 2.6;
    const p1a = `${(x1 + ux * ah + nx * aw).toFixed(1)},${(y1 + uy * ah + ny * aw).toFixed(1)}`;
    const p1b = `${(x1 + ux * ah - nx * aw).toFixed(1)},${(y1 + uy * ah - ny * aw).toFixed(1)}`;
    const p2a = `${(x2 - ux * ah + nx * aw).toFixed(1)},${(y2 - uy * ah + ny * aw).toFixed(1)}`;
    const p2b = `${(x2 - ux * ah - nx * aw).toFixed(1)},${(y2 - uy * ah - ny * aw).toFixed(1)}`;
    const tx = mx + nx * textOff, ty = my + ny * textOff;
    const ang = rotate ? Math.atan2(dy, dx) * 180 / Math.PI : 0;
    const rotAttr = rotate ? ` transform="rotate(${ang.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})"` : '';
    return `
      <g class="svg-dim">
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="1.1"/>
        <polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${p1a} ${p1b}" fill="${color}"/>
        <polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${p2a} ${p2b}" fill="${color}"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="${color}" font-size="11" font-weight="700" font-family="JetBrains Mono, Consolas, monospace" text-anchor="middle" dominant-baseline="middle"${rotAttr}>${esc(label)}</text>
      </g>`;
  }

  /**
   * 1. Sidebar L-Profile Stringer Cross-Section SVG (1 bend of 90° at bottom!)
   */
  function renderCrossSectionSvg(model) {
    const m = model.metrics;
    if (m.structureType === 'central_tube') {
      const tw = m.tubeW || 140, th = m.tubeH || 140, t = m.thickness;
      const scale = Math.min(72 / th, 72 / tw);
      const dw = tw * scale, dh = th * scale, dt = Math.max(3, t * scale * 1.9);
      const ox = 28 + (74 - dw) * 0.5, oy = 18 + (74 - dh) * 0.5;
      const rx = Math.min(7, dt * 1.6);
      return `
        <svg viewBox="0 0 286 134" class="profile-svg" xmlns="http://www.w3.org/2000/svg">
          <rect x="0" y="0" width="286" height="134" rx="8" fill="var(--bg-sub)"/>
          <rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${dw.toFixed(1)}" height="${dh.toFixed(1)}" rx="${rx.toFixed(1)}"
                fill="rgba(196,164,100,0.42)" stroke="#e5c870" stroke-width="1.6"/>
          <rect x="${(ox + dt).toFixed(1)}" y="${(oy + dt).toFixed(1)}" width="${(dw - 2 * dt).toFixed(1)}" height="${(dh - 2 * dt).toFixed(1)}" rx="${Math.max(1.5, rx - 2).toFixed(1)}"
                fill="var(--bg-sub)" stroke="#d6bc86" stroke-width="1.1"/>
          ${svgDimArrow(ox, oy + dh + 14, ox + dw, oy + dh + 14, `${tw} mm`, '#d6bc86', 11, false)}
          ${svgDimArrow(ox - 13, oy, ox - 13, oy + dh, `${th}`, '#d6bc86', -11, true)}
          <text x="122" y="32" fill="var(--text)" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">Cijev ${m.tubeLabel}×${t} mm</text>
          <text x="122" y="50" fill="#e5c870" font-size="10.2" font-weight="700" font-family="JetBrains Mono, monospace">Isti profil: Kićma + Stupići</text>
          <text x="122" y="68" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">Dolje (±X): Tab &amp; Slot u kićmi</text>
          <text x="122" y="85" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">Gore (±Z): 4× utor u U-gazištu</text>
          <text x="122" y="105" fill="#55c48c" font-size="10" font-weight="700">✓ Zazor ${m.spineClearanceMm} mm ispod U-ruba</text>
        </svg>`;
    }
    const H = m.stringerHeight, F = m.stringerFlange, t = m.thickness;
    const scale = Math.min(82 / H, 54 / F);
    const dw = F * scale, dh = H * scale, dt = Math.max(3, t * scale * 2.2);
    const ox = 56, oy = 18;
    return `
      <svg viewBox="0 0 286 134" class="profile-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="286" height="134" rx="8" fill="var(--bg-sub)"/>
        <!-- Solid L-profile folded section with rounded R6 bend arc -->
        <path d="M ${ox} ${oy} L ${ox + dt} ${oy}
                 L ${ox + dt} ${oy + dh - dt - 5} Q ${ox + dt} ${oy + dh - dt} ${ox + dt + 5} ${oy + dh - dt}
                 L ${ox + dw} ${oy + dh - dt} L ${ox + dw} ${oy + dh}
                 L ${ox + 8} ${oy + dh} Q ${ox} ${oy + dh} ${ox} ${oy + dh - 8} Z"
              fill="rgba(196,164,100,0.42)" stroke="#e5c870" stroke-width="1.5" stroke-linejoin="round"/>
        ${svgDimArrow(ox, oy + dh + 15, ox + dw, oy + dh + 15, `${F} mm`, '#d6bc86', 12, false)}
        <text x="138" y="34" fill="var(--text)" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">L-profil (${F}×${t} mm · Auto)</text>
        <text x="138" y="52" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">R_un=${m.bendRadius} / R_v=${m.outerBendRadius} • K=${m.kFactor}</text>
        <text x="138" y="69" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">BA = ${m.bendAllowance90} mm</text>
        <text x="138" y="86" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">BD = ${m.bendDeduction90} mm</text>
        <text x="132" y="105" fill="#55c48c" font-size="10" font-weight="700">✓ Uz špic (donji razm. ${m.stringerClearanceMm} mm)</text>
      </svg>`;
  }

  /**
   * 2A. Side Elevation Overview SVG (Straight or Selected Flight)
   */
  function renderElevationSvg(model, opts = {}) {
    const showDims = opts.showDims !== false;
    const showMarks = opts.showMarks !== false;
    const showAngles = !!opts.showAngles;
    const showTreads = opts.showTreads !== false;
    const m = model.metrics;
    const fl = opts.flight || model.flights[model.flights.length - 1];
    const flip = !!model.cfg.flipLR;

    const W = 680, H = 370;
    const padL = 68, padR = 92, padT = 46, padB = 56;
    const run = fl.run, rise = fl.riseTotal;
    const scale = Math.min((W - padL - padR) / (run + 450), (H - padT - padB) / (rise + 250));

    const bx = padL + 20;
    const by = H - padB;
    const sx = (x) => flip ? (W - padR - 40 - x * scale) : (bx + x * scale);
    const sy = (y) => by - y * scale;

    let partsSvg = '';

    // Lower floor line & hatching
    partsSvg += `<line x1="20" y1="${by}" x2="${W - 20}" y2="${by}" stroke="rgba(150,175,170,0.45)" stroke-width="1.5"/>`;

    // Upper concrete slab (topSlabThickness)
    const slabH = m.topSlabThickness * scale;
    const slabW = 90;
    const slabX = flip ? (sx(run) - slabW) : sx(run);
    const slabY = sy(rise);
    partsSvg += `
      <rect x="${slabX.toFixed(1)}" y="${slabY.toFixed(1)}" width="${slabW}" height="${slabH.toFixed(1)}"
            fill="rgba(118,184,173,0.16)" stroke="#76b8ad" stroke-width="1.4"/>
      <text x="${(slabX + slabW / 2).toFixed(1)}" y="${(slabY + slabH / 2 + 3).toFixed(1)}" fill="#76b8ad" font-size="10" font-family="JetBrains Mono, monospace" text-anchor="middle">${m.topSlabThickness} mm</text>
    `;

    // L-Profile Stringer band:
    //   - TOP EDGE kisses exact theoretical sharp front nosing line of every step
    //   - BOTTOM END drops straight down at Step 1 and sits 100% FLAT/FLUSH on floor Y = 0!
    //   - TOP END sits 100% vertically FLUSH against the upper concrete slab (X = run)!
    const alpha = fl.angleRad;
    const cosA = Math.cos(alpha), sinA = Math.sin(alpha), tanA = Math.tan(alpha);
    const nx = -sinA, ny = cosA;
    const nos = m.treadNosing || 0;
    const strH = m.stringerHeight;
    const xTop0 = -nos, yTop0 = fl.riserHeight;
    const xAtTopRise = Math.min(run, -nos + (rise - fl.riserHeight) / tanA);
    const yBotTop = Math.max(0, fl.riserHeight + (run + nos) * tanA - strH / cosA);
    const xBotFloor = Math.max(-nos + 15, Math.min(run - 15, -nos + (strH / cosA - fl.riserHeight) / tanA));

    if (m.structureType === 'central_tube') {
      // CENTRAL SPINE TUBE + FLOOR PEDESTALS (DO PODA) + FULL-SECTION 2× TAB & SLOT BUTT JOINT!
      const th = m.tubeH || 140;
      const spineOff = m.spineOffsetV || 240;
      const tubeD = Math.min(th, Math.max(80, fl.treadPlateDepth - 24));
      const ySpTop = (x) => fl.riserHeight + (x + nos) * tanA - spineOff;
      const isGroundFl = (fl.startY || 0) <= 1;
      let pedIdx = 0;
      if (isGroundFl && fl.treads >= 1) {
        pedIdx = Math.min(fl.treads, 2);
        for (let k = 1; k <= Math.min(fl.treads, 3); k++) {
          const xRk = (k - 1) * fl.going - nos + fl.treadPlateDepth * 0.5 + tubeD * 0.5;
          if (ySpTop(xRk) - th / cosA >= 18) { pedIdx = k; break; }
        }
      }
      const xL1 = -nos + fl.treadPlateDepth * 0.5 - tubeD * 0.5;
      const xRPed = pedIdx > 0 ? ((pedIdx - 1) * fl.going - nos + fl.treadPlateDepth * 0.5 + tubeD * 0.5) : 0;
      const xSpTopFl = Math.max(-nos - 120, Math.min(run - 30, -nos + (spineOff - fl.riserHeight) / tanA));
      const xSpBotFl = Math.max(xSpTopFl + 20, Math.min(run - 10, -nos + (spineOff + th / cosA - fl.riserHeight) / tanA));
      const ySpEndTop = ySpTop(run);
      const ySpEndBot = Math.max(0, ySpEndTop - th / cosA);
      const ySpAtPed = Math.max(0, ySpTop(xRPed));
      const ySpBotAtPed = ySpTop(xRPed) - th / cosA;
      const spPts = (isGroundFl && pedIdx > 0 && ySpAtPed > 5)
        ? (ySpBotAtPed > 2
            ? [[sx(xRPed), sy(ySpAtPed)], [sx(run), sy(ySpEndTop)], [sx(run), sy(ySpEndBot)], [sx(xRPed), sy(ySpBotAtPed)]]
            : [[sx(xRPed), sy(0)], [sx(xRPed), sy(ySpAtPed)], [sx(run), sy(ySpEndTop)], [sx(run), sy(ySpEndBot)], [sx(Math.max(xRPed, xSpBotFl)), sy(0)]])
        : [[sx(xSpTopFl), sy(0)], [sx(run), sy(ySpEndTop)], [sx(run), sy(ySpEndBot)], [sx(xSpBotFl), sy(0)]];
      partsSvg += `
        <polygon points="${spPts.map(p => p.join(',')).join(' ')}"
                 fill="rgba(196,164,100,0.22)" stroke="#e5c870" stroke-width="1.8"/>
        <line x1="${sx(isGroundFl ? xL1 : xSpTopFl).toFixed(1)}" y1="${sy(0).toFixed(1)}" x2="${sx(Math.max(xRPed, ySpBotAtPed <= 2 ? xSpBotFl : xRPed)).toFixed(1)}" y2="${sy(0).toFixed(1)}"
              stroke="#55c48c" stroke-width="2.6"/>
      `;
      for (let i = 1; i <= fl.treads; i++) {
        const isPed = isGroundFl && i <= pedIdx;
        const isAnchorPed = isGroundFl && i === pedIdx;
        const xC = (i - 1) * fl.going - nos + fl.treadPlateDepth * 0.5;
        const xL = xC - tubeD * 0.5, xR = xC + tubeD * 0.5;
        const yTopR = i * fl.riserHeight - m.thickness;
        const yBotL = isPed ? 0 : Math.max(0, ySpTop(xL));
        const yBotR = isPed ? 0 : Math.max(0, ySpTop(xR));
        const rPts = [[sx(xL), sy(yBotL)], [sx(xL), sy(yTopR)], [sx(xR), sy(yTopR)], [sx(xR), sy(yBotR)]];
        partsSvg += `
          <polygon points="${rPts.map(p => p.join(',')).join(' ')}"
                   fill="rgba(196,164,100,0.34)" stroke="#d6bc86" stroke-width="1.3"/>
          ${isAnchorPed
            ? `<circle cx="${sx(xR).toFixed(1)}" cy="${sy(ySpAtPed).toFixed(1)}" r="2.8" fill="#e5c870"/>${ySpBotAtPed > 2 ? `<circle cx="${sx(xR).toFixed(1)}" cy="${sy(ySpBotAtPed).toFixed(1)}" r="2.8" fill="#e5c870"/>` : ''}`
            : (!isPed ? `<circle cx="${sx(xL).toFixed(1)}" cy="${sy(yBotL).toFixed(1)}" r="2.2" fill="#e5c870"/><circle cx="${sx(xR).toFixed(1)}" cy="${sy(yBotR).toFixed(1)}" r="2.2" fill="#e5c870"/>` : '')}
        `;
      }
    } else {
      const cutL = !!m.removeBottomNoseLeft, cutR = !!m.removeBottomNoseRight;
      const bothCut = cutL && cutR;
      const oneCut = cutL !== cutR;
      const xSlopedTip = xTop0 - fl.riserHeight / tanA;
      const xFrontFloor = bothCut ? xTop0 : xSlopedTip;
      const polyPts = bothCut
        ? [[sx(xTop0), sy(0)], [sx(xTop0), sy(yTop0)], [sx(xAtTopRise), sy(rise)]]
        : [[sx(xSlopedTip), sy(0)], [sx(xAtTopRise), sy(rise)]];
      if (xAtTopRise < run - 1) polyPts.push([sx(run), sy(rise)]);
      polyPts.push([sx(run), sy(yBotTop)]);
      polyPts.push([sx(xBotFloor), sy(0)]);

      partsSvg += `
        <polygon points="${polyPts.map(p => p.join(',')).join(' ')}"
                 fill="rgba(196,164,100,0.16)" stroke="#d6bc86" stroke-width="1.7"/>
        <line x1="${sx(xFrontFloor).toFixed(1)}" y1="${sy(0).toFixed(1)}" x2="${sx(xBotFloor).toFixed(1)}" y2="${sy(0).toFixed(1)}"
              stroke="#55c48c" stroke-width="2.6"/>
        ${oneCut ? `<line x1="${sx(xTop0).toFixed(1)}" y1="${sy(0).toFixed(1)}" x2="${sx(xTop0).toFixed(1)}" y2="${sy(yTop0).toFixed(1)}" stroke="#ff7fbf" stroke-width="1.8" stroke-dasharray="4 3"/>` : ''}
      `;

      // Modular split lines along stringer (every 1980 mm!)
      const segs = opts.segBounds || model.segBounds || [0, fl.slopeLength];
      for (let i = 1; i < segs.length - 1; i++) {
        const s = segs[i];
        const cx = xTop0 + s * cosA, cy = yTop0 + s * sinA;
        const a = [sx(cx), sy(cy)];
        const b = [sx(cx - nx * strH), sy(Math.max(0, cy - ny * strH))];
        partsSvg += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#ff7fbf" stroke-width="1.8" stroke-dasharray="5 3"/>`;
      }
      if (showMarks) {
        for (let i = 0; i < segs.length - 1; i++) {
          const sm = (segs[i] + segs[i + 1]) / 2;
          const cx = xTop0 + sm * cosA - nx * (strH + 140);
          const cy = Math.max(25, yTop0 + sm * sinA - ny * (strH + 140));
          const segLen = Math.round(segs[i + 1] - segs[i]);
          partsSvg += `
            <rect x="${(sx(cx) - 27).toFixed(1)}" y="${(sy(cy) - 9).toFixed(1)}" width="54" height="17" rx="4" fill="#131c1a" stroke="#c4a464" stroke-width="1"/>
            <text x="${sx(cx).toFixed(1)}" y="${(sy(cy) + 3).toFixed(1)}" fill="#e5c870" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">S${i + 1} ${segLen}</text>
          `;
        }
      }
    }

    // Folded Sheet Metal Treads + Step Numbers (zero-gap alignment using fl.going & optional nosing!)
    if (showTreads) {
      for (let i = 1; i <= fl.treads; i++) {
        const tx0 = (i - 1) * fl.going - m.treadNosing;
        const tx1 = i * fl.going;
        const tyTop = i * fl.riserHeight;
        const tyBot = tyTop - m.stepFrontLip;
        const rx = Math.min(sx(tx0), sx(tx1));
        const rw = Math.abs(sx(tx1) - sx(tx0));
        const ry = sy(tyTop);
        const rh = Math.max(4, Math.abs(sy(tyBot) - sy(tyTop)));

        partsSvg += `
          <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}"
                fill="rgba(52,211,153,0.22)" stroke="#34d399" stroke-width="1.3"/>
        `;
        partsSvg += `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry - 5).toFixed(1)}" fill="var(--text-muted)" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${i}</text>`;
      }
    }

    // Top & Bottom Mounting Plates (PL-G & PL-D)
    const plGX = sx(run);
    partsSvg += `<rect x="${(plGX - 3).toFixed(1)}" y="${sy(rise).toFixed(1)}" width="6" height="${(245 * scale).toFixed(1)}" fill="#5eead4" stroke="#0c1312" stroke-width="0.6"/>`;
    if (showMarks) {
      partsSvg += `<text x="${(plGX + (flip ? -22 : 22)).toFixed(1)}" y="${(sy(rise) + 245 * scale + 12).toFixed(1)}" fill="#5eead4" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">PL-G</text>`;
      partsSvg += `<text x="${sx(120).toFixed(1)}" y="${(by + 14).toFixed(1)}" fill="#5eead4" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">PL-D</text>`;
    }

    // Overall Dimension Arrows
    if (showDims) {
      partsSvg += svgDimArrow(sx(0), by + 30, sx(run), by + 30, `X = ${Math.round(run)} mm`, '#d6bc86', 13, false);
      const dimX = flip ? 34 : (W - 36);
      partsSvg += svgDimArrow(dimX, by, dimX, sy(rise), `Y = ${Math.round(rise)} mm`, '#d6bc86', flip ? -14 : 14, true);
      // Slope length callout
      const sp0 = [sx(xTop0 + nx * 140), sy(yTop0 + ny * 140)];
      const sp1 = [sx(xAtTopRise + nx * 140), sy(rise + ny * 140)];
      partsSvg += svgDimArrow(sp0[0], sp0[1], sp1[0], sp1[1], `Kosina = ${Math.round(fl.slopeLength)} mm  (α = ${fl.angleDeg}°)`, '#76b8ad', -11, true);
    }

    if (showAngles) {
      // Pitch angle arc at bottom
      partsSvg += `<text x="${(sx(0) + (flip ? -52 : 52)).toFixed(1)}" y="${(by - 12).toFixed(1)}" fill="#ff7fbf" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${fl.angleDeg}° / ${(90 - fl.angleDeg).toFixed(1)}°</text>`;
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="tech-svg" xmlns="http://www.w3.org/2000/svg">${partsSvg}</svg>`;
  }

  /**
   * 2B. Top-Down Plan View SVG (for L-Shaped, U-Shaped, or Assembly Plan)
   */
  function renderPlanSvg(model, opts = {}) {
    const m = model.metrics;
    const flip = !!model.cfg.flipLR;
    const W = 680, H = 330;
    const pad = 58;

    if (m.shape === 'custom_cad' && model.customCad) {
      const cad = model.customCad;
      const b = cad.bounds;
      const scale = Math.min((W - pad * 2) / Math.max(400, b.w), (H - pad * 2) / Math.max(400, b.d));
      const dw = b.w * scale, dh = b.d * scale;
      const ox = (W - dw) / 2 - b.minX * scale;
      const oy = (H - dh) / 2 - b.minZ * scale;
      const px = (x) => ox + x * scale;
      const py = (z) => oy + z * scale;

      let body = '';

      // 1. Subtle dashed corridor boundary edges V_L & V_R
      if (cad.wallPts && cad.wallPts.length >= 2) {
        const lStr = cad.wallPts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
        body += `<polyline points="${lStr}" fill="none" stroke="rgba(150,175,170,0.42)" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      }
      if (cad.oppPts && cad.oppPts.length >= 2) {
        const qStr = cad.oppPts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
        body += `<polyline points="${qStr}" fill="none" stroke="rgba(150,175,170,0.42)" stroke-width="1.2" stroke-dasharray="4 3"/>`;
      }

      // 2. Straight legs: individual treads rotated along lg.dir with step numbers
      for (const lg of (cad.legs || [])) {
        if (!lg.treads || lg.treads <= 0) continue;
        const [tx, tz] = lg.dir;
        const [nx, nz] = lg.norm;
        const stW = m.totalWidth;
        const g = lg.going;
        for (let i = 0; i < lg.treads; i++) {
          const s0 = i * g, s1 = (i + 1) * g;
          const p0 = [lg.pStart[0] + tx * s0, lg.pStart[1] + tz * s0];
          const p1 = [lg.pStart[0] + tx * s1, lg.pStart[1] + tz * s1];
          const q1 = [p1[0] + nx * stW, p1[1] + nz * stW];
          const q0 = [p0[0] + nx * stW, p0[1] + nz * stW];
          const ptsStr = [p0, p1, q1, q0].map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
          const mx = (p0[0] + p1[0] + q1[0] + q0[0]) / 4;
          const mz = (p0[1] + p1[1] + q1[1] + q0[1]) / 4;
          body += `
            <polygon points="${ptsStr}" fill="rgba(52,211,153,0.16)" stroke="#34d399" stroke-width="1.2"/>
            <text x="${px(mx).toFixed(1)}" y="${(py(mz) + 3).toFixed(1)}" fill="var(--text)" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${lg.startStep + i + 1}</text>
          `;
        }
      }

      // 3. Corners: winder polygons (gold) or flat platform polygon (teal)
      for (const c of (cad.corners || [])) {
        if (c.turnStyle === 'winders' && c.winderSteps && c.winderSteps.length) {
          for (const ws of c.winderSteps) {
            const ptsStr = ws.pts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
            const mx = ws.pts.reduce((s, p) => s + p[0], 0) / ws.pts.length;
            const mz = ws.pts.reduce((s, p) => s + p[1], 0) / ws.pts.length;
            body += `
              <polygon points="${ptsStr}" fill="rgba(229,200,112,0.22)" stroke="#e5c870" stroke-width="1.25"/>
              <text x="${px(mx).toFixed(1)}" y="${(py(mz) + 3).toFixed(1)}" fill="#f3e7c6" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${ws.stepNum}</text>
            `;
          }
        } else {
          const poly = [c.pEntry, c.pCor, c.pExit, c.qExit, c.qCor, c.qEntry];
          const ptsStr = poly.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
          const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
          const mz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
          body += `
            <polygon points="${ptsStr}" fill="rgba(118,184,173,0.22)" stroke="#76b8ad" stroke-width="1.3"/>
            <text x="${px(mx).toFixed(1)}" y="${(py(mz) + 3).toFixed(1)}" fill="#76b8ad" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">PODEST +${Math.round(c.platformY)}</text>
          `;
        }
      }

      // 4. Bold user-drawn reference polyline P1..Pn + vertex pins + L1/L2/L3 (Vanj./Unut.) labels
      const refPts = cad.drawnPts || cad.wallPts;
      if (refPts && refPts.length >= 2) {
        const wStr = refPts.map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ');
        body += `<polyline points="${wStr}" fill="none" stroke="#e5c870" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;

        for (let i = 0; i < refPts.length - 1; i++) {
          const a = refPts[i], bPt = refPts[i + 1];
          const segLen = Math.round(Math.hypot(bPt[0] - a[0], bPt[1] - a[1]));
          const lg = cad.legs && cad.legs[i];
          const inN = (lg && lg.inwardNorm) || (lg && lg.norm) || [0, 1];
          const outNx = -inN[0], outNz = -inN[1];
          const midX = px((a[0] + bPt[0]) / 2) + outNx * 16;
          const midY = py((a[1] + bPt[1]) / 2) + outNz * 16;
          const roleTxt = lg ? (lg.isOuterLine ? 'Vanj.' : 'Unut.') : '';
          const lbl = roleTxt ? `L${i + 1}=${segLen} ${roleTxt}` : `L${i + 1}=${segLen}`;
          const bw = Math.max(68, lbl.length * 6.2 + 12);
          body += `
            <rect x="${(midX - bw / 2).toFixed(1)}" y="${(midY - 8.5).toFixed(1)}" width="${bw.toFixed(1)}" height="17" rx="4" fill="rgba(15,24,22,0.90)" stroke="rgba(229,200,112,0.58)" stroke-width="1"/>
            <text x="${midX.toFixed(1)}" y="${(midY + 3).toFixed(1)}" fill="#f3e7c6" font-size="9.2" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${lbl}</text>
          `;
        }

        refPts.forEach((p, idx) => {
          const fillCol = idx === 0 ? '#34d399' : '#e5c870';
          body += `
            <circle cx="${px(p[0]).toFixed(1)}" cy="${py(p[1]).toFixed(1)}" r="4.2" fill="${fillCol}" stroke="#0f1715" stroke-width="1.4"/>
            <text x="${(px(p[0]) + 7).toFixed(1)}" y="${(py(p[1]) - 6).toFixed(1)}" fill="${fillCol}" font-size="9" font-weight="700" font-family="JetBrains Mono, monospace">P${idx + 1}</text>
          `;
        });
      }

      return `<svg viewBox="0 0 ${W} ${H}" class="tech-svg" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
    }

    let planW, planH;
    if (m.shape === 'straight') {
      planW = m.totalRun;
      planH = m.totalWidth;
    } else if (m.shape === 'l_shaped') {
      planW = m.planLengthA;
      planH = m.planDepthB;
    } else {
      planW = m.planLengthA;
      planH = m.planDepthB;
    }

    const scale = Math.min((W - pad * 2) / planW, (H - pad * 2) / planH);
    const dw = planW * scale, dh = planH * scale;
    const ox = (W - dw) / 2, oy = (H - dh) / 2;
    const px = (x) => flip ? (ox + dw - x * scale) : (ox + x * scale);
    const py = (y) => oy + y * scale;
    const rectSvg = (x, y, w, h, fill, stroke, label) => {
      const rx = flip ? (ox + dw - (x + w) * scale) : (ox + x * scale);
      const ry = oy + y * scale;
      const rw = w * scale, rh = h * scale;
      return `
        <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
        ${label ? `<text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 3).toFixed(1)}" fill="var(--text)" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${esc(label)}</text>` : ''}
      `;
    };

    let body = '';
    const stW = m.totalWidth;

    if (m.shape === 'straight') {
      const fl = model.flights[0];
      // Left & right stringer flanges
      body += rectSvg(0, 0, fl.run, m.stringerFlange, 'rgba(196,164,100,0.20)', '#d6bc86');
      body += rectSvg(0, stW - m.stringerFlange, fl.run, m.stringerFlange, 'rgba(196,164,100,0.20)', '#d6bc86');
      for (let i = 1; i <= fl.treads; i++) {
        body += rectSvg((i - 1) * fl.treadDepth, m.thickness, fl.treadDepth, m.clearWidth, 'rgba(52,211,153,0.12)', '#34d399', String(i));
      }
      body += svgDimArrow(ox, oy + dh + 20, ox + dw, oy + dh + 20, `X = ${Math.round(fl.run)} mm`, '#d6bc86', 12);
      body += svgDimArrow(ox - 18, oy, ox - 18, oy + dh, `W = ${stW} mm`, '#d6bc86', -14, true);
    } else if (m.shape === 'l_shaped') {
      const flLow = model.flights[0], flUp = model.flights[1];
      const L = model.landing;
      const turnOffset = L.turnRises || 1;
      const turnSpan = L.turnSpan || L.width;
      if (L.turnStyle === 'winders' && L.winderSteps && L.winderSteps.length) {
        // SteelCalcPro 5-step balanced fan: origin (0, 0) = outer corner, inner corner = (W, W), span = turnSpan
        for (const ws of L.winderSteps) {
          const ptsStr = ws.pts.map(([u, v]) => `${px(u).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
          const mx = ws.pts.reduce((s, p) => s + p[0], 0) / ws.pts.length;
          const my = ws.pts.reduce((s, p) => s + p[1], 0) / ws.pts.length;
          body += `
            <polygon points="${ptsStr}" fill="rgba(229,200,112,0.22)" stroke="#e5c870" stroke-width="1.3"/>
            <text x="${px(mx).toFixed(1)}" y="${(py(my) + 3).toFixed(1)}" fill="#f3e7c6" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${ws.stepNum}</text>
          `;
        }
        // Subtle note showing uniform inner-stringer winder width (DIN 18065!)
        if (L.dIn) {
          body += `<text x="${px(L.width + 85).toFixed(1)}" y="${py(L.depth + 35).toFixed(1)}" fill="#e5c870" font-size="9.5" font-weight="700" font-family="JetBrains Mono, monospace">Unut. rub: ${L.dIn} mm</text>`;
        }
      } else {
        body += rectSvg(0, 0, L.width, L.depth, 'rgba(118,184,173,0.20)', '#76b8ad', `PODEST +${Math.round(L.elevationY)}`);
      }
      // Lower straight flight going UP along -Y into turn edge (y from planDepthB down to turnSpan)
      for (let i = 1; i <= flLow.treads; i++) {
        const yTop = m.planDepthB - i * flLow.treadDepth;
        body += rectSvg(0, yTop, stW, flLow.treadDepth, 'rgba(52,211,153,0.14)', '#34d399', String(i));
      }
      // Upper straight flight going RIGHT along +X from turn edge (x from turnSpan to planLengthA)
      for (let i = 1; i <= flUp.treads; i++) {
        const x0 = turnSpan + (i - 1) * flUp.treadDepth;
        body += rectSvg(x0, 0, flUp.treadDepth, stW, 'rgba(52,211,153,0.14)', '#34d399', String(flLow.treads + turnOffset + i));
      }
      body += svgDimArrow(ox, oy - 18, ox + dw, oy - 18, `A = ${Math.round(m.planLengthA)} mm`, '#d6bc86', -10);
      body += svgDimArrow(ox - 20, oy, ox - 20, oy + dh, `B = ${Math.round(m.planDepthB)} mm`, '#d6bc86', -22, true);
    } else {
      // U-shaped: Turn box on right side (x: planLengthA - W .. planLengthA, y: 0 .. planDepthB)
      const flLow = model.flights[0], flUp = model.flights[1];
      const L = model.landing;
      const runLen = m.planLengthA - L.depth;
      const turnOffset = L.turnRises || 1;
      if (L.turnStyle === 'winders' && L.winderSteps && L.winderSteps.length) {
        const cx = runLen + L.depth / 2, cy = L.width / 2;
        for (const ws of L.winderSteps) {
          const ptsStr = ws.pts.map(([u, v]) => `${px(cx + u).toFixed(1)},${py(cy + v).toFixed(1)}`).join(' ');
          const mx = ws.pts.reduce((s, p) => s + (cx + p[0]), 0) / ws.pts.length;
          const my = ws.pts.reduce((s, p) => s + (cy + p[1]), 0) / ws.pts.length;
          body += `
            <polygon points="${ptsStr}" fill="rgba(229,200,112,0.20)" stroke="#e5c870" stroke-width="1.3"/>
            <text x="${px(mx).toFixed(1)}" y="${(py(my) + 3).toFixed(1)}" fill="#f3e7c6" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${ws.stepNum}</text>
          `;
        }
      } else {
        body += rectSvg(runLen, 0, L.depth, L.width, 'rgba(118,184,173,0.20)', '#76b8ad', `PODEST +${Math.round(L.elevationY)}`);
      }
      // Lower flight on bottom (y: planDepthB - W .. planDepthB, x: 0 -> runLen)
      for (let i = 1; i <= flLow.treads; i++) {
        body += rectSvg((i - 1) * flLow.treadDepth, L.width - stW, flLow.treadDepth, stW, 'rgba(52,211,153,0.14)', '#34d399', String(i));
      }
      // Upper flight on top returning left (y: 0 .. W, x: runLen -> 0)
      for (let i = 1; i <= flUp.treads; i++) {
        const x0 = runLen - i * flUp.treadDepth;
        body += rectSvg(x0, 0, flUp.treadDepth, stW, 'rgba(52,211,153,0.14)', '#34d399', String(flLow.treads + turnOffset + i));
      }
      body += svgDimArrow(ox, oy - 18, ox + dw, oy - 18, `A = ${Math.round(m.planLengthA)} mm`, '#d6bc86', -10);
      body += svgDimArrow(ox - 20, oy, ox - 20, oy + dh, `B = ${Math.round(m.planDepthB)} mm`, '#d6bc86', -22, true);
    }

    return `<svg viewBox="0 0 ${W} ${H}" class="tech-svg" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
  }

  /**
   * 3. Zoomed Step Detail SVG (exact SteelCalcPro Step Detail style!)
   */
  function renderStepDetailSvg(model, flightIdx = 0) {
    const m = model.metrics;
    const fl = model.flights[flightIdx] || model.flights[model.flights.length - 1];
    const W = 680, H = 260;

    // Draw 2 consecutive folded sheet metal steps sitting on the L-profile or central spine tube!
    const g = fl.going, r = fl.riserHeight, nos = m.treadNosing || 0, plateD = fl.treadPlateDepth;
    const scale = Math.min(162 / Math.max(g, plateD), 100 / r);
    const ox = 86, oy = 186;

    const sx = (x) => ox + x * scale;
    const sy = (y) => oy - y * scale;

    // Stringer band behind 2 steps: TOP EDGE passes EXACTLY through theoretical sharp corners (-nos, 0) & (g - nos, r)!
    const alpha = fl.angleRad;
    const nx = -Math.sin(alpha), ny = Math.cos(alpha);
    const strH = m.stringerHeight;
    const ax0 = -nos - 70, ay0 = -70 * Math.tan(alpha);
    const ax1 = 2 * g - nos + 60, ay1 = (2 * g + 60) * Math.tan(alpha);
    const strPts = [
      [sx(ax0), sy(ay0)],
      [sx(ax1), sy(ay1)],
      [sx(ax1 - nx * strH), sy(ay1 - ny * strH)],
      [sx(ax0 - nx * strH), sy(ay0 - ny * strH)],
    ].map(p => p.join(',')).join(' ');
    const sharpMarker = `
      <circle cx="${sx(-nos).toFixed(1)}" cy="${sy(0).toFixed(1)}" r="3.2" fill="#e5c870"/>
      <circle cx="${sx(g - nos).toFixed(1)}" cy="${sy(r).toFixed(1)}" r="3.2" fill="#e5c870"/>
    `;

    const drawStepProfile = (xOff, yOff) => {
      const lip = m.stepFrontLip, t = m.thickness, rIn = m.bendRadius, rOut = rIn + t;
      const xF = sx(xOff - nos);
      const xB = sx(xOff + g);
      const yT = sy(yOff);
      const yBot = sy(yOff - lip);
      const tPx = Math.max(3.2, t * scale);
      const ro = Math.min(rOut * scale, (xB - xF) * 0.2, (yBot - yT) * 0.4);
      const ri = Math.max(1.2, ro - tPx);
      // TRUE SOLID FILLED 4/5/6 mm Inverted-U Sheet Metal Cross-Section with rounded R6 bends!
      const solidPath = `
        M ${xF.toFixed(1)} ${yBot.toFixed(1)}
        L ${xF.toFixed(1)} ${(yT + ro).toFixed(1)}
        Q ${xF.toFixed(1)} ${yT.toFixed(1)} ${(xF + ro).toFixed(1)} ${yT.toFixed(1)}
        L ${(xB - ro).toFixed(1)} ${yT.toFixed(1)}
        Q ${xB.toFixed(1)} ${yT.toFixed(1)} ${xB.toFixed(1)} ${(yT + ro).toFixed(1)}
        L ${xB.toFixed(1)} ${yBot.toFixed(1)}
        L ${(xB - tPx).toFixed(1)} ${yBot.toFixed(1)}
        L ${(xB - tPx).toFixed(1)} ${(yT + tPx + ri).toFixed(1)}
        Q ${(xB - tPx).toFixed(1)} ${(yT + tPx).toFixed(1)} ${(xB - tPx - ri).toFixed(1)} ${(yT + tPx).toFixed(1)}
        L ${(xF + tPx + ri).toFixed(1)} ${(yT + tPx).toFixed(1)}
        Q ${(xF + tPx).toFixed(1)} ${(yT + tPx).toFixed(1)} ${(xF + tPx).toFixed(1)} ${(yT + tPx + ri).toFixed(1)}
        L ${(xF + tPx).toFixed(1)} ${yBot.toFixed(1)}
        Z`;
      return `
        <path d="${solidPath}" fill="rgba(52,211,153,0.45)" stroke="#34d399" stroke-width="1.3" stroke-linejoin="round"/>
        <!-- Tab & Slot weld pockets -->
        <rect x="${sx(xOff - nos + m.tabEdgeOffset).toFixed(1)}" y="${(yT + 0.5).toFixed(1)}" width="${(m.tabLength * scale).toFixed(1)}" height="${tPx.toFixed(1)}" fill="#e5c870" rx="1"/>
        <rect x="${sx(xOff + g - m.tabEdgeOffset - m.tabLength).toFixed(1)}" y="${(yT + 0.5).toFixed(1)}" width="${(m.tabLength * scale).toFixed(1)}" height="${tPx.toFixed(1)}" fill="#e5c870" rx="1"/>
      `;
    };

    const isCT = m.structureType === 'central_tube';
    let bgStructSvg = '';
    if (isCT) {
      const th = m.tubeH || 140;
      const spineOff = m.spineOffsetV || 240;
      const tanA = Math.tan(alpha), cosA = Math.cos(alpha);
      const ySp = (x) => (x + nos) * tanA - spineOff;
      const x0s = -nos - 65, x1s = 2 * g - nos + 55;
      const spPoly = [
        [sx(x0s), sy(ySp(x0s))],
        [sx(x1s), sy(ySp(x1s))],
        [sx(x1s), sy(ySp(x1s) - th / cosA)],
        [sx(x0s), sy(ySp(x0s) - th / cosA)],
      ].map(p => p.join(',')).join(' ');
      bgStructSvg += `<polygon points="${spPoly}" fill="rgba(196,164,100,0.18)" stroke="#e5c870" stroke-width="1.6"/>`;
      const tubeD = Math.min(th, Math.max(80, plateD - 24));
      for (const [xOff, yOff] of [[0, 0], [g, r]]) {
        const xC = xOff - nos + plateD * 0.5;
        const xL = xC - tubeD * 0.5, xR = xC + tubeD * 0.5;
        const yBotL = ySp(xL), yBotR = ySp(xR), yTopR = yOff - m.thickness;
        const rPoly = [[sx(xL), sy(yBotL)], [sx(xL), sy(yTopR)], [sx(xR), sy(yTopR)], [sx(xR), sy(yBotR)]].map(p => p.join(',')).join(' ');
        bgStructSvg += `
          <polygon points="${rPoly}" fill="rgba(196,164,100,0.34)" stroke="#e5c870" stroke-width="1.5"/>
          <!-- Front/Rear bottom Tabs into central spine (±X) -->
          <rect x="${(sx(xL) - 1).toFixed(1)}" y="${sy(yBotL).toFixed(1)}" width="4.5" height="7" fill="#e5c870" rx="1"/>
          <rect x="${(sx(xR) - 3.5).toFixed(1)}" y="${sy(yBotR).toFixed(1)}" width="4.5" height="7" fill="#e5c870" rx="1"/>
        `;
      }
    } else {
      bgStructSvg = `<polygon points="${strPts}" fill="rgba(196,164,100,0.12)" stroke="#d6bc86" stroke-width="1.5"/>${sharpMarker}`;
    }

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" class="tech-svg" xmlns="http://www.w3.org/2000/svg">
        ${bgStructSvg}
        ${drawStepProfile(0, 0)}
        ${drawStepProfile(g, r)}

        <!-- Dimensions G (Going), R (Riser), Lip 50 -->
        ${svgDimArrow(sx(0), sy(0) - 22, sx(g), sy(0) - 22, `G = ${g.toFixed(1)} mm${nos > 0 ? ` (+${nos})` : ''}`, '#34d399', -10)}
        ${svgDimArrow(sx(g) + 18, sy(0), sx(g) + 18, sy(r), `R = ${fl.riserHeight.toFixed(1)} mm`, '#d6bc86', 44)}
        ${svgDimArrow(sx(0) - 18, sy(0), sx(0) - 18, sy(-m.stepFrontLip), `${m.stepFrontLip}`, '#76b8ad', -16)}

        <!-- Technical callout box on right -->
        <g transform="translate(465, 22)">
          <rect x="0" y="0" width="198" height="196" rx="10" fill="rgba(15,24,22,0.88)" stroke="rgba(212,175,55,0.35)" stroke-width="1"/>
          <text x="12" y="22" fill="#e5c870" font-size="11" font-weight="700">${isCT ? 'CIJEV + DUAL TAB &amp; SLOT' : 'DETALJ LIMA &amp; TAB-SLOT'}</text>
          <text x="12" y="44" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">t=${m.thickness}mm R_un=${m.bendRadius} R_v=${m.outerBendRadius} K=${m.kFactor}</text>
          <text x="12" y="63" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">Gazište: U-lim 2×${m.stepFrontLip} mm (dolje)</text>
          <text x="12" y="82" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">${isCT ? `Cijev: ${m.tubeLabel}×${m.thickness} (isti stupići!)` : `Obrazina: L-profil (krak ${m.stringerFlange} mm)`}</text>
          <text x="12" y="101" fill="#e5c870" font-size="10.5" font-family="JetBrains Mono, monospace">${isCT ? `Dolje (±X): Tab ${m.tabDepth}mm C${m.tabChamfer}` : `Tab: ${m.tabCount}×${m.tabLength}×${m.tabDepth}mm C${m.tabChamfer}`}</text>
          <text x="12" y="120" fill="#fb7185" font-size="10.5" font-family="JetBrains Mono, monospace">${isCT ? `Gore (±Z): 4× utor +${m.tabClearance.toFixed(2)}mm/str` : `Slot: +${m.tabClearance.toFixed(2)}mm/str (${(m.tabLength+2*m.tabClearance).toFixed(1)}×${(m.thickness+2*m.tabClearance).toFixed(1)})`}</text>
          <text x="12" y="139" fill="var(--text-muted)" font-size="10.5" font-family="JetBrains Mono, monospace">Nagib α: ${fl.angleDeg}°</text>
          <text x="12" y="158" fill="#55c48c" font-size="10.5" font-weight="700" font-family="JetBrains Mono, monospace">${isCT ? `Zazor ispod U-ruba: ${m.spineClearanceMm} mm` : `Donji razmak L: ${m.stringerClearanceMm} mm`}</text>
          <text x="12" y="178" fill="#76b8ad" font-size="10.5" font-family="JetBrains Mono, monospace">BA=${m.bendAllowance90}  BD=${m.bendDeduction90}</text>
        </g>
      </svg>`;
    return svg;
  }

  /**
   * 4. Mounting Plate Technical Detail SVG (PL_GORNJA & PL_DONJA)
   */
  function renderPlateDetailSvg(part, m) {
    const W = 320, H = 260;
    const pad = 42;
    const scale = Math.min((W - pad * 2) / part.flatW, (H - pad * 2) / part.flatH);
    const dw = part.flatW * scale, dh = part.flatH * scale;
    const ox = (W - dw) / 2, oy = (H - dh) / 2;
    const rPx = Math.min(m.cornerFillet * scale, dw * 0.2);

    const holesSvg = (part.holes || []).map(h => {
      const cx = ox + h.cx * scale;
      const cy = oy + (part.flatH - h.cy) * scale;
      const hr = Math.max(4, h.r * scale);
      return `
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${hr.toFixed(1)}" fill="rgba(94,234,212,0.18)" stroke="#5eead4" stroke-width="1.4"/>
        <line x1="${(cx - hr - 3).toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + hr + 3).toFixed(1)}" y2="${cy.toFixed(1)}" stroke="#ff7fbf" stroke-width="0.8"/>
        <line x1="${cx.toFixed(1)}" y1="${(cy - hr - 3).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + hr + 3).toFixed(1)}" stroke="#ff7fbf" stroke-width="0.8"/>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" class="tech-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${dw.toFixed(1)}" height="${dh.toFixed(1)}" rx="${rPx.toFixed(1)}"
              fill="rgba(52,211,153,0.12)" stroke="#34d399" stroke-width="1.8"/>
        ${holesSvg}
        ${svgDimArrow(ox, oy + dh + 18, ox + dw, oy + dh + 18, `${part.flatW} mm`, '#d6bc86', 11)}
        ${svgDimArrow(ox - 18, oy, ox - 18, oy + dh, `${part.flatH} mm`, '#d6bc86', -14, true)}
        <text x="${W / 2}" y="18" fill="#e5c870" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace" text-anchor="middle">${esc(part.id)} • t=${part.thickness}mm • ${part.holes.length}×Ø${m.mountingHoleDia} (M12) • R${m.cornerFillet}</text>
      </svg>`;
  }

  global.SMS = global.SMS || {};
  global.SMS.SVG = {
    renderCrossSectionSvg,
    renderElevationSvg,
    renderPlanSvg,
    renderStepDetailSvg,
    renderPlateDetailSvg,
  };
})(window);
