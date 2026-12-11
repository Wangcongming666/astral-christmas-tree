import * as THREE from 'three';
import {
  NOEL_DUST_VERT,
  NOEL_DUST_FRAG,
  NOEL_STRATA_SMOKE_VERT,
  NOEL_STRATA_SMOKE_FRAG,
} from './shaders.js';
import { createRoundedBoxGeometry, createSilkBow } from './treeDetails.js';

const TREE_BASE_Y = -4.2;
const TREE_HEIGHT = 9.9;
const STAR_APEX_Y = TREE_BASE_Y + TREE_HEIGHT + 0.42;

function createApexNeedleTexture(width = 64, height = 192) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const cx = width * 0.5;
  const cy = height * 0.62;

  // Soft vertical lavender-white glow behind the razor-sharp spire
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.45);
  glow.addColorStop(0.0, 'rgba(255, 245, 252, 0.92)');
  glow.addColorStop(0.35, 'rgba(232, 178, 218, 0.35)');
  glow.addColorStop(1.0, 'rgba(232, 178, 218, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Crisp luminous vertical tapered white needle matching user's 00:05 screenshot tip!
  const grad = ctx.createLinearGradient(cx, height * 0.08, cx, height * 0.88);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.32, 'rgba(255, 252, 255, 0.96)');
  grad.addColorStop(0.66, 'rgba(255, 248, 254, 1.0)');
  grad.addColorStop(1.0, 'rgba(255, 220, 245, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.06);
  ctx.lineTo(cx + 5.5, height * 0.68);
  ctx.lineTo(cx, height * 0.86);
  ctx.lineTo(cx - 5.5, height * 0.68);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoftBackdropHaloTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;

  // Whisper-soft rose-pink horizontal backlight aura (sits BEHIND the gift box, never washes out the front!)
  ctx.save();
  ctx.translate(half, half);
  ctx.scale(1.0, 0.22);
  const streak = ctx.createRadialGradient(0, 0, 0, 0, 0, half);
  streak.addColorStop(0.0, 'rgba(244, 155, 208, 0.52)');
  streak.addColorStop(0.32, 'rgba(225, 118, 178, 0.24)');
  streak.addColorStop(0.68, 'rgba(180, 78, 138, 0.06)');
  streak.addColorStop(1.0, 'rgba(180, 78, 138, 0)');
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.arc(0, 0, half, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const aura = ctx.createRadialGradient(half, half, 0, half, half, half * 0.85);
  aura.addColorStop(0.0, 'rgba(244, 165, 212, 0.36)');
  aura.addColorStop(0.42, 'rgba(205, 102, 160, 0.14)');
  aura.addColorStop(0.76, 'rgba(145, 58, 112, 0.03)');
  aura.addColorStop(1.0, 'rgba(145, 58, 112, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAnamorphicFlareTexture(width = 256, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const cx = width * 0.5;
  const cy = height * 0.5;

  // Silky feathered horizontal anamorphic lens streak (radial falloff -> ZERO hard oval edge!)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.0, 0.14);
  const streak = ctx.createRadialGradient(0, 0, 0, 0, 0, cx);
  streak.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  streak.addColorStop(0.18, 'rgba(255, 214, 238, 0.55)');
  streak.addColorStop(0.45, 'rgba(244, 155, 210, 0.2)');
  streak.addColorStop(0.75, 'rgba(244, 155, 210, 0.04)');
  streak.addColorStop(1.0, 'rgba(244, 155, 210, 0)');
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.arc(0, 0, cx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Radiant soft circular starlight core (smooth exponential fade -> zero ring edge!)
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.28);
  core.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.18, 'rgba(255, 224, 242, 0.72)');
  core.addColorStop(0.45, 'rgba(244, 155, 210, 0.2)');
  core.addColorStop(0.75, 'rgba(244, 155, 210, 0.03)');
  core.addColorStop(1.0, 'rgba(244, 155, 210, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function easeInOutCubic(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

/**
 * NoelIntroDirector — Faithful 3D WebGL director for the "noel.js" cinematic opening:
 * 1. gift.open()       (0.0s - 1.75s): Luminous crystalline gift box opens with anamorphic glow
 * 2. light.spiral()    (1.75s - 4.15s): Radiant starlight comet spirals upward with trailing stardust
 * 3. light.scatter()   (4.15s - 5.55s): Comet scatters into a vast 12,000-particle swirling spiral nebula
 * 4. dust.gather()     (5.55s - 6.85s): Nebula condenses into a dense luminous hovering stardust cloud
 * 5. tree.formFrom()   (6.85s - 9.55s): Holographic pine silhouette flashes, then tree crystallizes bottom->top + snow awakens
 * 6. dust.trace(ribbon)(9.55s - 11.45s): Twin luminous spiral light ribbons trace upward around the tree
 * 7. tree.tip = heart  (11.45s - 12.65s): Sparkling 3D particle heart coalesces atop the summit
 * 8. write("Merry...") (12.40s - 16.60s): Calligraphic greeting & poem appear while winter snow falls continuously
 */
export class NoelIntroDirector {
  constructor(scene, spawnFXParticle, pixelRatio = 1) {
    this.scene = scene;
    this.spawnFX = spawnFXParticle;
    this.pixelRatio = pixelRatio;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.flareTex = createAnamorphicFlareTexture(256, 256);
    this.backdropHaloTex = createSoftBackdropHaloTexture(256);
    this.apexNeedleTex = createApexNeedleTexture(64, 192);
    this._lastSparkTime = 0;
    this._scatterBurstFired = false;
    this._ribbonSparkTime = 0;

    this._buildHeroGiftBox();
    this._buildCometOrbAndTrail();
    this._buildStardustNebula();
    this._buildStratifiedSmokeTree();
    this._buildRibbonTracer();
  }

  _buildHeroGiftBox() {
    this.giftGroup = new THREE.Group();
    this.root.add(this.giftGroup);

    // Tactile sculpted blush-rose couture gift box — calibrated strictly below UnrealBloomPass 0.55 threshold!
    // Result: crisp 3D facets, distinct pink walls, deep lid seam shadow, and sharp pearl-white ribbon & bow.
    this.giftBodyMat = new THREE.MeshStandardMaterial({
      color: '#c96b97',
      emissive: '#2c0a1b',
      emissiveIntensity: 0.22,
      roughness: 0.5,
      metalness: 0.04,
      envMapIntensity: 0.3,
    });

    this.giftLidMat = new THREE.MeshStandardMaterial({
      color: '#df8bb2',
      emissive: '#350e22',
      emissiveIntensity: 0.2,
      roughness: 0.44,
      metalness: 0.05,
      envMapIntensity: 0.32,
    });

    this.giftSeamMat = new THREE.MeshStandardMaterial({
      color: '#6b2043',
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.2,
    });

    this.giftRibbonMat = new THREE.MeshStandardMaterial({
      color: '#e8d8e2',
      emissive: '#452639',
      emissiveIntensity: 0.18,
      roughness: 0.28,
      metalness: 0.14,
      envMapIntensity: 0.38,
    });

    const w = 1.24;
    const h = 1.02;
    const d = 1.24;

    const body = new THREE.Mesh(createRoundedBoxGeometry(w, h, d, 0.055, 2), this.giftBodyMat);
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.036, h + 0.012, 0.2), this.giftRibbonMat);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, h + 0.012, d + 0.036), this.giftRibbonMat);
    // Subtle dark contact seam right below the overhanging lid so the lid reads super crisply!
    const seamCollar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.045, 0.045, d + 0.045), this.giftSeamMat);
    seamCollar.position.y = h * 0.5 - 0.02;
    this.giftGroup.add(body, band1, band2, seamCollar);

    // Warm starlight core hidden inside the box — only glows out when lid actually pops open!
    this.giftInnerCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 16),
      new THREE.MeshBasicMaterial({
        color: '#ffe8f5',
        transparent: true,
        opacity: 0.95,
      })
    );
    this.giftInnerCore.position.y = 0.28;
    this.giftInnerCore.visible = false;
    this.giftGroup.add(this.giftInnerCore);

    // Articulated overhanging lid + crisp double-loop satin bow
    this.giftLidGroup = new THREE.Group();
    this.giftLidBaseY = h * 0.5 + 0.11;
    this.giftLidGroup.position.y = this.giftLidBaseY;

    const lid = new THREE.Mesh(createRoundedBoxGeometry(w + 0.14, 0.26, d + 0.14, 0.045, 2), this.giftLidMat);
    const lidBand1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.165, 0.272, 0.21), this.giftRibbonMat);
    const lidBand2 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.272, d + 0.165), this.giftRibbonMat);
    const bow = createSilkBow(this.giftRibbonMat, 1.65, true);
    bow.position.y = 0.16;
    this.giftLidGroup.add(lid, lidBand1, lidBand2, bow);
    this.giftGroup.add(this.giftLidGroup);

    // Backlight aura sits STRICTLY BEHIND the gift box (world-space sprite updated behind gift) so front faces stay razor crisp!
    this.giftFlareMat = new THREE.SpriteMaterial({
      map: this.backdropHaloTex,
      color: '#f499cb',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    this.giftFlare = new THREE.Sprite(this.giftFlareMat);
    this.giftFlare.scale.set(6.8, 4.2, 1);
    this.root.add(this.giftFlare);

    // Sculptural 3/4 side-top studio key light + cool rim accent so left/right faces have clear 3D contrast!
    this.giftLight = new THREE.PointLight('#ffe8f4', 1.35, 11, 1.5);
    this.giftLight.position.set(-1.9, 1.6, 2.3);
    this.root.add(this.giftLight);

    this.giftRimLight = new THREE.PointLight('#f472b6', 0.85, 9, 1.6);
    this.giftRimLight.position.set(1.8, -0.3, -1.6);
    this.root.add(this.giftRimLight);
  }

  _buildCometOrbAndTrail() {
    this.orbGroup = new THREE.Group();
    this.orbGroup.visible = false;
    this.root.add(this.orbGroup);

    const orbCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 18),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    this.orbFlareMat = new THREE.SpriteMaterial({
      map: this.flareTex,
      color: '#ffd0ec',
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.orbFlare = new THREE.Sprite(this.orbFlareMat);
    this.orbFlare.scale.set(5.8, 2.8, 1);

    this.orbLight = new THREE.PointLight('#ffc8e6', 4.0, 16, 1.5);
    this.orbGroup.add(orbCore, this.orbFlare, this.orbLight);

    // Tapered glowing helical comet trail (220 dynamic segments with per-vertex fade)
    this.TRAIL_POINTS = 220;
    const trailPos = new Float32Array(this.TRAIL_POINTS * 3);
    const trailColors = new Float32Array(this.TRAIL_POINTS * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trailLine = new THREE.Line(this.trailGeo, this.trailMat);
    this.trailLine.visible = false;
    this.root.add(this.trailLine);

    // Secondary sparkling dotted halo particles along the trail for extra cinema brilliance
    this.trailGlowGeo = new THREE.BufferGeometry();
    this.trailGlowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.TRAIL_POINTS * 3), 3));
    this.trailGlowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.TRAIL_POINTS * 3), 3));
    this.trailGlowMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.trailSparkLine = new THREE.Points(this.trailGlowGeo, this.trailGlowMat);
    this.trailSparkLine.visible = false;
    this.root.add(this.trailSparkLine);
  }

  _buildStardustNebula() {
    // 24,000 dual-mode volumetric FBM smoke puffs + fine stardust grains for 00:03 scatter, 00:04 gather, & 00:05 base mist skirt!
    const COUNT = 24000;
    const pos = new Float32Array(COUNT * 3);
    const aAngle = new Float32Array(COUNT);
    const aRadius = new Float32Array(COUNT);
    const aArm = new Float32Array(COUNT);
    const aSize = new Float32Array(COUNT);
    const aRand = new Float32Array(COUNT);
    const aKind = new Float32Array(COUNT);

    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = 0;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = 0;

      const isSmokePuff = i < 9600; // 40% lush overlapping FBM smoke puffs, 60% crisp luminous stardust grains
      aKind[i] = isSmokePuff ? 0.0 : 1.0;

      const u = Math.random();
      aRadius[i] = Math.pow(u, isSmokePuff ? 0.72 : 0.62);
      aArm[i] = i % 3;
      const spread = (Math.random() - 0.5) * (0.55 + aRadius[i] * 1.05);
      aAngle[i] = spread + (Math.random() < 0.35 ? Math.random() * Math.PI * 2 : 0);
      aSize[i] = isSmokePuff
        ? 0.88 + Math.random() * 1.25
        : 0.065 + Math.pow(Math.random(), 2.0) * 0.14;
      aRand[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1));
    geo.setAttribute('aArm', new THREE.BufferAttribute(aArm, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));

    this.dustUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uScatter: { value: 0 },
      uGather: { value: 0 },
      uBaseSkirt: { value: 0 },
      uOpacity: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: NOEL_DUST_VERT,
      fragmentShader: NOEL_DUST_FRAG,
      uniforms: this.dustUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.dustPoints = new THREE.Points(geo, mat);
    this.dustPoints.frustumCulled = false;
    this.root.add(this.dustPoints);
  }

  _buildStratifiedSmokeTree() {
    // Exact 36-tier horizontal smoky-mauve mist-particle tree cone + razor-sharp vertical white apex needle (video 00:05!)
    const COUNT = 28000;
    const STRATA = 36;
    const pos = new Float32Array(COUNT * 3);
    const aHeightNorm = new Float32Array(COUNT);
    const aAngle = new Float32Array(COUNT);
    const aRadialFrac = new Float32Array(COUNT);
    const aSize = new Float32Array(COUNT);
    const aRand = new Float32Array(COUNT);
    const aKind = new Float32Array(COUNT);

    for (let i = 0; i < COUNT; i++) {
      const isSmokePuff = i < 9500; // 34% soft FBM smoky puffs + 66% fine misty strata grains
      aKind[i] = isSmokePuff ? 0.0 : 1.0;

      // Distribute densely across all 36 horizontal strata (slightly denser in lower wider tiers)
      const hRaw = 1.0 - Math.pow(Math.random(), 1.38);
      const tier = Math.min(STRATA - 1, Math.floor(hRaw * STRATA));
      const tierH = tier / (STRATA - 1);
      // Tiny organic thickness around each horizontal stratum ring so layers read clearly like user's screenshot
      const y = TREE_BASE_Y + 0.28 + tierH * (TREE_HEIGHT - 0.2) + (Math.random() - 0.5) * 0.095;

      const ang = Math.random() * Math.PI * 2;
      // Organic pine bough silhouette radius with gentle tiered undulation
      const maxR = Math.pow(Math.max(0.015, 1.0 - tierH), 0.92) * 3.88;
      const boughWave = 0.88 + 0.16 * Math.sin(ang * 7.0 + tier * 1.3) + 0.08 * Math.cos(ang * 13.0 - tier * 0.7);

      // Concentrate smoky mass along outer ridge + wispy interior mist
      const radialFrac = Math.random() < 0.72
        ? 0.68 + Math.random() * 0.34
        : Math.pow(Math.random(), 0.55) * 0.75;
      const r = maxR * boughWave * radialFrac;

      pos[i * 3] = Math.cos(ang) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(ang) * r;

      aHeightNorm[i] = tierH;
      aAngle[i] = ang;
      aRadialFrac[i] = radialFrac;
      aSize[i] = isSmokePuff
        ? 0.52 + Math.random() * 0.78
        : 0.075 + Math.random() * 0.095;
      aRand[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(aHeightNorm, 1));
    geo.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
    geo.setAttribute('aRadialFrac', new THREE.BufferAttribute(aRadialFrac, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(aRand, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));

    this.strataUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uForm: { value: 0 },
      uIgnite: { value: 0 },
      uOpacity: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: NOEL_STRATA_SMOKE_VERT,
      fragmentShader: NOEL_STRATA_SMOKE_FRAG,
      uniforms: this.strataUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.strataPoints = new THREE.Points(geo, mat);
    this.strataPoints.frustumCulled = false;
    this.root.add(this.strataPoints);

    // Sharp luminous white vertical apex needle matching the exact tip in user's screenshot (00:05)!
    this.apexNeedleMat = new THREE.SpriteMaterial({
      map: this.apexNeedleTex,
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.apexNeedle = new THREE.Sprite(this.apexNeedleMat);
    this.apexNeedle.position.set(0, STAR_APEX_Y + 0.14, 0);
    this.apexNeedle.scale.set(0.46, 1.38, 1);
    this.apexNeedle.visible = false;
    this.root.add(this.apexNeedle);
  }

  _buildRibbonTracer() {
    this.ribbonHead = new THREE.Group();
    this.ribbonHead.visible = false;
    this.root.add(this.ribbonHead);

    this.ribbonHeadFlareMat = new THREE.SpriteMaterial({
      map: this.flareTex,
      color: '#ffe4f2',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(this.ribbonHeadFlareMat);
    sprite.scale.set(2.4, 1.0, 1);
    this.ribbonHead.add(sprite);
  }

  setPixelRatio(pr) {
    this.pixelRatio = pr;
    this.dustUniforms.uPixelRatio.value = pr;
    this.strataUniforms.uPixelRatio.value = pr;
  }

  reset() {
    this._scatterBurstFired = false;
    this._lastSparkTime = 0;
    this._ribbonSparkTime = 0;
    this.dustUniforms.uScatter.value = 0;
    this.dustUniforms.uGather.value = 0;
    this.dustUniforms.uBaseSkirt.value = 0;
    this.dustUniforms.uOpacity.value = 0;
    this.strataUniforms.uForm.value = 0;
    this.strataUniforms.uIgnite.value = 0;
    this.strataUniforms.uOpacity.value = 0;
    this.apexNeedle.visible = false;
    this.apexNeedleMat.opacity = 0;
    this.orbGroup.visible = false;
    this.trailLine.visible = false;
    this.trailSparkLine.visible = false;
    this.ribbonHead.visible = false;
    this.giftGroup.visible = true;
    this.giftGroup.position.set(0, -0.35, 0);
    this.giftGroup.rotation.set(0.12, 0.56, 0);
    this.giftGroup.scale.setScalar(1.18);
    this.giftLidGroup.position.set(0, this.giftLidBaseY, 0);
    this.giftLidGroup.rotation.set(0, 0, 0);
    this.giftInnerCore.visible = false;
    this.giftFlare.visible = true;
    this.giftFlare.position.set(0, -0.35, -1.65);
  }

  _evalHelixPoint(p) {
    // Graceful conical upward spiral matching video 00:01 -> 00:02.5
    const t = THREE.MathUtils.clamp(p, 0, 1);
    const y = THREE.MathUtils.lerp(-3.55, STAR_APEX_Y - 0.15, Math.pow(t, 0.95));
    const r = Math.pow(Math.max(0.0, 1 - t), 0.92) * 5.2 + 0.08;
    const turns = 3.55;
    const ang = -1.65 + t * Math.PI * 2 * turns;
    return new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
  }

  /**
   * Advances the entire Noel opening choreography and returns synchronized progress outputs
   * so ChristmasTreeScene can drive tree crystallization, ribbon trace, heart crown, and snow!
   */
  update(ie, elapsed, themeColors) {
    this.dustUniforms.uTime.value = elapsed;
    this.strataUniforms.uTime.value = elapsed;

    // Blend poetic rose-champagne aesthetic subtly with the active theme!
    const roseTint = new THREE.Color('#f7b5dc').lerp(themeColors.ribbonA, 0.25);
    const warmTint = new THREE.Color('#fff0db').lerp(themeColors.starColor, 0.35);
    this.giftFlareMat.color.copy(roseTint);
    this.orbFlareMat.color.copy(roseTint);
    this.ribbonHeadFlareMat.color.copy(roseTint);

    // ---------- 1. HERO GIFT BOX (0.0s -> stays gently resting at tree base!) ----------
    const lidOpenP = easeOutCubic((ie - 0.92) / 0.72);
    const settleP = easeInOutCubic((ie - 1.65) / 1.15);

    this.giftGroup.visible = true;
    const baseGiftY = TREE_BASE_Y + 0.28;
    const giftY = THREE.MathUtils.lerp(-0.35 + Math.sin(elapsed * 2.1) * 0.06, baseGiftY, settleP);
    const giftZ = THREE.MathUtils.lerp(0, 0.52, settleP);
    const giftScale = THREE.MathUtils.lerp(1.18, 0.44, settleP);
    this.giftGroup.position.set(0, giftY, giftZ);
    this.giftGroup.scale.setScalar(giftScale);
    // Crisp 3/4 viewing angle so both side faces, lid overhang & bow read clearly as a real 3D gift box!
    this.giftGroup.rotation.set(
      THREE.MathUtils.lerp(0.12, 0.0, settleP),
      THREE.MathUtils.lerp(0.56 + Math.sin(elapsed * 0.9) * 0.14, 0.38, settleP),
      0
    );

    // Lid pops open at 0.92s to release the starlight orb, then settles closed under the tree
    const lidCloseP = easeInOutCubic((ie - 2.65) / 0.85);
    const lidAmt = lidOpenP * (1 - lidCloseP * 0.92);
    this.giftLidGroup.position.y = this.giftLidBaseY + lidAmt * 0.46;
    this.giftLidGroup.position.z = -lidAmt * 0.22;
    this.giftLidGroup.rotation.x = -lidAmt * 0.62;
    this.giftLidGroup.rotation.z = Math.sin(lidAmt * Math.PI) * 0.12;

    // Backlight halo strictly BEHIND the gift box (z = giftZ - 1.65) -> ZERO front face washout!
    const openBurst = Math.sin(THREE.MathUtils.clamp((ie - 0.92) / 0.95, 0, 1) * Math.PI);
    this.giftFlare.visible = true;
    this.giftFlare.position.set(0, giftY + 0.05, giftZ - 1.65);
    this.giftFlareMat.opacity = THREE.MathUtils.lerp(0.55, 0.18, settleP) + openBurst * 0.32;
    this.giftFlare.scale.set(6.4 + openBurst * 3.2, 3.8 + openBurst * 1.6, 1);

    this.giftLight.position.set(-1.9, giftY + 1.8, giftZ + 2.3);
    this.giftLight.intensity = THREE.MathUtils.lerp(1.4, 0.65, settleP) + openBurst * 0.7;
    this.giftRimLight.position.set(1.8, giftY + 0.2, giftZ - 1.6);
    this.giftRimLight.intensity = THREE.MathUtils.lerp(0.85, 0.3, settleP);

    this.giftInnerCore.scale.setScalar(0.32 + lidAmt * 0.62);
    this.giftInnerCore.visible = lidAmt > 0.08 && ie < 2.25;

    // ---------- 2. SPIRAL STARLIGHT ORB & TAPERED COMET TRAIL (1.45s -> 4.35s) ----------
    if (ie >= 1.35 && ie <= 4.45) {
      this.orbGroup.visible = true;
      let orbPos;
      let orbScale = 1.0;

      if (ie < 1.8) {
        // Launch out of open gift box to the outer spiral entry point
        const launchT = easeInOutCubic((ie - 1.35) / 0.45);
        const startPos = new THREE.Vector3(0, giftY + 0.45, 0);
        const entryPos = this._evalHelixPoint(0);
        orbPos = startPos.lerp(entryPos, launchT);
        orbScale = 0.55 + launchT * 0.65;
      } else if (ie <= 4.15) {
        const spiralT = easeInOutCubic((ie - 1.8) / 2.35);
        orbPos = this._evalHelixPoint(spiralT);
        orbScale = 1.12 + Math.sin(spiralT * Math.PI) * 0.22;

        // Update luminous tapered helix trail behind the comet orb
        this.trailLine.visible = true;
        this.trailSparkLine.visible = true;
        const posAttr = this.trailGeo.attributes.position;
        const colAttr = this.trailGeo.attributes.color;
        const gPosAttr = this.trailGlowGeo.attributes.position;
        const gColAttr = this.trailGlowGeo.attributes.color;

        const tailSpan = 0.52;
        const headP = spiralT;
        const tailP = Math.max(0, headP - tailSpan);

        for (let i = 0; i < this.TRAIL_POINTS; i++) {
          const frac = i / (this.TRAIL_POINTS - 1); // 0 = faint tail, 1 = blazing head
          const sampleP = THREE.MathUtils.lerp(tailP, headP, frac);
          const pt = this._evalHelixPoint(sampleP);
          posAttr.setXYZ(i, pt.x, pt.y, pt.z);
          gPosAttr.setXYZ(
            i,
            pt.x + Math.sin(i * 1.9 + elapsed * 6) * 0.045 * (1 - frac),
            pt.y - (1 - frac) * 0.08,
            pt.z + Math.cos(i * 2.3 + elapsed * 6) * 0.045 * (1 - frac)
          );

          const fade = Math.pow(frac, 2.2);
          const cr = THREE.MathUtils.lerp(roseTint.r * 0.6, 1.0, fade);
          const cg = THREE.MathUtils.lerp(roseTint.g * 0.55, 0.96, fade);
          const cb = THREE.MathUtils.lerp(roseTint.b * 0.7, 1.0, fade);
          colAttr.setXYZ(i, cr * fade, cg * fade, cb * fade);
          const gFade = fade * ((i % 3 === 0) ? 0.95 : 0.25);
          gColAttr.setXYZ(i, cr * gFade, cg * gFade, cb * gFade);
        }
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        gPosAttr.needsUpdate = true;
        gColAttr.needsUpdate = true;

        // Emit delicate descending stardust sparks along the spiral path (like video 00:01-00:02)
        if (elapsed - this._lastSparkTime > 0.018 && this.spawnFX) {
          this._lastSparkTime = elapsed;
          for (let k = 0; k < 3; k++) {
            this.spawnFX({
              x: orbPos.x + (Math.random() - 0.5) * 0.22,
              y: orbPos.y + (Math.random() - 0.5) * 0.16,
              z: orbPos.z + (Math.random() - 0.5) * 0.22,
              vx: (Math.random() - 0.5) * 0.55,
              vy: -0.55 - Math.random() * 0.85,
              vz: (Math.random() - 0.5) * 0.55,
              color: Math.random() < 0.5 ? roseTint.clone() : warmTint.clone(),
              size: 0.11 + Math.random() * 0.11,
              life: 0.75 + Math.random() * 0.55,
              gravity: -0.45,
              drag: 0.96,
              twinkle: 0.85,
            });
          }
        }
      } else {
        // Flash peak and dissolve right as scatter nebula explodes (4.15s - 4.45s)
        const fadeT = (ie - 4.15) / 0.3;
        orbPos = this._evalHelixPoint(1.0);
        orbScale = (1.35 + fadeT * 1.4) * (1 - fadeT);
        this.trailMat.opacity = Math.max(0, 1 - fadeT * 1.6);
        this.trailGlowMat.opacity = Math.max(0, 0.85 * (1 - fadeT * 1.6));
      }

      this.orbGroup.position.copy(orbPos);
      this.orbGroup.scale.setScalar(Math.max(0.001, orbScale));
      this.orbLight.intensity = 4.2 * Math.min(1, orbScale);
    } else {
      this.orbGroup.visible = false;
      this.trailLine.visible = false;
      this.trailSparkLine.visible = false;
      this.trailMat.opacity = 0.95;
      this.trailGlowMat.opacity = 0.85;
    }

    // ---------- 3. VOLUMETRIC SMOKE NEBULA (00:03 scatter -> 00:04 gather -> 00:05 radial smoke base skirt!) ----------
    if (ie >= 4.15) {
      if (!this._scatterBurstFired && this.spawnFX) {
        this._scatterBurstFired = true;
        const apex = this._evalHelixPoint(1.0);
        for (let i = 0; i < 65; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.6 + Math.random() * 3.8;
          this.spawnFX({
            x: apex.x,
            y: apex.y,
            z: apex.z,
            vx: Math.cos(ang) * spd,
            vy: -1.8 + Math.random() * 2.4,
            vz: Math.sin(ang) * spd,
            color: i % 2 === 0 ? roseTint.clone() : warmTint.clone(),
            size: 0.14 + Math.random() * 0.14,
            life: 0.85 + Math.random() * 0.65,
            gravity: -1.6,
            drag: 0.95,
            twinkle: 0.9,
          });
        }
      }

      const scatterP = easeOutCubic((ie - 4.15) / 1.3);
      const gatherP = easeInOutCubic((ie - 5.45) / 1.25);
      const baseSkirtP = easeInOutCubic((ie - 6.7) / 0.95);
      const fadeIn = THREE.MathUtils.clamp((ie - 4.15) / 0.32, 0, 1);
      // Keep the swirling smoky mist base gently alive under the tree through the finale (matching 00:06-00:19!)
      const finaleDim = THREE.MathUtils.lerp(1.0, 0.36, easeInOutCubic((ie - 9.8) / 2.4));

      this.dustUniforms.uScatter.value = scatterP;
      this.dustUniforms.uGather.value = gatherP;
      this.dustUniforms.uBaseSkirt.value = baseSkirtP;
      this.dustUniforms.uOpacity.value = fadeIn * finaleDim;
    } else {
      this.dustUniforms.uOpacity.value = 0;
    }

    // ---------- 4. 36-TIER STRATIFIED SMOKY TREE CONE + APEX WHITE NEEDLE (00:05 -> 00:06!) ----------
    // Exact replication of user's screenshot: full mauve-purple smoky layered tree + radial smoky base + white tip!
    const strataFormP = easeOutCubic((ie - 6.75) / 0.85);
    const buildProgress = ie < 7.95 ? 0 : ie >= 10.45 ? 1 : easeInOutCubic((ie - 7.95) / 2.5);

    if (ie >= 6.72 && ie <= 11.4) {
      const strataFadeOut = 1 - THREE.MathUtils.clamp((ie - 10.2) / 1.15, 0, 1);
      this.strataUniforms.uForm.value = strataFormP;
      this.strataUniforms.uIgnite.value = buildProgress;
      this.strataUniforms.uOpacity.value = strataFadeOut;

      // Sharp white vertical needle tip sits crisply on top of the smoky cone before the tree reaches the apex!
      const needleIn = THREE.MathUtils.clamp((ie - 7.25) / 0.3, 0, 1);
      const needleOut = 1 - THREE.MathUtils.clamp((ie - 9.95) / 0.55, 0, 1);
      this.apexNeedle.visible = needleIn * needleOut > 0.01;
      this.apexNeedleMat.opacity = needleIn * needleOut * 0.98;
    } else {
      this.strataUniforms.uOpacity.value = 0;
      this.apexNeedle.visible = false;
    }

    // ---------- 5. SYNCHRONIZED RIBBON TRACE, HEART CROWN & WINTER SNOW ----------
    // Spiral light ribbon traces cleanly AFTER tree crystallizes (10.45s -> 12.25s)
    const ribbonProgress = ie < 10.45 ? 0 : ie >= 12.25 ? 1 : easeInOutCubic((ie - 10.45) / 1.8);

    // Sparkling ribbon tracer head follows the ascending light ribbon!
    if (ribbonProgress > 0.01 && ribbonProgress < 0.99) {
      this.ribbonHead.visible = true;
      const ry = TREE_BASE_Y + 0.15 + ribbonProgress * (TREE_HEIGHT - 0.1);
      const rr = Math.pow(Math.max(0, 1 - ribbonProgress), 0.92) * 3.92 + 0.18;
      const rang = ribbonProgress * Math.PI * 2 * 5.2 + elapsed * 0.32;
      this.ribbonHead.position.set(Math.cos(rang) * rr, ry, Math.sin(rang) * rr);

      if (elapsed - this._ribbonSparkTime > 0.022 && this.spawnFX) {
        this._ribbonSparkTime = elapsed;
        for (let k = 0; k < 2; k++) {
          this.spawnFX({
            x: this.ribbonHead.position.x + (Math.random() - 0.5) * 0.18,
            y: this.ribbonHead.position.y + (Math.random() - 0.5) * 0.15,
            z: this.ribbonHead.position.z + (Math.random() - 0.5) * 0.18,
            vx: (Math.random() - 0.5) * 0.6,
            vy: -0.25 + Math.random() * 0.55,
            vz: (Math.random() - 0.5) * 0.6,
            color: k === 0 ? roseTint.clone() : warmTint.clone(),
            size: 0.14 + Math.random() * 0.1,
            life: 0.6 + Math.random() * 0.4,
            gravity: -0.35,
            drag: 0.95,
            twinkle: 0.85,
          });
        }
      }
    } else {
      this.ribbonHead.visible = false;
    }

    // 3D Particle Heart Crown coalesces atop summit (12.25s -> 13.45s)
    const heartReveal = ie < 12.25 ? 0 : ie >= 13.45 ? 1 : easeOutCubic((ie - 12.25) / 1.2);

    // Lush winter snowfall awakens right as the frosted tree blooms (8.4s -> 10.6s) and stays at 1.0!
    const snowIntensity = ie < 8.4 ? 0.04 : ie >= 10.6 ? 1.0 : 0.04 + easeInOutCubic((ie - 8.4) / 2.2) * 0.96;

    return {
      buildProgress,
      ribbonProgress,
      heartReveal,
      snowIntensity,
    };
  }

  /** Instantly place hero gift neatly at base and hide transient opening effects */
  setCompletedState() {
    this.giftGroup.visible = true;
    this.giftGroup.position.set(0, TREE_BASE_Y + 0.28, 0.52);
    this.giftGroup.scale.setScalar(0.44);
    this.giftGroup.rotation.set(0, 0.38, 0);
    this.giftLidGroup.position.set(0, this.giftLidBaseY, 0);
    this.giftLidGroup.rotation.set(0, 0, 0);
    this.giftInnerCore.visible = false;
    this.giftFlare.position.set(0, TREE_BASE_Y + 0.32, -1.1);
    this.giftFlareMat.opacity = 0.16;
    this.giftLight.intensity = 0.55;
    this.giftRimLight.intensity = 0.25;
    this.orbGroup.visible = false;
    this.trailLine.visible = false;
    this.trailSparkLine.visible = false;
    this.ribbonHead.visible = false;
    this.apexNeedle.visible = false;
    this.strataUniforms.uOpacity.value = 0;
    this.dustUniforms.uOpacity.value = 0;
  }
}
