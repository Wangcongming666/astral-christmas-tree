import * as THREE from 'three';

/**
 * Procedural Luxury Textures & Sculpted 3D Christmas Detail Builders
 * Zero external image/model assets; pure procedural high-craft geometry & canvas textures.
 */

// 1. Glossy Diagonal Peppermint Candy Cane Texture
export function createPeppermintTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal crimson & fine gold-pinstripe peppermint twists
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 28;
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  for (let i = -256 + 18; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 2. Couture Gift-Wrap Pattern Textures (diagonal foil stripes, micro-stars, gilded diamond weave)
export function createGiftWrapTexture(baseHex, foilHex, pattern = 'stripes') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Subtle velvet radial vignette
  const bgGrad = ctx.createLinearGradient(0, 0, 256, 256);
  bgGrad.addColorStop(0, baseHex);
  bgGrad.addColorStop(1, baseHex);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = foilHex;
  ctx.fillStyle = foilHex;

  if (pattern === 'stripes') {
    ctx.lineWidth = 5;
    for (let i = -256; i < 512; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
    }
  } else if (pattern === 'stars') {
    for (let y = 16; y < 256; y += 32) {
      for (let x = 16; x < 256; x += 32) {
        const ox = (y / 32) % 2 === 0 ? 0 : 16;
        const cx = (x + ox) % 256;
        // 4-point foil diamond star
        ctx.beginPath();
        ctx.moveTo(cx, y - 6);
        ctx.lineTo(cx + 2, y - 2);
        ctx.lineTo(cx + 6, y);
        ctx.lineTo(cx + 2, y + 2);
        ctx.lineTo(cx, y + 6);
        ctx.lineTo(cx - 2, y + 2);
        ctx.lineTo(cx - 6, y);
        ctx.lineTo(cx - 2, y - 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (pattern === 'diamond') {
    ctx.lineWidth = 2;
    for (let i = -256; i < 512; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 256, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
  } else {
    // Elegant champagne micro-dots
    for (let y = 14; y < 256; y += 26) {
      for (let x = 14; x < 256; x += 26) {
        const ox = (y / 26) % 2 === 0 ? 0 : 13;
        ctx.beginPath();
        ctx.arc((x + ox) % 256, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3. Beveled Rounded Box Geometry (zero harsh primitive corners!)
export function createRoundedBoxGeometry(w, h, d, radius = 0.032) {
  const r = Math.min(radius, w * 0.2, d * 0.2);
  const hw = w * 0.5 - r;
  const hd = d * 0.5 - r;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hd - r);
  shape.lineTo(hw, -hd - r);
  shape.quadraticCurveTo(hw + r, -hd - r, hw + r, -hd);
  shape.lineTo(hw + r, hd);
  shape.quadraticCurveTo(hw + r, hd + r, hw, hd + r);
  shape.lineTo(-hw, hd + r);
  shape.quadraticCurveTo(-hw - r, hd + r, -hw - r, hd);
  shape.lineTo(-hw - r, -hd);
  shape.quadraticCurveTo(-hw - r, -hd - r, -hw, -hd - r);

  const bevel = Math.min(0.014, h * 0.14);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

// 4. Sculpted 3D Silk Ribbon Bow (curved pinched loops + flowing ribbon tails + jewel center knot)
export function createSilkBow(ribbonMat, scale = 1.0, withTails = true) {
  const bowGroup = new THREE.Group();

  // 4 sculpted pinched ribbon loops
  const loopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.055, 0.068, 0.02),
    new THREE.Vector3(0.118, 0.055, 0.0),
    new THREE.Vector3(0.095, 0.008, -0.018),
    new THREE.Vector3(0, 0, 0),
  ]);
  const loopGeo = new THREE.TubeGeometry(loopCurve, 18, 0.014, 8, false);
  loopGeo.scale(1.0, 0.72, 1.35);

  const angles = [0.22, Math.PI - 0.22, Math.PI + 0.22, -0.22];
  angles.forEach((ang, idx) => {
    const loop = new THREE.Mesh(loopGeo, ribbonMat);
    loop.rotation.y = ang;
    loop.rotation.z = idx % 2 === 0 ? 0.08 : -0.06;
    bowGroup.add(loop);
  });

  // Sculpted center knot
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), ribbonMat);
  knot.scale.set(1.15, 0.85, 1.15);
  knot.position.y = 0.012;
  bowGroup.add(knot);

  // Flowing curved ribbon tails cascading subtly outward
  if (withTails) {
    [-1, 1].forEach((side) => {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.008, 0),
        new THREE.Vector3(side * 0.06, -0.006, 0.045),
        new THREE.Vector3(side * 0.115, -0.022, 0.095),
        new THREE.Vector3(side * 0.145, -0.045, 0.13),
      ]);
      const tailGeo = new THREE.TubeGeometry(tailCurve, 12, 0.011, 6, false);
      tailGeo.scale(1.0, 0.35, 1.0);
      const tail = new THREE.Mesh(tailGeo, ribbonMat);
      bowGroup.add(tail);
    });
  }

  bowGroup.scale.setScalar(scale);
  return bowGroup;
}

// 5. Hand-Twisted 3D J-Hook Candy Cane Geometry
export function createCandyCaneGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.22, 0),
    new THREE.Vector3(0, -0.06, 0),
    new THREE.Vector3(0, 0.1, 0),
    new THREE.Vector3(0.018, 0.175, 0),
    new THREE.Vector3(0.065, 0.205, 0),
    new THREE.Vector3(0.11, 0.17, 0),
    new THREE.Vector3(0.118, 0.11, 0),
  ]);
  return new THREE.TubeGeometry(curve, 28, 0.022, 10, false);
}

