/* ============================================================================
 * assemblyGuide.js — Dynamic Step-by-Step Technical Assembly & Anti-Warp
 *                    Welding Manual Generator (tailored to EACH configured table!)
 *
 * Included exclusively inside the order ZIP archive sent by email:
 *  - Dynamic step sequence from first plate to final grind & leveling
 *  - Anti-warp welding choreography (upside-down build, center-outward
 *    tacking, diagonal alternating skip-weld heat-balance diagram, drop-in leg boxes)
 *  - Crisp monochrome technical vector SVG diagrams per step + complete BOM table
 * ========================================================================== */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==========================================================================
  // Technical Vector SVG Diagrams (Crisp Monochrome Line-Art + Accent Callouts)
  // ==========================================================================
  function svgStep1TopPlate(L, W, t) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrG1" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 1 L8 5 L0 9 Z" fill="#d4af37"/>
        </marker>
      </defs>
      <!-- Level workbench supports -->
      <rect x="38" y="144" width="284" height="10" rx="2" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
      <rect x="64" y="128" width="24" height="16" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
      <rect x="168" y="128" width="24" height="16" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
      <rect x="272" y="128" width="24" height="16" fill="#cbd5e1" stroke="#334155" stroke-width="1.4"/>
      <!-- Upside-down Top Plate (isometric slab) -->
      <polygon points="56,92 262,72 308,108 102,128" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
      <polygon points="56,92 102,128 102,135 56,99" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.6"/>
      <polygon points="102,128 308,108 308,115 102,135" fill="#94a3b8" stroke="#0f172a" stroke-width="1.6"/>
      <!-- Slot cutouts visible on underside -->
      <line x1="115" y1="98" x2="255" y2="84" stroke="#475569" stroke-width="1.4" stroke-dasharray="10 8"/>
      <line x1="138" y1="114" x2="278" y2="100" stroke="#475569" stroke-width="1.4" stroke-dasharray="10 8"/>
      <!-- Flip arrow & Spirit level icon -->
      <path d="M214 38 C196 38, 190 54, 200 66" fill="none" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG1)"/>
      <rect x="242" y="16" width="84" height="18" rx="4" fill="#fef3c7" stroke="#b45309" stroke-width="1.4"/>
      <circle cx="284" cy="25" r="4" fill="#16a34a"/>
      <text x="284" y="47" font-size="9.5" font-weight="700" text-anchor="middle" fill="#0f172a">LIBELA ≤ 0.5 mm</text>
      <!-- Labels -->
      <circle cx="26" cy="26" r="11" fill="#042826"/>
      <text x="26" y="30" font-size="10.5" font-weight="800" text-anchor="middle" fill="#f3d98b">1</text>
      <text x="42" y="30" font-size="9.5" font-weight="700" fill="#0f172a">TOP PLATE (${L}×${W}×${t})</text>
      <text x="180" y="174" font-size="9.2" font-weight="700" text-anchor="middle" fill="#475569">GORNJA PLOČA OKRENUTA NAOPAKO (LICEM PREMA DOLJE)</text>
    </svg>`;
  }

  function svgStep2RibGrid(nLong, nShort) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrG2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 1 L8 5 L0 9 Z" fill="#d4af37"/>
        </marker>
      </defs>
      <!-- Base upside-down top plate -->
      <polygon points="44,124 256,102 316,144 104,166" fill="#f1f5f9" stroke="#334155" stroke-width="1.6"/>
      <!-- Egg-crate rib assembly hovering & dropping down -->
      <g transform="translate(0,-24)">
        <!-- Long ribs -->
        <polygon points="72,96 244,78 244,104 72,122" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
        <polygon points="104,118 276,100 276,126 104,144" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
        <!-- Short ribs interlocking -->
        <polygon points="106,92 146,120 146,144 106,116" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
        <polygon points="164,86 204,114 204,138 164,110" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
        <polygon points="222,80 262,108 262,132 222,104" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
        <!-- Center-outward tack weld stars (orange) -->
        <circle cx="182" cy="100" r="5" fill="#ea580c" stroke="#fff" stroke-width="1.2"/>
        <circle cx="124" cy="106" r="4.5" fill="#ea580c" stroke="#fff" stroke-width="1.2"/>
        <circle cx="240" cy="94" r="4.5" fill="#ea580c" stroke="#fff" stroke-width="1.2"/>
        <text x="182" y="103" font-size="8" font-weight="800" text-anchor="middle" fill="#fff">1</text>
        <text x="124" y="109" font-size="7.5" font-weight="800" text-anchor="middle" fill="#fff">2</text>
        <text x="240" y="97" font-size="7.5" font-weight="800" text-anchor="middle" fill="#fff">3</text>
      </g>
      <!-- Drop-in arrows -->
      <line x1="115" y1="114" x2="115" y2="136" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG2)"/>
      <line x1="235" y1="102" x2="235" y2="124" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG2)"/>
      <!-- Callouts -->
      <circle cx="48" cy="30" r="11" fill="#042826"/><text x="48" y="34" font-size="10.5" font-weight="800" text-anchor="middle" fill="#f3d98b">4</text>
      <text x="64" y="34" font-size="10" font-weight="700" fill="#0f172a">DUGA REBRA ×${nLong}</text>
      <circle cx="194" cy="30" r="11" fill="#042826"/><text x="194" y="34" font-size="10.5" font-weight="800" text-anchor="middle" fill="#f3d98b">5</text>
      <text x="210" y="34" font-size="10" font-weight="700" fill="#0f172a">KRATKA REBRA ×${nShort}</text>
      <text x="180" y="180" font-size="10" font-weight="700" text-anchor="middle" fill="#c2410c">SAMO HEFTATI (TOČKASTO) OD SREDINE PREMA RUBOVIMA!</text>
    </svg>`;
  }

  function svgStep3Skirts() {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrG3" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 1 L8 5 L0 9 Z" fill="#d4af37"/>
        </marker>
      </defs>
      <!-- Table outline top-down (upside down view) -->
      <rect x="64" y="42" width="232" height="106" fill="#f8fafc" stroke="#0f172a" stroke-width="2.2"/>
      <!-- Internal ribs dashed -->
      <line x1="64" y1="95" x2="296" y2="95" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 4"/>
      <line x1="122" y1="42" x2="122" y2="148" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 4"/>
      <line x1="180" y1="42" x2="180" y2="148" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 4"/>
      <line x1="238" y1="42" x2="238" y2="148" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 4"/>
      <!-- Diagonal squareness measurement lines D1 = D2 -->
      <line x1="68" y1="46" x2="292" y2="144" stroke="#0284c7" stroke-width="1.6" stroke-dasharray="5 3"/>
      <line x1="68" y1="144" x2="292" y2="46" stroke="#0284c7" stroke-width="1.6" stroke-dasharray="5 3"/>
      <rect x="138" y="84" width="84" height="22" rx="4" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.3"/>
      <text x="180" y="99" font-size="11" font-weight="800" text-anchor="middle" fill="#0369a1">D1 = D2 (±1mm)</text>
      <!-- Outer skirt push arrows -->
      <line x1="180" y1="18" x2="180" y2="38" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG3)"/>
      <line x1="180" y1="172" x2="180" y2="152" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG3)"/>
      <line x1="30" y1="95" x2="58" y2="95" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG3)"/>
      <line x1="330" y1="95" x2="302" y2="95" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG3)"/>
      <!-- Corner tack dots -->
      <circle cx="64" cy="42" r="5" fill="#ea580c"/><circle cx="296" cy="42" r="5" fill="#ea580c"/>
      <circle cx="64" cy="148" r="5" fill="#ea580c"/><circle cx="296" cy="148" r="5" fill="#ea580c"/>
      <text x="148" y="27" font-size="10" font-weight="700" text-anchor="end" fill="#0f172a">② LONG SKIRT ×2</text>
      <text x="354" y="76" font-size="9.5" font-weight="700" text-anchor="end" fill="#0f172a">③ SHORT</text>
      <text x="354" y="88" font-size="9.5" font-weight="700" text-anchor="end" fill="#0f172a">SKIRT ×2</text>
    </svg>`;
  }

  function svgStep4AntiWarpMap() {
    // Authentic alternating diagonal skip-weld heat-balance map (1->2->3->4->5->6->7->8)
    const pts = [
      { n: 1, x: 145, y: 78 },
      { n: 2, x: 215, y: 112 },
      { n: 3, x: 215, y: 78 },
      { n: 4, x: 145, y: 112 },
      { n: 5, x: 82,  y: 44 },
      { n: 6, x: 278, y: 146 },
      { n: 7, x: 278, y: 44 },
      { n: 8, x: 82,  y: 146 },
    ];
    const badges = pts.map(p =>
      `<circle cx="${p.x}" cy="${p.y}" r="10" fill="#dc2626" stroke="#ffffff" stroke-width="1.6"/>` +
      `<text x="${p.x}" y="${p.y + 3.5}" font-size="10" font-weight="800" text-anchor="middle" fill="#ffffff">${p.n}</text>`
    ).join('');
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Table frame -->
      <rect x="64" y="34" width="232" height="122" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
      <!-- Rib grid -->
      <line x1="64" y1="78" x2="296" y2="78" stroke="#64748b" stroke-width="1.6"/>
      <line x1="64" y1="112" x2="296" y2="112" stroke="#64748b" stroke-width="1.6"/>
      <line x1="145" y1="34" x2="145" y2="156" stroke="#64748b" stroke-width="1.6"/>
      <line x1="215" y1="34" x2="215" y2="156" stroke="#64748b" stroke-width="1.6"/>
      <!-- Diagonal jump lines -->
      <line x1="145" y1="78" x2="215" y2="112" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="4 3"/>
      <line x1="215" y1="78" x2="145" y2="112" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="4 3"/>
      <line x1="82" y1="44" x2="278" y2="146" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.65"/>
      <line x1="278" y1="44" x2="82" y2="146" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.65"/>
      ${badges}
      <text x="180" y="20" font-size="9.5" font-weight="800" text-anchor="middle" fill="#991b1b">DIJAGONALNI RASPORED VARENJA (1 → 2 → 3 → 4 → 5 → 6 → 7 → 8)</text>
      <text x="180" y="177" font-size="8.8" font-weight="700" text-anchor="middle" fill="#0f172a">VAR 25–35 mm • PRESKOK 120 mm • SUPROTNE STRANE (T &lt; 80°C)</text>
    </svg>`;
  }

  function svgStep5LegBoxes(totalLegs) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrG5" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 1 L8 5 L0 9 Z" fill="#d4af37"/>
        </marker>
      </defs>
      <!-- Left: Sub-assembly on workbench (6 + 7 + 8) -->
      <rect x="18" y="22" width="132" height="146" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>
      <text x="84" y="40" font-size="10" font-weight="800" text-anchor="middle" fill="#042826">A) SKLOPITI NA STOLU</text>
      <!-- 6 LEG PLATE with center cutout -->
      <polygon points="44,126 112,116 130,134 62,144" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
      <polygon points="72,126 96,123 102,130 78,133" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>
      <!-- 7 & 8 vertical walls with clean-out window -->
      <polygon points="44,72 112,62 112,116 44,126" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="66" y="82" width="24" height="22" rx="6" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>
      <polygon points="112,62 130,80 130,134 112,116" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/>
      <text x="84" y="159" font-size="9.5" font-weight="700" text-anchor="middle" fill="#475569">⑥ + ⑦ + ⑧ (×${totalLegs} kutija)</text>

      <!-- Arrow A -> B -->
      <line x1="156" y1="95" x2="184" y2="95" stroke="#d4af37" stroke-width="2.6" marker-end="url(#arrG5)"/>

      <!-- Right: Drop-in from open bottom into welded table corner -->
      <rect x="192" y="22" width="150" height="146" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.3"/>
      <text x="267" y="40" font-size="10" font-weight="800" text-anchor="middle" fill="#042826">B) UBACITI ZADNJE ODOZDO</text>
      <!-- Welded table corner upside down -->
      <polygon points="210,122 324,104 324,148 210,162" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <!-- Open notches on skirt -->
      <rect x="236" y="114" width="14" height="12" fill="#ffffff" stroke="#0f172a" stroke-width="1.4"/>
      <rect x="278" y="108" width="14" height="12" fill="#ffffff" stroke="#0f172a" stroke-width="1.4"/>
      <!-- Leg box dropping in -->
      <rect x="236" y="54" width="56" height="36" rx="2" fill="#fef3c7" stroke="#b45309" stroke-width="1.8"/>
      <text x="264" y="76" font-size="9.5" font-weight="800" text-anchor="middle" fill="#92400e">KUTIJA</text>
      <line x1="264" y1="92" x2="264" y2="114" stroke="#d4af37" stroke-width="2.6" marker-end="url(#arrG5)"/>
    </svg>`;
  }

  function svgStep6LegsAndCastorSlots(tubeProf, isCombo) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrG6" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 1 L8 5 L0 9 Z" fill="#d4af37"/>
        </marker>
      </defs>
      <!-- Left: Square tube dropping vertically + 90° square check -->
      <rect x="46" y="28" width="38" height="122" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      <rect x="26" y="142" width="78" height="16" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.8"/>
      <!-- 90° square icon -->
      <path d="M84 142 L116 142 L116 112" fill="none" stroke="#0284c7" stroke-width="2.2"/>
      <rect x="84" y="130" width="12" height="12" fill="none" stroke="#0284c7" stroke-width="1.4"/>
      <text x="116" y="106" font-size="10.5" font-weight="800" text-anchor="middle" fill="#0369a1">90°</text>
      <!-- End cap 9 at top (since upside down) -->
      <rect x="46" y="18" width="38" height="8" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>
      <text x="65" y="14" font-size="9.5" font-weight="800" text-anchor="middle" fill="#92400e">⑨ ČEP (M20)</text>
      <text x="65" y="175" font-size="9.5" font-weight="700" text-anchor="middle" fill="#0f172a">${esc(tubeProf)}</text>

      ${isCombo ? `
      <!-- Right: Zoomed Tab-and-Slot Interlock of 10 CASTOR BRACKET & 11 GUSSETS into Tube Wall Slots! -->
      <rect x="148" y="16" width="196" height="156" rx="8" fill="#f8fafc" stroke="#d4af37" stroke-width="1.6"/>
      <text x="246" y="34" font-size="10" font-weight="800" text-anchor="middle" fill="#042826">SPOJ NA ZUPCE U KUTNU CIJEV</text>
      <!-- Tube wall with 3 laser-cut slots -->
      <rect x="166" y="44" width="34" height="114" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/>
      <!-- 2 vertical gusset slots + 1 horizontal bracket slot -->
      <rect x="190" y="58" width="6" height="24" fill="#0f172a" stroke="#f3d98b" stroke-width="1"/>
      <rect x="174" y="58" width="6" height="24" fill="#0f172a" stroke="#f3d98b" stroke-width="1"/>
      <rect x="174" y="102" width="22" height="7" fill="#0f172a" stroke="#f3d98b" stroke-width="1"/>
      <!-- 10 CASTOR BRACKET with protruding left tab -->
      <path d="M232 102 L242 102 L242 96 L322 96 L322 114 L242 114 L242 109 L232 109 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="1.7"/>
      <circle cx="294" cy="105" r="5" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>
      <!-- 11 CASTOR GUSSET triangle with left & bottom tabs -->
      <path d="M236 62 L244 62 L244 48 L302 90 L282 90 L282 96 L266 96 L266 90 L244 90 L244 82 L236 82 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.7"/>
      <!-- Insertion arrows -->
      <line x1="230" y1="105" x2="206" y2="105" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG6)"/>
      <line x1="232" y1="72" x2="206" y2="72" stroke="#d4af37" stroke-width="2.4" marker-end="url(#arrG6)"/>
      <text x="282" y="132" font-size="9.5" font-weight="700" text-anchor="middle" fill="#0f172a">⑩ NOSAČ + ⑪ TROKUTI ×2</text>
      <text x="282" y="145" font-size="9" font-weight="600" text-anchor="middle" fill="#c2410c">Ubaciti u 3 utora → heftati → variti</text>
      ` : `
      <!-- Right: 4-side alternating weld order around leg tube -->
      <rect x="164" y="28" width="170" height="134" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
      <text x="249" y="48" font-size="10" font-weight="800" text-anchor="middle" fill="#042826">REDOSLIJED VARENJA CIJEVI</text>
      <rect x="219" y="68" width="60" height="60" rx="6" fill="#cbd5e1" stroke="#0f172a" stroke-width="2"/>
      <circle cx="249" cy="65" r="9" fill="#dc2626"/><text x="249" y="68.5" font-size="9.5" font-weight="800" text-anchor="middle" fill="#fff">1</text>
      <circle cx="249" cy="131" r="9" fill="#dc2626"/><text x="249" y="134.5" font-size="9.5" font-weight="800" text-anchor="middle" fill="#fff">2</text>
      <circle cx="216" cy="98" r="9" fill="#dc2626"/><text x="216" y="101.5" font-size="9.5" font-weight="800" text-anchor="middle" fill="#fff">3</text>
      <circle cx="282" cy="98" r="9" fill="#dc2626"/><text x="282" y="101.5" font-size="9.5" font-weight="800" text-anchor="middle" fill="#fff">4</text>
      <text x="249" y="154" font-size="9" font-weight="700" text-anchor="middle" fill="#475569">Uvijek suprotne strane: 1→2 pa 3→4</text>
      `}
    </svg>`;
  }

  function svgStep7FlipAndFinish(weightKg) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Upright completed welding table -->
      <polygon points="58,64 256,48 308,74 110,90" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
      <polygon points="58,64 110,90 110,108 58,82" fill="#cbd5e1" stroke="#0f172a" stroke-width="1.8"/>
      <polygon points="110,90 308,74 308,92 110,108" fill="#94a3b8" stroke="#0f172a" stroke-width="1.8"/>
      <!-- 4 legs -->
      <rect x="66" y="86" width="12" height="62" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
      <rect x="114" y="108" width="12" height="62" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
      <rect x="290" y="92" width="12" height="62" fill="#475569" stroke="#0f172a" stroke-width="1.5"/>
      <!-- Leveling feet pads -->
      <ellipse cx="72" cy="152" rx="11" ry="4" fill="#0f172a"/>
      <ellipse cx="120" cy="174" rx="11" ry="4" fill="#0f172a"/>
      <ellipse cx="296" cy="158" rx="11" ry="4" fill="#0f172a"/>
      <!-- Spirit level & check badge on top -->
      <rect x="150" y="54" width="66" height="14" rx="3" fill="#fef3c7" stroke="#b45309" stroke-width="1.3"/>
      <circle cx="183" cy="61" r="3.5" fill="#16a34a"/>
      <!-- Weight warning pill -->
      <rect x="18" y="16" width="154" height="24" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.4"/>
      <text x="95" y="32" font-size="10" font-weight="800" text-anchor="middle" fill="#991b1b">⚠ MASA STOLA: ~${weightKg} kg</text>
      <rect x="184" y="16" width="160" height="24" rx="6" fill="#dcfce7" stroke="#16a34a" stroke-width="1.4"/>
      <text x="264" y="32" font-size="10" font-weight="800" text-anchor="middle" fill="#166534">✓ BRUŠENJE + NIVELIRANJE</text>
    </svg>`;
  }

  function svgStep8Accessories(count) {
    return `<svg viewBox="0 0 360 190" class="df-manual-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- 3D Box Square + V-Block interlocking diagram -->
      <rect x="34" y="36" width="126" height="114" rx="8" fill="#f8fafc" stroke="#d4af37" stroke-width="1.5"/>
      <polygon points="56,126 112,126 112,62 86,62 86,102 56,102" fill="#fef3c7" stroke="#0f172a" stroke-width="1.8"/>
      <polygon points="112,62 134,50 134,114 112,126" fill="#e5c870" stroke="#0f172a" stroke-width="1.8"/>
      <circle cx="99" cy="82" r="4" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>
      <circle cx="99" cy="112" r="4" fill="#ffffff" stroke="#0f172a" stroke-width="1.3"/>
      <text x="97" y="142" font-size="9.5" font-weight="800" text-anchor="middle" fill="#042826">3D KUTNICI &amp; V-BLOKOVI</text>

      <rect x="180" y="36" width="150" height="114" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
      <text x="255" y="60" font-size="10.5" font-weight="800" text-anchor="middle" fill="#042826">PRIBOR U PAKETU: ${count} kom</text>
      <text x="255" y="82" font-size="9.5" text-anchor="middle" fill="#334155">1. Složiti na zupce &amp; 90° provjera</text>
      <text x="255" y="100" font-size="9.5" text-anchor="middle" fill="#334155">2. Heftati dijagonalno (bez uvijanja)</text>
      <text x="255" y="118" font-size="9.5" text-anchor="middle" fill="#334155">3. Kratki varovi + brušenje u ravnini</text>
      <text x="255" y="136" font-size="9.5" font-weight="700" text-anchor="middle" fill="#166534">✓ Radne plohe moraju biti ravne!</text>
    </svg>`;
  }

  // ==========================================================================
  // Build Dynamic Step Array Tailored to the Exact Configured Table Model
  // ==========================================================================
  function buildAssemblySteps(model, lang) {
    const isEn = lang === 'en';
    const d = model.dims;
    const rp = model.ribPositions || { longRibYs: [], shortRibXs: [] };
    const nLong = rp.longRibYs ? rp.longRibYs.length : 0;
    const nShort = rp.shortRibXs ? rp.shortRibXs.length : 0;
    const hasRibs = !!(model.cfg.enableRibs && (nLong > 0 || nShort > 0));
    const hasLegPlates = !!model.cfg.enableLegPlates;
    const hasLegs = !!d.enableLegs;
    const isCombo = hasLegs && d.legFootType === 'combo';
    const totalLegs = d.totalLegsCount || 0;
    const midLegs = Math.max(0, totalLegs - 4);
    const weightKg = (model.metrics && model.metrics.totalWeightKg ? model.metrics.totalWeightKg : 0).toFixed(1);
    const accList = (model.accessories && model.accessories.catalogDetails || []).filter(a => a.qty > 0);
    const accCount = accList.reduce((s, a) => s + a.qty, 0);

    const steps = [];
    let stepNum = 1;

    // STEP 1: Upside-down Top Plate & Flat Preparation
    steps.push({
      num: stepNum++,
      badge: isEn ? 'PREPARATION & BASE' : 'PRIPREMA I BAZA',
      title: isEn
        ? 'Lay the Top Plate UPSIDE-DOWN on a dead-flat surface'
        : 'Položite gornju ploču NAOPAKO na ravnu podlogu',
      parts: [
        `1× 1 TOP PLATE (${d.L} × ${d.W} × ${d.t} mm)`,
      ],
      svg: svgStep1TopPlate(d.L, d.W, d.t),
      instructions: isEn ? [
        'Clean any laser dross or oxide film from all tabs and slots with a wire brush or light flap disc so every joint seats cleanly by hand.',
        `Place 1 TOP PLATE (${d.L}×${d.W}×${d.t} mm) FACE-DOWN on level trestles, shims, or a verified flat floor (check flatness with a straightedge & spirit level ≤ 0.5 mm).`,
        'Build the ENTIRE table upside-down first — gravity keeps the working surface flat while the internal frame locks it rigid.',
      ] : [
        'Očistite lagani rub od lasera (srha/oksid) na svim zupcima i utorima čeličnom četkom ili lamelnom šajbom kako bi svaki spoj lagano sjeo rukom.',
        `Položite gornju ploču 1 TOP PLATE (${d.L}×${d.W}×${d.t} mm) RADNOM PLOHOM PREMA DOLJE na ravne nosače/štafle iznivelirane libelom (odstupanje ≤ 0,5 mm).`,
        'Cijeli stol sastavljajte i varite NAOPAKO — vlastita težina drži radnu ploču savršeno ravnom dok je unutarnja rešetka zaključava u krutu konstrukciju.',
      ],
      antiWarpTip: isEn
        ? 'GOLDEN ANTI-WARP RULE: NEVER run long continuous welds! First assemble and TACK-WELD everything, then stitch-weld (25–35 mm) in opposite diagonal quadrants while keeping steel below 80 °C.'
        : 'ZLATNO PRAVILO PROTIV UVIJANJA: NIKAD ne povlačite duge neprekidne varove odjednom! Prvo sve složite i samo HEFTAJTE (točkasto), a zatim varite kratkim varovima (25–35 mm) naizmjenično na suprotnim dijagonalama da lim ostane ispod 80 °C.',
    });

    // STEP 2: Internal Egg-Crate Rib Grid (if enabled)
    if (hasRibs) {
      const ribParts = [];
      if (nLong > 0) ribParts.push(`${nLong}× 4 LONG RIB (${d.L} × ${d.ribTotalH} × ${d.t} mm)`);
      if (nShort > 0) ribParts.push(`${nShort}× 5 SHORT RIB (${d.W} × ${d.ribTotalH} × ${d.t} mm)`);
      steps.push({
        num: stepNum++,
        badge: isEn ? 'INTERNAL FRAME' : 'UNUTARNJA REŠETKA',
        title: isEn
          ? `Assemble internal rib grid (${nLong} long × ${nShort} short) and drop into Top Plate`
          : `Složite rešetku rebara (${nLong} duga × ${nShort} kratka) i ubacite u gornju ploču`,
        parts: ribParts,
        svg: svgStep2RibGrid(nLong, nShort),
        instructions: isEn ? [
          `Interlock the ${nLong} Long Ribs and ${nShort} Short Ribs through their half-lap slots into a rigid egg-crate grid.`,
          'Drop the assembled grid straight down into the internal slots of the upside-down 1 TOP PLATE — verify every tab seats flush with the top surface.',
          'TACK-WELD ONLY (5–8 mm tacks): tack rib-to-rib intersections starting from the CENTER outward (1 → 2 → 3), then tack rib tabs to 1 TOP PLATE alternating left & right sides.',
        ] : [
          `Međusobno uklopite ${nLong} dugih rebara (4 LONG RIB) i ${nShort} kratkih rebara (5 SHORT RIB) kroz njihove križne utore u jedinstvenu rešetku.`,
          'Spustite cijelu rešetku odozgo u otvorene utore na gornjoj ploči 1 TOP PLATE i provjerite da je svaki zubac sjeo do kraja (u ravnini).',
          'SAMO HEFTANJE (točkice 5–8 mm): prvo heftajte križanja rebara OD SREDINE PREMA VAN (1 → 2 → 3), a zatim heftajte zupce rebara za gornju ploču naizmjenično lijevo i desno.',
        ],
        antiWarpTip: isEn
          ? 'Keep each rib square (90°) to the top plate when tacking. Tacking from the center outward lets thermal shrinkage equalize symmetrically instead of bowing the plate.'
          : 'Provjerite kutnikom (90°) da rebra stoje okomito. Heftanje od sredine prema rubovima ravnomjerno raspoređuje stezanje i sprječava „trbuh” u sredini ploče.',
      });
    }

    // STEP 3: Outer Perimeter Skirts & Diagonal Squareness Check
    steps.push({
      num: stepNum++,
      badge: isEn ? 'OUTER BOX' : 'VANJSKI OKVIR (BOČNICE)',
      title: isEn
        ? 'Mount all 4 side skirts & verify exact diagonals (D1 = D2)'
        : 'Postavite sve 4 bočne stranice i provjerite dijagonale (D1 = D2)',
      parts: [
        `2× 2 LONG SKIRT (${d.L} × ${d.H} × ${d.t} mm)`,
        `2× 3 SHORT SKIRT (${d.W} × ${d.H} × ${d.t} mm)`,
      ],
      svg: svgStep3Skirts(),
      instructions: isEn ? [
        'Fit both 2 LONG SKIRT and both 3 SHORT SKIRT onto the outer perimeter notches of 1 TOP PLATE, locking all 4 corner finger-joints and internal rib end-tabs.',
        'Pull the box snug with ratchet straps or F-clamps so zero gaps remain at any corner or top tab.',
        'CRITICAL CHECK: Measure both diagonals (D1 and D2) corner-to-corner with a tape measure — adjust until |D1 − D2| ≤ 1 mm!',
        'TACK-WELD ONLY: tack all 4 corners first, then tack every 2nd top tab alternating opposite sides (North → South → East → West).',
      ] : [
        'Nataknite 2 duge bočnice (2 LONG SKIRT) i 2 kratke bočnice (3 SHORT SKIRT) u vanjske zupce gornje ploče te uklopite sve 4 kutne zupce i bočne zupce unutarnjih rebara.',
        'Stegnite okvir gurtnom ili stegama da svi rubovi i zupci legnu bez zazora.',
        'KLJUČNA PROVJERA: Metrom izmjerite obje dijagonale (D1 i D2) iz kuta u kut — poravnajte dok razlika ne bude |D1 − D2| ≤ 1 mm!',
        'SAMO HEFTANJE: prvo heftajte sva 4 vanjska kuta, a zatim svaki drugi gornji zubac naizmjenično na suprotnim stranicama (Sjever → Jug → Istok → Zapad).',
      ],
      antiWarpTip: isEn
        ? 'Double-check flatness along the underside before full welding — if a corner lifted 1 mm, clamp it flat against the support now while only tacked!'
        : 'Prije punog varenja još jednom provjerite ravnost stola — dok je sve samo heftano lako možete stegnuti i ispraviti eventualni pomak od 1 mm.',
    });

    // STEP 4: Anti-Warp Diagonal Skip-Weld Sequence (The Heart of Flatness!)
    steps.push({
      num: stepNum++,
      badge: isEn ? 'ANTI-WARP WELDING' : 'ZAVARIVANJE BEZ UVIJANJA',
      title: isEn
        ? 'Execute the Diagonal Alternating Skip-Weld Sequence (1 → 8)'
        : 'Zavarite okvir po dijagonalnom „Skip-Weld” rasporedu (1 → 8)',
      parts: [
        isEn ? 'Welded core box (Top + Ribs + 4 Skirts)' : 'Heftani korpus stola (Ploča + Rebra + 4 Bočnice)',
      ],
      svg: svgStep4AntiWarpMap(),
      instructions: isEn ? [
        'STAGE A — Internal Rib Intersections (Points 1 → 2 → 3 → 4): Weld vertical rib-to-rib joints first, alternating opposite quadrants and balancing left/right fillets on each joint.',
        'STAGE B — Rib & Skirt Underside Stitches: Lay short 25–35 mm fillet welds every 120–150 mm on the UNDERSIDE, always jumping to the diagonally opposite quadrant after each weld!',
        'STAGE C — Outer Corner Finger-Joints (Points 5 → 6 → 7 → 8): Weld exterior corner tabs alternating opposite corners (Corner 5 → Corner 6 → Corner 7 → Corner 8).',
        'COOLING PAUSES: After every 4–6 stitch welds, pause 2–3 minutes so heat dissipates evenly. Never let any area glow or exceed ~80 °C.',
      ] : [
        'FAZA A — Križanja rebara (Točke 1 → 2 → 3 → 4): Prvo zavarite spojeve rebara iznutra, skačući na dijagonalno suprotno križanje i vareći simetrično s obje strane rebra.',
        'FAZA B — Unutarnji varovi rebara i bočnica: Vucite kratke varove duljine 25–35 mm s razmakom 120–150 mm s DONJE strane ploče — nakon svakog vara skočite na dijagonalno suprotnu stranu stola!',
        'FAZA C — Vanjski kutovi bočnica (Točke 5 → 6 → 7 → 8): Zavarite vanjske kutne zupce naizmjenično po dijagonali (Kut 5 → Kut 6 → Kut 7 → Kut 8).',
        'PAUZE ZA HLAĐENJE: Nakon svaka 4–6 kratka vara napravite pauzu 2–3 minute da se toplina izjednači — ploča se ne smije pregrijati (> 80 °C).',
      ],
      antiWarpTip: isEn
        ? 'Why this works: Welding Point 1 creates slight pull; immediately welding opposite Point 2 cancels that pull before the steel locks in a bend. Full continuous welds along a welding table top will ALWAYS warp it!'
        : 'Zašto stol ostaje ravan: toplinsko stezanje u točki 1 odmah se poništava varom u suprotnoj točki 2 prije nego se čelik „zaključa”. Dugi neprekidni varovi po cijeloj dužini ploče UVIJEK iskrive stol!',
    });

    // STEP 5: Drop-In Leg Pocket Boxes (Assembled LAST from Open Bottom!)
    if (hasLegPlates) {
      const boxParts = [
        `${totalLegs}× 6 LEG PLATE (${d.legPlateSize} × ${d.legPlateSize} × ${d.t} mm)`,
        `${4 + midLegs * 2}× 7 LEG BOX SIDE`,
        `${totalLegs}× 8 LEG BOX BRIDGE`,
      ];
      steps.push({
        num: stepNum++,
        badge: isEn ? 'DROP-IN LEG BOXES' : 'KUTIJE NOGU (ZADNJE ODOZDO)',
        title: isEn
          ? `Pre-assemble ${totalLegs} Leg Boxes on the bench, then drop in from bottom`
          : `Sastavite ${totalLegs} kutije nogu na stolu i ubacite ih ZADNJE odozdo`,
        parts: boxParts,
        svg: svgStep5LegBoxes(totalLegs),
        instructions: isEn ? [
          `On the workbench, interlock each leg pocket sub-assembly (6 LEG PLATE + 7 LEG BOX SIDE + 8 LEG BOX BRIDGE) — total ${totalLegs} boxes${midLegs > 0 ? ` (4 corner + ${midLegs} middle)` : ' (4 corners)'}.`,
          'Verify 90° squareness of each box, tack-weld its corners, and weld short balanced stitches inside the clean-out window edges.',
          'Drop each pre-assembled box straight into the open bottom-entry notches of the already-welded upside-down table skirts!',
          'Tack all boxes first, then stitch-weld symmetrically around the skirt notches (opposite corners first: FL → RR → FR → RL).',
        ] : [
          `Na radnom stolu zasebno složite svaku kutiju noge (6 LEG PLATE + 7 LEG BOX SIDE + 8 LEG BOX BRIDGE) — ukupno ${totalLegs} kutija${midLegs > 0 ? ` (4 kutne + ${midLegs} srednje)` : ' (4 kutne)'}.`,
          'Provjerite pravi kut (90°) svake kutije, heftajte spojeve i povucite kratke simetrične varove iznutra.',
          'Gotove kutije ubacite ZADNJE odozgo (u otvorene donje utore bočnica na naopako okrenutom stolu) — ulaze bez rastavljanja okvira!',
          'Prvo heftajte sve kutije, a zatim ih zavarite kratkim varovima naizmjenično na suprotnim kutovima stola.',
        ],
        antiWarpTip: isEn
          ? 'Because the main table frame is ALREADY welded & rigid in Step 4, dropping the leg boxes in last adds zero twist to the top working surface!'
          : 'Budući da je glavni okvir već zavaren i krut u Koraku 4, naknadno ubacivanje kutija nogu ne može više iskriviti radnu plohu stola!',
      });
    }

    // STEP 6: Square Tube Legs, End Caps & Tab-and-Slot Castor Brackets/Gussets
    if (hasLegs) {
      const tubeProf = `${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm, L=${d.legTubeCutLength} mm`;
      const legParts = [
        `${totalLegs}× CIJEV ${tubeProf}`,
        `${totalLegs}× 9 LEG END CAP (Ø21 / M20)`,
      ];
      if (isCombo) {
        legParts.push(`4× 10 CASTOR BRACKET (s zupcem za cijev)`);
        legParts.push(`8× 11 CASTOR GUSSET (s 2 zupca: cijev + nosač)`);
      }
      const nogeWordHr = (totalLegs % 10 >= 2 && totalLegs % 10 <= 4 && (totalLegs % 100 < 10 || totalLegs % 100 >= 20)) ? 'noge' : 'nogu';
      steps.push({
        num: stepNum++,
        badge: isEn ? 'LEGS & CASTOR JOINTS' : 'NOGE OD CIJEVI I NOSAČI',
        title: isEn
          ? `Insert ${totalLegs} leg tubes, square at 90°, weld end-caps${isCombo ? ' & interlock castor brackets' : ''}`
          : `Ugradite ${totalLegs} ${nogeWordHr} od cijevi (90°), čepove${isCombo ? ' i bočne nosače kotača na zupce' : ''}`,
        parts: legParts,
        svg: svgStep6LegsAndCastorSlots(tubeProf, isCombo),
        instructions: isEn ? [
          `Slide each leg tube (${tubeProf}) straight through its leg pocket until flush against the underside of 1 TOP PLATE${isCombo ? ' (make sure the 4 slotted corner tubes face INWARD toward the table center!)' : ''}.`,
          'Check 90° plumbness on BOTH X and Y axes with a framing square. Tack 4 opposite faces (1 → 2 → 3 → 4), re-check 90°, then weld opposite faces alternately.',
          'Center an M20 weld nut inside each 9 LEG END CAP (Ø21 hole), place flush on the open bottom end of every tube, and stitch-weld all 4 edges.',
          ...(isCombo ? [
            'TAB-AND-SLOT CASTOR BRACKETS (4 Corner Legs ONLY): Plug the tab of 10 CASTOR BRACKET into the lower horizontal laser slot of the corner tube, then lock the 2× 11 CASTOR GUSSET tabs into BOTH the bracket slots and the 2 upper vertical tube slots! Tack all 3 joints first, then stitch-weld symmetrically left & right.',
          ] : []),
        ] : [
          `Ubacite svaku cijev noge (${tubeProf}) kroz otvor ploče noge dok ne nasjedne ravno na donju stranu gornje ploče${isCombo ? ' (PAZITE: 4 kutne cijevi s 3 laserska utora okrenite tako da utori gledaju PREMA UNUTRA!)' : ''}.`,
          'Provjerite okomitost kutnikom (90°) u OBA smjera (X i Y). Prvo heftajte suprotne strane (1 → 2, pa 3 → 4), ponovno provjerite 90° i zavarite naizmjenično suprotne stranice cijevi.',
          'Zavarite M20 maticu u sredinu (Ø21 mm) svakog čepa 9 LEG END CAP, postavite čep na dno svake cijevi i zavarite ravnomjerno po obodu.',
          ...(isCombo ? [
            'BOČNI NOSAČI KOTAČA NA ZUPCE (samo na 4 kutne noge): Ubacite zubac ploče 10 CASTOR BRACKET u donji horizontalni utor kutne cijevi, a zatim uklopite 2 trokuta 11 CASTOR GUSSET istovremeno u utore nosača i u 2 gornja vertikalna utora na cijevi! Prvo sve heftajte, zatim simetrično zavarite lijevo/desno.',
          ] : []),
        ],
        antiWarpTip: isEn
          ? 'Always weld opposite faces of a square leg tube (North → South, then East → West). Welding 2 adjacent sides first pulls the leg out of plumb!'
          : 'Na cijevi noge UVIJEK varite suprotne stranice (1 → 2, zatim 3 → 4). Ako zavarite dvije susjedne stranice zaredom, noga će se nagnuti iz vaser-vage!',
      });
    }

    // STEP 7: Flip Upright, Cool Flush-Grind & Leveling
    steps.push({
      num: stepNum++,
      badge: isEn ? 'FINISHING & LEVELING' : 'OKRETANJE, BRUŠENJE I NIVELIRANJE',
      title: isEn
        ? 'Flip table upright safely, flush-grind top tabs & level on floor'
        : 'Okrenite stol uspravno, obrusite gornje zupce u ravnini i iznivelirajte',
      parts: [
        isEn ? `Complete table (~${weightKg} kg) + M20 leveling feet${isCombo ? ' & 4 corner castors' : ''}` : `Kompletan stol (~${weightKg} kg) + M20 stope${isCombo ? ' i 4 kutna kotača' : ''}`,
      ],
      svg: svgStep7FlipAndFinish(weightKg),
      instructions: isEn ? [
        `Let the entire welded frame cool completely to room temperature BEFORE flipping! Use a hoist/crane or at least 2–4 people (total mass ~${weightKg} kg).`,
        'LIGHT TOP WELD & FLUSH GRIND: If desired, put small 15 mm seal tacks on top protruding tabs ONLY (alternating diagonally), then grind flush with a 60–80 grit flap disc keeping the plate cool (never blue-heat the steel!).',
        'Chamfer/deburr any sharp edges, screw in the M20 leveling feet (and 4 corner screw-down castors if combo), and level the table top with a precision spirit level.',
        'Coat the finished table surface with anti-spatter spray or light machine oil to prevent rust.',
      ] : [
        `Pustite da se cijeli stol POTPUNO ohladi na sobnu temperaturu prije okretanja! Koristite dizalicu/gurtnu ili 2–4 osobe (ukupna masa ~${weightKg} kg).`,
        'BRUŠENJE GORNJE PLOHE: Po potrebi povucite male brtvene varove (15 mm) na gornjim zupcima (opet dijagonalno naizmjenično!) pa ih lagano obrusite lamelnom šajbom (P60–P80) u ravnini ploče — bez pregrijavanja čelika (lim ne smije poplaviti!).',
        'Lagano skinite oštre rubove, zavrnite M20 nivelirajuće stope (i 4 kutna kotača na navoj ako je kombinacija) te iznivelirajte stol libelom.',
        'Premažite radnu ploču zaštitnim uljem ili sprejom protiv prskanja zavarivanja.',
      ],
      antiWarpTip: isEn
        ? 'Aggressive grinding generates just as much localized heat as welding! Move across the plate lightly and keep the steel cool to touch.'
        : 'Agresivno brušenje na jednom mjestu grije lim gotovo kao i zavarivanje! Brusite laganim prolazima i šetajte po ploči da ostane hladna.',
    });

    // STEP 8: Optional Clamping Tools Assembly (if user picked accessories!)
    if (accCount > 0) {
      steps.push({
        num: stepNum++,
        badge: isEn ? 'CLAMPING TOOLS' : 'SASTAVLJANJE ALATA (PRIBORA)',
        title: isEn
          ? `Assemble your ${accCount} interlocking clamping tool(s)`
          : `Sastavite odabrane alate za pričvršćivanje (${accCount} kom)`,
        parts: accList.map(a => `${a.qty}× [${a.code}] ${isEn ? a.nameEn : a.nameHr} (${a.dimsText})`),
        svg: svgStep8Accessories(accCount),
        instructions: isEn ? [
          'Use the newly finished flat welding table itself as your precision assembly fixture! Pin the tool parts directly onto the table grid holes with fixture pins.',
          'Interlock all tab-and-slot tool plates (V-Blocks, 3D Box Squares, Risers, Vice Mounts), check 90° squareness, and apply small opposing corner tacks first.',
          'Weld short balanced 15–20 mm stitches on inside seams first so external working faces stay dead-square, then grind outer tabs flush.',
        ] : [
          'Iskoristite upravo dovršeni ravni stol za zavarivanje kao šablonu! Učvrstite dijelove alata klinovima direktno u rupe stola.',
          'Uklopite sve 3D alate na zupce i utore (V-blokove, 3D kutnike, podloške, nosače škripca), provjerite kut 90° i prvo napravite male suprotne heftove.',
          'Zavarite kratke simetrične varove (15–20 mm) prvenstveno s unutarnjih strana, a vanjske zupce na radnim plohama obrusite potpuno u ravnini.',
        ],
        antiWarpTip: isEn
          ? 'Clamp 3D squares firmly against a reference angle on your table while welding — small parts heat up fast, so keep welds short and balanced.'
          : 'Manji dijelovi alata brzo primaju toplinu — stegnite ih uz stol dok varite i koristite kratke naizmjenične varove da zadrže savršen kut od 90°.',
      });
    }

    return steps;
  }

  // ==========================================================================
  // Render Interactive Manual Cards inside Modal
  // ==========================================================================
  function renderManualHtml(model, lang) {
    const isEn = lang === 'en';
    const d = model.dims;
    const steps = buildAssemblySteps(model, lang);

    const patMapHr = { square: 'Kvadratna', diagonal: 'Dijagonalna', staggered: 'Pomaknuta' };
    const patLabel = isEn ? model.cfg.holePattern : (patMapHr[model.cfg.holePattern] || model.cfg.holePattern);
    const partsRowsHtml = (model.parts || []).map((p, idx) => `
      <tr>
        <td class="c-idx">${String(idx + 1).padStart(2, '0')}</td>
        <td class="c-code">${esc(p.codeName)}</td>
        <td class="c-dim">${Math.round(p.width)} × ${Math.round(p.height)} × ${d.t} mm</td>
        <td class="c-qty">×${p.qty}</td>
      </tr>
    `).join('');

    const summaryBar = `
      <div class="df-meta-strip">
        <div class="df-meta-item"><span>${isEn ? 'Table Size' : 'Dimenzije stola'}</span><strong>${d.L} × ${d.W} × ${d.H} mm (t=${d.t} mm)</strong></div>
        <div class="df-meta-item"><span>${isEn ? 'Hole System' : 'Sustav rupa'}</span><strong>Ø${model.cfg.holeDiameter} / ${model.cfg.pitch} mm (${patLabel})</strong></div>
        <div class="df-meta-item"><span>${isEn ? 'Estimated Mass' : 'Okvirna masa'}</span><strong>${model.metrics.totalWeightKg.toFixed(1)} kg</strong></div>
        <div class="df-meta-item"><span>${isEn ? 'Total Steps' : 'Ukupno koraka'}</span><strong>${steps.length} ${isEn ? 'steps' : 'koraka'}</strong></div>
      </div>
      <div class="df-bom-card">
        <div class="df-bom-title">${isEn ? 'PARTS CHECKLIST (VERIFY BEFORE WELDING)' : 'POPIS DIJELOVA ZA SASTAVLJANJE (PROVJERITI PRIJE VARENJA)'}</div>
        <table class="df-bom-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${isEn ? 'Part Code' : 'Oznaka dijela'}</th>
              <th>${isEn ? 'Dimensions' : 'Dimenzije'}</th>
              <th>${isEn ? 'Qty' : 'Kom'}</th>
            </tr>
          </thead>
          <tbody>${partsRowsHtml}</tbody>
        </table>
      </div>
      <div class="df-golden-rule">
        <strong>${isEn ? 'ANTI-WARP WELDING PROTOCOL (READ BEFORE STARTING)' : 'PROTOKOL PROTIV UVIJANJA STOLA (PROČITATI PRIJE VARENJA)'}</strong>
        <p>${isEn
          ? '1) Always build UPSIDE-DOWN on a level surface. 2) Assemble & TACK-WELD everything before laying full welds. 3) Weld ONLY 25–35 mm stitches jumping to diagonally opposite quadrants (keep plate < 80 °C). 4) Drop pre-assembled leg boxes in LAST from the open bottom!'
          : '1) Uvijek sastavljajte NAOPAKO na ravnoj podlozi u vaser-vagi. 2) Prvo sve složite i samo HEFTAJTE (točkasto). 3) Varite isključivo kratkim varovima 25–35 mm skačući na dijagonalno suprotnu stranu (lim < 80 °C). 4) Kutije nogu ubacujte ZADNJE odozdo kad je okvir već krut!'
        }</p>
      </div>
    `;

    const cardsHtml = steps.map((st) => `
      <article class="df-step-card">
        <div class="df-step-head">
          <div class="df-step-num">${String(st.num).padStart(2, '0')}</div>
          <div>
            <div class="df-step-badge">${esc(st.badge)}</div>
            <h3 class="df-step-title">${esc(st.title)}</h3>
          </div>
        </div>
        <div class="df-step-grid">
          <div class="df-step-diagram">
            ${st.svg}
            <div class="df-parts-box">
              <div class="df-parts-hdr">${isEn ? 'Parts for this step:' : 'Dijelovi za ovaj korak:'}</div>
              <ul>${st.parts.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
            </div>
          </div>
          <div class="df-step-body">
            <ol class="df-step-list">
              ${st.instructions.map(line => `<li>${esc(line)}</li>`).join('')}
            </ol>
            <div class="df-warp-tip">
              <strong>⚠ ${isEn ? 'Anti-Warp Tip:' : 'Savjet protiv uvijanja:'}</strong> ${esc(st.antiWarpTip)}
            </div>
          </div>
        </div>
      </article>
    `).join('');

    return summaryBar + `<div class="df-steps-list">${cardsHtml}</div>`;
  }

  // ==========================================================================
  // Generate Standalone Offline Printable A4 HTML Manual (ZIP-only!)
  // ==========================================================================
  function generateStandaloneHtml(model, clientInfo, quoteId, lang) {
    const isEn = lang === 'en';
    const d = model.dims;
    const clientName = (clientInfo && clientInfo.name) ? clientInfo.name : 'Klijent';
    const bodyHtml = renderManualHtml(model, lang || 'hr');

    return `<!DOCTYPE html>
<html lang="${isEn ? 'en' : 'hr'}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DALMAFENCE — Tehničke upute za sastavljanje i zavarivanje (${esc(quoteId || 'STOL')})</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; font-family: 'Segoe UI', -apple-system, Arial, sans-serif; background: #f3f4f6; color: #111827; }
    .sheet { max-width: 940px; margin: 0 auto; background: #ffffff; border: 1px solid #d1d5db; border-radius: 6px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.06); }
    .doc-header { background: #111827; color: #ffffff; padding: 24px 30px; border-bottom: 3px solid #d4af37; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .doc-brand { font-size: 11px; letter-spacing: 2.6px; color: #e5c870; font-weight: 800; text-transform: uppercase; }
    .doc-header h1 { margin: 5px 0 0; font-size: 20px; font-weight: 700; letter-spacing: -0.2px; }
    .doc-sub { font-size: 12px; color: #9ca3af; margin-top: 5px; }
    .print-btn { padding: 9px 16px; border-radius: 5px; border: 1px solid #d4af37; background: #d4af37; color: #111827; font-weight: 800; cursor: pointer; font-size: 12.5px; }
    .doc-content { padding: 24px 28px 32px; }
    .df-meta-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .df-meta-item { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 4px; padding: 9px 12px; }
    .df-meta-item span { display: block; font-size: 10px; color: #6b7280; text-transform: uppercase; font-weight: 700; letter-spacing: 0.6px; }
    .df-meta-item strong { display: block; font-size: 13px; color: #111827; margin-top: 3px; }
    .df-bom-card { border: 1px solid #d1d5db; border-radius: 4px; margin-bottom: 16px; overflow: hidden; page-break-inside: avoid; }
    .df-bom-title { background: #f3f4f6; padding: 8px 12px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.8px; color: #111827; border-bottom: 1px solid #d1d5db; }
    .df-bom-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .df-bom-table th { text-align: left; padding: 6px 12px; background: #f9fafb; color: #4b5563; font-size: 10.5px; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; }
    .df-bom-table td { padding: 5px 12px; border-bottom: 1px solid #f3f4f6; color: #1f2937; }
    .df-bom-table .c-idx { width: 42px; font-weight: 700; color: #6b7280; font-family: Consolas, monospace; }
    .df-bom-table .c-code { font-weight: 700; }
    .df-bom-table .c-dim { font-family: Consolas, monospace; color: #374151; }
    .df-bom-table .c-qty { font-weight: 800; text-align: right; font-family: Consolas, monospace; }
    .df-golden-rule { background: #fffbeb; border-left: 4px solid #d97706; border-top: 1px solid #fde68a; border-right: 1px solid #fde68a; border-bottom: 1px solid #fde68a; border-radius: 4px; padding: 12px 15px; margin-bottom: 20px; color: #78350f; }
    .df-golden-rule strong { display: block; font-size: 12px; letter-spacing: 0.5px; margin-bottom: 4px; }
    .df-golden-rule p { margin: 0; font-size: 12.5px; line-height: 1.5; }
    .df-steps-list { display: flex; flex-direction: column; gap: 18px; }
    .df-step-card { border: 1px solid #d1d5db; border-radius: 4px; overflow: hidden; page-break-inside: avoid; background: #ffffff; }
    .df-step-head { display: flex; align-items: center; gap: 14px; padding: 11px 16px; background: #f9fafb; border-bottom: 1px solid #e5e7eb; }
    .df-step-num { width: 40px; height: 40px; border-radius: 4px; background: #111827; color: #e5c870; font-size: 18px; font-weight: 900; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-family: Consolas, monospace; }
    .df-step-badge { font-size: 10px; font-weight: 800; letter-spacing: 1px; color: #6b7280; text-transform: uppercase; }
    .df-step-title { margin: 2px 0 0; font-size: 15px; color: #111827; font-weight: 700; }
    .df-step-grid { display: grid; grid-template-columns: 360px 1fr; gap: 18px; padding: 14px 16px; align-items: start; }
    .df-manual-svg { width: 100%; height: auto; display: block; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 4px; }
    .df-parts-box { margin-top: 8px; padding: 8px 10px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 4px; font-size: 11.5px; }
    .df-parts-hdr { font-weight: 800; color: #111827; margin-bottom: 4px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; }
    .df-parts-box ul { margin: 0; padding-left: 16px; color: #374151; font-family: Consolas, monospace; font-size: 11px; }
    .df-step-list { margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.55; color: #1f2937; display: flex; flex-direction: column; gap: 7px; }
    .df-warp-tip { margin-top: 12px; padding: 9px 12px; border-radius: 4px; background: #fff7ed; border-left: 3px solid #ea580c; border-top: 1px solid #fed7aa; border-right: 1px solid #fed7aa; border-bottom: 1px solid #fed7aa; color: #9a3412; font-size: 12px; line-height: 1.45; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { box-shadow: none; border: none; max-width: none; }
      .print-btn { display: none !important; }
    }
    @media (max-width: 780px) {
      .df-meta-strip { grid-template-columns: repeat(2, 1fr); }
      .df-step-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="doc-header">
      <div>
        <div class="doc-brand">DALMAFENCE — TECHNICAL ASSEMBLY MANUAL</div>
        <h1>Tehničke upute za sastavljanje i zavarivanje (${d.L}×${d.W}×${d.H} mm)</h1>
        <div class="doc-sub">Ponuda: <strong>${esc(quoteId || '—')}</strong> &nbsp;|&nbsp; Klijent: <strong>${esc(clientName)}</strong> &nbsp;|&nbsp; Datum: ${new Date().toLocaleDateString('hr-HR')}</div>
      </div>
      <button class="print-btn" onclick="window.print()">Ispiši / Spremi PDF</button>
    </header>
    <div class="doc-content">
      ${bodyHtml}
    </div>
  </div>
</body>
</html>`;
  }

  global.WTG = global.WTG || {};
  global.WTG.AssemblyGuide = {
    buildAssemblySteps,
    renderManualHtml,
    generateStandaloneHtml,
  };
})(window);
