/* ============================================================================
 * view3d.js — Interactive Three.js 3D Sheet Metal Stairs Viewport
 * Renders exact parametric SolidWorks staircase:
 *   - Folded C-channel left & right stringers with modular 1980 mm split joints
 *     and recessed Tab & Slot weld pockets
 *   - Folded sheet metal treads (top + 50mm front/rear lips + 20mm return lips + tabs)
 *   - Optional wood oak tread inlay or checkered anti-slip tread texture
 *   - Top & bottom mounting plates with Ø13 mm M12 holes & anchor bolts
 *   - Optional architectural steel handrail / railing (left / right / both)
 *   - Floor & upper landing slabs, 3D dimension callouts, exploded view, camera presets
 * ========================================================================== */
(function (global) {
  'use strict';

  const SCALE = 0.001; // 1 mm = 0.001 Three.js world units (meters)

  class StairsView3D {
    constructor(container) {
      this.container = container;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.controls = null;
      this.stairsGroup = null;
      this.envGroup = null;
      this.dimGroup = null;
      this.explodeAmount = 0; // 0..1
      this.wireframe = false;
      this.showDimensions = true;
      this.showSlabs = true;
      this.theme = 'dark';
      this.lastModel = null;
      this.partNodes = []; // for smooth exploded view animation
      this._rafId = null;

      this._init();
    }

    _init() {
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 600;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x0b1211);

      this.camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 80);
      this.camera.position.set(4.8, 3.3, 5.2);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;

      this.container.innerHTML = '';
      this.container.appendChild(this.renderer.domElement);

      this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.07;
      this.controls.maxPolarAngle = Math.PI * 0.495;
      this.controls.minDistance = 0.6;
      this.controls.maxDistance = 24;

      // Studio lighting rig
      this.ambientLight = new THREE.AmbientLight(0xdce8e6, 0.85);
      this.scene.add(this.ambientLight);

      this.hemiLight = new THREE.HemisphereLight(0xfff6e0, 0x203633, 0.85);
      this.scene.add(this.hemiLight);

      this.keyLight = new THREE.DirectionalLight(0xfff7e6, 1.65);
      this.keyLight.position.set(-5, 11, 8);
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 2048;
      this.keyLight.shadow.mapSize.height = 2048;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 28;
      const d = 6;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.bias = -0.0005;
      this.scene.add(this.keyLight);

      this.rimLight = new THREE.DirectionalLight(0x9bd6cc, 0.65);
      this.rimLight.position.set(-7, 5, -6);
      this.scene.add(this.rimLight);

      this.fillLight = new THREE.DirectionalLight(0xd4af37, 0.35);
      this.fillLight.position.set(2, -2, -5);
      this.scene.add(this.fillLight);

      // Groups
      this.envGroup = new THREE.Group();
      this.stairsGroup = new THREE.Group();
      this.dimGroup = new THREE.Group();
      this.scene.add(this.envGroup);
      this.scene.add(this.stairsGroup);
      this.scene.add(this.dimGroup);

      // Floor grid
      this._buildFloorGrid();

      // Resize observer
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);

      this._animate();
    }

    _buildFloorGrid() {
      if (this.gridHelper) this.scene.remove(this.gridHelper);
      if (this.shadowPlane) this.scene.remove(this.shadowPlane);

      const isLight = this.theme === 'light';
      this.gridHelper = new THREE.GridHelper(16, 32, isLight ? 0x8ea09c : 0x2b4541, isLight ? 0xd0d8d5 : 0x162422);
      this.gridHelper.position.y = -0.001;
      this.scene.add(this.gridHelper);

      const spMat = new THREE.ShadowMaterial({ opacity: isLight ? 0.18 : 0.36 });
      this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), spMat);
      this.shadowPlane.rotation.x = -Math.PI / 2;
      this.shadowPlane.receiveShadow = true;
      this.scene.add(this.shadowPlane);
    }

    setTheme(theme) {
      this.theme = theme;
      this.scene.background = new THREE.Color(theme === 'light' ? 0xeeece6 : 0x0b1211);
      this.ambientLight.intensity = theme === 'light' ? 0.72 : 0.55;
      this._buildFloorGrid();
      if (this.lastModel) this.updateModel(this.lastModel, false);
    }

    setExplode(val) {
      this.explodeAmount = val;
      for (const node of this.partNodes) {
        node.obj.position.set(
          node.basePos.x + node.explodeVec.x * val,
          node.basePos.y + node.explodeVec.y * val,
          node.basePos.z + node.explodeVec.z * val
        );
      }
    }

    setWireframe(enabled) {
      this.wireframe = !!enabled;
      this.stairsGroup.traverse(obj => {
        if (obj.isMesh && obj.material && !obj.userData.keepSolid) {
          obj.material.wireframe = this.wireframe;
        }
      });
    }

    setShowDimensions(show) {
      this.showDimensions = !!show;
      this.dimGroup.visible = this.showDimensions;
    }

    setShowSlabs(show) {
      this.showSlabs = !!show;
      this.envGroup.visible = this.showSlabs;
    }

    _disposeGroup(grp) {
      while (grp.children.length > 0) {
        const ch = grp.children[0];
        grp.remove(ch);
        ch.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
            else o.material.dispose();
          }
        });
      }
    }

    _makeCheckeredTexture(baseHex) {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      const col = new THREE.Color(baseHex);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let y = 0; y < 128; y += 32) {
        for (let x = 0; x < 128; x += 32) {
          ctx.save();
          ctx.translate(x + 16, y + 16);
          ctx.rotate(((x + y) / 32) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 3);
      return tex;
    }

    _makeTextSprite(text, bg = '#131c1a', border = '#c4a464', fg = '#f0e2be') {
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 84;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(6, 6, 308, 72, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.font = 'bold 30px Segoe UI, Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 160, 44);

      const tex = new THREE.CanvasTexture(canvas);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.85, 0.22, 1);
      sp.renderOrder = 999;
      return sp;
    }

    /**
     * Build a single folded sheet metal tread mesh group in local coords:
     * X: [0..treadDepth], Y: top surface at 0 (lips go down to -stepFrontLip), Z: [-clearW/2 .. +clearW/2]
     */
    _buildTreadGroup(m, cfg, steelMat, treadTopMat, tabMat, woodMat) {
      const grp = new THREE.Group();
      const g = m.treadDepth * SCALE;
      const w = m.clearWidth * SCALE;
      const t = m.thickness * SCALE;
      const lipH = m.stepFrontLip * SCALE;
      const retL = m.stepReturnLip * SCALE;
      const tabD = m.tabDepth * SCALE;
      const tabL = m.tabLength * SCALE;

      // Top tread plate
      const topMesh = new THREE.Mesh(new THREE.BoxGeometry(g, t, w), treadTopMat);
      topMesh.position.set(g / 2, -t / 2, 0);
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;
      grp.add(topMesh);

      // Front vertical lip (50 mm)
      const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(t, lipH - t, w), steelMat);
      frontMesh.position.set(t / 2, -t - (lipH - t) / 2, 0);
      frontMesh.castShadow = true;
      grp.add(frontMesh);

      // Rear vertical lip (50 mm)
      const rearMesh = new THREE.Mesh(new THREE.BoxGeometry(t, lipH - t, w), steelMat);
      rearMesh.position.set(g - t / 2, -t - (lipH - t) / 2, 0);
      rearMesh.castShadow = true;
      grp.add(rearMesh);

      // Front lower return flange (20 mm)
      const retF = new THREE.Mesh(new THREE.BoxGeometry(retL, t, w - 0.004), steelMat);
      retF.position.set(retL / 2, -lipH + t / 2, 0);
      grp.add(retF);

      // Rear lower return flange (20 mm)
      const retR = new THREE.Mesh(new THREE.BoxGeometry(retL, t, w - 0.004), steelMat);
      retR.position.set(g - retL / 2, -lipH + t / 2, 0);
      grp.add(retR);

      // Tab & Slot protruding tabs on both left (-Z) and right (+Z) sides!
      const nTabs = m.tabCount;
      const off = m.tabEdgeOffset * SCALE;
      const tabXs = [];
      if (nTabs === 1) {
        tabXs.push(g / 2);
      } else {
        const startX = off + tabL / 2;
        const endX = g - off - tabL / 2;
        for (let k = 0; k < nTabs; k++) {
          tabXs.push(startX + (k / (nTabs - 1)) * (endX - startX));
        }
      }
      for (const tx of tabXs) {
        const leftTab = new THREE.Mesh(new THREE.BoxGeometry(tabL, t, tabD), tabMat);
        leftTab.position.set(tx, -t / 2, -(w / 2 + tabD / 2));
        grp.add(leftTab);

        const rightTab = new THREE.Mesh(new THREE.BoxGeometry(tabL, t, tabD), tabMat);
        rightTab.position.set(tx, -t / 2, (w / 2 + tabD / 2));
        grp.add(rightTab);
      }

      // Optional oak wood inlay on top of steel tread
      if (cfg.treadSurface === 'wood_inlay' && woodMat) {
        const woodH = 0.028;
        const woodMesh = new THREE.Mesh(new THREE.BoxGeometry(g - 0.006, woodH, w - 0.006), woodMat);
        woodMesh.position.set(g / 2, woodH / 2 + 0.001, 0);
        woodMesh.castShadow = true;
        woodMesh.receiveShadow = true;
        grp.add(woodMesh);
      }

      return grp;
    }

    /**
     * Build one modular C-channel stringer segment along the staircase slope.
     */
    _buildStringerSegment(s0, s1, side, m, steelMat, seamMat, slotMat) {
      const grp = new THREE.Group();
      const len = (s1 - s0) * SCALE;
      const webH = m.stringerHeight * SCALE;
      const flW = m.stringerFlange * SCALE;
      const t = m.thickness * SCALE;
      const halfW = (m.totalWidth / 2) * SCALE;
      const zSign = side === 'L' ? -1 : 1; // Left at -W/2, Right at +W/2

      // Outer web sits at z = zSign * (halfW - t/2), flanges extend INWARD toward staircase center!
      const webZ = zSign * (halfW - t / 2);
      const flangeZ = zSign * (halfW - flW / 2);

      // Web plate
      const web = new THREE.Mesh(new THREE.BoxGeometry(len - 0.002, webH, t), steelMat);
      web.position.set(len / 2, 0, webZ);
      web.castShadow = true;
      web.receiveShadow = true;
      grp.add(web);

      // Top inward flange (80 mm)
      const topFl = new THREE.Mesh(new THREE.BoxGeometry(len - 0.002, t, flW), steelMat);
      topFl.position.set(len / 2, webH / 2 - t / 2, flangeZ);
      topFl.castShadow = true;
      grp.add(topFl);

      // Bottom inward flange (80 mm)
      const botFl = new THREE.Mesh(new THREE.BoxGeometry(len - 0.002, t, flW), steelMat);
      botFl.position.set(len / 2, -webH / 2 + t / 2, flangeZ);
      botFl.castShadow = true;
      grp.add(botFl);

      // Highlight modular split seam line on outer face (brass accent line)
      if (s0 > 1) {
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.004, webH + 0.004, 0.004), seamMat);
        seam.position.set(0.001, 0, zSign * (halfW + 0.001));
        grp.add(seam);
      }

      // Draw recessed Tab & Slot visual markers on the outer stringer face for each tread in this segment
      const alpha = m.angleRad;
      const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
      const tabL = (m.tabLength + 2 * m.tabClearance) * SCALE;
      const slotH = (m.thickness + 2 * m.tabClearance) * SCALE;
      const gMm = m.treadDepth;
      const hMm = m.riserHeight;
      const offMm = m.tabEdgeOffset;
      const nTabs = m.tabCount;

      for (let i = 1; i <= m.visibleTreads; i++) {
        const sCenter = ((i - 0.5) * gMm) * cosA + (i * hMm) * sinA;
        if (sCenter < s0 - 120 || sCenter > s1 + 120) continue;
        // Center n offset relative to pitch line
        const halfG = gMm / 2;
        for (let k = 0; k < nTabs; k++) {
          const u = nTabs === 1
            ? 0
            : (-halfG + offMm + m.tabLength / 2) + (k / (nTabs - 1)) * (gMm - 2 * offMm - m.tabLength);
          const sx = sCenter + u * cosA;
          const localX = (sx - s0) * SCALE;
          if (localX > 0.015 && localX < len - 0.015) {
            const ny = (-u * sinA) * SCALE;
            const slot = new THREE.Mesh(new THREE.BoxGeometry(tabL, slotH, 0.0025), slotMat);
            slot.position.set(localX, ny, zSign * (halfW + 0.001));
            slot.rotation.z = -alpha;
            grp.add(slot);
          }
        }
      }

      return grp;
    }

    _buildMountingPlates(m, plateMat, boltMat) {
      const group = new THREE.Group();
      const t = m.thickness * SCALE;
      const flW = m.stringerFlange * SCALE;
      const halfW = (m.totalWidth / 2) * SCALE;
      const L = m.totalRun * SCALE;
      const H = m.totalHeight * SCALE;
      const topH = Math.max(0.18, ((m.stringerHeight / Math.cos(m.angleRad)) * 0.688) * SCALE);
      const d12 = Math.max(0.06, (m.riserHeight - 50) * SCALE);

      // Left & Right top mounting plates (Convert-Solid8 & 9)
      for (const zSign of [-1, 1]) {
        const pGrp = new THREE.Group();
        const plate = new THREE.Mesh(new THREE.BoxGeometry(t, topH, flW), plateMat);
        plate.castShadow = true;
        pGrp.add(plate);

        // 4x M12 anchor bolts (Ø13 holes)
        const boltGeo = new THREE.CylinderGeometry(0.0065, 0.0065, t + 0.018, 12);
        boltGeo.rotateZ(Math.PI / 2);
        const y1 = topH / 2 - 0.03;
        const y2 = Math.max(-topH / 2 + 0.03, y1 - d12);
        for (const bz of [-flW / 2 + 0.025, flW / 2 - 0.025]) {
          for (const by of [y1, y2]) {
            const bolt = new THREE.Mesh(boltGeo, boltMat);
            bolt.position.set(0.006, by, bz);
            pGrp.add(bolt);
          }
        }

        const basePos = new THREE.Vector3(L + t / 2, H - topH / 2, zSign * (halfW - flW / 2));
        pGrp.position.copy(basePos);
        group.add(pGrp);
        this.partNodes.push({
          obj: pGrp,
          basePos: basePos.clone(),
          explodeVec: new THREE.Vector3(0.28, 0.08, zSign * 0.16),
        });
      }

      // Left & Right bottom floor anchor plates (Sketch141)
      const botL = Math.max(0.18, m.treadDepth * 0.95 * SCALE);
      for (const zSign of [-1, 1]) {
        const bGrp = new THREE.Group();
        const plate = new THREE.Mesh(new THREE.BoxGeometry(botL, t, flW), plateMat);
        plate.castShadow = true;
        bGrp.add(plate);

        const boltGeo = new THREE.CylinderGeometry(0.0065, 0.0065, t + 0.018, 12);
        for (const bx of [-botL / 2 + 0.035, botL / 2 - 0.035]) {
          const bolt = new THREE.Mesh(boltGeo, boltMat);
          bolt.position.set(bx, 0.006, 0);
          bGrp.add(bolt);
        }

        const basePos = new THREE.Vector3(botL / 2, t / 2, zSign * (halfW - flW / 2));
        bGrp.position.copy(basePos);
        group.add(bGrp);
        this.partNodes.push({
          obj: bGrp,
          basePos: basePos.clone(),
          explodeVec: new THREE.Vector3(-0.22, -0.1, zSign * 0.16),
        });
      }

      return group;
    }

    _buildRailing(m, cfg, railMat) {
      if (cfg.railing === 'none') return null;
      const grp = new THREE.Group();
      const sides = cfg.railing === 'both' ? [-1, 1] : (cfg.railing === 'left' ? [-1] : [1]);
      const halfW = (m.totalWidth / 2) * SCALE;
      const L = m.totalRun * SCALE;
      const H = m.totalHeight * SCALE;
      const slopeLen = m.slopeLength * SCALE;
      const postH = 0.96; // 960 mm architectural rail height

      for (const zSign of sides) {
        const rGrp = new THREE.Group();
        const rz = zSign * (halfW + 0.022);

        // Posts evenly spaced (~every 900 mm along run)
        const nPosts = Math.max(3, Math.round(L / 0.95) + 1);
        const postGeo = new THREE.BoxGeometry(0.04, postH, 0.014);
        for (let i = 0; i < nPosts; i++) {
          const frac = i / (nPosts - 1);
          const px = frac * L;
          const py = frac * H;
          const post = new THREE.Mesh(postGeo, railMat);
          post.position.set(px, py + postH / 2, rz);
          post.castShadow = true;
          rGrp.add(post);
        }

        // Top handrail (40×20 mm steel bar)
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.1, 0.032, 0.044), railMat);
        topRail.position.set(L / 2, H / 2 + postH, rz);
        topRail.rotation.z = m.angleRad;
        topRail.castShadow = true;
        rGrp.add(topRail);

        // 3 stainless/steel mid infill rods
        for (const fracH of [0.35, 0.57, 0.78]) {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, slopeLen, 10), railMat);
          rod.rotation.z = m.angleRad - Math.PI / 2;
          rod.position.set(L / 2, H / 2 + postH * fracH, rz);
          rGrp.add(rod);
        }

        grp.add(rGrp);
        this.partNodes.push({
          obj: rGrp,
          basePos: new THREE.Vector3(0, 0, 0),
          explodeVec: new THREE.Vector3(0, 0.35, zSign * 0.42),
        });
      }
      return grp;
    }

    _buildSlabsAndDims(m) {
      this._disposeGroup(this.envGroup);
      this._disposeGroup(this.dimGroup);

      const L = m.totalRun * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;
      const isLight = this.theme === 'light';

      // Architectural upper floor slab (shows landing level H cleanly)
      const slabMat = new THREE.MeshStandardMaterial({
        color: isLight ? 0xcfd6d3 : 0x1a2a28,
        roughness: 0.75,
        metalness: 0.1,
        transparent: true,
        opacity: 0.65,
      });
      const upperSlab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, W + 0.9), slabMat);
      upperSlab.position.set(L + 0.7 + m.thickness * SCALE, H - 0.11, 0);
      upperSlab.receiveShadow = true;
      this.envGroup.add(upperSlab);

      const edgeMat = new THREE.LineBasicMaterial({ color: 0xc4a464, transparent: true, opacity: 0.45 });
      const upperEdges = new THREE.LineSegments(new THREE.EdgesGeometry(upperSlab.geometry), edgeMat);
      upperEdges.position.copy(upperSlab.position);
      this.envGroup.add(upperEdges);

      // Dimension lines (H, L, W)
      const dimMat = new THREE.LineBasicMaterial({ color: isLight ? 0x997634 : 0xd6bc86 });
      const addDimLine = (p1, p2, labelText) => {
        const g = new THREE.BufferGeometry().setFromPoints([p1, p2]);
        this.dimGroup.add(new THREE.Line(g, dimMat));
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const sp = this._makeTextSprite(
          labelText,
          isLight ? '#ffffff' : '#131c1a',
          isLight ? '#a68546' : '#c4a464',
          isLight ? '#162421' : '#f3d98b'
        );
        sp.position.copy(mid);
        this.dimGroup.add(sp);
      };

      const zOff = W / 2 + 0.38;
      // Height H
      addDimLine(new THREE.Vector3(L + 0.25, 0, zOff), new THREE.Vector3(L + 0.25, H, zOff), `H = ${m.totalHeight} mm`);
      // Run L
      addDimLine(new THREE.Vector3(0, 0.04, zOff + 0.15), new THREE.Vector3(L, 0.04, zOff + 0.15), `L = ${m.totalRun} mm`);
      // Width W
      addDimLine(new THREE.Vector3(-0.3, 0.04, -W / 2), new THREE.Vector3(-0.3, 0.04, W / 2), `W = ${m.totalWidth} mm`);

      this.envGroup.visible = this.showSlabs;
      this.dimGroup.visible = this.showDimensions;
    }

    updateModel(model, resetCamera = false) {
      this.lastModel = model;
      this._disposeGroup(this.stairsGroup);
      this.partNodes = [];

      const m = model.metrics;
      const cfg = model.cfg;
      const fin = model.finishInfo;

      const steelMat = new THREE.MeshStandardMaterial({
        color: fin.color,
        metalness: fin.metalness,
        roughness: fin.roughness,
        wireframe: this.wireframe,
      });

      const edgeLineMat = new THREE.LineBasicMaterial({
        color: this.theme === 'light' ? 0x162421 : 0x8ea8a3,
        transparent: true,
        opacity: 0.28,
      });

      const treadTopMat = cfg.treadSurface === 'checkered'
        ? new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this._makeCheckeredTexture(fin.color),
            metalness: Math.min(0.85, fin.metalness + 0.1),
            roughness: Math.max(0.25, fin.roughness - 0.08),
            wireframe: this.wireframe,
          })
        : steelMat;

      const tabMat = new THREE.MeshStandardMaterial({
        color: 0xc4a464, // Brushed brass highlight for Tab & Slot visibility!
        metalness: 0.72,
        roughness: 0.3,
        wireframe: this.wireframe,
      });

      const seamMat = new THREE.MeshBasicMaterial({ color: 0xe5c870 });
      const slotMat = new THREE.MeshBasicMaterial({ color: 0xd4af37 });
      const boltMat = new THREE.MeshStandardMaterial({ color: 0xd8dee4, metalness: 0.88, roughness: 0.22 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0xa67444, metalness: 0.05, roughness: 0.62 });
      const railMat = new THREE.MeshStandardMaterial({
        color: cfg.finish === 'ral9003' ? 0x2a2f33 : fin.color,
        metalness: 0.55,
        roughness: 0.35,
      });

      // Center stairs horizontally in scene: shift root group by (-L/2, 0, 0)
      const L = m.totalRun * SCALE;
      const H = m.totalHeight * SCALE;
      const root = new THREE.Group();
      root.position.set(-L / 2, 0, 0);

      // 1. Folded Sheet Metal Treads
      const g = m.treadDepth * SCALE;
      const h = m.riserHeight * SCALE;
      for (let i = 1; i <= m.visibleTreads; i++) {
        const tread = this._buildTreadGroup(m, cfg, steelMat, treadTopMat, tabMat, woodMat);
        const basePos = new THREE.Vector3((i - 1) * g, i * h, 0);
        tread.position.copy(basePos);
        root.add(tread);
        this.partNodes.push({
          obj: tread,
          basePos: basePos.clone(),
          explodeVec: new THREE.Vector3(0, 0.18 + (i / m.visibleTreads) * 0.22, 0),
        });
      }

      // 2. Modular C-Channel Stringer Segments (Left & Right)
      const bounds = model.segBounds;
      const alpha = m.angleRad;
      const cosA = Math.cos(alpha), sinA = Math.sin(alpha);
      // Offset pitch line slightly down so all treads sit comfortably inside the 300 mm web
      const pitchShiftY = (h * 0.32);

      for (const side of ['L', 'R']) {
        const zSign = side === 'L' ? -1 : 1;
        for (let si = 0; si < bounds.length - 1; si++) {
          const s0 = bounds[si], s1 = bounds[si + 1];
          const seg = this._buildStringerSegment(s0, s1, side, m, steelMat, seamMat, slotMat);
          const basePos = new THREE.Vector3((s0 * SCALE) * cosA, (s0 * SCALE) * sinA + pitchShiftY, 0);
          seg.position.copy(basePos);
          seg.rotation.z = alpha;
          root.add(seg);

          const segSpread = (si - (bounds.length - 2) / 2) * 0.22;
          this.partNodes.push({
            obj: seg,
            basePos: basePos.clone(),
            explodeVec: new THREE.Vector3(segSpread * cosA, segSpread * sinA, zSign * 0.36),
          });
        }
      }

      // 3. Top & Bottom Mounting Plates
      root.add(this._buildMountingPlates(m, steelMat, boltMat));

      // 4. Optional Railing
      const railGrp = this._buildRailing(m, cfg, railMat);
      if (railGrp) root.add(railGrp);

      this.stairsGroup.add(root);

      // Subtle architectural CAD edge highlights on folded sheet metal parts
      root.traverse(obj => {
        if (obj.isMesh && obj.geometry && obj.geometry.type === 'BoxGeometry' && obj.material === steelMat) {
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(obj.geometry), edgeLineMat);
          obj.add(edges);
        }
      });

      // Slabs & Dims also centered by (-L/2, 0, 0)
      this._buildSlabsAndDims(m);
      this.envGroup.position.set(-L / 2, 0, 0);
      this.dimGroup.position.set(-L / 2, 0, 0);

      // Re-apply current explode value
      if (this.explodeAmount > 0) this.setExplode(this.explodeAmount);

      if (resetCamera) {
        this.setCameraPreset('iso');
      }
    }

    setCameraPreset(preset) {
      if (!this.lastModel) return;
      const m = this.lastModel.metrics;
      const L = m.totalRun * SCALE;
      const H = m.totalHeight * SCALE;
      const W = m.totalWidth * SCALE;
      const span = Math.max(L, H, 2.5);
      const target = new THREE.Vector3(0, H * 0.48, 0);

      if (preset === 'iso') {
        this.camera.position.set(-span * 0.78, H * 1.05 + 1.05, span * 0.92);
      } else if (preset === 'side') {
        this.camera.position.set(0, H * 0.5, span * 1.45);
      } else if (preset === 'front') {
        this.camera.position.set(-span * 1.35, H * 0.55, 0.01);
      } else if (preset === 'top') {
        this.camera.position.set(0, span * 1.55, 0.01);
      } else if (preset === 'detail') {
        // Zoom directly onto mid-flight Tab & Slot connection!
        target.set(0, H * 0.52, W * 0.45);
        this.camera.position.set(0.75, H * 0.62, W * 0.5 + 1.15);
      }

      this.controls.target.copy(target);
      this.controls.update();
    }

    resize() {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (w < 10 || h < 10) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }

    _animate() {
      this._rafId = requestAnimationFrame(() => this._animate());
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  }

  global.SMS = global.SMS || {};
  global.SMS.View3D = StairsView3D;
})(window);