// 6. Lathed Golden Christmas Bell Geometry
export function createChristmasBellGeometry() {
  const pts = [
    new THREE.Vector2(0.002, 0.14),
    new THREE.Vector2(0.036, 0.135),
    new THREE.Vector2(0.058, 0.105),
    new THREE.Vector2(0.068, 0.045),
    new THREE.Vector2(0.088, -0.045),
    new THREE.Vector2(0.118, -0.095),
    new THREE.Vector2(0.128, -0.11),
    new THREE.Vector2(0.112, -0.115),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

// 7. Intricate 3D Six-Pointed Crystal Snowflake Ornament
export function createCrystalSnowflakeMesh(crystalMat) {
  const group = new THREE.Group();
  const armGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.32, 6);
  const twigGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.09, 5);
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), crystalMat);
  group.add(centerGem);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    const arm = new THREE.Mesh(armGeo, crystalMat);
    arm.rotation.z = a;
    group.add(arm);

    // Pair of delicate crystalline V-branches on both ends of each axis
    [-1, 1].forEach((dir) => {
      [-0.65, 0.65].forEach((splay) => {
        const twig = new THREE.Mesh(twigGeo, crystalMat);
        const r = 0.098;
        const ax = -Math.sin(a) * r * dir;
        const ay = Math.cos(a) * r * dir;
        twig.position.set(ax, ay, 0);
        twig.rotation.z = a + splay;
        group.add(twig);
      });
    });
  }
  return group;
}

// 8. Vintage European Clip-On Christmas Candle (Brass cup + ivory taper + warm flickering teardrop flame)
export function createVintageCandle(brassMat, waxMat, flameMat) {
  const group = new THREE.Group();

  // Fluted antique-brass saucer cup
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.025, 0.024, 12), brassMat);
  saucer.position.y = -0.12;
  group.add(saucer);

  // Slender ivory taper candle
  const taper = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.24, 10), waxMat);
  taper.position.y = 0.0;
  group.add(taper);

  // Teardrop glowing candle flame
  const flamePts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.021, 0.025),
    new THREE.Vector2(0.017, 0.058),
    new THREE.Vector2(0.007, 0.088),
    new THREE.Vector2(0.001, 0.105),
  ];
  const flameGeo = new THREE.LatheGeometry(flamePts, 10);
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.y = 0.125;
  group.add(flame);

  return { group, flame };
}

// 9. Luxury Gift Tag with Gold String
export function createGiftTag(tagMat, goldMat) {
  const tagGroup = new THREE.Group();
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.006, 0.055), tagMat);
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 12), goldMat);
  seal.position.set(-0.025, 0.002, 0);
  tagGroup.add(card, seal);
  return tagGroup;
}

