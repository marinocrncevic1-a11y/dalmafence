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
      this.scene.add(this.assemblyGroup);
      this.scene.add(this.dimsGroup);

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
      if (this.model) this._rebuildDimensions();
    }

    setExploded(val) {
      this.exploded = Math.max(0, Math.min(100, Number(val) || 0));
      this._applyExplodedPositions();
    }

    setShowDimensions(flag) {
      this.showDimensions = !!flag;
      this.dimsGroup.visible = this.showDimensions;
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

    _animate() {
      requestAnimationFrame(() => this._animate());
      if (!this.isVisible) return;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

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
