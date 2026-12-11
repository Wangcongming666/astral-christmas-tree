import * as THREE from 'three';

const TREE_BASE_Y = -4.2;
const TREE_HEIGHT = 9.9;
const STAR_APEX_Y = TREE_BASE_Y + TREE_HEIGHT + 0.42;

/**
 * Full-Rigged Animated 3D Couture Santa Claus Spiraling Upward Around the Forming Tree
 * - Multi-joint skeleton: pelvis/hips, articulated swinging legs & boots, twisting torso,
 *   2-joint shoulder+elbow right conducting arm, expressive counter-balancing left arm,
 *   tracking head, bouncing beard, swinging gift sack, and springy lagging hat tail!
 * - Pure 3D GPU Particle Magic Stream & Levitation Trail.
 */
export class SantaConjurer {
  constructor(scene, spawnFXParticle, pixelRatio = 1) {
    this.scene = scene;
    this.spawnFXParticle = spawnFXParticle;
    this.pixelRatio = pixelRatio;

    this.root = new THREE.Group();
    this.root.position.set(-4.6, TREE_BASE_Y, 1.8);
    this.scene.add(this.root);

    // Master character rig pivot (handles banking, pitch & vertical buoyancy)
    this.santaBody = new THREE.Group();
    this.root.add(this.santaBody);

    this.wandTipLocal = new THREE.Vector3(0, 1.14, 0);
    this.wandTipWorld = new THREE.Vector3();
    this.lastSparkTime = 0;
    this.lastTrailTime = 0;

    this.buildSantaRig();
    this.buildParticleMagicStream();
  }