// 10. Crisp Fine-Art Polaroid Mat Canvas Texture (warm cotton paper + delicate serif caption)
export function createPolaroidMatTexture(title, subtitle) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 610;
  const ctx = canvas.getContext('2d');

  // Warm museum-grade cotton rag paper (calibrated so UnrealBloom never clips it)
  ctx.fillStyle = '#d9cfb9';
  ctx.fillRect(0, 0, 512, 610);

  // Subtle gilt hairline inner border around mat perimeter
  ctx.strokeStyle = 'rgba(180, 140, 74, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 484, 582);

  // Delicate calligraphic Chinese title & gold subtitle on bottom chin
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3a2b1c';
  ctx.font = '500 28px "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillText(title, 256, 540);

  ctx.fillStyle = '#8b6836';
  ctx.font = '400 15px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`✦  ${subtitle}  ✦`, 256, 574);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 10b. Soft Feathered Radial Halo Texture for Photo Frame Selection (zero boxy corners!)
function createSoftHaloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 30, 128, 128, 126);
  grad.addColorStop(0.0, 'rgba(254, 240, 180, 0.95)');
  grad.addColorStop(0.55, 'rgba(251, 191, 36, 0.42)');
  grad.addColorStop(0.82, 'rgba(251, 191, 36, 0.1)');
  grad.addColorStop(1.0, 'rgba(251, 191, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
let sharedHaloTex = null;

// 11. Museum-Grade 3D Gilded Hanging Keepsake Photo Frame
export function createKeepsakeFrameMesh({
  photoTexture,
  title,
  subtitle,
  frameGoldMat,
  ribbonMat,
  photoIndex,
}) {
  const group = new THREE.Group();

  const frameW = 0.84;
  const frameH = 1.0;
  const frameD = 0.036;

  // Outer 24K brushed champagne-gold metallic bevel casing
  const casingGeo = new THREE.BoxGeometry(frameW, frameH, frameD);
  const casing = new THREE.Mesh(casingGeo, frameGoldMat);
  group.add(casing);

  // Warm cotton-rag Polaroid mat front panel (unlit matte paper calibrated strictly below bloom threshold -> zero glare!)
  const matTex = createPolaroidMatTexture(title, subtitle);
  const matMaterial = new THREE.MeshBasicMaterial({
    map: matTex,
    color: '#c6bba7',
  });
  const matPlate = new THREE.Mesh(new THREE.PlaneGeometry(frameW - 0.055, frameH - 0.055), matMaterial);
  matPlate.position.z = frameD * 0.5 + 0.002;
  group.add(matPlate);

  // High-resolution generated artwork calibrated cleanly so colors stay vivid & never clip into bloom
  const photoMat = new THREE.MeshBasicMaterial({
    map: photoTexture,
    color: '#d8d8d8',
  });
  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), photoMat);
  photoPlane.position.set(0, 0.072, frameD * 0.5 + 0.005);
  group.add(photoPlane);

  // Subtle embossed velvet backplate with tiny golden star medallion for 360° viewing
  const backMat = new THREE.MeshStandardMaterial({
    color: '#2c151b',
    roughness: 0.8,
    metalness: 0.08,
  });
  const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(frameW - 0.06, frameH - 0.06), backMat);
  backPlate.rotation.y = Math.PI;
  backPlate.position.z = -frameD * 0.5 - 0.002;
  const backSeal = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), frameGoldMat);
  backSeal.scale.set(1, 1, 0.25);
  backSeal.position.set(0, 0, -frameD * 0.5 - 0.008);
  group.add(backPlate, backSeal);

  // Top antique-brass hanging clasp + silk hanging ring + dainty velvet ribbon bow
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.052), frameGoldMat);
  clasp.position.set(0, frameH * 0.5 + 0.015, 0);
  const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.009, 8, 20), frameGoldMat);
  hookRing.position.set(0, frameH * 0.5 + 0.072, 0);
  const topBow = createSilkBow(ribbonMat, 0.56, false);
  topBow.position.set(0, frameH * 0.5 + 0.045, 0.025);
  group.add(clasp, hookRing, topBow);

  // Soft feathered radial golden aura behind the frame (never a hard boxy rectangle!)
  if (!sharedHaloTex) sharedHaloTex = createSoftHaloTexture();
  const glowMat = new THREE.MeshBasicMaterial({
    map: sharedHaloTex,
    color: '#fde68a',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowFrame = new THREE.Mesh(new THREE.PlaneGeometry(frameW * 1.42, frameH * 1.42), glowMat);
  glowFrame.position.z = -0.045;
  group.add(glowFrame);

  // Tag all child meshes for clean click/hover raycasting
  group.traverse((obj) => {
    if (obj.isMesh && obj !== glowFrame) {
      obj.userData = { isPhoto: true, photoIndex };
    }
  });

  return { group, glowMat, photoMat, matMaterial };
}
