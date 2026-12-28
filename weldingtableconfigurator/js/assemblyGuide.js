/* ============================================================================
 * assemblyGuide.js — SolidWorks-Style "Hidden Lines Removed" (HLR) Multilingual
 *                    Native A4 PDF Assembly & Anti-Warp Welding Manual Engine
 *
 * Generates a custom, table-specific native multi-page A4 PDF (.pdf) for EVERY
 * configured welding table directly from its exact 3D CAD geometry:
 *  - True Three.js Orthographic SolidWorks HLR ("Hidden Lines Removed"):
 *    pure white solid occluders + crisp black EdgesGeometry (zero internal/hidden lines!)
 *  - Page 1: Minimalist Cover Page with the EXACT configured table in upright HLR
 *  - Page 2: 12-Language Safety & Anti-Warp Welding Warning (3-col + 4 pictograms)
 *  - Page 3: Pure B&W Workshop Pictogram Rules (tools, 2-person lift, flat base, skip-weld)
 *  - Page 4: Dashed-Border Kit Inventory drawn from the ACTUAL 2D CAD contours of
 *            every steel plate + tube legs (exact length × width × t mm & qty!)
 *  - Pages 5+: Progressive step-by-step HLR assembly from FIRST plate to LAST plate
 *              and LEGS/FEET with bold 3D-projected insertion arrows, clear action badges,
 *              exact part lengths & quantities, zoom callouts, and 4-language cues (HR/EN/DE/IT)
 * ========================================================================== */
