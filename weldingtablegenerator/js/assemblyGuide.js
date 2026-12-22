/* ============================================================================
 * assemblyGuide.js — Multilingual Monochrome Technical Assembly & Anti-Warp
 *                    Welding Manual Generator (Scandinavian Line-Art Style)
 *
 * Included exclusively inside the order ZIP archive sent by email:
 *  - Page 1: Minimalist pure B&W isometric cover page (custom table size & legs)
 *  - Page 2: 12-language safety & anti-warp welding warning page (3-col + pictograms)
 *  - Page 3: Pure B&W visual pre-assembly pictograms (tools, 2-person lift, flat base, anti-warp)
 *  - Page 4: Dashed-border Kit Parts Inventory with B&W part drawings & quantities (2x, 4x...)
 *  - Pages 5+: Giant-numbered step-by-step isometric line-art illustrations with
 *              circular zoom callouts, recessed-tab weld pockets, balanced skip-weld
 *              sequence, and concise 4-language technical cues (HR / EN / DE / IT)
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
  // 12-Language Safety & Anti-Warp Warning Blocks (Page 2)
  // ==========================================================================
  const WARNING_LANGS = [
    {
      lang: 'Hrvatski',
      head: 'UPOZORENJE',
      lead: 'Teški čelični dijelovi mogu uzrokovati ozbiljne ozljede pri rukovanju. Nepravilno zavarivanje može trajno iskriviti radnu ploču.',
      must: 'UVIJEK sastavljajte stol s najmanje 2 osobe i nosite punu zaštitnu opremu za zavarivanje (maska, rukavice, zaštitna obuća).',
      sub: 'Za sprječavanje ozljeda i uvijanja stola:',
      b1: 'Gornju ploču položite naopako na potpuno ravnu podlogu (≤ 0,5 mm).',
      b2: 'NIKADA ne varite duge neprekidne varove odjednom — prvo točkasto heftajte simetrično i provjerite dijagonale (D1 = D2).',
      b3: 'Zavarujte naizmjenično kratkim varovima (30–40 mm) sa suprotnih strana uz hlađenje.',
    },
    {
      lang: 'English',
      head: 'WARNING',
      lead: 'Heavy steel plates can cause serious crushing injuries. Improper continuous welding can permanently warp the tabletop.',
      must: 'ALWAYS assemble with at least 2 persons and wear full welding PPE (helmet, gloves, safety boots).',
      sub: 'To prevent injury and tabletop warping:',
      b1: 'Lay the Top Plate face-down on a dead-flat reference surface (≤ 0.5 mm).',
      b2: 'NEVER weld long continuous seams first — tack-weld symmetrically and verify diagonals (D1 = D2).',
      b3: 'Use alternating 30–40 mm skip welds on opposite sides, letting the steel cool between passes.',
    },
    {
      lang: 'Deutsch',
      head: 'ACHTUNG',
      lead: 'Schwere Stahlplatten können schwere Quetschverletzungen verursachen. Falsches Durchschweißen verzieht die Tischplatte dauerhaft.',
      must: 'IMMER mit mindestens 2 Personen montieren und vollständige Schweißschutzausrüstung (Helm, Handschuhe, Sicherheitsschuhe) tragen.',
      sub: 'Zur Vermeidung von Verletzungen und Verzug:',
      b1: 'Deckplatte kopfüber auf eine absolut ebene Unterlage (≤ 0,5 mm) legen.',
      b2: 'NIEMALS sofort durchschweißen — zuerst symmetrisch heften und Diagonalen prüfen (D1 = D2).',
      b3: 'Im Pilgerschritt mit 30–40 mm kurzen Nähten gegenüberliegend schweißen und abkühlen lassen.',
    },
    {
      lang: 'Italiano',
      head: 'AVVERTENZA',
      lead: 'Le piastre in acciaio pesanti possono causare gravi lesioni. Una saldatura continua errata può deformare il piano.',
      must: 'Assemblare SEMPRE in almeno 2 persone indossando DPI completi per saldatura (maschera, guanti, scarpe antinfortunistiche).',
      sub: 'Per evitare lesioni e deformazioni del tavolo:',
      b1: 'Posizionare la piastra superiore capovolta su una superficie perfettamente piana (≤ 0,5 mm).',
      b2: 'MAI eseguire cordoni continui subito — puntare simmetricamente e verificare le diagonali (D1 = D2).',
      b3: 'Saldare a tratti alternati di 30–40 mm sui lati opposti lasciando raffreddare.',
    },
    {
      lang: 'Slovenščina',
      head: 'OPOZORILO',
      lead: 'Težke jeklene plošče lahko povzročijo hude poškodbe. Napačno neprekinjeno varjenje lahko trajno ukrivi delovno ploščo.',
      must: 'VEDNO sestavljajte v najmanj 2 osebah in nosite popolno zaščitno opremo za varjenje.',
      sub: 'Za preprečevanje poškodb in krivljenja mize:',
      b1: 'Zgornjo ploščo položite obrnjeno navzdol na popolnoma ravno podlago (≤ 0,5 mm).',
      b2: 'NIKOLI ne varite dolgih zvarov naenkrat — najprej simetrično pripnite in preverite diagonali (D1 = D2).',
      b3: 'Varite izmenično s kratkimi zvari (30–40 mm) na nasprotnih straneh.',
    },
    {
      lang: 'Srpski',
      head: 'UPOZORENJE',
      lead: 'Teške čelične ploče mogu izazvati ozbiljne povrede. Nepravilno neprekidno zavarivanje može trajno iskriviti ploču stola.',
      must: 'UVEK sastavljajte sa najmanje 2 osobe uz punu zaštitnu opremu za zavarivanje (maska, rukavice, zaštitna obuća).',
      sub: 'Za sprečavanje povreda i uvijanja stola:',
      b1: 'Gornju ploču položite licem nadole na potpuno ravnu podlogu (≤ 0,5 mm).',
      b2: 'NIKADA ne varite pune šavove odmah — prvo simetrično heftajte i proverite dijagonale (D1 = D2).',
      b3: 'Zavarujte naizmenično kratkim varovima (30–40 mm) sa suprotnih strana.',
    },
    {
      lang: 'Français',
      head: 'ATTENTION',
      lead: 'Les plaques d’acier lourdes peuvent causer des blessures graves. Une soudure continue peut déformer le plateau.',
      must: 'TOUJOURS assembler à 2 personnes minimum avec équipement complet de soudage (masque, gants, chaussures de sécurité).',
      sub: 'Pour éviter blessures et déformation :',
      b1: 'Poser le plateau face vers le bas sur un support parfaitement plan (≤ 0,5 mm).',
      b2: 'NE JAMAIS souder en continu d’emblée — pointer symétriquement et contrôler les diagonales (D1 = D2).',
      b3: 'Souder par cordons alternés de 30–40 mm sur côtés opposés en laissant refroidir.',
    },
    {
      lang: 'Español',
      head: 'ADVERTENCIA',
      lead: 'Las placas de acero pesadas pueden provocar lesiones graves. La soldadura continua incorrecta puede deformar la mesa.',
      must: 'Montar SIEMPRE entre al menos 2 personas usando EPI completo de soldadura (careta, guantes, calzado de seguridad).',
      sub: 'Para evitar lesiones y deformaciones:',
      b1: 'Colocar la placa superior boca abajo sobre una superficie totalmente plana (≤ 0,5 mm).',
      b2: 'NUNCA soldar cordones continuos al principio — puntear simétricamente y medir diagonales (D1 = D2).',
      b3: 'Soldar en tramos alternos de 30–40 mm en lados opuestos dejando enfriar.',
    },
    {
      lang: 'Polski',
      head: 'OSTRZEŻENIE',
      lead: 'Ciężkie płyty stalowe mogą spowodować poważne obrażenia. Ciągłe spawanie może trwale odkształcić blat.',
      must: 'ZAWSZE montować w co najmniej 2 osoby w pełnej odzieży spawalniczej (przyłbica, rękawice, obuwie ochronne).',
      sub: 'Aby uniknąć obrażeń i odkształceń:',
      b1: 'Położyć płytę górną spodem do góry na idealnie płaskim podłożu (≤ 0,5 mm).',
      b2: 'NIGDY nie spawać długich spoin od razu — najpierw sczepić symetrycznie i sprawdzić przekątne (D1 = D2).',
      b3: 'Spawać naprzemiennie krótkimi odcinkami 30–40 mm po przeciwnych stronach.',
    },
    {
      lang: 'Česky',
      head: 'UPOZORNĚNÍ',
      lead: 'Těžké ocelové desky mohou způsobit vážná zranění. Nesprávné souvislé svařování může trvale zkroutit desku stolu.',
      must: 'VŽDY sestavujte alespoň ve 2 osobách s kompletními ochrannými pomůckami pro svařování.',
      sub: 'Pro zabránění zranění a deformaci:',
      b1: 'Horní desku položte lícem dolů na dokonale rovnou podložku (≤ 0,5 mm).',
      b2: 'NIKDY nesvařujte dlouhé svary najednou — nejprve symetricky nabodujte a zkontrolujte úhlopříčky (D1 = D2).',
      b3: 'Svařujte střídavě krátkými svary 30–40 mm na protilehlých stranách.',
    },
    {
      lang: 'Magyar',
      head: 'FIGYELEM',
      lead: 'A nehéz acéllemezek súlyos sérülést okozhatnak. A helytelen folyamatos hegesztés elvetemítheti az asztallapot.',
      must: 'MINDIG legalább 2 fővel szerelje össze, teljes hegesztő védőfelszerelésben (pajzs, kesztyű, munkavédelmi cipő).',
      sub: 'A sérülések és vetemedés elkerülésére:',
      b1: 'Helyezze a felső lapot fejjel lefelé teljesen sík felületre (≤ 0,5 mm).',
      b2: 'SOHA ne hegesszen hosszú folyamatos varratot elsőre — először szimmetrikusan fűzze össze és mérje az átlókat (D1 = D2).',
      b3: 'Felváltva, 30–40 mm-es szakaszos varratokkal hegesszen az ellentétes oldalakon.',
    },
    {
      lang: 'Nederlands',
      head: 'WAARSCHUWING',
      lead: 'Zware stalen platen kunnen ernstig letsel veroorzaken. Onjuist doorlassen kan het tafelblad blijvend kromtrekken.',
      must: 'ALTIJD met minimaal 2 personen monteren en volledige lasbescherming dragen (lashelm, handschoenen, veiligheidsschoenen).',
      sub: 'Om letsel en kromtrekken te voorkomen:',
      b1: 'Leg het bovenblad ondersteboven op een volledig vlakke ondergrond (≤ 0,5 mm).',
      b2: 'NOOIT direct volledig doorlassen — eerst symmetrisch hechten en diagonalen meten (D1 = D2).',
      b3: 'Las afwisselend korte rupsen van 30–40 mm aan tegenoverliggende zijden.',
    },
  ];

  // ==========================================================================
  // Pure Monochrome B&W Vector Line-Art SVG Illustrations
  // ==========================================================================

  /** Page 1 Cover Hero Isometric Welding Table (scales cleanly for legs/no-legs & middle legs) */
  function svgCoverTable(d, cfg) {
    const hasLegs = !!d.enableLegs;
    const legPairs = d.activeLegPairs || 2;
    const hasMidLegs = hasLegs && legPairs >= 3;

    // Top plate isometric diamond/parallelogram
    // Back-left (70, 145), Back-right (400, 92), Front-right (525, 140), Front-left (195, 193)
    // Skirt depth dy = 38
    let holeDots = '';
    const cols = 10;
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.65) / (rows + 0.3);
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.55) / (cols + 0.1);
        const x = 70 + u * (400 - 70) + v * (195 - 70);
        const y = 145 + u * (92 - 145) + v * (193 - 145);
        holeDots += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.4" ry="1.8" fill="#fff" stroke="#000" stroke-width="1"/>`;
      }
    }
    // Side skirt holes (front-long & front-short)
    let skirtDots = '';
    if (cfg.enableSkirtHoles) {
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.55) / (cols + 0.1);
        const x = 195 + u * (525 - 195);
        const y = 193 + u * (140 - 193);
        skirtDots += `<ellipse cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" rx="2.3" ry="2.6" fill="#fff" stroke="#000" stroke-width="0.9"/>`;
        skirtDots += `<ellipse cx="${x.toFixed(1)}" cy="${(y + 26).toFixed(1)}" rx="2.3" ry="2.6" fill="#fff" stroke="#000" stroke-width="0.9"/>`;
      }
      for (let r = 0; r < 4; r++) {
        const v = (r + 0.6) / 4.2;
        const x = 70 + v * (195 - 70);
        const y = 145 + v * (193 - 145);
        skirtDots += `<ellipse cx="${x.toFixed(1)}" cy="${(y + 13).toFixed(1)}" rx="2.1" ry="2.6" fill="#fff" stroke="#000" stroke-width="0.9"/>`;
        skirtDots += `<ellipse cx="${x.toFixed(1)}" cy="${(y + 26).toFixed(1)}" rx="2.1" ry="2.6" fill="#fff" stroke="#000" stroke-width="0.9"/>`;
      }
    }

    // Legs in crisp monochrome line art
    const drawLeg = (x, yTop, h) => {
      const yBot = yTop + h;
      const w = 13;
      return `
        <polygon points="${x - w / 2},${yTop} ${x},${yTop + 4} ${x},${yBot + 4} ${x - w / 2},${yBot}" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/>
        <polygon points="${x},${yTop + 4} ${x + w / 2},${yTop} ${x + w / 2},${yBot} ${x},${yBot + 4}" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/>
        <ellipse cx="${x}" cy="${yBot + 10}" rx="10" ry="4" fill="#fff" stroke="#000" stroke-width="1.4"/>
        <line x1="${x}" y1="${yBot + 4}" x2="${x}" y2="${yBot + 10}" stroke="#000" stroke-width="2"/>
      `;
    };

    let legsSvg = '';
    if (hasLegs) {
      // Back-left, Back-right (behind skirt), optional Mid-back, Mid-front, Front-left, Front-right
      legsSvg += drawLeg(92, 192, 118);
      legsSvg += drawLeg(398, 160, 96);
      if (hasMidLegs) {
        legsSvg += drawLeg(358, 200, 124);
      }
      legsSvg += drawLeg(204, 224, 134);
      legsSvg += drawLeg(506, 176, 126);
    }

    return `<svg viewBox="0 0 600 390" class="cover-svg" xmlns="http://www.w3.org/2000/svg">
      ${legsSvg}
      <!-- Left short skirt -->
      <polygon points="70,145 195,193 195,233 70,185" fill="#fff" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Front long skirt -->
      <polygon points="195,193 525,140 525,180 195,233" fill="#fff" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Top plate face -->
      <polygon points="70,145 400,92 525,140 195,193" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Inner top edge thickness seam -->
      <polyline points="70,151 195,199 525,146" fill="none" stroke="#000" stroke-width="1"/>
      ${holeDots}
      ${skirtDots}
    </svg>`;
  }

  /** Page 2 Top Safety Pictograms (4 crisp icons like Reference Page 2) */
  function svgWarningPictograms() {
    return `<div class="warn-icons-row">
      <!-- 1. Warning Triangle -->
      <svg viewBox="0 0 90 80" class="warn-ico"><polygon points="45,8 84,72 6,72" fill="#fff" stroke="#000" stroke-width="3.5" stroke-linejoin="round"/><rect x="42.5" y="29" width="5" height="23" rx="2" fill="#000"/><circle cx="45" cy="61" r="3.4" fill="#000"/></svg>
      <!-- 2. Heavy Steel 2-Person Lift -->
      <svg viewBox="0 0 110 80" class="warn-ico">
        <rect x="6" y="6" width="98" height="68" fill="#fff" stroke="#000" stroke-width="2"/>
        <circle cx="28" cy="24" r="7" fill="#fff" stroke="#000" stroke-width="2.2"/>
        <path d="M18,64 L18,41 Q18,34 28,34 L38,38 L38,44 L31,42 L31,64" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="82" cy="24" r="7" fill="#fff" stroke="#000" stroke-width="2.2"/>
        <path d="M92,64 L92,41 Q92,34 82,34 L72,38 L72,44 L79,42 L79,64" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
        <rect x="35" y="40" width="40" height="8" fill="#fff" stroke="#000" stroke-width="2.2"/>
        <text x="55" y="28" font-size="11" font-weight="900" text-anchor="middle" fill="#000">kg</text>
      </svg>
      <!-- 3. Welding Helmet & PPE -->
      <svg viewBox="0 0 90 80" class="warn-ico">
        <rect x="6" y="6" width="78" height="68" fill="#fff" stroke="#000" stroke-width="2"/>
        <path d="M25,22 Q45,10 65,22 L68,54 Q45,68 22,54 Z" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>
        <rect x="30" y="28" width="30" height="14" rx="2" fill="#000"/>
        <line x1="34" y1="35" x2="56" y2="35" stroke="#fff" stroke-width="1.5"/>
        <path d="M28,58 L62,58" stroke="#000" stroke-width="2"/>
      </svg>
      <!-- 4. Anti-Warp No Continuous Weld -->
      <svg viewBox="0 0 90 80" class="warn-ico">
        <circle cx="45" cy="40" r="32" fill="#fff" stroke="#000" stroke-width="3.2"/>
        <path d="M22,45 Q45,28 68,45" fill="none" stroke="#000" stroke-width="3.2"/>
        <path d="M22,51 Q45,34 68,51" fill="none" stroke="#000" stroke-width="1.8"/>
        <line x1="22" y1="18" x2="68" y2="62" stroke="#000" stroke-width="3.4"/>
      </svg>
    </div>`;
  }

  /** Page 3 Visual Pre-Assembly Pictogram Panels (exact Reference Pages 5–6 look!) */
  function svgPreAssemblyPage(d) {
    return `
      <!-- Panel 1: Required Workshop Tools -->
      <div class="picto-box">
        <svg viewBox="0 0 640 165" class="picto-svg" xmlns="http://www.w3.org/2000/svg">
          <!-- Friendly technician silhouette on left pointing to tool bubble -->
          <g transform="translate(18,22)">
            <path d="M28,28 C28,12 52,12 52,28 L52,38 L78,48 L74,58 L54,52 L54,116 L18,116 L18,52 L6,40 L16,32 L26,40 Z" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="38" cy="24" r="1.8" fill="#000"/>
            <circle cx="45" cy="24" r="1.8" fill="#000"/>
            <path d="M37,31 Q42,35 47,30" fill="none" stroke="#000" stroke-width="1.8"/>
          </g>
          <!-- Speech bubble frame around tools -->
          <path d="M128,14 L622,14 Q632,14 632,24 L632,142 Q632,152 622,152 L128,152 Q118,152 118,142 L118,74 L98,64 L118,54 L118,24 Q118,14 128,14 Z" fill="#fff" stroke="#000" stroke-width="2"/>

          <!-- Tool 1: MIG/TIG Welder -->
          <g transform="translate(142,34)">
            <rect x="0" y="14" width="58" height="44" rx="4" fill="#fff" stroke="#000" stroke-width="2"/>
            <rect x="8" y="22" width="22" height="12" fill="#fff" stroke="#000" stroke-width="1.5"/>
            <circle cx="44" cy="28" r="5" fill="#fff" stroke="#000" stroke-width="1.5"/>
            <circle cx="44" cy="44" r="5" fill="#fff" stroke="#000" stroke-width="1.5"/>
            <path d="M58,46 C72,46 72,22 82,22 L92,32" fill="none" stroke="#000" stroke-width="2"/>
            <line x1="88" y1="36" x2="96" y2="42" stroke="#000" stroke-width="1.6"/>
            <text x="34" y="84" font-size="11" font-weight="800" text-anchor="middle">MIG / TIG</text>
          </g>

          <!-- Tool 2: Rubber Mallet -->
          <g transform="translate(262,28)">
            <rect x="0" y="6" width="38" height="20" rx="3" fill="#000"/>
            <rect x="15" y="26" width="8" height="48" rx="2" fill="#fff" stroke="#000" stroke-width="2"/>
            <text x="19" y="92" font-size="11" font-weight="800" text-anchor="middle">MALLET</text>
          </g>

          <!-- Tool 3: 90° Square + Spirit Level -->
          <g transform="translate(328,28)">
            <path d="M6,6 L6,72 L58,72 L58,60 L18,60 L18,6 Z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
            <text x="38" y="45" font-size="12" font-weight="900">90°</text>
            <text x="32" y="92" font-size="11" font-weight="800" text-anchor="middle">90° / LEVEL</text>
          </g>

          <!-- Tool 4: F-Clamp (4x) -->
          <g transform="translate(412,26)">
            <rect x="14" y="8" width="6" height="66" fill="#fff" stroke="#000" stroke-width="2"/>
            <rect x="14" y="8" width="32" height="8" fill="#fff" stroke="#000" stroke-width="2"/>
            <rect x="14" y="42" width="28" height="8" fill="#fff" stroke="#000" stroke-width="2"/>
            <line x1="38" y1="30" x2="38" y2="66" stroke="#000" stroke-width="2"/>
            <rect x="33" y="62" width="10" height="14" rx="2" fill="#000"/>
            <text x="26" y="94" font-size="11" font-weight="800" text-anchor="middle">4× CLAMP</text>
          </g>

          <!-- Tool 5: Angle Grinder -->
          <g transform="translate(486,34)">
            <rect x="12" y="18" width="54" height="18" rx="4" fill="#fff" stroke="#000" stroke-width="2"/>
            <rect x="4" y="14" width="16" height="24" rx="2" fill="#fff" stroke="#000" stroke-width="2"/>
            <ellipse cx="12" cy="48" rx="20" ry="7" fill="#fff" stroke="#000" stroke-width="2"/>
            <ellipse cx="12" cy="48" rx="6" ry="2.2" fill="#000"/>
            <text x="34" y="84" font-size="11" font-weight="800" text-anchor="middle">GRINDER</text>
          </g>

          <!-- Tool 6: Tape Measure (D1=D2) -->
          <g transform="translate(566,34)">
            <rect x="4" y="14" width="38" height="34" rx="6" fill="#fff" stroke="#000" stroke-width="2"/>
            <circle cx="23" cy="31" r="9" fill="#fff" stroke="#000" stroke-width="1.6"/>
            <line x1="42" y1="42" x2="56" y2="42" stroke="#000" stroke-width="2.4"/>
            <text x="26" y="84" font-size="11" font-weight="800" text-anchor="middle">D1 = D2</text>
          </g>
        </svg>
      </div>

      <!-- Panel 2: 2-Person Handling + Flat Reference Surface -->
      <div class="picto-box">
        <svg viewBox="0 0 640 160" class="picto-svg" xmlns="http://www.w3.org/2000/svg">
          <!-- LEFT: BAD (1 person alone / crooked floor) -->
          <g transform="translate(30,16)">
            <circle cx="72" cy="24" r="11" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <circle cx="68" cy="22" r="1.5" fill="#000"/><circle cx="75" cy="22" r="1.5" fill="#000"/>
            <path d="M67,29 Q72,26 77,29" fill="none" stroke="#000" stroke-width="1.6"/>
            <path d="M58,38 L86,38 L92,98 L54,98 Z" fill="#fff" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/>
            <!-- Heavy plate on uneven pebbles -->
            <polygon points="18,98 184,82 204,96 38,112" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <polygon points="32,118 42,112 46,120" fill="#fff" stroke="#000" stroke-width="1.5"/>
            <polygon points="145,108 158,100 162,110" fill="#fff" stroke="#000" stroke-width="1.5"/>
            <!-- Big Cross Out -->
            <line x1="20" y1="18" x2="195" y2="122" stroke="#000" stroke-width="4.5"/>
            <line x1="195" y1="18" x2="20" y2="122" stroke="#000" stroke-width="4.5"/>
          </g>

          <!-- RIGHT: GOOD (2 persons + dead-flat supports + level) -->
          <g transform="translate(335,16)">
            <!-- Person A -->
            <circle cx="42" cy="24" r="11" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <circle cx="40" cy="22" r="1.5" fill="#000"/><circle cx="46" cy="22" r="1.5" fill="#000"/>
            <path d="M39,28 Q43,32 47,28" fill="none" stroke="#000" stroke-width="1.6"/>
            <path d="M28,38 L56,38 L60,96 L24,96 Z" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <!-- Person B -->
            <circle cx="222" cy="24" r="11" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <circle cx="218" cy="22" r="1.5" fill="#000"/><circle cx="224" cy="22" r="1.5" fill="#000"/>
            <path d="M217,28 Q221,32 225,28" fill="none" stroke="#000" stroke-width="1.6"/>
            <path d="M208,38 L236,38 L240,96 L204,96 Z" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <!-- Dead-flat steel beam supports + Top Plate -->
            <rect x="64" y="96" width="136" height="10" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <rect x="74" y="106" width="16" height="22" fill="#fff" stroke="#000" stroke-width="2"/>
            <rect x="174" y="106" width="16" height="22" fill="#fff" stroke="#000" stroke-width="2"/>
            <!-- Spirit level on top -->
            <rect x="106" y="84" width="52" height="11" rx="2" fill="#fff" stroke="#000" stroke-width="1.8"/>
            <circle cx="132" cy="89.5" r="3" fill="#000"/>
            <text x="132" y="75" font-size="11" font-weight="900" text-anchor="middle">≤ 0.5 mm</text>
          </g>
        </svg>
      </div>

      <!-- Panel 3: Anti-Warp Welding Rule + Contact Dalmafence Support -->
      <div class="picto-box">
        <svg viewBox="0 0 640 160" class="picto-svg" xmlns="http://www.w3.org/2000/svg">
          <!-- LEFT: NO continuous weld (warped plate!) -->
          <g transform="translate(26,18)">
            <path d="M12,78 Q92,48 172,78 L172,92 Q92,62 12,92 Z" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <path d="M24,70 Q92,46 160,70" fill="none" stroke="#000" stroke-width="4"/>
            <line x1="20" y1="20" x2="165" y2="112" stroke="#000" stroke-width="4.5"/>
            <line x1="165" y1="20" x2="20" y2="112" stroke="#000" stroke-width="4.5"/>
            <text x="92" y="128" font-size="10.5" font-weight="800" text-anchor="middle">NO FULL SEAM</text>
          </g>

          <!-- MIDDLE: YES balanced 30-40mm skip welds -->
          <g transform="translate(226,18)">
            <rect x="10" y="66" width="170" height="16" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <line x1="22" y1="62" x2="48" y2="62" stroke="#000" stroke-width="4"/>
            <line x1="82" y1="62" x2="108" y2="62" stroke="#000" stroke-width="4"/>
            <line x1="142" y1="62" x2="168" y2="62" stroke="#000" stroke-width="4"/>
            <text x="35" y="54" font-size="10.5" font-weight="900" text-anchor="middle">2</text>
            <text x="95" y="54" font-size="10.5" font-weight="900" text-anchor="middle">1</text>
            <text x="155" y="54" font-size="10.5" font-weight="900" text-anchor="middle">3</text>
            <text x="95" y="106" font-size="10.5" font-weight="800" text-anchor="middle">30–40 mm SKIP WELD</text>
            <text x="95" y="124" font-size="9.5" font-weight="700" text-anchor="middle">1 → 2 → 3 (COOL)</text>
          </g>

          <!-- Vertical divider -->
          <line x1="428" y1="16" x2="428" y2="144" stroke="#000" stroke-width="1.2" stroke-dasharray="5 4"/>

          <!-- RIGHT: Need Help? Contact Dalmafence -->
          <g transform="translate(448,22)">
            <circle cx="34" cy="24" r="11" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <path d="M22,38 L46,38 L48,96 L20,96 Z" fill="#fff" stroke="#000" stroke-width="2.2"/>
            <circle cx="62" cy="18" r="12" fill="#fff" stroke="#000" stroke-width="2"/>
            <text x="62" y="23" font-size="15" font-weight="900" text-anchor="middle">?</text>
            <rect x="88" y="24" width="90" height="32" fill="#000"/>
            <text x="133" y="44" font-size="12" font-weight="900" text-anchor="middle" fill="#fff" letter-spacing="1">DALMAFENCE</text>
            <text x="133" y="74" font-size="9.5" font-weight="700" text-anchor="middle">dalmafence@gmail.com</text>
            <text x="133" y="90" font-size="9.5" font-weight="700" text-anchor="middle">dalmafence.com</text>
          </g>
        </svg>
      </div>
    `;
  }

  /** Crisp monochrome SVG thumbnail for Page 4 Dashed Kit Inventory */
  function svgPartThumb(part) {
    const id = part.id || '';
    if (id === 'top') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><polygon points="10,24 72,10 100,44 38,58" fill="#fff" stroke="#000" stroke-width="1.8"/><circle cx="38" cy="30" r="2" fill="#000"/><circle cx="54" cy="26" r="2" fill="#000"/><circle cx="70" cy="22" r="2" fill="#000"/><circle cx="48" cy="42" r="2" fill="#000"/><circle cx="64" cy="38" r="2" fill="#000"/><circle cx="80" cy="34" r="2" fill="#000"/></svg>`;
    }
    if (id === 'long' || id === 'short') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><rect x="10" y="22" width="90" height="26" fill="#fff" stroke="#000" stroke-width="1.8"/><rect x="24" y="17" width="12" height="5" fill="#fff" stroke="#000" stroke-width="1.4"/><rect x="74" y="17" width="12" height="5" fill="#fff" stroke="#000" stroke-width="1.4"/><circle cx="28" cy="35" r="2.2" fill="#fff" stroke="#000" stroke-width="1.2"/><circle cx="55" cy="35" r="2.2" fill="#fff" stroke="#000" stroke-width="1.2"/><circle cx="82" cy="35" r="2.2" fill="#fff" stroke="#000" stroke-width="1.2"/></svg>`;
    }
    if (id === 'long_rib' || id === 'short_rib') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><path d="M10,24 L36,24 L36,38 L42,38 L42,24 L68,24 L68,38 L74,38 L74,24 L100,24 L100,50 L10,50 Z" fill="#fff" stroke="#000" stroke-width="1.8"/></svg>`;
    }
    if (id === 'leg_plate') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><rect x="28" y="10" width="54" height="50" fill="#fff" stroke="#000" stroke-width="1.8"/><rect x="42" y="22" width="26" height="26" rx="2" fill="#fff" stroke="#000" stroke-width="1.6" stroke-dasharray="4 2"/></svg>`;
    }
    if (id === 'leg_box_side' || id === 'leg_box_bridge') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><rect x="22" y="14" width="66" height="42" fill="#fff" stroke="#000" stroke-width="1.8"/><rect x="36" y="24" width="38" height="22" rx="6" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>`;
    }
    if (id === 'leg_foot_plate') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><rect x="33" y="13" width="44" height="44" rx="5" fill="#fff" stroke="#000" stroke-width="1.8"/><circle cx="55" cy="35" r="9" fill="#fff" stroke="#000" stroke-width="1.6"/></svg>`;
    }
    if (id === 'castor_bracket' || id === 'castor_gusset') {
      return `<svg viewBox="0 0 110 70" class="part-thumb"><polygon points="22,54 22,16 88,54" fill="#fff" stroke="#000" stroke-width="1.8"/><circle cx="42" cy="42" r="5" fill="#fff" stroke="#000" stroke-width="1.4"/></svg>`;
    }
    return `<svg viewBox="0 0 110 70" class="part-thumb"><rect x="22" y="16" width="66" height="38" fill="#fff" stroke="#000" stroke-width="1.8"/><circle cx="40" cy="35" r="3" fill="#fff" stroke="#000" stroke-width="1.3"/><circle cx="70" cy="35" r="3" fill="#fff" stroke="#000" stroke-width="1.3"/></svg>`;
  }

  // ---- Step Illustrations (Pure Black & White Isometric + Circular Zoom Callouts) ----

  function svgStep1UpsideDown(d) {
    return `<svg viewBox="0 0 560 240" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Flat reference sawhorses / beam supports -->
      <polygon points="54,194 468,144 504,166 90,216" fill="#fff" stroke="#000" stroke-width="1.4" stroke-dasharray="6 4"/>
      <rect x="86" y="182" width="28" height="24" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="256" y="162" width="28" height="24" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="424" y="142" width="28" height="24" fill="#fff" stroke="#000" stroke-width="1.8"/>

      <!-- Upside-down Top Plate -->
      <polygon points="62,130 398,86 496,134 160,178" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="62,130 160,178 160,188 62,140" fill="#fff" stroke="#000" stroke-width="2"/>
      <polygon points="160,178 496,134 496,144 160,188" fill="#fff" stroke="#000" stroke-width="2"/>
      <!-- Underside slot grid dashed -->
      <line x1="144" y1="138" x2="412" y2="103" stroke="#000" stroke-width="1.1" stroke-dasharray="10 8"/>
      <line x1="194" y1="158" x2="462" y2="123" stroke="#000" stroke-width="1.1" stroke-dasharray="10 8"/>

      <!-- Heavy Flip Arrow -->
      <path d="M168,54 C142,54 134,76 146,96" fill="none" stroke="#000" stroke-width="6"/>
      <polygon points="134,94 156,106 154,82" fill="#000"/>
      <text x="184" y="64" font-size="13" font-weight="900">180°</text>

      <!-- Circular Zoom Callout: Spirit Level <= 0.5 mm -->
      <path d="M358,108 L402,68" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="456" cy="54" r="46" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="420" y="42" width="72" height="16" rx="2" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="448" y="42" width="16" height="16" fill="#fff" stroke="#000" stroke-width="1.4"/>
      <circle cx="456" cy="50" r="3.5" fill="#000"/>
      <text x="456" y="77" font-size="11" font-weight="900" text-anchor="middle">≤ 0.5 mm</text>

      <!-- Part tag box -->
      <rect x="22" y="20" width="108" height="24" fill="#fff" stroke="#000" stroke-width="1.6"/>
      <text x="76" y="36" font-size="11" font-weight="900" text-anchor="middle">1 TOP PLATE</text>
      <text x="76" y="58" font-size="10.5" font-weight="700" text-anchor="middle">${d.L} × ${d.W} × ${d.t} mm</text>
    </svg>`;
  }

  function svgStep2RibGrid(d, nLong, nShort) {
    return `<svg viewBox="0 0 560 250" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Base upside-down Top Plate -->
      <polygon points="48,176 376,132 486,184 158,228" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/>
      <!-- Hovering egg-crate ribs dropping down -->
      <g transform="translate(0,-34)">
        <polygon points="104,132 346,100 346,134 104,166" fill="#fff" stroke="#000" stroke-width="2"/>
        <polygon points="154,158 396,126 396,160 154,192" fill="#fff" stroke="#000" stroke-width="2"/>
        <polygon points="152,126 208,154 208,186 152,158" fill="#fff" stroke="#000" stroke-width="2"/>
        <polygon points="234,115 290,143 290,175 234,147" fill="#fff" stroke="#000" stroke-width="2"/>
        <polygon points="316,104 372,132 372,164 316,136" fill="#fff" stroke="#000" stroke-width="2"/>
        <!-- Center-outward tack dots 1, 2, 3 -->
        <circle cx="262" cy="144" r="9" fill="#000"/><text x="262" y="148" font-size="10.5" font-weight="900" text-anchor="middle" fill="#fff">1</text>
        <circle cx="180" cy="155" r="8.5" fill="#000"/><text x="180" y="159" font-size="10" font-weight="900" text-anchor="middle" fill="#fff">2</text>
        <circle cx="344" cy="133" r="8.5" fill="#000"/><text x="344" y="137" font-size="10" font-weight="900" text-anchor="middle" fill="#fff">3</text>
      </g>
      <!-- Heavy Black Insertion Arrows -->
      <path d="M168,144 L168,170" stroke="#000" stroke-width="6"/><polygon points="156,166 180,166 168,184" fill="#000"/>
      <path d="M342,120 L342,146" stroke="#000" stroke-width="6"/><polygon points="330,142 354,142 342,160" fill="#000"/>

      <!-- Circular Zoom Callout: Recessed Tab + 45° Weld Chamfer -->
      <path d="M388,128 L422,88" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="476" cy="64" r="54" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <!-- Slot wall + chamfered recessed tab -->
      <rect x="434" y="68" width="24" height="24" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="494" y="68" width="24" height="24" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <!-- Recessed tab with 45° bevels sitting -tabRecess below top surface -->
      <polygon points="459,92 459,78 465,73 487,73 493,78 493,92" fill="#fff" stroke="#000" stroke-width="2"/>
      <!-- Dashed flush plane line -->
      <line x1="434" y1="68" x2="518" y2="68" stroke="#000" stroke-width="1.1" stroke-dasharray="4 3"/>
      <text x="476" y="34" font-size="9.5" font-weight="900" text-anchor="middle">-${d.tabRecess || 2} mm</text>
      <text x="476" y="48" font-size="9" font-weight="800" text-anchor="middle">45° CHAMFER</text>
      <text x="476" y="106" font-size="9" font-weight="900" text-anchor="middle">WELD POCKET</text>

      <!-- Qty Tags -->
      <rect x="20" y="16" width="96" height="22" fill="#fff" stroke="#000" stroke-width="1.5"/>
      <text x="68" y="31" font-size="10.5" font-weight="900" text-anchor="middle">4 RIB L • ${nLong}x</text>
      <rect x="124" y="16" width="96" height="22" fill="#fff" stroke="#000" stroke-width="1.5"/>
      <text x="172" y="31" font-size="10.5" font-weight="900" text-anchor="middle">5 RIB W • ${nShort}x</text>
    </svg>`;
  }

  function svgStep3Skirts() {
    return `<svg viewBox="0 0 560 250" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Upside-down table perimeter plan + diagonal check D1 = D2 -->
      <rect x="92" y="58" width="276" height="134" fill="#fff" stroke="#000" stroke-width="2.4"/>
      <line x1="92" y1="125" x2="368" y2="125" stroke="#000" stroke-width="1" stroke-dasharray="6 5"/>
      <line x1="161" y1="58" x2="161" y2="192" stroke="#000" stroke-width="1" stroke-dasharray="6 5"/>
      <line x1="230" y1="58" x2="230" y2="192" stroke="#000" stroke-width="1" stroke-dasharray="6 5"/>
      <line x1="299" y1="58" x2="299" y2="192" stroke="#000" stroke-width="1" stroke-dasharray="6 5"/>

      <!-- Diagonals D1 = D2 -->
      <line x1="96" y1="62" x2="364" y2="188" stroke="#000" stroke-width="1.5" stroke-dasharray="7 4"/>
      <line x1="96" y1="188" x2="364" y2="62" stroke="#000" stroke-width="1.5" stroke-dasharray="7 4"/>
      <rect x="172" y="111" width="116" height="28" fill="#fff" stroke="#000" stroke-width="2"/>
      <text x="230" y="129" font-size="12.5" font-weight="900" text-anchor="middle">D1 = D2 (±1 mm)</text>

      <!-- 4 Thick Insertion Arrows pushing skirts inward -->
      <path d="M230,18 L230,42" stroke="#000" stroke-width="6"/><polygon points="218,38 242,38 230,54" fill="#000"/>
      <path d="M230,232 L230,208" stroke="#000" stroke-width="6"/><polygon points="218,212 242,212 230,196" fill="#000"/>
      <path d="M44,125 L74,125" stroke="#000" stroke-width="6"/><polygon points="70,113 70,137 88,125" fill="#000"/>
      <path d="M416,125 L386,125" stroke="#000" stroke-width="6"/><polygon points="390,113 390,137 372,125" fill="#000"/>

      <!-- Corner tack dots -->
      <circle cx="92" cy="58" r="6" fill="#000"/><circle cx="368" cy="58" r="6" fill="#000"/>
      <circle cx="92" cy="192" r="6" fill="#000"/><circle cx="368" cy="192" r="6" fill="#000"/>

      <!-- Circular Zoom: Corner Finger-Joint Interlock + 90° -->
      <path d="M368,62 L416,58" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="476" cy="70" r="52" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <!-- Interlocking corner finger tabs -->
      <path d="M444,38 L474,38 L474,52 L488,52 L488,68 L474,68 L474,84 L488,84 L488,98 L444,98 Z" fill="#fff" stroke="#000" stroke-width="2"/>
      <path d="M488,38 L508,38 L508,98 L488,98" fill="none" stroke="#000" stroke-width="2"/>
      <text x="476" y="114" font-size="10" font-weight="900" text-anchor="middle">90° LOCK</text>

      <!-- Part labels -->
      <rect x="424" y="148" width="118" height="22" fill="#fff" stroke="#000" stroke-width="1.5"/>
      <text x="483" y="163" font-size="10.5" font-weight="900" text-anchor="middle">2 LONG SKIRT • 2x</text>
      <rect x="424" y="178" width="118" height="22" fill="#fff" stroke="#000" stroke-width="1.5"/>
      <text x="483" y="193" font-size="10.5" font-weight="900" text-anchor="middle">3 SHORT SKIRT • 2x</text>
    </svg>`;
  }

  function svgStep4LegBoxes(d) {
    return `<svg viewBox="0 0 560 245" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Corner of inverted table frame -->
      <polygon points="62,148 258,108 358,154 162,194" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <polygon points="62,148 162,194 162,226 62,180" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <polygon points="162,194 358,154 358,186 162,226" fill="#fff" stroke="#000" stroke-width="2.2"/>

      <!-- Pre-assembled Leg Box dropping in from open bottom (hovering above corner) -->
      <g transform="translate(0,-34)">
        <polygon points="104,104 176,88 232,114 160,130" fill="#fff" stroke="#000" stroke-width="2.2"/>
        <!-- Tube cutout in leg plate -->
        <polygon points="140,104 172,97 196,108 164,115" fill="#fff" stroke="#000" stroke-width="1.8" stroke-dasharray="4 2"/>
        <polygon points="104,104 160,130 160,160 104,134" fill="#fff" stroke="#000" stroke-width="2"/>
        <polygon points="160,130 232,114 232,144 160,160" fill="#fff" stroke="#000" stroke-width="2"/>
        <!-- Cleanout arch in leg box wall -->
        <rect x="184" y="128" width="26" height="16" rx="5" fill="#fff" stroke="#000" stroke-width="1.5"/>
      </g>

      <!-- Heavy Drop-in Arrow -->
      <path d="M168,126 L168,154" stroke="#000" stroke-width="6"/><polygon points="156,150 180,150 168,168" fill="#000"/>

      <!-- Circular Zoom Callout: Exact Tube Cutout -->
      <path d="M188,78 L398,74" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="462" cy="86" r="56" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="424" y="50" width="76" height="72" fill="#fff" stroke="#000" stroke-width="2"/>
      <rect x="442" y="68" width="40" height="36" rx="2" fill="#fff" stroke="#000" stroke-width="1.8" stroke-dasharray="5 3"/>
      <text x="462" y="90" font-size="9.5" font-weight="900" text-anchor="middle">${d.cutoutW}×${d.cutoutD}</text>
      <text x="462" y="136" font-size="9.5" font-weight="800" text-anchor="middle">6 + 7 + 8 • ${d.totalLegsCount || 4}x</text>

      <rect x="380" y="170" width="162" height="24" fill="#fff" stroke="#000" stroke-width="1.6"/>
      <text x="461" y="186" font-size="10.5" font-weight="900" text-anchor="middle">DROP-IN LAST • ${d.totalLegsCount || 4}x</text>
    </svg>`;
  }

  function svgStep5AntiWarpWeld(d) {
    const pts = [
      { n: 1, x: 224, y: 118 },
      { n: 2, x: 224, y: 158 },
      { n: 3, x: 146, y: 84 },
      { n: 4, x: 302, y: 192 },
      { n: 5, x: 302, y: 84 },
      { n: 6, x: 146, y: 192 },
      { n: 7, x: 78,  y: 138 },
      { n: 8, x: 370, y: 138 },
    ];
    let markers = '';
    for (const p of pts) {
      markers += `<line x1="${p.x - 16}" y1="${p.y}" x2="${p.x + 16}" y2="${p.y}" stroke="#000" stroke-width="4.5"/>`;
      markers += `<circle cx="${p.x}" cy="${p.y}" r="11" fill="#000"/><text x="${p.x}" y="${p.y + 4}" font-size="11" font-weight="900" text-anchor="middle" fill="#fff">${p.n}</text>`;
    }
    return `<svg viewBox="0 0 560 250" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Balanced Star-Order Stitch Weld Plan -->
      <rect x="66" y="64" width="316" height="148" fill="#fff" stroke="#000" stroke-width="2.4"/>
      <line x1="66" y1="138" x2="382" y2="138" stroke="#000" stroke-width="1.2" stroke-dasharray="6 5"/>
      <line x1="146" y1="64" x2="146" y2="212" stroke="#000" stroke-width="1.2" stroke-dasharray="6 5"/>
      <line x1="224" y1="64" x2="224" y2="212" stroke="#000" stroke-width="1.2" stroke-dasharray="6 5"/>
      <line x1="302" y1="64" x2="302" y2="212" stroke="#000" stroke-width="1.2" stroke-dasharray="6 5"/>
      <!-- Cross balance guide lines -->
      <line x1="146" y1="84" x2="302" y2="192" stroke="#000" stroke-width="1" stroke-dasharray="3 3"/>
      <line x1="302" y1="84" x2="146" y2="192" stroke="#000" stroke-width="1" stroke-dasharray="3 3"/>
      ${markers}

      <!-- Circular Zoom: Stitch Weld Spec -->
      <circle cx="472" cy="96" r="56" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <line x1="428" y1="96" x2="516" y2="96" stroke="#000" stroke-width="1.4" stroke-dasharray="4 3"/>
      <rect x="444" y="88" width="56" height="16" rx="8" fill="#000"/>
      <text x="472" y="72" font-size="12" font-weight="900" text-anchor="middle">30–40 mm</text>
      <text x="472" y="124" font-size="9.5" font-weight="900" text-anchor="middle">1 → 2 → 3 → 4</text>
      <text x="472" y="138" font-size="9" font-weight="700" text-anchor="middle">5 → 6 → 7 → 8</text>

      <rect x="404" y="176" width="136" height="32" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <text x="472" y="191" font-size="10" font-weight="900" text-anchor="middle">TOP RECESS -${d.tabRecess || 2} mm</text>
      <text x="472" y="203" font-size="9.5" font-weight="700" text-anchor="middle">COOL BETWEEN PASSES</text>
    </svg>`;
  }

  function svgStep6TubeLegs(d) {
    return `<svg viewBox="0 0 560 250" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Upside down table box -->
      <polygon points="56,164 316,134 396,174 136,204" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <polygon points="56,164 136,204 136,228 56,188" fill="#fff" stroke="#000" stroke-width="2"/>
      <polygon points="136,204 396,174 396,198 136,228" fill="#fff" stroke="#000" stroke-width="2"/>
      <!-- 4 Square Tube Legs inserting straight down into inverted leg plates -->
      <rect x="130" y="64" width="22" height="114" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <rect x="330" y="46" width="22" height="114" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <rect x="84" y="76" width="18" height="86" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="282" y="56" width="18" height="86" fill="#fff" stroke="#000" stroke-width="1.8"/>

      <!-- Downward insertion arrows -->
      <path d="M141,24 L141,50" stroke="#000" stroke-width="6"/><polygon points="129,46 153,46 141,62" fill="#000"/>
      <path d="M341,10 L341,34" stroke="#000" stroke-width="6"/><polygon points="329,30 353,30 341,46" fill="#000"/>

      <!-- Circular Zoom: 90° Square Check & Weld Around Tube -->
      <path d="M352,148 L412,118" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="472" cy="96" r="56" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <rect x="430" y="108" width="84" height="12" fill="#fff" stroke="#000" stroke-width="2"/>
      <rect x="458" y="50" width="28" height="58" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <!-- 90° Try Square -->
      <path d="M436,72 L436,106 L456,106" fill="none" stroke="#000" stroke-width="2.2"/>
      <text x="444" y="96" font-size="11" font-weight="900">90°</text>

      <rect x="400" y="176" width="144" height="34" fill="#fff" stroke="#000" stroke-width="1.6"/>
      <text x="472" y="191" font-size="10.5" font-weight="900" text-anchor="middle">${d.totalLegsCount}x • ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall}</text>
      <text x="472" y="205" font-size="10" font-weight="700" text-anchor="middle">L = ${d.legTubeCutLength} mm</text>
    </svg>`;
  }

  function svgStep7EndCapsAndCastors(d) {
    const isCombo = d.legFootType === 'combo';
    return `<svg viewBox="0 0 560 240" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Square tube end view -->
      <rect x="110" y="96" width="76" height="114" fill="#fff" stroke="#000" stroke-width="2.4"/>
      <line x1="122" y1="96" x2="122" y2="210" stroke="#000" stroke-width="1" stroke-dasharray="5 4"/>
      <line x1="174" y1="96" x2="174" y2="210" stroke="#000" stroke-width="1" stroke-dasharray="5 4"/>
      <!-- End cap dropping onto top of upside-down tube -->
      <rect x="110" y="54" width="76" height="12" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <!-- M20 weld nut -->
      <rect x="136" y="34" width="24" height="14" rx="2" fill="#fff" stroke="#000" stroke-width="2"/>
      <text x="148" y="45" font-size="9" font-weight="900" text-anchor="middle">M20</text>
      <path d="M148,70 L148,86" stroke="#000" stroke-width="5"/><polygon points="139,83 157,83 148,94" fill="#000"/>

      <rect x="20" y="44" width="74" height="36" fill="#fff" stroke="#000" stroke-width="1.6"/>
      <text x="57" y="59" font-size="10" font-weight="900" text-anchor="middle">9 CAP</text>
      <text x="57" y="73" font-size="10.5" font-weight="900" text-anchor="middle">${d.totalLegsCount}x</text>

      ${isCombo ? `
        <!-- Side Castor Bracket + 2 Gussets locking into 3 tube slots (4 corner legs only) -->
        <g transform="translate(260,16)">
          <rect x="20" y="40" width="68" height="156" fill="#fff" stroke="#000" stroke-width="2.2"/>
          <!-- 3 laser slots in corner tube -->
          <rect x="46" y="92" width="18" height="7" fill="#000"/>
          <rect x="36" y="108" width="7" height="24" fill="#000"/>
          <rect x="65" y="108" width="7" height="24" fill="#000"/>
          <!-- Bracket + gussets sliding in -->
          <polygon points="122,92 184,92 184,102 122,102" fill="#fff" stroke="#000" stroke-width="2"/>
          <polygon points="122,102 178,102 122,148" fill="#fff" stroke="#000" stroke-width="2"/>
          <path d="M114,112 L96,112" stroke="#000" stroke-width="5.5"/><polygon points="99,102 99,122 86,112" fill="#000"/>
          <rect x="122" y="162" width="136" height="34" fill="#fff" stroke="#000" stroke-width="1.6"/>
          <text x="190" y="177" font-size="10" font-weight="900" text-anchor="middle">10 + 11 • 4x CORNERS</text>
          <text x="190" y="190" font-size="9.5" font-weight="700" text-anchor="middle">3-SLOT TAB LOCK</text>
        </g>
      ` : `
        <g transform="translate(270,56)">
          <circle cx="110" cy="64" r="56" fill="#fff" stroke="#000" stroke-width="1.8"/>
          <rect x="74" y="64" width="72" height="10" fill="#fff" stroke="#000" stroke-width="2"/>
          <rect x="96" y="48" width="28" height="16" fill="#fff" stroke="#000" stroke-width="2"/>
          <text x="110" y="60" font-size="9.5" font-weight="900" text-anchor="middle">M20</text>
          <text x="110" y="96" font-size="10" font-weight="900" text-anchor="middle">WELD FLUSH</text>
        </g>
      `}
    </svg>`;
  }

  function svgStep8FlipAndLevel(d) {
    return `<svg viewBox="0 0 560 245" class="step-svg" xmlns="http://www.w3.org/2000/svg">
      <!-- Upright Finished Table -->
      <polygon points="56,114 316,74 416,112 156,152" fill="#fff" stroke="#000" stroke-width="2.4" stroke-linejoin="round"/>
      <polygon points="56,114 156,152 156,184 56,146" fill="#fff" stroke="#000" stroke-width="2.2"/>
      <polygon points="156,152 416,112 416,144 156,184" fill="#fff" stroke="#000" stroke-width="2.2"/>
      ${d.enableLegs ? `
        <rect x="68" y="150" width="12" height="66" fill="#fff" stroke="#000" stroke-width="1.8"/>
        <rect x="160" y="182" width="12" height="54" fill="#fff" stroke="#000" stroke-width="1.8"/>
        <rect x="396" y="146" width="12" height="62" fill="#fff" stroke="#000" stroke-width="1.8"/>
      ` : ''}

      <!-- Spirit Level sitting on Top Plate (like Reference Step 21!) -->
      <polygon points="184,96 294,79 310,87 200,104" fill="#fff" stroke="#000" stroke-width="2"/>
      <circle cx="247" cy="91" r="4" fill="#000"/>

      <!-- Flip Arrow icon top-left -->
      <path d="M90,46 C62,46 56,74 70,90" fill="none" stroke="#000" stroke-width="5.5"/>
      <polygon points="58,90 80,98 76,76" fill="#000"/>
      <text x="104" y="56" font-size="12" font-weight="900">2+ PERS.</text>

      <!-- Circular Zoom: Flush Grinding of Recessed Tab Weld -->
      <path d="M294,126 L418,118" fill="none" stroke="#000" stroke-width="1.5"/>
      <circle cx="476" cy="116" r="56" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <line x1="428" y1="126" x2="524" y2="126" stroke="#000" stroke-width="2.4"/>
      <ellipse cx="476" cy="110" rx="34" ry="8" fill="#fff" stroke="#000" stroke-width="2"/>
      <rect x="470" y="84" width="12" height="22" fill="#fff" stroke="#000" stroke-width="1.8"/>
      <text x="476" y="146" font-size="10" font-weight="900" text-anchor="middle">FLUSH GRIND</text>
      <text x="476" y="160" font-size="9" font-weight="700" text-anchor="middle">≤ 0.5 mm FLAT</text>
    </svg>`;
  }

  // ==========================================================================
  // Dynamic Multilingual Step Builder
  // ==========================================================================
  function buildAssemblySteps(model) {
    const d = model.dims;
    const cfg = model.cfg;
    const longRibPart = model.parts.find(p => p.id === 'long_rib');
    const shortRibPart = model.parts.find(p => p.id === 'short_rib');
    const nLongRibs = longRibPart ? longRibPart.qty : 0;
    const nShortRibs = shortRibPart ? shortRibPart.qty : 0;
    const hasRibs = cfg.enableRibs && (nLongRibs > 0 || nShortRibs > 0);
    const hasLegPlates = !!(cfg.enableLegPlates || d.enableLegs);
    const hasLegs = !!d.enableLegs && d.totalLegsCount > 0;
    const legsCount = d.totalLegsCount || 4;
    const rec = d.tabRecess || 2;
    const ch = d.tabChamfer || 1.6;

    const steps = [];
    let num = 1;

    // STEP 1: Top Plate face-down on dead-flat surface
    steps.push({
      num: num++,
      svg: svgStep1UpsideDown(d),
      captions: {
        hr: `Položite gornju ploču (${d.L}×${d.W}×${d.t} mm) licem prema dolje na ravnu podlogu i provjerite libelom (≤ 0,5 mm).`,
        en: `Place Top Plate (${d.L}×${d.W}×${d.t} mm) face-down on a dead-flat support and check with spirit level (≤ 0.5 mm).`,
        de: `Deckplatte (${d.L}×${d.W}×${d.t} mm) kopfüber auf eine ebene Unterlage legen und mit Wasserwaage prüfen (≤ 0,5 mm).`,
        it: `Posizionare la piastra superiore (${d.L}×${d.W}×${d.t} mm) capovolta su base piana e verificare con livella (≤ 0,5 mm).`,
      },
    });

    // STEP 2: Internal Rib Grid
    if (hasRibs) {
      steps.push({
        num: num++,
        svg: svgStep2RibGrid(d, nLongRibs, nShortRibs),
        captions: {
          hr: `Složite mrežu rebara (${nLongRibs}× duga + ${nShortRibs}× kratka), ubacite u utore gornje ploče (zupci −${rec} mm, 45° ${ch} mm) i SAMO točkasto heftajte od sredine prema rubovima (1→2→3).`,
          en: `Interlock internal ribs (${nLongRibs}× long + ${nShortRibs}× short), seat into Top Plate slots (tabs −${rec} mm, 45° ${ch} mm), and tack-weld ONLY from center outward (1→2→3).`,
          de: `Innenrippen (${nLongRibs}× lang + ${nShortRibs}× kurz) stecken, in die Deckplatte einsetzen (Zapfen −${rec} mm, 45° ${ch} mm) und NUR von der Mitte nach außen heften (1→2→3).`,
          it: `Incastrare le nervature (${nLongRibs}× lunghe + ${nShortRibs}× corte), inserire nella piastra (denti −${rec} mm, 45° ${ch} mm) e puntare SOLO dal centro verso i bordi (1→2→3).`,
        },
      });
    }

    // STEP 3: Outer Perimeter Skirts + Diagonal Check D1 = D2
    steps.push({
      num: num++,
      svg: svgStep3Skirts(),
      captions: {
        hr: `Postavite 2× duge i 2× kratke bočnice, stegnite stegama, provjerite pravokutnost po dijagonalama D1 = D2 (±1 mm) i točkasto heftajte kutove.`,
        en: `Fit 2× long and 2× short skirts, clamp tight, verify squareness across diagonals D1 = D2 (±1 mm), and tack-weld all corners.`,
        de: `2× lange und 2× kurze Seitenwangen ansetzen, spannen, Diagonalen D1 = D2 (±1 mm) prüfen und Ecken heften.`,
        it: `Montare 2× sponde lunghe e 2× corte, serrare con morsetti, verificare le diagonali D1 = D2 (±1 mm) e puntare gli angoli.`,
      },
    });

    // STEP 4: Drop-In Leg Boxes (inserted LAST from open bottom!)
    if (hasLegPlates) {
      steps.push({
        num: num++,
        svg: svgStep4LegBoxes(d),
        captions: {
          hr: `Sastavite ${legsCount}× kutije nogu (6+7+8), ubacite ih ZADNJE odozdo u utore bočnica (otvor ${d.cutoutW}×${d.cutoutD} mm) i točkasto heftajte sva 4 spoja.`,
          en: `Pre-assemble ${legsCount}× leg boxes (6+7+8), drop them in LAST from the open bottom into skirt slots (cutout ${d.cutoutW}×${d.cutoutD} mm), and tack all 4 sides.`,
          de: `${legsCount}× Fußkästen (6+7+8) vormontieren, ZULETZT von unten in die Wangen-Schlitze einsetzen (Öffnung ${d.cutoutW}×${d.cutoutD} mm) und 4-seitig heften.`,
          it: `Preassemblare ${legsCount}× scatole gambe (6+7+8), inserirle PER ULTIME dal basso (foro ${d.cutoutW}×${d.cutoutD} mm) e puntare sui 4 lati.`,
        },
      });
    }

    // STEP 5: Balanced Anti-Warp Skip-Weld Sequence
    steps.push({
      num: num++,
      svg: svgStep5AntiWarpWeld(d),
      captions: {
        hr: `Zavarujte u križnom redoslijedu 1→2→3→4→5→6→7→8 kratkim varovima 30–40 mm sa suprotnih strana (hladite između prolaza). Zupci su uvučeni −${rec} mm za lagano punjenje.`,
        en: `Weld in balanced cross-order 1→2→3→4→5→6→7→8 using 30–40 mm alternating skip welds on opposite sides (cool between passes). Tabs sit −${rec} mm recessed for clean weld fill.`,
        de: `Im Pilgerschritt 1→2→3→4→5→6→7→8 mit 30–40 mm Nähten gegenüberliegend schweißen (zwischen Durchgängen abkühlen). Zapfen sind −${rec} mm zurückgesetzt.`,
        it: `Saldare in sequenza alternata 1→2→3→4→5→6→7→8 con cordoni da 30–40 mm sui lati opposti (raffreddare tra i passaggi). Denti arretrati di −${rec} mm.`,
      },
    });

    // STEP 6 & 7: Square Tube Legs + End Caps & Corner Castor Brackets
    if (hasLegs) {
      steps.push({
        num: num++,
        svg: svgStep6TubeLegs(d),
        captions: {
          hr: `Umetnite ${legsCount}× cijevi ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (rez ${d.legTubeCutLength} mm), poravnajte kutnikom 90° u oba smjera, heftajte 4 strane pa zavarite uokolo.`,
          en: `Insert ${legsCount}× square tubes ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (length ${d.legTubeCutLength} mm), check 90° square in X & Y, tack 4 sides, then weld around.`,
          de: `${legsCount}× Vierkantrohre ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (Länge ${d.legTubeCutLength} mm) einsetzen, 90° in X & Y ausrichten, 4-seitig heften und verschweißen.`,
          it: `Inserire ${legsCount}× tubi ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (taglio ${d.legTubeCutLength} mm), mettere in squadra a 90° in X e Y, puntare e saldare.`,
        },
      });

      const comboNoteHr = d.legFootType === 'combo'
        ? ` Na 4 kutne noge utaknite nosače kotača (10+11) u 3 utora cijevi i zavarite.`
        : '';
      const comboNoteEn = d.legFootType === 'combo'
        ? ` On the 4 corner legs, lock side castor brackets (10+11) into the 3 tube slots and weld.`
        : '';
      const comboNoteDe = d.legFootType === 'combo'
        ? ` An den 4 Eckbeinen seitliche Rollenhalter (10+11) in die 3 Rohrschlitze stecken und verschweißen.`
        : '';
      const comboNoteIt = d.legFootType === 'combo'
        ? ` Sui 4 angoli incastrare le staffe ruote (10+11) nelle 3 asole del tubo e saldare.`
        : '';

      steps.push({
        num: num++,
        svg: svgStep7EndCapsAndCastors(d),
        captions: {
          hr: `Zavarite ${legsCount}× čepove cijevi (9) sa zavarivačkom maticom M20 u sredini.${comboNoteHr}`,
          en: `Weld ${legsCount}× tube end caps (9) with centered M20 weld nuts.${comboNoteEn}`,
          de: `${legsCount}× Rohrendkappen (9) mit zentrierter M20-Schweißmutter verschweißen.${comboNoteDe}`,
          it: `Saldare ${legsCount}× tappi tubo (9) con dado a saldare M20 centrato.${comboNoteIt}`,
        },
      });
    }

    // FINAL STEP: Flip Upright, Flush Grind Recessed Tabs & Level Check
    steps.push({
      num: num++,
      svg: svgStep8FlipAndLevel(d),
      captions: {
        hr: `Okrenite stol u radni položaj (2+ osobe), pobrusite uvučene varove na gornjoj ploči u ravninu bez oštećenja površine i provjerite ravnost libelom (≤ 0,5 mm).`,
        en: `Flip table upright (2+ persons), grind recessed top-plate tab welds dead flush without gouging the working face, and verify flatness with a spirit level (≤ 0.5 mm).`,
        de: `Tisch aufrichten (mind. 2 Personen), zurückgesetzte Deckplatten-Nähte plan schleifen und Ebenheit mit Wasserwaage prüfen (≤ 0,5 mm).`,
        it: `Capovolgere il tavolo in posizione di lavoro (2+ persone), molare a filo le saldature sui denti arretrati e verificare la planarità con livella (≤ 0,5 mm).`,
      },
    });

    return steps;
  }

  // ==========================================================================
  // Render Full Multi-Page Printable A4 Manual
  // ==========================================================================
  function renderManualHtml(model, clientInfo, quoteId) {
    const d = model.dims;
    const cfg = model.cfg;
    const qid = esc(quoteId || 'DF-MANUAL');
    const steps = buildAssemblySteps(model);

    // Build Kit Parts Inventory Tiles (Page 4 — Dashed Hardware/Parts Frame)
    const partTilesHtml = model.parts.map(p => `
      <div class="kit-tile">
        ${svgPartThumb(p)}
        <div class="kit-qty">${p.qty}x</div>
        <div class="kit-code">${esc(p.codeName)}</div>
        <div class="kit-dim">${Math.round(p.width)}×${Math.round(p.height)} mm • ${p.unitWeightKg.toFixed(1)} kg</div>
      </div>
    `).join('');

    const tubeTileHtml = (d.enableLegs && d.totalLegsCount > 0) ? `
      <div class="kit-tile">
        <svg viewBox="0 0 110 70" class="part-thumb"><rect x="14" y="24" width="82" height="22" rx="3" fill="#fff" stroke="#000" stroke-width="1.8"/><line x1="22" y1="24" x2="22" y2="46" stroke="#000" stroke-width="1" stroke-dasharray="3 2"/></svg>
        <div class="kit-qty">${d.totalLegsCount}x</div>
        <div class="kit-code">LEG TUBE ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall}</div>
        <div class="kit-dim">L = ${d.legTubeCutLength} mm • ${(model.metrics.legTubeUnitWeightKg || 0).toFixed(1)} kg</div>
      </div>
    ` : '';

    // 12-Language Warning Page (Page 2)
    const warnBlocksHtml = WARNING_LANGS.map(w => `
      <div class="warn-col-item">
        <div class="w-lang">${esc(w.lang)}</div>
        <div class="w-head">${esc(w.head)}</div>
        <p class="w-lead"><strong>${esc(w.lead)}</strong></p>
        <p class="w-must"><strong>${esc(w.must)}</strong></p>
        <p class="w-sub"><strong>${esc(w.sub)}</strong></p>
        <ul class="w-list">
          <li>${esc(w.b1)}</li>
          <li>${esc(w.b2)}</li>
          <li>${esc(w.b3)}</li>
        </ul>
      </div>
    `).join('');

    // Group Steps 2-per-A4-page (just like Reference Pages 11–20!)
    let stepPagesHtml = '';
    let pageNum = 5;
    for (let i = 0; i < steps.length; i += 2) {
      const pair = steps.slice(i, i + 2);
      const isEvenPage = (pageNum % 2 === 0);
      const stepCards = pair.map(st => `
        <div class="step-block">
          <div class="step-row">
            <div class="step-big-num">${st.num}</div>
            <div class="step-visual">${st.svg}</div>
          </div>
          <div class="step-multilang">
            <div><b>HR</b> ${esc(st.captions.hr)}</div>
            <div><b>EN</b> ${esc(st.captions.en)}</div>
            <div><b>DE</b> ${esc(st.captions.de)}</div>
            <div><b>IT</b> ${esc(st.captions.it)}</div>
          </div>
        </div>
      `).join('<hr class="step-sep"/>');

      stepPagesHtml += `
        <section class="a4-page">
          <div class="steps-stack">${stepCards}</div>
          <footer class="a4-footer ${isEvenPage ? 'even' : 'odd'}">
            ${isEvenPage ? `<span>${pageNum}</span><span>${qid}</span>` : `<span>${qid}</span><span>${pageNum}</span>`}
          </footer>
        </section>
      `;
      pageNum++;
    }

    return `
      <!-- PAGE 1: MINIMALIST COVER PAGE -->
      <section class="a4-page cover-page">
        <div class="cover-top">
          <h1 class="cover-title">WELDPRO ${d.L}×${d.W}</h1>
          <div class="cover-sub">
            t=${d.t} mm &nbsp;•&nbsp; Sys ${esc(cfg.fixturePreset)} (Ø${cfg.holeDiameter} / ${cfg.pitch} mm) &nbsp;•&nbsp; H=${d.H} mm${d.enableLegs ? ` &nbsp;•&nbsp; ${d.totalLegsCount}× ${d.legTubeW}×${d.legTubeD} mm` : ''}
          </div>
        </div>
        <div class="cover-hero">
          ${svgCoverTable(d, cfg)}
        </div>
        <div class="cover-bottom">
          <div class="cover-client-meta">
            ${clientInfo && clientInfo.name ? `<div>${esc(clientInfo.name)}</div>` : ''}
            <div>${qid} &nbsp;•&nbsp; ${new Date().toLocaleDateString('hr-HR')}</div>
          </div>
          <div class="df-mono-stamp">
            <div class="df-mono-pill">DALMAFENCE</div>
            <div class="df-mono-tag">Precision Steel &amp; Welding Tables</div>
            <div class="df-mono-tag">dalmafence.com</div>
          </div>
        </div>
      </section>

      <!-- PAGE 2: 12-LANGUAGE SAFETY & ANTI-WARP WARNING -->
      <section class="a4-page warn-page">
        ${svgWarningPictograms()}
        <div class="warn-3col">
          ${warnBlocksHtml}
        </div>
        <footer class="a4-footer even">
          <span>2</span><span>${qid}</span>
        </footer>
      </section>

      <!-- PAGE 3: VISUAL PICTOGRAM PRE-ASSEMBLY GUIDE -->
      <section class="a4-page picto-page">
        <div class="picto-stack">
          ${svgPreAssemblyPage(d)}
        </div>
        <footer class="a4-footer odd">
          <span>${qid}</span><span>3</span>
        </footer>
      </section>

      <!-- PAGE 4: DASHED-BORDER KIT PARTS INVENTORY -->
      <section class="a4-page kit-page">
        <div class="kit-bag-frame">
          <div class="kit-bag-num">1</div>
          <div class="kit-bag-sub">LASER CUT STEEL KIT &nbsp;•&nbsp; t = ${d.t} mm &nbsp;•&nbsp; ${model.metrics.totalWeightKg.toFixed(1)} kg</div>
          <div class="kit-grid">
            ${partTilesHtml}
            ${tubeTileHtml}
          </div>
        </div>
        <footer class="a4-footer even">
          <span>4</span><span>${qid}</span>
        </footer>
      </section>

      <!-- PAGES 5+: STEP-BY-STEP ASSEMBLY & ANTI-WARP WELDING -->
      ${stepPagesHtml}
    `;
  }

  function generateStandaloneHtml(model, clientInfo, quoteId, lang) {
    const d = model.dims;
    const bodyHtml = renderManualHtml(model, clientInfo, quoteId, lang);

    return `<!DOCTYPE html>
<html lang="hr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DALMAFENCE — WELDPRO ${d.L}×${d.W} Assembly Manual (${esc(quoteId)})</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px 12px 40px;
      background: #e5e7eb;
      color: #000;
      font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-bar {
      max-width: 210mm;
      margin: 0 auto 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #111;
      color: #fff;
      padding: 10px 16px;
      border-radius: 8px;
      font-size: 12.5px;
    }
    .print-btn {
      background: #fff;
      color: #000;
      border: none;
      border-radius: 6px;
      padding: 7px 14px;
      font-weight: 800;
      font-size: 12px;
      cursor: pointer;
    }
    .print-btn:hover { background: #e5e7eb; }

    /* Authentic A4 White Sheet */
    .a4-page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto 16px;
      padding: 14mm 14mm 16mm;
      background: #fff;
      box-shadow: 0 8px 28px rgba(0,0,0,0.16);
      position: relative;
      display: flex;
      flex-direction: column;
      page-break-after: always;
      break-after: page;
    }
    .a4-page:last-of-type { page-break-after: auto; break-after: auto; }

    .a4-footer {
      margin-top: auto;
      padding-top: 8px;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      font-weight: 700;
      color: #000;
      letter-spacing: 0.03em;
    }

    /* PAGE 1: COVER */
    .cover-page { justify-content: space-between; }
    .cover-title {
      margin: 8mm 0 4px;
      font-size: 46px;
      font-weight: 900;
      letter-spacing: 0.02em;
      line-height: 1;
      color: #000;
    }
    .cover-sub {
      font-size: 12.5px;
      font-weight: 700;
      color: #222;
      margin-top: 6px;
    }
    .cover-hero {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 10mm 0;
    }
    .cover-svg { width: 100%; max-width: 175mm; height: auto; }
    .cover-bottom {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-bottom: 4mm;
    }
    .cover-client-meta { font-size: 10px; font-weight: 600; color: #333; line-height: 1.5; }
    .df-mono-stamp { text-align: right; }
    .df-mono-pill {
      display: inline-block;
      background: #000;
      color: #fff;
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 0.14em;
      padding: 6px 14px;
      border-radius: 3px;
      margin-bottom: 5px;
    }
    .df-mono-tag { font-size: 9.5px; font-weight: 600; color: #111; line-height: 1.35; }

    /* PAGE 2: 12-LANGUAGE WARNINGS */
    .warn-icons-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1.5px solid #000;
    }
    .warn-ico { height: 52px; width: auto; }
    .warn-3col {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px 12px;
      flex: 1;
    }
    .warn-col-item { font-size: 7.4px; line-height: 1.28; color: #000; }
    .w-lang { font-style: italic; font-weight: 700; font-size: 7.2px; margin-bottom: 1px; }
    .w-head { font-size: 11px; font-weight: 900; letter-spacing: 0.02em; margin-bottom: 3px; }
    .w-lead, .w-must, .w-sub { margin: 0 0 3px; }
    .w-list { margin: 0; padding-left: 11px; }
    .w-list li { margin-bottom: 1.5px; }

    /* PAGE 3: PICTOGRAM PANELS */
    .picto-stack {
      display: flex;
      flex-direction: column;
      gap: 12mm;
      flex: 1;
      justify-content: center;
    }
    .picto-box {
      border: 1.8px solid #000;
      border-radius: 14px;
      padding: 8px 10px;
      background: #fff;
    }
    .picto-svg { width: 100%; height: auto; display: block; }

    /* PAGE 4: DASHED KIT PARTS INVENTORY */
    .kit-bag-frame {
      flex: 1;
      border: 2px dashed #000;
      border-radius: 6px;
      padding: 12px 14px 16px;
      position: relative;
    }
    .kit-bag-num {
      font-size: 38px;
      font-weight: 900;
      line-height: 1;
      margin-bottom: 2px;
    }
    .kit-bag-sub {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      border-bottom: 1.5px solid #000;
      padding-bottom: 6px;
      margin-bottom: 12px;
    }
    .kit-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px 12px;
    }
    .kit-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: 6px 4px;
    }
    .part-thumb { width: 104px; height: 64px; margin-bottom: 4px; }
    .kit-qty { font-size: 18px; font-weight: 900; line-height: 1.1; }
    .kit-code { font-size: 9px; font-weight: 800; margin-top: 2px; letter-spacing: 0.03em; }
    .kit-dim { font-size: 8.2px; color: #222; margin-top: 1px; }

    /* PAGES 5+: STEP-BY-STEP */
    .steps-stack {
      display: flex;
      flex-direction: column;
      flex: 1;
      justify-content: space-between;
      gap: 6mm;
    }
    .step-block { flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .step-row { display: flex; align-items: flex-start; gap: 8px; }
    .step-big-num {
      font-size: 40px;
      font-weight: 900;
      line-height: 0.9;
      min-width: 34px;
      color: #000;
    }
    .step-visual { flex: 1; }
    .step-svg { width: 100%; max-height: 92mm; height: auto; display: block; }
    .step-multilang {
      margin-top: 6px;
      padding-top: 5px;
      border-top: 1px solid #000;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 3px 12px;
      font-size: 8px;
      line-height: 1.3;
      color: #000;
    }
    .step-multilang b {
      display: inline-block;
      background: #000;
      color: #fff;
      font-size: 7px;
      padding: 0 3.5px;
      border-radius: 2px;
      margin-right: 3px;
    }
    .step-sep {
      border: none;
      border-top: 1px dashed #999;
      margin: 2mm 0;
    }

    @media print {
      body { background: #fff; padding: 0; }
      .print-bar { display: none !important; }
      .a4-page { margin: 0; box-shadow: none; width: 210mm; height: 297mm; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <span><strong>DALMAFENCE — WELDPRO ${d.L}×${d.W}</strong> &nbsp;•&nbsp; Multilingual Assembly &amp; Anti-Warp Manual (${esc(quoteId)})</span>
    <button class="print-btn" onclick="window.print()">Ispiši / Spremi kao PDF (A4)</button>
  </div>
  ${bodyHtml}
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