  buildSantaRig() {
    // Calibrated matte/velvet PBR materials (below 0.55 bloom threshold so face & details stay crisp)
    const velvetRedMat = new THREE.MeshPhysicalMaterial({
      color: '#9e1122',
      emissive: '#3b080e',
      emissiveIntensity: 0.08,
      roughness: 0.78,
      metalness: 0.04,
      sheen: 0.7,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#e11d48'),
      envMapIntensity: 0.55,
    });

    const pantsRedMat = new THREE.MeshStandardMaterial({
      color: '#7f0e1c',
      roughness: 0.85,
      envMapIntensity: 0.4,
    });

    const furWhiteMat = new THREE.MeshStandardMaterial({
      color: '#bab2a4',
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.4,
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: '#cc9b7e',
      roughness: 0.65,
      metalness: 0.0,
      envMapIntensity: 0.42,
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: '#d46a6a',
      roughness: 0.68,
      envMapIntensity: 0.35,
    });

    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: '#18181b',
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.65,
    });

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d08a',
      emissive: '#b45309',
      emissiveIntensity: 0.22,
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
    });

    const eyeMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.12,
      metalness: 0.1,
    });

    const sackMat = new THREE.MeshPhysicalMaterial({
      color: '#6b1220',
      roughness: 0.8,
      sheen: 0.6,
      sheenColor: new THREE.Color('#9f1239'),
    });

    // =========================================================================
    // 1. PELVIS & ARTICULATED SWINGING LEGS (Hip + Knee-angled Boots!)
    // =========================================================================
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.set(0, 0.56, 0);
    this.santaBody.add(this.pelvisGroup);

    const buildLeg = (sideX) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(sideX, 0, 0);

      // Upper trouser leg
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.135, 0.34, 14), pantsRedMat);
      thigh.position.y = -0.14;
      hipPivot.add(thigh);

      // Knee joint -> Fur cuff + Boot + Rounded Toe
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.28, 0);
      hipPivot.add(kneePivot);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.046, 10, 20), furWhiteMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.03;

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.155, 0.3, 14), leatherMat);
      bootShaft.position.y = -0.13;

      const footGeo = new THREE.SphereGeometry(0.155, 14, 14);
      footGeo.scale(1.0, 0.62, 1.42);
      const foot = new THREE.Mesh(footGeo, leatherMat);
      foot.position.set(0, -0.26, 0.09);

      kneePivot.add(cuff, bootShaft, foot);
      this.pelvisGroup.add(hipPivot);
      return { hip: hipPivot, knee: kneePivot };
    };

    this.leftLeg = buildLeg(-0.22);
    this.rightLeg = buildLeg(0.22);

    // =========================================================================
    // 2. ARTICULATED TORSO & BELL COAT (Twists, leans & breathes jovially!)
    // =========================================================================
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.58, 0);
    this.santaBody.add(this.torsoGroup);

    // Coat coordinates relative to torsoGroup (y=0 at hip)
    const coatPts = [
      new THREE.Vector2(0.01, -0.22),
      new THREE.Vector2(0.66, -0.2),
      new THREE.Vector2(0.62, 0.04),
      new THREE.Vector2(0.58, 0.37),
      new THREE.Vector2(0.56, 0.7),
      new THREE.Vector2(0.46, 0.98),
      new THREE.Vector2(0.32, 1.14),
      new THREE.Vector2(0.01, 1.16),
    ];
    const coat = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 32), velvetRedMat);
    const coatUnderside = new THREE.Mesh(new THREE.CircleGeometry(0.63, 24), pantsRedMat);
    coatUnderside.rotation.x = Math.PI / 2;
    coatUnderside.position.y = -0.2;

    const hemFur = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.085, 14, 36), furWhiteMat);
    hemFur.rotation.x = Math.PI / 2;
    hemFur.position.y = -0.17;

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.24, 0.12), furWhiteMat);
    placket.position.set(0, 0.46, 0.52);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.59, 0.605, 0.14, 32), leatherMat);
    belt.position.y = 0.36;
    const buckleFrame = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 4), goldMat);
    buckleFrame.rotation.z = Math.PI / 4;
    buckleFrame.position.set(0, 0.36, 0.6);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.105, 14, 28), furWhiteMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.08;

    this.torsoGroup.add(coat, coatUnderside, hemFur, placket, belt, buckleFrame, collar);

    // Swinging Velvet Gift Sack (secondary motion pivot on back!)
    this.sackPivot = new THREE.Group();
    this.sackPivot.position.set(-0.36, 1.02, -0.24);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), sackMat);
    sack.scale.set(0.92, 1.18, 0.85);
    sack.position.set(-0.08, -0.36, -0.1);
    const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 20), goldMat);
    sackTie.rotation.x = Math.PI / 2;
    sackTie.position.set(-0.02, 0.06, 0.02);
    this.sackPivot.add(sack, sackTie);
    this.torsoGroup.add(this.sackPivot);

    // =========================================================================
    // 3. EXPRESSIVE HEAD + BOUNCING BEARD + SPRINGY HAT TAIL
    // =========================================================================
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.4, 0.02);
    this.torsoGroup.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), skinMat);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 14), cheekMat);
    nose.position.set(0, -0.01, 0.31);
    this.headGroup.add(head, nose);

    [-0.14, 0.14].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), cheekMat);
      cheek.scale.set(1.2, 0.75, 0.6);
      cheek.position.set(cx, -0.03, 0.27);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), eyeMat);
      eye.position.set(cx * 0.76, 0.075, 0.278);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      glint.position.set(cx * 0.76 + 0.01, 0.088, 0.304);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 22), goldMat);
      rim.position.set(cx * 0.78, 0.072, 0.305);

      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), furWhiteMat);
      brow.scale.set(1.85, 0.62, 0.7);
      brow.position.set(cx * 0.8, 0.148, 0.27);
      brow.rotation.z = cx < 0 ? 0.18 : -0.18;

      this.headGroup.add(cheek, eye, glint, rim, brow);
    });

    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.08, 8), goldMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.075, 0.312);
    this.headGroup.add(bridge);

    // Animated Jolly Beard & Curled Mustache
    this.beardGroup = new THREE.Group();
    this.beardGroup.position.set(0, -0.08, 0.14);
    const beardGeo = new THREE.SphereGeometry(0.28, 20, 20);
    beardGeo.scale(1.05, 1.32, 0.82);
    const beardMain = new THREE.Mesh(beardGeo, furWhiteMat);
    beardMain.position.set(0, -0.17, 0);
    const beardTip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), furWhiteMat);
    beardTip.scale.set(1.0, 1.25, 0.8);
    beardTip.position.set(0, -0.44, 0.02);
    this.beardGroup.add(beardMain, beardTip);

    [-0.1, 0.1].forEach((mx) => {
      const stache = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), furWhiteMat);
      stache.scale.set(1.65, 0.72, 0.8);
      stache.position.set(mx, 0.0, 0.155);
      stache.rotation.z = mx < 0 ? 0.28 : -0.28;
      this.beardGroup.add(stache);
    });
    this.headGroup.add(this.beardGroup);

    // Santa Hat + Articulated Swaying Hat Tail & Pom-Pom
    const hatCuff = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.088, 14, 30), furWhiteMat);
    hatCuff.rotation.x = Math.PI / 2;
    hatCuff.position.set(0, 0.21, 0);
    this.headGroup.add(hatCuff);

    this.hatTailPivot = new THREE.Group();
    this.hatTailPivot.position.set(0, 0.24, 0);
    this.headGroup.add(this.hatTailPivot);

    const hatCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.03, 0.24, -0.02),
      new THREE.Vector3(0.2, 0.42, -0.06),
      new THREE.Vector3(0.42, 0.32, -0.08),
      new THREE.Vector3(0.5, 0.1, -0.06),
    ]);
    const hatSegs = 20;
    const hatPts = hatCurve.getPoints(hatSegs);
    for (let i = 0; i < hatSegs; i++) {
      const p0 = hatPts[i];
      const p1 = hatPts[i + 1];
      const t0 = i / hatSegs;
      const t1 = (i + 1) / hatSegs;
      const r0 = THREE.MathUtils.lerp(0.28, 0.035, Math.pow(t0, 0.85));
      const r1 = THREE.MathUtils.lerp(0.28, 0.035, Math.pow(t1, 0.85));
      const segLen = p0.distanceTo(p1);
      const segGeo = new THREE.CylinderGeometry(r1, r0, segLen * 1.15, 16);
      const segMesh = new THREE.Mesh(segGeo, velvetRedMat);
      segMesh.position.copy(p0).add(p1).multiplyScalar(0.5);
      segMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
      this.hatTailPivot.add(segMesh);
    }
    this.hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), furWhiteMat);
    this.hatPom.position.set(0.51, 0.04, -0.06);
    this.hatTailPivot.add(this.hatPom);

    // =========================================================================
    // 4. TWO-JOINT ARTICULATED ARMS (Shoulder + Elbow + Mitten!)
    // =========================================================================
    const upperArmGeo = new THREE.CylinderGeometry(0.108, 0.122, 0.36, 14);
    const foreArmGeo = new THREE.CylinderGeometry(0.118, 0.105, 0.32, 14);
    const shoulderCapGeo = new THREE.SphereGeometry(0.122, 12, 12);

    // --- LEFT ARM (Dynamic counter-balance & double-arm summit cheer!) ---
    this.leftShoulder = new THREE.Group();
    this.leftShoulder.position.set(-0.46, 0.96, 0.04);
    this.torsoGroup.add(this.leftShoulder);

    const lCap = new THREE.Mesh(shoulderCapGeo, velvetRedMat);
    const lUpper = new THREE.Mesh(upperArmGeo, velvetRedMat);
    lUpper.position.set(0, -0.17, 0);
    this.leftShoulder.add(lCap, lUpper);

    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, -0.34, 0);
    this.leftShoulder.add(this.leftElbow);

    const lFore = new THREE.Mesh(foreArmGeo, velvetRedMat);
    lFore.position.set(0, -0.14, 0);
    const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 10, 18), furWhiteMat);
    lCuff.rotation.x = Math.PI / 2;
    lCuff.position.y = -0.28;
    const lMitten = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 14), velvetRedMat);
    lMitten.position.y = -0.36;
    this.leftElbow.add(lFore, lCuff, lMitten);

    // --- RIGHT CONDUCTING ARM (Shoulder + Elbow + Star Magic Staff!) ---
    this.rightShoulder = new THREE.Group();
    this.rightShoulder.position.set(0.46, 0.96, 0.04);
    this.torsoGroup.add(this.rightShoulder);

    const rCap = new THREE.Mesh(shoulderCapGeo, velvetRedMat);
    const rUpper = new THREE.Mesh(upperArmGeo, velvetRedMat);
    rUpper.position.set(0, -0.17, 0);
    this.rightShoulder.add(rCap, rUpper);

    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, -0.34, 0);
    this.rightShoulder.add(this.rightElbow);

    const rFore = new THREE.Mesh(foreArmGeo, velvetRedMat);
    rFore.position.set(0, -0.14, 0);
    const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 10, 18), furWhiteMat);
    rCuff.rotation.x = Math.PI / 2;
    rCuff.position.y = -0.28;
    const rMitten = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), velvetRedMat);
    rMitten.position.y = -0.36;
    this.rightElbow.add(rFore, rCuff, rMitten);

    // Ornate Star Magic Wand gripped in right mitten
    this.wandGroup = new THREE.Group();
    this.wandGroup.position.set(0, -0.36, 0.04);
    this.wandGroup.rotation.set(Math.PI * 0.42, 0, -0.15);
    this.rightElbow.add(this.wandGroup);

    const staffWood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.032, 1.55, 12),
      new THREE.MeshStandardMaterial({ color: '#4a2614', roughness: 0.45, metalness: 0.15 })
    );
    staffWood.position.y = 0.28;
    const staffRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18), goldMat);
    staffRing.rotation.x = Math.PI / 2;
    staffRing.position.y = 0.96;

    this.wandStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.135, 0),
      new THREE.MeshBasicMaterial({ color: '#fff3b0' })
    );
    this.wandStar.position.y = 1.14;
    this.wandRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.011, 8, 32), goldMat);
    this.wandRing.position.y = 1.14;
    this.wandLight = new THREE.PointLight('#ffe082', 1.55, 8, 1.7);
    this.wandLight.position.y = 1.14;

    this.wandGroup.add(staffWood, staffRing, this.wandStar, this.wandRing, this.wandLight);
  }

  buildParticleMagicStream() {
    const COUNT = 360;
    this.streamCount = COUNT;

    this.streamPositions = new Float32Array(COUNT * 3);
    this.streamColors = new Float32Array(COUNT * 3);
    this.streamSizes = new Float32Array(COUNT);
    this.streamAlphas = new Float32Array(COUNT);
    this.streamMeta = [];

    const palette = [
      new THREE.Color('#fffbeb'),
      new THREE.Color('#fde047'),
      new THREE.Color('#fbbf24'),
      new THREE.Color('#6ee7b7'),
      new THREE.Color('#f472b6'),
    ];

    for (let i = 0; i < COUNT; i++) {
      const col = palette[i % 10 === 0 ? 3 : i % 15 === 0 ? 4 : i % 3];
      this.streamColors[i * 3] = col.r;
      this.streamColors[i * 3 + 1] = col.g;
      this.streamColors[i * 3 + 2] = col.b;

      const isVortex = i >= COUNT - 85;
      this.streamSizes[i] = isVortex ? 0.14 + Math.random() * 0.18 : 0.11 + Math.random() * 0.16;
      this.streamAlphas[i] = 0;

      this.streamMeta.push({
        isVortex,
        offset: Math.random(),
        speed: isVortex ? 2.4 + Math.random() * 2.2 : 0.85 + Math.random() * 0.9,
        spiralR: isVortex ? 0.08 + Math.random() * 0.44 : 0.04 + Math.random() * 0.24,
        spiralPhase: Math.random() * Math.PI * 2,
        spiralTurns: 3.0 + Math.random() * 4.0,
      });
    }

    this.streamGeo = new THREE.BufferGeometry();
    this.streamGeo.setAttribute('position', new THREE.BufferAttribute(this.streamPositions, 3));
    this.streamGeo.setAttribute('aColor', new THREE.BufferAttribute(this.streamColors, 3));
    this.streamGeo.setAttribute('aSize', new THREE.BufferAttribute(this.streamSizes, 1));
    this.streamGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.streamAlphas, 1));
    this.streamGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 30);

    this.streamUniforms = {
      uPixelRatio: { value: this.pixelRatio },
    };

    const streamMat = new THREE.ShaderMaterial({
      uniforms: this.streamUniforms,
      vertexShader: /* glsl */ `
        uniform float uPixelRatio;
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(aSize * uPixelRatio * (220.0 / max(1.8, -mvPosition.z)), 0.0, 38.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 28.0);
          float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4) * 0.55;
          float crossX = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 6.5);
          float crossY = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 6.5);
          float star = (crossX + crossY) * 0.45;
          float intensity = core * 1.25 + halo + star;
          vec3 col = vColor * intensity + vec3(1.0) * core * 0.35;
          gl_FragColor = vec4(col, clamp(intensity * vAlpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.streamPoints = new THREE.Points(this.streamGeo, streamMat);
    this.streamPoints.frustumCulled = false;
    this.streamPoints.visible = false;
    this.scene.add(this.streamPoints);

    this.brushLight = new THREE.PointLight('#ffe082', 0, 12, 1.5);
    this.scene.add(this.brushLight);
  }

  setPixelRatio(pr) {
    this.pixelRatio = pr;
    if (this.streamUniforms) {
      this.streamUniforms.uPixelRatio.value = pr;
    }
  }

  updateParticleStream(startPos, endPos, t, opacity) {
    if (opacity <= 0.01) {
      this.streamPoints.visible = false;
      this.brushLight.intensity = 0;
      return;
    }

    this.streamPoints.visible = true;
    this.brushLight.position.copy(endPos);
    this.brushLight.intensity = 4.2 * opacity;

    const mid1 = startPos.clone().lerp(endPos, 0.35);
    mid1.y += 1.05 + Math.sin(t * 4.2) * 0.22;
    const mid2 = startPos.clone().lerp(endPos, 0.72);
    mid2.y += 0.45 + Math.cos(t * 4.8) * 0.18;

    const curve = new THREE.CubicBezierCurve3(startPos, mid1, mid2, endPos);
    const p = new THREE.Vector3();
    const tang = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const sideA = new THREE.Vector3();
    const sideB = new THREE.Vector3();

    for (let i = 0; i < this.streamCount; i++) {
      const m = this.streamMeta[i];
      const i3 = i * 3;

      if (m.isVortex) {
        const ang = t * m.speed * 2.2 + m.spiralPhase;
        const r = m.spiralR * (0.7 + 0.35 * Math.sin(t * 5.0 + m.spiralPhase));
        this.streamPositions[i3] = endPos.x + Math.cos(ang) * r;
        this.streamPositions[i3 + 1] = endPos.y + Math.sin(ang * 1.7 + m.spiralPhase) * r * 0.65;
        this.streamPositions[i3 + 2] = endPos.z + Math.sin(ang) * r;
        const tw = 0.55 + 0.45 * Math.sin(t * 14.0 + m.spiralPhase * 5.0);
        this.streamAlphas[i] = opacity * tw;
      } else {
        const u = (m.offset + t * m.speed * 0.55) % 1.0;
        curve.getPoint(u, p);
        curve.getTangent(u, tang).normalize();

        sideA.crossVectors(tang, up);
        if (sideA.lengthSq() < 0.001) sideA.set(1, 0, 0);
        else sideA.normalize();
        sideB.crossVectors(tang, sideA).normalize();

        const swirlAng = u * m.spiralTurns * Math.PI * 2 - t * 6.0 + m.spiralPhase;
        const envelope = Math.sin(u * Math.PI);
        const r = m.spiralR * (0.28 + 1.15 * envelope);

        this.streamPositions[i3] = p.x + (sideA.x * Math.cos(swirlAng) + sideB.x * Math.sin(swirlAng)) * r;
        this.streamPositions[i3 + 1] = p.y + (sideA.y * Math.cos(swirlAng) + sideB.y * Math.sin(swirlAng)) * r;
        this.streamPositions[i3 + 2] = p.z + (sideA.z * Math.cos(swirlAng) + sideB.z * Math.sin(swirlAng)) * r;

        const tw = 0.55 + 0.45 * Math.sin(t * 16.0 + m.spiralPhase * 4.0);
        this.streamAlphas[i] = opacity * (0.25 + 0.75 * envelope) * tw;
      }
    }

    this.streamGeo.attributes.position.needsUpdate = true;
    this.streamGeo.attributes.aAlpha.needsUpdate = true;

    const now = performance.now();
    if (now - this.lastSparkTime > 20 && this.spawnFXParticle) {
      this.lastSparkTime = now;
      for (let k = 0; k < 3; k++) {
        const sp = k === 0 ? endPos : curve.getPoint(0.15 + Math.random() * 0.85);
        this.spawnFXParticle({
          x: sp.x + (Math.random() - 0.5) * 0.24,
          y: sp.y + (Math.random() - 0.5) * 0.2,
          z: sp.z + (Math.random() - 0.5) * 0.24,
          vx: (Math.random() - 0.5) * 1.4,
          vy: 0.2 + Math.random() * 1.1,
          vz: (Math.random() - 0.5) * 1.4,
          color: new THREE.Color(k === 0 ? '#fffbeb' : k === 1 ? '#fde047' : '#fbbf24'),
          size: 0.14 + Math.random() * 0.15,
          life: 0.65 + Math.random() * 0.5,
          gravity: -0.65,
          drag: 0.94,
          twinkle: 0.9,
        });
      }
    }
  }

  /**
   * Lively Pixar-Style Multi-Joint Character Animation:
   * - Arrival hop & liftoff (0.0..0.8s)
   * - Buoyant soaring spiral flight with sweeping figure-8 wand conducting, alternating leg kicks,
   *   twisting breathing torso, counter-balancing left arm, tracking head & lagging hat/beard/sack (0.8..6.2s)
   * - Triumphant double-arm summit cheer & warm wave to camera (6.2..7.1s)
   * - Joyful pirouette vanish into golden summit stardust (7.1..8.5s)
   */
  update(elapsed, buildProgress, brushWorldPos, t) {
    if (elapsed < 0 || elapsed > 9.0) {
      this.root.visible = false;
      this.streamPoints.visible = false;
      this.brushLight.intensity = 0;
      return;
    }

    this.root.visible = true;

    const bp = THREE.MathUtils.clamp(buildProgress, 0, 1);
    const orbitTurns = 2.65;
    const startAngle = 2.35;
    const orbitAngle = startAngle - bp * Math.PI * 2 * orbitTurns;

    const orbitRadius = THREE.MathUtils.lerp(4.75, 1.9, Math.pow(bp, 0.85));
    const orbitY = THREE.MathUtils.lerp(TREE_BASE_Y - 0.04, STAR_APEX_Y - 0.35, bp);

    const postTime = Math.max(0, elapsed - 6.2);
    const finalAngle = orbitAngle - postTime * 0.42;
    const sx = Math.cos(finalAngle) * orbitRadius;
    const sz = Math.sin(finalAngle) * orbitRadius;

    // Lively buoyant vertical bobbing during flight
    const bob = Math.sin(t * 4.4) * 0.14;
    let sy = orbitY + bob;

    let scale = 1.0;
    let pirouetteSpin = 0;

    if (elapsed < 0.75) {
      // Jolly springy arrival & liftoff anticipation
      const p = elapsed / 0.75;
      scale = 1 - Math.pow(1 - p, 3);
      sy += Math.sin(p * Math.PI) * 0.42;
    } else if (elapsed > 7.0) {
      // Joyful twirling pirouette as Santa dissolves into golden summit stardust!
      const p = Math.min(1, (elapsed - 7.0) / 1.4);
      scale = Math.max(0.001, 1 - p * p);
      sy += p * 1.55;
      pirouetteSpin = p * p * Math.PI * 3.5;

      if (p < 0.94 && this.spawnFXParticle) {
        for (let k = 0; k < 3; k++) {
          this.spawnFXParticle({
            x: sx + (Math.random() - 0.5) * 1.15,
            y: sy + 0.4 + Math.random() * 1.7,
            z: sz + (Math.random() - 0.5) * 1.15,
            vx: (Math.random() - 0.5) * 1.2,
            vy: 1.2 + Math.random() * 1.8,
            vz: (Math.random() - 0.5) * 1.2,
            color: new THREE.Color(k === 0 ? '#ffffff' : k === 1 ? '#fde047' : '#fbbf24'),
            size: 0.16 + Math.random() * 0.16,
            life: 0.95 + Math.random() * 0.55,
            gravity: -0.18,
            drag: 0.965,
            twinkle: 0.95,
          });
        }
      }
    }

    this.root.position.set(sx, sy, sz);
    const heightScale = THREE.MathUtils.lerp(1.06, 0.85, bp);
    this.root.scale.setScalar(scale * heightScale);

    // Orient Santa gracefully toward his painting vortex (or warmly toward front camera during finale wave!)
    const isCasting = elapsed >= 0.75 && elapsed <= 6.25;
    const isCheering = elapsed > 6.25 && elapsed <= 7.45;

    if (isCheering || elapsed > 7.45) {
      // Turn warmly toward the viewer at the summit + celebratory pirouette on vanish!
      this.root.lookAt(0, sy + 0.4, 18);
      this.root.rotation.y += pirouetteSpin;
    } else {
      this.root.lookAt(brushWorldPos.x * 0.65, sy + 0.45, brushWorldPos.z * 0.65);
    }

    // =========================================================================
    // FULL-BODY MULTI-JOINT ANIMATION CHOREOGRAPHY
    // =========================================================================
    const castPhase = t * 4.8; // rhythmic conducting tempo

    if (isCasting) {
      // 1. Dynamic banking lean + buoyant forward flight pitch
      this.santaBody.rotation.z = -0.18 + Math.sin(castPhase * 0.5) * 0.08;
      this.santaBody.rotation.x = 0.16 + Math.sin(castPhase) * 0.06;

      // 2. Torso twists & heaves jovially into every figure-8 wand sweep!
      this.torsoGroup.rotation.y = Math.sin(castPhase) * 0.34;
      this.torsoGroup.rotation.z = Math.cos(castPhase * 0.5) * 0.12;
      this.torsoGroup.rotation.x = 0.06 + Math.sin(castPhase * 2.0) * 0.05;
      const breath = 1.0 + Math.sin(t * 5.2) * 0.032;
      this.torsoGroup.scale.set(breath, 1.0 - (breath - 1.0) * 0.4, breath);

      // 3. Articulated Legs: lively buoyant mid-air kicking & bent knees trailing behind flight!
      const legWave = Math.sin(t * 6.8);
      this.leftLeg.hip.rotation.x = 0.38 + legWave * 0.46;
      this.leftLeg.knee.rotation.x = 0.42 + Math.max(0, -legWave) * 0.55;
      this.leftLeg.hip.rotation.z = -0.12 + Math.cos(t * 3.4) * 0.08;

      this.rightLeg.hip.rotation.x = 0.38 - legWave * 0.46;
      this.rightLeg.knee.rotation.x = 0.42 + Math.max(0, legWave) * 0.55;
      this.rightLeg.hip.rotation.z = 0.12 - Math.cos(t * 3.4) * 0.08;

      // 4. Right Conducting Arm (2-joint shoulder + elbow sweeping big magical figure-8 arcs!)
      const fig8X = Math.sin(castPhase);
      const fig8Y = Math.sin(castPhase * 2.0);
      this.rightShoulder.rotation.x = -1.65 - bp * 0.32 + fig8Y * 0.42;
      this.rightShoulder.rotation.z = 0.52 + fig8X * 0.48;
      this.rightShoulder.rotation.y = fig8X * 0.25;
      this.rightElbow.rotation.x = -0.58 - Math.cos(castPhase) * 0.42;
      this.rightElbow.rotation.z = -0.18 + fig8Y * 0.22;

      // 5. Left Arm: joyful counter-balancing swing & expressive open palm!
      this.leftShoulder.rotation.x = -0.45 - fig8X * 0.48;
      this.leftShoulder.rotation.z = -0.62 - Math.cos(castPhase) * 0.28;
      this.leftElbow.rotation.x = -0.68 - Math.sin(castPhase) * 0.35;

      // 6. Head tracks the magic wand flourish with jolly nods!
      this.headGroup.rotation.y = Math.sin(castPhase) * 0.26;
      this.headGroup.rotation.x = -0.1 - bp * 0.15 + Math.sin(castPhase * 2.0) * 0.1;
      this.headGroup.rotation.z = -Math.sin(castPhase) * 0.12;
    } else if (isCheering) {
      // Triumphant Summit Celebration! Both arms flung high in joy + bouncy kicks + big wave!
      const cheerT = t * 9.5;
      this.santaBody.rotation.z = Math.sin(t * 5.0) * 0.09;
      this.santaBody.rotation.x = -0.06;

      this.torsoGroup.rotation.y = Math.sin(t * 4.5) * 0.22;
      this.torsoGroup.rotation.z = Math.sin(t * 5.0) * 0.08;
      this.torsoGroup.rotation.x = -0.08;
      this.torsoGroup.scale.setScalar(1.0 + Math.sin(t * 8.0) * 0.03);

      // Happy celebratory heel kicks!
      const kick = Math.sin(t * 10.0);
      this.leftLeg.hip.rotation.x = 0.22 + kick * 0.35;
      this.leftLeg.knee.rotation.x = 0.55 + Math.max(0, kick) * 0.4;
      this.rightLeg.hip.rotation.x = 0.22 - kick * 0.35;
      this.rightLeg.knee.rotation.x = 0.55 + Math.max(0, -kick) * 0.4;

      // Right wand arm waving enthusiastically high overhead!
      this.rightShoulder.rotation.x = -2.35;
      this.rightShoulder.rotation.z = 0.65 + Math.sin(cheerT) * 0.42;
      this.rightElbow.rotation.x = -0.35 + Math.cos(cheerT) * 0.32;

      // Left arm ALSO raised high cheering & waving!
      this.leftShoulder.rotation.x = -2.15;
      this.leftShoulder.rotation.z = -0.68 - Math.sin(cheerT + 0.5) * 0.38;
      this.leftElbow.rotation.x = -0.45 - Math.cos(cheerT + 0.5) * 0.28;

      this.headGroup.rotation.y = Math.sin(t * 5.0) * 0.18;
      this.headGroup.rotation.x = -0.08 + Math.sin(t * 9.0) * 0.08;
      this.headGroup.rotation.z = Math.sin(t * 5.0) * 0.12;
    } else {
      // Arrival crouch-to-liftoff pose (0..0.75s) or spinning vanish (>7.45s)
      const prep = Math.sin(t * 6.0);
      this.santaBody.rotation.set(0.05, 0, prep * 0.06);
      this.torsoGroup.rotation.set(0.06, prep * 0.15, 0);
      this.torsoGroup.scale.setScalar(1.0);
      this.leftLeg.hip.rotation.set(0.25, 0, -0.08);
      this.leftLeg.knee.rotation.set(0.35, 0, 0);
      this.rightLeg.hip.rotation.set(-0.15, 0, 0.08);
      this.rightLeg.knee.rotation.set(0.25, 0, 0);
      this.rightShoulder.rotation.set(-1.15 + prep * 0.25, 0, 0.38);
      this.rightElbow.rotation.set(-0.6, 0, 0);
      this.leftShoulder.rotation.set(-0.35, 0, -0.42);
      this.leftElbow.rotation.set(-0.55, 0, 0);
      this.headGroup.rotation.set(-0.05, prep * 0.15, 0);
    }

    // Secondary Follow-Through Physics (lagging spring bounce on Hat Tail, Beard & Gift Sack!)
    this.hatTailPivot.rotation.z = -0.1 + Math.sin(t * 6.4 - 0.6) * 0.24;
    this.hatTailPivot.rotation.x = 0.08 + Math.cos(t * 4.4 - 0.5) * 0.16;
    this.beardGroup.rotation.x = Math.sin(t * 4.4 - 0.35) * 0.1;
    this.beardGroup.rotation.z = Math.cos(t * 4.8 - 0.3) * 0.07;
    this.sackPivot.rotation.z = Math.sin(t * 4.8 - 0.5) * 0.18;
    this.sackPivot.rotation.x = 0.12 + Math.cos(t * 4.4 - 0.4) * 0.12;

    // Spin wand star finial & ring
    this.wandStar.rotation.y = t * 5.2;
    this.wandRing.rotation.x = t * 3.2;
    this.wandRing.rotation.z = -t * 2.4;

    // Magical stardust levitation trail beneath Santa's kicking boots!
    const now = performance.now();
    if (elapsed > 0.4 && elapsed < 7.3 && now - this.lastTrailTime > 22 && this.spawnFXParticle) {
      this.lastTrailTime = now;
      for (let k = 0; k < 4; k++) {
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.48;
        this.spawnFXParticle({
          x: sx + Math.cos(ang) * r,
          y: sy + 0.04 + Math.random() * 0.22,
          z: sz + Math.sin(ang) * r,
          vx: (Math.random() - 0.5) * 0.55,
          vy: -0.25 - Math.random() * 0.45,
          vz: (Math.random() - 0.5) * 0.55,
          color: new THREE.Color(k === 0 ? '#fffbeb' : k === 1 ? '#fde047' : '#fbbf24'),
          size: 0.14 + Math.random() * 0.13,
          life: 0.95 + Math.random() * 0.45,
          gravity: -0.22,
          drag: 0.96,
          twinkle: 0.9,
        });
      }
    }

    // Compute live world position of Santa's glowing wand tip after full skeletal update!
    this.root.updateMatrixWorld(true);
    this.wandTipWorld.copy(this.wandTipLocal);
    this.wandGroup.localToWorld(this.wandTipWorld);

    if (isCasting && bp < 0.995) {
      const streamFade = Math.min(1, (elapsed - 0.75) / 0.35) * Math.min(1, (6.25 - elapsed) / 0.4);
      this.updateParticleStream(this.wandTipWorld, brushWorldPos, t, streamFade);
    } else {
      this.streamPoints.visible = false;
      this.brushLight.intensity = 0;
    }
  }
}
