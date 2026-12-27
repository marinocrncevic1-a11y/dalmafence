/* ============================================================================
 * accessories.js — Dalmafence Zero-Bend Laser-Cut Fixturing Arsenal (T1–T8)
 *
 * 100% flat-sheet laser-cut steel assembled purely via precision tab-and-slot
 * joints — ZERO sheet bending (nema savijanja limova)!
 * Every tool matches the welding table's exact:
 *  - Sheet thickness (t = metalThickness)
 *  - Tab-and-slot clearance (c = jointClearance)
 *  - Dog-bone corner relief radius (reliefR = reliefDiameter / 2)
 *  - Recessed chamfered weld tabs (tabProtrusion, tabChamfer)
 *  - Standard fixture hole diameter, grid pitch & side-skirt row spacing
 * ========================================================================== */
(function (global) {
  'use strict';

  const STEEL_DENSITY_KG_PER_MM3 = 7.85e-6;

  const CATEGORIES = [
    { id: 'standard',  nameHr: 'Standard',  nameEn: 'Standard',  descHr: 'Graničnici, V-blok i nosač za moršu',  descEn: 'Stops, V-block & bench vice bracket' },
    { id: 'advanced',  nameHr: 'Napredno',  nameEn: 'Advanced',  descHr: 'Svi 3D kutni alati (L, Mutant, Box)',  descEn: 'All 3D corner squares (L, Mutant, Box)' },
    { id: 'precision', nameHr: 'Precizno',  nameEn: 'Precision', descHr: 'Kutomjeri, hybridi i pomična mjerila', descEn: 'Protractors, hybrids & V-tooth gauges' },
  ];

  // ==========================================================================
  // 17-Tool Approved Zero-Bend Catalog (Standard · Napredno · Precizno)
  // ==========================================================================
  const CATALOG = [
    {
      id: 'fence_stop_100',
      code: 'T1',
      category: 'standard',
      tier: 'simple',
      kind: '3d',
      nameHr: 'Mali 3D Ukrućeni L-Graničnik 100×50×50',
      nameEn: 'Compact 3D Gusseted L-Fence Stop 100×50×50',
      funcHr: 'Kompaktni 4-dijelni 3D graničnik 100×50×50 mm (točno pola velikog): glatka čelna ploha, 50 mm C2C longo prorez u bazi i zidu + 2 bočna rebra (0 savijanja).',
      funcEn: 'Compact 4-part self-gusseted 100×50×50 mm 3D stop with smooth front face, exact 50 mm C2C hole-to-hole slots in base & wall + 2 gussets.',
      subPartsCount: 4,
      dimsLabel: (d) => `100 × ${d.w50Single} × ${d.wall3DH} mm (4 dij.)`,
    },
    {
      id: 'fence_stop_190',
      code: 'T2',
      category: 'standard',
      tier: 'simple',
      kind: '3d',
      nameHr: 'Veliki 3D Ukrućeni L-Graničnik 200×50×50',
      nameEn: 'Large 3D Gusseted L-Fence Stop 200×50×50',
      funcHr: '4-dijelni samoukrućeni 3D graničnik okruglih mjera 200×50×50 mm s glatkom čelnom plohom, 100 mm C2C longo prorezom u bazi i zidu + 2 rebra (0 savijanja).',
      funcEn: '4-part self-gusseted round-size 200×50×50 mm 3D stop with smooth front face, 100 mm C2C hole-to-hole slots in base & wall + 2 gussets.',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × ${d.w50Single} × ${d.wall3DH} mm (4 dij.)`,
    },
    {
      id: 'corner_sq_150',
      code: 'T3',
      category: 'advanced',
      tier: 'simple',
      kind: '3d',
      nameHr: 'Mali 3D L-Kutnik 150×150×50 (Krak 50 mm)',
      nameEn: 'Compact 3D L-Square 150×150×50 (50 mm Arms)',
      funcHr: '5-dijelni 90° kutnik 150×150×50 mm s uskim krakovima 50 mm, vanjskim + unutarnjim zidovima i otvorenim OBA 90° kuta za lak pristup varu kod 45° gerunga.',
      funcEn: '5-part 150×150×50 mm 90° square with slim 50 mm arms, outer & inner walls, and BOTH 90° corners open for 45° miter weld access.',
      subPartsCount: 5,
      dimsLabel: (d) => `150 × 150 × ${d.wall3DH} mm · krak ${d.w50Dual} mm (5 dij.)`,
    },
    {
      id: 'corner_sq_250',
      code: 'T4',
      category: 'advanced',
      tier: 'simple',
      kind: '3d',
      nameHr: 'Veliki 3D L-Kutnik 200×200×50 (Krak 50 mm)',
      nameEn: 'Large 3D L-Square 200×200×50 (50 mm Arms)',
      funcHr: '5-dijelni 90° kutnik okruglih mjera 200×200×50 mm s krakovima 50 mm, vanjskim + unutarnjim zidovima i otvorenim OBA 90° kuta za 45° gerunge dužih okvira.',
      funcEn: '5-part round-size 200×200×50 mm 90° square with 50 mm arms, outer & inner walls, and BOTH 90° corners open for 45° mitered frames.',
      subPartsCount: 5,
      dimsLabel: (d) => `200 × 200 × ${d.wall3DH} mm · krak ${d.w50Dual} mm (5 dij.)`,
    },
    {
      id: 'v_block_50',
      code: 'T5',
      category: 'standard',
      tier: '3d',
      kind: '3d',
      nameHr: 'Kompaktni 3D V-Blok 50×50×34 (4× V-utor)',
      nameEn: 'Compact 3D V-Block 50×50×34 (4-Way V-Notch)',
      funcHr: '5-dijelni niskoprofilni V-blok 50×50×34 mm s 1 centralnom rupom (okretanje u bilo koji kut!) i 4 jednaka V-utora (X i Y os + 90° T-spoj cijevi).',
      funcEn: '5-part low-profile 50×50×34 mm V-block with 1 center pin hole (rotates to any angle!) & 4 matching V-notches (X/Y & 90° T-joints).',
      subPartsCount: 5,
      dimsLabel: (d) => `${d.v50Size} × ${d.v50Size} × 34 mm (5 dij.)`,
    },
    {
      id: 'mutant_sq_100',
      code: 'T6',
      category: 'advanced',
      tier: '3d',
      kind: '3d',
      nameHr: 'Mali Otvoreni "Mutant" 3D Kutnik 100×100×50',
      nameEn: 'Compact Open-Corner "Mutant" Square 100×100×50',
      funcHr: '4-dijelni kompaktni kutnik okrugle mjere 100×100×50 mm s otvorenim 90° vrhom (22×22 mm), BPT bočnim rupama + 50 mm C2C longo prorezima.',
      funcEn: '4-part compact round-size 100×100×50 mm vertical square with 22×22 mm open 90° apex, BPT side holes + 50 mm C2C hole-to-hole slots.',
      subPartsCount: 4,
      dimsLabel: (d) => `100 × 100 × ${d.w50Dual} mm (4 dij.)`,
    },
    {
      id: 'mutant_sq_160',
      code: 'T7',
      category: 'advanced',
      tier: '3d',
      kind: '3d',
      nameHr: 'Veliki Otvoreni "Mutant" 3D Kutnik 200×200×50',
      nameEn: 'Large Open-Corner "Mutant" Square 200×200×50',
      funcHr: '4-dijelni vertikalni kutnik okrugle mjere 200×200×50 mm s otvorenim 90° vrhom (50×50 mm), bočnim redovima rupa (25 mm korak) + 100 mm C2C longo prorezima.',
      funcEn: '4-part round-size 200×200×50 mm vertical square with 50×50 mm open 90° apex, BPT 25 mm side-flange hole rows + 100 mm C2C slots.',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × 200 × ${d.w50Dual} mm (4 dij.)`,
    },
    {
      id: 'box_sq_100',
      code: 'T8',
      category: 'advanced',
      tier: '3d',
      kind: '3d',
      nameHr: 'Mali 3D Box Kutnik 100×100×50 (BPT)',
      nameEn: 'Compact 3D Box Square 100×100×50 (BPT)',
      funcHr: 'Kompaktni 4-dijelni BPT box kutnik 100×100×50 mm s punim 90° vrhom, kutnom rupom + 2 bočna longo proreza (50 mm od kuta), prozorom za stegu + 50 mm C2C baznim i zidnim longo prorezima.',
      funcEn: 'Compact 4-part BPT 100×100×50 mm vertical box square with full 90° apex, corner pin hole + 2 side-flange longo slots (50 mm reach), clamp window & 50 mm C2C base/wall slots.',
      subPartsCount: 4,
      dimsLabel: (d) => `100 × 100 × ${d.w50Dual} mm (4 dij.)`,
    },
    {
      id: 'box_sq_160',
      code: 'T9',
      category: 'advanced',
      tier: '3d',
      kind: '3d',
      nameHr: 'Veliki 3D Box Kutnik 200×200×50 (BPT)',
      nameEn: 'Large 3D Box Square 200×200×50 (BPT)',
      funcHr: '4-dijelni BPT box kutnik okrugle mjere 200×200×50 mm s punim 90° vrhom, 11 bočnih rupa po stranici (25 mm korak) + rupa i 100 mm C2C longo prorez.',
      funcEn: '4-part BPT round-size 200×200×50 mm vertical box square with full 90° apex, 11 side-flange holes/face + pin hole & 100 mm C2C slots.',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × 200 × ${d.w50Dual} mm (4 dij.)`,
    },
    {
      id: 'adj_angle_150',
      code: 'T10',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Mali 3D Podesivi Kutnik 150×150×50 (Kutomjer)',
      nameEn: 'Compact 3D Adjustable Square 150×150×50',
      funcHr: 'Kompaktni 7-dijelni podesivi kutnik 150×150×50 mm (krila 50 mm, 0 savijanja): točan raspon 45°–180° s tvrdim stopovima, lučna longo rupa na r=50 mm (uvijek na rupi stola) + gravura kuteva na disku + 50 mm C2C prorezi.',
      funcEn: 'Compact 7-part 150×150×50 mm zero-bend adjustable square (50 mm wings): exact 45°–180° hard stops, r=50 mm curved arc-slot aligned to table hole + laser-engraved angle dial + 50 mm C2C slots.',
      subPartsCount: 7,
      dimsLabel: (d) => `150 × 150 × ${d.wall3DH} mm · krila ${d.w50Single} mm (7 dij.)`,
    },
    {
      id: 'adj_angle_3d',
      code: 'T11',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Veliki 3D Podesivi Kutnik 200×200×50 (Kutomjer)',
      nameEn: 'Large 3D Adjustable Square 200×200×50',
      funcHr: '7-dijelni mehanizam okruglih mjera 200×200×50 mm (krila 50 mm, 0 savijanja): točan raspon 45°–180° s tvrdim stopovima, lučna longo rupa na r=50 mm (uvijek na rupi stola) + gravura kuteva na disku + 100 mm C2C prorezi.',
      funcEn: '7-part round-size 200×200×50 mm zero-bend adjustable square (50 mm wings): exact 45°–180° hard stops, r=50 mm curved arc-slot aligned to table hole + laser-engraved angle dial + 100 mm C2C slots.',
      subPartsCount: 7,
      dimsLabel: (d) => `200 × 200 × ${d.wall3DH} mm · krila ${d.w50Single} mm (7 dij.)`,
    },
    {
      id: 'u_rack_stop_50',
      code: 'T12',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Mini 3D Zupčasti U-Graničnik 50×50×50 (0–5 cm, korak 5 mm)',
      nameEn: 'Mini 3D V-Tooth Indexing U-Stop 50×50×50 (0–5 cm, 5 mm Step)',
      funcHr: 'Ultra-kompaktni 5-dijelni laserski sustav bez savijanja [oznaka A]: ravna U-ploča 150×100 mm (krak 5 cm, 4 fiksne rupe na 10×5 cm, položeni 5 mm V-zupci + gravura 0–4 cm) + 4-dijelni V-graničnik 50×50×50 i zajednički rez (0 mm).',
      funcEn: 'Ultra-compact 5-part zero-bend laser indexing stop [mark A]: flat 150×100 mm U-plate (5 cm arms, 4 fixed holes on 10×5 cm grid, in-plane 5 mm V-teeth + 0–4 cm scale) + 4-part 50×50×50 V-stop with 0 mm common-line nesting.',
      subPartsCount: 5,
      dimsLabel: (d) => `${d.u50.width} × ${d.u50.height} × ${d.wall3DH} mm · korak 5 mm (5 dij.)`,
    },
    {
      id: 'u_rack_stop_100',
      code: 'T13',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Mali 3D Zupčasti U-Graničnik 100×100×50 (korak 5 mm)',
      nameEn: 'Compact 3D V-Tooth Indexing U-Stop 100×100×50 (5 mm Step)',
      funcHr: 'Kompaktni 5-dijelni laserski sustav bez savijanja [oznaka B]: ravna U-ploča 150×150 mm (krak 10 cm, 6 fiksnih rupa na 50 mm mreži, 20 položenih 5 mm V-zuba + gravura 0–9 cm) + 4-dijelni V-graničnik 50×100×50 s 50 mm C2C prorezima i 2 poveznice.',
      funcEn: 'Compact 5-part zero-bend laser-cut indexing stop [mark B]: flat 150×150 mm U-plate (10 cm arms, 6 fixed holes on 50 mm grid, 20 in-plane 5 mm V-teeth + laser-engraved 0–9 cm scale) + 4-part 50×100×50 V-stop with 50 mm C2C slots & 2 gussets.',
      subPartsCount: 5,
      dimsLabel: (d) => `${d.u100.width} × ${d.u100.height} × ${d.wall3DH} mm · korak 5 mm (5 dij.)`,
    },
    {
      id: 'u_rack_stop_150',
      code: 'T14',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Veliki 3D Zupčasti U-Graničnik 150×150×50 (korak 5 mm)',
      nameEn: 'Large 3D V-Tooth Indexing U-Stop 150×150×50 (5 mm Step)',
      funcHr: '5-dijelni laserski sustav bez savijanja i glodanja [oznaka C]: ravna U-ploča 150×175 mm (krak 15 cm, 4 fiksne rupe na 10×10 cm, 30 V-zuba na 5 mm u tlocrtu + laserska gravura 0–14 cm) + 4-dijelni V-graničnik 50×150×50 s 100 mm longo prorezima i 2 poveznice.',
      funcEn: '5-part zero-bend laser-cut indexing stop [mark C]: flat 150×175 mm U-plate (15 cm arms, 4 fixed holes on 10×10 cm grid, 30 in-plane 5 mm V-teeth + laser-engraved 0–14 cm scale) + 4-part 50×150×50 V-stop with 100 mm C2C slots & 2 gussets.',
      subPartsCount: 5,
      dimsLabel: (d) => `${d.u150.width} × ${d.u150.height} × ${d.wall3DH} mm · korak 5 mm (5 dij.)`,
    },
    {
      id: 'hybrid_angle_150',
      code: 'T15',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Mali Hybrid 3D Podesivi Kutnik + Pomično Mjerilo 150×150×50 (korak 5 mm)',
      nameEn: 'Compact Hybrid 3D Adjustable Protractor + Sliding V-Stop 150×150×50 (5 mm)',
      funcHr: 'Kompaktni 9-dijelni laserski hibrid bez savijanja [oznaka D]: fiksni V-nosač (2 rupe na mreži stola) + mali 150 mm kutomjer 45°–180° s ugrađenim 5 mm V-kanalom, skalom 5→0, graviranim krugom i zajedničkim rezom u nestingu (0 mm).',
      funcEn: 'Compact 9-part zero-bend laser hybrid [mark D]: fixed V-bar (2 holes on table grid) + compact 150 mm 45°–180° protractor with inline 5 mm V-channel, 5→0 scale on open side, engraved angle dial, and 0 mm common-line nesting.',
      subPartsCount: 9,
      dimsLabel: (d) => `270 × 150 × ${d.wall3DH} mm · 45°–180° + 5 cm (9 dij.)`,
    },
    {
      id: 'hybrid_angle_3d',
      code: 'T16',
      category: 'precision',
      tier: 'innovative',
      kind: '3d',
      nameHr: 'Veliki Hybrid 3D Podesivi Kutnik + Pomično Mjerilo 200×200×50 (korak 5 mm)',
      nameEn: 'Large Hybrid 3D Adjustable Protractor + Sliding V-Stop 200×200×50 (5 mm)',
      funcHr: '9-dijelni laserski hibrid bez savijanja [oznaka E]: fiksni V-nosač (2 rupe na 10 cm, bez longo rupe) + veliki 200 mm kutomjer 45°–180° s ugrađenim 5 mm V-kanalom, skalom 10→0 na slobodnoj strani, graviranim krugom i zajedničkim rezom u nestingu (0 mm).',
      funcEn: '9-part zero-bend laser hybrid [mark E]: fixed V-bar (2 holes on 10 cm pitch) + large 200 mm 45°–180° protractor with inline 5 mm V-channel, 10→0 scale on flat open side, engraved angle dial, and 0 mm common-line sheet nesting.',
      subPartsCount: 9,
      dimsLabel: (d) => `320 × 200 × ${d.wall3DH} mm · 45°–180° + 10 cm (9 dij.)`,
    },
    {
      id: 'vice_side_mount',
      code: 'T17',
      category: 'standard',
      tier: 'vice',
      kind: '3d',
      mountOnSideSkirt: true,
      nameHr: 'Bočni Konzolni 3D Nosač za Moršu (u ravnini stola)',
      nameEn: 'Side-Mount Cantilever 3D Bench Vice Bracket (Flush)',
      funcHr: '4-dijelna kompaktna bočna konzola 200×200 mm bez savijanja: zadnja ploča 200×200 mm na mreži bočne stranice, polica 200×200 mm s rubnim rebrima (184 mm čiste širine) i Euro-univerzalnim prorezima za 16/20 standardnih manjih i većih morši (Heuer, York, Unior, Matador, Record, Wilton, Bessey).',
      funcEn: '4-part compact 200×200 mm zero-bend side cantilever bracket: 200×200 mm back plate on table side-skirt grid, flush 200×200 mm shelf with flush outer gussets (184 mm clear width) and Euro-universal slot matrix fitting 16/20 standard small & large vices (Heuer, York, Unior, Matador, Record, Wilton, Bessey).',
      subPartsCount: 4,
      dimsLabel: (d) => `200 × 200 × ${d.skirtH} mm (4 dij., s boka)`,
    },
  ];

  // ==========================================================================
  // Ready-Made Packages (Paketi alata)
  // ==========================================================================
  const PACKAGES = {
    none: {
      id: 'none',
      nameHr: 'Bez pribora',
      nameEn: 'No tools',
      items: {},
    },
    starter: {
      id: 'starter',
      nameHr: 'Start paket',
      nameEn: 'Starter Pack',
      items: {
        fence_stop_100: 2,
        corner_sq_150: 2,
        v_block_50: 2,
        mutant_sq_100: 2,
        box_sq_100: 2,
        adj_angle_150: 1,
        u_rack_stop_50: 1,
        u_rack_stop_100: 1,
        hybrid_angle_150: 1,
      },
    },
    pro: {
      id: 'pro',
      nameHr: 'Pro paket',
      nameEn: 'Pro Pack',
      items: {
        fence_stop_100: 2,
        fence_stop_190: 2,
        corner_sq_150: 2,
        corner_sq_250: 2,
        v_block_50: 2,
        mutant_sq_100: 2,
        mutant_sq_160: 2,
        box_sq_100: 2,
        box_sq_160: 2,
        adj_angle_150: 1,
        adj_angle_3d: 1,
        u_rack_stop_50: 1,
        u_rack_stop_100: 1,
        u_rack_stop_150: 1,
        hybrid_angle_150: 1,
        hybrid_angle_3d: 1,
      },
    },
    master: {
      id: 'master',
      nameHr: 'Majstor + Morša',
      nameEn: 'Master + Vice Pack',
      items: {
        fence_stop_100: 2,
        fence_stop_190: 2,
        corner_sq_150: 2,
        corner_sq_250: 2,
        v_block_50: 2,
        mutant_sq_100: 2,
        mutant_sq_160: 2,
        box_sq_100: 2,
        box_sq_160: 2,
        adj_angle_150: 1,
        adj_angle_3d: 1,
        u_rack_stop_50: 1,
        u_rack_stop_100: 1,
        u_rack_stop_150: 1,
        hybrid_angle_150: 1,
        hybrid_angle_3d: 1,
        vice_side_mount: 1,
      },
    },
  };

  function getDefaultQuantities() {
    const out = {};
    for (const item of CATALOG) out[item.id] = 0;
    return out;
  }

  function detectActivePackage(qtyMap) {
    const q = qtyMap || {};
    for (const pkgKey of Object.keys(PACKAGES)) {
      const pkg = PACKAGES[pkgKey].items;
      let match = true;
      for (const item of CATALOG) {
        const cur = Math.max(0, parseInt(q[item.id], 10) || 0);
        const exp = pkg[item.id] || 0;
        if (cur !== exp) {
          match = false;
          break;
        }
      }
      if (match) return pkgKey;
    }
    return 'custom';
  }

  function getAccessoryParams(cfg) {
    const t = Math.max(2, Math.min(30, Number(cfg.metalThickness) || 8));
    const c = Math.max(0, Math.min(2.5, Number(cfg.jointClearance) || 0.2));
    const uStopClearance = (cfg.uStopClearance != null && !isNaN(Number(cfg.uStopClearance)))
      ? Math.max(0, Math.min(2.0, Number(cfg.uStopClearance)))
      : 0;
    const reliefR = Math.max(0.5, (Number(cfg.reliefDiameter) || 2) / 2);
    const holeDia = Math.max(6, Math.min(40, Number(cfg.holeDiameter) || 16));
    const pitch = Math.max(25, Math.min(200, Number(cfg.pitch) || 50));
    const edgeMargin = Math.max(15, Math.min(100, Number(cfg.edgeMargin) || (pitch / 2)));
    const skirtH = Math.max(100, Math.min(350, Number(cfg.skirtHeight) || 200));
    const slotW = +(holeDia + 0.5).toFixed(2);
    // Strict 50 mm modular width standard (only expands if Ø22/Ø28 + thick walls physically require extra width)
    const w50Single = Math.max(50, Math.ceil((slotW + t + 14) / 2) * 2);
    const w50Dual   = Math.max(50, Math.ceil((slotW + 2 * t + 8) / 2) * 2);
    const v50Size   = Math.max(50, Math.ceil((holeDia + 2 * t + 10) / 5) * 5);
    const tabRecess = Math.round(Math.max(0.8, Math.min(4.0, t * 0.25)) * 10) / 10;
    const tabProtrusion = Math.round(Math.max(t * 0.55, t - tabRecess) * 10) / 10;
    const tabChamfer = Math.round(Math.max(0.6, Math.min(3.5, t * 0.20, tabProtrusion * 0.42)) * 10) / 10;
    const wall3DH = Math.max(50, Math.ceil((t + slotW + 12) / 5) * 5);
    const computeURack = (sizeMode) => {
      const isMini = sizeMode === '50';
      const isSmall = sizeMode === '100';
      const notchD = t + c * 0.5;
      // Centered V-stop slot/hole (x=0, ±slotW/2) must clear BOTH right wall weld notches (notchD) AND left V-teeth
      const minHalfC = Math.ceil(slotW / 2 + notchD + uStopClearance + 5.5);
      const wChan = Math.max(w50Single, minHalfC * 2);
      const halfC = wChan / 2;
      // holeX is ALWAYS an exact integer multiple of table pitch so (-holeX, 0, +holeX) ALL land dead-center on table holes!
      const minHoleX = halfC + holeDia / 2 + 12;
      const holeX = Math.max(pitch, Math.ceil(minHoleX / pitch) * pitch);
      const xOut = holeX + Math.max(25, Math.ceil(holeDia / 2 + 12));
      // Exact round U-plate heights: Mini T12 = 150×100 (50+50), Small T13 = 150×150 (100+50), Large T14 = 150×175 (150+25)!
      const botBar = (isMini || isSmall) ? 50 : 25;
      const baseArm = isMini ? 50 : (isSmall ? 100 : 150);
      const targetC2C = isMini ? 0 : (isSmall ? (pitch <= 50 ? 50 : 0) : 100);
      const neededArm = isMini
        ? Math.ceil((holeDia + 2 * t + 10) / 10) * 10
        : (targetC2C > 0
          ? Math.ceil((targetC2C + slotW + 2 * t + 8) / 10) * 10
          : Math.ceil((slotW + 2 * t + 28) / 10) * 10);
      const armLen = Math.max(baseArm, neededArm);
      const holeRowYs = isMini
        ? (pitch > 50 ? [armLen / 2] : [armLen / 2 - 50, armLen / 2])
        : (isSmall
          ? (pitch > 50 ? [armLen / 2] : [armLen / 2 - 75, armLen / 2 - 25, armLen / 2 + 25])
          : [armLen / 2 - 50, armLen / 2 + 50]);
      return { wChan, halfC, holeX, xOut, botBar, armLen, holeRowYs, targetC2C, isMini, width: xOut * 2, height: armLen + botBar };
    };
    const u50 = computeURack('50');
    const u100 = computeURack('100');
    const u150 = computeURack('150');
    return { t, c, uStopClearance, reliefR, holeDia, pitch, edgeMargin, skirtH, slotW, w50Single, w50Dual, v50Size, tabRecess, tabProtrusion, tabChamfer, wall3DH, u50, u100, u150 };
  }

  function pushAccChamferedTab(pts, ax, ay, bx, by, depth, chamfer) {
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.2 || depth <= 0.1) return;
    const tx = (bx - ax) / len;
    const ty = (by - ay) / len;
    const nx = ty;
    const ny = -tx;
    const ch = Math.max(0, Math.min(Number(chamfer) || 0, depth * 0.45, len * 0.28));
    pts.push({ x: ax, y: ay });
    if (ch > 0.15) {
      pts.push({ x: ax + nx * (depth - ch), y: ay + ny * (depth - ch) });
      pts.push({ x: ax + tx * ch + nx * depth, y: ay + ty * ch + ny * depth });
      pts.push({ x: bx - tx * ch + nx * depth, y: by - ty * ch + ny * depth });
      pts.push({ x: bx + nx * (depth - ch), y: by + ny * (depth - ch) });
    } else {
      pts.push({ x: ax + nx * depth, y: ay + ny * depth });
      pts.push({ x: bx + nx * depth, y: by + ny * depth });
    }
    pts.push({ x: bx, y: by });
  }

  // Append clean OPEN inward perimeter notches along CCW edge (x1,y1)->(x2,y2)
  function appendOpenNotchedEdgePts(pts, x1, y1, x2, y2, features, notchDepth) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1e-4) return;
    const tx = (x2 - x1) / len, ty = (y2 - y1) / len;
    const inX = -ty, inY = tx;
    const pt = (s, d) => ({ x: x1 + tx * s + inX * d, y: y1 + ty * s + inY * d });
    const sorted = (features || [])
      .filter(f => f.lo > 0.5 && f.hi < len - 0.5 && f.hi > f.lo + 0.5)
      .sort((a, b) => a.lo - b.lo);
    pts.push(pt(0, 0));
    for (const f of sorted) {
      pts.push(pt(f.lo, 0), pt(f.lo, notchDepth), pt(f.hi, notchDepth), pt(f.hi, 0));
    }
    pts.push(pt(len, 0));
  }

  function pushOpenNotchedLinePrims(prims, x1, y1, x2, y2, features, notchDepth) {
    const tmp = [];
    appendOpenNotchedEdgePts(tmp, x1, y1, x2, y2, features, notchDepth);
    for (let i = 0; i < tmp.length - 1; i++) {
      const a = tmp[i], b = tmp[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
        prims.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
  }

  function normAngle2Pi(a) {
    const T = Math.PI * 2;
    let r = a % T;
    return r < 0 ? r + T : r;
  }

  function makeLetterStamp(sf, letter, cx, cy, height) {
    if (!sf || !letter) return [];
    const tw = sf.measureTextWidth(letter, height);
    return sf.textToSegments(letter, cx - tw / 2, cy - height / 2, height);
  }

  function buildVertPillSlotPrimitives(cx, cy, w, h) {
    const r = Math.max(1, w / 2);
    const halfStraight = Math.max(0.5, (h - w) / 2);
    const xL = cx - r, xR = cx + r;
    const yB = cy - halfStraight, yT = cy + halfStraight;
    return [
      { type: 'LINE', x1: xR, y1: yB, x2: xR, y2: yT },
      { type: 'ARC',  cx, cy: yT, r, startAngle: 0, endAngle: Math.PI, ccw: true },
      { type: 'LINE', x1: xL, y1: yT, x2: xL, y2: yB },
      { type: 'ARC',  cx, cy: yB, r, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
    ];
  }

  function buildAngledPillSlotPrimitives(cx, cy, len, w, ang) {
    const r = Math.max(1, w / 2);
    const hs = Math.max(0.5, (len - w) / 2);
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const nx = -uy, ny = ux;
    const p1x = cx - ux * hs, p1y = cy - uy * hs;
    const p2x = cx + ux * hs, p2y = cy + uy * hs;
    const a2s = normAngle2Pi(ang - Math.PI / 2);
    const a2e = a2s + Math.PI;
    const a1s = normAngle2Pi(ang + Math.PI / 2);
    const a1e = a1s + Math.PI;
    return [
      { type: 'LINE', x1: p1x - nx * r, y1: p1y - ny * r, x2: p2x - nx * r, y2: p2y - ny * r },
      { type: 'ARC',  cx: p2x, cy: p2y, r, startAngle: a2s, endAngle: a2e, ccw: true },
      { type: 'LINE', x1: p2x + nx * r, y1: p2y + ny * r, x2: p1x + nx * r, y2: p1y + ny * r },
      { type: 'ARC',  cx: p1x, cy: p1y, r, startAngle: a1s, endAngle: a1e, ccw: true },
    ];
  }

  function buildArcSlotPrimitives(cx, cy, R, halfW, aStart, aEnd) {
    const rOut = R + halfW;
    const rIn = Math.max(2, R - halfW);
    const capEndX = cx + R * Math.cos(aEnd);
    const capEndY = cy + R * Math.sin(aEnd);
    const capStartX = cx + R * Math.cos(aStart);
    const capStartY = cy + R * Math.sin(aStart);
    return [
      { type: 'ARC', cx, cy, r: rOut, startAngle: aStart, endAngle: aEnd, ccw: true },
      { type: 'ARC', cx: capEndX, cy: capEndY, r: halfW, startAngle: aEnd, endAngle: aEnd + Math.PI, ccw: true },
      { type: 'ARC', cx, cy, r: rIn, startAngle: aEnd, endAngle: aStart, ccw: false },
      { type: 'ARC', cx: capStartX, cy: capStartY, r: halfW, startAngle: aStart + Math.PI, endAngle: aStart + Math.PI * 2, ccw: true },
    ];
  }

  function buildRoundedTriWindow(verts, cornerR) {
    const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const data = [];
    for (let i = 0; i < 3; i++) {
      const pPrev = verts[(i + 2) % 3], pCur = verts[i], pNext = verts[(i + 1) % 3];
      const lIn = dist(pPrev, pCur), lOut = dist(pCur, pNext);
      if (lIn < 5 || lOut < 5) return [];
      const v1x = (pPrev.x - pCur.x) / lIn, v1y = (pPrev.y - pCur.y) / lIn;
      const v2x = (pNext.x - pCur.x) / lOut, v2y = (pNext.y - pCur.y) / lOut;
      const alpha = Math.acos(Math.max(-0.999, Math.min(0.999, v1x * v2x + v1y * v2y))) / 2;
      const tanA = Math.tan(alpha), sinA = Math.sin(alpha);
      const rSafe = Math.min(cornerR, Math.min(lIn, lOut) * 0.32 * tanA);
      const d = rSafe / tanA;
      const t1 = { x: pCur.x + v1x * d, y: pCur.y + v1y * d };
      const t2 = { x: pCur.x + v2x * d, y: pCur.y + v2y * d };
      const bx = v1x + v2x, by = v1y + v2y, bl = Math.hypot(bx, by) || 1;
      const ox = pCur.x + (bx / bl) * (rSafe / sinA);
      const oy = pCur.y + (by / bl) * (rSafe / sinA);
      data.push({ t1, t2, ox, oy, r: rSafe, a1: normAngle2Pi(Math.atan2(t1.y - oy, t1.x - ox)), a2: normAngle2Pi(Math.atan2(t2.y - oy, t2.x - ox)) });
    }
    const prims = [];
    for (let i = 0; i < 3; i++) {
      const cur = data[i], nxt = data[(i + 1) % 3];
      prims.push({ type: 'LINE', x1: cur.t2.x, y1: cur.t2.y, x2: nxt.t1.x, y2: nxt.t1.y });
      if (nxt.r > 0.3) {
        prims.push({ type: 'ARC', cx: nxt.ox, cy: nxt.oy, r: nxt.r, startAngle: nxt.a1, endAngle: nxt.a2, ccw: true });
      }
    }
    return prims;
  }

  /**
   * Helper: Build a 5-Part Zero-Bend Dual-Wall 90° L-Square with 50 mm Arms &
   * OPEN Weld-Access Relief in BOTH Outer & Inner 90° Corners (T2 & T3)!
   */
  function buildDualWallLSquare(opts, p, helpers) {
    const { idPref, codePref, L, H } = opts;
    const { t, c, reliefR, holeDia, pitch, slotW, wall3DH } = p;
    const { polygonToPrimitives, buildPillSlotPrimitives } = helpers;
    const subParts = [];
    const assembly3D = [];

    const legW = p.w50Dual; // Exact 50 mm arm width for Ø16, t <= 12 mm!
    const xIn = -L / 2 + legW;
    const yIn = -H / 2 + legW;
    const cx0 = -L / 2 + legW / 2;
    const cy0 = -H / 2 + legW / 2;

    // One arm's longo slot extends ALL THE WAY into the shared corner hole (cx0, cy0) —
    // eliminating the separate corner hole while keeping a solid steel bridge to the shorter perpendicular slot!
    const lHoles = [];
    const lCutouts = [];
    const anchorHole = [cx0, cy0];

    if (L >= 180) {
      // T4 (200×200): long horizontal 150 mm C2C slot from shared corner (0) -> +150 (4 holes); shorter vertical 100 mm C2C slot (+50..+150, 3 holes)!
      lCutouts.push(buildPillSlotPrimitives(cx0 + 75, cy0, 150 + slotW, slotW));
      lCutouts.push(buildVertPillSlotPrimitives(cx0, cy0 + 100, slotW, 100 + slotW));
    } else {
      // T3 (150×150): long horizontal 100 mm C2C slot from shared corner (0) -> +100 (3 holes); shorter vertical 50 mm C2C slot (+50..+100, 2 holes)!
      lCutouts.push(buildPillSlotPrimitives(cx0 + 50, cy0, 100 + slotW, slotW));
      lCutouts.push(buildVertPillSlotPrimitives(cx0, cy0 + 75, slotW, 50 + slotW));
    }

    const outCut = 18; // Outer 90° corner open for 45° miter weld access!
    const inCut = 14;  // Inner 90° corner open for 45° miter weld access!
    const tabW = L >= 180 ? 20 : 18;
    const hNotch = (tabW + c) / 2;
    const notchD = t + c * 0.5;
    const yBody = -wall3DH / 2 + t;

    const olStart = -L / 2 + outCut;
    const olLen = L / 2 - olStart;
    const olMid = (olStart + L / 2) / 2;
    const outerLongTabXs = L >= 180 ? [-28, 44] : [-30, 36];

    const osStart = -H / 2 + outCut;
    const osLen = H / 2 - osStart;
    const osMid = (osStart + H / 2) / 2;
    const outerShortTabYs = H >= 170 ? [-28, 44] : [-30, 36];

    const ilStart = xIn + inCut;
    const ilLen = L / 2 - ilStart;
    const ilMid = (ilStart + L / 2) / 2;
    const innerLongTabXs = ilLen >= 115 ? [ilStart + ilLen * 0.28, ilStart + ilLen * 0.72] : [ilMid];

    const isStart = yIn + inCut;
    const isLen = H / 2 - isStart;
    const isMid = (isStart + H / 2) / 2;
    const innerShortTabYs = isLen >= 115 ? [isStart + isLen * 0.28, isStart + isLen * 0.72] : [isMid];

    // 1) L-Base Plate CCW contour with OPEN notches on all 4 wall edges + BOTH corners relieved for 45° miter welds!
    const lPts = [];
    appendOpenNotchedEdgePts(
      lPts, olStart, -H / 2, L / 2, -H / 2,
      outerLongTabXs.map(tx => ({ lo: tx - olStart - hNotch, hi: tx - olStart + hNotch })),
      notchD
    );
    appendOpenNotchedEdgePts(
      lPts, L / 2, yIn, ilStart, yIn,
      [...innerLongTabXs].reverse().map(tx => ({ lo: L / 2 - tx - hNotch, hi: L / 2 - tx + hNotch })),
      notchD
    );
    // Inner 90° miter weld-relief notch (leaves >= 11 mm steel around corner hole!)
    lPts.push({ x: xIn + 4, y: yIn - 5 }, { x: xIn - 5, y: yIn + 4 });
    appendOpenNotchedEdgePts(
      lPts, xIn, isStart, xIn, H / 2,
      innerShortTabYs.map(ty => ({ lo: ty - isStart - hNotch, hi: ty - isStart + hNotch })),
      notchD
    );
    appendOpenNotchedEdgePts(
      lPts, -L / 2, H / 2, -L / 2, osStart,
      [...outerShortTabYs].reverse().map(ty => ({ lo: H / 2 - ty - hNotch, hi: H / 2 - ty + hNotch })),
      notchD
    );

    const makeStraightWall = (len, mid, absTabCoords) => {
      const pts = [{ x: -len / 2, y: yBody }];
      for (const tc of absTabCoords) {
        const lx = tc - mid;
        pushAccChamferedTab(pts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      }
      pts.push({ x: len / 2, y: yBody }, { x: len / 2, y: wall3DH / 2 }, { x: -len / 2, y: wall3DH / 2 });
      return pts;
    };

    subParts.push({ subId: `${idPref}_base`,  codeName: `${codePref} L-BASE`,     width: L, height: H, perToolQty: 1, areaFactor: 0.56, outer: polygonToPrimitives(lPts, reliefR), cutouts: lCutouts, holes: lHoles, engrave: [] });
    subParts.push({ subId: `${idPref}_out_l`, codeName: `${codePref} OUT WALL L`, width: Math.round(olLen), height: wall3DH, perToolQty: 1, outer: polygonToPrimitives(makeStraightWall(olLen, olMid, outerLongTabXs), reliefR), cutouts: [], holes: [], engrave: [] });
    subParts.push({ subId: `${idPref}_out_s`, codeName: `${codePref} OUT WALL S`, width: Math.round(osLen), height: wall3DH, perToolQty: 1, outer: polygonToPrimitives(makeStraightWall(osLen, osMid, outerShortTabYs), reliefR), cutouts: [], holes: [], engrave: [] });
    subParts.push({ subId: `${idPref}_in_l`,  codeName: `${codePref} IN WALL L`,  width: Math.round(ilLen), height: wall3DH, perToolQty: 1, outer: polygonToPrimitives(makeStraightWall(ilLen, ilMid, innerLongTabXs), reliefR), cutouts: [], holes: [], engrave: [] });
    subParts.push({ subId: `${idPref}_in_s`,  codeName: `${codePref} IN WALL S`,  width: Math.round(isLen), height: wall3DH, perToolQty: 1, outer: polygonToPrimitives(makeStraightWall(isLen, isMid, innerShortTabYs), reliefR), cutouts: [], holes: [], engrave: [] });

    assembly3D.push({ subId: `${idPref}_base`,  orient: 'flat',   pos: [0, 0, t / 2],                      explode: [  0,   0,  8] });
    assembly3D.push({ subId: `${idPref}_out_l`, orient: 'wallXZ', pos: [olMid, -H / 2 + t / 2, wall3DH / 2], explode: [  0, -24, 32] });
    assembly3D.push({ subId: `${idPref}_out_s`, orient: 'wallYZ', pos: [-L / 2 + t / 2, osMid, wall3DH / 2], explode: [-24,   0, 32] });
    assembly3D.push({ subId: `${idPref}_in_l`,  orient: 'wallXZ', pos: [ilMid, yIn - t / 2, wall3DH / 2],    explode: [ 12,  22, 36] });
    assembly3D.push({ subId: `${idPref}_in_s`,  orient: 'wallYZ', pos: [xIn - t / 2, isMid, wall3DH / 2],    explode: [ 22,  12, 36] });

    return { subParts, assembly3D, anchorHole };
  }

  /**
   * Helper: Build a 4-Part Round-Size (100×100×50 or 200×200×50 mm) Vertical Box / Open-Corner Mutant Square (T5, T6 & T7)
   */
  function buildVerticalBoxSquare(opts, p, helpers) {
    const { idPref, prefix, L, openApex } = opts;
    const { t, c, reliefR, holeDia, slotW } = p;
    const { polygonToPrimitives, buildPillSlotPrimitives } = helpers;
    const subParts = [];
    const assembly3D = [];

    const H = L;
    const W = p.w50Dual; // Strict 50 mm width!
    const isSmall = L <= 110;
    const apexCut = openApex ? (isSmall ? 22 : 50) : 0;
    const blunt = isSmall ? 18 : 20;
    const tabLen = isSmall ? 14 : 22;
    const halfT = tabLen / 2, halfN = (tabLen + c) / 2;
    const notchD = t + c * 0.5;
    const cornerTabW = Math.min(18, Math.max(12, Math.round((W - 2 * t) * 0.44)));

    const botTabXs = isSmall
      ? (openApex ? [-10, 28] : [-24, 24])
      : (openApex ? [-24, 24, 70] : [-66, 0, 66]);
    const wallTabZs = isSmall
      ? (openApex ? [38, 78] : [26, 74])
      : (openApex ? [74, 124, 170] : [34, 100, 166]);

    // 1) Side Flanges (×2) with clean OPEN perimeter notches, BPT-style 25 mm side fixture hole rows & clamp window!
    const fPts = [];
    appendOpenNotchedEdgePts(fPts, -L / 2 + apexCut, -H / 2, L / 2, -H / 2, botTabXs.map(bx => ({ lo: bx - (-L / 2 + apexCut) - halfN, hi: bx - (-L / 2 + apexCut) + halfN })), notchD);
    fPts.push({ x: L / 2, y: -H / 2 + blunt }, { x: -L / 2 + blunt, y: H / 2 });
    appendOpenNotchedEdgePts(fPts, -L / 2, H / 2, -L / 2, -H / 2 + apexCut, [...wallTabZs].reverse().map(wz => ({ lo: H / 2 - (wz - H / 2) - halfN, hi: H / 2 - (wz - H / 2) + halfN })), notchD);
    if (apexCut > 0) fPts.push({ x: -L / 2 + apexCut, y: -H / 2 + apexCut });

    const flangeHoles = [];
    const railOff = t + holeDia / 2 + (isSmall ? 5 : 6);
    const fRowY = -H / 2 + railOff;
    const fColX = -L / 2 + railOff;
    const fStep = holeDia <= 16 ? 25 : Math.max(30, Math.ceil((holeDia + 9) / 5) * 5);
    const hypConst = blunt; // Hypotenuse runs (-L/2+blunt, +H/2) -> (+L/2, -H/2+blunt) => x + y = +blunt
    const canPlaceFlangeHole = (hx, hy) => {
      if (hx < -L / 2 + notchD + holeDia / 2 + 3.5 || hx > L / 2 - holeDia / 2 - 4.5) return false;
      if (hy < -H / 2 + notchD + holeDia / 2 + 3.5 || hy > H / 2 - holeDia / 2 - 4.5) return false;
      if (openApex && hx < -L / 2 + apexCut + holeDia / 2 + 3.5 && hy < -H / 2 + apexCut + holeDia / 2 + 3.5) return false;
      const distHyp = (hypConst - (hx + hy)) * Math.SQRT1_2;
      return distHyp >= holeDia / 2 + 4.5;
    };
    const seenFH = new Set();
    const pushFH = (hx, hy) => {
      const k = `${Math.round(hx * 2)}_${Math.round(hy * 2)}`;
      if (seenFH.has(k) || !canPlaceFlangeHole(hx, hy)) return;
      seenFH.add(k);
      flangeHoles.push({ x: hx, y: hy, d: holeDia, kind: 'fixture' });
    };
    const fCutouts = [];
    if (isSmall && !openApex) {
      // T8 (Mali Box 100×100×50): bottom side-flange longo slot extends ALL THE WAY into the shared corner hole (fColX, fRowY),
      // while the vertical side-flange slot stays shorter above it with a clean solid steel bridge!
      const slotMin = Math.max(fColX + 25, fColX + holeDia + 7);
      const slotMax = Math.min(
        fColX + 50,
        hypConst - fRowY - (slotW / 2 + 4.5) * Math.SQRT2,
        L / 2 - slotW / 2 - 4.5
      );
      if (slotMax - fColX >= 10) {
        const longCtr = (fColX + slotMax) / 2;
        const longLen = (slotMax - fColX) + slotW;
        fCutouts.push(buildPillSlotPrimitives(longCtr, fRowY, longLen, slotW));
      } else {
        pushFH(fColX, fRowY);
      }
      if (slotMax - slotMin >= 8) {
        const sc = (slotMin + slotMax) / 2;
        const sl = (slotMax - slotMin) + slotW;
        fCutouts.push(buildVertPillSlotPrimitives(fColX, sc, slotW, sl));
      } else {
        pushFH(fColX, slotMax);
      }
    } else if (openApex) {
      const startBotX = -L / 2 + apexCut + holeDia / 2 + (isSmall ? 5 : 6);
      for (let hx = startBotX; hx <= L / 2 - holeDia / 2 - 4.5; hx += fStep) pushFH(hx, fRowY);
      const startLeftY = -H / 2 + apexCut + holeDia / 2 + (isSmall ? 5 : 6);
      for (let hy = startLeftY; hy <= H / 2 - holeDia / 2 - 4.5; hy += fStep) pushFH(fColX, hy);
    } else {
      for (let hx = fColX; hx <= L / 2 - holeDia / 2 - 4.5; hx += fStep) pushFH(hx, fRowY);
      for (let hy = fRowY + fStep; hy <= H / 2 - holeDia / 2 - 4.5; hy += fStep) pushFH(fColX, hy);
    }

    const winPad = Math.max(railOff + holeDia / 2 + (isSmall ? 6 : 7), openApex ? (apexCut + 8) : 38);
    const wAx = -L / 2 + winPad;
    const wAy = -H / 2 + winPad;
    const hypWin = hypConst - Math.SQRT2 * (isSmall ? 10 : 13);
    const wBx = hypWin - wAy;
    const wCy = hypWin - wAx;
    if (wBx - wAx >= 26 && wCy - wAy >= 26) {
      const triWin = buildRoundedTriWindow([{ x: wAx, y: wAy }, { x: wBx, y: wAy }, { x: wAx, y: wCy }], isSmall ? 6 : 10);
      if (triWin.length > 0) {
        triWin.areaMm2 = 0.5 * (wBx - wAx) * (wCy - wAy);
        fCutouts.push(triWin);
      }
    }

    // 2) Bottom Base Plate (×1) with EXACT HOLE-TO-HOLE longo slot (50 mm C2C on 100×100, 100 mm C2C on 200×200!)
    const bStart = -L / 2 + apexCut, bEnd = L / 2;
    const bLen = bEnd - bStart, bMidX = (bStart + bEnd) / 2;
    const yIn = W / 2 - t;
    const bPts = [{ x: -bLen / 2, y: -yIn }];
    for (const bx of botTabXs) pushAccChamferedTab(bPts, bx - bMidX - halfT, -yIn, bx - bMidX + halfT, -yIn, p.tabProtrusion, p.tabChamfer);
    bPts.push({ x: bLen / 2, y: -yIn }, { x: bLen / 2, y: yIn });
    for (const bx of [...botTabXs].reverse()) pushAccChamferedTab(bPts, bx - bMidX + halfT, yIn, bx - bMidX - halfT, yIn, p.tabProtrusion, p.tabChamfer);
    if (!openApex) {
      bPts.push(
        { x: -bLen / 2, y: yIn },
        { x: -bLen / 2, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + notchD, y: cornerTabW / 2 + c / 2 },
        { x: -bLen / 2 + notchD, y: -(cornerTabW / 2 + c / 2) },
        { x: -bLen / 2, y: -(cornerTabW / 2 + c / 2) }
      );
    } else {
      bPts.push({ x: -bLen / 2, y: yIn });
    }
    const baseCutouts = [];
    const baseHoles = [];
    let anchorHole = [bMidX, 0];
    if (isSmall && openApex) {
      // T6 (100×100 Mutant, bLen = 78 mm): exact 50 mm C2C hole-to-hole slot (cap centers at bMidX - 25 & bMidX + 25!)
      const c2c = (50 + slotW <= bLen - 8) ? 50 : Math.max(20, bLen - slotW - 10);
      baseCutouts.push(buildPillSlotPrimitives(0, 0, c2c + slotW, slotW));
      anchorHole = [bMidX - c2c / 2, 0];
    } else if (isSmall && !openApex) {
      // T8 (100×100 Box BPT, bStart=-50..+50, clear interior -50+t..+50): exact 50 mm C2C slot centered at +t/2!
      const c2c = (50 + slotW <= bLen - t - 10) ? 50 : Math.max(16, bLen - t - slotW - 10);
      const slotCx = t / 2;
      baseCutouts.push(buildPillSlotPrimitives(slotCx, 0, c2c + slotW, slotW));
      anchorHole = [slotCx - c2c / 2, 0]; // -21 mm & +29 mm -> hits 2 adjacent 50 mm table holes dead-center!
    } else if (openApex) {
      // T7 (200×200 Mutant, bStart=-50..+100, bMidX=+25): exact 100 mm C2C slot (caps at -25, +25, +75!)
      baseCutouts.push(buildPillSlotPrimitives(0, 0, 100 + slotW, slotW));
      anchorHole = [bMidX - 50, 0]; // -25 mm -> hits -25, +25, +75 dead-center!
    } else {
      // T9 (200×200 Box, bStart=-100..+100, bMidX=0): pin hole at -75 + exact 100 mm C2C slot from -25 to +75!
      baseHoles.push({ x: -75, y: 0, d: holeDia, kind: 'fixture' });
      baseCutouts.push(buildPillSlotPrimitives(25, 0, 100 + slotW, slotW));
      anchorHole = [-75, 0]; // hits -75, -25, +25, +75 dead-center!
    }

    // 3) Vertical Working Wall (×1) with EXACT HOLE-TO-HOLE vertical longo slot!
    const wStartZ = apexCut, wEndZ = H;
    const wH = wEndZ - wStartZ, wMidZ = (wStartZ + wEndZ) / 2;
    const xInW = W / 2 - t;
    const wPts = [];
    if (!openApex) {
      wPts.push({ x: -xInW, y: -wH / 2 + t });
      pushAccChamferedTab(wPts, -cornerTabW / 2, -wH / 2 + t, cornerTabW / 2, -wH / 2 + t, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: xInW, y: -wH / 2 + t });
    } else {
      wPts.push({ x: -xInW, y: -wH / 2 }, { x: xInW, y: -wH / 2 });
    }
    for (const wz of wallTabZs) pushAccChamferedTab(wPts, xInW, wz - wMidZ - halfT, xInW, wz - wMidZ + halfT, p.tabProtrusion, p.tabChamfer);
    wPts.push({ x: xInW, y: wH / 2 }, { x: -xInW, y: wH / 2 });
    for (const wz of [...wallTabZs].reverse()) pushAccChamferedTab(wPts, -xInW, wz - wMidZ + halfT, -xInW, wz - wMidZ - halfT, p.tabProtrusion, p.tabChamfer);
    const wallCutouts = [];
    const wallHoles = [];
    if (isSmall && openApex) {
      const c2c = (50 + slotW <= wH - 8) ? 50 : Math.max(20, wH - slotW - 10);
      wallCutouts.push(buildVertPillSlotPrimitives(0, 0, slotW, c2c + slotW));
    } else if (isSmall && !openApex) {
      const c2c = (50 + slotW <= wH - t - 10) ? 50 : Math.max(16, wH - t - slotW - 10);
      wallCutouts.push(buildVertPillSlotPrimitives(0, t / 2, slotW, c2c + slotW));
    } else if (openApex) {
      wallCutouts.push(buildVertPillSlotPrimitives(0, 0, slotW, 100 + slotW));
    } else {
      wallHoles.push({ x: 0, y: -75, d: holeDia, kind: 'fixture' });
      wallCutouts.push(buildVertPillSlotPrimitives(0, 25, slotW, 100 + slotW));
    }

    subParts.push({ subId: `${idPref}_flange`, codeName: `${prefix} FLANGE`, width: L, height: H, perToolQty: 2, areaFactor: 0.52, outer: polygonToPrimitives(fPts, reliefR), cutouts: fCutouts, holes: flangeHoles, engrave: [] });
    subParts.push({ subId: `${idPref}_base`,   codeName: `${prefix} BASE`,   width: bLen, height: W, perToolQty: 1, outer: polygonToPrimitives(bPts, reliefR), cutouts: baseCutouts, holes: baseHoles, engrave: [] });
    subParts.push({ subId: `${idPref}_wall`,   codeName: `${prefix} WALL`,   width: W, height: wH, perToolQty: 1, outer: polygonToPrimitives(wPts, reliefR), cutouts: wallCutouts, holes: wallHoles, engrave: [] });

    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0, -W / 2 + t / 2, H / 2], explode: [0, -28, 22] });
    assembly3D.push({ subId: `${idPref}_flange`, orient: 'wallXZ', pos: [0,  W / 2 - t / 2, H / 2], explode: [0,  28, 22] });
    assembly3D.push({ subId: `${idPref}_base`,   orient: 'flat',   pos: [bMidX, 0, t / 2],          explode: [0,   0,  6] });
    assembly3D.push({ subId: `${idPref}_wall`,   orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wMidZ], explode: [-28, 0, 22] });

    return { subParts, assembly3D, anchorHole };
  }

  /**
   * Build exact laser-cut sub-part templates & 3D assemblies for any tool (T1–T8)
   */
  function buildToolTemplate(toolId, cfg, helpers) {
    const p = getAccessoryParams(cfg);
    const { t, c, reliefR, holeDia, pitch, edgeMargin, skirtH, slotW } = p;
    const { polygonToPrimitives, buildRectSlotPrimitives, buildPillSlotPrimitives } = helpers;

    let subParts = [];
    let assembly3D = [];
    let anchorHole = [0, 0];

    if (toolId === 'fence_stop_100' || toolId === 'fence_stop_190') {
      // ======================================================================
      // T1 (100×50×50) & T2 (200×50×50): 3D GUSSETED L-FENCE STOPS (4-Part Zero-Bend!)
      //   Exact round 100/200×50×50 mm + smooth front face + 50/100 mm C2C slots + 2 gussets!
      // ======================================================================
      const isSmallStop = toolId === 'fence_stop_100';
      const idPref = isSmallStop ? 'acc_t1s' : 'acc_t1';
      const codePref = isSmallStop ? 'T1' : 'T2';
      const L = isSmallStop ? 100 : 200;
      const W = p.w50Single;   // Exact 50 mm wide for Ø16, t <= 12 mm!
      const wallH = p.wall3DH; // Exact 50 mm tall!
      const featY = -t / 2;
      const targetC2C = isSmallStop ? 50 : 100;
      const clearSpan = L - 2 * t;
      const slotTotalLen = (targetC2C + slotW <= clearSpan - 8)
        ? (targetC2C + slotW)
        : Math.max(slotW + 8, clearSpan - 10);
      const effC2C = Math.max(0, slotTotalLen - slotW);
      const baseHoles = [];
      const baseCutouts = [buildPillSlotPrimitives(0, featY, slotTotalLen, slotW)];
      anchorHole = [-effC2C / 2, featY];

      const tabW = isSmallStop ? 16 : 26, hNotch = (tabW + c) / 2;
      const gTabW = 14, hgNotch = (gTabW + c) / 2;
      const notchD = t + c * 0.5;
      const tOff = isSmallStop ? Math.min(24, Math.max(14, Math.floor(L / 2 - t - tabW / 2 - 4))) : 50;
      const tabXs = [-tOff, tOff];
      const gTabY = Math.min(W / 2 - t - 10, featY + 8);

      const bPts = [{ x: -L / 2, y: -W / 2 }];
      appendOpenNotchedEdgePts(bPts, L / 2, -W / 2, L / 2, W / 2, [{ lo: (gTabY - (-W / 2)) - hgNotch, hi: (gTabY - (-W / 2)) + hgNotch }], notchD);
      appendOpenNotchedEdgePts(bPts, L / 2, W / 2, -L / 2, W / 2, [...tabXs].reverse().map(tx => ({ lo: L / 2 - tx - hNotch, hi: L / 2 - tx + hNotch })), notchD);
      appendOpenNotchedEdgePts(bPts, -L / 2, W / 2, -L / 2, -W / 2, [{ lo: (W / 2 - gTabY) - hgNotch, hi: (W / 2 - gTabY) + hgNotch }], notchD);

      const yBody = -wallH / 2 + t;
      const cZLo = yBody + 8, cZHi = Math.min(wallH / 2 - 6, yBody + 26);
      const wallSlotY = (yBody + wallH / 2) / 2;
      const wPts = [{ x: -L / 2 + t, y: yBody }];
      for (const tx of tabXs) pushAccChamferedTab(wPts, tx - tabW / 2, yBody, tx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: L / 2 - t, y: yBody });
      pushAccChamferedTab(wPts, L / 2 - t, cZLo, L / 2 - t, cZHi, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: L / 2 - t, y: wallH / 2 }, { x: -L / 2 + t, y: wallH / 2 });
      pushAccChamferedTab(wPts, -L / 2 + t, cZHi, -L / 2 + t, cZLo, p.tabProtrusion, p.tabChamfer);
      const wallCutouts = (wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(0, wallSlotY, slotTotalLen, slotW)] : [];

      const gFrontY = Math.max(-W / 2 + 4, gTabY - 18);
      const gPts = [{ x: gFrontY, y: yBody }];
      pushAccChamferedTab(gPts, gTabY - gTabW / 2, yBody, gTabY + gTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      gPts.push(
        { x: W / 2, y: yBody }, { x: W / 2, y: cZLo - c / 2 }, { x: W / 2 - notchD, y: cZLo - c / 2 },
        { x: W / 2 - notchD, y: cZHi + c / 2 }, { x: W / 2, y: cZHi + c / 2 },
        { x: W / 2, y: wallH / 2 }, { x: W / 2 - t - 4, y: wallH / 2 }, { x: gFrontY, y: yBody + 10 }
      );

      subParts.push({ subId: `${idPref}_base`,   codeName: `${codePref} STOP BASE`, width: L, height: W, perToolQty: 1, outer: polygonToPrimitives(bPts, reliefR), cutouts: baseCutouts, holes: baseHoles, engrave: [] });
      subParts.push({ subId: `${idPref}_wall`,   codeName: `${codePref} STOP WALL`, width: L, height: wallH, perToolQty: 1, outer: polygonToPrimitives(wPts, reliefR), cutouts: wallCutouts, holes: [], engrave: [] });
      subParts.push({ subId: `${idPref}_gusset`, codeName: `${codePref} GUSSET`,    width: Math.round(W / 2 - gFrontY), height: wallH, perToolQty: 2, areaFactor: 0.62, outer: polygonToPrimitives(gPts, reliefR), cutouts: [], holes: [], engrave: [] });

      assembly3D.push({ subId: `${idPref}_base`,   orient: 'flat',   pos: [0, 0, t / 2],               explode: [  0,  0,  8] });
      assembly3D.push({ subId: `${idPref}_wall`,   orient: 'wallXZ', pos: [0, W / 2 - t / 2, wallH / 2], explode: [  0, 22, 32] });
      assembly3D.push({ subId: `${idPref}_gusset`, orient: 'wallYZ', pos: [-L / 2 + t / 2, 0, wallH / 2], explode: [-24, 10, 32] });
      assembly3D.push({ subId: `${idPref}_gusset`, orient: 'wallYZ', pos: [ L / 2 - t / 2, 0, wallH / 2], explode: [ 24, 10, 32] });
    } else if (toolId === 'corner_sq_150') {
      const res = buildDualWallLSquare({ idPref: 'acc_t2', codePref: 'T3', L: 150, H: 150 }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'corner_sq_250') {
      const res = buildDualWallLSquare({ idPref: 'acc_t3', codePref: 'T4', L: 200, H: 200 }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'v_block_50') {
      // ======================================================================
      // T5: COMPACT LOW-PROFILE 3D V-BLOCK 50×50×34 mm (5-Part Zero-Bend!)
      //   1 center pin hole (rotates to any angle!) + 4 IDENTICAL ~120° V-notches
      //   spanning exact inner clear width [-bIn .. +bIn] on ALL 4 walls so
      //   corner flats sit flush at H/2 and ZERO tips poke into the perpendicular V!
      // ======================================================================
      const S = p.v50Size; // Exact 50×50 mm for Ø16, t <= 10 mm!
      const H = 34;
      const bIn = S / 2 - t;
      const vDrop = Math.max(6, Math.min(11, Math.round(bIn * 0.58 * 2) / 2)); // Exact ~120° V-notch on ALL 4 walls!
      const baseTabW = 14, hbt = baseTabW / 2, hbn = (baseTabW + c) / 2;
      const notchD = t + c * 0.5;
      const cLo = -H / 2 + t + 3;
      const cHi = Math.min(H / 2 - 4, cLo + 10);

      // 1) 50×50 Base Plate with 1 single centered pin hole + 4 chamfered tabs
      const bPts = [{ x: -bIn, y: -bIn }];
      pushAccChamferedTab(bPts, -hbt, -bIn, hbt, -bIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: bIn, y: -bIn });
      pushAccChamferedTab(bPts, bIn, -hbt, bIn, hbt, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: bIn, y: bIn });
      pushAccChamferedTab(bPts, hbt, bIn, -hbt, bIn, p.tabProtrusion, p.tabChamfer);
      bPts.push({ x: -bIn, y: bIn });
      pushAccChamferedTab(bPts, -bIn, hbt, -bIn, -hbt, p.tabProtrusion, p.tabChamfer);

      // 2) 2× X-Axis V-Walls (wallXZ, spans [-bIn..+bIn], V-notch from -bIn to +bIn + corner finger tabs!)
      const vPtsA = [
        { x: -bIn, y: -H / 2 }, { x: -hbn, y: -H / 2 }, { x: -hbn, y: -H / 2 + notchD },
        { x:  hbn, y: -H / 2 + notchD }, { x: hbn, y: -H / 2 }, { x: bIn, y: -H / 2 },
      ];
      pushAccChamferedTab(vPtsA, bIn, cLo, bIn, cHi, p.tabProtrusion, p.tabChamfer);
      vPtsA.push(
        { x: bIn, y: H / 2 }, { x: 0, y: H / 2 - vDrop }, { x: -bIn, y: H / 2 }
      );
      pushAccChamferedTab(vPtsA, -bIn, cHi, -bIn, cLo, p.tabProtrusion, p.tabChamfer);

      // 3) 2× Y-Axis V-Walls (wallYZ, spans [-S/2..+S/2], flat corner shoulders [-S/2..-bIn] & [+bIn..+S/2]
      //    at H/2 flush with Wall A + IDENTICAL V-notch [-bIn..+bIn] so ZERO corner tips intrude!)
      const sNotchX = S / 2 - notchD;
      const vPtsB = [
        { x: -S / 2, y: -H / 2 }, { x: -hbn, y: -H / 2 }, { x: -hbn, y: -H / 2 + notchD },
        { x:  hbn, y: -H / 2 + notchD }, { x: hbn, y: -H / 2 }, { x: S / 2, y: -H / 2 },
        { x: S / 2, y: cLo - c / 2 }, { x: sNotchX, y: cLo - c / 2 }, { x: sNotchX, y: cHi + c / 2 }, { x: S / 2, y: cHi + c / 2 },
        { x: S / 2, y: H / 2 }, { x: bIn, y: H / 2 }, { x: 0, y: H / 2 - vDrop },
        { x: -bIn, y: H / 2 }, { x: -S / 2, y: H / 2 },
        { x: -S / 2, y: cHi + c / 2 }, { x: -sNotchX, y: cHi + c / 2 }, { x: -sNotchX, y: cLo - c / 2 }, { x: -S / 2, y: cLo - c / 2 },
      ];

      subParts.push({ subId: 'acc_t4_base',  codeName: 'T5 V50 BASE',  width: S, height: S, perToolQty: 1, outer: polygonToPrimitives(bPts, reliefR), cutouts: [], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [] });
      subParts.push({ subId: 'acc_t4_vwall', codeName: 'T5 V50 WALL A', width: S, height: H, perToolQty: 2, areaFactor: 0.82, outer: polygonToPrimitives(vPtsA, reliefR), cutouts: [], holes: [], engrave: [] });
      subParts.push({ subId: 'acc_t4_swall', codeName: 'T5 V50 WALL B', width: S, height: H, perToolQty: 2, areaFactor: 0.82, outer: polygonToPrimitives(vPtsB, reliefR), cutouts: [], holes: [], engrave: [] });

      assembly3D.push({ subId: 'acc_t4_base',  orient: 'flat',   pos: [0, 0, t / 2],              explode: [  0,   0,  6] });
      assembly3D.push({ subId: 'acc_t4_vwall', orient: 'wallXZ', pos: [0, -S / 2 + t / 2, H / 2], explode: [  0, -22, 18] });
      assembly3D.push({ subId: 'acc_t4_vwall', orient: 'wallXZ', pos: [0,  S / 2 - t / 2, H / 2], explode: [  0,  22, 18] });
      assembly3D.push({ subId: 'acc_t4_swall', orient: 'wallYZ', pos: [-S / 2 + t / 2, 0, H / 2], explode: [-22,   0, 18] });
      assembly3D.push({ subId: 'acc_t4_swall', orient: 'wallYZ', pos: [ S / 2 - t / 2, 0, H / 2], explode: [ 22,   0, 18] });
    } else if (toolId === 'mutant_sq_100') {
      const res = buildVerticalBoxSquare({ idPref: 'acc_t5s', prefix: 'T6 MUT100', L: 100, openApex: true }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'mutant_sq_160') {
      const res = buildVerticalBoxSquare({ idPref: 'acc_t6m', prefix: 'T7 MUT200', L: 200, openApex: true }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'box_sq_100') {
      const res = buildVerticalBoxSquare({ idPref: 'acc_t7s', prefix: 'T8 BOX100', L: 100, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'box_sq_160') {
      const res = buildVerticalBoxSquare({ idPref: 'acc_t7b', prefix: 'T9 BOX200', L: 200, openApex: false }, p, helpers);
      subParts = res.subParts; assembly3D = res.assembly3D; anchorHole = res.anchorHole;
    } else if (toolId === 'adj_angle_150' || toolId === 'adj_angle_3d') {
      // ======================================================================
      // T10 (150×150×50) & T11 (200×200×50): 3D ADJUSTABLE ANGLE SQUARES (7-Part Zero-Bend!)
      //   Exact 45.0°–180.0° flush radial mechanical hard stops (cannot exceed 180°!)
      //   + Curved longo arc-slot at EXACT r = 50.0 mm (table hole (0,-50) ALWAYS dead-center!)
      //   + Pure round Ø52 central dial with laser-engraved 45·90·135·180 scale + 5° ticks
      //     aligned directly to Wing B's left radial edge (90° right on Wing B's left edge!)
      //   + 50 mm wide wings + exact hole-to-hole 50/100 mm C2C longo slots!
      // ======================================================================
      const isSmallAdj = toolId === 'adj_angle_150';
      const idPref = isSmallAdj ? 'acc_t8s' : 'acc_t7';
      const codePref = isSmallAdj ? 'T10' : 'T11';
      const H = p.wall3DH; // Exact 50 mm tall!
      const notchD = t + c * 0.5;
      const armReach = isSmallAdj ? 150 : 200; // Exact round 150 mm or 200 mm!
      const armW = p.w50Single;                // Exact 50 mm wide wings!
      const rIn = Math.max(20, Math.ceil(holeDia / 2 + 12));
      const rInHole = rIn + Math.max(0.2, c);
      const rRingMid = 50.0;                   // Exact 50 mm table pitch -> table hole (0,-50) dead-center!
      const rOut = Math.max(70, Math.ceil(rRingMid + slotW / 2 + 12));
      const rDisc = Math.min(rIn + 6, Math.floor(rRingMid - slotW / 2 - 2.0));
      const armYTop = Math.max(rDisc, Math.ceil(slotW / 2 + t + 5));
      const armYBot = armYTop - armW;
      const armXLeft = -armYTop;
      const armXRight = armXLeft + armW;
      const wallJoin = Math.min(armReach - 56, armYTop / Math.tan(Math.PI / 8)); // Exact 45.0° radial hard stop!
      const yBody = -H / 2 + t;
      const cornerZLo = yBody + 8, cornerZHi = Math.min(H / 2 - 6, yBody + 26);

      // Exact 45.0° & 180.0° flush radial hard-stop geometry
      const thA = Math.atan2(armYTop, -wallJoin);   // 157.5°
      const thB = Math.atan2(wallJoin, armXLeft);   // 112.5°
      const yOutB = Math.sqrt(Math.max(100, rOut * rOut - armXRight * armXRight));
      const aBRight = Math.atan2(yOutB, armXRight); // ~70.0°
      const aRingEndPos = aBRight - Math.PI / 2 + Math.PI * 2; // ~340.0° -> exact 90.0° CW travel = 180.0° stop!

      const xOutBot = -Math.sqrt(Math.max(100, rOut * rOut - armYBot * armYBot));
      let aOutBot = Math.atan2(armYBot, xOutBot);
      if (aOutBot < 0) aOutBot += Math.PI * 2;

      const wallXMin = -armReach + t;
      const wallClearLen = (-wallJoin) - wallXMin;
      const tabW = Math.min(isSmallAdj ? 16 : 22, Math.max(12, Math.floor(wallClearLen * 0.22)));
      const wingATabXs = [wallXMin + wallClearLen * 0.25, wallXMin + wallClearLen * 0.75];
      const wingBTabYs = [-wingATabXs[1], -wingATabXs[0]];
      const hTabNotch = (tabW + c) / 2;
      const hCapNotch = (18 + c) / 2;

      const wingABaseOuter = [
        { type: 'LINE', x1: -armReach, y1: armYBot, x2: xOutBot, y2: armYBot },
        { type: 'ARC',  cx: 0, cy: 0, r: rOut, startAngle: aOutBot, endAngle: aRingEndPos, ccw: true },
        { type: 'LINE', x1: rOut * Math.cos(aRingEndPos), y1: rOut * Math.sin(aRingEndPos), x2: rInHole * Math.cos(aRingEndPos), y2: rInHole * Math.sin(aRingEndPos) },
        { type: 'ARC',  cx: 0, cy: 0, r: rInHole, startAngle: aRingEndPos, endAngle: thA, ccw: false },
        { type: 'LINE', x1: rInHole * Math.cos(thA), y1: rInHole * Math.sin(thA), x2: -wallJoin, y2: armYTop },
      ];
      pushOpenNotchedLinePrims(wingABaseOuter, -wallJoin, armYTop, -armReach, armYTop, [...wingATabXs].reverse().map(tx => ({ lo: -wallJoin - tx - hTabNotch, hi: -wallJoin - tx + hTabNotch })), notchD);
      pushOpenNotchedLinePrims(wingABaseOuter, -armReach, armYTop, -armReach, armYBot, [{ lo: armYTop - hCapNotch, hi: armYTop + hCapNotch }], notchD);

      // Exact HOLE-TO-HOLE base longo slot + r=50.0 mm curved arc-slot (table hole (0,-50) dead-center, >=12-13 mm solid steel at both ends!)
      const wingSlotC2C = isSmallAdj ? 50 : (holeDia <= 22 ? 100 : 50);
      const wingSlotCtr = isSmallAdj ? (holeDia <= 22 ? 75 : 95) : (holeDia <= 22 ? 100 : 125);
      const capAng = Math.atan2(slotW / 2, rRingMid);
      const aStraightBot = Math.PI + Math.asin(Math.min(0.85, (slotW / 2) / rRingMid));
      const arcSlotStart = Math.max(aOutBot + capAng + (4 / rRingMid), aStraightBot + capAng + (12 / rRingMid));
      const arcSlotEnd = aRingEndPos - capAng - (13 / rRingMid);
      const wingACutouts = [
        buildPillSlotPrimitives(-wingSlotCtr, 0, wingSlotC2C + slotW, slotW),
      ];
      if (arcSlotEnd > arcSlotStart + 0.12) {
        wingACutouts.push(buildArcSlotPrimitives(0, 0, rRingMid, slotW / 2, arcSlotStart, arcSlotEnd));
      }
      subParts.push({ subId: `${idPref}_a_base`, codeName: `${codePref} WING-A BASE`, width: armReach + rOut, height: rOut + armYTop, perToolQty: 1, areaFactor: 0.60, outer: wingABaseOuter, cutouts: wingACutouts, holes: [], engrave: [] });

      const wallALen = armReach - wallJoin;
      const wallAMidX = (-armReach + (-wallJoin)) / 2;
      const wallSlotTotalLen = Math.max(slotW + 8, Math.min((isSmallAdj ? 50 : 100) + slotW, wallClearLen - 12));
      const waPts = [{ x: -wallALen / 2 + t, y: yBody }];
      for (const tx of wingATabXs) pushAccChamferedTab(waPts, tx - wallAMidX - tabW / 2, yBody, tx - wallAMidX + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      waPts.push({ x: wallALen / 2, y: yBody }, { x: wallALen / 2, y: H / 2 }, { x: -wallALen / 2 + t, y: H / 2 });
      pushAccChamferedTab(waPts, -wallALen / 2 + t, cornerZHi, -wallALen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);
      subParts.push({ subId: `${idPref}_a_wall`, codeName: `${codePref} WING-A WALL`, width: wallALen, height: H, perToolQty: 1, outer: polygonToPrimitives(waPts, reliefR), cutouts: [buildPillSlotPrimitives(t / 2, 5, wallSlotTotalLen, slotW)], holes: [], engrave: [] });

      const wingACapMidY = (armYBot + armYTop) / 2;
      const caTabLX = 0 - wingACapMidY;
      const caPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(caPts, caTabLX - 9, yBody, caTabLX + 9, yBody, p.tabProtrusion, p.tabChamfer);
      caPts.push({ x: armW / 2, y: yBody }, { x: armW / 2, y: cornerZLo - c / 2 }, { x: armW / 2 - notchD, y: cornerZLo - c / 2 }, { x: armW / 2 - notchD, y: cornerZHi + c / 2 }, { x: armW / 2, y: cornerZHi + c / 2 }, { x: armW / 2, y: H / 2 }, { x: -armW / 2, y: H / 2 });
      subParts.push({ subId: `${idPref}_a_cap`, codeName: `${codePref} WING-A CAP`, width: armW, height: H, perToolQty: 1, outer: polygonToPrimitives(caPts, reliefR), cutouts: [], holes: [], engrave: [] });

      const wingBBaseOuter = [];
      pushOpenNotchedLinePrims(wingBBaseOuter, armXLeft, armReach, armXLeft, wallJoin, [...wingBTabYs].reverse().map(ty => ({ lo: armReach - ty - hTabNotch, hi: armReach - ty + hTabNotch })), notchD);
      wingBBaseOuter.push(
        { type: 'LINE', x1: armXLeft, y1: wallJoin, x2: rIn * Math.cos(thB), y2: rIn * Math.sin(thB) },
        { type: 'ARC',  cx: 0, cy: 0, r: rIn, startAngle: thB, endAngle: aBRight, ccw: true },
        { type: 'LINE', x1: rIn * Math.cos(aBRight), y1: rIn * Math.sin(aBRight), x2: armXRight, y2: yOutB },
        { type: 'LINE', x1: armXRight, y1: yOutB, x2: armXRight, y2: armReach }
      );
      pushOpenNotchedLinePrims(wingBBaseOuter, armXRight, armReach, armXLeft, armReach, [{ lo: armXRight - hCapNotch, hi: armXRight + hCapNotch }], notchD);
      subParts.push({ subId: `${idPref}_b_base`, codeName: `${codePref} WING-B BASE`, width: armW + rIn, height: armReach + rIn, perToolQty: 1, areaFactor: 0.62, outer: wingBBaseOuter, cutouts: [buildVertPillSlotPrimitives(0, wingSlotCtr, slotW, wingSlotC2C + slotW)], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [] });

      const wallBLen = armReach - wallJoin;
      const wallBMidY = (wallJoin + armReach) / 2;
      const wbPts = [{ x: -wallBLen / 2, y: yBody }];
      for (const ty of wingBTabYs) pushAccChamferedTab(wbPts, ty - wallBMidY - tabW / 2, yBody, ty - wallBMidY + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: yBody });
      pushAccChamferedTab(wbPts, wallBLen / 2 - t, cornerZLo, wallBLen / 2 - t, cornerZHi, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: H / 2 }, { x: -wallBLen / 2, y: H / 2 });
      subParts.push({ subId: `${idPref}_b_wall`, codeName: `${codePref} WING-B WALL`, width: wallBLen, height: H, perToolQty: 1, outer: polygonToPrimitives(wbPts, reliefR), cutouts: [buildPillSlotPrimitives(-t / 2, 5, wallSlotTotalLen, slotW)], holes: [], engrave: [] });

      const wingBCapMidX = (armXLeft + armXRight) / 2;
      const cbTabLX = 0 - wingBCapMidX;
      const cbPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(cbPts, cbTabLX - 9, yBody, cbTabLX + 9, yBody, p.tabProtrusion, p.tabChamfer);
      cbPts.push({ x: armW / 2, y: yBody }, { x: armW / 2, y: H / 2 }, { x: -armW / 2, y: H / 2 }, { x: -armW / 2, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZLo - c / 2 }, { x: -armW / 2, y: cornerZLo - c / 2 });
      subParts.push({ subId: `${idPref}_b_cap`, codeName: `${codePref} WING-B CAP`, width: armW, height: H, perToolQty: 1, outer: polygonToPrimitives(cbPts, reliefR), cutouts: [], holes: [], engrave: [] });

      // Pure round central Protractor Dial (NO square tab!) with laser-engraved 45·90·135·180 scale + 5° ticks
      // aligned directly to Wing B's left radial edge (thB = 112.5° -> 90° sits right on Wing B's left edge!)
      const discOuter = [
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: 0, endAngle: Math.PI, ccw: true },
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
      ];
      const discEngrave = [];
      const sf = global.WTG && global.WTG.StrokeFont;
      const majorDegs = { 45: true, 90: true, 135: true, 180: true };
      const dialZeroDeg = (thB * 180) / Math.PI + 90; // 202.5° exact -> at alpha=90°, tick lands at thB (112.5°)!
      const digitH = Math.max(3.6, Math.min(4.6, (rDisc - holeDia / 2) * 0.24));
      const rTxt = holeDia / 2 + (rDisc - 4.0 - holeDia / 2) * 0.56;
      for (let deg = 45; deg <= 180; deg += 5) {
        const aRad = ((dialZeroDeg - deg) * Math.PI) / 180;
        const isMajor = !!majorDegs[deg];
        const is15 = deg % 15 === 0;
        const rTOut = rDisc - 0.5;
        const rTIn = isMajor ? (rDisc - 4.0) : (is15 ? (rDisc - 3.0) : (rDisc - 1.9));
        discEngrave.push({
          x1: rTIn * Math.cos(aRad), y1: rTIn * Math.sin(aRad),
          x2: rTOut * Math.cos(aRad), y2: rTOut * Math.sin(aRad),
        });
        if (isMajor && sf) {
          const str = String(deg);
          const tw = sf.measureTextWidth(str, digitH);
          const rawSegs = sf.textToSegments(str, -tw / 2, -digitH / 2, digitH);
          const rot = aRad - Math.PI / 2;
          const cr = Math.cos(rot), sr = Math.sin(rot);
          const tx = rTxt * Math.cos(aRad), ty = rTxt * Math.sin(aRad);
          for (let si = 0; si < rawSegs.length; si++) {
            const s = rawSegs[si];
            discEngrave.push({
              x1: tx + s.x1 * cr - s.y1 * sr,
              y1: ty + s.x1 * sr + s.y1 * cr,
              x2: tx + s.x2 * cr - s.y2 * sr,
              y2: ty + s.x2 * sr + s.y2 * cr,
            });
          }
        }
      }
      subParts.push({ subId: `${idPref}_disc`, codeName: `${codePref} DIAL DISC`, width: rDisc * 2, height: rDisc * 2, perToolQty: 1, areaFactor: 0.785, outer: discOuter, cutouts: [], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: discEngrave });

      const sx = isSmallAdj ? 36 : 48, sy = isSmallAdj ? -36 : -48;
      anchorHole = [sx, sy];
      assembly3D.push({ subId: `${idPref}_a_base`, orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [-16, -16, 8] });
      assembly3D.push({ subId: `${idPref}_a_wall`, orient: 'wallXZ', pos: [sx + wallAMidX, sy + armYTop - t / 2, H / 2],  explode: [-24,  10, 32] });
      assembly3D.push({ subId: `${idPref}_a_cap`,  orient: 'wallYZ', pos: [sx - armReach + t / 2, sy + wingACapMidY, H / 2], explode: [-42, -10, 32] });
      assembly3D.push({ subId: `${idPref}_b_base`, orient: 'flat',   pos: [sx, sy, t / 2],                                explode: [ 16,  16, 14] });
      assembly3D.push({ subId: `${idPref}_b_wall`, orient: 'wallYZ', pos: [sx + armXLeft + t / 2, sy + wallBMidY, H / 2], explode: [-10,  24, 38] });
      assembly3D.push({ subId: `${idPref}_b_cap`,  orient: 'wallXZ', pos: [sx + wingBCapMidX, sy + armReach - t / 2, H / 2], explode: [ 10,  42, 38] });
      assembly3D.push({ subId: `${idPref}_disc`,   orient: 'flat',   pos: [sx, sy, t * 1.52],                             explode: [  0,   0, 62] });
    } else if (toolId === 'u_rack_stop_50' || toolId === 'u_rack_stop_100' || toolId === 'u_rack_stop_150') {
      // ======================================================================
      // T12 (50×50×50, 0-5 cm), T13 (100×100×50, 0-10 cm), T14 (150×150×50, 0-15 cm):
      //   3D V-TOOTH INDEXING U-STOPS (5-Part Zero-Bend, 5 mm Steps, 0 mm Common-Line Nesting!)
      // ======================================================================
      const isMiniU = toolId === 'u_rack_stop_50';
      const isSmallU = toolId === 'u_rack_stop_100';
      const uDims = isMiniU ? p.u50 : (isSmallU ? p.u100 : p.u150);
      const idPref = isMiniU ? 'acc_t12m' : (isSmallU ? 'acc_t12s' : 'acc_t12');
      const codePref = isMiniU ? 'T12' : (isSmallU ? 'T13' : 'T14');
      const idLetter = isMiniU ? 'A' : (isSmallU ? 'B' : 'C');
      const armLen = uDims.armLen;
      const botBar = uDims.botBar;
      const wallH = p.wall3DH;
      const wChan = uDims.wChan;
      const halfC = uDims.halfC;
      const holeX = uDims.holeX;
      const xOut = uDims.xOut;
      const vPitch = 5.0;
      const vDepth = 2.5;
      const vClear = p.uStopClearance; // Default 0.10 mm/side (Admin-editable): right rail, left V-teeth, AND bottom seat!
      const notchD = t + c * 0.5;
      const yOff = -(armLen - botBar) / 2; // Centers assembly cleanly in 3D tabletop row!

      // 1) Flat U-Plate (y in [-botBar .. armLen], x in [-xOut .. +xOut])
      // Closed bottom (-vClear..2.5): straight flat at -halfC + vDepth (NO half-tooth, NO corner gap!)
      // Middle (2.5..armLen-5): full 90° V-teeth (peaks at 2.5, 7.5, ..., armLen-7.5; valleys at 5, 10, ..., armLen-5)
      // Open top (armLen-5..armLen): straight flat at -halfC (NO half-tooth, collision-free sliding!)
      const uPts = [
        { x: -xOut, y: -botBar }, { x: xOut, y: -botBar }, { x: xOut, y: armLen },
        { x: halfC, y: armLen }, { x: halfC, y: -vClear }, { x: -halfC + vDepth, y: -vClear },
        { x: -halfC + vDepth, y: vPitch / 2 },
      ];
      for (let y = vPitch; y <= armLen - vPitch + 0.1; y += vPitch) {
        uPts.push({ x: -halfC, y });
        if (y < armLen - vPitch - 0.1) {
          uPts.push({ x: -halfC + vDepth, y: y + vPitch / 2 });
        }
      }
      uPts.push({ x: -halfC, y: armLen }, { x: -xOut, y: armLen });

      const uHoles = [];
      for (const hy of uDims.holeRowYs) {
        uHoles.push({ x: -holeX, y: hy, d: holeDia, kind: 'fixture' });
        uHoles.push({ x:  holeX, y: hy, d: holeDia, kind: 'fixture' });
      }

      // Laser-engraved ruler scale on OPEN left arm: 0..9 cm (T12) or 0..14 cm (T13) with 5 mm ticks (omit top cut-edge 10/15!)
      const uEngrave = [];
      const sf = global.WTG && global.WTG.StrokeFont;
      const digH = 3.6;
      const maxSteps = Math.round(armLen / vPitch);
      for (let s = 0; s < maxSteps; s++) {
        const yt = s * vPitch;
        const isWhole = s % 2 === 0;
        const x0 = -halfC - 0.5;
        const x1 = -halfC - (isWhole ? 4.8 : 2.8);
        uEngrave.push({ x1: x0, y1: yt, x2: x1, y2: yt });
        if (isWhole && sf) {
          const str = String(s / 2);
          const tw = sf.measureTextWidth(str, digH);
          const segs = sf.textToSegments(str, -halfC - 6.2 - tw, yt - digH / 2, digH);
          for (let si = 0; si < segs.length; si++) uEngrave.push(segs[si]);
        }
      }
      // Per-copy laser-engraved pair mark (1A/2A, 1B/2B, 1C/2C) ONLY on the two mating bottom plates!
      const uBaseEngrave = [...uEngrave];
      const uStamp = { letter: idLetter, x: 0, y: -botBar / 2, h: 7.0 };
      uEngrave.push(...makeLetterStamp(sf, `1${idLetter}`, uStamp.x, uStamp.y, uStamp.h));
      subParts.push({ subId: `${idPref}_uplate`, codeName: `${codePref} U-PLATE ${armLen}`, width: xOut * 2, height: armLen + botBar, perToolQty: 1, areaFactor: 0.72, outer: polygonToPrimitives(uPts, 0), cutouts: [], holes: uHoles, engrave: uEngrave, _baseEngrave: uBaseEngrave, pairStamp: uStamp });

      // 2) V-Toothed Base Plate (wChan × armLen, same chamfered tab-and-slot joints as T1/T2!)
      const xR = halfC - vClear;
      const xLPeak = -halfC + vClear;
      const xLVal = -halfC + vDepth + vClear;
      const clearSpan = armLen - 2 * t;
      const tabW = isMiniU ? Math.min(18, Math.max(12, Math.floor(clearSpan - 8))) : (isSmallU ? 16 : 20);
      const hNotch = (tabW + c) / 2;
      const gTabW = 14, hgNotch = (gTabW + c) / 2;
      const tOff = isSmallU
        ? Math.min(24, Math.max(14, Math.floor(armLen / 2 - t - tabW / 2 - 4)))
        : Math.min(39, Math.max(20, Math.floor(armLen / 2 - t - tabW / 2 - 4)));
      const tabYs = isMiniU ? [armLen / 2] : [armLen / 2 - tOff, armLen / 2 + tOff];
      const gTabX = Math.min(xR - t - 8, 2);

      const t1BasePts = [];
      appendOpenNotchedEdgePts(t1BasePts, xLVal, 0, xR, 0, [{ lo: (gTabX - xLVal) - hgNotch, hi: (gTabX - xLVal) + hgNotch }], notchD);
      appendOpenNotchedEdgePts(t1BasePts, xR, 0, xR, armLen, tabYs.map(ty => ({ lo: ty - hNotch, hi: ty + hNotch })), notchD);
      appendOpenNotchedEdgePts(t1BasePts, xR, armLen, xLPeak, armLen, [{ lo: (xR - gTabX) - hgNotch, hi: (xR - gTabX) + hgNotch }], notchD);
      // Open top (armLen..armLen-5): straight flat at xLPeak (flush 0.00 mm seam with U-plate's open throat!)
      // Middle (armLen-5..2.5): full 90° V-teeth meshing 1:1 with U-plate
      // Closed bottom (2.5..0): straight flat at xLVal (flush 0.00 mm seam with U-plate's closed bottom!)
      for (let y = armLen - vPitch; y >= vPitch - 0.1; y -= vPitch) {
        t1BasePts.push({ x: xLPeak, y }, { x: xLVal, y: y - vPitch / 2 });
      }
      const targetC2C = uDims.targetC2C;
      const desiredSlotLen = targetC2C > 0 ? (targetC2C + slotW) : Math.min(50 + slotW, clearSpan - 8);
      const slotTotalLen = (desiredSlotLen <= clearSpan - 8) ? desiredSlotLen : Math.max(slotW + 8, clearSpan - 8);
      const t1BaseCutouts = isMiniU ? [] : [buildVertPillSlotPrimitives(0, armLen / 2, slotW, slotTotalLen)];
      const t1BaseHoles = isMiniU ? [{ x: 0, y: armLen / 2, d: holeDia, kind: 'fixture' }] : [];
      const t1Stamp = { letter: idLetter, x: (xLVal - slotW / 2) / 2, y: armLen / 2, h: 4.6 };
      const t1BaseEngrave = makeLetterStamp(sf, `1${idLetter}`, t1Stamp.x, t1Stamp.y, t1Stamp.h);
      subParts.push({ subId: `${idPref}_base`, codeName: `${codePref} V-STOP BASE`, width: wChan, height: armLen, perToolQty: 1, nestInsideHostId: `${idPref}_uplate`, outer: polygonToPrimitives(t1BasePts, 0), cutouts: t1BaseCutouts, holes: t1BaseHoles, engrave: t1BaseEngrave, _baseEngrave: [], pairStamp: t1Stamp });

      // 3) Right Vertical Working Wall (armLen × 50 mm, wallYZ at x = xR - t/2, chamfered tabs into Base & both Gussets!)
      const yBody = -wallH / 2 + t;
      const cZLo = yBody + 8, cZHi = Math.min(wallH / 2 - 6, yBody + 26);
      const wallSlotY = (yBody + wallH / 2) / 2;
      const wPts = [{ x: -armLen / 2 + t, y: yBody }];
      for (const ty of tabYs) {
        const lx = ty - armLen / 2;
        pushAccChamferedTab(wPts, lx - tabW / 2, yBody, lx + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      }
      wPts.push({ x: armLen / 2 - t, y: yBody });
      pushAccChamferedTab(wPts, armLen / 2 - t, cZLo, armLen / 2 - t, cZHi, p.tabProtrusion, p.tabChamfer);
      wPts.push({ x: armLen / 2 - t, y: wallH / 2 }, { x: -armLen / 2 + t, y: wallH / 2 });
      pushAccChamferedTab(wPts, -armLen / 2 + t, cZHi, -armLen / 2 + t, cZLo, p.tabProtrusion, p.tabChamfer);
      const wallCutouts = (!isMiniU && wallH - t - slotW >= 8) ? [buildPillSlotPrimitives(0, wallSlotY, slotTotalLen, slotW)] : [];
      const wallHoles = (isMiniU && wallH - t - holeDia >= 8 && clearSpan - holeDia >= 8) ? [{ x: 0, y: wallSlotY, d: holeDia, kind: 'fixture' }] : [];
      subParts.push({ subId: `${idPref}_wall`, codeName: `${codePref} V-STOP WALL`, width: armLen, height: wallH, perToolQty: 1, outer: polygonToPrimitives(wPts, reliefR), cutouts: wallCutouts, holes: wallHoles, engrave: [] });

      // 4) 2× Triangular End Gussets ("poveznice", wallXZ at y = t/2 & y = armLen - t/2, tabbed to Base & notched for Wall!)
      const gLeftX = Math.max(-halfC + vDepth + 6, gTabX - 14);
      const gPts = [{ x: gLeftX, y: yBody }];
      pushAccChamferedTab(gPts, gTabX - gTabW / 2, yBody, gTabX + gTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      gPts.push(
        { x: xR, y: yBody }, { x: xR, y: cZLo - c / 2 }, { x: xR - notchD, y: cZLo - c / 2 },
        { x: xR - notchD, y: cZHi + c / 2 }, { x: xR, y: cZHi + c / 2 },
        { x: xR, y: wallH / 2 }, { x: xR - t - 4, y: wallH / 2 }, { x: gLeftX, y: yBody + 10 }
      );
      subParts.push({ subId: `${idPref}_gusset`, codeName: `${codePref} V-STOP GUSSET`, width: Math.round(xR - gLeftX), height: wallH, perToolQty: 2, areaFactor: 0.62, outer: polygonToPrimitives(gPts, reliefR), cutouts: [], holes: [], engrave: [] });

      // Anchor (-holeX, holeRowYs[0] + yOff) snaps ALL U-plate holes AND V-stop center slot dead-center onto real table holes across 50 & 100 mm pitches!
      anchorHole = [-holeX, uDims.holeRowYs[0] + yOff];
      assembly3D.push({ subId: `${idPref}_uplate`, orient: 'flat',   pos: [0, yOff, t / 2],                           explode: [  0,   0,  4] });
      assembly3D.push({ subId: `${idPref}_base`,   orient: 'flat',   pos: [0, yOff, t / 2],                           explode: [  0,  14, 24] });
      assembly3D.push({ subId: `${idPref}_wall`,   orient: 'wallYZ', pos: [xR - t / 2, armLen / 2 + yOff, wallH / 2], explode: [ 24,  14, 42] });
      assembly3D.push({ subId: `${idPref}_gusset`, orient: 'wallXZ', pos: [0, t / 2 + yOff, wallH / 2],               explode: [ 10, -18, 42] });
      assembly3D.push({ subId: `${idPref}_gusset`, orient: 'wallXZ', pos: [0, armLen - t / 2 + yOff, wallH / 2],      explode: [ 10,  34, 42] });
    } else if (toolId === 'hybrid_angle_150' || toolId === 'hybrid_angle_3d') {
      // ======================================================================
      // T14 (150×150×50, 5→0) & T15 (200×200×50, 10→0): HYBRID 3D ADJUSTABLE PROTRACTORS + SLIDING 5 mm V-TOOTH ARM!
      //   - Fixed V-bar (2 round holes on exact table grid, NO longo slot!) + flush 50 mm working wall & end-cap
      //   - Wing A with inline 5 mm V-tooth channel right where longo slot was, flush straight ends
      //     (ZERO half-teeth!), laser-engraved 5->0 or 10->0 scale starting at right end of fixed bar (-75),
      //     NO vertical inner wall behind 0 + r=50 mm curved arc-slot + 45°-180° hard stops
      //   - Common-line nested in 2D & DXF (fbar nested directly inside Wing A at 0 mm gap!)
      // ======================================================================
      const isSmallHyb = toolId === 'hybrid_angle_150';
      const idPref = isSmallHyb ? 'acc_t14s' : 'acc_t14';
      const codePref = isSmallHyb ? 'T15' : 'T16';
      const idLetter = isSmallHyb ? 'D' : 'E';
      const H = p.wall3DH;
      const notchD = t + c * 0.5;
      const armReach = isSmallHyb ? 150 : 200;
      const armW = p.w50Single;
      const vPitch = 5.0;
      const vDepth = 2.5;
      const vClear = p.uStopClearance; // Default 0.00 mm (common-line laser kerf!), Admin-editable!

      const rIn = Math.max(20, Math.ceil(holeDia / 2 + 12));
      const rInHole = rIn + Math.max(0.2, c);
      const rRingMid = 50.0;
      const rOut = Math.max(70, Math.ceil(rRingMid + slotW / 2 + 12));
      const rDisc = Math.min(rIn + 6, Math.floor(rRingMid - slotW / 2 - 2.0));

      // Parametric inline channel around y = 0 table hole row (exact +26 / +14 / -18 / -36 on Sys 16 / 8 mm!)
      const chanYTop = Math.max(14, Math.ceil(holeDia / 2 + 5.5));
      const armYTop = Math.max(rDisc, chanYTop + t + 4);
      const chanYBot = -Math.max(18, Math.ceil(holeDia / 2 + vDepth + 6.5));
      const armYBot = chanYBot - 18;
      const armXLeft = -armYTop;
      const armXRight = armXLeft + armW;
      const wallJoin = Math.min(armReach - 56, armYTop / Math.tan(Math.PI / 8));
      const yBody = -H / 2 + t;
      const cornerZLo = yBody + 8, cornerZHi = Math.min(H / 2 - 6, yBody + 26);

      const chanX0 = -75;        // Right end of fixed bar & "0" mark (clear of rOut & Hole 2 at -100!)
      const chanX1 = -armReach;  // Left edge of Wing A (-150 or -200 -> 25 mm past scale end = 5 full teeth engaged!)
      const scaleCm = isSmallHyb ? 5 : 10;
      const scaleMaxX = chanX0 - scaleCm * 10; // -125 ("5") on T14, -175 ("10") on T15!
      const fixHole1X = (isSmallHyb && pitch <= 50) ? -150 : -200;
      const fixHole2X = -100;
      const fixXTip = isSmallHyb ? (pitch <= 50 ? -200 : -225) : -250;

      const thA = Math.atan2(armYTop, -wallJoin);
      const thB = Math.atan2(wallJoin, armXLeft);
      const yOutB = Math.sqrt(Math.max(100, rOut * rOut - armXRight * armXRight));
      const aBRight = Math.atan2(yOutB, armXRight);
      const aRingEndPos = aBRight - Math.PI / 2 + Math.PI * 2;
      const xOutBot = -Math.sqrt(Math.max(100, rOut * rOut - armYBot * armYBot));
      let aOutBot = Math.atan2(armYBot, xOutBot);
      if (aOutBot < 0) aOutBot += Math.PI * 2;

      const wallXMin = -armReach + t;
      const wallClearLen = (-wallJoin) - wallXMin;
      const tabW = Math.min(isSmallHyb ? 16 : 22, Math.max(12, Math.floor(wallClearLen * 0.22)));
      const wingATabXs = [wallXMin + wallClearLen * 0.25, wallXMin + wallClearLen * 0.75];
      const wingBTabYs = [-wingATabXs[1], -wingATabXs[0]];
      const hTabNotch = (tabW + c) / 2;
      const hCapNotch = (18 + c) / 2;

      // 1) Wing A Base with inline V-channel (flush straight ends, ZERO half-teeth, NO inner vertical wall behind 0!)
      const wingABaseOuter = [
        { type: 'LINE', x1: chanX1, y1: armYBot, x2: xOutBot, y2: armYBot },
        { type: 'ARC',  cx: 0, cy: 0, r: rOut, startAngle: aOutBot, endAngle: aRingEndPos, ccw: true },
        { type: 'LINE', x1: rOut * Math.cos(aRingEndPos), y1: rOut * Math.sin(aRingEndPos), x2: rInHole * Math.cos(aRingEndPos), y2: rInHole * Math.sin(aRingEndPos) },
        { type: 'ARC',  cx: 0, cy: 0, r: rInHole, startAngle: aRingEndPos, endAngle: thA, ccw: false },
        { type: 'LINE', x1: rInHole * Math.cos(thA), y1: rInHole * Math.sin(thA), x2: -wallJoin, y2: armYTop },
      ];
      pushOpenNotchedLinePrims(wingABaseOuter, -wallJoin, armYTop, -armReach, armYTop, [...wingATabXs].reverse().map(tx => ({ lo: -wallJoin - tx - hTabNotch, hi: -wallJoin - tx + hTabNotch })), notchD);
      const chanPts = [
        { x: -armReach, y: armYTop },
        { x: chanX1, y: chanYTop },
        { x: chanX0 + vClear, y: chanYTop },
        { x: chanX0 + vClear, y: chanYBot + vDepth },
        { x: chanX0 - vPitch / 2, y: chanYBot + vDepth },
      ];
      for (let x = chanX0 - vPitch; x >= chanX1 + vPitch - 0.1; x -= vPitch) {
        chanPts.push({ x, y: chanYBot });
        if (x > chanX1 + vPitch + 0.1) {
          chanPts.push({ x: x - vPitch / 2, y: chanYBot + vDepth });
        }
      }
      chanPts.push({ x: chanX1, y: chanYBot }, { x: chanX1, y: armYBot });
      for (let i = 0; i < chanPts.length - 1; i++) {
        const a = chanPts[i], b = chanPts[i + 1];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
          wingABaseOuter.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
      }

      // Curved r=50.0 mm arc-slot (table hole (0,-50) dead-center!)
      const capAng = Math.atan2(slotW / 2, rRingMid);
      const aStraightBot = Math.PI + Math.asin(Math.min(0.85, (slotW / 2) / rRingMid));
      const arcSlotStart = Math.max(aOutBot + capAng + (4 / rRingMid), aStraightBot + capAng + (12 / rRingMid));
      const arcSlotEnd = aRingEndPos - capAng - (13 / rRingMid);
      const wingACutouts = (arcSlotEnd > arcSlotStart + 0.12)
        ? [buildArcSlotPrimitives(0, 0, rRingMid, slotW / 2, arcSlotStart, arcSlotEnd)]
        : [];

      // Laser-engraved exact 5 cm (5->0) or 10 cm (10->0) scale: "0" right at end of fixed bar (-75) on flat open bottom strip!
      const wingAEngrave = [];
      const sf = global.WTG && global.WTG.StrokeFont;
      const scaleDigH = 3.6;
      const maxScaleSteps = scaleCm * 2;
      for (let s = 0; s <= maxScaleSteps; s++) {
        const xt = scaleMaxX + s * vPitch;
        const valStepsFromZero = maxScaleSteps - s;
        const isWhole = valStepsFromZero % 2 === 0;
        const y0 = chanYBot - 0.5;
        const y1 = chanYBot - (isWhole ? 4.8 : 2.8);
        wingAEngrave.push({ x1: xt, y1: y0, x2: xt, y2: y1 });
        if (isWhole && sf) {
          const str = String(valStepsFromZero / 2);
          const tw = sf.measureTextWidth(str, scaleDigH);
          const segs = sf.textToSegments(str, xt - tw / 2, chanYBot - 6.0 - scaleDigH, scaleDigH);
          for (let si = 0; si < segs.length; si++) wingAEngrave.push(segs[si]);
        }
      }
      // Per-copy pair mark (1D/2D, 1E/2E) ONLY on the two mating bottom plates (Wing A + Fixed V-Bar)!
      const wingABaseEngrave = [...wingAEngrave];
      const wingAStamp = { letter: idLetter, x: -46, y: 0, h: 6.5 };
      wingAEngrave.push(...makeLetterStamp(sf, `1${idLetter}`, wingAStamp.x, wingAStamp.y, wingAStamp.h));
      subParts.push({ subId: `${idPref}_a_base`, codeName: `${codePref} HYBRID WING-A`, width: armReach + rOut, height: rOut + armYTop, perToolQty: 1, areaFactor: 0.56, outer: wingABaseOuter, cutouts: wingACutouts, holes: [], engrave: wingAEngrave, _baseEngrave: wingABaseEngrave, pairStamp: wingAStamp });

      // 2) Wing A Vertical Working Wall (open at left end, NO end-cap & NO inner gusset behind 0!)
      const wallALen = armReach - wallJoin;
      const wallAMidX = (-armReach + (-wallJoin)) / 2;
      const wallSlotTotalLen = Math.max(slotW + 8, Math.min((isSmallHyb ? 50 : 100) + slotW, wallClearLen - 12));
      const waPts = [{ x: -wallALen / 2, y: yBody }];
      for (const tx of wingATabXs) pushAccChamferedTab(waPts, tx - wallAMidX - tabW / 2, yBody, tx - wallAMidX + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      waPts.push({ x: wallALen / 2, y: yBody }, { x: wallALen / 2, y: H / 2 }, { x: -wallALen / 2, y: H / 2 });
      subParts.push({ subId: `${idPref}_a_wall`, codeName: `${codePref} WING-A WALL`, width: wallALen, height: H, perToolQty: 1, outer: polygonToPrimitives(waPts, reliefR), cutouts: [buildPillSlotPrimitives(0, 5, wallSlotTotalLen, slotW)], holes: [], engrave: [] });

      // 3) Fixed V-Bar (2 fixed round holes spaced EXACTLY 10 cm apart at (-200,0) & (-100,0), common-line nested inside Wing A!)
      const yTop = chanYTop - vClear;
      const yBotPeak = chanYBot + vClear;
      const yBotVal = chanYBot + vDepth + vClear;
      const fWallTabW = 16, hfWallNotch = (fWallTabW + c) / 2;
      const fWallMidX = (fixXTip + t + chanX1 - vClear) / 2;
      const fCapMidY = (yBotPeak + armYTop) / 2;
      const fCapTabW = 14, hfCapNotch = (fCapTabW + c) / 2;

      const fbarPts = [
        { x: fixXTip, y: yBotPeak },
        { x: chanX1, y: yBotPeak }, // Split at chanX1 so (-200..-195) matches Wing A 1:1 for common-line DXF dedupe!
        { x: chanX1 + vPitch, y: yBotPeak },
      ];
      for (let x = chanX1 + vPitch; x <= chanX0 - vPitch + 0.1; x += vPitch) {
        fbarPts.push({ x, y: yBotPeak }, { x: x + vPitch / 2, y: yBotVal });
      }
      fbarPts.push(
        { x: chanX0, y: yBotVal },
        { x: chanX0, y: yTop },
        { x: chanX1 - vClear, y: yTop },
        { x: chanX1 - vClear, y: armYTop }
      );
      const fbarOuter = [];
      for (let i = 0; i < fbarPts.length - 1; i++) {
        const a = fbarPts[i], b = fbarPts[i + 1];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 1e-4) {
          fbarOuter.push({ type: 'LINE', x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
      }
      pushOpenNotchedLinePrims(fbarOuter, chanX1 - vClear, armYTop, fixXTip, armYTop, [{ lo: (chanX1 - vClear) - fWallMidX - hfWallNotch, hi: (chanX1 - vClear) - fWallMidX + hfWallNotch }], notchD);
      pushOpenNotchedLinePrims(fbarOuter, fixXTip, armYTop, fixXTip, yBotPeak, [{ lo: armYTop - fCapMidY - hfCapNotch, hi: armYTop - fCapMidY + hfCapNotch }], notchD);
      const fbarHoles = [
        { x: fixHole1X, y: 0, d: holeDia, kind: 'fixture' },
        { x: fixHole2X, y: 0, d: holeDia, kind: 'fixture' },
      ];
      const fbarStamp = { letter: idLetter, x: (fixHole1X + fixHole2X) / 2, y: 0, h: isSmallHyb ? 5.5 : 6.0 };
      const fbarEngrave = makeLetterStamp(sf, `1${idLetter}`, fbarStamp.x, fbarStamp.y, fbarStamp.h);
      subParts.push({ subId: `${idPref}_fbar`, codeName: `${codePref} FIXED V-BAR`, width: chanX0 - fixXTip, height: armYTop - yBotPeak, perToolQty: 1, areaFactor: 0.72, nestInsideHostId: `${idPref}_a_base`, outer: fbarOuter, cutouts: [], holes: fbarHoles, engrave: fbarEngrave, _baseEngrave: [], pairStamp: fbarStamp });

      // 4) Fixed Bar Flush Working Wall (50 mm long at far-left tip -250..-200, 100% flush with Wing A's working face!)
      const fWallLen = (chanX1 - vClear) - fixXTip;
      const fWallCtrX = (fixXTip + (chanX1 - vClear)) / 2;
      const fwPts = [{ x: -fWallLen / 2 + t, y: yBody }];
      pushAccChamferedTab(fwPts, (fWallMidX - fWallCtrX) - fWallTabW / 2, yBody, (fWallMidX - fWallCtrX) + fWallTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      fwPts.push({ x: fWallLen / 2, y: yBody }, { x: fWallLen / 2, y: H / 2 }, { x: -fWallLen / 2 + t, y: H / 2 });
      pushAccChamferedTab(fwPts, -fWallLen / 2 + t, cornerZHi, -fWallLen / 2 + t, cornerZLo, p.tabProtrusion, p.tabChamfer);
      subParts.push({ subId: `${idPref}_fwall`, codeName: `${codePref} FIXED WALL`, width: fWallLen, height: H, perToolQty: 1, outer: polygonToPrimitives(fwPts, reliefR), cutouts: [], holes: [], engrave: [] });

      // 5) Fixed Bar End-Cap / Length-Stop Wall at x = -250
      const fCapW = armYTop - yBotPeak;
      const fcPts = [{ x: -fCapW / 2, y: yBody }];
      pushAccChamferedTab(fcPts, -fCapTabW / 2, yBody, fCapTabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      fcPts.push(
        { x: fCapW / 2, y: yBody }, { x: fCapW / 2, y: cornerZLo - c / 2 }, { x: fCapW / 2 - notchD, y: cornerZLo - c / 2 },
        { x: fCapW / 2 - notchD, y: cornerZHi + c / 2 }, { x: fCapW / 2, y: cornerZHi + c / 2 },
        { x: fCapW / 2, y: H / 2 }, { x: -fCapW / 2, y: H / 2 }
      );
      subParts.push({ subId: `${idPref}_fcap`, codeName: `${codePref} FIXED CAP`, width: fCapW, height: H, perToolQty: 1, outer: polygonToPrimitives(fcPts, reliefR), cutouts: [], holes: [], engrave: [] });

      // 6–8) Wing B Base + Wall + Cap (exact 150/200 mm rotating arm with 45°-180° hard stops!)
      const wingSlotC2C = isSmallHyb ? 50 : (holeDia <= 22 ? 100 : 50);
      const wingSlotCtr = isSmallHyb ? (holeDia <= 22 ? 75 : 95) : (holeDia <= 22 ? 100 : 125);
      const wingBBaseOuter = [];
      pushOpenNotchedLinePrims(wingBBaseOuter, armXLeft, armReach, armXLeft, wallJoin, [...wingBTabYs].reverse().map(ty => ({ lo: armReach - ty - hTabNotch, hi: armReach - ty + hTabNotch })), notchD);
      wingBBaseOuter.push(
        { type: 'LINE', x1: armXLeft, y1: wallJoin, x2: rIn * Math.cos(thB), y2: rIn * Math.sin(thB) },
        { type: 'ARC',  cx: 0, cy: 0, r: rIn, startAngle: thB, endAngle: aBRight, ccw: true },
        { type: 'LINE', x1: rIn * Math.cos(aBRight), y1: rIn * Math.sin(aBRight), x2: armXRight, y2: yOutB },
        { type: 'LINE', x1: armXRight, y1: yOutB, x2: armXRight, y2: armReach }
      );
      pushOpenNotchedLinePrims(wingBBaseOuter, armXRight, armReach, armXLeft, armReach, [{ lo: armXRight - hCapNotch, hi: armXRight + hCapNotch }], notchD);
      subParts.push({ subId: `${idPref}_b_base`, codeName: `${codePref} WING-B BASE`, width: armW + rIn, height: armReach + rIn, perToolQty: 1, areaFactor: 0.62, outer: wingBBaseOuter, cutouts: [buildVertPillSlotPrimitives(0, wingSlotCtr, slotW, wingSlotC2C + slotW)], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: [] });

      const wallBLen = armReach - wallJoin;
      const wallBMidY = (wallJoin + armReach) / 2;
      const wbPts = [{ x: -wallBLen / 2, y: yBody }];
      for (const ty of wingBTabYs) pushAccChamferedTab(wbPts, ty - wallBMidY - tabW / 2, yBody, ty - wallBMidY + tabW / 2, yBody, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: yBody });
      pushAccChamferedTab(wbPts, wallBLen / 2 - t, cornerZLo, wallBLen / 2 - t, cornerZHi, p.tabProtrusion, p.tabChamfer);
      wbPts.push({ x: wallBLen / 2 - t, y: H / 2 }, { x: -wallBLen / 2, y: H / 2 });
      subParts.push({ subId: `${idPref}_b_wall`, codeName: `${codePref} WING-B WALL`, width: wallBLen, height: H, perToolQty: 1, outer: polygonToPrimitives(wbPts, reliefR), cutouts: [buildPillSlotPrimitives(-t / 2, 5, wallSlotTotalLen, slotW)], holes: [], engrave: [] });

      const wingBCapMidX = (armXLeft + armXRight) / 2;
      const cbTabLX = 0 - wingBCapMidX;
      const cbPts = [{ x: -armW / 2, y: yBody }];
      pushAccChamferedTab(cbPts, cbTabLX - 9, yBody, cbTabLX + 9, yBody, p.tabProtrusion, p.tabChamfer);
      cbPts.push({ x: armW / 2, y: yBody }, { x: armW / 2, y: H / 2 }, { x: -armW / 2, y: H / 2 }, { x: -armW / 2, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZHi + c / 2 }, { x: -armW / 2 + notchD, y: cornerZLo - c / 2 }, { x: -armW / 2, y: cornerZLo - c / 2 });
      subParts.push({ subId: `${idPref}_b_cap`, codeName: `${codePref} WING-B CAP`, width: armW, height: H, perToolQty: 1, outer: polygonToPrimitives(cbPts, reliefR), cutouts: [], holes: [], engrave: [] });

      // 9) Pure round central Ø52 Protractor Dial (45·90·135·180 + 5° ticks!)
      const discOuter = [
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: 0, endAngle: Math.PI, ccw: true },
        { type: 'ARC', cx: 0, cy: 0, r: rDisc, startAngle: Math.PI, endAngle: Math.PI * 2, ccw: true },
      ];
      const discEngrave = [];
      const majorDegs = { 45: true, 90: true, 135: true, 180: true };
      const dialZeroDeg = (thB * 180) / Math.PI + 90;
      const digitH = Math.max(3.6, Math.min(4.6, (rDisc - holeDia / 2) * 0.24));
      const rTxt = holeDia / 2 + (rDisc - 4.0 - holeDia / 2) * 0.56;
      for (let deg = 45; deg <= 180; deg += 5) {
        const aRad = ((dialZeroDeg - deg) * Math.PI) / 180;
        const isMajor = !!majorDegs[deg];
        const is15 = deg % 15 === 0;
        const rTOut = rDisc - 0.5;
        const rTIn = isMajor ? (rDisc - 4.0) : (is15 ? (rDisc - 3.0) : (rDisc - 1.9));
        discEngrave.push({
          x1: rTIn * Math.cos(aRad), y1: rTIn * Math.sin(aRad),
          x2: rTOut * Math.cos(aRad), y2: rTOut * Math.sin(aRad),
        });
        if (isMajor && sf) {
          const str = String(deg);
          const tw = sf.measureTextWidth(str, digitH);
          const rawSegs = sf.textToSegments(str, -tw / 2, -digitH / 2, digitH);
          const rot = aRad - Math.PI / 2;
          const cr = Math.cos(rot), sr = Math.sin(rot);
          const tx = rTxt * Math.cos(aRad), ty = rTxt * Math.sin(aRad);
          for (let si = 0; si < rawSegs.length; si++) {
            const s = rawSegs[si];
            discEngrave.push({
              x1: tx + s.x1 * cr - s.y1 * sr,
              y1: ty + s.x1 * sr + s.y1 * cr,
              x2: tx + s.x2 * cr - s.y2 * sr,
              y2: ty + s.x2 * sr + s.y2 * cr,
            });
          }
        }
      }
      subParts.push({ subId: `${idPref}_disc`, codeName: `${codePref} DIAL DISC`, width: rDisc * 2, height: rDisc * 2, perToolQty: 1, areaFactor: 0.785, outer: discOuter, cutouts: [], holes: [{ x: 0, y: 0, d: holeDia, kind: 'fixture' }], engrave: discEngrave });

      const sx = isSmallHyb ? 40 : 50, sy = isSmallHyb ? -36 : -48;
      anchorHole = [sx, sy]; // Snaps pivot (0,0), fixed holes (-100,0) & (-200,0), AND arc-slot (0,-50) dead-center onto real table holes!
      assembly3D.push({ subId: `${idPref}_a_base`, orient: 'flat',   pos: [sx, sy, t / 2],                                  explode: [-12, -16, 8] });
      assembly3D.push({ subId: `${idPref}_a_wall`, orient: 'wallXZ', pos: [sx + wallAMidX, sy + armYTop - t / 2, H / 2],    explode: [-16,  10, 32] });
      assembly3D.push({ subId: `${idPref}_fbar`,   orient: 'flat',   pos: [sx, sy, t / 2],                                  explode: [-55, -16, 22] });
      assembly3D.push({ subId: `${idPref}_fwall`,  orient: 'wallXZ', pos: [sx + fWallCtrX, sy + armYTop - t / 2, H / 2],    explode: [-60,  10, 42] });
      assembly3D.push({ subId: `${idPref}_fcap`,   orient: 'wallYZ', pos: [sx + fixXTip + t / 2, sy + fCapMidY, H / 2],     explode: [-74, -10, 42] });
      assembly3D.push({ subId: `${idPref}_b_base`, orient: 'flat',   pos: [sx, sy, t / 2],                                  explode: [ 18,  16, 14] });
      assembly3D.push({ subId: `${idPref}_b_wall`, orient: 'wallYZ', pos: [sx + armXLeft + t / 2, sy + wallBMidY, H / 2],   explode: [ -8,  24, 38] });
      assembly3D.push({ subId: `${idPref}_b_cap`,  orient: 'wallXZ', pos: [sx + wingBCapMidX, sy + armReach - t / 2, H / 2],explode: [ 12,  42, 38] });
      assembly3D.push({ subId: `${idPref}_disc`,   orient: 'flat',   pos: [sx, sy, t * 1.52],                               explode: [  0,   0, 62] });
    } else if (toolId === 'vice_side_mount') {
      // ======================================================================
      // T17: SIDE-MOUNT CANTILEVER 3D BENCH VICE BRACKET — EXACT 200×200×H mm!
      //   4-Part Zero-Bend Cantilever Bracket mounted directly onto the table's
      //   side skirt:
      //   - Back plate: EXACT 200 × skirtH mm (200×200 mm on 200 mm skirt!),
      //     with mounting holes aligned 1:1 to exact table side-skirt grid
      //     (x = -50, 0, +50 on 50 mm pitch; x = -50, +50 on 100 mm pitch!)
      //   - Top universal vice shelf: EXACT 200 × 200 mm FLUSH with tabletop,
      //     tabbed into Back Plate's top open notches + 4 radial 45° X-longo
      //     slots + 2 axis slots + Ø24 center -> fits ANY vice!
      //   - 2 heavy triangular cantilever gussets at x = ±86 mm (100% CLEAR of
      //     all mounting holes AND all radial vice bolt slots!)
      // ======================================================================
      const Wb = 200;
      const D = 200;
      const Hb = skirtH;
      const backH = Hb;     // Exact 200×200 mm Back Plate on standard 200 mm skirt!
      const gussetH = Hb - t;
      const gx = Wb / 2 - t / 2; // Flush outer-edge gussets (±96 mm on t=8 -> 184 mm clear nut width!)
      const shelfTabXs = [-38, 38], shelfTabW = 24;
      const hShelfNotch = (shelfTabW + c) / 2;
      const notchD = t + c * 0.5;
      const gTopTabYs = [-t - 144, -t - 54], gTopTabLen = 24;
      const hGTopNotch = (gTopTabLen + c) / 2;
      const gBackTabZs = [Math.round(gussetH * 0.28), Math.round(gussetH * 0.72)], gBackTabH = 24;
      const hGBackNotch = (gBackTabH + c) / 2;

      // Compute exact table side-skirt hole row Z heights (matches geometry.js 1:1!)
      const usableH = Hb - 2 * edgeMargin;
      const skirtRowZs = [];
      if (usableH >= 0) {
        const nRows = Math.floor(usableH / pitch) + 1;
        const spanY = (nRows - 1) * pitch;
        for (let r = 0; r < nRows; r++) {
          const zRow = Hb / 2 + (-spanY / 2 + r * pitch);
          if (zRow >= holeDia / 2 + 10 && zRow <= gussetH - holeDia / 2 - 12) {
            skirtRowZs.push(zRow);
          }
        }
      }
      const activeRows = skirtRowZs.length >= 2
        ? [skirtRowZs[0], skirtRowZs[skirtRowZs.length - 1]]
        : (skirtRowZs.length === 1 ? [skirtRowZs[0]] : [gussetH * 0.25, gussetH * 0.75]);

      // 1) Back Mounting Plate: EXACT 200 × skirtH mm (wallXZ, local y in [-backH/2 .. +backH/2], maps to z in [0 .. backH])
      //    Open perimeter notches on TOP (for Shelf tabs) AND LEFT/RIGHT edges (for flush outer Gussets)!
      const backPts = [{ x: -Wb / 2, y: -backH / 2 }];
      // Right edge (bottom -> top) with 2 clean OPEN notches for right flush gusset tabs
      appendOpenNotchedEdgePts(
        backPts, Wb / 2, -backH / 2, Wb / 2, backH / 2,
        gBackTabZs.map(gz => ({ lo: gz - hGBackNotch, hi: gz + hGBackNotch })),
        notchD
      );
      // Top edge (right -> left) with 2 clean OPEN notches receiving Flush Shelf rearward tabs
      appendOpenNotchedEdgePts(
        backPts, Wb / 2, backH / 2, -Wb / 2, backH / 2,
        [...shelfTabXs].reverse().map(tx => ({ lo: Wb / 2 - tx - hShelfNotch, hi: Wb / 2 - tx + hShelfNotch })),
        notchD
      );
      // Left edge (top -> bottom) with 2 clean OPEN notches for left flush gusset tabs
      appendOpenNotchedEdgePts(
        backPts, -Wb / 2, backH / 2, -Wb / 2, -backH / 2,
        [...gBackTabZs].reverse().map(gz => ({ lo: backH - gz - hGBackNotch, hi: backH - gz + hGBackNotch })),
        notchD
      );

      const backHoleXs = pitch <= 60 ? [-50, 0, 50] : [-50, 50];
      anchorHole = pitch <= 60 ? [0, 0] : [-50, 0];
      const backHoles = [];
      for (const rz of activeRows) {
        const ly = rz - backH / 2;
        for (const bx of backHoleXs) {
          backHoles.push({ x: bx, y: ly, d: holeDia, kind: 'fixture' });
        }
      }
      const backCutouts = [];

      // 2) Horizontal Euro-Universal Vice Shelf: EXACT 200 × 200 mm (flat at z = Hb - t/2, y in [-D - t .. -t])
      //    Open notches on LEFT/RIGHT outer edges receive flush gusset upward tabs -> 184 mm clear width!
      const chF = 12;
      const shYStart = -D - t + chF;
      const shPts = [
        { x: -Wb / 2 + chF, y: -D - t }, { x: Wb / 2 - chF, y: -D - t },
      ];
      // Right vertical edge (front chamfer -> rear) with 2 clean OPEN notches for right flush gusset tabs
      appendOpenNotchedEdgePts(
        shPts, Wb / 2, shYStart, Wb / 2, -t,
        gTopTabYs.map(gy => ({ lo: gy - shYStart - hGTopNotch, hi: gy - shYStart + hGTopNotch })),
        notchD
      );
      // Rear edge (y = -t, right -> left) with 2 rearward chamfered tabs locking into Back Plate's top open notches
      for (const tx of [...shelfTabXs].reverse()) {
        pushAccChamferedTab(shPts, tx + shelfTabW / 2, -t, tx - shelfTabW / 2, -t, p.tabProtrusion, p.tabChamfer);
      }
      // Left vertical edge (rear -> front chamfer) with 2 clean OPEN notches for left flush gusset tabs
      appendOpenNotchedEdgePts(
        shPts, -Wb / 2, -t, -Wb / 2, shYStart,
        [...gTopTabYs].reverse().map(gy => ({ lo: (-t) - gy - hGTopNotch, hi: (-t) - gy + hGTopNotch })),
        notchD
      );

      const yMid = -t - D / 2; // centered at -108 mm (+dy towards table rear, -dy towards front jaws)
      const shCutouts = [];
      const pushViceSlot = (dx1, dy1, dx2, dy2, w) => {
        const cx = (dx1 + dx2) / 2;
        const cy = yMid + (dy1 + dy2) / 2;
        const segLen = Math.hypot(dx2 - dx1, dy2 - dy1);
        const ang = Math.atan2(dy2 - dy1, dx2 - dx1);
        shCutouts.push(buildAngledPillSlotPrimitives(cx, cy, segLen + w, w, ang));
      };
      // Euro-Universal 16/20 Vice Slot Matrix (min steel web >= 6 mm, all M8/M10/M12 standard vices!):
      // 1) Rear 45° outer slots (56..81) -> Wilton 4"-6", Unior 721 125 & 150
      pushViceSlot( 56,  56,  81,  81, 14);
      pushViceSlot(-56,  56, -81,  81, 14);
      // 2) Front 45° outer slots (45..81) -> Wilton, Unior, York 125/150/160, Record 4", Heuer 140 & Matador 100 front
      pushViceSlot( 45, -45,  81, -81, 14);
      pushViceSlot(-45, -45, -81, -81, 14);
      // 3) Centerline Y-slots (+Y, -Y) -> all 3-bolt 120°/triangular vices + 45°-rotated Bessey
      pushViceSlot(  0,  24,   0,  86, 14);
      pushViceSlot(  0, -24,   0, -86, 14);
      // 4) Front-mid horizontal X-slots (y = -18) -> Bessey 4.5", York 80/100, Record 3", Heuer 100/120 front
      pushViceSlot( 26, -18,  80, -18, 14);
      pushViceSlot(-26, -18, -80, -18, 14);
      // 5) Upper Euro rear slots -> Heuer 120, Matador 100, Heuer 140
      pushViceSlot( 37,  80,  47.5, 74, 13);
      pushViceSlot(-37,  80, -47.5, 74, 13);

      const shHoles = [
        { x:   0, y: yMid,      d: 18, kind: 'fixture' }, // Center clearance hole
        { x: -28, y: yMid + 55, d: 11, kind: 'fixture' }, // Heuer Front 100 rear M8
        { x:  28, y: yMid + 55, d: 11, kind: 'fixture' }, // Heuer Front 100 rear M8
      ];

      // 3) 2× Heavy Triangular Cantilever Gussets (wallYZ at x = ±gx, flush with outer 200 mm edges!)
      const gFrontY = -D - t + 16;
      const gBackY = -t;
      const gBotY = -gussetH / 2 + 8;
      const gTopY = gussetH / 2;
      const gPts = [
        { x: gFrontY, y: gTopY - 14 },
        { x: gBackY - 14, y: gBotY },
        { x: gBackY, y: gBotY },
      ];
      // Rear vertical edge (bottom -> top) with 2 rearward chamfered tabs into Back Plate!
      for (const gz of gBackTabZs) {
        const ly = gz - gussetH / 2;
        pushAccChamferedTab(gPts, gBackY, ly - gBackTabH / 2, gBackY, ly + gBackTabH / 2, p.tabProtrusion, p.tabChamfer);
      }
      gPts.push({ x: gBackY, y: gTopY });
      // Top horizontal edge (rear -> front) with 2 upward chamfered tabs into Horizontal Shelf!
      for (const gy of [...gTopTabYs].reverse()) {
        pushAccChamferedTab(gPts, gy + gTopTabLen / 2, gTopY, gy - gTopTabLen / 2, gTopY, p.tabProtrusion, p.tabChamfer);
      }
      gPts.push({ x: gFrontY, y: gTopY });

      subParts.push({ subId: 'acc_t8_back',   codeName: 'T17 VICE BACK',   width: Wb, height: backH, perToolQty: 1, outer: polygonToPrimitives(backPts, reliefR), cutouts: backCutouts, holes: backHoles, engrave: [] });
      subParts.push({ subId: 'acc_t8_shelf',  codeName: 'T17 VICE SHELF',  width: Wb, height: D, perToolQty: 1, areaFactor: 0.86, outer: polygonToPrimitives(shPts, reliefR), cutouts: shCutouts, holes: shHoles, engrave: [] });
      subParts.push({ subId: 'acc_t8_gusset', codeName: 'T17 VICE GUSSET', width: Math.round(gBackY - gFrontY), height: gussetH, perToolQty: 2, areaFactor: 0.56, outer: polygonToPrimitives(gPts, reliefR), cutouts: [], holes: [], engrave: [] });

      assembly3D.push({ subId: 'acc_t8_back',   orient: 'wallXZ', pos: [0, -t / 2, backH / 2],   explode: [  0,  22,  0] });
      assembly3D.push({ subId: 'acc_t8_shelf',  orient: 'flat',   pos: [0, 0, Hb - t / 2],       explode: [  0, -28, 34] });
      assembly3D.push({ subId: 'acc_t8_gusset', orient: 'wallYZ', pos: [-gx, 0, gussetH / 2],    explode: [-32, -14,  8] });
      assembly3D.push({ subId: 'acc_t8_gusset', orient: 'wallYZ', pos: [ gx, 0, gussetH / 2],    explode: [ 32, -14,  8] });
    }

    // Compute exact per-tool steel weight, cut length, holes
    let unitWeightKg = 0;
    let unitCutLengthMm = 0;
    let unitHolesCount = 0;
    let totalSubParts = 0;

    for (const sp of subParts) {
      const grossArea = sp.width * sp.height * (sp.areaFactor || 1);
      let holeArea = 0, holePerim = 0;
      for (const h of sp.holes) {
        const r = h.d / 2;
        holeArea += Math.PI * r * r;
        holePerim += Math.PI * h.d;
      }
      let cutoutPerim = 0, cutoutArea = 0;
      for (const co of sp.cutouts) {
        cutoutPerim += helpers.primitivesLength(co);
        if (typeof co.areaMm2 === 'number' && co.areaMm2 > 0) {
          cutoutArea += co.areaMm2;
          continue;
        }
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pr of co) {
          if (pr.type === 'LINE') {
            minX = Math.min(minX, pr.x1, pr.x2); maxX = Math.max(maxX, pr.x1, pr.x2);
            minY = Math.min(minY, pr.y1, pr.y2); maxY = Math.max(maxY, pr.y1, pr.y2);
          } else if (pr.type === 'ARC') {
            minX = Math.min(minX, pr.cx - pr.r); maxX = Math.max(maxX, pr.cx + pr.r);
            minY = Math.min(minY, pr.cy - pr.r); maxY = Math.max(maxY, pr.cy + pr.r);
          }
        }
        if (isFinite(minX)) cutoutArea += (maxX - minX) * (maxY - minY) * 0.65;
      }
      const outerPerim = helpers.primitivesLength(sp.outer);
      const netArea = Math.max(grossArea * 0.22, grossArea - holeArea - cutoutArea);
      const spWeightKg = netArea * t * STEEL_DENSITY_KG_PER_MM3;
      const spCutMm = outerPerim + cutoutPerim + holePerim;

      let spEngraveMm = 0;
      if (sp.engrave && sp.engrave.length > 0) {
        for (let ei = 0; ei < sp.engrave.length; ei++) {
          const eg = sp.engrave[ei];
          spEngraveMm += Math.hypot(eg.x2 - eg.x1, eg.y2 - eg.y1);
        }
      }
      sp.netAreaMm2 = netArea;
      sp.unitWeightKg = spWeightKg;
      sp.unitCutLengthMm = spCutMm;
      sp.unitEngraveMm = spEngraveMm;

      unitWeightKg += spWeightKg * sp.perToolQty;
      unitCutLengthMm += spCutMm * sp.perToolQty;
      unitHolesCount += sp.holes.length * sp.perToolQty;
      totalSubParts += sp.perToolQty;
    }

    return {
      toolId,
      params: p,
      subParts,
      assembly3D,
      anchorHole,
      unitWeightKg,
      unitCutLengthMm,
      unitHolesCount,
      totalSubParts,
    };
  }

  function generateAccessories(cfg, helpers) {
    const qtyMap = cfg.accessories || {};
    const params = getAccessoryParams(cfg);
    const catalogDetails = [];
    const activeParts = [];
    const active3DTools = [];

    let totalToolCount = 0;
    let totalLaserParts = 0;
    let totalWeightKg = 0;
    let totalCutLengthMm = 0;
    let totalHolesCount = 0;
    const activeById = {};

    for (const meta of CATALOG) {
      const qty = Math.max(0, Math.min(50, parseInt(qtyMap[meta.id], 10) || 0));
      const tpl = buildToolTemplate(meta.id, cfg, helpers);

      const effFuncHr = typeof meta.funcHr === 'function' ? meta.funcHr(params) : meta.funcHr;
      const effFuncEn = typeof meta.funcEn === 'function' ? meta.funcEn(params) : meta.funcEn;

      catalogDetails.push({
        id: meta.id,
        code: meta.code,
        category: meta.category || 'standard',
        tier: meta.tier,
        kind: meta.kind,
        mountOnSideSkirt: !!meta.mountOnSideSkirt,
        nameHr: meta.nameHr,
        nameEn: meta.nameEn,
        funcHr: effFuncHr,
        funcEn: effFuncEn,
        dimsText: meta.dimsLabel(params),
        subPartsPerTool: tpl.totalSubParts,
        qty,
        unitWeightKg: tpl.unitWeightKg,
        totalWeightKg: tpl.unitWeightKg * qty,
        unitCutLengthMm: tpl.unitCutLengthMm,
        totalCutLengthMm: tpl.unitCutLengthMm * qty,
        unitHolesCount: tpl.unitHolesCount,
        totalHolesCount: tpl.unitHolesCount * qty,
        subParts: tpl.subParts,
        assembly3D: tpl.assembly3D,
      });

      if (qty > 0) {
        totalToolCount += qty;
        totalWeightKg += tpl.unitWeightKg * qty;
        totalCutLengthMm += tpl.unitCutLengthMm * qty;
        totalHolesCount += tpl.unitHolesCount * qty;
        activeById[meta.id] = { meta, tpl, qty };

        const sf = global.WTG && global.WTG.StrokeFont;
        for (const sp of tpl.subParts) {
          const spQty = sp.perToolQty * qty;
          totalLaserParts += spQty;
          if (sp.pairStamp) {
            // Emit a unique 1:1 per-copy bottom plate for every added measuring tool (e.g. 1C, 2C, 3C...)
            // so each mating pair carries its own unique laser mark AND nests together at 0 mm common-line!
            const baseEng = sp._baseEngrave || [];
            for (let copyNum = 1; copyNum <= qty; copyNum++) {
              const pairTag = `${copyNum}${sp.pairStamp.letter}`;
              const copyEng = [...baseEng, ...makeLetterStamp(sf, pairTag, sp.pairStamp.x, sp.pairStamp.y, sp.pairStamp.h)];
              let copyEngMm = 0;
              for (let ei = 0; ei < copyEng.length; ei++) {
                const eg = copyEng[ei];
                copyEngMm += Math.hypot(eg.x2 - eg.x1, eg.y2 - eg.y1);
              }
              activeParts.push({
                id: `${sp.subId}_p${copyNum}`,
                codeName: `${sp.codeName} [${pairTag}]`,
                isAccessory: true,
                accessoryId: meta.id,
                accessoryNameHr: meta.nameHr,
                accessoryNameEn: meta.nameEn,
                nestInsideHostId: sp.nestInsideHostId ? `${sp.nestInsideHostId}_p${copyNum}` : null,
                width: sp.width,
                height: sp.height,
                qty: sp.perToolQty,
                outer: sp.outer,
                cutouts: sp.cutouts,
                holes: sp.holes,
                engrave: copyEng,
                netAreaMm2: sp.netAreaMm2,
                unitWeightKg: sp.unitWeightKg,
                totalWeightKg: sp.unitWeightKg * sp.perToolQty,
                unitCutLengthMm: sp.unitCutLengthMm,
                unitEngraveMm: copyEngMm,
              });
            }
          } else {
            activeParts.push({
              id: sp.subId,
              codeName: sp.codeName,
              isAccessory: true,
              accessoryId: meta.id,
              accessoryNameHr: meta.nameHr,
              accessoryNameEn: meta.nameEn,
              nestInsideHostId: sp.nestInsideHostId || null,
              width: sp.width,
              height: sp.height,
              qty: spQty,
              outer: sp.outer,
              cutouts: sp.cutouts,
              holes: sp.holes,
              engrave: sp.engrave ? [...sp.engrave] : [],
              netAreaMm2: sp.netAreaMm2,
              unitWeightKg: sp.unitWeightKg,
              totalWeightKg: sp.unitWeightKg * spQty,
              unitCutLengthMm: sp.unitCutLengthMm,
              unitEngraveMm: sp.unitEngraveMm || 0,
            });
          }
        }
      }
    }

    // Build 1:1 3D placement list in exact user-addition order (cfg.accOrder) so every added tool
    // lands smoothly on the welding table in the order added without reshuffling earlier pieces!
    const placedCounts = {};
    const orderedIds = [];
    if (Array.isArray(cfg.accOrder)) {
      for (const tid of cfg.accOrder) {
        const entry = activeById[tid];
        if (!entry) continue;
        const soFar = placedCounts[tid] || 0;
        if (soFar < entry.qty) {
          placedCounts[tid] = soFar + 1;
          orderedIds.push(tid);
        }
      }
    }
    // Append any remaining copies (e.g., from legacy saved links without accOrder)
    for (const meta of CATALOG) {
      const entry = activeById[meta.id];
      if (!entry) continue;
      let soFar = placedCounts[meta.id] || 0;
      while (soFar < entry.qty) {
        soFar++;
        placedCounts[meta.id] = soFar;
        orderedIds.push(meta.id);
      }
    }

    const copyCounters = {};
    const MAX_3D_COPIES = 60;
    for (const tid of orderedIds) {
      if (active3DTools.length >= MAX_3D_COPIES) break;
      const { meta, tpl, qty } = activeById[tid];
      const copyIdx = copyCounters[tid] || 0;
      copyCounters[tid] = copyIdx + 1;
      const copyNum = copyIdx + 1;
      const stampedSubIds = new Set(tpl.subParts.filter(sp => sp.pairStamp).map(sp => sp.subId));
      const copyAssembly3D = stampedSubIds.size > 0
        ? tpl.assembly3D.map(piece => (stampedSubIds.has(piece.subId)
            ? Object.assign({}, piece, { subId: `${piece.subId}_p${copyNum}` })
            : piece))
        : tpl.assembly3D;
      active3DTools.push({
        toolId: meta.id,
        code: meta.code,
        nameHr: meta.nameHr,
        nameEn: meta.nameEn,
        kind: meta.kind,
        mountOnSideSkirt: !!meta.mountOnSideSkirt,
        copyIdx,
        orderedQty: qty,
        subParts: tpl.subParts,
        assembly3D: copyAssembly3D,
        anchorHole: tpl.anchorHole || [0, 0],
      });
    }

    return {
      activePackage: detectActivePackage(qtyMap),
      params,
      catalogDetails,
      activeParts,
      active3DTools,
      totalToolCount,
      totalLaserParts,
      totalWeightKg,
      totalCutLengthMm,
      totalHolesCount,
    };
  }

  global.WTG = global.WTG || {};
  global.WTG.Accessories = {
    CATEGORIES,
    CATALOG,
    PACKAGES,
    getDefaultQuantities,
    detectActivePackage,
    getAccessoryParams,
    generateAccessories,
  };
})(window);
