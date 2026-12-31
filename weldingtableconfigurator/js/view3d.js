/* ============================================================================
 * view3d.js — Interactive Three.js 3D Welding Table Assembly Viewer
 *
 * Features:
 *  - Exact 3D extrusion from geometry.js contours (LINE + ARC + cutouts + holes)
 *  - Brushed steel PBR shading + crisp CAD EdgesGeometry wireframes
 *  - Smooth Exploded View (0..100%) separating Top, Skirts, Long Ribs, Short Ribs
 *  - 3D Dimension callouts (L, W, H) with dynamic sprite labels
 *  - Interactive Raycasting Part Highlighting + Floating Tooltip
 *  - Render Holes toggle for FPS control + Reset View & Camera Presets
 * ========================================================================== */
(function (global) {
  'use strict';

  function normalizeAngle(a) {
    const TWO_PI = Math.PI * 2;
    let r = a % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r;
  }

  /**
   * Trace an array of CAD LINE+ARC primitives into a THREE.Shape or THREE.Path
   */
  function tracePrimitives(shapeOrPath, prims) {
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
        // THREE.Path.absarc(x, y, r, startAngle, endAngle, aClockwise)
        shapeOrPath.absarc(p.cx, p.cy, p.r, p.startAngle, p.endAngle, !p.ccw);
      }
    }
    shapeOrPath.closePath();
  }

  /**
   * Build extruded BufferGeometry for a single CAD part (centered along local Z in [-t/2, +t/2])
   */
  function buildPartGeometry(part, thickness, renderHoles) {
    const shape = new THREE.Shape();
    tracePrimitives(shape, part.outer);

    // Internal tab/lifting cutouts
    for (let i = 0; i < part.cutouts.length; i++) {
      const holePath = new THREE.Path();
      tracePrimitives(holePath, part.cutouts[i]);
      shape.holes.push(holePath);
    }

    // Circular holes (respects renderHoles toggle for FPS on giant tables)
    if (renderHoles && part.holes.length > 0) {
      const segs = part.holes.length > 400 ? 10 : 16;
      for (let i = 0; i < part.holes.length; i++) {
        const h = part.holes[i];
        const r = h.d / 2;
        const hp = new THREE.Path();
        // Sample clean polygon for fast Earcut triangulation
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
      curveSegments: 6,
    });
    // Center extrusion along Z so local Z spans [-t/2, +t/2]
    geo.translate(0, 0, -thickness / 2);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Create a crisp canvas sprite for 3D dimension labels
   */
  function makeLabelSprite(text, isDark) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 320;
    canvas.height = 84;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Pill background (Dalmafence Architectural Dark Forest & Brushed Brass)
    ctx.fillStyle = isDark ? 'rgba(19, 28, 26, 0.92)' : 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = isDark ? '#c4a464' : '#183a34';
    ctx.lineWidth = 3;

    const r = 18;
    const x = 8, y = 8, w = canvas.width - 16, h = canvas.height - 16;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 10;
    return sprite;
  }

  // ============================================================================
  // AUTOMATIC CALENDAR SEASONAL DETECTOR (Božić, Nova godina, Uskrs)
  // ============================================================================
  function computeEasterSunday(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  function detectSeasonalTheme(nowDate) {
    const now = nowDate instanceof Date ? nowDate : new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1; // 1..12
    const d = now.getDate();      // 1..31

    // Nova godina: 30.12. – 02.01. (Prskalice + vatromet!)
    if ((m === 12 && d >= 30) || (m === 1 && d <= 2)) {
      return 'newyear';
    }
    // Božićno vrijeme: 01.12. – 29.12. i 03.01. – 06.01. (Snijeg + mali bor!)
    if ((m === 12 && d >= 1 && d <= 29) || (m === 1 && d >= 3 && d <= 6)) {
      return 'christmas';
    }
    // St. Patrick's Day: 15.03. – 18.03. (Lonac zlata, duga, zeleni šešir i djeteline!)
    if (m === 3 && d >= 15 && d <= 18) {
      return 'stpatricks';
    }
    // Uskrs: Cvjetnica (-7 dana) do utorka nakon Uskrsnog ponedjeljka (+2 dana)
    const easter = computeEasterSunday(y);
    const todayMid = new Date(y, m - 1, d);
    const diffDays = Math.round((todayMid.getTime() - easter.getTime()) / 86400000);
    if (diffDays >= -7 && diffDays <= 2) {
      return 'easter';
    }
    return 'none';
  }

  function makeRadialParticleTexture(kind) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    if (kind === 'spark') {
      // Crisp 4-point star-spark + hot core
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.28, 'rgba(255,235,165,0.95)');
      grad.addColorStop(0.65, 'rgba(255,175,60,0.4)');
      grad.addColorStop(1, 'rgba(255,120,20,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = 'rgba(255,250,220,0.92)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(32, 4); ctx.lineTo(32, 60);
      ctx.moveTo(4, 32); ctx.lineTo(60, 32);
      ctx.stroke();
    } else if (kind === 'shamrock') {
      // Crisp glowing 3-leaf Irish emerald shamrock + stem
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 2;
      const leaves = [
        { cx: 32, cy: 19 },
        { cx: 20, cy: 35 },
        { cx: 44, cy: 35 },
      ];
      for (const lf of leaves) {
        ctx.beginPath();
        ctx.arc(lf.cx, lf.cy, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(32, 34);
      ctx.quadraticCurveTo(32, 48, 37, 57);
      ctx.stroke();
    } else {
      // Soft glowing snowflake puff
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,0.98)');
      grad.addColorStop(0.45, 'rgba(240,248,255,0.82)');
      grad.addColorStop(0.8, 'rgba(215,232,250,0.28)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }

  function makePaintedEggTexture(baseHex, accentHex, pattern) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 128);

    ctx.fillStyle = accentHex;
    ctx.strokeStyle = accentHex;
    if (pattern === 'stripes') {
      ctx.fillRect(0, 26, 128, 12);
      ctx.fillRect(0, 58, 128, 14);
      ctx.fillRect(0, 90, 128, 12);
      ctx.fillStyle = '#ffffff';
      for (let x = 8; x < 128; x += 20) {
        ctx.beginPath(); ctx.arc(x, 65, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pattern === 'dots') {
      for (let y = 20; y < 114; y += 22) {
        const shift = (Math.floor(y / 22) % 2) * 11;
        for (let x = 10 + shift; x < 128; x += 22) {
          ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else {
      // Zigzag Easter band
      ctx.lineWidth = 6;
      for (const y0 of [36, 68, 96]) {
        ctx.beginPath();
        for (let x = 0; x <= 128; x += 16) {
          const yy = y0 + ((x / 16) % 2 === 0 ? -7 : 7);
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function makeRabbitFurTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    // Warm natural cottontail agouti base coat
    ctx.fillStyle = '#b49272';
    ctx.fillRect(0, 0, 128, 128);
    // Fine multi-tone soft fur strokes (light cream, warm fawn, soft umber)
    const strokes = ['#cbb094', '#9c7958', '#d9c3aa', '#8a684a', '#bfa082'];
    for (let i = 0; i < 650; i++) {
      ctx.strokeStyle = strokes[i % strokes.length];
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.2;
      const x = (i * 47) % 128;
      const y = (i * 83) % 128;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + ((i % 3) - 1) * 1.5, y + 6 + (i % 4));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  class View3D {
    constructor(containerEl, options) {
      this.container = containerEl;
      this.onHoverPart = options.onHoverPart || (() => {});

      this.model = null;
      this.isDark = true;
      this.isVisible = false;
      this.exploded = 0; // 0..100
      this.showDimensions = true;
      this.highlightParts = true;
      this.renderHoles = true;

      // Automatic Seasonal 3D Ambiance ('auto' | 'off' | 'christmas' | 'newyear' | 'easter')
      this.seasonalMode = 'auto';
      this._seasonalState = null;
      this._seasonalPropGroup = null;
      this._seasonalPropBaseY = 0;
      this._seasonalPropExplodeY = 0;
      this._lastAnimTs = 0;

      this.meshItems = []; // [{ mesh, part, basePos, explodeVec, edges }]
      this.hoveredItem = null;
      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2(-10, -10);
      this.lastClientPos = { x: 0, y: 0 };

      this._initThree();
      this._bindEvents();
      this._animate();
    }

    _initThree() {
      this.scene = new THREE.Scene();

      const w = Math.max(100, this.container.clientWidth);
      const h = Math.max(100, this.container.clientHeight);
      this.camera = new THREE.PerspectiveCamera(40, w / h, 5, 40000);
      this.camera.position.set(1800, 1450, 2100);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.maxDistance = 15000;
      this.controls.minDistance = 200;

      // Lighting setup (neutral industrial photography studio — authentic raw brushed steel, zero artificial cyan/yellow glare)
      this.hemiLight = new THREE.HemisphereLight(0xf1f4f7, 0x1e2524, 0.88);
      this.scene.add(this.hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 0.96);
      keyLight.position.set(2200, 3200, 2000);
      keyLight.castShadow = true;
      this.scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd8e0e6, 0.42);
      fillLight.position.set(-2200, 1400, -1800);
      this.scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xe0d9cb, 0.34);
      rimLight.position.set(0, -1600, 1200);
      this.scene.add(rimLight);

      // Groups
      this.assemblyGroup = new THREE.Group();
      this.dimsGroup = new THREE.Group();
      this.seasonalGroup = new THREE.Group();
      this.scene.add(this.assemblyGroup);
      this.scene.add(this.dimsGroup);
      this.scene.add(this.seasonalGroup);

      // Floor reference grid
      this.gridHelper = new THREE.GridHelper(6000, 30, 0x334155, 0x1e293b);
      this.gridHelper.position.y = -2;
      this.scene.add(this.gridHelper);

      // Materials
      this.matSteelTop = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.62,
        roughness: 0.34,
      });
      this.matSteelSkirt = new THREE.MeshStandardMaterial({
        color: 0x7c8ca3,
        metalness: 0.62,
        roughness: 0.38,
      });
      this.matSteelRib = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.58,
        roughness: 0.42,
      });
      this.matTube = new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.65,
        roughness: 0.36,
      });
      this.matDarkMetal = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.55,
        roughness: 0.48,
      });
      this.matChrome = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.85,
        roughness: 0.2,
      });
      this.matRubber = new THREE.MeshStandardMaterial({
        color: 0x111827,
        metalness: 0.08,
        roughness: 0.88,
      });
      this.matWheel = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        metalness: 0.15,
        roughness: 0.42,
      });
      this.matBrake = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        metalness: 0.35,
        roughness: 0.4,
      });
      this.matAccessory = new THREE.MeshStandardMaterial({
        color: 0xc4a464,
        metalness: 0.60,
        roughness: 0.36,
      });
      this.matHighlight = new THREE.MeshStandardMaterial({
        color: 0xc4a464,
        emissive: 0x8a6d36,
        emissiveIntensity: 0.30,
        metalness: 0.58,
        roughness: 0.32,
      });
      this.edgeMat = new THREE.LineBasicMaterial({ color: 0x0d1413, transparent: true, opacity: 0.44 });
      this.edgeHighlightMat = new THREE.LineBasicMaterial({ color: 0xe2cca0, transparent: true, opacity: 0.90 });
      this.engraveMat = new THREE.LineBasicMaterial({ color: 0xd6bc86, transparent: true, opacity: 0.85 });
      this.accEngraveMat = new THREE.LineBasicMaterial({ color: 0x1a1408, transparent: true, opacity: 0.94 });

      this.setTheme(true);
    }

    _bindEvents() {
      const dom = this.renderer.domElement;

      dom.addEventListener('pointermove', (e) => {
        if (!this.isVisible || !this.highlightParts) return;
        const rect = dom.getBoundingClientRect();
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.lastClientPos = { x: e.clientX, y: e.clientY };
        this._checkHover();
      });

      dom.addEventListener('pointerleave', () => {
        this._clearHover();
      });

      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const w = Math.max(100, this.container.clientWidth);
      const h = Math.max(100, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    setVisible(visible) {
      this.isVisible = visible;
      if (visible) {
        this.resize();
      } else {
        this._clearHover();
      }
    }

    setTheme(isDark) {
      this.isDark = isDark;
      this.scene.background = new THREE.Color(isDark ? 0x101816 : 0xf3f1ec);
      this.scene.remove(this.gridHelper);
      this.gridHelper = new THREE.GridHelper(
        6000,
        30,
        isDark ? 0x263532 : 0x8ea39e,
        isDark ? 0x182321 : 0xdcd9d0
      );
      this.gridHelper.position.y = -2;
      this.scene.add(this.gridHelper);
      if (this.model) {
        this._rebuildDimensions();
        if (this._seasonalState && (this._seasonalState.type === 'christmas' || this._seasonalState.type === 'newyear' || this._seasonalState.type === 'stpatricks')) {
          this._rebuildSeasonal();
        }
      }
    }

    setExploded(val) {
      this.exploded = Math.max(0, Math.min(100, Number(val) || 0));
      this._applyExplodedPositions();
    }

    setShowDimensions(flag) {
      this.showDimensions = !!flag;
      this.dimsGroup.visible = this.showDimensions;
    }

    setSeasonalMode(mode) {
      const allowed = ['auto', 'off', 'christmas', 'newyear', 'stpatricks', 'easter'];
      this.seasonalMode = allowed.includes(mode) ? mode : 'auto';
      this._rebuildSeasonal();
    }

    getSeasonalInfo() {
      const autoTheme = detectSeasonalTheme(new Date());
      const activeTheme = this.seasonalMode === 'auto'
        ? autoTheme
        : (this.seasonalMode === 'off' ? 'none' : this.seasonalMode);
      return { mode: this.seasonalMode, autoTheme, activeTheme };
    }

    setHighlightParts(flag) {
      this.highlightParts = !!flag;
      if (!flag) this._clearHover();
    }

    setRenderHoles(flag) {
      const changed = this.renderHoles !== !!flag;
      this.renderHoles = !!flag;
      if (changed && this.model) {
        this.buildAssembly(this.model, false);
      }
    }

    resetCamera(preset) {
      if (!this.model) return;
      const { L, W, H, enableLegs, tableWorkHeight } = this.model.dims;
      const totalH = enableLegs ? tableWorkHeight : H;
      const diag = Math.hypot(L, W, totalH);
      const dist = diag * 1.42;
      const targetY = enableLegs ? totalH * 0.56 : H * 0.35;
      this.controls.target.set(0, targetY, 0);

      if (preset === 'top') {
        this.camera.position.set(0, targetY + dist * 1.12, 1);
      } else if (preset === 'front') {
        this.camera.position.set(0, targetY, dist * 1.05);
      } else if (preset === 'bottom') {
        this.camera.position.set(dist * 0.62, -dist * 0.28, dist * 0.78);
      } else {
        // Default isometric hero angle with generous margin for legs, dimensions & exploded view
        this.camera.position.set(dist * 0.68, targetY + dist * 0.44, dist * 0.88);
      }
      this.controls.update();
    }

    _disposeGroup(group) {
      const sharedMats = [
        this.matSteelTop, this.matSteelSkirt, this.matSteelRib, this.matTube,
        this.matDarkMetal, this.matChrome, this.matRubber, this.matWheel,
        this.matBrake, this.matAccessory, this.matHighlight, this.edgeMat, this.edgeHighlightMat, this.engraveMat, this.accEngraveMat,
      ];
      while (group.children.length > 0) {
        const obj = group.children[0];
        group.remove(obj);
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material.map) obj.material.map.dispose();
        if (obj.material && !sharedMats.includes(obj.material)) {
          obj.material.dispose();
        }
        if (obj.children && obj.children.length > 0) {
          this._disposeGroup(obj);
        }
      }
    }

    /**
     * Helper: build a realistic crowned industrial wheel (polyurethane tread + spoked metallic rim + hub + axle)
     * Axis along local X (same orientation as CylinderGeometry rotated Z = PI/2).
     */
    _buildRealisticWheel(radius, width, treadMat, rimMat, hubMat, chromeMat) {
      const wg = new THREE.Group();
      const treadThick = Math.max(5, radius * 0.22);
      const rimR = radius - treadThick;

      // 1. Crowned Polyurethane Tire Tread (main cylinder + beveled torus shoulders for rounded edge)
      const bevelR = Math.min(4.5, width * 0.14);
      const mainCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius, width - bevelR * 2, 32),
        treadMat
      );
      mainCyl.rotation.z = Math.PI / 2;
      mainCyl.castShadow = true;
      wg.add(mainCyl);

      for (const sx of [-1, 1]) {
        const shoulder = new THREE.Mesh(
          new THREE.TorusGeometry(radius - bevelR, bevelR, 10, 32),
          treadMat
        );
        shoulder.rotation.y = Math.PI / 2;
        shoulder.position.x = sx * (width / 2 - bevelR);
        wg.add(shoulder);
      }

      // 2. Outer Rim Ring + Recessed Inner Hub Web + 6 Proud Machined Spokes
      const rimRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimR - 1.5, 3.2, 10, 32),
        rimMat
      );
      rimRing.rotation.y = Math.PI / 2;
      for (const sx of [-1, 1]) {
        const ringCopy = rimRing.clone();
        ringCopy.position.x = sx * (width / 2 - 4);
        wg.add(ringCopy);
      }

      // Recessed inner dark web
      const web = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR, rimR, width * 0.42, 28),
        hubMat
      );
      web.rotation.z = Math.PI / 2;
      wg.add(web);

      // 6 Radial Structural Spokes standing proud on both faces of the recessed web
      const spokeLen = rimR * 0.88;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(width * 0.74, Math.max(4.5, rimR * 0.19), spokeLen),
          rimMat
        );
        spoke.rotation.x = ang;
        spoke.position.set(0, Math.sin(ang) * spokeLen * 0.42, Math.cos(ang) * spokeLen * 0.42);
        wg.add(spoke);
      }

      // 3. Center Bearing Boss + Dust Seal + Steel Axle Bolt & Hex Locknut
      const boss = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 0.36, rimR * 0.36, width + 3, 20),
        hubMat
      );
      boss.rotation.z = Math.PI / 2;
      wg.add(boss);

      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(Math.max(5.5, radius * 0.14), Math.max(5.5, radius * 0.14), width + 20, 16),
        chromeMat
      );
      axle.rotation.z = Math.PI / 2;
      wg.add(axle);

      for (const sx of [-1, 1]) {
        const nut = new THREE.Mesh(
          new THREE.CylinderGeometry(Math.max(8, radius * 0.22), Math.max(8, radius * 0.22), 7, 6),
          chromeMat
        );
        nut.rotation.z = Math.PI / 2;
        nut.position.x = sx * (width / 2 + 10);
        wg.add(nut);
      }

      return wg;
    }

    /**
     * Helper: build a real toothed thumbwheel gear (Footmaster GD leveling adjuster)
     */
    _buildThumbwheelGear(outerR, innerR, teeth, height, mat) {
      const sh = new THREE.Shape();
      const totalPts = teeth * 2;
      for (let i = 0; i < totalPts; i++) {
        const ang = (i / totalPts) * Math.PI * 2;
        const r = (i % 2 === 0) ? outerR : innerR;
        const x = Math.cos(ang) * r;
        const y = Math.sin(ang) * r;
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: height, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelSegments: 1 });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, -height / 2, 0);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      return mesh;
    }

    /**
     * Build a realistic 3D Foot / Castor / 2-in-1 Leveling Castor hardware sub-assembly
     * Local Y=0 is floor contact; extends upward to local Y = footHardwareH.
     * Top mounting plate stays aligned square with 9 LEG FOOT PLATE while only the swivel fork rotates!
     */
    _buildFootMechanismGroup(footType, footH, swivelAngle, flangeW, flangeD) {
      const g = new THREE.Group();
      const swivelGrp = new THREE.Group();
      swivelGrp.rotation.y = swivelAngle || 0;
      g.add(swivelGrp);

      const addTo = (parent, geo, mat, x, y, z, rx, ry, rz) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      };
      const addPart = (geo, mat, x, y, z, rx, ry, rz) => addTo(swivelGrp, geo, mat, x, y, z, rx, ry, rz);

      const addCenterStemMount = () => {
        // Central M20 threaded stem + heavy washer + hex locknut screwing straight into flush tube end-cap!
        addTo(g, new THREE.CylinderGeometry(24, 24, 3, 24), this.matChrome, 0, footH - 1.5, 0);
        addTo(g, new THREE.CylinderGeometry(18, 18, 8, 6), this.matChrome, 0, footH - 7, 0);
        addTo(g, new THREE.CylinderGeometry(10, 10, 14, 16), this.matChrome, 0, footH + 4, 0);
      };

      if (footType === 'leveling') {
        // Heavy-duty M20 articulated leveling foot (scales smoothly to user-entered footH!)
        const padH = Math.min(12, Math.max(6, footH * 0.2));
        const cupH = Math.min(7, Math.max(4, footH * 0.11));
        const coneH = Math.min(9, Math.max(4, footH * 0.14));
        const baseStack = padH + cupH + coneH;
        addPart(new THREE.CylinderGeometry(35, 38, padH, 28), this.matRubber, 0, padH / 2, 0);
        addPart(new THREE.CylinderGeometry(31, 36, cupH, 28), this.matDarkMetal, 0, padH + cupH / 2, 0);
        addPart(new THREE.CylinderGeometry(16, 26, coneH, 24), this.matChrome, 0, padH + cupH + coneH / 2, 0);
        const rodH = Math.max(6, footH - baseStack);
        addPart(new THREE.CylinderGeometry(10, 10, rodH, 18), this.matChrome, 0, baseStack + rodH / 2, 0);
        for (let ty = baseStack + 4; ty < footH - 10; ty += 5) {
          addPart(new THREE.TorusGeometry(10.2, 0.9, 6, 18), this.matDarkMetal, 0, ty, 0, Math.PI / 2, 0, 0);
        }
        if (footH >= 48) {
          addPart(new THREE.CylinderGeometry(15, 15, 7, 6), this.matChrome, 0, baseStack + 4, 0);
        }
        addPart(new THREE.CylinderGeometry(18, 18, Math.min(10, Math.max(5, rodH * 0.5)), 6), this.matChrome, 0, Math.max(baseStack + 2, footH - 6), 0);
        addPart(new THREE.CylinderGeometry(22, 22, 2.5, 22), this.matChrome, 0, footH - 1.25, 0);
      } else if (footType === 'castor') {
        // Photorealistic Industrial Stem-Mounted Swivel Castor (scales dynamically to user-entered castorHeight!)
        const wheelR = Math.max(18, Math.min(92, (footH - 35) / 2));
        const wheelW = Math.max(22, Math.min(54, Math.round(wheelR * 0.76)));
        const trailZ = Math.max(14, Math.min(48, Math.round(wheelR * 0.56)));

        // 1. Central stem mount + hex locknut straight into flush tube end-cap
        addCenterStemMount();

        // 2. Double ball-bearing swivel raceway + dust seal ring
        const raceTopY = Math.max(wheelR * 2 + 12, footH - 13);
        addPart(new THREE.CylinderGeometry(34, 36, 9, 28), this.matChrome, 0, raceTopY, 0);
        addPart(new THREE.TorusGeometry(35, 2.5, 8, 28), this.matRubber, 0, raceTopY - 4, 0, Math.PI / 2, 0, 0);
        addPart(new THREE.CylinderGeometry(30, 34, 9, 28), this.matSteelTop, 0, raceTopY - 8, 0);

        // 3. Swept Pressed-Steel Fork Cheeks (ExtrudeGeometry curved industrial profile!)
        const forkTopY = raceTopY - 8;
        const forkHubR = Math.max(10, Math.min(18, wheelR * 0.3));
        const forkSh = new THREE.Shape();
        forkSh.moveTo(-24, forkTopY);
        forkSh.lineTo(24, forkTopY);
        forkSh.quadraticCurveTo(trailZ + 18, (forkTopY + wheelR) * 0.55, trailZ + forkHubR, wheelR);
        forkSh.absarc(trailZ, wheelR, forkHubR, 0, Math.PI, true);
        forkSh.quadraticCurveTo(trailZ - 22, (forkTopY + wheelR) * 0.5, -24, forkTopY);
        forkSh.closePath();
        const forkGeo = new THREE.ExtrudeGeometry(forkSh, { depth: 5.5, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.8, bevelSegments: 1 });
        forkGeo.rotateY(-Math.PI / 2);
        forkGeo.translate(2.75, 0, 0);
        forkGeo.computeVertexNormals();

        for (const sx of [-1, 1]) {
          const cheek = new THREE.Mesh(forkGeo, this.matSteelTop);
          cheek.position.x = sx * (wheelW / 2 + 5.5);
          cheek.castShadow = true;
          swivelGrp.add(cheek);
        }
        addPart(new THREE.BoxGeometry(wheelW + 16, 6, 48), this.matSteelTop, 0, forkTopY - 3, 6);

        // 4. Realistic Spoked Polyurethane Industrial Wheel
        const wheel = this._buildRealisticWheel(wheelR, wheelW, this.matWheel, this.matSteelTop, this.matDarkMetal, this.matChrome);
        wheel.position.set(0, wheelR, trailZ);
        swivelGrp.add(wheel);

        // 5. Realistic Total-Lock Foot Brake Pedal (swept arm + ribbed ON/OFF paddle)
        const brakeY = wheelR * 2 + 4;
        addPart(new THREE.BoxGeometry(32, 4.5, 36), this.matChrome, 0, brakeY, trailZ + 14, -0.18, 0, 0);
        addPart(new THREE.BoxGeometry(38, 6, 26), this.matBrake, 0, brakeY - 6, trailZ + 38, 0.35, 0, 0);
        for (let r = -1; r <= 1; r++) {
          addPart(new THREE.BoxGeometry(34, 2, 3), this.matDarkMetal, 0, brakeY - 3 - r * 2.2, trailZ + 38 + r * 6, 0.35, 0, 0);
        }
      } else {
        // 'combo': Photorealistic Footmaster GD-80S Stem-Mounted Leveling Castor (2-in-1 Wheel + Leveling Foot!)
        // 1. Central stem mount + hex locknut straight into flush tube end-cap
        addCenterStemMount();

        // 2. Swivel bearing collar under stem nut
        addPart(new THREE.CylinderGeometry(30, 32, 8, 24), this.matChrome, 0, footH - 13, 0);

        // 3. Sculpted Die-Cast Powder-Coated Main Housing
        addPart(new THREE.BoxGeometry(66, 40, 66), this.matDarkMetal, 0, footH - 36, -2);
        addPart(new THREE.CylinderGeometry(34, 44, 12, 4), this.matDarkMetal, 0, footH - 20, -2, 0, Math.PI / 4, 0);

        // 4. Real 18-Tooth Red Knurled Thumbwheel Ratchet Adjuster!
        const gear = this._buildThumbwheelGear(34, 29, 18, 13, this.matBrake);
        gear.position.set(0, 44, -2);
        swivelGrp.add(gear);

        // 5. Retractable Threaded Spindle + Heavy Domed Anti-Vibration Rubber Foot Pad on floor (y = 0)
        addPart(new THREE.CylinderGeometry(12, 12, 22, 16), this.matChrome, 0, 29, -2);
        addPart(new THREE.CylinderGeometry(24, 28, 7, 24), this.matDarkMetal, 0, 17.5, -2);
        addPart(new THREE.CylinderGeometry(28, 31, 14, 28), this.matRubber, 0, 7, -2);

        // 6. Integrated Side Wheel Ears + Realistic Spoked Compact Industrial Wheel (Ø64 mm)
        const wR = 32;
        const wW = 26;
        const offZ = 34;
        for (const sx of [-1, 1]) {
          addPart(new THREE.BoxGeometry(6, 42, 34), this.matDarkMetal, sx * (wW / 2 + 5), 54, offZ * 0.78, -0.25, 0, 0);
        }
        addPart(new THREE.BoxGeometry(wW + 16, 10, 30), this.matDarkMetal, 0, 74, offZ * 0.55);

        const comboWheel = this._buildRealisticWheel(wR, wW, this.matWheel, this.matSteelTop, this.matDarkMetal, this.matChrome);
        comboWheel.position.set(0, wR + 4, offZ);
        swivelGrp.add(comboWheel);
      }
      return g;
    }

    buildAssembly(model, shouldResetCamera) {
      this.model = model;
      this._clearHover();
      this._disposeGroup(this.assemblyGroup);
      this.meshItems = [];

      const { L, W, H, t, ribTotalH, enableLegs, tableWorkHeight, footHardwareH, legTubeW, legTubeD, legTubeWall, legTubeOuterRadius, legTubeCutLength, legFootType, comboLiftMode } = model.dims;
      const { longRibYs, shortRibXs } = model.ribPositions;
      // In 'combo' + 'wheels' transport mode, screwing the side castors down lifts the entire table +20 mm off its leveling feet!
      const transportLiftY = (enableLegs && legFootType === 'combo' && comboLiftMode === 'wheels') ? 20 : 0;
      const baseY = (enableLegs ? (tableWorkHeight - H) : 0) + transportLiftY;

      // Build shared BufferGeometries per unique part type
      const geoCache = {};
      for (const part of model.parts) {
        geoCache[part.id] = buildPartGeometry(part, t, this.renderHoles);
      }

      const addInstance = (part, baseMat, rotX, rotY, basePos, explodeVec, engraveSide) => {
        const geo = geoCache[part.id];
        if (!geo) return;
        const mesh = new THREE.Mesh(geo, baseMat);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.set(rotX, rotY, 0);
        mesh.position.copy(basePos);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const edgeGeo = new THREE.EdgesGeometry(geo, 32);
        const edges = new THREE.LineSegments(edgeGeo, this.edgeMat);
        mesh.add(edges);

        // Render laser-engraved grid lines directly on the outward 3D steel surface!
        if (part.engrave && part.engrave.length > 0 && engraveSide !== 0) {
          const zOff = (engraveSide === -1 ? -1 : 1) * (t / 2 + 0.35);
          const posArr = new Float32Array(part.engrave.length * 6);
          for (let i = 0; i < part.engrave.length; i++) {
            const seg = part.engrave[i];
            const k = i * 6;
            posArr[k]     = seg.x1;
            posArr[k + 1] = seg.y1;
            posArr[k + 2] = zOff;
            posArr[k + 3] = seg.x2;
            posArr[k + 4] = seg.y2;
            posArr[k + 5] = zOff;
          }
          const engGeo = new THREE.BufferGeometry();
          engGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
          const engLines = new THREE.LineSegments(engGeo, part.isAccessory ? this.accEngraveMat : this.engraveMat);
          mesh.add(engLines);
        }

        const item = { mesh, edges, part, baseMat, basePos: basePos.clone(), explodeVec: explodeVec.clone() };
        mesh.userData.item = item;
        this.meshItems.push(item);
        this.assemblyGroup.add(mesh);
      };

      const expScale = Math.max(260, Math.min(600, H * 1.9));

      // 1. Top Plate (single OR T-lock modular sliced tiles; world Y = baseY + H - t/2; local (x,y) -> world (x, -y))
      const topParts = model.parts.filter(p => p.id === 'top' || p.sliceGroup === 'top');
      for (const topPart of topParts) {
        const off = topPart.sliceOffset || { x: 0, y: 0 };
        const expX = topParts.length > 1 ? (off.x / Math.max(1, L / 2)) * expScale * 0.42 : 0;
        const expZ = topParts.length > 1 ? (-off.y / Math.max(1, W / 2)) * expScale * 0.42 : 0;
        addInstance(
          topPart,
          this.matSteelTop,
          -Math.PI / 2,
          0,
          new THREE.Vector3(off.x, baseY + H - t / 2, -off.y),
          new THREE.Vector3(expX, expScale * 0.95, expZ),
          1
        );
      }

      // 2. Long Skirts (2 pcs at z = ±(W/2 - t/2), single OR T-lock sliced along X)
      const longParts = model.parts.filter(p => p.id === 'long' || p.sliceGroup === 'long');
      for (const longPart of longParts) {
        const off = longPart.sliceOffset || { x: 0, y: 0 };
        const expX = longParts.length > 1 ? (off.x / Math.max(1, L / 2)) * expScale * 0.36 : 0;
        addInstance(
          longPart,
          this.matSteelSkirt,
          0, 0,
          new THREE.Vector3(off.x, baseY + H / 2, W / 2 - t / 2),
          new THREE.Vector3(expX, 0, expScale * 0.85),
          1
        );
        addInstance(
          longPart,
          this.matSteelSkirt,
          0, 0,
          new THREE.Vector3(off.x, baseY + H / 2, -(W / 2 - t / 2)),
          new THREE.Vector3(expX, 0, -expScale * 0.85),
          -1
        );
      }

      // 3. Short Skirts (2 pcs at x = ±(L/2 - t/2), rotated Y=+90° so local +x -> world -z!)
      const shortParts = model.parts.filter(p => p.id === 'short' || p.sliceGroup === 'short');
      for (const shortPart of shortParts) {
        const off = shortPart.sliceOffset || { x: 0, y: 0 };
        const expZ = shortParts.length > 1 ? (-off.x / Math.max(1, W / 2)) * expScale * 0.36 : 0;
        addInstance(
          shortPart,
          this.matSteelSkirt,
          0, Math.PI / 2,
          new THREE.Vector3(L / 2 - t / 2, baseY + H / 2, -off.x),
          new THREE.Vector3(expScale * 0.85, 0, expZ),
          1
        );
        addInstance(
          shortPart,
          this.matSteelSkirt,
          0, Math.PI / 2,
          new THREE.Vector3(-(L / 2 - t / 2), baseY + H / 2, -off.x),
          new THREE.Vector3(-expScale * 0.85, 0, expZ),
          -1
        );
      }

      // 4. Long Ribs (parallel to X, at world z = -ry, single OR T-lock sliced along X)
      const longRibParts = model.parts.filter(p => p.id === 'long_rib' || p.sliceGroup === 'long_rib');
      if (longRibParts.length > 0) {
        const ribCenterY = baseY + t + ribTotalH / 2;
        for (const longRibPart of longRibParts) {
          const off = longRibPart.sliceOffset || { x: 0, y: 0 };
          const expX = longRibParts.length > 1 ? (off.x / Math.max(1, L / 2)) * expScale * 0.30 : 0;
          for (const ry of longRibYs) {
            addInstance(
              longRibPart,
              this.matSteelRib,
              0, 0,
              new THREE.Vector3(off.x, ribCenterY, -ry),
              new THREE.Vector3(expX, -expScale * 0.65, 0)
            );
          }
        }
      }

      // 5. Short Ribs (parallel to Z, at world x = rx, rotated Y=+90° so local +x -> world -z!)
      const shortRibParts = model.parts.filter(p => p.id === 'short_rib' || p.sliceGroup === 'short_rib');
      if (shortRibParts.length > 0) {
        const ribCenterY = baseY + t + ribTotalH / 2;
        for (const shortRibPart of shortRibParts) {
          const off = shortRibPart.sliceOffset || { x: 0, y: 0 };
          const expZ = shortRibParts.length > 1 ? (-off.x / Math.max(1, W / 2)) * expScale * 0.30 : 0;
          for (const rx of shortRibXs) {
            addInstance(
              shortRibPart,
              this.matSteelRib,
              0, Math.PI / 2,
              new THREE.Vector3(rx, ribCenterY, -off.x),
              new THREE.Vector3(0, -expScale * 1.35, expZ)
            );
          }
        }
      }

      // 6, 7, 8. DROP-IN 4-SIDED LEG POCKET SUB-ASSEMBLIES (ASSEMBLED LAST FROM OPEN BOTTOM!)
      const legPos = model.legPositions || {};
      const legY = baseY + (legPos.legPlateZCenter || (t / 2));
      const boxCenterY = baseY + (legPos.legBoxH || (H - t)) / 2;
      const cxOff = legPos.cornerLegX || 0;
      const czOff = legPos.cornerLegY || 0;
      const sideWallX = legPos.cornerSideWallX || 0;
      const bridgeZ = legPos.legBoxBridgeY || 0;
      const midXs = Array.isArray(legPos.midLegXs) ? legPos.midLegXs : [];
      const midYs = Array.isArray(legPos.midLegYs) ? legPos.midLegYs : [];
      const lpSize = model.dims.legPlateSize || 160;

      const legPlatePart = model.parts.find(p => p.id === 'leg_plate');
      const sideWallPart = model.parts.find(p => p.id === 'leg_box_side');
      const innerWallPart = model.parts.find(p => p.id === 'leg_box_inner');
      const bridgeWallPart = model.parts.find(p => p.id === 'leg_box_bridge');
      const footPlatePart = model.parts.find(p => p.id === 'leg_foot_plate');
      const castorBracketPart = model.parts.find(p => p.id === 'castor_bracket');
      const castorGussetPart = model.parts.find(p => p.id === 'castor_gusset');

      const allLegCenters = [
        [-cxOff,  czOff],
        [ cxOff,  czOff],
        [ cxOff, -czOff],
        [-cxOff, -czOff],
      ];
      for (const mx of midXs) {
        allLegCenters.push([mx,  czOff]);
        allLegCenters.push([mx, -czOff]);
      }
      for (const my of midYs) {
        allLegCenters.push([ cxOff, -my]);
        allLegCenters.push([-cxOff, -my]);
      }
      for (const mx of midXs) {
        for (const my of midYs) {
          allLegCenters.push([mx, -my]);
        }
      }

      // 6. All Leg Plates (flush at bottom y = baseY + t/2; drops straight down in exploded view)
      if (legPlatePart) {
        for (let legIdx = 0; legIdx < allLegCenters.length; legIdx++) {
          const [lx, lz] = allLegCenters[legIdx];
          addInstance(
            legPlatePart,
            this.matSteelTop,
            -Math.PI / 2,
            0,
            new THREE.Vector3(lx, legY, lz),
            new THREE.Vector3(0, -expScale * 1.15, 0)
          );
        }
      }

      // 7. Vertical Side Stiffener Walls (Corners + Long-Skirt Mid Legs + Short-Skirt Mid Legs)
      const midSideOff = lpSize / 2 + t / 2;
      if (sideWallPart) {
        const sideBodyLen = sideWallPart.bodyLen || (lpSize + t);
        const sideCenterZ = W / 2 - t - sideBodyLen / 2;
        const sideCenterX = L / 2 - t - sideBodyLen / 2;
        // Corners & Long-Skirt mid legs (running along Z, tab into Long Skirt ±W/2)
        const sideInstancesZ = [
          [-sideWallX,  1],
          [ sideWallX,  1],
          [ sideWallX, -1],
          [-sideWallX, -1],
        ];
        for (const mx of midXs) {
          sideInstancesZ.push([mx - midSideOff,  1]);
          sideInstancesZ.push([mx + midSideOff,  1]);
          sideInstancesZ.push([mx - midSideOff, -1]);
          sideInstancesZ.push([mx + midSideOff, -1]);
        }
        for (const [wx, fb] of sideInstancesZ) {
          addInstance(
            sideWallPart,
            this.matSteelRib,
            0,
            fb > 0 ? Math.PI / 2 : -Math.PI / 2,
            new THREE.Vector3(wx, boxCenterY, fb * sideCenterZ),
            new THREE.Vector3(0, -expScale * 0.9, 0)
          );
        }
        // Short-Skirt mid legs (running along X, tab into Short Skirt ±L/2)
        for (const my of midYs) {
          for (const lr of [-1, 1]) {
            const rotY = lr > 0 ? Math.PI : 0;
            addInstance(
              sideWallPart,
              this.matSteelRib,
              0,
              rotY,
              new THREE.Vector3(lr * sideCenterX, boxCenterY, -my - midSideOff),
              new THREE.Vector3(0, -expScale * 0.9, 0)
            );
            addInstance(
              sideWallPart,
              this.matSteelRib,
              0,
              rotY,
              new THREE.Vector3(lr * sideCenterX, boxCenterY, -my + midSideOff),
              new THREE.Vector3(0, -expScale * 0.9, 0)
            );
          }
        }
      }

      // 7B. Vertical Inner Enclosing Walls (Interior legs when both L and W have >= 3 legs)
      if (innerWallPart && midXs.length > 0 && midYs.length > 0) {
        for (const mx of midXs) {
          for (const my of midYs) {
            addInstance(
              innerWallPart,
              this.matSteelRib,
              0,
              Math.PI / 2,
              new THREE.Vector3(mx - midSideOff, boxCenterY, -my),
              new THREE.Vector3(0, -expScale * 0.9, 0)
            );
            addInstance(
              innerWallPart,
              this.matSteelRib,
              0,
              Math.PI / 2,
              new THREE.Vector3(mx + midSideOff, boxCenterY, -my),
              new THREE.Vector3(0, -expScale * 0.9, 0)
            );
          }
        }
      }

      // 8. Vertical Bridge Closing Walls (Corners + Long-Skirt Mids + Short-Skirt Mids + Interior Legs)
      if (bridgeWallPart) {
        // Parallel to X (ry = 0): corners, Long-Skirt mids, and both ±Z walls of Interior legs
        const bridgeInstancesX = [
          [-cxOff,  bridgeZ],
          [ cxOff,  bridgeZ],
          [ cxOff, -bridgeZ],
          [-cxOff, -bridgeZ],
        ];
        for (const mx of midXs) {
          bridgeInstancesX.push([mx,  bridgeZ]);
          bridgeInstancesX.push([mx, -bridgeZ]);
          for (const my of midYs) {
            bridgeInstancesX.push([mx, -my - midSideOff]);
            bridgeInstancesX.push([mx, -my + midSideOff]);
          }
        }
        for (const [bx, bz] of bridgeInstancesX) {
          addInstance(
            bridgeWallPart,
            this.matSteelRib,
            0,
            0,
            new THREE.Vector3(bx, boxCenterY, bz),
            new THREE.Vector3(0, -expScale * 0.9, 0)
          );
        }
        // Parallel to Z (ry = Math.PI/2): inner closing walls of Short-Skirt mid legs
        for (const my of midYs) {
          for (const lr of [-1, 1]) {
            addInstance(
              bridgeWallPart,
              this.matSteelRib,
              0,
              Math.PI / 2,
              new THREE.Vector3(lr * sideWallX, boxCenterY, -my),
              new THREE.Vector3(0, -expScale * 0.9, 0)
            );
          }
        }
      }

      // 9. SQUARE HOLLOW LEG TUBES + LASER FOOT PLATES + LEVELING FEET / CASTORS / 2-IN-1 COMBO
      if (enableLegs && legTubeCutLength > 0) {
        // Build hollow SHS/RHS tube geometry with exact outer & inner corner radii (R)
        const addRoundedRectPath = (pathObj, hw, hd, r, ccw) => {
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
        };

        const tShape = new THREE.Shape();
        const htw = legTubeW / 2, htd = legTubeD / 2;
        const rOut = Math.max(0.5, Math.min(legTubeOuterRadius != null ? legTubeOuterRadius : legTubeWall * 2, Math.min(htw, htd) * 0.85));
        addRoundedRectPath(tShape, htw, htd, rOut, false);
        const inW = legTubeW - 2 * legTubeWall;
        const inD = legTubeD - 2 * legTubeWall;
        if (inW > 4 && inD > 4) {
          const hPath = new THREE.Path();
          const rIn = Math.max(0.4, rOut - legTubeWall);
          addRoundedRectPath(hPath, inW / 2, inD / 2, rIn, true);
          tShape.holes.push(hPath);
        }
        const tubeGeo = new THREE.ExtrudeGeometry(tShape, { depth: legTubeCutLength, bevelEnabled: false, curveSegments: 8 });
        tubeGeo.translate(0, 0, -legTubeCutLength / 2);
        tubeGeo.computeVertexNormals();
        const tubeEdgeGeo = new THREE.EdgesGeometry(tubeGeo, 32);

        const tubePartMeta = {
          id: 'leg_tube',
          codeName: `CIJEV ${legTubeW}×${legTubeD}×${legTubeWall}`,
          width: legTubeW,
          height: legTubeCutLength,
          qty: allLegCenters.length,
          unitWeightKg: model.metrics.legTubeUnitWeightKg || 0,
          holes: [],
        };

        const tubeCenterY = transportLiftY + footHardwareH + t + legTubeCutLength / 2;
        const footPlateY = transportLiftY + footHardwareH + t / 2;

        for (let legIdx = 0; legIdx < allLegCenters.length; legIdx++) {
          const [lx, lz] = allLegCenters[legIdx];
          const isCornerLeg = legIdx < 4;
          // Square hollow tube
          const tubeMesh = new THREE.Mesh(tubeGeo, this.matTube);
          tubeMesh.rotation.order = 'YXZ';
          tubeMesh.rotation.set(-Math.PI / 2, 0, 0);
          const tBasePos = new THREE.Vector3(lx, tubeCenterY, lz);
          tubeMesh.position.copy(tBasePos);
          tubeMesh.castShadow = true;
          tubeMesh.receiveShadow = true;
          const tEdges = new THREE.LineSegments(tubeEdgeGeo, this.edgeMat);
          tubeMesh.add(tEdges);
          const tItem = {
            mesh: tubeMesh,
            edges: tEdges,
            part: tubePartMeta,
            baseMat: this.matTube,
            basePos: tBasePos,
            explodeVec: new THREE.Vector3(0, -expScale * 1.65, 0),
          };
          tubeMesh.userData.item = tItem;
          this.meshItems.push(tItem);
          this.assemblyGroup.add(tubeMesh);

          // Bottom laser-cut flush end cap (9 LEG END CAP)
          if (footPlatePart) {
            addInstance(
              footPlatePart,
              this.matSteelSkirt,
              -Math.PI / 2,
              0,
              new THREE.Vector3(lx, footPlateY, lz),
              new THREE.Vector3(0, -expScale * 1.9, 0)
            );
          }

          if (legFootType === 'combo') {
            // ELEMENT 1: Main M20 Leveling Foot directly under the leg tube (carries 100% welding load!)
            const lvlFoot = this._buildFootMechanismGroup('leveling', footHardwareH, 0, legTubeW, legTubeD);
            const lvlBasePos = new THREE.Vector3(lx, transportLiftY, lz);
            lvlFoot.position.copy(lvlBasePos);
            this.assemblyGroup.add(lvlFoot);
            this.meshItems.push({
              mesh: lvlFoot,
              edges: null,
              part: null,
              baseMat: null,
              basePos: lvlBasePos,
              explodeVec: new THREE.Vector3(0, -expScale * 2.15, 0),
              nonHoverable: true,
            });

            // ELEMENT 2: Separate Side-Mounted Screw-Down Castor ONLY on the 4 CORNER legs!
            // (Middle legs carry M20 leveling feet only — no redundant middle castors!)
            if (isCornerLeg) {
            const dirX = lx > 0 ? -1 : 1;
            const dirZ = 0;
            const brkRotY = Math.atan2(-dirZ, dirX); // maps local +X to (dirX, 0, dirZ)!
            const tubeHalfFace = legTubeW / 2;
            const brkLen = castorBracketPart ? (castorBracketPart.bodyLen || 115) : 115;
            const stemOff = castorBracketPart ? (castorBracketPart.stemOffsetFromTube || 78) : 78;

            // Visually render the 3 matching laser-cut interlocking slots directly on the inward wall of the corner tube!
            const tubeSlots = Array.isArray(model.dims.cornerLegTubeSlots) ? model.dims.cornerLegTubeSlots : [];
            if (tubeSlots.length > 0) {
              const slotMat = new THREE.MeshBasicMaterial({ color: 0x050b0e });
              for (const sl of tubeSlots) {
                const slGeo = new THREE.BoxGeometry(legTubeWall + 0.8, sl.lenZ, sl.lenX);
                const slMesh = new THREE.Mesh(slGeo, slotMat);
                slMesh.position.set(
                  dirX * (tubeHalfFace - legTubeWall / 2 + 0.15),
                  -sl.cz,
                  -legTubeCutLength / 2 + sl.cx
                );
                tubeMesh.add(slMesh);
                const slEdges = new THREE.LineSegments(new THREE.EdgesGeometry(slGeo, 30), this.edgeHighlightMat);
                slMesh.add(slEdges);
              }
            }

            // Bracket interlocked into corner leg tube wall at exact castorBracketSlotX (matching IGES slots!)
            const castorH = model.dims.castorHeight || 135;
            const gBodyHMax = castorGussetPart ? (castorGussetPart.bodyH || (castorGussetPart.height - t)) : 85;
            const brkY = (model.dims.castorBracketSlotX > 0)
              ? (transportLiftY + footHardwareH + t + model.dims.castorBracketSlotX)
              : Math.min(baseY - gBodyHMax - 12, transportLiftY + castorH + 25);
            const brkCenterDist = tubeHalfFace + brkLen / 2;
            const bx = lx + dirX * brkCenterDist;
            const bz = lz + dirZ * brkCenterDist;

            // 10 CASTOR BRACKET (horizontal outrigger plate with tab plugged into corner leg tube wall!)
            if (castorBracketPart) {
              addInstance(
                castorBracketPart,
                this.matSteelSkirt,
                -Math.PI / 2,
                brkRotY,
                new THREE.Vector3(bx, brkY, bz),
                new THREE.Vector3(dirX * expScale * 0.32, -expScale * 1.75, dirZ * expScale * 0.32)
              );
            }

            // 11 CASTOR GUSSET (2 triangular vertical stiffener ribs locked into BOTH 10 CASTOR BRACKET & tube wall slots!)
            if (castorGussetPart) {
              const gLen = castorGussetPart.bodyLen || 90;
              const gBodyH = castorGussetPart.bodyH || (castorGussetPart.height - t);
              const gDist = tubeHalfFace + gLen / 2;
              const perpX = -dirZ;
              const perpZ = dirX;
              const sideOff = (castorBracketPart && castorBracketPart.gussetSideOff)
                ? castorBracketPart.gussetSideOff
                : Math.max(14, (legTubeD / 2) - t / 2 - 6);
              for (const sSide of [-1, 1]) {
                const gx = lx + dirX * gDist + perpX * sSide * sideOff;
                const gz = lz + dirZ * gDist + perpZ * sSide * sideOff;
                addInstance(
                  castorGussetPart,
                  this.matSteelRib,
                  0,
                  brkRotY,
                  new THREE.Vector3(gx, brkY + t / 2 + gBodyH / 2, gz),
                  new THREE.Vector3(dirX * expScale * 0.32, -expScale * 1.48, dirZ * expScale * 0.32)
                );
              }
            }

            // Separate Ø100 mm Screw-Down Swivel Castor + Long M20 Lifting Screw & Top Wrench Hex
            const stemX = lx + dirX * (tubeHalfFace + stemOff);
            const stemZ = lz + dirZ * (tubeHalfFace + stemOff);
            // In 'feet' (working) mode, castor hovers 20 mm above floor; in 'wheels' (moving) mode, castor rests at y = 0!
            const castorFloorY = comboLiftMode === 'wheels' ? 0 : 20;
            const swivelAng = Math.atan2(dirX, dirZ) + 0.35;
            const sideCastor = this._buildFootMechanismGroup('castor', castorH, swivelAng, legTubeW, legTubeD);

            // Add long M20 lifting spindle rising up through the bracket + top weld nut + red crank collar!
            const spindleBotY = castorH - 8;
            const spindleTopY = (brkY - castorFloorY) + 58; // protrudes above bracket for wrench/crank!
            const spindleLen = Math.max(30, spindleTopY - spindleBotY);
            const spindleMesh = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, spindleLen, 16), this.matChrome);
            spindleMesh.position.set(0, spindleBotY + spindleLen / 2, 0);
            sideCastor.add(spindleMesh);

            // Thread rings on lifting screw
            for (let ty = spindleBotY + 6; ty < spindleTopY - 12; ty += 6) {
              const tr = new THREE.Mesh(new THREE.TorusGeometry(10.3, 0.9, 6, 16), this.matDarkMetal);
              tr.rotation.x = Math.PI / 2;
              tr.position.set(0, ty, 0);
              sideCastor.add(tr);
            }

            // Weld-in M20 bushing/nut sitting on top of 10 CASTOR BRACKET
            const brkLocalY = brkY - castorFloorY;
            const weldNut = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 14, 6), this.matDarkMetal);
            weldNut.position.set(0, brkLocalY + t / 2 + 7, 0);
            sideCastor.add(weldNut);

            // Top hex wrench head + red collar on top of spindle (turn with wrench to lower/raise castor!)
            const topCollar = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 8, 20), this.matBrake);
            topCollar.position.set(0, spindleTopY - 10, 0);
            sideCastor.add(topCollar);
            const topHex = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 12, 6), this.matChrome);
            topHex.position.set(0, spindleTopY, 0);
            sideCastor.add(topHex);

            const cBasePos = new THREE.Vector3(stemX, castorFloorY, stemZ);
            sideCastor.position.copy(cBasePos);
            this.assemblyGroup.add(sideCastor);
            this.meshItems.push({
              mesh: sideCastor,
              edges: null,
              part: null,
              baseMat: null,
              basePos: cBasePos,
              explodeVec: new THREE.Vector3(dirX * expScale * 0.25, -expScale * 2.15, dirZ * expScale * 0.25),
              nonHoverable: true,
            });
            }
          } else {
            // Standalone Leveling Foot OR Standalone Stem-Mounted Ø100 Castor directly under leg tube
            const swivelAngle = legFootType === 'castor' ? Math.atan2(lx, lz) : 0;
            const footGrp = this._buildFootMechanismGroup(legFootType, footHardwareH, swivelAngle, legTubeW, legTubeD);
            const fBasePos = new THREE.Vector3(lx, 0, lz);
            footGrp.position.copy(fBasePos);
            this.assemblyGroup.add(footGrp);
            this.meshItems.push({
              mesh: footGrp,
              edges: null,
              part: null,
              baseMat: null,
              basePos: fBasePos,
              explodeVec: new THREE.Vector3(0, -expScale * 2.15, 0),
              nonHoverable: true,
            });
          }
        }
      }

      // ======================================================================
      // CLAMPING & FIXTURING ACCESSORIES ARRANGED ON TOP + SIDE SKIRT OF TABLE
      // - Top tools snap DEAD-CENTER onto real Top Plate fixture holes!
      // - Side-mounted tools (e.g., T8 Bench Vice Bracket) bolt directly onto
      //   the Front Long Skirt flush with the tabletop, snapped to real skirt holes!
      // ======================================================================
      if (model.accessories && model.accessories.active3DTools && model.accessories.active3DTools.length > 0) {
        const allTools = model.accessories.active3DTools;
        const topTools = allTools.filter(tl => !tl.mountOnSideSkirt);
        const sideTools = allTools.filter(tl => tl.mountOnSideSkirt);
        const topSurfaceY = baseY + H;

        // 1) Tabletop tools placed progressively in EXACT user-addition order!
        //    Each added tool snaps DEAD-CENTER onto the first collision-free real Top Plate
        //    fixture hole (front-left -> right, row by row back), so earlier tools NEVER shuffle!
        if (topTools.length > 0) {
          const tableTopHoles = [];
          for (const tp of topParts) {
            const off = tp.sliceOffset || { x: 0, y: 0 };
            for (const h of (tp.holes || [])) {
              tableTopHoles.push({ x: h.x + off.x, y: h.y + off.y });
            }
          }
          // Sort holes front-to-back (h.y ascending -> world z = -h.y descending from +W/2 to -W/2),
          // and left-to-right (h.x ascending -> world x from -L/2 to +L/2) within each row!
          tableTopHoles.sort((a, b) => {
            const rowDiff = Math.round(a.y / 6) - Math.round(b.y / 6);
            if (rowDiff !== 0) return rowDiff;
            return a.x - b.x;
          });

          // Cache exact assembled 2D tabletop footprint [minX, maxX] x [minZ, maxZ] per toolId
          const footCache = {};
          const tmpBox = new THREE.Box3();
          const tmpMat = new THREE.Matrix4();
          const tmpPos = new THREE.Vector3();
          const tmpQuat = new THREE.Quaternion();
          const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
          const tmpScale = new THREE.Vector3(1, 1, 1);

          const getToolFootprint = (tool) => {
            if (footCache[tool.toolId]) return footCache[tool.toolId];
            let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
            for (const piece of tool.assembly3D) {
              const geo = geoCache[piece.subId];
              if (!geo) continue;
              if (!geo.boundingBox) geo.computeBoundingBox();
              let rotX = 0, rotY = 0;
              if (typeof piece.rotY === 'number') {
                rotX = 0; rotY = piece.rotY;
              } else if (piece.orient === 'flat') {
                rotX = -Math.PI / 2; rotY = 0;
              } else if (piece.orient === 'wallYZ') {
                rotX = 0; rotY = Math.PI / 2;
              }
              tmpEuler.set(rotX, rotY, 0, 'YXZ');
              tmpQuat.setFromEuler(tmpEuler);
              tmpPos.set(piece.pos[0], piece.pos[2], -piece.pos[1]);
              tmpMat.compose(tmpPos, tmpQuat, tmpScale);
              tmpBox.copy(geo.boundingBox).applyMatrix4(tmpMat);
              if (tmpBox.min.x < minX) minX = tmpBox.min.x;
              if (tmpBox.max.x > maxX) maxX = tmpBox.max.x;
              if (tmpBox.min.z < minZ) minZ = tmpBox.min.z;
              if (tmpBox.max.z > maxZ) maxZ = tmpBox.max.z;
            }
            const fp = isFinite(minX)
              ? { minX, maxX, minZ, maxZ }
              : { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
            footCache[tool.toolId] = fp;
            return fp;
          };

          const placedBoxes = [];
          const edgePad = 6;
          const halfL = L / 2 - edgePad;
          const halfW = W / 2 - edgePad;

          const tryFindSpot = (fp, ax, ay, gap) => {
            for (let hi = 0; hi < tableTopHoles.length; hi++) {
              const h = tableTopHoles[hi];
              const sx = h.x - ax;
              const sz = -(h.y - ay);
              const bMinX = sx + fp.minX;
              const bMaxX = sx + fp.maxX;
              const bMinZ = sz + fp.minZ;
              const bMaxZ = sz + fp.maxZ;
              if (bMinX < -halfL || bMaxX > halfL || bMinZ < -halfW || bMaxZ > halfW) continue;
              let overlaps = false;
              for (let pi = 0; pi < placedBoxes.length; pi++) {
                const pb = placedBoxes[pi];
                if (
                  bMinX < pb.maxX + gap &&
                  bMaxX > pb.minX - gap &&
                  bMinZ < pb.maxZ + gap &&
                  bMaxZ > pb.minZ - gap
                ) {
                  overlaps = true;
                  break;
                }
              }
              if (!overlaps) {
                return { sx, sz, box: { minX: bMinX, maxX: bMaxX, minZ: bMinZ, maxZ: bMaxZ } };
              }
            }
            return null;
          };

          for (let idx = 0; idx < topTools.length; idx++) {
            const tool = topTools[idx];
            const ax = (tool.anchorHole && typeof tool.anchorHole[0] === 'number') ? tool.anchorHole[0] : 0;
            const ay = (tool.anchorHole && typeof tool.anchorHole[1] === 'number') ? tool.anchorHole[1] : 0;
            const fp = getToolFootprint(tool);

            let chosen = null;
            if (tableTopHoles.length > 0) {
              chosen = tryFindSpot(fp, ax, ay, 18) || tryFindSpot(fp, ax, ay, 8) || tryFindSpot(fp, ax, ay, 2);
            }
            if (!chosen) continue; // Table is physically full — never overlap tools!

            placedBoxes.push(chosen.box);
            const spotX = chosen.sx;
            const spotZ = chosen.sz;

            for (const piece of tool.assembly3D) {
              const spPart = model.parts.find(p => p.id === piece.subId);
              if (!spPart) continue;
              let rotX = 0, rotY = 0;
              if (typeof piece.rotY === 'number') {
                rotX = 0;
                rotY = piece.rotY;
              } else if (piece.orient === 'flat') {
                rotX = -Math.PI / 2;
                rotY = 0;
              } else if (piece.orient === 'wallYZ') {
                rotX = 0;
                rotY = Math.PI / 2;
              } else {
                rotX = 0;
                rotY = 0;
              }
              const bPos = new THREE.Vector3(
                spotX + piece.pos[0],
                topSurfaceY + piece.pos[2],
                spotZ - piece.pos[1]
              );
              const eVec = new THREE.Vector3(
                piece.explode[0],
                expScale * 1.15 + piece.explode[2],
                -piece.explode[1]
              );
              addInstance(spPart, this.matAccessory, rotX, rotY, bPos, eVec);
            }
          }
        }

        // 2) Side-skirt mounted tools (e.g., T17 Side-Mount Cantilever Bench Vice Bracket!)
        if (sideTools.length > 0) {
          const skirtXSet = new Set();
          for (const lp of longParts) {
            const off = lp.sliceOffset || { x: 0, y: 0 };
            for (const h of (lp.holes || [])) {
              skirtXSet.add(Math.round(h.x + off.x));
            }
          }
          // Sort candidate skirt columns right-to-left (starting near front-right corner)
          const skirtXs = Array.from(skirtXSet)
            .filter(sx => Math.abs(sx) <= L / 2 - 115)
            .sort((a, b) => b - a);
          const mountZ = W / 2; // Outer face of Front Long Skirt!
          const placedSideXs = [];

          for (let sIdx = 0; sIdx < sideTools.length; sIdx++) {
            const tool = sideTools[sIdx];
            const ax = (tool.anchorHole && typeof tool.anchorHole[0] === 'number') ? tool.anchorHole[0] : 0;
            let chosenX = null;
            for (const sx of skirtXs) {
              const xOff = sx - ax;
              if (Math.abs(xOff) > L / 2 - 110) continue;
              if (placedSideXs.some(px => Math.abs(px - xOff) < 225)) continue;
              chosenX = xOff;
              break;
            }
            if (chosenX === null) continue;
            placedSideXs.push(chosenX);

            for (const piece of tool.assembly3D) {
              const spPart = model.parts.find(p => p.id === piece.subId);
              if (!spPart) continue;
              let rotX = 0, rotY = 0;
              if (typeof piece.rotY === 'number') {
                rotX = 0;
                rotY = piece.rotY;
              } else if (piece.orient === 'flat') {
                rotX = -Math.PI / 2;
                rotY = 0;
              } else if (piece.orient === 'wallYZ') {
                rotX = 0;
                rotY = Math.PI / 2;
              } else {
                rotX = 0;
                rotY = 0;
              }
              const bPos = new THREE.Vector3(
                chosenX + piece.pos[0],
                baseY + piece.pos[2],
                mountZ - piece.pos[1]
              );
              const eVec = new THREE.Vector3(
                piece.explode[0],
                piece.explode[2],
                expScale * 0.95 - piece.explode[1]
              );
              addInstance(spPart, this.matAccessory, rotX, rotY, bPos, eVec);
            }
          }
        }
      }

      this._applyExplodedPositions();
      this._rebuildDimensions();
      this._rebuildSeasonal();

      if (shouldResetCamera) {
        this.resetCamera('iso');
      }
    }

    _applyExplodedPositions() {
      const f = this.exploded / 100;
      for (let i = 0; i < this.meshItems.length; i++) {
        const it = this.meshItems[i];
        it.mesh.position.set(
          it.basePos.x + it.explodeVec.x * f,
          it.basePos.y + it.explodeVec.y * f,
          it.basePos.z + it.explodeVec.z * f
        );
      }
      if (this._seasonalPropGroup) {
        this._seasonalPropGroup.position.y = this._seasonalPropBaseY + this._seasonalPropExplodeY * f;
      }
    }

    _disposeSeasonal() {
      if (!this.seasonalGroup) return;
      while (this.seasonalGroup.children.length > 0) {
        const obj = this.seasonalGroup.children[0];
        this.seasonalGroup.remove(obj);
        obj.traverse((ch) => {
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) {
            if (Array.isArray(ch.material)) {
              ch.material.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
            } else {
              if (ch.material.map) ch.material.map.dispose();
              ch.material.dispose();
            }
          }
        });
      }
      this._seasonalState = null;
      this._seasonalPropGroup = null;
    }

    _rebuildSeasonal() {
      this._disposeSeasonal();
      if (!this.model) return;

      const info = this.getSeasonalInfo();
      const theme = info.activeTheme;
      if (theme === 'none') return;

      const { L, W, H, enableLegs, tableWorkHeight } = this.model.dims;
      const baseY = enableLegs ? (tableWorkHeight - H) : 0;
      const topY = baseY + H;
      const expScale = Math.max(H * 1.15, 220);

      // Place centerpiece neatly at back-right of the welding table (clear of front-left fixtures)
      const anchorX = Math.max(-L / 2 + 115, Math.min(L / 2 - 135, L * 0.28));
      const anchorZ = Math.max(-W / 2 + 115, Math.min(W / 2 - 115, -W * 0.22));
      const sc = Math.max(0.75, Math.min(1.32, Math.min(L, W) / 1000));

      const propGroup = new THREE.Group();
      propGroup.position.set(anchorX, topY + expScale * 0.9 * (this.exploded / 100), anchorZ);
      this.seasonalGroup.add(propGroup);
      this._seasonalPropGroup = propGroup;
      this._seasonalPropBaseY = topY;
      this._seasonalPropExplodeY = expScale * 0.9;

      // ----------------------------------------------------------------------
      // 1. BOŽIĆNO VRIJEME: Snijeg pada + Mali okićeni bor na stolu
      // ----------------------------------------------------------------------
      if (theme === 'christmas') {
        // Pot & soil
        const potH = 38 * sc;
        const potMat = new THREE.MeshStandardMaterial({ color: 0x8b2635, metalness: 0.22, roughness: 0.55 });
        const rimMat = new THREE.MeshStandardMaterial({ color: 0xc4a464, metalness: 0.72, roughness: 0.28 });
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(32 * sc, 24 * sc, potH, 20), potMat);
        pot.position.y = potH / 2;
        propGroup.add(pot);

        const potRim = new THREE.Mesh(new THREE.TorusGeometry(32 * sc, 3.2 * sc, 10, 24), rimMat);
        potRim.rotation.x = Math.PI / 2;
        potRim.position.y = potH - 1.5 * sc;
        propGroup.add(potRim);

        // Trunk
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, metalness: 0.05, roughness: 0.85 });
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(8 * sc, 10 * sc, 42 * sc, 12), trunkMat);
        trunk.position.y = potH + 14 * sc;
        propGroup.add(trunk);

        // 4 Pine foliage tiers + light snow dusting
        const tierSpecs = [
          { y: 74,  h: 72, r: 78, col: 0x14532d },
          { y: 118, h: 66, r: 62, col: 0x166534 },
          { y: 158, h: 58, r: 46, col: 0x15803d },
          { y: 194, h: 48, r: 30, col: 0x1e8e49 },
        ];
        const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.05, roughness: 0.72 });
        const twinkleBulbs = [];
        const baubleColors = [0xdc2626, 0xf59e0b, 0xe2e8f0, 0x2563eb, 0xef4444, 0xfbbf24];

        tierSpecs.forEach((ts, ti) => {
          const leafMat = new THREE.MeshStandardMaterial({ color: ts.col, metalness: 0.08, roughness: 0.78 });
          const cone = new THREE.Mesh(new THREE.ConeGeometry(ts.r * sc, ts.h * sc, 14), leafMat);
          cone.position.y = ts.y * sc;
          cone.rotation.y = ti * 0.45;
          propGroup.add(cone);

          // Subtle snow frosting collar near tier tip
          const snow = new THREE.Mesh(new THREE.ConeGeometry(ts.r * 0.46 * sc, ts.h * 0.34 * sc, 12), snowCapMat);
          snow.position.y = (ts.y + ts.h * 0.31) * sc;
          snow.rotation.y = ti * 0.45 + 0.2;
          propGroup.add(snow);

          // Metallic ornaments & warm twinkling fairy lights around each tier
          const nBaubles = Math.max(3, 6 - ti);
          for (let k = 0; k < nBaubles; k++) {
            const ang = (k / nBaubles) * Math.PI * 2 + ti * 0.7;
            const br = (ts.r * 0.76) * sc;
            const by = (ts.y - ts.h * 0.26) * sc;
            const bMat = new THREE.MeshStandardMaterial({
              color: baubleColors[(ti * 5 + k) % baubleColors.length],
              metalness: 0.78,
              roughness: 0.20,
            });
            const bauble = new THREE.Mesh(new THREE.SphereGeometry(5.6 * sc, 10, 10), bMat);
            bauble.position.set(Math.cos(ang) * br, by, Math.sin(ang) * br);
            propGroup.add(bauble);

            // Warm fairy light halfway up the tier
            const lAng = ang + Math.PI / nBaubles;
            const lr = (ts.r * 0.56) * sc;
            const ly = (ts.y + ts.h * 0.02) * sc;
            const lMat = new THREE.MeshStandardMaterial({
              color: 0xfff3c4,
              emissive: 0xffc857,
              emissiveIntensity: 1.4,
              roughness: 0.2,
            });
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(3.2 * sc, 8, 8), lMat);
            bulb.position.set(Math.cos(lAng) * lr, ly, Math.sin(lAng) * lr);
            propGroup.add(bulb);
            twinkleBulbs.push({ mat: lMat, phase: ti * 1.9 + k * 1.3 });
          }
        });

        // Golden Star Topper + Warm glow
        const starMat = new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.95,
          metalness: 0.6,
          roughness: 0.2,
        });
        const star1 = new THREE.Mesh(new THREE.OctahedronGeometry(14 * sc, 0), starMat);
        star1.position.y = 228 * sc;
        star1.scale.set(1, 1.35, 0.45);
        propGroup.add(star1);
        const star2 = new THREE.Mesh(new THREE.OctahedronGeometry(14 * sc, 0), starMat);
        star2.position.y = 228 * sc;
        star2.rotation.y = Math.PI / 2;
        star2.scale.set(1, 1.35, 0.45);
        propGroup.add(star2);

        const treeLight = new THREE.PointLight(0xffd27d, 0.85, 560 * sc);
        treeLight.position.set(0, 150 * sc, 30 * sc);
        propGroup.add(treeLight);

        // 2 Mini Wrapped Gift Boxes beside the pot
        const addGift = (gx, gz, gw, gh, gd, boxCol, ribCol, rotY) => {
          const g = new THREE.Group();
          const bMesh = new THREE.Mesh(
            new THREE.BoxGeometry(gw * sc, gh * sc, gd * sc),
            new THREE.MeshStandardMaterial({ color: boxCol, metalness: 0.15, roughness: 0.48 })
          );
          bMesh.position.y = (gh * sc) / 2;
          g.add(bMesh);
          const rMat = new THREE.MeshStandardMaterial({ color: ribCol, metalness: 0.55, roughness: 0.3 });
          const r1 = new THREE.Mesh(new THREE.BoxGeometry((gw + 1.5) * sc, (gh + 1.5) * sc, 5 * sc), rMat);
          r1.position.y = (gh * sc) / 2;
          g.add(r1);
          const r2 = new THREE.Mesh(new THREE.BoxGeometry(5 * sc, (gh + 1.5) * sc, (gd + 1.5) * sc), rMat);
          r2.position.y = (gh * sc) / 2;
          g.add(r2);
          g.position.set(gx * sc, 0, gz * sc);
          g.rotation.y = rotY;
          propGroup.add(g);
        };
        addGift(-50, 32, 34, 28, 30, 0xb91c1c, 0xfbbf24, 0.35);
        addGift(46, 38, 28, 22, 26, 0x1d4ed8, 0xf8fafc, -0.45);

        // Falling 3D Snow Particles around the entire table
        const snowCount = 460;
        const spanX = Math.max(L * 2.2, 3200);
        const spanZ = Math.max(W * 2.2, 2600);
        const maxY = topY + Math.max(1500, Math.max(L, W) * 0.72);
        const posArr = new Float32Array(snowCount * 3);
        const meta = [];
        for (let i = 0; i < snowCount; i++) {
          posArr[i * 3]     = (Math.random() - 0.5) * spanX;
          posArr[i * 3 + 1] = Math.random() * maxY;
          posArr[i * 3 + 2] = (Math.random() - 0.5) * spanZ;
          meta.push({
            vy: 85 + Math.random() * 115,
            phase: Math.random() * Math.PI * 2,
            swayAmp: 22 + Math.random() * 34,
            swayFreq: 0.7 + Math.random() * 0.9,
          });
        }
        const snowGeo = new THREE.BufferGeometry();
        snowGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        const snowMat = new THREE.PointsMaterial({
          color: this.isDark ? 0xffffff : 0x94b8d8,
          map: makeRadialParticleTexture('snow'),
          size: Math.max(18, Math.min(34, Math.max(L, W) * 0.013)),
          transparent: true,
          opacity: this.isDark ? 0.88 : 0.78,
          depthWrite: false,
        });
        const snowPts = new THREE.Points(snowGeo, snowMat);
        this.seasonalGroup.add(snowPts);

        this._seasonalState = {
          type: 'christmas',
          snowGeo,
          snowMeta: meta,
          spanX,
          spanZ,
          maxY,
          twinkleBulbs,
          star1,
          star2,
          time: 0,
        };
      }

      // ----------------------------------------------------------------------
      // 2. NOVA GODINA: Prskalice na stolu (Live animirane iskre + sjaj!)
      // ----------------------------------------------------------------------
      else if (theme === 'newyear') {
        // Elegant black & brass tabletop sparkler holder cup
        const cupH = 66 * sc;
        const cupMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.72, roughness: 0.28 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.22 });
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(24 * sc, 28 * sc, cupH, 24), cupMat);
        cup.position.y = cupH / 2;
        propGroup.add(cup);

        const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(34 * sc, 36 * sc, 7 * sc, 24), goldMat);
        baseRing.position.y = 3.5 * sc;
        propGroup.add(baseRing);

        const topCollar = new THREE.Mesh(new THREE.TorusGeometry(24 * sc, 3.2 * sc, 10, 24), goldMat);
        topCollar.rotation.x = Math.PI / 2;
        topCollar.position.y = cupH - 1 * sc;
        propGroup.add(topCollar);

        // 3 Angled Metallic Sparklers with glowing incandescent tips!
        const wireMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 });
        const coatMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.35, roughness: 0.72 });
        const sparklerDefs = [
          { tiltX: 0.16,  tiltZ: 0.22,  len: 175 * sc },
          { tiltX: -0.20, tiltZ: -0.14, len: 192 * sc },
          { tiltX: 0.08,  tiltZ: -0.26, len: 162 * sc },
        ];
        const tipLocals = [];
        const tipGlowMeshes = [];

        for (const sd of sparklerDefs) {
          const rodGrp = new THREE.Group();
          rodGrp.position.y = cupH * 0.65;
          rodGrp.rotation.set(sd.tiltX, 0, sd.tiltZ);

          // Lower wire stem
          const stemH = sd.len * 0.45;
          const wire = new THREE.Mesh(new THREE.CylinderGeometry(1.5 * sc, 1.5 * sc, stemH, 8), wireMat);
          wire.position.y = stemH / 2;
          rodGrp.add(wire);

          // Upper pyrotechnic coating
          const coatH = sd.len * 0.55;
          const coat = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * sc, 3.4 * sc, coatH, 10), coatMat);
          coat.position.y = stemH + coatH / 2;
          rodGrp.add(coat);

          // White-hot glowing burning tip core
          const glowMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
          const core = new THREE.Mesh(new THREE.SphereGeometry(6.5 * sc, 12, 12), glowMat);
          core.position.y = sd.len;
          rodGrp.add(core);

          // Soft outer amber halo around tip
          const haloMat = new THREE.MeshBasicMaterial({
            color: 0xffb732,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          });
          const halo = new THREE.Mesh(new THREE.SphereGeometry(13 * sc, 12, 12), haloMat);
          halo.position.y = sd.len;
          rodGrp.add(halo);

          propGroup.add(rodGrp);
          tipGlowMeshes.push({ core, halo });

          // Compute exact local tip position inside propGroup
          const tipVec = new THREE.Vector3(0, sd.len, 0);
          tipVec.applyEuler(new THREE.Euler(sd.tiltX, 0, sd.tiltZ));
          tipVec.y += cupH * 0.65;
          tipLocals.push(tipVec);
        }

        // Dynamic flickering golden sparkler PointLight casting warm shimmer onto steel table!
        const sparkLight = new THREE.PointLight(0xffca64, 1.55, 760 * sc);
        sparkLight.position.set(0, 215 * sc, 0);
        propGroup.add(sparkLight);

        // Animated 3D Sparkler Sparks (parabolic ballistic fountain bursting from all 3 tips!)
        const sparkCount = 270;
        const sPos = new Float32Array(sparkCount * 3);
        const sCol = new Float32Array(sparkCount * 3);
        const sparks = [];
        const resetSpark = (sp, idx, randomAge) => {
          const tip = tipLocals[idx % tipLocals.length];
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const speed = (130 + Math.random() * 260) * sc;
          sp.x = tip.x;
          sp.y = tip.y;
          sp.z = tip.z;
          sp.vx = Math.sin(phi) * Math.cos(theta) * speed;
          sp.vy = (Math.cos(phi) * speed) + 85 * sc;
          sp.vz = Math.sin(phi) * Math.sin(theta) * speed;
          sp.maxLife = 0.28 + Math.random() * 0.52;
          sp.life = randomAge ? Math.random() * sp.maxLife : 0;
          if (randomAge) {
            sp.x += sp.vx * sp.life;
            sp.y += sp.vy * sp.life - 0.5 * 540 * sc * sp.life * sp.life;
            sp.z += sp.vz * sp.life;
            sp.vy -= 540 * sc * sp.life;
          }
        };
        for (let i = 0; i < sparkCount; i++) {
          const sp = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 };
          resetSpark(sp, i, true);
          sparks.push(sp);
          sPos[i * 3] = sp.x;
          sPos[i * 3 + 1] = sp.y;
          sPos[i * 3 + 2] = sp.z;
          sCol[i * 3] = 1;
          sCol[i * 3 + 1] = 0.9;
          sCol[i * 3 + 2] = 0.5;
        }
        const sparkGeo = new THREE.BufferGeometry();
        sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
        sparkGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
        const sparkMat = new THREE.PointsMaterial({
          size: 26 * sc,
          map: makeRadialParticleTexture('spark'),
          vertexColors: true,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
        propGroup.add(sparkPoints);

        // Background 3D Fireworks Show in the sky behind & around the welding table!
        const diag = Math.hypot(L, W, H);
        const fwPalettes = [
          { main: [1.00, 0.84, 0.20], core: [1.00, 0.98, 0.86] }, // Royal Gold & White
          { main: [1.00, 0.25, 0.40], core: [1.00, 0.84, 0.35] }, // Ruby Crimson & Gold
          { main: [0.22, 0.78, 1.00], core: [0.92, 0.97, 1.00] }, // Electric Cyan & Silver
          { main: [0.24, 0.88, 0.56], core: [1.00, 0.94, 0.52] }, // Emerald & Champagne
          { main: [0.80, 0.48, 1.00], core: [1.00, 0.58, 0.82] }, // Violet & Magenta
          { main: [1.00, 0.55, 0.18], core: [1.00, 0.92, 0.38] }, // Warm Amber & Gold
        ];
        // 6 shells: 4 framed directly in the default Iso background sky (-X, -Z) + 2 flanking for 360° orbit!
        const shellAngles = [
          Math.PI * 1.16, // Back-left sky (hero Iso view)
          Math.PI * 1.32, // Dead-center background sky (hero Iso view)
          Math.PI * 1.48, // Back-right sky (hero Iso view)
          Math.PI * 0.98, // Far-left sky
          Math.PI * 1.66, // Far-right sky
          Math.PI * 0.25, // Opposite side (visible when orbiting behind table)
        ];
        const nShells = shellAngles.length;
        const ptsPerShell = 76; // 68 burst stars + 8 rocket ascent trail sparks
        const burstPtsPerShell = 68;
        const trailPtsPerShell = ptsPerShell - burstPtsPerShell;
        const fwTotalPts = nShells * ptsPerShell;
        const fwPos = new Float32Array(fwTotalPts * 3);
        const fwCol = new Float32Array(fwTotalPts * 3);

        const spawnShell = (sh, slotIdx, initialAge) => {
          const baseAng = shellAngles[slotIdx];
          const ang = baseAng + (Math.random() - 0.5) * 0.22;
          const distR = diag * (1.08 + Math.random() * 0.42);
          sh.bx = Math.cos(ang) * distR;
          sh.bz = Math.sin(ang) * distR;
          sh.launchY = Math.max(0, baseY - 120);
          sh.burstY = topY + diag * (0.18 + Math.random() * 0.28);
          sh.launchDur = 0.42 + Math.random() * 0.18;
          sh.burstDur = 1.65 + Math.random() * 0.65;
          sh.pauseDur = 0.30 + Math.random() * 0.55;
          sh.age = initialAge != null ? initialAge : 0;
          sh.pal = fwPalettes[(slotIdx + Math.floor(Math.random() * fwPalettes.length)) % fwPalettes.length];
          const baseSpeed = diag * (0.20 + Math.random() * 0.08);
          for (let j = 0; j < burstPtsPerShell; j++) {
            // Golden-spiral-like jittered spherical burst + inner secondary ring
            const isCore = j < 18;
            const u = Math.random();
            const v = Math.random();
            const theta = 2 * Math.PI * u;
            const phi = Math.acos(2 * v - 1);
            const spd = baseSpeed * (isCore ? (0.42 + Math.random() * 0.18) : (0.82 + Math.random() * 0.28));
            const p = sh.burst[j];
            p.vx = Math.sin(phi) * Math.cos(theta) * spd;
            p.vy = Math.cos(phi) * spd;
            p.vz = Math.sin(phi) * Math.sin(theta) * spd;
            p.isCore = isCore;
            p.twinkle = Math.random() * Math.PI * 2;
          }
        };

        const fwShells = [];
        // Stagger initial ages so 3 fireworks are ALREADY mid-bloom in the sky right on page load!
        const initAges = [0.78, 1.18, 0.24, 1.55, 0.96, 1.35];
        for (let sIdx = 0; sIdx < nShells; sIdx++) {
          const burst = [];
          for (let j = 0; j < burstPtsPerShell; j++) {
            burst.push({ vx: 0, vy: 0, vz: 0, isCore: false, twinkle: 0 });
          }
          const sh = {
            bx: 0, bz: 0, launchY: 0, burstY: 0,
            launchDur: 0.5, burstDur: 1.8, pauseDur: 0.4,
            age: 0, pal: fwPalettes[sIdx % fwPalettes.length], burst,
          };
          spawnShell(sh, sIdx, initAges[sIdx]);
          fwShells.push(sh);
        }

        const fwGeo = new THREE.BufferGeometry();
        fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
        fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
        const fwMat = new THREE.PointsMaterial({
          size: Math.max(46, Math.min(115, diag * 0.036)),
          map: makeRadialParticleTexture('spark'),
          vertexColors: true,
          transparent: true,
          opacity: this.isDark ? 0.95 : 0.88,
          blending: this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
        });
        const fwPoints = new THREE.Points(fwGeo, fwMat);
        fwPoints.frustumCulled = false;
        this.seasonalGroup.add(fwPoints);

        this._seasonalState = {
          type: 'newyear',
          sparkGeo,
          sparks,
          tipLocals,
          tipGlowMeshes,
          sparkLight,
          gravity: 540 * sc,
          sc,
          fwGeo,
          fwShells,
          ptsPerShell,
          burstPtsPerShell,
          trailPtsPerShell,
          fwGravity: diag * 0.085,
          spawnShell,
          time: 0,
        };
        // Populate initial frame of background fireworks immediately so even frame 0 shows crisp bursts
        this._updateSeasonalAnimation(0.016);
      }

      // ----------------------------------------------------------------------
      // 3. USKRS: Pletena košara sa šarenim pisanicama (jajima) na stolu
      // ----------------------------------------------------------------------
      else if (theme === 'easter') {
        const wickerMat = new THREE.MeshStandardMaterial({ color: 0xb6864c, metalness: 0.06, roughness: 0.82 });
        const wickerDark = new THREE.MeshStandardMaterial({ color: 0x8f6232, metalness: 0.06, roughness: 0.86 });
        const basketH = 58 * sc;

        // Solid inner base & flared wicker body
        const body = new THREE.Mesh(
          new THREE.CylinderGeometry(82 * sc, 58 * sc, basketH, 24, 1, false),
          wickerDark
        );
        body.position.y = basketH / 2;
        propGroup.add(body);

        // Woven horizontal rattan rings giving genuine tactile basket texture
        const ringLevels = 5;
        for (let r = 0; r < ringLevels; r++) {
          const frac = (r + 0.5) / ringLevels;
          const rad = (59 + (84 - 59) * frac) * sc;
          const torus = new THREE.Mesh(
            new THREE.TorusGeometry(rad, 5.2 * sc, 8, 28),
            r % 2 === 0 ? wickerMat : wickerDark
          );
          torus.rotation.x = Math.PI / 2;
          torus.position.y = frac * basketH;
          propGroup.add(torus);
        }
        // Thick braided top rim
        const rim = new THREE.Mesh(new THREE.TorusGeometry(84 * sc, 7.2 * sc, 10, 32), wickerMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = basketH;
        propGroup.add(rim);

        // Arched overhead woven handle
        const handle = new THREE.Mesh(new THREE.TorusGeometry(82 * sc, 6.2 * sc, 10, 28, Math.PI), wickerMat);
        handle.position.y = basketH - 2 * sc;
        propGroup.add(handle);

        // Cheerful spring ribbon bow on top of handle
        const bowMat = new THREE.MeshStandardMaterial({ color: 0xec4899, metalness: 0.12, roughness: 0.48 });
        const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(7.5 * sc, 10, 10), bowMat);
        bowCenter.position.set(0, basketH + 80 * sc, 0);
        propGroup.add(bowCenter);
        for (const side of [-1, 1]) {
          const loop = new THREE.Mesh(new THREE.TorusGeometry(11 * sc, 3.6 * sc, 8, 16), bowMat);
          loop.position.set(side * 12 * sc, basketH + 82 * sc, 0);
          loop.rotation.set(0.3, 0, side * 0.45);
          propGroup.add(loop);
        }

        // Lush green spring grass nest inside basket
        const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, metalness: 0.04, roughness: 0.88 });
        const grassBed = new THREE.Mesh(new THREE.CylinderGeometry(76 * sc, 70 * sc, 18 * sc, 20), grassMat);
        grassBed.position.y = basketH - 10 * sc;
        propGroup.add(grassBed);

        const grassBladeMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
        for (let b = 0; b < 22; b++) {
          const ang = (b / 22) * Math.PI * 2 + (b % 3) * 0.2;
          const rad = (54 + (b % 4) * 7) * sc;
          const blade = new THREE.Mesh(new THREE.ConeGeometry(3.2 * sc, 22 * sc, 5), grassBladeMat);
          blade.position.set(Math.cos(ang) * rad, basketH + 2 * sc, Math.sin(ang) * rad);
          blade.rotation.set((Math.random() - 0.5) * 0.7, ang, (Math.random() - 0.5) * 0.7);
          propGroup.add(blade);
        }

        // 9 Colorful Painted Easter Eggs (Pisanice) inside + 1 beside basket!
        const eggSpecs = [
          { x:   0, y: 66, z:   0, rx:  0.18, rz: -0.14, base: '#dc2626', acc: '#fde047', pat: 'stripes' },
          { x: -34, y: 63, z:  20, rx:  0.42, rz:  0.32, base: '#38bdf8', acc: '#ffffff', pat: 'dots' },
          { x:  34, y: 63, z:  22, rx: -0.35, rz: -0.38, base: '#facc15', acc: '#f97316', pat: 'zigzag' },
          { x: -32, y: 62, z: -26, rx: -0.32, rz:  0.36, base: '#a855f7', acc: '#fef08a', pat: 'dots' },
          { x:  32, y: 62, z: -24, rx:  0.38, rz: -0.28, base: '#22c55e', acc: '#ffffff', pat: 'stripes' },
          { x:   0, y: 62, z:  38, rx:  0.52, rz:  0.12, base: '#f43f5e', acc: '#fde68a', pat: 'zigzag' },
          { x:   2, y: 61, z: -38, rx: -0.46, rz: -0.15, base: '#fb923c', acc: '#fffbeb', pat: 'dots' },
          { x: -48, y: 58, z:  -2, rx:  0.22, rz:  0.58, base: '#14b8a6', acc: '#fef08a', pat: 'stripes' },
          { x:  48, y: 58, z:   2, rx: -0.24, rz: -0.55, base: '#ec4899', acc: '#ffffff', pat: 'zigzag' },
          // One extra playful egg resting directly on the steel table beside the basket!
          { x:  92, y: 17, z:  54, rx:  1.45, rz:  0.52, base: '#ef4444', acc: '#facc15', pat: 'stripes' },
        ];
        const eggGeo = new THREE.SphereGeometry(18.5 * sc, 16, 14);
        eggGeo.scale(1, 1.32, 1);

        for (const es of eggSpecs) {
          const eMat = new THREE.MeshStandardMaterial({
            map: makePaintedEggTexture(es.base, es.acc, es.pat),
            metalness: 0.14,
            roughness: 0.32,
          });
          const egg = new THREE.Mesh(eggGeo, eMat);
          egg.position.set(es.x * sc, es.y * sc, es.z * sc);
          egg.rotation.set(es.rx, 0, es.rz);
          propGroup.add(egg);
        }

        // 4 Tiny Spring Daisies around basket rim
        const petalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
        const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
        for (let f = 0; f < 4; f++) {
          const ang = (f / 4) * Math.PI * 2 + 0.65;
          const fg = new THREE.Group();
          fg.position.set(Math.cos(ang) * 86 * sc, basketH + 3 * sc, Math.sin(ang) * 86 * sc);
          const ctr = new THREE.Mesh(new THREE.SphereGeometry(4 * sc, 8, 8), centerMat);
          fg.add(ctr);
          for (let p = 0; p < 6; p++) {
            const pa = (p / 6) * Math.PI * 2;
            const pet = new THREE.Mesh(new THREE.SphereGeometry(3.5 * sc, 6, 6), petalMat);
            pet.scale.set(1.3, 0.45, 0.8);
            pet.position.set(Math.cos(pa) * 6.5 * sc, 0, Math.sin(pa) * 6.5 * sc);
            pet.rotation.y = -pa;
            fg.add(pet);
          }
          propGroup.add(fg);
        }

        // Realistic 3D Cottontail Easter Bunny (Zeko) hopping & sniffing around the table!
        const furTex = makeRabbitFurTexture();
        const furMat = new THREE.MeshStandardMaterial({
          map: furTex,
          color: 0xd8c4ae,
          metalness: 0.02,
          roughness: 0.90,
        });
        const creamFurMat = new THREE.MeshStandardMaterial({
          color: 0xf0e4d4,
          metalness: 0.02,
          roughness: 0.92,
        });
        const whiteTailMat = new THREE.MeshStandardMaterial({
          color: 0xfaf7f2,
          metalness: 0.02,
          roughness: 0.94,
        });
        const pinkInnerMat = new THREE.MeshStandardMaterial({
          color: 0xe7a7b3,
          metalness: 0.04,
          roughness: 0.72,
        });
        const noseMat = new THREE.MeshStandardMaterial({
          color: 0xd98494,
          metalness: 0.08,
          roughness: 0.45,
        });
        const eyeMat = new THREE.MeshStandardMaterial({
          color: 0x16110e,
          metalness: 0.25,
          roughness: 0.08,
        });
        const eyeSpecMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const whiskerMat = new THREE.LineBasicMaterial({ color: 0xe8dfd5, transparent: true, opacity: 0.72 });

        const bsc = sc * 1.40; // Clearly visible realistic rabbit scale right beside the Easter basket!
        const bunnyRoot = new THREE.Group();
        const bunnyBody = new THREE.Group();
        bunnyBody.position.y = 26 * bsc;
        bunnyRoot.add(bunnyBody);

        // Rounded muscular haunches / rump + tapered chest + cream underbelly
        const rump = new THREE.Mesh(new THREE.SphereGeometry(28 * bsc, 18, 14), furMat);
        rump.scale.set(0.94, 0.90, 1.18);
        rump.position.set(0, 2 * bsc, -12 * bsc);
        bunnyBody.add(rump);

        const chest = new THREE.Mesh(new THREE.SphereGeometry(22 * bsc, 16, 12), furMat);
        chest.scale.set(0.86, 0.92, 1.12);
        chest.position.set(0, 6 * bsc, 15 * bsc);
        bunnyBody.add(chest);

        const belly = new THREE.Mesh(new THREE.SphereGeometry(19 * bsc, 14, 10), creamFurMat);
        belly.scale.set(0.88, 0.65, 1.48);
        belly.position.set(0, -6 * bsc, 4 * bsc);
        bunnyBody.add(belly);

        const chestBib = new THREE.Mesh(new THREE.SphereGeometry(13 * bsc, 12, 10), creamFurMat);
        chestBib.scale.set(0.95, 1.0, 0.85);
        chestBib.position.set(0, 2 * bsc, 27 * bsc);
        bunnyBody.add(chestBib);

        // Fluffy white cottontail (clustered soft puffs)
        const tailGroup = new THREE.Group();
        tailGroup.position.set(0, 7 * bsc, -43 * bsc);
        const tailMain = new THREE.Mesh(new THREE.SphereGeometry(11.5 * bsc, 12, 10), whiteTailMat);
        tailGroup.add(tailMain);
        for (const [tx, ty, tz, tr] of [[-5, 3, -3, 7], [5, 3, -3, 7], [0, -4, -4, 6.5], [0, 6, -1, 6.5]]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(tr * bsc, 10, 8), whiteTailMat);
          puff.position.set(tx * bsc, ty * bsc, tz * bsc);
          tailGroup.add(puff);
        }
        bunnyBody.add(tailGroup);

        // Articulated Head, Cheek Puffs, Twitching Nose, Glossy Eyes, Whiskers & Long Ears
        const headGroup = new THREE.Group();
        headGroup.position.set(0, 17 * bsc, 29 * bsc);
        bunnyBody.add(headGroup);

        const skull = new THREE.Mesh(new THREE.SphereGeometry(18.5 * bsc, 16, 14), furMat);
        skull.scale.set(0.92, 0.90, 1.12);
        skull.position.set(0, 8 * bsc, 5 * bsc);
        headGroup.add(skull);

        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(10.5 * bsc, 12, 10), creamFurMat);
        muzzle.scale.set(1.05, 0.82, 1.08);
        muzzle.position.set(0, 3 * bsc, 19 * bsc);
        headGroup.add(muzzle);

        for (const s of [-1, 1]) {
          const cheek = new THREE.Mesh(new THREE.SphereGeometry(9.5 * bsc, 12, 10), furMat);
          cheek.scale.set(0.95, 0.85, 0.95);
          cheek.position.set(s * 9.5 * bsc, 3.5 * bsc, 12 * bsc);
          headGroup.add(cheek);

          // Glossy dark eye + bright white specular catchlight
          const eye = new THREE.Mesh(new THREE.SphereGeometry(3.6 * bsc, 10, 10), eyeMat);
          eye.position.set(s * 12.2 * bsc, 11.5 * bsc, 14.5 * bsc);
          headGroup.add(eye);
          const catchlight = new THREE.Mesh(new THREE.SphereGeometry(1.15 * bsc, 6, 6), eyeSpecMat);
          catchlight.position.set(s * 13.8 * bsc, 12.8 * bsc, 17.2 * bsc);
          headGroup.add(catchlight);
        }

        const noseMesh = new THREE.Mesh(new THREE.SphereGeometry(3.4 * bsc, 10, 8), noseMat);
        noseMesh.scale.set(1.18, 0.82, 0.85);
        noseMesh.position.set(0, 5.2 * bsc, 28.5 * bsc);
        headGroup.add(noseMesh);

        // Fine rabbit whiskers (3 per side)
        const wPts = [];
        for (const s of [-1, 1]) {
          for (const dy of [-2, 0, 2]) {
            wPts.push(
              new THREE.Vector3(s * 6 * bsc, (3.2 + dy * 0.6) * bsc, 24.5 * bsc),
              new THREE.Vector3(s * 24 * bsc, (2.4 + dy * 2.2) * bsc, (23.5 - Math.abs(dy)) * bsc)
            );
          }
        }
        headGroup.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wPts), whiskerMat));

        // Long Expressive Rabbit Ears (outer fur + soft pink inner shell)
        const makeEar = (side) => {
          const earPivot = new THREE.Group();
          earPivot.position.set(side * 7.8 * bsc, 20 * bsc, 1 * bsc);
          earPivot.rotation.set(-0.34, side * 0.14, side * -0.22);

          const outerEar = new THREE.Mesh(new THREE.SphereGeometry(22 * bsc, 14, 12), furMat);
          outerEar.scale.set(0.32, 1.0, 0.18);
          outerEar.position.y = 20 * bsc;
          earPivot.add(outerEar);

          const innerEar = new THREE.Mesh(new THREE.SphereGeometry(18.5 * bsc, 12, 10), pinkInnerMat);
          innerEar.scale.set(0.22, 0.88, 0.09);
          innerEar.position.set(0, 19.5 * bsc, 2.2 * bsc);
          earPivot.add(innerEar);

          headGroup.add(earPivot);
          return earPivot;
        };
        const earL = makeEar(1);
        const earR = makeEar(-1);

        // Articulated Hind Legs (strong rabbit haunches + long flat hind feet resting at y=0)
        const makeHindLeg = (side) => {
          const hip = new THREE.Group();
          hip.position.set(side * 19 * bsc, -2 * bsc, -14 * bsc);

          const thigh = new THREE.Mesh(new THREE.SphereGeometry(16 * bsc, 14, 12), furMat);
          thigh.scale.set(0.68, 0.92, 1.18);
          thigh.position.set(0, -4 * bsc, 2 * bsc);
          hip.add(thigh);

          const foot = new THREE.Mesh(new THREE.SphereGeometry(11 * bsc, 12, 10), creamFurMat);
          foot.scale.set(0.64, 0.42, 1.95);
          foot.position.set(0, -19.5 * bsc, 12 * bsc);
          hip.add(foot);

          bunnyBody.add(hip);
          return hip;
        };
        const hindL = makeHindLeg(1);
        const hindR = makeHindLeg(-1);

        // Articulated Front Legs & Paws (resting flush at y=0)
        const makeFrontLeg = (side) => {
          const sh = new THREE.Group();
          sh.position.set(side * 11.5 * bsc, -3 * bsc, 21 * bsc);

          const arm = new THREE.Mesh(new THREE.CylinderGeometry(4.8 * bsc, 4.2 * bsc, 19 * bsc, 10), furMat);
          arm.position.set(0, -9.5 * bsc, 0);
          sh.add(arm);

          const paw = new THREE.Mesh(new THREE.SphereGeometry(5.6 * bsc, 10, 8), creamFurMat);
          paw.scale.set(0.95, 0.58, 1.35);
          paw.position.set(0, -19.5 * bsc, 3 * bsc);
          sh.add(paw);

          bunnyBody.add(sh);
          return sh;
        };
        const frontL = makeFrontLeg(1);
        const frontR = makeFrontLeg(-1);

        // Closed smooth strolling loop across the tabletop (starts right beside basket, clear of left sidebar!)
        const rx = Math.max(140, L * 0.30);
        const rz = Math.max(110, W * 0.30);
        const worldWaypoints = [
          new THREE.Vector3( rx * 0.42, 0,  rz * 0.68),
          new THREE.Vector3( rx * 0.08, 0,  rz * 0.78),
          new THREE.Vector3(-rx * 0.58, 0,  rz * 0.55),
          new THREE.Vector3(-rx * 0.62, 0, -rz * 0.48),
          new THREE.Vector3(-rx * 0.05, 0, -rz * 0.72),
          new THREE.Vector3( rx * 0.10, 0,  rz * 0.02),
        ];
        // Convert waypoints into propGroup-local XZ so bunny moves cleanly with Exploded View too!
        const localWaypoints = worldWaypoints.map(p => new THREE.Vector3(p.x - anchorX, 0, p.z - anchorZ));
        const bunnyCurve = new THREE.CatmullRomCurve3(localWaypoints, true, 'catmullrom', 0.5);
        const curveLen = Math.max(300, bunnyCurve.getLength());

        const initU = 0.02; // Starts right in front-center-right near the Easter basket (visible even with Admin sidebar open!)
        const initPt = bunnyCurve.getPointAt(initU);
        const initTan = bunnyCurve.getTangentAt(initU);
        bunnyRoot.position.set(initPt.x, 0, initPt.z);
        bunnyRoot.rotation.y = Math.atan2(initTan.x, initTan.z);
        propGroup.add(bunnyRoot);

        this._seasonalState = {
          type: 'easter',
          time: 0,
          bunny: {
            root: bunnyRoot,
            body: bunnyBody,
            head: headGroup,
            nose: noseMesh,
            tail: tailGroup,
            earL,
            earR,
            hindL,
            hindR,
            frontL,
            frontR,
            curve: bunnyCurve,
            curveLen,
            bsc,
            u: initU,
            heading: Math.atan2(initTan.x, initTan.z),
            phase: 'hop', // 'hop' | 'pause'
            phaseTime: 0.18,
            hopDur: 0.56,
            hopStepU: Math.min(0.14, (135 * bsc) / curveLen),
            hopsLeft: 3,
            pauseDur: 1.8,
            hopStartU: initU,
            lookDir: 1,
          },
        };
      }

      // ----------------------------------------------------------------------
      // 4. ST. PATRICK'S DAY: Lonac zlata, duga, zeleni šešir i djeteline!
      // ----------------------------------------------------------------------
      else if (theme === 'stpatricks') {
        const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c1e22, metalness: 0.65, roughness: 0.44 });
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.22, metalness: 0.88, roughness: 0.18 });
        const goldBrightMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xa16207, emissiveIntensity: 0.28, metalness: 0.90, roughness: 0.15 });
        const greenHatMat = new THREE.MeshStandardMaterial({ color: 0x15803d, metalness: 0.08, roughness: 0.72 });
        const greenLeafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x14532d, emissiveIntensity: 0.18, metalness: 0.12, roughness: 0.48 });
        const bandBlackMat = new THREE.MeshStandardMaterial({ color: 0x111315, metalness: 0.22, roughness: 0.55 });

        // 1. Cast-Iron Pot of Gold (Cauldron sitting on 3 short iron feet)
        const potGroup = new THREE.Group();
        const belly = new THREE.Mesh(new THREE.SphereGeometry(62 * sc, 24, 18), ironMat);
        belly.scale.set(1.0, 0.86, 1.0);
        belly.position.y = 52 * sc;
        potGroup.add(belly);

        // 3 Iron Cauldron Feet
        for (let f = 0; f < 3; f++) {
          const fa = (f / 3) * Math.PI * 2 + 0.3;
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(8 * sc, 6 * sc, 18 * sc, 10), ironMat);
          foot.position.set(Math.cos(fa) * 34 * sc, 9 * sc, Math.sin(fa) * 34 * sc);
          potGroup.add(foot);
        }
        // Flared neck & thick iron rim
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(54 * sc, 48 * sc, 22 * sc, 24), ironMat);
        neck.position.y = 92 * sc;
        potGroup.add(neck);
        const potRim = new THREE.Mesh(new THREE.TorusGeometry(54 * sc, 6.2 * sc, 10, 28), ironMat);
        potRim.rotation.x = Math.PI / 2;
        potRim.position.y = 102 * sc;
        potGroup.add(potRim);

        // Side iron ring handles
        for (const s of [-1, 1]) {
          const hRing = new THREE.Mesh(new THREE.TorusGeometry(13 * sc, 3.2 * sc, 8, 18), ironMat);
          hRing.position.set(s * 62 * sc, 72 * sc, 0);
          hRing.rotation.y = Math.PI / 2;
          potGroup.add(hRing);
        }

        // Overflowing Dome of Gleaming 3D Gold Coins!
        const coinMound = new THREE.Mesh(new THREE.SphereGeometry(48 * sc, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat);
        coinMound.scale.set(1.0, 0.58, 1.0);
        coinMound.position.y = 96 * sc;
        potGroup.add(coinMound);

        const coinGeo = new THREE.CylinderGeometry(9.5 * sc, 9.5 * sc, 2.8 * sc, 14);
        for (let ci = 0; ci < 38; ci++) {
          const ringR = Math.sqrt((ci + 0.5) / 38) * 44 * sc;
          const ang = ci * 2.39996;
          const hOff = Math.max(0, 1 - (ringR / (46 * sc)) * (ringR / (46 * sc))) * 26 * sc;
          const coin = new THREE.Mesh(coinGeo, ci % 3 === 0 ? goldBrightMat : goldMat);
          coin.position.set(Math.cos(ang) * ringR, 101 * sc + hOff, Math.sin(ang) * ringR);
          coin.rotation.set((ci % 5 - 2) * 0.28, ang, ((ci * 3) % 5 - 2) * 0.25);
          potGroup.add(coin);
        }
        propGroup.add(potGroup);

        // Loose gold coins spilled around the cauldron on the steel tabletop!
        const looseCoins = [
          [-76, 36, 0.0], [-62, 56, 0.4], [-88, 14, 0.1],
          [72, 44, 0.2], [58, 62, 0.6], [84, 18, 0.3],
          [-24, 78, 0.1], [14, 84, 0.5],
        ];
        for (let i = 0; i < looseCoins.length; i++) {
          const [cx, cz, tilt] = looseCoins[i];
          const lc = new THREE.Mesh(coinGeo, i % 2 === 0 ? goldBrightMat : goldMat);
          lc.position.set(cx * sc, 1.5 * sc + (i % 3 === 0 ? 2.6 * sc : 0), cz * sc);
          lc.rotation.set(tilt * 0.12, i * 0.9, 0);
          propGroup.add(lc);
        }

        // Warm golden shimmer light rising from the Pot of Gold!
        const goldLight = new THREE.PointLight(0xffd75e, 1.25, 680 * sc);
        goldLight.position.set(0, 145 * sc, 0);
        propGroup.add(goldLight);

        // 2. Classic Emerald Leprechaun Top Hat beside the Pot of Gold
        const hatGroup = new THREE.Group();
        hatGroup.position.set(-125 * sc, 0, 52 * sc);
        hatGroup.rotation.y = 0.48;

        const brim = new THREE.Mesh(new THREE.CylinderGeometry(58 * sc, 60 * sc, 6 * sc, 28), greenHatMat);
        brim.position.y = 3 * sc;
        hatGroup.add(brim);

        const crown = new THREE.Mesh(new THREE.CylinderGeometry(42 * sc, 34 * sc, 76 * sc, 24), greenHatMat);
        crown.position.y = 42 * sc;
        hatGroup.add(crown);

        const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(37.5 * sc, 35.8 * sc, 16 * sc, 24), bandBlackMat);
        hatBand.position.y = 16 * sc;
        hatGroup.add(hatBand);

        // Gleaming Gold Square Buckle on the front of the hatband!
        const buckle = new THREE.Group();
        buckle.position.set(0, 16 * sc, 36.5 * sc);
        const bTop = new THREE.Mesh(new THREE.BoxGeometry(22 * sc, 3.8 * sc, 4 * sc), goldBrightMat);
        bTop.position.y = 8 * sc; buckle.add(bTop);
        const bBot = new THREE.Mesh(new THREE.BoxGeometry(22 * sc, 3.8 * sc, 4 * sc), goldBrightMat);
        bBot.position.y = -8 * sc; buckle.add(bBot);
        const bLeft = new THREE.Mesh(new THREE.BoxGeometry(3.8 * sc, 19.6 * sc, 4 * sc), goldBrightMat);
        bLeft.position.x = -9.1 * sc; buckle.add(bLeft);
        const bRight = new THREE.Mesh(new THREE.BoxGeometry(3.8 * sc, 19.6 * sc, 4 * sc), goldBrightMat);
        bRight.position.x = 9.1 * sc; buckle.add(bRight);
        hatGroup.add(buckle);

        // Helper to build a 3D Shamrock (3 heart-like clover leaves + stem)
        const make3DShamrock = (scaleMul) => {
          const sh = new THREE.Group();
          const s2 = sc * scaleMul;
          const leafGeo = new THREE.CylinderGeometry(10 * s2, 10 * s2, 2.5 * s2, 14);
          for (let l = 0; l < 3; l++) {
            const la = (l / 3) * Math.PI * 2;
            const lf = new THREE.Mesh(leafGeo, greenLeafMat);
            lf.position.set(Math.cos(la) * 10.5 * s2, 0, Math.sin(la) * 10.5 * s2);
            sh.add(lf);
          }
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * s2, 2.2 * s2, 18 * s2, 8), greenLeafMat);
          stem.rotation.z = Math.PI / 2;
          stem.position.set(-14 * s2, 0, 0);
          sh.add(stem);
          return sh;
        };

        // Shamrock tucked jauntily into the hatband
        const hatClover = make3DShamrock(0.75);
        hatClover.position.set(28 * sc, 30 * sc, 25 * sc);
        hatClover.rotation.set(Math.PI / 2 - 0.25, 0.4, -0.3);
        hatGroup.add(hatClover);
        propGroup.add(hatGroup);

        // 3 Sculpted 3D Shamrocks scattered on the steel table near the pot & hat
        for (const [sx, sz, ry, sm] of [[-46, 98, 0.4, 1.05], [96, 62, 1.9, 0.95], [-185, -18, 2.7, 1.15]]) {
          const c3 = make3DShamrock(sm);
          c3.position.set(sx * sc, 1.6 * sc, sz * sc);
          c3.rotation.y = ry;
          propGroup.add(c3);
        }

        // 3. Glowing 3D Rainbow Arch curving straight INTO the Pot of Gold!
        const rainbowGroup = new THREE.Group();
        const rbRadius = Math.max(420, Math.min(980, L * 0.44));
        const rbCenterX = -rbRadius * 0.92;
        const rbCenterZ = -rbRadius * 0.34;
        const rbRotY = Math.atan2(-rbCenterZ, -rbCenterX);
        rainbowGroup.position.set(rbCenterX, 72 * sc, rbCenterZ);
        rainbowGroup.rotation.y = -rbRotY;

        const rbColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x8b5cf6];
        const bandStep = Math.max(14, 17 * sc);
        const tubeR = bandStep * 0.56;
        rbColors.forEach((hex, idx) => {
          const rBand = rbRadius + (3 - idx) * bandStep;
          const rbMat = new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity: this.isDark ? 0.48 : 0.42,
            depthWrite: false,
            blending: this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
          });
          const arcMesh = new THREE.Mesh(new THREE.TorusGeometry(rBand, tubeR, 10, 56, Math.PI), rbMat);
          rainbowGroup.add(arcMesh);
        });
        propGroup.add(rainbowGroup);

        // 4. Drifting 3D Emerald Shamrocks + Shimmering Gold Sparkles around the table!
        const cloverCount = 210;
        const spanX = Math.max(L * 2.0, 2800);
        const spanZ = Math.max(W * 2.0, 2200);
        const maxY = topY + Math.max(1250, Math.max(L, W) * 0.62);
        const cPos = new Float32Array(cloverCount * 3);
        const cMeta = [];
        for (let i = 0; i < cloverCount; i++) {
          cPos[i * 3]     = (Math.random() - 0.5) * spanX;
          cPos[i * 3 + 1] = Math.random() * maxY;
          cPos[i * 3 + 2] = (Math.random() - 0.5) * spanZ;
          cMeta.push({
            vy: 42 + Math.random() * 68,
            phase: Math.random() * Math.PI * 2,
            swayAmp: 30 + Math.random() * 44,
            swayFreq: 0.65 + Math.random() * 0.85,
          });
        }
        const cloverGeo = new THREE.BufferGeometry();
        cloverGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
        const cloverMat = new THREE.PointsMaterial({
          color: 0xffffff,
          map: makeRadialParticleTexture('shamrock'),
          size: Math.max(30, Math.min(54, Math.max(L, W) * 0.021)),
          transparent: true,
          opacity: 0.90,
          depthWrite: false,
        });
        this.seasonalGroup.add(new THREE.Points(cloverGeo, cloverMat));

        // Rising golden luck sparkles right above the Pot of Gold!
        const gSparkCount = 95;
        const gPos = new Float32Array(gSparkCount * 3);
        const gCol = new Float32Array(gSparkCount * 3);
        const gSparks = [];
        for (let i = 0; i < gSparkCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * 60 * sc;
          const gs = {
            x: Math.cos(ang) * rad,
            y: 105 * sc + Math.random() * 260 * sc,
            z: Math.sin(ang) * rad,
            vy: (48 + Math.random() * 72) * sc,
            phase: Math.random() * Math.PI * 2,
            maxH: (260 + Math.random() * 190) * sc,
          };
          gSparks.push(gs);
          gPos[i * 3] = gs.x; gPos[i * 3 + 1] = gs.y; gPos[i * 3 + 2] = gs.z;
          gCol[i * 3] = 1; gCol[i * 3 + 1] = 0.88; gCol[i * 3 + 2] = 0.32;
        }
        const gSparkGeo = new THREE.BufferGeometry();
        gSparkGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
        gSparkGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
        const gSparkMat = new THREE.PointsMaterial({
          size: 24 * sc,
          map: makeRadialParticleTexture('spark'),
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          blending: this.isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
          depthWrite: false,
        });
        propGroup.add(new THREE.Points(gSparkGeo, gSparkMat));

        this._seasonalState = {
          type: 'stpatricks',
          cloverGeo,
          cloverMeta: cMeta,
          spanX,
          spanZ,
          maxY,
          gSparkGeo,
          gSparks,
          goldLight,
          sc,
          time: 0,
        };
      }
    }

    _updateSeasonalAnimation(dt) {
      const st = this._seasonalState;
      if (!st) return;
      st.time += dt;

      if (st.type === 'christmas') {
        const pos = st.snowGeo.attributes.position.array;
        const n = st.snowMeta.length;
        for (let i = 0; i < n; i++) {
          const m = st.snowMeta[i];
          const k = i * 3;
          pos[k]     += Math.sin(st.time * m.swayFreq + m.phase) * m.swayAmp * dt;
          pos[k + 1] -= m.vy * dt;
          pos[k + 2] += Math.cos(st.time * m.swayFreq * 0.8 + m.phase) * (m.swayAmp * 0.65) * dt;
          if (pos[k + 1] < -10) {
            pos[k]     = (Math.random() - 0.5) * st.spanX;
            pos[k + 1] = st.maxY;
            pos[k + 2] = (Math.random() - 0.5) * st.spanZ;
          }
        }
        st.snowGeo.attributes.position.needsUpdate = true;

        // Gentle twinkle of Christmas fairy lights + slow shimmer on star
        for (let i = 0; i < st.twinkleBulbs.length; i++) {
          const tb = st.twinkleBulbs[i];
          tb.mat.emissiveIntensity = 0.75 + 0.85 * (0.5 + 0.5 * Math.sin(st.time * 3.1 + tb.phase));
        }
        if (st.star1 && st.star2) {
          st.star1.rotation.y = st.time * 0.55;
          st.star2.rotation.y = st.time * 0.55 + Math.PI / 2;
        }
      } else if (st.type === 'newyear') {
        const pos = st.sparkGeo.attributes.position.array;
        const col = st.sparkGeo.attributes.color.array;
        const n = st.sparks.length;
        const grav = st.gravity;
        const sc = st.sc;

        for (let i = 0; i < n; i++) {
          const sp = st.sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            const tip = st.tipLocals[i % st.tipLocals.length];
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const speed = (130 + Math.random() * 270) * sc;
            sp.x = tip.x;
            sp.y = tip.y;
            sp.z = tip.z;
            sp.vx = Math.sin(phi) * Math.cos(theta) * speed;
            sp.vy = (Math.cos(phi) * speed) + 85 * sc;
            sp.vz = Math.sin(phi) * Math.sin(theta) * speed;
            sp.life = 0;
            sp.maxLife = 0.25 + Math.random() * 0.52;
          } else {
            sp.vy -= grav * dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.z += sp.vz * dt;
          }
          const k = i * 3;
          pos[k] = sp.x;
          pos[k + 1] = sp.y;
          pos[k + 2] = sp.z;

          const u = Math.min(1, sp.life / sp.maxLife);
          const fade = Math.max(0, 1 - u * u);
          // Incandescent white-gold -> bright gold -> warm amber spark fade
          col[k]     = fade;
          col[k + 1] = fade * (1 - 0.42 * u);
          col[k + 2] = fade * Math.max(0, 0.85 - 1.5 * u);
        }
        st.sparkGeo.attributes.position.needsUpdate = true;
        st.sparkGeo.attributes.color.needsUpdate = true;

        // Lively sparkler flicker on burning cores & warm PointLight
        const flick = 0.85 + 0.35 * Math.sin(st.time * 37) * Math.cos(st.time * 23);
        if (st.sparkLight) st.sparkLight.intensity = 1.35 * flick;
        for (let i = 0; i < st.tipGlowMeshes.length; i++) {
          const g = st.tipGlowMeshes[i];
          const pulse = 0.88 + 0.28 * Math.sin(st.time * 29 + i * 2.1);
          g.core.scale.setScalar(pulse);
          g.halo.scale.setScalar(0.85 + 0.40 * Math.cos(st.time * 21 + i * 1.7));
        }

        // Update 3D Background Fireworks Show
        if (st.fwGeo && st.fwShells) {
          const fPos = st.fwGeo.attributes.position.array;
          const fCol = st.fwGeo.attributes.color.array;
          const pps = st.ptsPerShell;
          const bps = st.burstPtsPerShell;
          const tps = st.trailPtsPerShell;
          const fwGrav = st.fwGravity;

          for (let sIdx = 0; sIdx < st.fwShells.length; sIdx++) {
            const sh = st.fwShells[sIdx];
            sh.age += dt;
            const totalCycle = sh.launchDur + sh.burstDur + sh.pauseDur;
            if (sh.age >= totalCycle) {
              st.spawnShell(sh, sIdx, 0);
            }
            const baseIdx = sIdx * pps;

            if (sh.age < sh.launchDur) {
              // Phase 1: Ascending sparkling rocket trail
              const u = sh.age / sh.launchDur;
              const easeY = 1 - (1 - u) * (1 - u);
              const curY = sh.launchY + (sh.burstY - sh.launchY) * easeY;
              for (let j = 0; j < tps; j++) {
                const idx = (baseIdx + j) * 3;
                const lag = j / tps;
                const ty = curY - lag * 160;
                const fade = Math.max(0, 1 - lag);
                fPos[idx]     = sh.bx + Math.sin(st.time * 25 + j) * 4;
                fPos[idx + 1] = ty;
                fPos[idx + 2] = sh.bz + Math.cos(st.time * 25 + j) * 4;
                fCol[idx]     = fade;
                fCol[idx + 1] = fade * 0.88;
                fCol[idx + 2] = fade * 0.55;
              }
              // Park burst particles off-stage while rocket is climbing
              for (let j = 0; j < bps; j++) {
                const idx = (baseIdx + tps + j) * 3;
                fPos[idx] = 0; fPos[idx + 1] = -99999; fPos[idx + 2] = 0;
                fCol[idx] = 0; fCol[idx + 1] = 0; fCol[idx + 2] = 0;
              }
            } else if (sh.age < sh.launchDur + sh.burstDur) {
              // Phase 2: Spherical chrysanthemum explosion with air drag + gravity + twinkle!
              const bt = sh.age - sh.launchDur;
              const u = Math.min(1, bt / sh.burstDur);
              // Analytical exponential drag displacement: (1 - e^(-k*t)) / k
              const dragK = 1.65;
              const disp = (1 - Math.exp(-dragK * bt)) / dragK;
              const dropY = 0.5 * fwGrav * bt * bt;
              const baseFade = Math.max(0, 1 - Math.pow(u, 1.85));

              // Hide rocket trail during explosion
              for (let j = 0; j < tps; j++) {
                const idx = (baseIdx + j) * 3;
                fPos[idx] = 0; fPos[idx + 1] = -99999; fPos[idx + 2] = 0;
                fCol[idx] = 0; fCol[idx + 1] = 0; fCol[idx + 2] = 0;
              }
              for (let j = 0; j < bps; j++) {
                const p = sh.burst[j];
                const idx = (baseIdx + tps + j) * 3;
                fPos[idx]     = sh.bx + p.vx * disp;
                fPos[idx + 1] = sh.burstY + p.vy * disp - dropY;
                fPos[idx + 2] = sh.bz + p.vz * disp;

                const rgb = p.isCore ? sh.pal.core : sh.pal.main;
                // Crisp initial white-hot flash -> vivid palette color -> gentle end-of-life sparkle twinkle
                const flash = Math.max(0, 1 - bt * 5.5);
                const tw = u > 0.55 ? (0.65 + 0.35 * Math.sin(st.time * 26 + p.twinkle)) : 1;
                const intensity = baseFade * tw;
                fCol[idx]     = Math.min(1, (rgb[0] * (1 - flash) + flash) * intensity);
                fCol[idx + 1] = Math.min(1, (rgb[1] * (1 - flash) + flash) * intensity);
                fCol[idx + 2] = Math.min(1, (rgb[2] * (1 - flash) + flash) * intensity);
              }
            } else {
              // Brief pause between shells
              for (let j = 0; j < pps; j++) {
                const idx = (baseIdx + j) * 3;
                fPos[idx] = 0; fPos[idx + 1] = -99999; fPos[idx + 2] = 0;
                fCol[idx] = 0; fCol[idx + 1] = 0; fCol[idx + 2] = 0;
              }
            }
          }
          st.fwGeo.attributes.position.needsUpdate = true;
          st.fwGeo.attributes.color.needsUpdate = true;
        }
      } else if (st.type === 'easter' && st.bunny) {
        const b = st.bunny;
        const bsc = b.bsc;
        b.phaseTime += dt;

        if (b.phase === 'hop') {
          const p = Math.min(1, b.phaseTime / b.hopDur);
          // Smooth forward progress peaking mid-air + crisp parabolic hop arc
          const moveEase = p < 0.5 ? (2 * p * p) : (1 - Math.pow(-2 * p + 2, 2) / 2);
          const curU = (b.hopStartU + b.hopStepU * moveEase) % 1;
          const pt = b.curve.getPointAt(curU);
          const tan = b.curve.getTangentAt(curU);
          const targetHeading = Math.atan2(tan.x, tan.z);
          let dAng = targetHeading - b.heading;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;
          b.heading += dAng * Math.min(1, dt * 10);

          const jumpArc = Math.sin(Math.PI * p);
          b.root.position.set(pt.x, jumpArc * 38 * bsc, pt.z);
          b.root.rotation.y = b.heading;

          // Natural rabbit hop biomechanics: pitch up on launch, level at apex, tuck & reach on landing
          b.body.position.y = (26 + jumpArc * 4) * bsc;
          b.body.rotation.x = -Math.sin(Math.PI * 2 * p) * 0.24;
          b.hindL.rotation.x = Math.sin(Math.PI * p) * 0.78;
          b.hindR.rotation.x = Math.sin(Math.PI * p) * 0.78;
          b.frontL.rotation.x = -Math.sin(Math.PI * p) * 0.68;
          b.frontR.rotation.x = -Math.sin(Math.PI * p) * 0.68;
          b.head.rotation.set(Math.sin(Math.PI * 2 * p) * 0.14, 0, 0);
          b.earL.rotation.x = -0.34 - jumpArc * 0.32;
          b.earR.rotation.x = -0.34 - jumpArc * 0.32;
          b.tail.rotation.x = -jumpArc * 0.25;

          if (p >= 1) {
            b.u = (b.hopStartU + b.hopStepU) % 1;
            b.hopStartU = b.u;
            b.hopsLeft--;
            b.phaseTime = 0;
            if (b.hopsLeft <= 0) {
              b.phase = 'pause';
              b.pauseDur = 1.35 + Math.random() * 1.15;
              b.lookDir = Math.random() < 0.5 ? 1 : -1;
            }
          }
        } else {
          // Curious sitting/sniffing pause: gentle breathing, head glance, rapid nose wiggle & ear perk!
          const t = b.phaseTime;
          const settle = Math.min(1, t / 0.25);
          b.root.position.y = 0;
          b.body.position.y = (26 + Math.sin(st.time * 3.8) * 0.8) * bsc;
          b.body.rotation.x = -0.06 * settle; // Slight alert seated posture
          b.hindL.rotation.x = 0;
          b.hindR.rotation.x = 0;
          b.frontL.rotation.x = 0;
          b.frontR.rotation.x = 0;

          const glance = Math.sin(Math.min(1, t / b.pauseDur) * Math.PI) * Math.sin(t * 2.4) * 0.34 * b.lookDir;
          b.head.rotation.set(-0.08 * settle + Math.sin(t * 7.5) * 0.04, glance, glance * 0.22);
          // Rapid cute bunny nose twitch!
          b.nose.position.y = (5.2 + Math.sin(st.time * 18) * 0.65) * bsc;
          b.earL.rotation.x = -0.22 + Math.sin(t * 3.2) * 0.08;
          b.earR.rotation.x = -0.26 - Math.sin(t * 2.7) * 0.10;
          b.tail.rotation.x = Math.sin(st.time * 5) * 0.06;

          if (b.phaseTime >= b.pauseDur) {
            b.phase = 'hop';
            b.phaseTime = 0;
            b.hopStartU = b.u;
            b.hopsLeft = 2 + Math.floor(Math.random() * 3); // 2 to 4 hops per stroll burst
          }
        }
      } else if (st.type === 'stpatricks') {
        // Gently drifting emerald shamrocks across the 3D viewport
        const cPos = st.cloverGeo.attributes.position.array;
        const cn = st.cloverMeta.length;
        for (let i = 0; i < cn; i++) {
          const m = st.cloverMeta[i];
          const k = i * 3;
          cPos[k]     += Math.sin(st.time * m.swayFreq + m.phase) * m.swayAmp * dt;
          cPos[k + 1] -= m.vy * dt;
          cPos[k + 2] += Math.cos(st.time * m.swayFreq * 0.75 + m.phase) * (m.swayAmp * 0.7) * dt;
          if (cPos[k + 1] < -10) {
            cPos[k]     = (Math.random() - 0.5) * st.spanX;
            cPos[k + 1] = st.maxY;
            cPos[k + 2] = (Math.random() - 0.5) * st.spanZ;
          }
        }
        st.cloverGeo.attributes.position.needsUpdate = true;

        // Rising golden luck sparkles shimmering out of the Pot of Gold!
        const gPos = st.gSparkGeo.attributes.position.array;
        const gCol = st.gSparkGeo.attributes.color.array;
        const sc = st.sc;
        for (let i = 0; i < st.gSparks.length; i++) {
          const gs = st.gSparks[i];
          gs.y += gs.vy * dt;
          gs.x += Math.sin(st.time * 2.4 + gs.phase) * 18 * sc * dt;
          gs.z += Math.cos(st.time * 2.1 + gs.phase) * 18 * sc * dt;
          if (gs.y > 105 * sc + gs.maxH) {
            const ang = Math.random() * Math.PI * 2;
            const rad = Math.random() * 52 * sc;
            gs.x = Math.cos(ang) * rad;
            gs.y = 105 * sc;
            gs.z = Math.sin(ang) * rad;
          }
          const k = i * 3;
          gPos[k] = gs.x; gPos[k + 1] = gs.y; gPos[k + 2] = gs.z;
          const u = Math.min(1, Math.max(0, (gs.y - 105 * sc) / gs.maxH));
          const fade = Math.sin(u * Math.PI) * (0.75 + 0.25 * Math.sin(st.time * 12 + gs.phase));
          gCol[k] = fade;
          gCol[k + 1] = fade * 0.88;
          gCol[k + 2] = fade * 0.28;
        }
        st.gSparkGeo.attributes.position.needsUpdate = true;
        st.gSparkGeo.attributes.color.needsUpdate = true;
        if (st.goldLight) {
          st.goldLight.intensity = 1.15 + 0.25 * Math.sin(st.time * 4.5);
        }
      }
    }

    _rebuildDimensions() {
      this._disposeGroup(this.dimsGroup);
      if (!this.model) return;

      const { L, W, H, enableLegs, tableWorkHeight } = this.model.dims;
      const baseY = enableLegs ? (tableWorkHeight - H) : 0;
      const topY = baseY + H;
      const unit = this.model.cfg.unit || 'mm';
      const uLbl = global.WTG.I18N.unitLabel(unit);
      const fmt = (v) => global.WTG.I18N.fmtDim(v, unit);

      const lineMat = new THREE.LineBasicMaterial({ color: this.isDark ? 0x9c885e : 0x2d544c });
      const off = Math.max(90, Math.min(200, Math.max(L, W) * 0.08));
      const tick = off * 0.22;
      const sprScale = Math.max(180, Math.min(420, Math.max(L, W) * 0.14));

      const addDimLine = (p1, p2, ext1, ext2, labelText, labelOffset) => {
        const pts = [
          p1, p2,
          ext1, p1,
          ext2, p2,
        ];
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const segs = new THREE.LineSegments(geo, lineMat);
        this.dimsGroup.add(segs);

        const sprite = makeLabelSprite(labelText, this.isDark);
        sprite.position.copy(p1).add(p2).multiplyScalar(0.5).add(labelOffset);
        sprite.scale.set(sprScale, sprScale * (84 / 320), 1);
        this.dimsGroup.add(sprite);
      };

      // Length (L) along front edge (+Z)
      addDimLine(
        new THREE.Vector3(-L / 2, baseY + 4, W / 2 + off),
        new THREE.Vector3(L / 2, baseY + 4, W / 2 + off),
        new THREE.Vector3(-L / 2, baseY + 4, W / 2 + tick),
        new THREE.Vector3(L / 2, baseY + 4, W / 2 + tick),
        `${fmt(L)} ${uLbl}`,
        new THREE.Vector3(0, 12, off * 0.45)
      );

      // Width (W) along right edge (+X)
      addDimLine(
        new THREE.Vector3(L / 2 + off, baseY + 4, -W / 2),
        new THREE.Vector3(L / 2 + off, baseY + 4, W / 2),
        new THREE.Vector3(L / 2 + tick, baseY + 4, -W / 2),
        new THREE.Vector3(L / 2 + tick, baseY + 4, W / 2),
        `${fmt(W)} ${uLbl}`,
        new THREE.Vector3(off * 0.65, 12, 0)
      );

      // Skirt Height (H) along front-left corner
      addDimLine(
        new THREE.Vector3(-L / 2 - off * 0.75, baseY, W / 2),
        new THREE.Vector3(-L / 2 - off * 0.75, topY, W / 2),
        new THREE.Vector3(-L / 2 - tick, baseY, W / 2),
        new THREE.Vector3(-L / 2 - tick, topY, W / 2),
        `${fmt(H)} ${uLbl}`,
        new THREE.Vector3(-off * 0.85, 0, 0)
      );

      // Total Working Height (floor y=0 -> topY) when Legs are enabled!
      if (enableLegs) {
        addDimLine(
          new THREE.Vector3(L / 2 + off * 0.85, 0, W / 2),
          new THREE.Vector3(L / 2 + off * 0.85, topY, W / 2),
          new THREE.Vector3(L / 2 + tick, 0, W / 2),
          new THREE.Vector3(L / 2 + tick, topY, W / 2),
          `${fmt(tableWorkHeight)} ${uLbl}`,
          new THREE.Vector3(off * 0.9, 0, 0)
        );
      }

      this.dimsGroup.visible = this.showDimensions;
    }

    _checkHover() {
      const meshes = this.meshItems.filter(it => !it.nonHoverable).map(it => it.mesh);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(meshes, false);

      if (hits.length > 0) {
        const hitItem = hits[0].object.userData.item;
        if (this.hoveredItem !== hitItem) {
          this._clearHover();
          this.hoveredItem = hitItem;
          hitItem.mesh.material = this.matHighlight;
          hitItem.edges.material = this.edgeHighlightMat;
        }
        this.onHoverPart(hitItem.part, this.lastClientPos);
      } else {
        this._clearHover();
      }
    }

    _clearHover() {
      if (this.hoveredItem) {
        this.hoveredItem.mesh.material = this.hoveredItem.baseMat;
        this.hoveredItem.edges.material = this.edgeMat;
        this.hoveredItem = null;
      }
      this.onHoverPart(null, null);
    }

    _animate(ts) {
      requestAnimationFrame((nextTs) => this._animate(nextTs));
      if (!this.isVisible) {
        this._lastAnimTs = ts || 0;
        return;
      }
      const now = ts || performance.now();
      const dt = this._lastAnimTs ? Math.min(0.05, Math.max(0.001, (now - this._lastAnimTs) / 1000)) : 0.016;
      this._lastAnimTs = now;
      if (this._seasonalState) {
        this._updateSeasonalAnimation(dt);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }
  View3D.detectSeasonalTheme = detectSeasonalTheme;

  /**
   * Dedicated lightweight single-tool 3D studio preview (shared across sidebar
   * category tabs and the wide 3D Tool Catalog modal — 1 WebGL context total!).
   */
  class ToolPreview3D {
    constructor(initialContainer) {
      this.container = initialContainer;
      this.isVisible = false;
      this.isDark = true;
      this.targetExplode = 0;
      this.curExplode = 0;
      this.items = [];
      this.lastToolKey = '';

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(34, 1, 2, 8000);
      this.camera.position.set(220, 175, 240);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.outline = 'none';

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.enablePan = false;
      this.controls.minDistance = 60;
      this.controls.maxDistance = 1200;
      this.controls.autoRotate = true;
      this.controls.autoRotateSpeed = 1.25;
      this.controls.addEventListener('start', () => {
        this.controls.autoRotate = false;
      });

      const amb = new THREE.AmbientLight(0xffffff, 0.68);
      this.scene.add(amb);
      const hemi = new THREE.HemisphereLight(0xf6f8fc, 0x1e2b27, 0.52);
      this.scene.add(hemi);
      const key = new THREE.DirectionalLight(0xfff5e4, 0.92);
      key.position.set(260, 420, 310);
      this.scene.add(key);
      const fill = new THREE.DirectionalLight(0xc2e2da, 0.42);
      fill.position.set(-280, 180, -240);
      this.scene.add(fill);

      this.matAccessory = new THREE.MeshStandardMaterial({
        color: 0xc4a464,
        metalness: 0.60,
        roughness: 0.34,
      });
      this.edgeMat = new THREE.LineBasicMaterial({ color: 0x0d1413, transparent: true, opacity: 0.48 });
      this.engraveMat = new THREE.LineBasicMaterial({ color: 0x1a1408, transparent: true, opacity: 0.94 });

      this.toolGroup = new THREE.Group();
      this.scene.add(this.toolGroup);
      this.gridHelper = null;
      this.setTheme(true);

      if (initialContainer) this.attach(initialContainer);

      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.resize());
        if (initialContainer) this._ro.observe(initialContainer);
      }
      window.addEventListener('resize', () => this.resize());
      this._animate();
    }

    attach(containerEl) {
      if (!containerEl) return;
      if (this._ro && this.container && this.container !== containerEl) {
        try { this._ro.unobserve(this.container); } catch (_) {}
      }
      this.container = containerEl;
      if (this.renderer.domElement.parentNode !== containerEl) {
        containerEl.innerHTML = '';
        containerEl.appendChild(this.renderer.domElement);
      }
      if (this._ro) {
        try { this._ro.observe(containerEl); } catch (_) {}
      }
      this.resize();
    }

    resize() {
      if (!this.container) return;
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w < 20 || h < 20) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    }

    setVisible(visible) {
      this.isVisible = !!visible;
      if (this.isVisible) {
        this.resize();
      }
    }

    setTheme(isDark) {
      this.isDark = !!isDark;
      this.scene.background = new THREE.Color(isDark ? 0x0f1715 : 0xf4f1ea);
      if (this.gridHelper) {
        this.scene.remove(this.gridHelper);
        if (this.gridHelper.geometry) this.gridHelper.geometry.dispose();
      }
      this.gridHelper = new THREE.GridHelper(
        500,
        10,
        isDark ? 0x2a3b36 : 0x99aba6,
        isDark ? 0x182320 : 0xdfdace
      );
      this.gridHelper.position.y = -0.5;
      this.scene.add(this.gridHelper);
    }

    setExploded(isExploded) {
      this.targetExplode = isExploded ? 0.85 : 0;
    }

    resetView() {
      this._frameTool(true);
    }

    _disposeToolGroup() {
      while (this.toolGroup.children.length > 0) {
        const ch = this.toolGroup.children[0];
        this.toolGroup.remove(ch);
        ch.traverse(obj => {
          if (obj.geometry) obj.geometry.dispose();
        });
      }
      this.items = [];
    }

    showTool(toolDetail, thickness, preserveCamera) {
      if (!toolDetail || !toolDetail.subParts || !toolDetail.assembly3D) return;
      const t = Math.max(2, Number(thickness) || 8);
      const key = `${toolDetail.id}_${t}_${toolDetail.dimsText || ''}`;
      const sameTool = preserveCamera && this.lastToolKey.startsWith(`${toolDetail.id}_`);
      this.lastToolKey = key;

      this._disposeToolGroup();

      const partById = {};
      const geoCache = {};
      for (const sp of toolDetail.subParts) {
        partById[sp.subId] = sp;
        geoCache[sp.subId] = buildPartGeometry(sp, t, true);
      }

      const rawGroup = new THREE.Group();
      const rawItems = [];

      for (const piece of toolDetail.assembly3D) {
        const sp = partById[piece.subId];
        const geo = geoCache[piece.subId];
        if (!sp || !geo) continue;

        let rotX = 0, rotY = 0;
        if (typeof piece.rotY === 'number') {
          rotX = 0;
          rotY = piece.rotY;
        } else if (piece.orient === 'flat') {
          rotX = -Math.PI / 2;
          rotY = 0;
        } else if (piece.orient === 'wallYZ') {
          rotX = 0;
          rotY = Math.PI / 2;
        }

        const mesh = new THREE.Mesh(geo, this.matAccessory);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.set(rotX, rotY, 0);
        const basePos = new THREE.Vector3(piece.pos[0], piece.pos[2], -piece.pos[1]);
        const expVec = new THREE.Vector3(
          (piece.explode && piece.explode[0]) || 0,
          (piece.explode && piece.explode[2]) || 0,
          -((piece.explode && piece.explode[1]) || 0)
        );
        mesh.position.copy(basePos);

        const edgeGeo = new THREE.EdgesGeometry(geo, 32);
        mesh.add(new THREE.LineSegments(edgeGeo, this.edgeMat));

        if (sp.engrave && sp.engrave.length > 0) {
          const zOff = t / 2 + 0.35;
          const posArr = new Float32Array(sp.engrave.length * 6);
          for (let i = 0; i < sp.engrave.length; i++) {
            const seg = sp.engrave[i];
            const k = i * 6;
            posArr[k]     = seg.x1;
            posArr[k + 1] = seg.y1;
            posArr[k + 2] = zOff;
            posArr[k + 3] = seg.x2;
            posArr[k + 4] = seg.y2;
            posArr[k + 5] = zOff;
          }
          const engGeo = new THREE.BufferGeometry();
          engGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
          mesh.add(new THREE.LineSegments(engGeo, this.engraveMat));
        }

        rawGroup.add(mesh);
        rawItems.push({ mesh, basePos, expVec });
      }

      // Compute exact assembled bounding box and center cleanly on floor y = 0
      rawGroup.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(rawGroup);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);

      const shiftX = -center.x;
      const shiftY = -box.min.y;
      const shiftZ = -center.z;

      for (const it of rawItems) {
        it.basePos.x += shiftX;
        it.basePos.y += shiftY;
        it.basePos.z += shiftZ;
        it.mesh.position.copy(it.basePos);
        this.toolGroup.add(it.mesh);
        this.items.push(it);
      }

      this._toolSize = size;
      this._applyExplode(this.curExplode);
      if (!sameTool) {
        this._frameTool(true);
      }
    }

    _frameTool(enableAutoRotate) {
      const sz = this._toolSize || new THREE.Vector3(150, 60, 150);
      const maxDim = Math.max(sz.x, sz.y, sz.z, 65);
      const targetY = sz.y * 0.45;
      this.controls.target.set(0, targetY, 0);
      const dist = maxDim * 1.65;
      this.camera.position.set(dist * 0.72, targetY + dist * 0.62, dist * 0.78);
      this.controls.minDistance = Math.max(40, maxDim * 0.55);
      this.controls.maxDistance = Math.max(500, maxDim * 5.0);
      if (enableAutoRotate) this.controls.autoRotate = true;
      this.controls.update();
    }

    _applyExplode(f) {
      for (let i = 0; i < this.items.length; i++) {
        const it = this.items[i];
        it.mesh.position.set(
          it.basePos.x + it.expVec.x * f,
          it.basePos.y + it.expVec.y * f,
          it.basePos.z + it.expVec.z * f
        );
      }
    }

    _animate() {
      requestAnimationFrame(() => this._animate());
      if (!this.isVisible) return;
      if (Math.abs(this.curExplode - this.targetExplode) > 0.004) {
        this.curExplode += (this.targetExplode - this.curExplode) * 0.16;
        this._applyExplode(this.curExplode);
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  global.WTG = global.WTG || {};
  global.WTG.View3D = View3D;
  global.WTG.ToolPreview3D = ToolPreview3D;
})(window);