(function (global) {
  'use strict';

  const PAGE_PX_W = 1414; // Exact A4 1:sqrt(2) (~171 DPI crisp print resolution)
  const PAGE_PX_H = 2000;
  const HLR_W = 1220;
  const HLR_H = 680;
  const COVER_HLR_W = 1260;
  const COVER_HLR_H = 1040;

  // ==========================================================================
  // 12-Language Safety & Anti-Warp Warning Blocks (Page 2)
  // ==========================================================================
  const WARNING_LANGS = [
    {
      lang: 'Hrvatski',
      head: 'UPOZORENJE',
      lead: 'Teški čelični dijelovi mogu uzrokovati ozbiljne ozljede. Nepravilno neprekidno zavarivanje može trajno iskriviti ploču.',
      must: 'UVIJEK sastavljajte s najmanje 2 osobe i nosite punu zaštitnu opremu za zavarivanje (maska, rukavice, obuća).',
      sub: 'Za sprječavanje ozljeda i uvijanja stola:',
      b1: 'Gornju ploču položite naopako na potpuno ravnu podlogu (≤ 0,5 mm).',
      b2: 'NIKADA ne varite pune šavove odmah — prvo točkasto heftajte simetrično i provjerite dijagonale (D1 = D2).',
      b3: 'Zavarujte naizmjenično kratkim varovima (30–40 mm) sa suprotnih strana uz hlađenje.',
    },
    {
      lang: 'English',
      head: 'WARNING',
      lead: 'Heavy steel plates can cause serious crushing injuries. Continuous welding can permanently warp the tabletop.',
      must: 'ALWAYS assemble with at least 2 persons and wear full welding PPE (helmet, gloves, safety boots).',
      sub: 'To prevent injury and tabletop warping:',
      b1: 'Lay the Top Plate face-down on a dead-flat reference surface (≤ 0.5 mm).',
      b2: 'NEVER weld long continuous seams first — tack symmetrically and verify diagonals (D1 = D2).',
      b3: 'Use alternating 30–40 mm skip welds on opposite sides, cooling between passes.',
    },
    {
      lang: 'Deutsch',
      head: 'ACHTUNG',
      lead: 'Schwere Stahlplatten können schwere Verletzungen verursachen. Falsches Durchschweißen verzieht die Tischplatte.',
      must: 'IMMER mit mindestens 2 Personen montieren und vollständige Schweißschutzausrüstung tragen.',
      sub: 'Zur Vermeidung von Verletzungen und Verzug:',
      b1: 'Deckplatte kopfüber auf eine absolut ebene Unterlage (≤ 0,5 mm) legen.',
      b2: 'NIEMALS sofort durchschweißen — zuerst symmetrisch heften und Diagonalen prüfen (D1 = D2).',
      b3: 'Im Pilgerschritt mit 30–40 mm kurzen Nähten gegenüberliegend schweißen und abkühlen.',
    },
    {
      lang: 'Italiano',
      head: 'AVVERTENZA',
      lead: 'Le piastre in acciaio pesanti possono causare gravi lesioni. La saldatura continua errata può deformare il piano.',
      must: 'Assemblare SEMPRE in almeno 2 persone indossando DPI completi per saldatura.',
      sub: 'Per evitare lesioni e deformazioni del tavolo:',
      b1: 'Posizionare la piastra superiore capovolta su una superficie perfettamente piana (≤ 0,5 mm).',
      b2: 'MAI eseguire cordoni continui subito — puntare simmetricamente e verificare le diagonali (D1 = D2).',
      b3: 'Saldare a tratti alternati di 30–40 mm sui lati opposti lasciando raffreddare.',
    },
    {
      lang: 'Slovenščina',
      head: 'OPOZORILO',
      lead: 'Težke jeklene plošče lahko povzročijo hude poškodbe. Neprekinjeno varjenje lahko trajno ukrivi delovno ploščo.',
      must: 'VEDNO sestavljajte v najmanj 2 osebah in nosite popolno zaščitno opremo za varjenje.',
      sub: 'Za preprečevanje poškodb in krivljenja mize:',
      b1: 'Zgornjo ploščo položite obrnjeno navzdol na popolnoma ravno podlago (≤ 0,5 mm).',
      b2: 'NIKOLI ne varite dolgih zvarov naenkrat — najprej simetrično pripnite in preverite diagonali (D1 = D2).',
      b3: 'Varite izmenično s kratkimi zvari (30–40 mm) na nasprotnih straneh.',
    },
    {
      lang: 'Srpski',
      head: 'UPOZORENJE',
      lead: 'Teške čelične ploče mogu izazvati ozbiljne povrede. Neprekidno zavarivanje može trajno iskriviti ploču stola.',
      must: 'UVEK sastavljajte sa najmanje 2 osobe uz punu zaštitnu opremu za zavarivanje.',
      sub: 'Za sprečavanje povreda i uvijanja stola:',
      b1: 'Gornju ploču položite licem nadole na potpuno ravnu podlogu (≤ 0,5 mm).',
      b2: 'NIKADA ne varite pune šavove odmah — prvo simetrično heftajte i proverite dijagonale (D1 = D2).',
      b3: 'Zavarujte naizmenično kratkim varovima (30–40 mm) sa suprotnih strana.',
    },
    {
      lang: 'Français',
      head: 'ATTENTION',
      lead: 'Les plaques d’acier lourdes peuvent causer des blessures graves. Une soudure continue peut déformer le plateau.',
      must: 'TOUJOURS assembler à 2 personnes minimum avec équipement complet de soudage.',
      sub: 'Pour éviter blessures et déformation :',
      b1: 'Poser le plateau face vers le bas sur un support parfaitement plan (≤ 0,5 mm).',
      b2: 'NE JAMAIS souder en continu d’emblée — pointer symétriquement et contrôler les diagonales (D1 = D2).',
      b3: 'Souder par cordons alternés de 30–40 mm sur côtés opposés en laissant refroidir.',
    },
    {
      lang: 'Español',
      head: 'ADVERTENCIA',
      lead: 'Las placas de acero pesadas pueden provocar lesiones graves. La soldadura continua puede deformar la mesa.',
      must: 'Montar SIEMPRE entre al menos 2 personas usando EPI completo de soldadura.',
      sub: 'Para evitar lesiones y deformaciones:',
      b1: 'Colocar la placa superior boca abajo sobre una superficie totalmente plana (≤ 0,5 mm).',
      b2: 'NUNCA soldar cordones continuos al principio — puntear simétricamente y medir diagonales (D1 = D2).',
      b3: 'Soldar en tramos alternos de 30–40 mm en lados opuestos dejando enfriar.',
    },
    {
      lang: 'Polski',
      head: 'OSTRZEŻENIE',
      lead: 'Ciężkie płyty stalowe mogą spowodować poważne obrażenia. Ciągłe spawanie może trwale odkształcić blat.',
      must: 'ZAWSZE montować w co najmniej 2 osoby w pełnej odzieży spawalniczej.',
      sub: 'Aby uniknąć obrażeń i odkształceń:',
      b1: 'Położyć płytę górną spodem do góry na idealnie płaskim podłożu (≤ 0,5 mm).',
      b2: 'NIGDY nie spawać długich spoin od razu — najpierw sczepić symetrycznie i sprawdzić przekątne (D1 = D2).',
      b3: 'Spawać naprzemiennie krótkimi odcinkami 30–40 mm po przeciwnych stronach.',
    },
    {
      lang: 'Česky',
      head: 'UPOZORNĚNÍ',
      lead: 'Těžké ocelové desky mohou způsobit vážná zranění. Souvislé svařování může trvale zkroutit desku stolu.',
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
      must: 'MINDIG legalább 2 fővel szerelje össze, teljes hegesztő védőfelszerelésben.',
      sub: 'A sérülések és vetemedés elkerülésére:',
      b1: 'Helyezze a felső lapot fejjel lefelé teljesen sík felületre (≤ 0,5 mm).',
      b2: 'SOHA ne hegesszen hosszú folyamatos varratot elsőre — először szimmetrikusan fűzze össze (D1 = D2).',
      b3: 'Felváltva, 30–40 mm-es szakaszos varratokkal hegesszen az ellentétes oldalakon.',
    },
    {
      lang: 'Nederlands',
      head: 'WAARSCHUWING',
      lead: 'Zware stalen platen kunnen ernstig letsel veroorzaken. Onjuist doorlassen kan het tafelblad kromtrekken.',
      must: 'ALTIJD met minimaal 2 personen monteren en volledige lasbescherming dragen.',
      sub: 'Om letsel en kromtrekken te voorkomen:',
      b1: 'Leg het bovenblad ondersteboven op een volledig vlakke ondergrond (≤ 0,5 mm).',
      b2: 'NOOIT direct volledig doorlassen — eerst symmetrisch hechten en diagonalen meten (D1 = D2).',
      b3: 'Las afwisselend korte rupsen van 30–40 mm aan tegenoverliggende zijden.',
    },
  ];

  // ==========================================================================
  // Three.js SolidWorks HLR ("Hidden Lines Removed") Offscreen Snapshot Engine
  // ==========================================================================
  function tracePrimitivesThree(shapeOrPath, prims) {
    if (!prims || prims.length === 0) return;
    let started = false;
    for (let i = 0; i < prims.length; i++) {
      const p = prims[i];
      if (p.type === 'LINE') {
        if (!started) {
          shapeOrPath.moveTo(p.x1, p.y1);
          started = true;
        } else {
          shapeOrPath.lineTo(p.x1, p.y1);
        }
        shapeOrPath.lineTo(p.x2, p.y2);
      } else if (p.type === 'ARC') {
        const sx = p.cx + p.r * Math.cos(p.startAngle);
        const sy = p.cy + p.r * Math.sin(p.startAngle);
        if (!started) {
          shapeOrPath.moveTo(sx, sy);
          started = true;
        }
        shapeOrPath.absarc(p.cx, p.cy, p.r, p.startAngle, p.endAngle, !p.ccw);
      }
    }
    shapeOrPath.closePath();
  }

  function buildHlrPartGeo(part, thickness) {
    const shape = new THREE.Shape();
    tracePrimitivesThree(shape, part.outer);

    for (let i = 0; i < (part.cutouts || []).length; i++) {
      const hp = new THREE.Path();
      tracePrimitivesThree(hp, part.cutouts[i]);
      shape.holes.push(hp);
    }

    const holes = part.holes || [];
    if (holes.length > 0) {
      const segs = holes.length > 320 ? 8 : 12;
      for (let i = 0; i < holes.length; i++) {
        const h = holes[i];
        const r = h.d / 2;
        const hp = new THREE.Path();
        for (let k = 0; k < segs; k++) {
          const ang = (k / segs) * Math.PI * 2;
          const px = h.x + Math.cos(ang) * r;
          const py = h.y + Math.sin(ang) * r;
          if (k === 0) hp.moveTo(px, py);
          else hp.lineTo(px, py);
        }
        hp.closePath();
        shape.holes.push(hp);
      }
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 5,
    });
    geo.translate(0, 0, -thickness / 2);
    return geo;
  }

  function buildRoundedRectPath(pathObj, hw, hd, r, ccw) {
    const rad = Math.max(0.3, Math.min(r, hw - 0.4, hd - 0.4));
    if (!ccw) {
      pathObj.moveTo(-hw + rad, -hd);
      pathObj.lineTo(hw - rad, -hd);
      pathObj.absarc(hw - rad, -hd + rad, rad, -Math.PI / 2, 0, false);
      pathObj.lineTo(hw, hd - rad);
      pathObj.absarc(hw - rad, hd - rad, rad, 0, Math.PI / 2, false);
      pathObj.lineTo(-hw + rad, hd);
      pathObj.absarc(-hw + rad, hd - rad, rad, Math.PI / 2, Math.PI, false);
      pathObj.lineTo(-hw, -hd + rad);
      pathObj.absarc(-hw + rad, -hd + rad, rad, Math.PI, Math.PI * 1.5, false);
    } else {
      pathObj.moveTo(-hw + rad, -hd);
      pathObj.absarc(-hw + rad, -hd + rad, rad, Math.PI * 1.5, Math.PI, true);
      pathObj.lineTo(-hw, hd - rad);
      pathObj.absarc(-hw + rad, hd - rad, rad, Math.PI, Math.PI / 2, true);
      pathObj.lineTo(hw - rad, hd);
      pathObj.absarc(hw - rad, hd - rad, rad, Math.PI / 2, 0, true);
      pathObj.lineTo(hw, -hd + rad);
      pathObj.absarc(hw - rad, -hd + rad, rad, 0, -Math.PI / 2, true);
    }
    pathObj.closePath();
  }

  /**
   * Creates a disposable SolidWorks HLR offscreen renderer for a specific `model`.
   * Renders true orthographic hidden-lines-removed line art of ANY subset of parts,
   * optionally inverted (upside-down assembly) with active-part insertion offsets!
   */
  function createHlrStudio(model) {
    if (typeof global.THREE === 'undefined') return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
      renderer.setPixelRatio(1);
      renderer.setClearColor(0xffffff, 1);
    } catch (e) {
      return null;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // True SolidWorks HLR Materials: pure white solid occluders + crisp black edge lines
    // PolygonOffset pushes solid fill slightly behind depth of edge lines so zero z-fighting!
    const matWhiteOcc = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    const matActiveOcc = new THREE.MeshBasicMaterial({
      color: 0xe6ecf2, // Subtle technical light-gray tint on newly inserted part(s)
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    const matEdgeNormal = new THREE.LineBasicMaterial({ color: 0x111111 });
    const matEdgeActive = new THREE.LineBasicMaterial({ color: 0x000000 });

    const d = model.dims;
    const { L, W, H, t, ribTotalH, enableLegs, tableWorkHeight, footHardwareH, legTubeW, legTubeD, legTubeWall, legTubeOuterRadius, legTubeCutLength, legFootType } = d;
    const { longRibYs, shortRibXs } = model.ribPositions || { longRibYs: [], shortRibXs: [] };
    const baseY = enableLegs ? (tableWorkHeight - H) : 0;

    // Cache ExtrudeGeometry + EdgesGeometry once per part ID
    const geoMap = {};
    const edgeGeoMap = {};
    const allDisposables = [];

    for (const part of model.parts) {
      if (part.isAccessory) continue;
      const g = buildHlrPartGeo(part, t);
      const eg = new THREE.EdgesGeometry(g, 24);
      geoMap[part.id] = g;
      edgeGeoMap[part.id] = eg;
      allDisposables.push(g, eg);
    }

    // Hollow Square Tube Geometry (exact W×D×wall + crisp SolidWorks HLR vertical corner lines!)
    let tubeGeo = null, tubeEdgeGeo = null;
    if (enableLegs && legTubeCutLength > 0) {
      const tShape = new THREE.Shape();
      const htw = legTubeW / 2, htd = legTubeD / 2;
      const rOut = Math.max(0.5, Math.min(legTubeOuterRadius != null ? legTubeOuterRadius : legTubeWall * 2, Math.min(htw, htd) * 0.85));
      buildRoundedRectPath(tShape, htw, htd, rOut, false);
      const inW = legTubeW - 2 * legTubeWall;
      const inD = legTubeD - 2 * legTubeWall;
      if (inW > 4 && inD > 4) {
        const hPath = new THREE.Path();
        buildRoundedRectPath(hPath, inW / 2, inD / 2, Math.max(0.4, rOut - legTubeWall), true);
        tShape.holes.push(hPath);
      }
      // curveSegments: 2 gives crisp 45° chamfered corner tangent edges (> 14° threshold) so ALL vertical tube edges render razor-sharp black in HLR!
      tubeGeo = new THREE.ExtrudeGeometry(tShape, { depth: legTubeCutLength, bevelEnabled: false, curveSegments: 2 });
      tubeGeo.translate(0, 0, -legTubeCutLength / 2);
      tubeEdgeGeo = new THREE.EdgesGeometry(tubeGeo, 14);
      allDisposables.push(tubeGeo, tubeEdgeGeo);
    }

    // Crisp SolidWorks HLR Foot, Threaded Stem & Wheel geometries (octagonal/10-sided with 14° edge threshold so vertical silhouette edges are ALWAYS visible!)
    const cylFootPadGeo = new THREE.CylinderGeometry(34, 38, 12, 12);
    const cylFootPadEdge = new THREE.EdgesGeometry(cylFootPadGeo, 14);
    const cylStemGeo = new THREE.CylinderGeometry(11, 11, Math.max(20, (footHardwareH || 65) - 10), 8);
    const cylStemEdge = new THREE.EdgesGeometry(cylStemGeo, 14);
    const wheelR = Math.max(24, Math.min(55, ((d.castorHeight || 135) - 35) / 2));
    const cylWheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, Math.round(wheelR * 0.72), 14);
    cylWheelGeo.rotateZ(Math.PI / 2);
    const cylWheelEdge = new THREE.EdgesGeometry(cylWheelGeo, 14);
    // Inverted-hull black silhouette material for smooth cylindrical parts (guarantees bold black outer profile at any angle!)
    const matSilBlack = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
    allDisposables.push(cylFootPadGeo, cylFootPadEdge, cylStemGeo, cylStemEdge, cylWheelGeo, cylWheelEdge, matSilBlack);

    // Precompute every part instance in exact world coordinates (identical to view3d.js!)
    const instances = []; // { group, mesh, edges, role, basePos: Vector3, dirOut: Vector3 }
    const pushMesh = (geo, edgeGeo, role, rx, ry, pos, dirOut, addSilhouette) => {
      if (!geo || !edgeGeo) return;
      const mesh = new THREE.Mesh(geo, matWhiteOcc);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.set(rx, ry, 0);
      mesh.position.copy(pos);
      const edges = new THREE.LineSegments(edgeGeo, matEdgeNormal);
      mesh.add(edges);
      if (addSilhouette) {
        const sil = new THREE.Mesh(geo, matSilBlack);
        if (Array.isArray(addSilhouette)) sil.scale.set(addSilhouette[0], addSilhouette[1], addSilhouette[2]);
        else sil.scale.set(1.06, 1.02, 1.06);
        mesh.add(sil);
      }
      rootGroup.add(mesh);
      instances.push({ obj: mesh, mesh, edges, role, basePos: pos.clone(), dirOut: (dirOut || new THREE.Vector3(0, -1, 0)).clone() });
    };

    // 1. Top Plate (single OR T-lock modular tiles)
    const topParts = model.parts.filter(p => p.id === 'top' || p.sliceGroup === 'top');
    for (const tp of topParts) {
      const off = tp.sliceOffset || { x: 0, y: 0 };
      const outDir = topParts.length > 1
        ? new THREE.Vector3(off.x, 0, -off.y).normalize()
        : new THREE.Vector3(0, 1, 0);
      pushMesh(geoMap[tp.id], edgeGeoMap[tp.id], 'top', -Math.PI / 2, 0, new THREE.Vector3(off.x, baseY + H - t / 2, -off.y), outDir);
    }

    // 2. Long Skirts (single OR T-lock sliced along X)
    const longParts = model.parts.filter(p => p.id === 'long' || p.sliceGroup === 'long');
    for (const lp of longParts) {
      const off = lp.sliceOffset || { x: 0, y: 0 };
      pushMesh(geoMap[lp.id], edgeGeoMap[lp.id], 'long', 0, 0, new THREE.Vector3(off.x, baseY + H / 2, W / 2 - t / 2), new THREE.Vector3(0, 0, 1));
      pushMesh(geoMap[lp.id], edgeGeoMap[lp.id], 'long', 0, 0, new THREE.Vector3(off.x, baseY + H / 2, -(W / 2 - t / 2)), new THREE.Vector3(0, 0, -1));
    }

    // 3. Short Skirts (single OR T-lock sliced along Y; ry=+90° maps local +x -> world -z)
    const shortParts = model.parts.filter(p => p.id === 'short' || p.sliceGroup === 'short');
    for (const sp of shortParts) {
      const off = sp.sliceOffset || { x: 0, y: 0 };
      pushMesh(geoMap[sp.id], edgeGeoMap[sp.id], 'short', 0, Math.PI / 2, new THREE.Vector3(L / 2 - t / 2, baseY + H / 2, -off.x), new THREE.Vector3(1, 0, 0));
      pushMesh(geoMap[sp.id], edgeGeoMap[sp.id], 'short', 0, Math.PI / 2, new THREE.Vector3(-(L / 2 - t / 2), baseY + H / 2, -off.x), new THREE.Vector3(-1, 0, 0));
    }

    // 4. Long Ribs (single OR T-lock sliced along X)
    const ribCenterY = baseY + t + ribTotalH / 2;
    const longRibParts = model.parts.filter(p => p.id === 'long_rib' || p.sliceGroup === 'long_rib');
    for (const lrp of longRibParts) {
      const off = lrp.sliceOffset || { x: 0, y: 0 };
      for (const ry of longRibYs) {
        pushMesh(geoMap[lrp.id], edgeGeoMap[lrp.id], 'long_rib', 0, 0, new THREE.Vector3(off.x, ribCenterY, -ry), new THREE.Vector3(0, -1, 0));
      }
    }

    // 5. Short Ribs (single OR T-lock sliced along Y)
    const shortRibParts = model.parts.filter(p => p.id === 'short_rib' || p.sliceGroup === 'short_rib');
    for (const srp of shortRibParts) {
      const off = srp.sliceOffset || { x: 0, y: 0 };
      for (const rx of shortRibXs) {
        pushMesh(geoMap[srp.id], edgeGeoMap[srp.id], 'short_rib', 0, Math.PI / 2, new THREE.Vector3(rx, ribCenterY, -off.x), new THREE.Vector3(0, -1, 0));
      }
    }

    // 6, 7, 8. Leg Boxes
    const legPos = model.legPositions || {};
    const legY = baseY + (legPos.legPlateZCenter || (t / 2));
    const boxCenterY = baseY + (legPos.legBoxH || (H - t)) / 2;
    const cxOff = legPos.cornerLegX || 0;
    const czOff = legPos.cornerLegY || 0;
    const sideWallX = legPos.cornerSideWallX || 0;
    const bridgeZ = legPos.legBoxBridgeY || 0;
    const midXs = Array.isArray(legPos.midLegXs) ? legPos.midLegXs : [];
    const midYs = Array.isArray(legPos.midLegYs) ? legPos.midLegYs : [];
    const lpSize = d.legPlateSize || 160;
    const midSideOff = lpSize / 2 + t / 2;
    const allLegCenters = [[-cxOff, czOff], [cxOff, czOff], [cxOff, -czOff], [-cxOff, -czOff]];
    for (const mx of midXs) {
      allLegCenters.push([mx, czOff], [mx, -czOff]);
    }
    for (const my of midYs) {
      allLegCenters.push([cxOff, -my], [-cxOff, -my]);
    }
    for (const mx of midXs) {
      for (const my of midYs) {
        allLegCenters.push([mx, -my]);
      }
    }

    if (geoMap.leg_plate) {
      for (const [lx, lz] of allLegCenters) {
        pushMesh(geoMap.leg_plate, edgeGeoMap.leg_plate, 'leg_box', -Math.PI / 2, 0, new THREE.Vector3(lx, legY, lz), new THREE.Vector3(0, -1, 0));
      }
    }
    const sideWallPart = model.parts.find(p => p.id === 'leg_box_side');
    if (geoMap.leg_box_side && sideWallPart) {
      const sideBodyLen = sideWallPart.bodyLen || (lpSize + t);
      const sideCenterZ = W / 2 - t - sideBodyLen / 2;
      const sideCenterX = L / 2 - t - sideBodyLen / 2;
      const sideInsts = [[-sideWallX, 1], [sideWallX, 1], [sideWallX, -1], [-sideWallX, -1]];
      for (const mx of midXs) {
        sideInsts.push([mx - midSideOff, 1], [mx + midSideOff, 1], [mx - midSideOff, -1], [mx + midSideOff, -1]);
      }
      for (const [wx, fb] of sideInsts) {
        pushMesh(geoMap.leg_box_side, edgeGeoMap.leg_box_side, 'leg_box', 0, fb > 0 ? Math.PI / 2 : -Math.PI / 2, new THREE.Vector3(wx, boxCenterY, fb * sideCenterZ), new THREE.Vector3(0, -1, 0));
      }
      for (const my of midYs) {
        for (const lr of [-1, 1]) {
          const rotY = lr > 0 ? Math.PI : 0;
          pushMesh(geoMap.leg_box_side, edgeGeoMap.leg_box_side, 'leg_box', 0, rotY, new THREE.Vector3(lr * sideCenterX, boxCenterY, -my - midSideOff), new THREE.Vector3(0, -1, 0));
          pushMesh(geoMap.leg_box_side, edgeGeoMap.leg_box_side, 'leg_box', 0, rotY, new THREE.Vector3(lr * sideCenterX, boxCenterY, -my + midSideOff), new THREE.Vector3(0, -1, 0));
        }
      }
    }
    if (geoMap.leg_box_inner && midXs.length > 0 && midYs.length > 0) {
      for (const mx of midXs) {
        for (const my of midYs) {
          pushMesh(geoMap.leg_box_inner, edgeGeoMap.leg_box_inner, 'leg_box', 0, Math.PI / 2, new THREE.Vector3(mx - midSideOff, boxCenterY, -my), new THREE.Vector3(0, -1, 0));
          pushMesh(geoMap.leg_box_inner, edgeGeoMap.leg_box_inner, 'leg_box', 0, Math.PI / 2, new THREE.Vector3(mx + midSideOff, boxCenterY, -my), new THREE.Vector3(0, -1, 0));
        }
      }
    }
    if (geoMap.leg_box_bridge) {
      const bridgeInsts = [[-cxOff, bridgeZ], [cxOff, bridgeZ], [cxOff, -bridgeZ], [-cxOff, -bridgeZ]];
      for (const mx of midXs) {
        bridgeInsts.push([mx, bridgeZ], [mx, -bridgeZ]);
        for (const my of midYs) {
          bridgeInsts.push([mx, -my - midSideOff], [mx, -my + midSideOff]);
        }
      }
      for (const [bx, bz] of bridgeInsts) {
        pushMesh(geoMap.leg_box_bridge, edgeGeoMap.leg_box_bridge, 'leg_box', 0, 0, new THREE.Vector3(bx, boxCenterY, bz), new THREE.Vector3(0, -1, 0));
      }
      for (const my of midYs) {
        for (const lr of [-1, 1]) {
          pushMesh(geoMap.leg_box_bridge, edgeGeoMap.leg_box_bridge, 'leg_box', 0, Math.PI / 2, new THREE.Vector3(lr * sideWallX, boxCenterY, -my), new THREE.Vector3(0, -1, 0));
        }
      }
    }

    // 9. Square Tube Legs + End Caps + Corner Castor Brackets + Clean HLR Feet/Castors
    if (enableLegs && tubeGeo) {
      const tubeCenterY = footHardwareH + t + legTubeCutLength / 2;
      const footPlateY = footHardwareH + t / 2;
      const castorBracketPart = model.parts.find(p => p.id === 'castor_bracket');
      const castorGussetPart = model.parts.find(p => p.id === 'castor_gusset');

      for (let legIdx = 0; legIdx < allLegCenters.length; legIdx++) {
        const [lx, lz] = allLegCenters[legIdx];
        const isCorner = legIdx < 4;
        pushMesh(tubeGeo, tubeEdgeGeo, 'leg_tube', -Math.PI / 2, 0, new THREE.Vector3(lx, tubeCenterY, lz), new THREE.Vector3(0, -1, 0), false);

        if (geoMap.leg_foot_plate) {
          pushMesh(geoMap.leg_foot_plate, edgeGeoMap.leg_foot_plate, 'leg_cap', -Math.PI / 2, 0, new THREE.Vector3(lx, footPlateY, lz), new THREE.Vector3(0, -1, 0));
        }

        // Clean HLR Leveling Foot / Castor on upright views (with axis-matched crisp black outer silhouette)
        if (legFootType === 'castor') {
          pushMesh(cylWheelGeo, cylWheelEdge, 'foot_hw', 0, 0, new THREE.Vector3(lx, wheelR, lz), new THREE.Vector3(0, -1, 0), [1.02, 1.06, 1.06]);
          pushMesh(cylStemGeo, cylStemEdge, 'foot_hw', 0, 0, new THREE.Vector3(lx, wheelR * 2 + 10, lz), new THREE.Vector3(0, -1, 0), [1.08, 1.01, 1.08]);
        } else {
          pushMesh(cylFootPadGeo, cylFootPadEdge, 'foot_hw', 0, 0, new THREE.Vector3(lx, 6, lz), new THREE.Vector3(0, -1, 0), [1.05, 1.04, 1.05]);
          pushMesh(cylStemGeo, cylStemEdge, 'foot_hw', 0, 0, new THREE.Vector3(lx, 12 + Math.max(20, footHardwareH - 10) / 2, lz), new THREE.Vector3(0, -1, 0), [1.08, 1.01, 1.08]);
        }

        // Corner Side Castor Brackets & Gussets (combo mode)
        if (legFootType === 'combo' && isCorner) {
          const dirX = lx > 0 ? -1 : 1;
          const brkRotY = Math.atan2(0, dirX);
          const tubeHalfFace = legTubeW / 2;
          const brkLen = castorBracketPart ? (castorBracketPart.bodyLen || 115) : 115;
          const stemOff = castorBracketPart ? (castorBracketPart.stemOffsetFromTube || 78) : 78;
          const gBodyHMax = castorGussetPart ? (castorGussetPart.bodyH || (castorGussetPart.height - t)) : 85;
          const brkY = (d.castorBracketSlotX > 0)
            ? (footHardwareH + t + d.castorBracketSlotX)
            : Math.min(baseY - gBodyHMax - 12, (d.castorHeight || 135) + 25);
          const bx = lx + dirX * (tubeHalfFace + brkLen / 2);

          if (geoMap.castor_bracket) {
            pushMesh(geoMap.castor_bracket, edgeGeoMap.castor_bracket, 'leg_cap', -Math.PI / 2, brkRotY, new THREE.Vector3(bx, brkY, lz), new THREE.Vector3(dirX, 0, 0));
          }
          if (geoMap.castor_gusset && castorGussetPart) {
            const gLen = castorGussetPart.bodyLen || 90;
            const gBodyH = castorGussetPart.bodyH || (castorGussetPart.height - t);
            const sideOff = (castorBracketPart && castorBracketPart.gussetSideOff) ? castorBracketPart.gussetSideOff : Math.max(14, legTubeD / 2 - t / 2 - 6);
            for (const sSide of [-1, 1]) {
              pushMesh(geoMap.castor_gusset, edgeGeoMap.castor_gusset, 'leg_cap', 0, brkRotY, new THREE.Vector3(lx + dirX * (tubeHalfFace + gLen / 2), brkY + t / 2 + gBodyH / 2, lz + dirX * sSide * sideOff), new THREE.Vector3(dirX, 0, 0));
            }
          }
          // Side castor wheel on upright cover/final views
          pushMesh(cylWheelGeo, cylWheelEdge, 'foot_hw', 0, 0, new THREE.Vector3(lx + dirX * (tubeHalfFace + stemOff), wheelR + 20, lz), new THREE.Vector3(0, -1, 0), [1.02, 1.06, 1.06]);
        }
      }
    }

    /**
     * Render one crisp SolidWorks HLR view onto a returned HTMLCanvasElement
     * PLUS returns projected 2D insertion arrow vectors & key table coordinates!
     */
    function renderShot(opts) {
      const w = opts.width || HLR_W;
      const h = opts.height || HLR_H;
      renderer.setSize(w, h, false);

      const visSet = new Set(opts.visibleRoles || []);
      const actSet = new Set(opts.activeRoles || []);
      const offsetDist = Number(opts.activeOffsetMm) || 0;
      const upsideDown = !!opts.upsideDown;

      rootGroup.rotation.set(0, 0, upsideDown ? Math.PI : 0);
      rootGroup.position.set(0, 0, 0);

      const activePairs = []; // { fromWorld, toWorld }
      for (const inst of instances) {
        const isVis = visSet.has(inst.role);
        inst.obj.visible = isVis;
        if (!isVis) continue;
        const isAct = actSet.has(inst.role);
        inst.mesh.material = isAct ? matActiveOcc : matWhiteOcc;
        inst.edges.material = isAct ? matEdgeActive : matEdgeNormal;

        if (isAct && offsetDist > 0) {
          const shifted = inst.basePos.clone().addScaledVector(inst.dirOut, offsetDist);
          inst.obj.position.copy(shifted);
          activePairs.push({ fromLocal: shifted, toLocal: inst.basePos.clone(), role: inst.role });
        } else {
          inst.obj.position.copy(inst.basePos);
        }
      }

      rootGroup.updateMatrixWorld(true);

      // Compute exact world bounding box of visible meshes
      const box = new THREE.Box3();
      for (const inst of instances) {
        if (!inst.obj.visible) continue;
        box.expandByObject(inst.obj);
      }
      if (box.isEmpty()) {
        box.set(new THREE.Vector3(-L / 2, 0, -W / 2), new THREE.Vector3(L / 2, H, W / 2));
      }
      const center = new THREE.Vector3();
      box.getCenter(center);

      // True CAD Orthographic Isometric Camera
      const camDir = (opts.camDir || new THREE.Vector3(0.82, 0.56, 0.94)).clone().normalize();
      const diag = Math.max(400, box.min.distanceTo(box.max));
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, diag * 20);
      cam.position.copy(center).addScaledVector(camDir, diag * 4);
      cam.up.set(0, 1, 0);
      cam.lookAt(center);
      cam.updateMatrixWorld(true);

      // Fit orthographic frustum tightly around all 8 corners of `box` in camera space
      const corners = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.min.x, box.min.y, box.max.z),
        new THREE.Vector3(box.min.x, box.max.y, box.min.z),
        new THREE.Vector3(box.min.x, box.max.y, box.max.z),
        new THREE.Vector3(box.max.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
        new THREE.Vector3(box.max.x, box.max.y, box.min.z),
        new THREE.Vector3(box.max.x, box.max.y, box.max.z),
      ];
      const invCam = new THREE.Matrix4().copy(cam.matrixWorld).invert();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const pt of corners) {
        const cp = pt.clone().applyMatrix4(invCam);
        if (cp.x < minX) minX = cp.x;
        if (cp.x > maxX) maxX = cp.x;
        if (cp.y < minY) minY = cp.y;
        if (cp.y > maxY) maxY = cp.y;
      }
      const pad = opts.padFactor || 1.24;
      let spanX = Math.max(100, (maxX - minX) * pad);
      let spanY = Math.max(100, (maxY - minY) * pad);
      const aspect = w / h;
      if (spanX / spanY > aspect) {
        spanY = spanX / aspect;
      } else {
        spanX = spanY * aspect;
      }
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      cam.left = midX - spanX / 2;
      cam.right = midX + spanX / 2;
      cam.top = midY + spanY / 2;
      cam.bottom = midY - spanY / 2;
      cam.updateProjectionMatrix();

      renderer.render(scene, cam);

      // Copy WebGL frame onto a 2D canvas so we can layer crisp technical vector arrows/callouts!
      const outCanvas = document.createElement('canvas');
      outCanvas.width = w;
      outCanvas.height = h;
      const ctx = outCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(renderer.domElement, 0, 0);

      // Helper to project any local-space table point (before upsideDown flip) to 2D canvas px
      const projectLocal = (vec3) => {
        const wp = vec3.clone().applyMatrix4(rootGroup.matrixWorld);
        const ndc = wp.project(cam);
        return {
          x: (ndc.x * 0.5 + 0.5) * w,
          y: (-ndc.y * 0.5 + 0.5) * h,
        };
      };

      // Project insertion arrows for active exploded parts (select up to 4 clean non-overlapping arrows)
      const projectedArrows = [];
      if (activePairs.length > 0) {
        const stride = Math.max(1, Math.floor(activePairs.length / 4));
        for (let i = 0; i < activePairs.length && projectedArrows.length < 4; i += stride) {
          const ap = activePairs[i];
          const p0 = projectLocal(ap.fromLocal);
          const p1 = projectLocal(ap.toLocal);
          if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 22) {
            projectedArrows.push({ x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y });
          }
        }
      }

      return { canvas: outCanvas, projectLocal, projectedArrows };
    }

    /**
     * Render a single selected Clamping Tool / Accessory in crisp SolidWorks HLR 3D
     * (assembled or partially exploded so the client sees exactly how its pieces lock together!)
     */
    function renderAccessoryToolShot(toolEntry, explodeFactor, w, h) {
      const tw = w || 420;
      const th = h || 340;
      renderer.setSize(tw, th, false);

      const toolScene = new THREE.Scene();
      toolScene.background = new THREE.Color(0xffffff);
      const toolGroup = new THREE.Group();
      toolScene.add(toolGroup);

      const localDisposables = [];
      const subGeoCache = {};
      const subEdgeCache = {};
      for (const sp of (toolEntry.subParts || [])) {
        const g = buildHlrPartGeo(sp, t);
        const eg = new THREE.EdgesGeometry(g, 20);
        subGeoCache[sp.subId] = g;
        subEdgeCache[sp.subId] = eg;
        localDisposables.push(g, eg);
      }

      const expF = Number(explodeFactor) || 0;
      for (const piece of (toolEntry.assembly3D || [])) {
        const g = subGeoCache[piece.subId];
        const eg = subEdgeCache[piece.subId];
        if (!g || !eg) continue;
        const m = new THREE.Mesh(g, expF > 0.01 ? matActiveOcc : matWhiteOcc);
        m.rotation.order = 'YXZ';
        if (typeof piece.rotY === 'number') {
          m.rotation.set(0, piece.rotY, 0);
        } else if (piece.orient === 'flat') {
          m.rotation.set(-Math.PI / 2, 0, 0);
        } else if (piece.orient === 'wallYZ') {
          m.rotation.set(0, Math.PI / 2, 0);
        } else {
          m.rotation.set(0, 0, 0);
        }
        const ex = piece.explode || [0, 0, 0];
        m.position.set(
          (piece.pos[0] || 0) + ex[0] * expF,
          (piece.pos[2] || 0) + ex[2] * expF,
          -(piece.pos[1] || 0) - ex[1] * expF
        );
        m.add(new THREE.LineSegments(eg, matEdgeActive));
        toolGroup.add(m);
      }

      toolGroup.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(toolGroup);
      if (box.isEmpty()) {
        box.set(new THREE.Vector3(-80, 0, -80), new THREE.Vector3(80, 120, 80));
      }
      const center = new THREE.Vector3();
      box.getCenter(center);

      const diag = Math.max(80, box.min.distanceTo(box.max));
      const camDir = new THREE.Vector3(0.84, 0.56, 0.94).normalize();
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, diag * 20);
      cam.position.copy(center).addScaledVector(camDir, diag * 4);
      cam.up.set(0, 1, 0);
      cam.lookAt(center);
      cam.updateMatrixWorld(true);

      const corners = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.min.x, box.min.y, box.max.z),
        new THREE.Vector3(box.min.x, box.max.y, box.min.z),
        new THREE.Vector3(box.min.x, box.max.y, box.max.z),
        new THREE.Vector3(box.max.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
        new THREE.Vector3(box.max.x, box.max.y, box.min.z),
        new THREE.Vector3(box.max.x, box.max.y, box.max.z),
      ];
      const invCam = new THREE.Matrix4().copy(cam.matrixWorld).invert();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const pt of corners) {
        const cp = pt.clone().applyMatrix4(invCam);
        if (cp.x < minX) minX = cp.x;
        if (cp.x > maxX) maxX = cp.x;
        if (cp.y < minY) minY = cp.y;
        if (cp.y > maxY) maxY = cp.y;
      }
      let spanX = Math.max(40, (maxX - minX) * 1.24);
      let spanY = Math.max(40, (maxY - minY) * 1.24);
      const aspect = tw / th;
      if (spanX / spanY > aspect) spanY = spanX / aspect;
      else spanX = spanY * aspect;
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;
      cam.left = midX - spanX / 2;
      cam.right = midX + spanX / 2;
      cam.top = midY + spanY / 2;
      cam.bottom = midY - spanY / 2;
      cam.updateProjectionMatrix();

      renderer.render(toolScene, cam);

      const outCanvas = document.createElement('canvas');
      outCanvas.width = tw;
      outCanvas.height = th;
      const ctx = outCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, tw, th);
      ctx.drawImage(renderer.domElement, 0, 0);

      for (const ld of localDisposables) {
        if (ld && typeof ld.dispose === 'function') ld.dispose();
      }
      return outCanvas;
    }

    function dispose() {
      for (const item of allDisposables) {
        if (item && typeof item.dispose === 'function') item.dispose();
      }
      matWhiteOcc.dispose();
      matActiveOcc.dispose();
      matEdgeNormal.dispose();
      matEdgeActive.dispose();
      renderer.dispose();
    }

    return { renderShot, renderAccessoryToolShot, dispose, baseY };
  }

  // ==========================================================================
  // 2D Canvas Technical Drawing Helpers (Arrows, Zoom Circles, Part Contours)
  // ==========================================================================
  function drawBoldArrow(ctx, x1, y1, x2, y2, headLen) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 10) return;
    const ux = dx / len, uy = dy / len;
    const hl = headLen || 24;
    const hw = hl * 0.58;
    // White halo stroke underneath so arrow pops cleanly over any black line!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - ux * (hl * 0.7), y2 - uy * (hl * 0.7));
    ctx.stroke();

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - ux * (hl * 0.72), y2 - uy * (hl * 0.72));
    ctx.stroke();

    // Solid black arrowhead with white outline
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * hl - uy * hw, y2 - uy * hl + ux * hw);
    ctx.lineTo(x2 - ux * hl + uy * hw, y2 - uy * hl - ux * hw);
    ctx.closePath();
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function drawCurvedFlipArrow(ctx, cx, cy, r) {
    ctx.save();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.92, false);
    ctx.stroke();
    // Arrowhead at end of arc
    const ax = cx + Math.cos(Math.PI * 1.92) * r;
    const ay = cy + Math.sin(Math.PI * 1.92) * r;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(ax + 6, ay + 14);
    ctx.lineTo(ax - 12, ay - 2);
    ctx.lineTo(ax + 12, ay - 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawZoomCircle(ctx, cx, cy, r, drawContentFn) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawContentFn(ctx, cx, cy, r);
    ctx.restore();
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width <= maxW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  /** Draw actual 2D CAD primitives (outer + cutouts + holes) of a part cleanly inside a box */
  function drawRealPartOrtho2D(ctx, part, bx, by, bw, bh) {
    const prims = part.outer || [];
    if (prims.length === 0) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of prims) {
      if (p.type === 'LINE') {
        minX = Math.min(minX, p.x1, p.x2); maxX = Math.max(maxX, p.x1, p.x2);
        minY = Math.min(minY, p.y1, p.y2); maxY = Math.max(maxY, p.y1, p.y2);
      } else if (p.type === 'ARC') {
        minX = Math.min(minX, p.cx - p.r); maxX = Math.max(maxX, p.cx + p.r);
        minY = Math.min(minY, p.cy - p.r); maxY = Math.max(maxY, p.cy + p.r);
      }
    }
    const pw = Math.max(1, maxX - minX);
    const ph = Math.max(1, maxY - minY);
    const pad = 12;
    const sc = Math.min((bw - pad * 2) / pw, (bh - pad * 2) / ph);
    const ox = bx + (bw - pw * sc) / 2 - minX * sc;
    const oy = by + (bh - ph * sc) / 2 + maxY * sc;

    const tx = (x) => ox + x * sc;
    const ty = (y) => oy - y * sc;

    const traceLoop = (arr) => {
      ctx.beginPath();
      let started = false;
      for (const p of arr) {
        if (p.type === 'LINE') {
          if (!started) { ctx.moveTo(tx(p.x1), ty(p.y1)); started = true; }
          else ctx.lineTo(tx(p.x1), ty(p.y1));
          ctx.lineTo(tx(p.x2), ty(p.y2));
        } else if (p.type === 'ARC') {
          const sx = p.cx + p.r * Math.cos(p.startAngle);
          const sy = p.cy + p.r * Math.sin(p.startAngle);
          if (!started) { ctx.moveTo(tx(sx), ty(sy)); started = true; }
          ctx.arc(tx(p.cx), ty(p.cy), p.r * sc, -p.startAngle, -p.endAngle, !!p.ccw);
        }
      }
      ctx.closePath();
    };

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2.4;
    traceLoop(prims);
    ctx.fill();
    ctx.stroke();

    ctx.lineWidth = 1.6;
    for (const cut of (part.cutouts || [])) {
      traceLoop(cut);
      ctx.stroke();
    }

    // Draw holes (stride slightly only if >450 holes so thumbnail stays crisp, never black smudge)
    const holes = part.holes || [];
    const holeStride = holes.length > 450 ? 2 : 1;
    ctx.lineWidth = 1.0;
    for (let i = 0; i < holes.length; i += holeStride) {
      const h = holes[i];
      const rPx = Math.max(1.2, (h.d / 2) * sc);
      ctx.beginPath();
      ctx.arc(tx(h.x), ty(h.y), rPx, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPageFooter(ctx, pageNum, quoteId) {
    const isEven = (pageNum % 2 === 0);
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.textBaseline = 'alphabetic';
    if (isEven) {
      ctx.textAlign = 'left';
      ctx.fillText(String(pageNum), 86, PAGE_PX_H - 54);
      ctx.textAlign = 'right';
      ctx.fillText(String(quoteId || 'DALMAFENCE'), PAGE_PX_W - 86, PAGE_PX_H - 54);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(String(quoteId || 'DALMAFENCE'), 86, PAGE_PX_H - 54);
      ctx.textAlign = 'right';
      ctx.fillText(String(pageNum), PAGE_PX_W - 86, PAGE_PX_H - 54);
    }
    ctx.restore();
  }

  // ==========================================================================
  // Compose Every A4 Page (Pure B&W Technical Manual Quality)
  // ==========================================================================
  function makeBlankA4Canvas() {
    const c = document.createElement('canvas');
    c.width = PAGE_PX_W;
    c.height = PAGE_PX_H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_PX_W, PAGE_PX_H);
    return { canvas: c, ctx };
  }

  /** PAGE 1: Minimalist Cover with REAL Configured Table in Upright SolidWorks HLR */
  function composeCoverPage(model, clientInfo, quoteId, studio) {
    const { canvas, ctx } = makeBlankA4Canvas();
    const d = model.dims;
    const cfg = model.cfg;

    // Giant Bold Title Top-Left
    ctx.fillStyle = '#000000';
    ctx.font = '900 110px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`WELDPRO ${d.L}×${d.W}`, 86, 200);

    ctx.font = '700 30px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#222222';
    const legStr = d.enableLegs ? `   •   ${d.totalLegsCount}× ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (H=${d.tableWorkHeight} mm)` : '';
    ctx.fillText(`t = ${d.t} mm   •   Sys ${cfg.fixturePreset} (Ø${cfg.holeDiameter} / ${cfg.pitch} mm)   •   H = ${d.H} mm${legStr}`, 88, 254);

    // Real SolidWorks HLR Hero Render of THIS EXACT Table!
    if (studio) {
      const roles = ['top', 'long', 'short'];
      if (d.enableLegs) roles.push('leg_box', 'leg_tube', 'leg_cap', 'foot_hw');
      const shot = studio.renderShot({
        width: COVER_HLR_W,
        height: COVER_HLR_H,
        visibleRoles: roles,
        activeRoles: [],
        upsideDown: false,
        camDir: d.enableLegs ? new THREE.Vector3(0.86, 0.30, 0.96) : new THREE.Vector3(0.84, 0.44, 0.96),
        padFactor: 1.18,
      });
      ctx.drawImage(shot.canvas, (PAGE_PX_W - COVER_HLR_W) / 2, 410);
    }

    // Bottom Left: Client & Document Reference
    ctx.fillStyle = '#222222';
    ctx.font = '700 24px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    let by = PAGE_PX_H - 160;
    if (clientInfo && clientInfo.name) {
      ctx.fillText(String(clientInfo.name), 88, by);
      by += 34;
    }
    ctx.fillText(`${quoteId || 'DF-MANUAL'}   •   ${new Date().toLocaleDateString('hr-HR')}`, 88, by);
    ctx.font = '600 21px "Segoe UI", Arial, sans-serif';
    const accCnt = (model.accessories && model.accessories.totalToolCount) ? model.accessories.totalToolCount : 0;
    const accStr = accCnt > 0 ? `   •   Pribor / Alati: ${accCnt} kom` : '';
    ctx.fillText(`Neto čelik: ${model.metrics.totalWeightKg.toFixed(1)} kg   •   Rupa: ${model.metrics.totalHolesCount} kom${accStr}`, 88, by + 32);

    // Bottom Right: Monochrome DALMAFENCE Brand Stamp
    const bx = PAGE_PX_W - 410;
    const stampY = PAGE_PX_H - 220;
    ctx.fillStyle = '#000000';
    ctx.fillRect(bx, stampY, 324, 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DALMAFENCE', bx + 162, stampY + 50);

    ctx.fillStyle = '#000000';
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Precision Steel & Welding Tables', PAGE_PX_W - 86, stampY + 106);
    ctx.fillText('dalmafence.com', PAGE_PX_W - 86, stampY + 134);

    return canvas;
  }

  /** PAGE 2: 12-Language Safety & Anti-Warp Welding Warning Page */
  function composeWarningPage(quoteId) {
    const { canvas, ctx } = makeBlankA4Canvas();

    // Top 4 Bold Monochrome Warning Pictograms
    const drawIconBox = (x, y, w, h, fn) => {
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 4;
      fn(x, y, w, h);
      ctx.restore();
    };

    // 1. Warning Triangle
    drawIconBox(96, 78, 130, 114, (x, y, w, h) => {
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(x + w / 2 - 6, y + 36, 12, 42);
      ctx.beginPath(); ctx.arc(x + w / 2, y + 96, 7, 0, Math.PI * 2); ctx.fill();
    });

    // 2. Heavy Steel Lift (2+ Persons)
    drawIconBox(370, 78, 200, 114, (x, y, w, h) => {
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#000';
      ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2+ PERS.  kg', x + w / 2, y + 38);
      ctx.strokeRect(x + 34, y + 62, w - 68, 22);
      ctx.beginPath(); ctx.arc(x + 28, y + 54, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w - 28, y + 54, 10, 0, Math.PI * 2); ctx.stroke();
    });

    // 3. Welding PPE Helmet
    drawIconBox(730, 78, 170, 114, (x, y, w, h) => {
      ctx.strokeRect(x, y, w, h);
      ctx.beginPath();
      ctx.moveTo(x + 48, y + 26); ctx.quadraticCurveTo(x + w / 2, y + 8, x + w - 48, y + 26);
      ctx.lineTo(x + w - 42, y + 86); ctx.quadraticCurveTo(x + w / 2, y + 106, x + 42, y + 86);
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#000';
      ctx.fillRect(x + 56, y + 40, w - 112, 24);
    });

    // 4. NO Warping / NO Continuous Weld
    drawIconBox(1080, 78, 190, 114, (x, y, w, h) => {
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w / 2 - 36, y + h / 2 + 10); ctx.quadraticCurveTo(x + w / 2, y + h / 2 - 22, x + w / 2 + 36, y + h / 2 + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w / 2 - 38, y + h / 2 - 38); ctx.lineTo(x + w / 2 + 38, y + h / 2 + 38); ctx.stroke();
    });

    // Horizontal divider
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(86, 214); ctx.lineTo(PAGE_PX_W - 86, 214); ctx.stroke();

    // 3-Column 12-Language Grid (4 languages per column!)
    const colW = (PAGE_PX_W - 172 - 56) / 3;
    const colXs = [86, 86 + colW + 28, 86 + (colW + 28) * 2];
    const rowH = 408;

    WARNING_LANGS.forEach((w, idx) => {
      const col = Math.floor(idx / 4);
      const row = idx % 4;
      const x = colXs[col];
      let y = 250 + row * rowH;

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left';
      ctx.font = 'italic 700 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText(w.lang, x, y);
      y += 30;

      ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
      ctx.fillText(w.head, x, y);
      y += 26;

      ctx.font = '700 17.5px "Segoe UI", Arial, sans-serif';
      for (const ln of wrapLines(ctx, w.lead, colW)) { ctx.fillText(ln, x, y); y += 22; }
      y += 5;
      for (const ln of wrapLines(ctx, w.must, colW)) { ctx.fillText(ln, x, y); y += 22; }
      y += 6;
      for (const ln of wrapLines(ctx, w.sub, colW)) { ctx.fillText(ln, x, y); y += 21; }
      y += 4;

      ctx.font = '400 16.5px "Segoe UI", Arial, sans-serif';
      for (const bullet of [w.b1, w.b2, w.b3]) {
        const bLines = wrapLines(ctx, `– ${bullet}`, colW - 4);
        for (const ln of bLines) { ctx.fillText(ln, x + 2, y); y += 20; }
      }
    });

    drawPageFooter(ctx, 2, quoteId);
    return canvas;
  }

  /** PAGE 3: Pure B&W Workshop Pictogram Rules */
  function composePictogramPage(quoteId) {
    const { canvas, ctx } = makeBlankA4Canvas();

    const drawRoundBox = (x, y, w, h) => {
      ctx.save();
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#fff';
      ctx.lineWidth = 4;
      const r = 28;
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    // Panel 1: Required Workshop Tools
    drawRoundBox(86, 110, PAGE_PX_W - 172, 460);
    ctx.fillStyle = '#000';
    ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TOOLS / ALAT / WERKZEUG / ATTREZZI', 130, 174);

    const tools = [
      { title: 'MIG / TIG', sub: 'Welder / Aparat', draw: (cx, cy) => { ctx.strokeRect(cx - 56, cy - 36, 112, 74); ctx.strokeRect(cx - 42, cy - 22, 44, 24); ctx.beginPath(); ctx.arc(cx + 28, cy - 10, 11, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 28, cy + 20, 11, 0, Math.PI * 2); ctx.stroke(); } },
      { title: 'MALLET', sub: 'Gumeni čekić', draw: (cx, cy) => { ctx.fillStyle = '#000'; ctx.fillRect(cx - 44, cy - 52, 88, 36); ctx.strokeRect(cx - 10, cy - 16, 20, 82); } },
      { title: '90° + LEVEL', sub: 'Kutnik & Libela', draw: (cx, cy) => { ctx.beginPath(); ctx.moveTo(cx - 44, cy - 50); ctx.lineTo(cx - 44, cy + 50); ctx.lineTo(cx + 48, cy + 50); ctx.lineTo(cx + 48, cy + 30); ctx.lineTo(cx - 22, cy + 30); ctx.lineTo(cx - 22, cy - 50); ctx.closePath(); ctx.stroke(); ctx.font = '900 28px Arial'; ctx.textAlign = 'center'; ctx.fillText('90°', cx + 16, cy + 8); } },
      { title: '4× F-CLAMP', sub: 'Stege', draw: (cx, cy) => { ctx.strokeRect(cx - 26, cy - 56, 14, 114); ctx.strokeRect(cx - 26, cy - 56, 62, 16); ctx.strokeRect(cx - 26, cy + 4, 54, 16); ctx.beginPath(); ctx.moveTo(cx + 16, cy - 16); ctx.lineTo(cx + 16, cy + 54); ctx.stroke(); ctx.fillRect(cx + 6, cy + 42, 20, 22); } },
      { title: 'GRINDER', sub: 'Brusilica (Flap)', draw: (cx, cy) => { ctx.strokeRect(cx - 28, cy - 24, 88, 30); ctx.strokeRect(cx - 48, cy - 30, 26, 42); ctx.beginPath(); ctx.ellipse(cx - 34, cy + 30, 38, 12, 0, 0, Math.PI * 2); ctx.stroke(); } },
      { title: 'TAPE D1=D2', sub: 'Metar (±1 mm)', draw: (cx, cy) => { ctx.strokeRect(cx - 40, cy - 30, 72, 64); ctx.beginPath(); ctx.arc(cx - 4, cy + 2, 18, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + 32, cy + 26); ctx.lineTo(cx + 64, cy + 26); ctx.stroke(); } },
    ];
    tools.forEach((tl, i) => {
      const cx = 190 + i * 206;
      const cy = 328;
      ctx.save();
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#000';
      ctx.lineWidth = 4;
      tl.draw(cx, cy);
      ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tl.title, cx, cy + 124);
      ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText(tl.sub, cx, cy + 152);
      ctx.restore();
    });

    // Panel 2: DO / DON'T — 2+ Persons & Flat Level Reference Surface
    drawRoundBox(86, 630, PAGE_PX_W - 172, 460);
    // Left BAD
    ctx.save();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    ctx.strokeRect(160, 890, 380, 26);
    // Uneven floor bumps
    ctx.beginPath(); ctx.moveTo(190, 940); ctx.lineTo(215, 922); ctx.lineTo(240, 940); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(430, 940); ctx.lineTo(455, 922); ctx.lineTo(480, 940); ctx.stroke();
    // 1 person struggling
    ctx.beginPath(); ctx.arc(350, 740, 28, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(320, 774, 60, 110);
    // Big X
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(170, 700); ctx.lineTo(530, 970); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(530, 700); ctx.lineTo(170, 970); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = '900 26px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('1 PERSON / UNEVEN FLOOR', 350, 1044);
    ctx.restore();

    // Right GOOD
    ctx.save();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(820, 740, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(794, 772, 52, 114);
    ctx.beginPath(); ctx.arc(1180, 740, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(1154, 772, 52, 114);
    // Dead-flat beam supports + Top Plate + Spirit Level
    ctx.strokeRect(860, 886, 280, 24);
    ctx.strokeRect(884, 910, 34, 60);
    ctx.strokeRect(1082, 910, 34, 60);
    ctx.strokeRect(942, 846, 116, 26);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(1000, 859, 7, 0, Math.PI * 2); ctx.fill();
    ctx.font = '900 26px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('≤ 0.5 mm FLAT', 1000, 824);
    ctx.fillText('2+ PERSONS / LEVEL SUPPORTS', 1000, 1044);
    ctx.restore();

    // Panel 3: Anti-Warp Skip-Weld Rule + DALMAFENCE Support
    drawRoundBox(86, 1150, PAGE_PX_W - 172, 500);
    // Left: NO Full Seam (Warped plate)
    ctx.save();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(150, 1380); ctx.quadraticCurveTo(320, 1280, 490, 1380);
    ctx.lineTo(490, 1414); ctx.quadraticCurveTo(320, 1314, 150, 1414); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(160, 1250); ctx.lineTo(480, 1490); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(480, 1250); ctx.lineTo(160, 1490); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = '900 24px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('NO CONTINUOUS WELD', 320, 1560);
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('(Bez punih varova odjednom)', 320, 1594);
    ctx.restore();

    // Center: YES Balanced 30–40 mm Skip Weld
    ctx.save();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 4.5;
    ctx.strokeRect(556, 1370, 350, 34);
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(582, 1362); ctx.lineTo(646, 1362); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(700, 1362); ctx.lineTo(764, 1362); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(818, 1362); ctx.lineTo(882, 1362); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = '900 26px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('2', 614, 1338); ctx.fillText('1', 732, 1338); ctx.fillText('3', 850, 1338);
    ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText('30–40 mm SKIP WELD', 731, 1560);
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('1 → 2 → 3 (COOL / HLADI)', 731, 1594);
    ctx.restore();

    // Right: Contact DALMAFENCE
    ctx.save();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(954, 1190); ctx.lineTo(954, 1610); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#000';
    ctx.fillRect(1004, 1280, 276, 68);
    ctx.fillStyle = '#fff'; ctx.font = '900 32px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('DALMAFENCE', 1142, 1326);
    ctx.fillStyle = '#000'; ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText('?', 1142, 1244);
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('dalmafence@gmail.com', 1142, 1412);
    ctx.fillText('dalmafence.com', 1142, 1448);
    ctx.restore();

    drawPageFooter(ctx, 3, quoteId);
    return canvas;
  }

  /** PAGE 4: Dashed-Border Kit Parts Inventory drawn from ACTUAL CAD Part Outlines + Lengths & Qty */
  function composeKitInventoryPage(model, quoteId) {
    const { canvas, ctx } = makeBlankA4Canvas();
    const d = model.dims;

    // Signature Dashed Frame
    ctx.save();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 10, 4, 10]);
    ctx.strokeRect(76, 76, PAGE_PX_W - 152, PAGE_PX_H - 180);
    ctx.restore();

    // Giant Bold "1" + Kit Header
    ctx.fillStyle = '#000';
    ctx.font = '900 84px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1', 112, 174);

    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`LASER CUT STEEL KIT   •   t = ${d.t} mm   •   ${model.metrics.totalWeightKg.toFixed(1)} kg`, 192, 152);
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText(`WELDPRO ${d.L} × ${d.W} × ${d.H} mm   |   Zupci / Tabs: -${d.tabRecess || 2} mm, 45° chamfer ${d.tabChamfer || 1.6} mm`, 192, 184);

    ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(112, 208); ctx.lineTo(PAGE_PX_W - 112, 208); ctx.stroke();

    // Gather all structural parts + optional leg tube entry
    const entries = [];
    for (const part of model.parts) {
      if (part.isAccessory) continue;
      entries.push({
        kind: 'plate',
        part,
        qty: part.qty,
        code: part.codeName,
        dimStr: `${Math.round(part.width)} × ${Math.round(part.height)} × ${d.t} mm`,
        massStr: `${part.unitWeightKg.toFixed(1)} kg/kom`,
      });
    }
    if (d.enableLegs && d.totalLegsCount > 0) {
      entries.push({
        kind: 'tube',
        qty: d.totalLegsCount,
        code: `LEG TUBE ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall}`,
        dimStr: `L = ${d.legTubeCutLength} mm  (R=${d.legTubeOuterRadius || d.legTubeWall * 2} mm)`,
        massStr: `${(model.metrics.legTubeUnitWeightKg || 0).toFixed(1)} kg/kom`,
      });
    }

    const cols = entries.length > 12 ? 4 : 3;
    const rows = Math.max(3, Math.ceil(entries.length / cols));
    const gridX = 108, gridY = 236;
    const gridW = PAGE_PX_W - 216;
    const gridH = PAGE_PX_H - 360;
    const cellW = gridW / cols;
    const cellH = Math.min(395, gridH / rows);
    const compact = entries.length > 12;

    entries.forEach((ent, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = gridX + col * cellW;
      const cy = gridY + row * cellH;
      const drawH = Math.max(95, cellH - (compact ? 116 : 140));

      if (ent.kind === 'plate') {
        drawRealPartOrtho2D(ctx, ent.part, cx + 14, cy + 6, cellW - 28, drawH);
      } else {
        // Draw square hollow tube profile + length icon
        ctx.save();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2.8;
        ctx.strokeRect(cx + 42, cy + drawH * 0.32, cellW - 84, drawH * 0.36);
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(cx + 42, cy + drawH * 0.42); ctx.lineTo(cx + cellW - 42, cy + drawH * 0.42);
        ctx.moveTo(cx + 42, cy + drawH * 0.58); ctx.lineTo(cx + cellW - 42, cy + drawH * 0.58);
        ctx.stroke();
        ctx.restore();
      }

      // Giant Bold Quantity (2x, 4x...) + Exact Code & Exact Length/Dimensions
      ctx.fillStyle = '#000';
      ctx.textAlign = 'center';
      const midX = cx + cellW / 2;
      ctx.font = compact ? '900 32px "Segoe UI", Arial, sans-serif' : '900 40px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`${ent.qty}x`, midX, cy + drawH + (compact ? 36 : 46));

      ctx.font = compact ? '800 17px "Segoe UI", Arial, sans-serif' : '800 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(ent.code, midX, cy + drawH + (compact ? 62 : 78));

      ctx.font = compact ? '700 16px "Segoe UI", Arial, sans-serif' : '700 19px "Segoe UI", Arial, sans-serif';
      ctx.fillText(ent.dimStr, midX, cy + drawH + (compact ? 84 : 104));

      ctx.font = compact ? '500 14.5px "Segoe UI", Arial, sans-serif' : '500 17px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#333';
      ctx.fillText(ent.massStr, midX, cy + drawH + (compact ? 104 : 128));
    });

    drawPageFooter(ctx, 4, quoteId);
    return canvas;
  }

  // ==========================================================================
  // Build Dynamic Progressive Step List (First Plate → Last Plate → Legs!)
  // ==========================================================================
  function buildAssemblySteps(model) {
    const d = model.dims;
    const cfg = model.cfg;
    const findPart = (id) => model.parts.find(p => p.id === id);
    const groupParts = (role) => model.parts.filter(p => p.id === role || p.sliceGroup === role);
    const topParts = groupParts('top');
    const longParts = groupParts('long');
    const shortParts = groupParts('short');
    const longRibParts = groupParts('long_rib');
    const shortRibParts = groupParts('short_rib');
    const pTop = topParts[0];
    const pLong = longParts[0];
    const pShort = shortParts[0];
    const pLongRib = longRibParts[0];
    const pShortRib = shortRibParts[0];
    const pLegPlate = findPart('leg_plate');
    const pFootCap = findPart('leg_foot_plate');

    const nLongRibs = pLongRib ? pLongRib.qty : 0;
    const nShortRibs = pShortRib ? pShortRib.qty : 0;
    const hasLongRibs = cfg.enableRibs && nLongRibs > 0;
    const hasShortRibs = cfg.enableRibs && nShortRibs > 0;
    const hasLegs = !!d.enableLegs && d.totalLegsCount > 0;
    const legsCount = d.totalLegsCount || 4;
    const rec = d.tabRecess || 2;
    const ch = d.tabChamfer || 1.6;
    const sl = model.slicing || {};
    const topSliced = topParts.length > 1;
    const longSliced = longParts.length > 1;
    const shortSliced = shortParts.length > 1;
    const longRibSliced = longRibParts.length > 1;
    const shortRibSliced = shortRibParts.length > 1;

    const steps = [];
    let num = 1;
    const built = [];

    // STEP 1: Lay Top Plate (or click together T-Lock Top Plate tiles!) face-down on flat level reference surface
    built.push('top');
    steps.push({
      num: num++,
      actionBadge: topSliced
        ? `CLICK T-LOCK (${sl.topNx}×${sl.topNy}, TOL ${d.c} mm)  •  180° FACE-DOWN  •  LEVEL ≤ 0.5 mm`
        : '180° FACE-DOWN  •  CHECK LEVEL ≤ 0.5 mm',
      partTag: topSliced
        ? `${topParts.length}x  1A–${topParts[topParts.length - 1].codeName.split(' ')[0]} TOP PLATE T-LOCK  (${d.L} × ${d.W} × ${d.t} mm)`
        : `1x  1 TOP PLATE   (${Math.round(pTop ? pTop.width : d.L)} × ${Math.round(pTop ? pTop.height : d.W)} × ${d.t} mm)`,
      hlr: {
        visibleRoles: [...built],
        activeRoles: ['top'],
        activeOffsetMm: topSliced ? 115 : 0,
        upsideDown: true,
        camDir: new THREE.Vector3(0.75, 0.58, 0.92),
      },
      overlay: 'step1_level',
      captions: topSliced
        ? {
            hr: `Ukliknite ${topParts.length}× dijelove gornje ploče (${sl.topNx}×${sl.topNy} T-lock spojevi, zazor ${d.c} mm) licem prema dolje na ravnu podlogu, provjerite libelom (≤ 0,5 mm) i točkasto heftajte T-spojeve od sredine.`,
            en: `Click together the ${topParts.length}× Top Plate T-lock tiles (${sl.topNx}×${sl.topNy}, clearance ${d.c} mm) face-down on a dead-flat support, check level (≤ 0.5 mm), and tack T-locks from center out.`,
            de: `${topParts.length}× Deckplatten-Segmente (${sl.topNx}×${sl.topNy} T-Lock, Spiel ${d.c} mm) kopfüber auf ebener Unterlage ineinanderklicken, Ebenheit prüfen (≤ 0,5 mm) und mittig heften.`,
            it: `Incastrare i ${topParts.length}× moduli piastra superiore (${sl.topNx}×${sl.topNy} giunti a T, tolleranza ${d.c} mm) capovolti su base piana, verificare con livella (≤ 0,5 mm) e puntare dal centro.`,
          }
        : {
            hr: `Položite gornju ploču (${d.L}×${d.W}×${d.t} mm) licem prema dolje na ravnu podlogu i provjerite libelom (≤ 0,5 mm).`,
            en: `Lay Top Plate (${d.L}×${d.W}×${d.t} mm) face-down on a dead-flat support and check flatness with spirit level (≤ 0.5 mm).`,
            de: `Deckplatte (${d.L}×${d.W}×${d.t} mm) kopfüber auf ebene Unterlage legen und mit Wasserwaage prüfen (≤ 0,5 mm).`,
            it: `Posizionare la piastra superiore (${d.L}×${d.W}×${d.t} mm) capovolta su base piana e verificare con livella (≤ 0,5 mm).`,
          },
    });

    // STEP 2: Insert Long Internal Ribs
    if (hasLongRibs) {
      built.push('long_rib');
      steps.push({
        num: num++,
        actionBadge: longRibSliced
          ? `CLICK T-LOCK & INSERT DOWN  •  TACK ONLY (TAB -${rec} mm)`
          : `INSERT DOWN  •  TACK ONLY (TAB -${rec} mm / 45°)`,
        partTag: longRibSliced
          ? `${nLongRibs}×${longRibParts.length}  4A–${longRibParts[longRibParts.length - 1].codeName.split(' ')[0]} LONG RIB (T-LOCK, L=${d.L} × ${Math.round(pLongRib.height)} × ${d.t} mm)`
          : `${nLongRibs}x  4 LONG RIB   (${Math.round(pLongRib.width)} × ${Math.round(pLongRib.height)} × ${d.t} mm)`,
        hlr: {
          visibleRoles: [...built],
          activeRoles: ['long_rib'],
          activeOffsetMm: Math.max(220, d.H * 1.4),
          upsideDown: true,
          camDir: new THREE.Vector3(0.72, 0.62, 0.96),
        },
        overlay: 'step_tab_zoom',
        captions: {
          hr: `Ubacite ${nLongRibs}× duga rebra (${longRibSliced ? `${longRibParts.length} dij./rebro s T-lock spojem, ukupno ${d.L}` : Math.round(pLongRib.width)}×${Math.round(pLongRib.height)} mm) u utore gornje ploče (zupci −${rec} mm, 45° ${ch} mm) i SAMO točkasto heftajte od sredine prema krajevima.`,
          en: `Drop ${nLongRibs}× Long Ribs (${longRibSliced ? `${longRibParts.length} T-lock pcs/rib, total ${d.L}` : Math.round(pLongRib.width)}×${Math.round(pLongRib.height)} mm) into Top Plate slots (tabs −${rec} mm, 45° ${ch} mm) and TACK-WELD ONLY from center outward.`,
          de: `${nLongRibs}× Längsrippen (${longRibSliced ? `${longRibParts.length} T-Lock Teile/Rippe, ges. ${d.L}` : Math.round(pLongRib.width)}×${Math.round(pLongRib.height)} mm) in die Deckplatte stecken (Zapfen −${rec} mm, 45° ${ch} mm) und NUR von der Mitte nach außen heften.`,
          it: `Inserire ${nLongRibs}× nervature lunghe (${longRibSliced ? `${longRibParts.length} pezzi T-lock/nerv., tot. ${d.L}` : Math.round(pLongRib.width)}×${Math.round(pLongRib.height)} mm) nella piastra e PUNTARE SOLO dal centro verso i bordi.`,
        },
      });
    }

    // STEP 3: Insert Short Internal Ribs (Interlocking Egg-Crate)
    if (hasShortRibs) {
      built.push('short_rib');
      steps.push({
        num: num++,
        actionBadge: shortRibSliced ? 'CLICK T-LOCK & INTERLOCK GRID  •  TACK 1→2→3' : 'INTERLOCK GRID  •  TACK CENTER → OUT',
        partTag: shortRibSliced
          ? `${nShortRibs}×${shortRibParts.length}  5A–${shortRibParts[shortRibParts.length - 1].codeName.split(' ')[0]} SHORT RIB (T-LOCK, W=${d.W} × ${Math.round(pShortRib.height)} × ${d.t} mm)`
          : `${nShortRibs}x  5 SHORT RIB   (${Math.round(pShortRib.width)} × ${Math.round(pShortRib.height)} × ${d.t} mm)`,
        hlr: {
          visibleRoles: [...built],
          activeRoles: ['short_rib'],
          activeOffsetMm: Math.max(240, d.H * 1.5),
          upsideDown: true,
          camDir: new THREE.Vector3(0.78, 0.64, 0.90),
        },
        overlay: 'step_tack_center',
        captions: {
          hr: `Ubacite ${nShortRibs}× kratka rebra (${shortRibSliced ? `${shortRibParts.length} dij./rebro s T-lock spojem, ukupno ${d.W}` : Math.round(pShortRib.width)}×${Math.round(pShortRib.height)} mm) u križne utore dugih rebara i gornje ploče; točkasto heftajte redoslijedom 1 → 2 → 3.`,
          en: `Drop ${nShortRibs}× Short Ribs (${shortRibSliced ? `${shortRibParts.length} T-lock pcs/rib, total ${d.W}` : Math.round(pShortRib.width)}×${Math.round(pShortRib.height)} mm) into the cross-slots; tack-weld intersections in sequence 1 → 2 → 3.`,
          de: `${nShortRibs}× Querrippen (${shortRibSliced ? `${shortRibParts.length} T-Lock Teile/Rippe, ges. ${d.W}` : Math.round(pShortRib.width)}×${Math.round(pShortRib.height)} mm) in die Kreuzschlitze einsetzen und in Reihenfolge 1 → 2 → 3 heften.`,
          it: `Inserire ${nShortRibs}× nervature corte (${shortRibSliced ? `${shortRibParts.length} pezzi T-lock/nerv., tot. ${d.W}` : Math.round(pShortRib.width)}×${Math.round(pShortRib.height)} mm) negli incastri e puntare in sequenza 1 → 2 → 3.`,
        },
      });
    }

    // STEP 4: Fit Both Long Side Skirts
    built.push('long');
    steps.push({
      num: num++,
      actionBadge: longSliced ? 'CLICK T-LOCK SKIRTS & CLAMP  •  TACK PERIMETER' : 'SLIDE IN & CLAMP  •  TACK PERIMETER',
      partTag: longSliced
        ? `2×${longParts.length}  2A–${longParts[longParts.length - 1].codeName.split(' ')[0]} LONG SKIRT (T-LOCK, L=${d.L} × ${d.H} × ${d.t} mm)`
        : `2x  2 LONG SKIRT   (${Math.round(pLong ? pLong.width : d.L)} × ${Math.round(pLong ? pLong.height : d.H)} × ${d.t} mm)`,
      hlr: {
        visibleRoles: [...built],
        activeRoles: ['long'],
        activeOffsetMm: Math.max(220, d.W * 0.28),
        upsideDown: true,
        camDir: new THREE.Vector3(0.76, 0.56, 0.95),
      },
      overlay: 'none',
      captions: {
        hr: `Navucite 2× duge bočne stranice (${longSliced ? `spojene T-lockom iz ${longParts.length} dijela, ukupno ${d.L}` : Math.round(pLong ? pLong.width : d.L)}×${d.H} mm) na zupce gornje ploče i kratkih rebara, stegnite stegama i točkasto heftajte.`,
        en: `Slide 2× Long Skirts (${longSliced ? `T-locked from ${longParts.length} segments, total ${d.L}` : Math.round(pLong ? pLong.width : d.L)}×${d.H} mm) onto Top Plate & Short Rib tabs, clamp tight, and tack-weld.`,
        de: `2× lange Seitenwangen (${longSliced ? `${longParts.length} T-Lock Segmente, ges. ${d.L}` : Math.round(pLong ? pLong.width : d.L)}×${d.H} mm) aufstecken, festspannen und heften.`,
        it: `Inserire 2× sponde lunghe (${longSliced ? `giunto a T in ${longParts.length} moduli, tot. ${d.L}` : Math.round(pLong ? pLong.width : d.L)}×${d.H} mm) sugli incastri, serrare e puntare.`,
      },
    });

    // STEP 5: Fit Both Short Side Skirts + Diagonal Square Check D1 = D2
    built.push('short');
    steps.push({
      num: num++,
      actionBadge: shortSliced ? 'CLICK T-LOCK & CLOSE BOX  •  D1 = D2 (±1 mm)' : 'CLOSE BOX  •  CHECK DIAGONALS D1 = D2 (±1 mm)',
      partTag: shortSliced
        ? `2×${shortParts.length}  3A–${shortParts[shortParts.length - 1].codeName.split(' ')[0]} SHORT SKIRT (T-LOCK, W=${d.W} × ${d.H} × ${d.t} mm)`
        : `2x  3 SHORT SKIRT   (${Math.round(pShort ? pShort.width : d.W)} × ${Math.round(pShort ? pShort.height : d.H)} × ${d.t} mm)`,
      hlr: {
        visibleRoles: [...built],
        activeRoles: ['short'],
        activeOffsetMm: Math.max(240, d.L * 0.16),
        upsideDown: true,
        camDir: new THREE.Vector3(0.84, 0.58, 0.88),
      },
      overlay: 'step_diagonals',
      captions: {
        hr: `Ubacite 2× kratke bočnice (${shortSliced ? `spojene T-lockom iz ${shortParts.length} dijela, ukupno ${d.W}` : Math.round(pShort ? pShort.width : d.W)}×${d.H} mm), stegnite kutove, izmjerite dijagonale D1 = D2 (±1 mm) pa točkasto heftajte.`,
        en: `Fit 2× Short Skirts (${shortSliced ? `T-locked from ${shortParts.length} segments, total ${d.W}` : Math.round(pShort ? pShort.width : d.W)}×${d.H} mm), clamp corners, verify diagonals D1 = D2 (±1 mm), then tack-weld.`,
        de: `2× kurze Seitenwangen (${shortSliced ? `${shortParts.length} T-Lock Segmente, ges. ${d.W}` : Math.round(pShort ? pShort.width : d.W)}×${d.H} mm) einsetzen, Diagonalen D1 = D2 (±1 mm) prüfen und Ecken heften.`,
        it: `Montare 2× sponde corte (${shortSliced ? `giunto a T in ${shortParts.length} moduli, tot. ${d.W}` : Math.round(pShort ? pShort.width : d.W)}×${d.H} mm), verificare le diagonali D1 = D2 (±1 mm) e puntare gli angoli.`,
      },
    });

    // STEP 6: Drop-In Leg Box Assemblies (Inserted LAST from open bottom!)
    if (hasLegs) {
      built.push('leg_box');
      steps.push({
        num: num++,
        actionBadge: `DROP-IN LAST  •  CUTOUT ${d.cutoutW}×${d.cutoutD} mm`,
        partTag: `${legsCount}x  6+7+8 LEG BOXES   (Ploča ${Math.round(pLegPlate ? pLegPlate.width : d.legPlateSize)}×${Math.round(pLegPlate ? pLegPlate.height : d.legPlateSize)} × ${d.t} mm)`,
        hlr: {
          visibleRoles: [...built],
          activeRoles: ['leg_box'],
          activeOffsetMm: Math.max(250, d.H * 1.45),
          upsideDown: true,
          camDir: new THREE.Vector3(0.76, 0.64, 0.92),
        },
        overlay: 'step_leg_cutout',
        captions: {
          hr: `Sastavite ${legsCount}× kutije nogu (6+7+8), ubacite ih ZADNJE odozdo u otvorene utore bočnica (otvor cijevi ${d.cutoutW}×${d.cutoutD} mm) i točkasto heftajte sva 4 ruba.`,
          en: `Pre-assemble ${legsCount}× leg boxes (6+7+8), drop them in LAST from the open bottom into skirt slots (tube slot ${d.cutoutW}×${d.cutoutD} mm), and tack all 4 sides.`,
          de: `${legsCount}× Fußkästen (6+7+8) vormontieren, ZULETZT von unten einsetzen (Rohröffnung ${d.cutoutW}×${d.cutoutD} mm) und 4-seitig heften.`,
          it: `Preassemblare ${legsCount}× scatole gambe (6+7+8), inserirle PER ULTIME dal basso (foro ${d.cutoutW}×${d.cutoutD} mm) e puntare sui 4 lati.`,
        },
      });
    }

    // STEP 7: Balanced Anti-Warp Skip-Weld Sequence (30–40 mm opposite sides)
    steps.push({
      num: num++,
      actionBadge: `ANTI-WARP SKIP WELD 30–40 mm  •  1→2→3→4→5→6→7→8`,
      partTag: `COMPLETE FRAME  (${d.L} × ${d.W} × ${d.H} mm  •  Weld pocket -${rec} mm)`,
      hlr: {
        visibleRoles: [...built],
        activeRoles: [],
        activeOffsetMm: 0,
        upsideDown: true,
        camDir: new THREE.Vector3(0.28, 0.94, 0.42), // Clear top-down isometric view into open ribs!
      },
      overlay: 'step_antiwarp',
      captions: {
        hr: `Zavarujte cijeli okvir u križnom redoslijedu 1→2→3→4→5→6→7→8 kratkim varovima 30–40 mm sa suprotnih strana (hladite između prolaza). NE varite duge neprekidne šavove!`,
        en: `Weld full frame in cross-sequence 1→2→3→4→5→6→7→8 using 30–40 mm alternating skip welds on opposite sides (cool between passes). NEVER run continuous seams!`,
        de: `Rahmen im Pilgerschritt 1→2→3→4→5→6→7→8 mit 30–40 mm Nähten gegenüberliegend schweißen (zwischen Durchgängen abkühlen). NIEMALS durchschweißen!`,
        it: `Saldare il telaio in sequenza incrociata 1→2→3→4→5→6→7→8 con cordoni alternati da 30–40 mm sui lati opposti (raffreddare tra i passaggi).`,
      },
    });

    // STEP 8 & 9: Square Tube Legs + End Caps & Corner Side Castor Brackets
    if (hasLegs) {
      built.push('leg_tube');
      steps.push({
        num: num++,
        actionBadge: 'INSERT TUBES  •  SQUARE 90° (X & Y)  •  WELD AROUND',
        partTag: `${legsCount}x  LEG TUBE   (${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm  •  L = ${d.legTubeCutLength} mm)`,
        hlr: {
          visibleRoles: [...built],
          activeRoles: ['leg_tube'],
          activeOffsetMm: Math.max(260, Math.min(420, d.legTubeCutLength * 0.48)),
          upsideDown: true,
          camDir: new THREE.Vector3(0.82, 0.44, 0.96),
        },
        overlay: 'step_square90',
        captions: {
          hr: `Umetnite ${legsCount}× cijevi ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (duljina ${d.legTubeCutLength} mm) do donje strane gornje ploče, poravnajte kutnikom 90° u oba smjera, heftajte 4 strane pa zavarite.`,
          en: `Insert ${legsCount}× square tubes ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (cut length ${d.legTubeCutLength} mm), check 90° square in X & Y, tack 4 sides, then weld around.`,
          de: `${legsCount}× Vierkantrohre ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (Länge ${d.legTubeCutLength} mm) einsetzen, 90° in X & Y ausrichten, 4-seitig heften und verschweißen.`,
          it: `Inserire ${legsCount}× tubi ${d.legTubeW}×${d.legTubeD}×${d.legTubeWall} mm (taglio ${d.legTubeCutLength} mm), mettere in squadra a 90° in X e Y, puntare e saldare.`,
        },
      });

      built.push('leg_cap');
      const isCombo = d.legFootType === 'combo';
      steps.push({
        num: num++,
        actionBadge: isCombo ? 'WELD M20 END CAPS + 4× CORNER CASTOR BRACKETS' : 'WELD M20 END CAPS FLUSH',
        partTag: isCombo
          ? `${legsCount}x  9 END CAP (${Math.round(pFootCap ? pFootCap.width : d.legTubeW)}×${Math.round(pFootCap ? pFootCap.height : d.legTubeD)})  +  4x (10+11 BRACKET)`
          : `${legsCount}x  9 END CAP   (${Math.round(pFootCap ? pFootCap.width : d.legTubeW)} × ${Math.round(pFootCap ? pFootCap.height : d.legTubeD)} × ${d.t} mm • M20)`,
        hlr: {
          visibleRoles: [...built],
          activeRoles: ['leg_cap'],
          activeOffsetMm: 165,
          upsideDown: true,
          camDir: new THREE.Vector3(0.84, 0.42, 0.94),
        },
        overlay: 'step_m20_cap',
        captions: {
          hr: isCombo
            ? `Zavarite ${legsCount}× čepove cijevi (9) s maticom M20 u sredini; na 4 kutne noge utaknite nosače kotača (10+11) u 3 laserska utora cijevi i zavarite.`
            : `Zavarite ${legsCount}× čepove cijevi (9) s centriranom zavarivačkom maticom M20 na vrh svake cijevi i montirajte stope/kotače.`,
          en: isCombo
            ? `Weld ${legsCount}× tube end caps (9) with centered M20 weld nuts; lock corner castor brackets (10+11) into the 3 laser slots on the 4 corner tubes and weld.`
            : `Weld ${legsCount}× tube end caps (9) with centered M20 weld nuts onto each leg tube end and screw in feet/castors.`,
          de: isCombo
            ? `${legsCount}× Rohrendkappen (9) mit M20-Schweißmutter verschweißen; an den 4 Eckbeinen Rollenhalter (10+11) in die 3 Rohrschlitze stecken und verschweißen.`
            : `${legsCount}× Rohrendkappen (9) mit zentrierter M20-Schweißmutter auf die Rohrenden schweißen.`,
          it: isCombo
            ? `Saldare ${legsCount}× tappi tubo (9) con dado M20; sui 4 angoli incastrare le staffe ruote (10+11) nelle 3 asole laser del tubo e saldare.`
            : `Saldare ${legsCount}× tappi tubo (9) con dado a saldare M20 centrato su ogni gamba.`,
        },
      });
    }

    // FINAL STEP: Flip Upright (2+ Persons), Flush Grind Recessed Tabs & Level Check
    if (hasLegs) built.push('foot_hw');
    steps.push({
      num: num++,
      actionBadge: `FLIP UPRIGHT (2+ PERS.)  •  FLUSH GRIND (-${rec} mm)  •  LEVEL ≤ 0.5 mm`,
      partTag: `FINISHED TABLE   WELDPRO ${d.L} × ${d.W} × ${hasLegs ? d.tableWorkHeight : d.H} mm   (${model.metrics.totalWeightKg.toFixed(1)} kg)`,
      hlr: {
        visibleRoles: [...built],
        activeRoles: [],
        activeOffsetMm: 0,
        upsideDown: false,
        camDir: hasLegs ? new THREE.Vector3(0.86, 0.30, 0.96) : new THREE.Vector3(0.84, 0.44, 0.96),
      },
      overlay: 'step_final_grind',
      captions: {
        hr: `Okrenite stol u radni položaj (2+ osobe), pobrusite uvučene varove gornje ploče (−${rec} mm džep) u ravninu bez oštećenja radne površine i provjerite ravnost libelom (≤ 0,5 mm).`,
        en: `Flip table upright (2+ persons), grind recessed top-plate tab welds (−${rec} mm pocket) dead flush without gouging the working face, and verify flatness with a spirit level (≤ 0.5 mm).`,
        de: `Tisch aufrichten (mind. 2 Personen), zurückgesetzte Deckplatten-Nähte (−${rec} mm) plan schleifen und Ebenheit mit Wasserwaage prüfen (≤ 0,5 mm).`,
        it: `Capovolgere il tavolo in posizione di lavoro (2+ persone), molare a filo le saldature sui denti arretrati (−${rec} mm) e verificare la planarità con livella (≤ 0,5 mm).`,
      },
    });

    return steps;
  }

  /** Draw step-specific crisp B&W overlays onto a rendered HLR step canvas */
  function decorateStepCanvas(shot, step, model, studio) {
    const ctx = shot.canvas.getContext('2d');
    const w = shot.canvas.width;
    const h = shot.canvas.height;
    const d = model.dims;

    // 1. Draw all 3D-projected insertion arrows from hovering active parts straight into slots!
    for (const arr of (shot.projectedArrows || [])) {
      drawBoldArrow(ctx, arr.x1, arr.y1, arr.x2, arr.y2, 26);
    }

    // 2. Step-specific engineering callout overlays
    if (step.overlay === 'step1_level') {
      drawCurvedFlipArrow(ctx, 130, 128, 52);
      ctx.fillStyle = '#000'; ctx.font = '900 32px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('180°', 194, 134);
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 4;
        c.strokeRect(cx - 64, cy - 22, 128, 30);
        c.strokeRect(cx - 14, cy - 22, 28, 30);
        c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy - 7, 7, 0, Math.PI * 2); c.fill();
        c.font = '900 24px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('≤ 0.5 mm', cx, cy + 46);
      });
    } else if (step.overlay === 'step_tab_zoom') {
      drawZoomCircle(ctx, w - 126, 124, 98, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 3.5;
        // Top plate slot cross-section + recessed chamfered tab
        c.strokeRect(cx - 68, cy - 6, 38, 42);
        c.strokeRect(cx + 30, cy - 6, 38, 42);
        c.beginPath();
        c.moveTo(cx - 28, cy + 36); c.lineTo(cx - 28, cy + 12);
        c.lineTo(cx - 18, cy + 3); c.lineTo(cx + 18, cy + 3);
        c.lineTo(cx + 28, cy + 12); c.lineTo(cx + 28, cy + 36);
        c.closePath(); c.stroke();
        c.setLineDash([6, 4]); c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx - 68, cy - 6); c.lineTo(cx + 68, cy - 6); c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#000'; c.font = '900 20px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText(`-${d.tabRecess || 2} mm / 45°`, cx, cy - 30);
        c.font = '800 18px "Segoe UI", Arial, sans-serif';
        c.fillText('WELD POCKET', cx, cy + 62);
      });
    } else if (step.overlay === 'step_tack_center') {
      // Draw center-outward tack order badges 1 -> 2 -> 3 right onto projected table center & ends!
      const yBase = studio.baseY + d.H * 0.5;
      const tPts = [
        { n: '1', p: shot.projectLocal(new THREE.Vector3(0, yBase, 0)) },
        { n: '2', p: shot.projectLocal(new THREE.Vector3(-d.L * 0.28, yBase, 0)) },
        { n: '3', p: shot.projectLocal(new THREE.Vector3(d.L * 0.28, yBase, 0)) },
      ];
      for (const tp of tPts) {
        ctx.save();
        ctx.fillStyle = '#000'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(tp.p.x, tp.p.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(tp.n, tp.p.x, tp.p.y + 1);
        ctx.restore();
      }
    } else if (step.overlay === 'step_diagonals') {
      // Project exact 4 corners of the real table and draw D1 = D2 dashed diagonals!
      const yC = studio.baseY + d.H * 0.1;
      const c1 = shot.projectLocal(new THREE.Vector3(-d.L / 2, yC, -d.W / 2));
      const c2 = shot.projectLocal(new THREE.Vector3(d.L / 2, yC, d.W / 2));
      const c3 = shot.projectLocal(new THREE.Vector3(-d.L / 2, yC, d.W / 2));
      const c4 = shot.projectLocal(new THREE.Vector3(d.L / 2, yC, -d.W / 2));
      ctx.save();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 3.5; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c3.x, c3.y); ctx.lineTo(c4.x, c4.y); ctx.stroke();
      ctx.setLineDash([]);
      const midX = (c1.x + c2.x) / 2, midY = (c1.y + c2.y) / 2;
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3.5;
      ctx.fillRect(midX - 118, midY - 24, 236, 48);
      ctx.strokeRect(midX - 118, midY - 24, 236, 48);
      ctx.fillStyle = '#000'; ctx.font = '900 25px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('D1 = D2 (±1 mm)', midX, midY + 1);
      ctx.restore();
    } else if (step.overlay === 'step_leg_cutout') {
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 3.5;
        c.strokeRect(cx - 54, cy - 54, 108, 108);
        c.setLineDash([8, 5]); c.strokeRect(cx - 30, cy - 30, 60, 60); c.setLineDash([]);
        c.fillStyle = '#000'; c.font = '900 18px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText(`${d.cutoutW}×${d.cutoutD}`, cx, cy + 6);
        c.font = '800 16px "Segoe UI", Arial, sans-serif';
        c.fillText('TUBE SLOT', cx, cy + 74);
      });
    } else if (step.overlay === 'step_antiwarp') {
      // Project 8 balanced star-order weld markers straight onto the real table underside!
      const yW = studio.baseY + d.H * 0.25;
      const weldCoords = [
        [0, -d.W * 0.16],
        [0, d.W * 0.16],
        [-d.L * 0.28, -d.W * 0.36],
        [d.L * 0.28, d.W * 0.36],
        [d.L * 0.28, -d.W * 0.36],
        [-d.L * 0.28, d.W * 0.36],
        [-d.L * 0.44, 0],
        [d.L * 0.44, 0],
      ];
      weldCoords.forEach(([wx, wz], i) => {
        const pt = shot.projectLocal(new THREE.Vector3(wx, yW, wz));
        ctx.save();
        ctx.fillStyle = '#000'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), pt.x, pt.y + 1);
        ctx.restore();
      });
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 3;
        c.setLineDash([6, 4]); c.beginPath(); c.moveTo(cx - 64, cy); c.lineTo(cx + 64, cy); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#000';
        c.fillRect(cx - 42, cy - 10, 84, 20);
        c.font = '900 22px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('30–40 mm', cx, cy - 28);
        c.font = '800 18px "Segoe UI", Arial, sans-serif';
        c.fillText('1→2→3→4→5→6→7→8', cx, cy + 44);
      });
    } else if (step.overlay === 'step_square90') {
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 3.5;
        c.strokeRect(cx - 62, cy + 16, 124, 18);
        c.strokeRect(cx - 18, cy - 58, 36, 74);
        c.lineWidth = 4;
        c.beginPath(); c.moveTo(cx - 52, cy - 30); c.lineTo(cx - 52, cy + 14); c.lineTo(cx - 20, cy + 14); c.stroke();
        c.fillStyle = '#000'; c.font = '900 24px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('90°', cx - 34, cy - 38);
        c.font = '800 18px "Segoe UI", Arial, sans-serif';
        c.fillText(`L = ${d.legTubeCutLength} mm`, cx, cy + 62);
      });
    } else if (step.overlay === 'step_m20_cap') {
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 3.5;
        c.strokeRect(cx - 48, cy - 4, 96, 16);
        c.strokeRect(cx - 20, cy - 30, 40, 26);
        c.fillStyle = '#000'; c.font = '900 20px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('M20', cx, cy - 10);
        c.font = '800 17px "Segoe UI", Arial, sans-serif';
        c.fillText('WELD NUT + CAP', cx, cy + 44);
      });
    } else if (step.overlay === 'step_final_grind') {
      drawCurvedFlipArrow(ctx, 130, 128, 52);
      ctx.fillStyle = '#000'; ctx.font = '900 28px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('2+ PERS.', 194, 134);
      drawZoomCircle(ctx, w - 126, 124, 96, (c, cx, cy) => {
        c.strokeStyle = '#000'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(cx - 66, cy + 18); c.lineTo(cx + 66, cy + 18); c.stroke();
        c.beginPath(); c.ellipse(cx, cy - 4, 48, 12, 0, 0, Math.PI * 2); c.stroke();
        c.strokeRect(cx - 10, cy - 40, 20, 32);
        c.fillStyle = '#000'; c.font = '900 20px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center';
        c.fillText('FLUSH GRIND', cx, cy + 48);
        c.font = '700 17px "Segoe UI", Arial, sans-serif';
        c.fillText('≤ 0.5 mm FLAT', cx, cy + 72);
      });
    }
  }

  /** PAGES 5+: Compose 2 Progressive SolidWorks HLR Steps per A4 Page */
  function composeStepPairPage(pair, pageNum, quoteId, model, studio) {
    const { canvas, ctx } = makeBlankA4Canvas();

    pair.forEach((step, idx) => {
      const topY = idx === 0 ? 64 : 1018;

      if (idx === 1) {
        ctx.save();
        ctx.strokeStyle = '#999999';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.moveTo(86, 982); ctx.lineTo(PAGE_PX_W - 86, 982); ctx.stroke();
        ctx.restore();
      }

      // Giant Bold Step Number top-left
      ctx.fillStyle = '#000000';
      ctx.font = '900 84px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(step.num), 84, topY + 72);

      // Part Callout Box (left) & Black Action Pill (right) — auto-fitted with guaranteed gap, ZERO overlap!
      ctx.save();
      const maxLeftW = 580;
      const maxRightW = 530;
      let partFont = 22;
      ctx.font = `900 ${partFont}px "Segoe UI", Arial, sans-serif`;
      while (partFont > 15 && ctx.measureText(step.partTag).width + 28 > maxLeftW) {
        partFont -= 1;
        ctx.font = `900 ${partFont}px "Segoe UI", Arial, sans-serif`;
      }
      const partTxtW = Math.min(maxLeftW, ctx.measureText(step.partTag).width + 28);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.fillRect(190, topY + 14, partTxtW, 44);
      ctx.strokeRect(190, topY + 14, partTxtW, 44);
      ctx.fillStyle = '#000000';
      ctx.fillText(step.partTag, 204, topY + 43);

      let actFont = 18;
      ctx.font = `800 ${actFont}px "Segoe UI", Arial, sans-serif`;
      while (actFont > 13 && ctx.measureText(step.actionBadge).width + 24 > maxRightW) {
        actFont -= 1;
        ctx.font = `800 ${actFont}px "Segoe UI", Arial, sans-serif`;
      }
      const actW = Math.min(maxRightW, ctx.measureText(step.actionBadge).width + 24);
      const actX = PAGE_PX_W - 86 - actW;
      ctx.fillStyle = '#000000';
      ctx.fillRect(actX, topY + 18, actW, 38);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(step.actionBadge, actX + actW / 2, topY + 43);
      ctx.restore();

      // SolidWorks HLR 3D Render for THIS EXACT STEP!
      const drawX = 96;
      const drawY = topY + 70;
      const drawW = PAGE_PX_W - 192;
      const drawH = 668;
      if (studio) {
        const shot = studio.renderShot({
          width: HLR_W,
          height: HLR_H,
          visibleRoles: step.hlr.visibleRoles,
          activeRoles: step.hlr.activeRoles,
          activeOffsetMm: step.hlr.activeOffsetMm,
          upsideDown: step.hlr.upsideDown,
          camDir: step.hlr.camDir,
          padFactor: 1.24,
        });
        decorateStepCanvas(shot, step, model, studio);
        ctx.drawImage(shot.canvas, drawX, drawY, drawW, drawH);
      }

      // 4-Language Technical Captions (2-column crisp micro-grid under each step)
      const capTopY = drawY + drawH + 14;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(86, capTopY); ctx.lineTo(PAGE_PX_W - 86, capTopY); ctx.stroke();

      const capCols = [
        [
          { code: 'HR', text: step.captions.hr },
          { code: 'DE', text: step.captions.de },
        ],
        [
          { code: 'EN', text: step.captions.en },
          { code: 'IT', text: step.captions.it },
        ],
      ];
      const capColW = (PAGE_PX_W - 172 - 36) / 2;
      capCols.forEach((colItems, cIdx) => {
        const x = 86 + cIdx * (capColW + 36);
        let y = capTopY + 28;
        for (const item of colItems) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(x, y - 16, 36, 22);
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 15px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.code, x + 18, y);

          ctx.fillStyle = '#000000';
          ctx.font = '600 17.5px "Segoe UI", Arial, sans-serif';
          ctx.textAlign = 'left';
          const lines = wrapLines(ctx, item.text, capColW - 46);
          for (let li = 0; li < Math.min(3, lines.length); li++) {
            ctx.fillText(lines[li], x + 44, y + li * 21);
          }
          y += Math.max(2, Math.min(3, lines.length)) * 21 + 10;
        }
      });
    });

    drawPageFooter(ctx, pageNum, quoteId);
    return canvas;
  }

  // ==========================================================================
  // Pure-JS Native Multi-Page PDF 1.4 Packager (JPEG /DCTDecode Image Pages)
  // ==========================================================================
  function canvasToJpegBytes(canvas, quality) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality || 0.88);
    const b64 = dataUrl.split(',')[1] || '';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function buildPdfFromCanvases(canvases) {
    const pageW = 595.28; // A4 width (pt)
    const pageH = 841.89; // A4 height (pt)

    const objects = []; // Each entry is Uint8Array
    const encAscii = (s) => {
      const a = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xFF;
      return a;
    };
    const concatArrays = (arrs) => {
      let tot = 0;
      for (const a of arrs) tot += a.length;
      const out = new Uint8Array(tot);
      let p = 0;
      for (const a of arrs) { out.set(a, p); p += a.length; }
      return out;
    };
    const addObjBytes = (u8) => {
      objects.push(u8);
      return objects.length;
    };

    const pagesObjId = addObjBytes(encAscii('')); // placeholder
    const pageIds = [];

    for (let i = 0; i < canvases.length; i++) {
      const cv = canvases[i];
      const jpg = canvasToJpegBytes(cv, 0.78);
      const imgDict = encAscii(
        `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`
      );
      const imgId = addObjBytes(concatArrays([imgDict, jpg, encAscii('\nendstream')]));

      const drawStream = `q ${pageW.toFixed(2)} 0 0 ${pageH.toFixed(2)} 0 0 cm /Im0 Do Q\n`;
      const contentId = addObjBytes(encAscii(`<< /Length ${drawStream.length} >>\nstream\n${drawStream}endstream`));

      const pageId = addObjBytes(encAscii(
        `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
      ));
      pageIds.push(pageId);
    }

    objects[pagesObjId - 1] = encAscii(
      `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`
    );
    const catalogId = addObjBytes(encAscii(`<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`));

    // Assemble final PDF binary with exact byte-offset xref table
    const chunks = [];
    let byteLen = 0;
    const push = (u8) => { chunks.push(u8); byteLen += u8.length; };

    push(encAscii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(byteLen);
      push(encAscii(`${i + 1} 0 obj\n`));
      push(objects[i]);
      push(encAscii('\nendobj\n'));
    }

    const xrefOffset = byteLen;
    push(encAscii(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`));
    for (let i = 1; i <= objects.length; i++) {
      push(encAscii(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`));
    }
    push(encAscii(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`
    ));

    return concatArrays(chunks);
  }

  // ==========================================================================
  // Selected Clamping Tools / Accessories Assembly Pages (ONLY when selected!)
  // Shows quantity, assembled HLR 3D view, exploded HLR 3D view & 2D laser parts
  // ==========================================================================
  function getSelectedAccessoryEntries(model) {
    const acc = model.accessories;
    if (!acc || !acc.totalToolCount || !Array.isArray(acc.catalogDetails)) return [];
    const byId3D = {};
    for (const t3 of (acc.active3DTools || [])) {
      if (!byId3D[t3.toolId]) byId3D[t3.toolId] = t3;
    }
    const list = [];
    for (const cd of acc.catalogDetails) {
      if (!cd || !(cd.qty > 0)) continue;
      const t3 = byId3D[cd.id] || {};
      list.push({
        toolId: cd.id,
        code: cd.code,
        kind: cd.kind,
        nameHr: cd.nameHr,
        nameEn: cd.nameEn,
        funcHr: cd.funcHr,
        funcEn: cd.funcEn,
        dimsText: cd.dimsText,
        qty: cd.qty,
        subPartsPerTool: cd.subPartsPerTool || 1,
        unitWeightKg: cd.unitWeightKg || 0,
        subParts: t3.subParts || cd.subParts || [],
        assembly3D: t3.assembly3D || [],
      });
    }
    return list;
  }

  function composeAccessoriesPage(toolsSlice, pageNum, quoteId, model, studio, isFirstAccPage, totalSelectedTools) {
    const { canvas, ctx } = makeBlankA4Canvas();
    const d = model.dims;

    // Header Bar
    ctx.fillStyle = '#000000';
    ctx.fillRect(86, 70, 56, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A', 114, 110);

    ctx.fillStyle = '#000000';
    ctx.textAlign = 'left';
    ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ALATI ZA PRIČVRŠĆIVANJE  /  CLAMPING TOOLS', 162, 102);
    ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#222222';
    ctx.fillText(
      `t = ${d.t} mm   •   Sys ${model.cfg.fixturePreset} (Ø${model.cfg.holeDiameter}/${model.cfg.pitch} mm)   •   Ukupno odabranih alata: ${totalSelectedTools} kom`,
      162, 130
    );

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(86, 150); ctx.lineTo(PAGE_PX_W - 86, 150); ctx.stroke();

    // Up to 2 Tools per A4 Page (large, super clear HLR 3D Assembled + 3D Exploded + 2D Sub-Parts!)
    toolsSlice.forEach((tool, idx) => {
      const topY = 178 + idx * 858;
      const boxH = 816;

      // Dashed-accent outer card frame per tool
      ctx.save();
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2.8;
      ctx.strokeRect(86, topY, PAGE_PX_W - 172, boxH);
      ctx.restore();

      // Top Header Row inside card: Giant Bold Quantity (2x, 4x...) + Code + Name + Specs
      ctx.fillStyle = '#000000';
      ctx.fillRect(86, topY, 126, 86);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${tool.qty}x`, 149, topY + 60);

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left';
      ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`[${tool.code}]  ${tool.nameHr}`, 232, topY + 38);
      ctx.font = '700 20px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#222222';
      ctx.fillText(
        `${tool.nameEn}   •   ${tool.dimsText}   •   ${tool.subPartsPerTool} dij./kom   •   ${tool.unitWeightKg.toFixed(1)} kg/kom`,
        232, topY + 70
      );

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(86, topY + 86); ctx.lineTo(PAGE_PX_W - 86, topY + 86); ctx.stroke();

      // 3-Column Visual Assembly Area:
      //  Col 1 (Left):   Real SolidWorks HLR 3D ASSEMBLED view
      //  Col 2 (Center): Real SolidWorks HLR 3D EXPLODED view (shows tab-slot assembly!)
      //  Col 3 (Right):  Real 2D CAD sub-parts with exact W × H mm & qty per tool
      const bodyY = topY + 104;
      const visualH = 490;
      const isMultiPart = tool.subPartsPerTool > 1 && tool.assembly3D.length > 1;

      if (studio) {
        if (isMultiPart) {
          // Left: Assembled HLR 3D
          const cAssy = studio.renderAccessoryToolShot(tool, 0, 400, 420);
          ctx.drawImage(cAssy, 102, bodyY + 34, 386, 406);
          ctx.fillStyle = '#000'; ctx.font = '900 18px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('SKLOPLJENO / ASSEMBLED', 295, bodyY + 24);

          // Bold Arrow between Exploded and Assembled
          ctx.save();
          ctx.strokeStyle = '#cccccc'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.moveTo(498, bodyY + 8); ctx.lineTo(498, bodyY + visualH - 10); ctx.stroke();
          ctx.restore();

          // Center: Exploded HLR 3D (tab-slot assembly view!)
          const cExp = studio.renderAccessoryToolShot(tool, 0.72, 400, 420);
          ctx.drawImage(cExp, 508, bodyY + 34, 386, 406);
          ctx.fillStyle = '#000'; ctx.font = '900 18px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('SASTAVLJANJE / EXPLODED', 701, bodyY + 24);
        } else {
          // Single-piece flat tool: big centered HLR 3D view across left+center
          const cAssy = studio.renderAccessoryToolShot(tool, 0, 740, 420);
          ctx.drawImage(cAssy, 120, bodyY + 34, 740, 420);
          ctx.fillStyle = '#000'; ctx.font = '900 18px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('3D PRIKAZ / 1-KOMADNI ALAT', 490, bodyY + 24);
        }
      }

      // Vertical divider before Right 2D Parts List
      ctx.save();
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(906, bodyY + 4); ctx.lineTo(906, bodyY + visualH + 6); ctx.stroke();
      ctx.restore();

      // Right Column: Actual 2D CAD outlines of every laser-cut sub-part in this tool!
      ctx.fillStyle = '#000'; ctx.font = '900 18px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('DIJELOVI ZA 1 KOM / PARTS', 1116, bodyY + 24);

      const sps = tool.subParts || [];
      const maxShown = Math.min(4, sps.length);
      const spRowH = maxShown > 0 ? Math.min(114, (visualH - 36) / maxShown) : 110;
      for (let si = 0; si < maxShown; si++) {
        const sp = sps[si];
        const sy = bodyY + 36 + si * spRowH;
        drawRealPartOrtho2D(ctx, sp, 920, sy, 146, spRowH - 8);
        ctx.fillStyle = '#000'; ctx.textAlign = 'left';
        ctx.font = '900 22px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`${sp.perToolQty}x`, 1076, sy + 32);
        ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`${Math.round(sp.width)} × ${Math.round(sp.height)} mm`, 1076, sy + 56);
        ctx.font = '600 14.5px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#333';
        ctx.fillText(`Ukupno: ${sp.perToolQty * tool.qty} kom`, 1076, sy + 78);
      }

      // Bottom Multilingual Assembly Note for this Tool
      const footY = topY + boxH - 178;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(86, footY); ctx.lineTo(PAGE_PX_W - 86, footY); ctx.stroke();

      const noteHr = isMultiPart
        ? `Uklopite ${tool.subPartsPerTool} laserska dijela (zupci u utore), poravnajte na 90° na ploči stola, točkasto heftajte pa naizmjenično zavarite uvučene zupce (−${d.tabRecess || 2} mm) i pobrusite u ravninu. (${tool.funcHr})`
        : `Jednodijelni laserski rezan alat (${tool.dimsText}, t=${d.t} mm) — spreman za direktnu upotrebu na rupama Ø${model.cfg.holeDiameter}. (${tool.funcHr})`;
      const noteEn = isMultiPart
        ? `Interlock all ${tool.subPartsPerTool} laser-cut parts (tab-and-slot), square to 90° on the table surface, tack-weld, then fill recessed tabs (−${d.tabRecess || 2} mm) and grind flush. (${tool.funcEn})`
        : `Single-piece laser-cut fixture (${tool.dimsText}, t=${d.t} mm) — ready for immediate use on Ø${model.cfg.holeDiameter} holes. (${tool.funcEn})`;

      const colW = (PAGE_PX_W - 216 - 32) / 2;
      [
        { code: 'HR', text: noteHr, x: 108 },
        { code: 'EN', text: noteEn, x: 108 + colW + 32 },
      ].forEach(col => {
        ctx.fillStyle = '#000'; ctx.fillRect(col.x, footY + 20, 38, 24);
        ctx.fillStyle = '#fff'; ctx.font = '900 15px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(col.code, col.x + 19, footY + 37);
        ctx.fillStyle = '#000'; ctx.font = '600 17.5px "Segoe UI", Arial, sans-serif'; ctx.textAlign = 'left';
        const lines = wrapLines(ctx, col.text, colW - 48);
        for (let li = 0; li < Math.min(5, lines.length); li++) {
          ctx.fillText(lines[li], col.x + 48, footY + 37 + li * 23);
        }
      });
    });

    drawPageFooter(ctx, pageNum, quoteId);
    return canvas;
  }

  // ==========================================================================
  // Public API: Generate Complete Native Multi-Page HLR Assembly Manual PDF
  // ==========================================================================
  function generateAssemblyPages(model, clientInfo, quoteId) {
    const qid = quoteId || 'DF-MANUAL';
    const studio = createHlrStudio(model);
    const pages = [];
    try {
      // Page 1: Cover (Exact configured table upright in SolidWorks HLR)
      pages.push(composeCoverPage(model, clientInfo, qid, studio));
      // Page 2: 12-Language Safety & Anti-Warp Warning
      pages.push(composeWarningPage(qid));
      // Page 3: Workshop Pictogram Pre-Assembly Rules
      pages.push(composePictogramPage(qid));
      // Page 4: Real CAD 2D Kit Parts Inventory (exact lengths, dimensions & quantities)
      pages.push(composeKitInventoryPage(model, qid));
      // Pages 5+: Progressive Step-by-Step SolidWorks HLR Assembly (2 steps per page)
      const steps = buildAssemblySteps(model);
      let pageNum = 5;
      for (let i = 0; i < steps.length; i += 2) {
        pages.push(composeStepPairPage(steps.slice(i, i + 2), pageNum++, qid, model, studio));
      }
      // Optional Selected Accessories / Clamping Tools Pages (ONLY when client selected tools!)
      const selectedTools = getSelectedAccessoryEntries(model);
      if (selectedTools.length > 0) {
        const totalSelectedTools = selectedTools.reduce((s, t) => s + t.qty, 0);
        for (let i = 0; i < selectedTools.length; i += 2) {
          pages.push(composeAccessoriesPage(
            selectedTools.slice(i, i + 2),
            pageNum++,
            qid,
            model,
            studio,
            i === 0,
            totalSelectedTools
          ));
        }
      }
    } finally {
      if (studio) studio.dispose();
    }
    return pages;
  }

  function generateAssemblyPdfBytes(model, clientInfo, quoteId) {
    const pages = generateAssemblyPages(model, clientInfo, quoteId);
    return buildPdfFromCanvases(pages);
  }

  function generateAssemblyPdfBlob(model, clientInfo, quoteId) {
    const bytes = generateAssemblyPdfBytes(model, clientInfo, quoteId);
    return new Blob([bytes], { type: 'application/pdf' });
  }

  global.WTG = global.WTG || {};
  global.WTG.AssemblyGuide = {
    buildAssemblySteps,
    generateAssemblyPages,
    generateAssemblyPdfBytes,
    generateAssemblyPdfBlob,
  };
})(window);
