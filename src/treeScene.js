import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { THEMES, createThemeColors } from './themes.js';
import {
  createPeppermintTexture,
  createGiftWrapTexture,
  createRoundedBoxGeometry,
  createSilkBow,
  createCandyCaneGeometry,
  createChristmasBellGeometry,
  createCrystalSnowflakeMesh,
  createVintageCandle,
  createGiftTag,
  createKeepsakeFrameMesh,
  createPolaroidMatTexture,
} from './treeDetails.js';
import { NoelIntroDirector } from './noelIntro.js';

export const MEMORY_PHOTOS = [
  { file: 'memories/memory-1.jpg', title: '雪夜壁炉', subtitle: 'COZY HEARTH EVE' },
  { file: 'memories/memory-2.jpg', title: '极光木屋', subtitle: 'AURORA NORDIC CABIN' },
  { file: 'memories/memory-3.jpg', title: '冬日市集', subtitle: 'TWILIGHT MARKET' },
  { file: 'memories/memory-4.jpg', title: '月光驯鹿', subtitle: 'STARLIT REINDEER' },
  { file: 'memories/memory-5.jpg', title: '姜饼童话', subtitle: 'GINGERBREAD VILLAGE' },
  { file: 'memories/memory-6.jpg', title: '星尘雪球', subtitle: 'MIDNIGHT CAROUSEL' },
];
import {
  TREE_PARTICLE_VERT,
  TREE_PARTICLE_FRAG,
  RIBBON_PARTICLE_VERT,
  RIBBON_PARTICLE_FRAG,
  AURORA_VERT,
  AURORA_FRAG,
  ICE_GROUND_VERT,
  ICE_GROUND_FRAG,
  SNOW_VERT,
  SNOW_FRAG,
  FIREWORK_PARTICLE_VERT,
  FIREWORK_PARTICLE_FRAG,
  GODRAY_VERT,
  GODRAY_FRAG,
  HEART_CROWN_VERT,
  HEART_CROWN_FRAG,
} from './shaders.js';

const TREE_BASE_Y = -4.2;
const TREE_HEIGHT = 9.9;
const STAR_APEX_Y = TREE_BASE_Y + TREE_HEIGHT + 0.42;

function createRadialGlowTexture(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFivePointStarGeometry(outerR = 0.56, innerR = 0.23, depth = 0.08) {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.095,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createTeardropFinialGeometry() {
  // Hand-blown Venetian glass teardrop silhouette
  const pts = [
    new THREE.Vector2(0.002, -0.26),
    new THREE.Vector2(0.022, -0.19),
    new THREE.Vector2(0.058, -0.09),
    new THREE.Vector2(0.088, 0.02),
    new THREE.Vector2(0.082, 0.1),
    new THREE.Vector2(0.048, 0.16),
    new THREE.Vector2(0.022, 0.2),
    new THREE.Vector2(0.002, 0.21),
  ];
  return new THREE.LatheGeometry(pts, 20);
}

// Parametric 3D Puffed Crystal Heart Point Sampler (unmistakable sculpted 3D Heart!)
function sampleHeartPoint(u, fill = 1.0, zOffset = 0, scale = 0.345) {
  const s = Math.sin(u);
  const hx = 16 * s * s * s * scale * fill;
  const hy = (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * scale * fill;
  // Plump cushion puff thickest near center, crisp razor edge along perimeter (fill = 1)
  const puff = Math.sqrt(Math.max(0, 1 - fill * fill)) * 2.25;
  return new THREE.Vector3(hx, hy + 1.55, zOffset * puff);
}

// Parametric 3D Giant 6-Pointed Crystalline Snowflake Mandala Sampler
function sampleSnowflakePoint(armIdx, segKind, frac, side = 1, jitter = 0) {
  const baseAng = (armIdx / 6) * Math.PI * 2 + Math.PI / 2;
  const cosA = Math.cos(baseAng);
  const sinA = Math.sin(baseAng);
  let x = 0;
  let y = 0;

  if (segKind === 'hex') {
    // Inner luminous hexagon ring
    const nextAng = ((armIdx + 1) / 6) * Math.PI * 2 + Math.PI / 2;
    const hr = 1.75;
    x = THREE.MathUtils.lerp(Math.cos(baseAng) * hr, Math.cos(nextAng) * hr, frac);
    y = THREE.MathUtils.lerp(Math.sin(baseAng) * hr, Math.sin(nextAng) * hr, frac);
  } else if (segKind === 'spine') {
    // 6 main radial crystal arms (0.55 -> 6.35)
    const r = 0.55 + frac * 5.8;
    x = cosA * r;
    y = sinA * r;
  } else if (segKind === 'branch1') {
    // Lower symmetric 60° crystalline V-branches
    const rootR = 2.65;
    const branchAng = baseAng + side * (Math.PI / 3);
    const len = frac * 1.95;
    x = cosA * rootR + Math.cos(branchAng) * len;
    y = sinA * rootR + Math.sin(branchAng) * len;
  } else {
    // Upper symmetric 60° crystalline V-branches
    const rootR = 4.35;
    const branchAng = baseAng + side * (Math.PI / 3);
    const len = frac * 1.55;
    x = cosA * rootR + Math.cos(branchAng) * len;
    y = sinA * rootR + Math.sin(branchAng) * len;
  }

  return new THREE.Vector3(
    x + (Math.random() - 0.5) * jitter,
    y + 1.25 + (Math.random() - 0.5) * jitter,
    (Math.random() - 0.5) * (0.28 + jitter * 0.8)
  );
}

// Parametric 22°-Tilted 4-Arm Spiral Galaxy Point Sampler
function sampleGalaxyPoint(armIdx, radius, scatter = 0) {
  const spin = radius * 0.72;
  const ang = (armIdx / 4) * Math.PI * 2 + spin + scatter;
  const gx = Math.cos(ang) * radius;
  const gz = Math.sin(ang) * radius;
  const gy = (Math.random() - 0.5) * (1.2 / (1 + radius * 0.35)) + 0.8;
  const tilt = 0.38;
  return new THREE.Vector3(
    gx,
    gy * Math.cos(tilt) - gz * Math.sin(tilt),
    gy * Math.sin(tilt) + gz * Math.cos(tilt)
  );
}

export const FORMATIONS = [
  { id: 'tree', name: '高定圣树', weights: [1, 0, 0, 0] },
  { id: 'galaxy', name: '银河漩涡', weights: [0, 1, 0, 0] },
  { id: 'heart', name: '璀璨星心', weights: [0, 0, 1, 0] },
  { id: 'snowflake', name: '极光雪晶', weights: [0, 0, 0, 1] },
];

export class ChristmasTreeScene {
  constructor(container, { audio, onWishOrbitUpdate, onInteraction, onPhotoFocusChange, onIntroStateChange, onIntroProgress }) {
    this.container = container;
    this.audio = audio;
    this.onWishOrbitUpdate = onWishOrbitUpdate || (() => {});
    this.onInteraction = onInteraction || (() => {});
    this.onPhotoFocusChange = onPhotoFocusChange || (() => {});
    this.onIntroStateChange = onIntroStateChange || (() => {});
    this.onIntroProgress = onIntroProgress || (() => {});

    this.width = container.clientWidth || window.innerWidth;
    this.height = container.clientHeight || window.innerHeight;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.isDisposed = false;

    // Theme interpolation state
    this.themeIndex = 0;
    this.currentColors = createThemeColors(THEMES[0]);
    this.targetColors = createThemeColors(THEMES[0]);
    this.targetBloomStrength = THEMES[0].bloomStrength;

    // Formation morph weights
    this.formationIndex = 0;
    this.currentMorph = new THREE.Vector4(1, 0, 0, 0);
    this.targetMorph = new THREE.Vector4(1, 0, 0, 0);

    // Continuous real-time Hand-Gesture Control state
    this.handModeActive = false;
    this.handDetected = false;
    this.handGesture = 'none';
    this.currentGestureSpread = 0;
    this.targetGestureSpread = 0;
    this.handRotateVel = 0;
    this.spinInertia = 0;
    this.handTargetTiltX = 0;
    this.handParallax = new THREE.Vector2(0, 0);
    this.handWandActive = false;
    this.handWandNDC = new THREE.Vector2(0, 0);
    this.lastGestureChime = 0;

    // Keepsake 3D Photo Gallery state
    this.photoFrames = [];
    this.photoHitMeshes = [];
    this.focusedPhotoIndex = -1;
    this.pinchFocusedPhoto = false;
    this.hoveredPhotoIndex = -1;

    // Interactive state
    this.autoRotate = true;
    this.userInteracted = false;

    // Noel.js Gift-to-Tree Opening Ritual & Snow Scene state
    this.introActive = true;
    this.introElapsed = 0;
    this.buildProgress = 0; // 0 = dark starlit stage, 1 = fully crystallized tree
    this.ribbonProgress = 0; // 0 = untraced, 1 = spiral ribbon fully wrapped
    this.heartReveal = 0; // 0 = hidden, 1 = sparkling 3D particle heart crown
    this.starCrowned = false;
    this.baseRippleFired = false;
    this.giftsPopped = new Set();
    this.snowMode = 'gentle'; // 'gentle' | 'blizzard' | 'off'
    this.targetSnowIntensity = 1.0;
    this.targetWindStrength = 0.58;

    this.pointerNDC = new THREE.Vector2(99, 99);
    this.pointerWorld = new THREE.Vector3(0, 1, 0);
    this.pointerStrength = 0;
    this.pointerActive = false;
    this.lastWandSpawn = 0;

    // Shockwave pulse state
    this.pulseOrigin = new THREE.Vector3(0, 0, 0);
    this.pulseAge = 10;
    this.pulseActive = 0;
    this.rippleAge = 10;
    this.rippleActive = 0;

    // Dynamic FX & wishes
    this.rockets = [];
    this.wishesAscending = [];
    this.orbitingWishes = [];
    this.giftBoxes = [];
    this.ornamentData = [];
    this.ornamentHitMeshes = [];
    this.treeDetailData = [];
    this.treeDetailHitMeshes = [];
    this.candleFlames = [];
    this.pearlData = [];
    this.starPulseBoost = 0;

    // Helpers
    this.raycaster = new THREE.Raycaster();
    this.treeHitCone = null;
    this.skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.softGlowTex = createRadialGlowTexture(64);
    this._dummy = new THREE.Object3D();

    this.initRenderer();
    this.initScene();
    this.initLights();
    this.buildSkyAndAurora();
    this.buildIceGround();
    this.buildTreeBaseAndTrunk();
    this.buildParticleTree();
    this.buildPearlGarlands();
    this.buildSpiralRibbons();
    this.buildOrnaments();
    this.buildTreeDetails();
    this.buildPhotoFrames();
    this.buildCrownStar();
    this.buildGiftBoxes();
    this.buildMagicWandOrb();
    this.buildSnowAndFireflies();
    this.buildDynamicFXPool();
    this.noelIntro = new NoelIntroDirector(this.scene, (cfg) => this.spawnFXParticle(cfg), this.pixelRatio);
    this.bindEvents();

    // Start cleanly with the Noel.js gift-to-tree opening choreography + winter snowfall!
    this.startConjuringIntro();
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.currentColors.bgTop.clone();
    this.scene.fog = new THREE.FogExp2(this.currentColors.bgBottom.getHex(), 0.017);

    // Real HDR Studio Reflection Map so 24K gold, blown glass & crystals gleam photorealistically
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 0.1, 220);
    this.camera.position.set(0, 5.0, 22.8);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.set(0, 0.72, 0);
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 32.0;
    this.controls.maxPolarAngle = Math.PI * 0.535;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.45;
    this.controls.enablePan = false;

    this.controls.addEventListener('start', () => {
      this.userInteracted = true;
    });

    // Selective silky HDR UnrealBloomPass
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      THEMES[0].bloomStrength,
      0.46,
      0.55
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
  }

  initScene() {
    this.treeRoot = new THREE.Group();
    this.scene.add(this.treeRoot);

    const coneGeo = new THREE.ConeGeometry(4.1, TREE_HEIGHT + 0.6, 16, 1, false);
    const coneMat = new THREE.MeshBasicMaterial({ visible: false });
    this.treeHitCone = new THREE.Mesh(coneGeo, coneMat);
    this.treeHitCone.position.set(0, TREE_BASE_Y + TREE_HEIGHT * 0.5, 0);
    this.treeRoot.add(this.treeHitCone);
  }

  initLights() {
    this.ambientLight = new THREE.AmbientLight(0x94a3b8, 0.48);
    this.scene.add(this.ambientLight);

    // Warm golden key light for luxury specular highlights on glass baubles
    this.keyLight = new THREE.DirectionalLight(0xfff4d6, 1.35);
    this.keyLight.position.set(7, 11, 9);
    this.scene.add(this.keyLight);

    // Cool moonlight rim light for sculptural 3D separation
    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
    this.rimLight.position.set(-9, 10, -8);
    this.scene.add(this.rimLight);

    this.starLight = new THREE.PointLight(this.currentColors.starColor, 4.6, 22, 1.4);
    this.starLight.position.set(0, STAR_APEX_Y, 0);
    this.scene.add(this.starLight);

    this.coreLight = new THREE.PointLight(this.currentColors.accentA, 3.2, 16, 1.5);
    this.coreLight.position.set(0, 0.4, 0);
    this.scene.add(this.coreLight);

    this.fireworkLight = new THREE.PointLight(0xffffff, 0, 38, 1.2);
    this.fireworkLight.position.set(0, 10, 0);
    this.scene.add(this.fireworkLight);
  }

  buildSkyAndAurora() {
    const starCount = 2400;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const c1 = new THREE.Color('#e0f2fe');
    const c2 = new THREE.Color('#fef3c7');
    const c3 = new THREE.Color('#ddd6fe');
    const tmp = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      const r = 55 + Math.random() * 65;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92 - 0.08);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) - 2.0;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const pick = Math.random();
      tmp.copy(pick < 0.55 ? c1 : pick < 0.82 ? c2 : c3);
      const b = 0.4 + Math.random() * 0.6;
      colors[i * 3] = tmp.r * b;
      colors[i * 3 + 1] = tmp.g * b;
      colors[i * 3 + 2] = tmp.b * b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.58,
      map: this.softGlowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starfield);

    this.auroraUniforms = {
      uTime: { value: 0 },
      uAuroraA: { value: this.currentColors.auroraA.clone() },
      uAuroraB: { value: this.currentColors.auroraB.clone() },
      uAuroraC: { value: this.currentColors.auroraC.clone() },
      uAudioEnergy: { value: 0 },
    };

    const auroraMat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      uniforms: this.auroraUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.auroraGroup = new THREE.Group();
    const bands = [
      { radius: 42, height: 18, y: 15, arc: Math.PI * 1.15, rotY: Math.PI * 0.52 },
      { radius: 52, height: 22, y: 19, arc: Math.PI * 1.3, rotY: -Math.PI * 0.32 },
      { radius: 36, height: 14, y: 13, arc: Math.PI * 0.85, rotY: Math.PI * 1.15 },
    ];

    bands.forEach((b) => {
      const geo = new THREE.CylinderGeometry(b.radius, b.radius * 1.08, b.height, 96, 12, true, 0, b.arc);
      const mesh = new THREE.Mesh(geo, auroraMat);
      mesh.position.y = b.y;
      mesh.rotation.y = b.rotY;
      this.auroraGroup.add(mesh);
    });
    this.scene.add(this.auroraGroup);
  }

  buildIceGround() {
    this.groundUniforms = {
      uTime: { value: 0 },
      uGroundGlow: { value: this.currentColors.groundGlow.clone() },
      uAccentA: { value: this.currentColors.accentA.clone() },
      uAccentB: { value: this.currentColors.accentB.clone() },
      uAudioEnergy: { value: 0 },
      uRippleAge: { value: 10 },
      uRippleActive: { value: 0 },
    };

    const groundGeo = new THREE.PlaneGeometry(48, 48, 1, 1);
    const groundMat = new THREE.ShaderMaterial({
      vertexShader: ICE_GROUND_VERT,
      fragmentShader: ICE_GROUND_FRAG,
      uniforms: this.groundUniforms,
      transparent: true,
      depthWrite: false,
    });

    this.iceGround = new THREE.Mesh(groundGeo, groundMat);
    this.iceGround.rotation.x = -Math.PI / 2;
    this.iceGround.position.y = TREE_BASE_Y - 0.08;
    this.scene.add(this.iceGround);
  }

  buildTreeBaseAndTrunk() {
    this.baseEnsemble = new THREE.Group();
    this.baseEnsemble.position.y = TREE_BASE_Y - 0.06;
    this.treeRoot.add(this.baseEnsemble);

    // 1. Quilted Velvet Luxury Tree Skirt with Embroidered 24K Gold Braided Trim
    this.skirtMat = new THREE.MeshPhysicalMaterial({
      color: '#1b0d14',
      emissive: this.currentColors.groundGlow.clone(),
      emissiveIntensity: 0.22,
      roughness: 0.82,
      metalness: 0.06,
      sheen: 0.75,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#7f1d1d'),
    });

    this.brassTrimMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d08a',
      emissive: '#b45309',
      emissiveIntensity: 0.2,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
    });

    // Soft gently domed circular tree skirt
    const skirtGeo = new THREE.CylinderGeometry(1.75, 2.55, 0.11, 48);
    const skirtMesh = new THREE.Mesh(skirtGeo, this.skirtMat);
    skirtMesh.position.y = 0.055;
    this.baseEnsemble.add(skirtMesh);

    // Embroidered outer & mid golden braided trim rings on the skirt
    const outerTrim = new THREE.Mesh(new THREE.TorusGeometry(2.53, 0.026, 12, 72), this.brassTrimMat);
    outerTrim.rotation.x = Math.PI / 2;
    outerTrim.position.y = 0.02;
    const midTrim = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.016, 10, 64), this.brassTrimMat);
    midTrim.rotation.x = Math.PI / 2;
    midTrim.position.y = 0.108;
    this.baseEnsemble.add(outerTrim, midTrim);

    // 2. Sculpted Antique-Brass Pedestal Collar + Tapered Warm Walnut Tree Trunk
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.28, 24), this.brassTrimMat);
    collar.position.y = 0.22;
    const collarLip = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.032, 10, 36), this.brassTrimMat);
    collarLip.rotation.x = Math.PI / 2;
    collarLip.position.y = 0.35;

    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#3b2314',
      roughness: 0.88,
      metalness: 0.05,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.38, 2.8, 16), trunkMat);
    trunk.position.y = 1.65;
    this.trunkMesh = trunk;

    this.baseEnsemble.add(collar, collarLip, trunk);
  }

  buildParticleTree() {
    const COUNT = 44000;
    const posTree = new Float32Array(COUNT * 3);
    const posGalaxy = new Float32Array(COUNT * 3);
    const posHeart = new Float32Array(COUNT * 3);
    const posSnowflake = new Float32Array(COUNT * 3);

    const aColorRole = new Float32Array(COUNT);
    const aSize = new Float32Array(COUNT);
    const aRandom = new Float32Array(COUNT);
    const aPhase = new Float32Array(COUNT);
    const aHeightNorm = new Float32Array(COUNT);

    const TIERS = 12; // 12 finely sculpted cascading evergreen bough tiers
    const goldenAngle = 2.399963229728653;

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      const rnd = Math.random();
      aRandom[i] = rnd;
      aPhase[i] = Math.random() * Math.PI * 2;

      let tx, ty, tz, hNorm, colorRole, pSize;

      if (i < 1600) {
        // Warm golden heart-core glowing faintly through the deep pine trunk
        hNorm = Math.pow(Math.random(), 1.1) * 0.9;
        const r = (0.12 + (1 - hNorm) * 0.36) * Math.sqrt(Math.random());
        const ang = Math.random() * Math.PI * 2;
        tx = Math.cos(ang) * r;
        ty = TREE_BASE_Y + hNorm * TREE_HEIGHT;
        tz = Math.sin(ang) * r;
        colorRole = Math.random() < 0.38 ? 2.3 : 0.18;
        pSize = 0.065 + Math.random() * 0.08;
      } else {
        // Botanical 12-tier cascading evergreen boughs with scalloped outer silhouette
        const tierFrac = Math.pow(Math.random(), 0.76);
        const tierIdx = Math.min(TIERS - 1, Math.floor((1 - tierFrac) * TIERS));
        const tierBaseNorm = tierIdx / TIERS;
        const tierSpan = 1 / TIERS;

        const branchCount = Math.max(6, Math.round(16 - tierIdx * 0.95));
        const branchIdx = Math.floor(Math.random() * branchCount);
        const branchAngle =
          (branchIdx / branchCount) * Math.PI * 2 +
          tierIdx * goldenAngle +
          (Math.random() - 0.5) * 0.22;

        // Concentrate lush needles toward outer branch silhouette for crisp sculptural form
        const along = Math.pow(Math.random(), 0.62);
        const tierMaxRadius = (3.85 * Math.pow(1 - tierBaseNorm * 0.94, 0.95) + 0.18) *
          (0.9 + 0.2 * Math.sin(branchIdx * 1.9 + tierIdx));

        // Scalloped cascading fir droop + subtle upturned frosted tips
        const droop = -Math.sin(along * Math.PI * 0.88) * 0.56 * (1 - tierBaseNorm * 0.62);
        const tipLift = Math.pow(along, 3.2) * 0.2;

        const branchWidth = (0.12 + (1 - tierBaseNorm) * 0.36) * (0.32 + along * 0.78);
        const sideOffset = (Math.random() - 0.5) * branchWidth * 1.38;
        const vertJitter = (Math.random() - 0.5) * branchWidth * 0.62;

        const rAlong = along * tierMaxRadius;
        const cosA = Math.cos(branchAngle);
        const sinA = Math.sin(branchAngle);

        tx = cosA * rAlong - sinA * sideOffset;
        tz = sinA * rAlong + cosA * sideOffset;
        ty = TREE_BASE_Y + (tierBaseNorm + Math.random() * tierSpan * 0.62) * TREE_HEIGHT + droop + tipLift + vertJitter;
        hNorm = THREE.MathUtils.clamp((ty - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);

        // Rich emerald evergreen dominance (~85%), with delicate champagne-gold & ruby fairy lights (~15%)
        const sparkleRoll = Math.random();
        if (along > 0.76 && sparkleRoll < 0.12) {
          const cPick = Math.random();
          colorRole = cPick < 0.58 ? 2.4 : cPick < 0.82 ? 3.4 : 4.4;
          pSize = 0.12 + Math.random() * 0.14;
        } else if (sparkleRoll < 0.025) {
          colorRole = Math.random() < 0.6 ? 2.4 : 4.4;
          pSize = 0.11 + Math.random() * 0.1;
        } else {
          // Deep pine emerald inside -> lush jade -> frosted silver-emerald at tips
          colorRole = THREE.MathUtils.clamp(along * 1.48 + hNorm * 0.32 + (Math.random() - 0.5) * 0.22, 0.0, 1.96);
          pSize = 0.078 + Math.random() * 0.088 + (along > 0.85 ? 0.028 : 0);
        }
      }

      posTree[i3] = tx;
      posTree[i3 + 1] = ty;
      posTree[i3 + 2] = tz;
      aHeightNorm[i] = hNorm;
      aColorRole[i] = colorRole;
      aSize[i] = pSize;

      // ---------- FORMATION 1: 3D Spiral Galaxy Vortex ----------
      {
        const armCount = 4;
        const arm = i % armCount;
        const radius = Math.pow(Math.random(), 0.75) * 9.8;
        const spin = radius * 0.72;
        const armAngle = (arm / armCount) * Math.PI * 2;
        const scatter = (0.26 + radius * 0.12) * (Math.random() - 0.5);
        const angle = armAngle + spin + scatter;

        let gx = Math.cos(angle) * radius;
        let gz = Math.sin(angle) * radius;
        let gy = (Math.random() - 0.5) * (1.7 / (1 + radius * 0.35)) + 0.8;

        const tilt = 0.38;
        posGalaxy[i3] = gx;
        posGalaxy[i3 + 1] = gy * Math.cos(tilt) - gz * Math.sin(tilt);
        posGalaxy[i3 + 2] = gy * Math.sin(tilt) + gz * Math.cos(tilt);
      }

      // ---------- FORMATION 2: Giant Sculpted 3D Volumetric Crystal Heart ----------
      {
        const u = Math.random() * Math.PI * 2;
        // 55% crisp sparkling heart outline rim + 45% puffed translucent crystal interior!
        const isRim = Math.random() < 0.55;
        const fill = isRim ? 0.94 + Math.random() * 0.08 : Math.pow(Math.random(), 0.45) * 0.95;
        const zDir = (Math.random() < 0.5 ? 1 : -1) * (isRim ? 0.25 : 0.65 + Math.random() * 0.4);
        const hp = sampleHeartPoint(u, fill, zDir, 0.345);
        posHeart[i3] = hp.x + (Math.random() - 0.5) * 0.16;
        posHeart[i3 + 1] = hp.y + (Math.random() - 0.5) * 0.16;
        posHeart[i3 + 2] = hp.z + (Math.random() - 0.5) * 0.18;
      }

      // ---------- FORMATION 3: Monumental 6-Pointed 3D Crystal Snowflake Mandala ----------
      {
        const arm = i % 6;
        const roll = Math.random();
        const segKind = roll < 0.36 ? 'spine' : roll < 0.54 ? 'hex' : roll < 0.78 ? 'branch1' : 'branch2';
        const frac = Math.random();
        const side = Math.random() < 0.5 ? -1 : 1;
        const sp = sampleSnowflakePoint(arm, segKind, frac, side, 0.24);
        posSnowflake[i3] = sp.x;
        posSnowflake[i3 + 1] = sp.y;
        posSnowflake[i3 + 2] = sp.z;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posTree, 3));
    geo.setAttribute('aPosGalaxy', new THREE.BufferAttribute(posGalaxy, 3));
    geo.setAttribute('aPosHeart', new THREE.BufferAttribute(posHeart, 3));
    geo.setAttribute('aPosSnowflake', new THREE.BufferAttribute(posSnowflake, 3));
    geo.setAttribute('aColorRole', new THREE.BufferAttribute(aColorRole, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(aRandom, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aHeightNorm', new THREE.BufferAttribute(aHeightNorm, 1));

    this.treeUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uMorphWeights: { value: this.currentMorph.clone() },
      uGestureSpread: { value: 0 },
      uBuildProgress: { value: 0 },
      uAudioEnergy: { value: 0 },
      uPointerPos: { value: new THREE.Vector3(0, 0, 0) },
      uPointerStrength: { value: 0 },
      uPulseOrigin: { value: new THREE.Vector3(0, 0, 0) },
      uPulseAge: { value: 10 },
      uPulseActive: { value: 0 },
      uWishPos: { value: new THREE.Vector3(0, -10, 0) },
      uWishActive: { value: 0 },
      uFoliageDeep: { value: this.currentColors.foliageDeep.clone() },
      uFoliageMid: { value: this.currentColors.foliageMid.clone() },
      uFoliageTip: { value: this.currentColors.foliageTip.clone() },
      uAccentA: { value: this.currentColors.accentA.clone() },
      uAccentB: { value: this.currentColors.accentB.clone() },
      uAccentC: { value: this.currentColors.accentC.clone() },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: TREE_PARTICLE_VERT,
      fragmentShader: TREE_PARTICLE_FRAG,
      uniforms: this.treeUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.treeParticles = new THREE.Points(geo, mat);
    this.treeRoot.add(this.treeParticles);
  }

  buildPearlGarlands() {
    // 6 Scalloped Catenary 24K Champagne-Gold Pearl Chains draping organically around the tree!
    const STRANDS = 6;
    const BEADS_PER_STRAND = 165;
    const TOTAL = STRANDS * BEADS_PER_STRAND;

    const beadGeo = new THREE.SphereGeometry(0.036, 10, 10);
    this.pearlMat = new THREE.MeshPhysicalMaterial({
      color: this.currentColors.pearlColor.clone(),
      emissive: this.currentColors.accentA.clone(),
      emissiveIntensity: 0.32,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 2.0,
    });

    this.pearlInstanced = new THREE.InstancedMesh(beadGeo, this.pearlMat, TOTAL);
    this.pearlInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.treeRoot.add(this.pearlInstanced);

    let idx = 0;
    for (let s = 0; s < STRANDS; s++) {
      const tStart = 0.09 + (s / STRANDS) * 0.78;
      const tEnd = Math.min(0.94, tStart + 0.12);
      const swags = 5 + Math.max(0, Math.round((1 - tStart) * 5)); // scalloped catenary drapes

      for (let b = 0; b < BEADS_PER_STRAND; b++) {
        const u = b / BEADS_PER_STRAND;
        const angle = u * Math.PI * 2 + s * 0.55;
        const swagPhase = (u * swags) % 1;
        // Parabolic catenary dip between anchor points
        const sag = -4 * swagPhase * (1 - swagPhase) * (0.34 * (1 - tStart * 0.55));
        const t = THREE.MathUtils.lerp(tStart, tEnd, u * 0.45);
        const baseY = TREE_BASE_Y + t * TREE_HEIGHT + sag;
        const coneR = Math.pow(Math.max(0, 1 - t), 0.93) * 3.74 + 0.2;

        const bx = Math.cos(angle) * coneR;
        const bz = Math.sin(angle) * coneR;

        // Expanded orbital ring coordinates when palm opens
        const expR = 4.6 + s * 0.85;
        const expY = (s - STRANDS * 0.5) * 1.15 + 1.1;

        // Formation-specific target coordinates for every single pearl bead!
        const galaxyPos = sampleGalaxyPoint(s % 4, 1.4 + u * 7.6, 0);
        const heartLayer = s % 3;
        const heartFill = heartLayer === 0 ? 1.02 : heartLayer === 1 ? 0.78 : 0.52;
        const heartZ = heartLayer === 0 ? 0 : (s < 3 ? 0.65 : -0.65);
        const heartPos = sampleHeartPoint(u * Math.PI * 2, heartFill, heartZ, 0.345);

        // 6 strands map 1-to-1 onto the 6 crystal arms of the Giant Snowflake!
        const fSub = b / BEADS_PER_STRAND;
        const fKind = fSub < 0.42 ? 'spine' : fSub < 0.62 ? 'hex' : fSub < 0.81 ? 'branch1' : 'branch2';
        const fFrac = fSub < 0.42 ? fSub / 0.42 : fSub < 0.62 ? (fSub - 0.42) / 0.2 : fSub < 0.81 ? (fSub - 0.62) / 0.19 : (fSub - 0.81) / 0.19;
        const fSide = b % 2 === 0 ? 1 : -1;
        const flakePos = sampleSnowflakePoint(s, fKind, fFrac, fSide, 0.04);

        this.pearlData.push({
          basePos: new THREE.Vector3(bx, baseY, bz),
          galaxyPos,
          heartPos,
          flakePos,
          hNorm: THREE.MathUtils.clamp((baseY - TREE_BASE_Y) / TREE_HEIGHT, 0, 1),
          angle,
          expR,
          expY,
          strand: s,
          scale: 0.78 + (b % 5 === 0 ? 0.55 : 0),
        });

        this._dummy.position.set(bx, baseY, bz);
        this._dummy.scale.setScalar(this.pearlData[idx].scale);
        this._dummy.updateMatrix();
        this.pearlInstanced.setMatrixAt(idx, this._dummy.matrix);
        idx++;
      }
    }
    this.pearlInstanced.instanceMatrix.needsUpdate = true;
  }

  buildSpiralRibbons() {
    const COUNT = 4600;
    const positions = new Float32Array(COUNT * 3);
    const aT = new Float32Array(COUNT);
    const aStrand = new Float32Array(COUNT);
    const aSpread = new Float32Array(COUNT);
    const aSize = new Float32Array(COUNT);
    const aRandom = new Float32Array(COUNT);

    for (let i = 0; i < COUNT; i++) {
      aT[i] = Math.random();
      aStrand[i] = i % 2;
      aSpread[i] = (Math.random() - 0.5) * 0.2;
      aSize[i] = 0.07 + Math.random() * 0.11;
      aRandom[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    geo.setAttribute('aStrand', new THREE.BufferAttribute(aStrand, 1));
    geo.setAttribute('aSpread', new THREE.BufferAttribute(aSpread, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(aRandom, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 16);

    this.ribbonUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uRibbonA: { value: this.currentColors.ribbonA.clone() },
      uRibbonB: { value: this.currentColors.ribbonB.clone() },
      uMorphWeights: { value: this.currentMorph.clone() },
      uGestureSpread: { value: 0 },
      uBuildProgress: { value: 0.0 },
      uAudioEnergy: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: RIBBON_PARTICLE_VERT,
      fragmentShader: RIBBON_PARTICLE_FRAG,
      uniforms: this.ribbonUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.ribbonParticles = new THREE.Points(geo, mat);
    this.ribbonParticles.frustumCulled = false;
    this.treeRoot.add(this.ribbonParticles);
  }

  buildOrnaments() {
    this.ornamentGroup = new THREE.Group();
    this.treeRoot.add(this.ornamentGroup);

    const baubleGeo = new THREE.SphereGeometry(0.145, 24, 24);
    const capGeo = new THREE.CylinderGeometry(0.038, 0.046, 0.055, 12);
    const ringGeo = new THREE.TorusGeometry(0.028, 0.008, 8, 14);
    const teardropGeo = createTeardropFinialGeometry();
    const diamondGeo = new THREE.OctahedronGeometry(0.135, 0);

    // Photorealistic luxury blown-glass & mirror-metal PBR materials
    this.ornamentCapMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5d08a,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
    });

    this.ornamentMaterials = [
      // 0: 24K Champagne Mirror Gold
      new THREE.MeshPhysicalMaterial({
        color: this.currentColors.accentA.clone(),
        emissive: this.currentColors.accentA.clone(),
        emissiveIntensity: 0.22,
        metalness: 0.94,
        roughness: 0.09,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 2.3,
      }),
      // 1: Venetian Ruby / Theme Accent Lacquer Glass
      new THREE.MeshPhysicalMaterial({
        color: this.currentColors.accentB.clone(),
        emissive: this.currentColors.accentB.clone(),
        emissiveIntensity: 0.25,
        metalness: 0.72,
        roughness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.2,
      }),
      // 2: Diamond Frost Pearl Crystal
      new THREE.MeshPhysicalMaterial({
        color: this.currentColors.accentC.clone(),
        emissive: this.currentColors.accentC.clone(),
        emissiveIntensity: 0.34,
        metalness: 0.85,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 2.4,
      }),
    ];

    const ORNAMENT_COUNT = 88;
    const goldenAngle = 2.39996323;

    for (let i = 0; i < ORNAMENT_COUNT; i++) {
      const t = 0.07 + (i / ORNAMENT_COUNT) * 0.84;
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const coneR = Math.pow(1 - t, 0.92) * 3.55 + 0.2;
      const angle = i * goldenAngle;

      const x = Math.cos(angle) * coneR;
      const z = Math.sin(angle) * coneR;

      const wrapper = new THREE.Group();
      const mat = this.ornamentMaterials[i % 3];
      const kind = i % 6 === 0 ? 'teardrop' : i % 6 === 3 ? 'diamond' : 'bauble';

      let mainMesh;
      if (kind === 'bauble') {
        mainMesh = new THREE.Mesh(baubleGeo, mat);
        const cap = new THREE.Mesh(capGeo, this.ornamentCapMat);
        cap.position.y = 0.145;
        const loop = new THREE.Mesh(ringGeo, this.ornamentCapMat);
        loop.position.y = 0.185;
        wrapper.add(mainMesh, cap, loop);
      } else if (kind === 'teardrop') {
        mainMesh = new THREE.Mesh(teardropGeo, mat);
        const cap = new THREE.Mesh(capGeo, this.ornamentCapMat);
        cap.scale.setScalar(0.75);
        cap.position.y = 0.21;
        wrapper.add(mainMesh, cap);
      } else {
        mainMesh = new THREE.Mesh(diamondGeo, mat);
        wrapper.add(mainMesh);
      }

      const baseScale = 0.68 + Math.random() * 0.42;
      wrapper.position.set(x, y, z);
      wrapper.scale.setScalar(baseScale);
      mainMesh.userData = { isOrnament: true, index: i, heightNorm: t };

      this.ornamentGroup.add(wrapper);
      this.ornamentHitMeshes.push(mainMesh);

      // Zero-gravity bloom destination when hand opens
      const expR = 4.8 + (i % 8) * 0.82;
      const expY = ((i % 11) - 5) * 0.72 + 1.0;

      // Distinct coordinates for Galaxy, 3D Heart, and Giant Snowflake!
      const galaxyPos = sampleGalaxyPoint(i % 4, 2.0 + (i / ORNAMENT_COUNT) * 6.8, (Math.random() - 0.5) * 0.25);
      const hu = (i / ORNAMENT_COUNT) * Math.PI * 2;
      const heartPos = sampleHeartPoint(hu, i % 3 === 0 ? 0.65 : 0.96, i % 2 === 0 ? 0.7 : -0.7, 0.345);
      const fArm = i % 6;
      const fKind = i % 4 === 0 ? 'spine' : i % 4 === 1 ? 'branch1' : i % 4 === 2 ? 'branch2' : 'hex';
      const flakePos = sampleSnowflakePoint(fArm, fKind, 0.2 + ((i * 0.37) % 0.78), i % 2 === 0 ? 1 : -1, 0.06);

      this.ornamentData.push({
        group: wrapper,
        basePos: new THREE.Vector3(x, y, z),
        galaxyPos,
        heartPos,
        flakePos,
        hNorm: t,
        orbitRadius: expR,
        orbitAngle: angle,
        orbitY: expY,
        baseScale,
        phase: Math.random() * Math.PI * 2,
        bounce: 0,
        kind,
      });
    }
  }

  buildTreeDetails() {
    this.treeDetailGroup = new THREE.Group();
    this.treeRoot.add(this.treeDetailGroup);

    const goldenAngle = 2.39996323;

    // Shared high-craft materials for festive tree details
    const peppermintTex = createPeppermintTexture();
    const candyMat = new THREE.MeshPhysicalMaterial({
      map: peppermintTex,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
    });

    this.bellGoldMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d08a',
      emissive: '#b45309',
      emissiveIntensity: 0.22,
      metalness: 0.96,
      roughness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 2.3,
    });

    this.branchBowMat = new THREE.MeshPhysicalMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.22,
      roughness: 0.36,
      metalness: 0.18,
      clearcoat: 0.5,
      envMapIntensity: 1.4,
    });

    this.snowflakeCrystalMat = new THREE.MeshPhysicalMaterial({
      color: '#e0f2fe',
      emissive: '#bae6fd',
      emissiveIntensity: 0.58,
      metalness: 0.82,
      roughness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 2.4,
    });

    const waxMat = new THREE.MeshStandardMaterial({
      color: '#fffbf0',
      emissive: '#fef3c7',
      emissiveIntensity: 0.22,
      roughness: 0.55,
    });

    const flameMat = new THREE.MeshBasicMaterial({
      color: '#ffdd88',
    });

    const candyGeo = createCandyCaneGeometry();
    const bellGeo = createChristmasBellGeometry();
    const clapperGeo = new THREE.SphereGeometry(0.026, 8, 8);

    const registerDetail = (group, hitMesh, pos, angle, kind, baseScale = 1.0) => {
      const idx = this.treeDetailData.length;
      group.position.copy(pos);
      group.scale.setScalar(baseScale);
      if (hitMesh) {
        hitMesh.userData = { isDetail: true, detailIndex: idx, kind };
        this.treeDetailHitMeshes.push(hitMesh);
      }
      this.treeDetailGroup.add(group);
      const galaxyPos = sampleGalaxyPoint(idx % 4, 2.2 + ((idx * 0.29) % 1) * 6.4, 0.15);
      const heartPos = sampleHeartPoint((idx / 76) * Math.PI * 2, 0.85, idx % 2 === 0 ? 0.85 : -0.85, 0.345);
      const flakePos = sampleSnowflakePoint(idx % 6, idx % 3 === 0 ? 'spine' : idx % 3 === 1 ? 'branch1' : 'branch2', 0.28 + ((idx * 0.23) % 0.68), idx % 2 === 0 ? 1 : -1, 0.08);

      this.treeDetailData.push({
        group,
        basePos: pos.clone(),
        galaxyPos,
        heartPos,
        flakePos,
        hNorm: THREE.MathUtils.clamp((pos.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1),
        baseRotY: group.rotation.y,
        orbitRadius: 4.9 + (idx % 7) * 0.78,
        orbitAngle: angle,
        orbitY: ((idx % 10) - 4.5) * 0.72 + 1.0,
        baseScale,
        phase: Math.random() * Math.PI * 2,
        bounce: 0,
        kind,
      });
    };

    // 1. 14 Hand-Twisted Glossy Peppermint Candy Canes
    for (let i = 0; i < 14; i++) {
      const t = 0.11 + (i / 14) * 0.74;
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const r = Math.pow(1 - t, 0.92) * 3.64 + 0.22;
      const angle = i * goldenAngle + 0.85;

      const wrap = new THREE.Group();
      const cane = new THREE.Mesh(candyGeo, candyMat);
      cane.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.24;
      wrap.add(cane);
      wrap.rotation.y = -angle + Math.PI * 0.5;

      registerDetail(wrap, cane, new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), angle, 'candy', 0.95);
    }

    // 2. 16 Lathed 24K Gold Jingle Bells with Velvet Bows
    for (let i = 0; i < 16; i++) {
      const t = 0.08 + (i / 16) * 0.78;
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const r = Math.pow(1 - t, 0.92) * 3.62 + 0.22;
      const angle = i * goldenAngle + 2.15;

      const wrap = new THREE.Group();
      const bell = new THREE.Mesh(bellGeo, this.bellGoldMat);
      const clapper = new THREE.Mesh(clapperGeo, this.bellGoldMat);
      clapper.position.y = -0.105;
      const miniBow = createSilkBow(this.branchBowMat, 0.58, false);
      miniBow.position.y = 0.14;
      wrap.add(bell, clapper, miniBow);
      wrap.rotation.y = -angle;

      registerDetail(wrap, bell, new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), angle, 'bell', 0.92);
    }

    // 3. 18 Intricate Pierced 3D Crystal Snowflake Medallions
    for (let i = 0; i < 18; i++) {
      const t = 0.1 + (i / 18) * 0.8;
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const r = Math.pow(1 - t, 0.91) * 3.76 + 0.24;
      const angle = i * goldenAngle + 3.65;

      const flake = createCrystalSnowflakeMesh(this.snowflakeCrystalMat);
      flake.rotation.y = -angle + Math.PI / 2;

      registerDetail(
        flake,
        flake.children[0],
        new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
        angle,
        'snowflake',
        0.72 + (i % 3) * 0.15
      );
    }

    // 4. 14 Vintage Clip-On European Christmas Candles with Flickering Golden Flames
    for (let i = 0; i < 14; i++) {
      const t = 0.14 + (i / 14) * 0.72;
      const y = TREE_BASE_Y + t * TREE_HEIGHT + 0.06;
      const r = Math.pow(1 - t, 0.92) * 3.74 + 0.24;
      const angle = i * goldenAngle + 4.95;

      const { group: candleGroup, flame } = createVintageCandle(this.bellGoldMat, waxMat, flameMat);
      this.candleFlames.push({ mesh: flame, phase: Math.random() * Math.PI * 2 });

      registerDetail(
        candleGroup,
        candleGroup.children[1],
        new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r),
        angle,
        'candle',
        0.95
      );
    }

    // 5. 14 Sculpted Velvet & Satin Bows pinned along outer garland swags
    for (let i = 0; i < 14; i++) {
      const t = 0.12 + (i / 14) * 0.76;
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const r = Math.pow(1 - t, 0.92) * 3.72 + 0.22;
      const angle = i * goldenAngle + 1.45;

      const mat = i % 2 === 0 ? this.branchBowMat : this.bellGoldMat;
      const bow = createSilkBow(mat, 1.05, true);
      bow.rotation.y = -angle + Math.PI / 2;
      bow.rotation.x = 0.35;

      registerDetail(bow, bow.children[0], new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), angle, 'bow', 1.0);
    }
  }

  buildPhotoFrames() {
    // Mounted in scene root so each frame smoothly detaches from its rotating branch and flies right up to the camera!
    this.photoGroup = new THREE.Group();
    this.scene.add(this.photoGroup);

    this.photoFrameGoldMat = new THREE.MeshPhysicalMaterial({
      color: '#f2cc84',
      emissive: '#92400e',
      emissiveIntensity: 0.16,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.9,
      envMapIntensity: 1.9,
    });

    this.photoRibbonMat = new THREE.MeshPhysicalMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.18,
      roughness: 0.36,
      metalness: 0.18,
      clearcoat: 0.45,
    });

    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL || './';

    // Staggered heights & 60° azimuth intervals so 3 keepsake frames are always invitingly visible from any angle
    const HEIGHT_SLOTS = [0.24, 0.56, 0.34, 0.66, 0.28, 0.5];

    MEMORY_PHOTOS.forEach((meta, i) => {
      const embeddedSrc = typeof window !== 'undefined' && window.__EMBEDDED_MEMORIES__?.[meta.file];
      const tex = loader.load(embeddedSrc || `${base}${meta.file}`);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

      const { group, glowMat, photoMat, matMaterial } = createKeepsakeFrameMesh({
        photoTexture: tex,
        title: meta.title,
        subtitle: meta.subtitle,
        frameGoldMat: this.photoFrameGoldMat,
        ribbonMat: this.photoRibbonMat,
        photoIndex: i,
      });

      const t = HEIGHT_SLOTS[i % HEIGHT_SLOTS.length];
      const y = TREE_BASE_Y + t * TREE_HEIGHT;
      const angle = (i / MEMORY_PHOTOS.length) * Math.PI * 2 + 0.32;
      const r = Math.pow(1 - t, 0.91) * 3.84 + 0.32;

      const localPos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

      // Compute local outward-facing orientation so photo faces cleanly out from the tree cone
      const dummy = new THREE.Object3D();
      dummy.position.copy(localPos);
      dummy.lookAt(Math.cos(angle) * (r + 5), y + 0.45, Math.sin(angle) * (r + 5));
      const localQuat = dummy.quaternion.clone();

      group.position.copy(localPos);
      group.quaternion.copy(localQuat);
      this.photoGroup.add(group);

      group.traverse((obj) => {
        if (obj.isMesh && obj.userData?.isPhoto) {
          this.photoHitMeshes.push(obj);
        }
      });

      // Formation-specific keepsake photo framing!
      const galaxyPos = sampleGalaxyPoint(i % 4, 5.2 + (i % 2) * 1.4, 0);
      // Heart mode: 6 photos gracefully framing the outside halo of the giant beating 3D Heart!
      const heartArcAng = -0.92 + (i / 5) * 1.84;
      const heartPos = new THREE.Vector3(Math.sin(heartArcAng) * 6.9, 1.35 + Math.cos(heartArcAng) * 2.2 - 0.8, Math.cos(heartArcAng) * 1.6 - 1.1);
      // Snowflake mode: 6 photos perched symmetrically right at the 6 crystalline outer tips!
      const tipAng = (i / 6) * Math.PI * 2 + Math.PI / 2;
      const flakePos = new THREE.Vector3(Math.cos(tipAng) * 5.85, Math.sin(tipAng) * 5.85 + 1.25, 0.25);

      this.photoFrames.push({
        index: i,
        meta: { ...meta },
        defaultMeta: { ...meta },
        defaultTexture: tex,
        group,
        glowMat,
        photoMat,
        matMaterial,
        localPos,
        localQuat,
        galaxyPos,
        heartPos,
        flakePos,
        hNorm: t,
        angle,
        orbitRadius: 6.1,
        orbitY: 1.05 + ((i % 2 === 0 ? 1 : -1) * 0.55),
        focusProgress: 0,
        phase: Math.random() * Math.PI * 2,
      });
    });
  }

  buildCrownStar() {
    this.starGroup = new THREE.Group();
    this.starGroup.position.set(0, STAR_APEX_Y + 0.16, 0);
    this.treeRoot.add(this.starGroup);

    // Sculpted 3D Particle Heart Crown matching "tree.tip = heart(dust);" (1,350 sparkling crystals!)
    const HEART_COUNT = 1350;
    const hPos = new Float32Array(HEART_COUNT * 3);
    const hSize = new Float32Array(HEART_COUNT);
    const hPhase = new Float32Array(HEART_COUNT);
    const hEdge = new Float32Array(HEART_COUNT);

    for (let i = 0; i < HEART_COUNT; i++) {
      const u = Math.random() * Math.PI * 2;
      // 68% crisp outer silhouette rim so the twin-lobed heart shape reads unmistakably!
      const isRim = i < 920;
      const fill = isRim ? 0.94 + Math.random() * 0.07 : 0.22 + Math.pow(Math.random(), 0.72) * 0.72;
      const s = Math.sin(u);
      const scale = 0.056;
      const hx = 16 * s * s * s * scale * fill;
      const hy = (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * scale * fill;
      const puff = Math.sqrt(Math.max(0.02, 1 - fill * fill)) * 0.14;
      const hz = (Math.random() - 0.5) * 2.0 * puff + (isRim ? (Math.random() - 0.5) * 0.04 : 0);

      hPos[i * 3] = hx;
      hPos[i * 3 + 1] = hy;
      hPos[i * 3 + 2] = hz;
      hSize[i] = isRim ? 0.115 + Math.random() * 0.085 : 0.07 + Math.random() * 0.07;
      hPhase[i] = Math.random() * Math.PI * 2;
      hEdge[i] = isRim ? 1.0 : fill * 0.7;
    }

    const heartGeo = new THREE.BufferGeometry();
    heartGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    heartGeo.setAttribute('aSize', new THREE.BufferAttribute(hSize, 1));
    heartGeo.setAttribute('aPhase', new THREE.BufferAttribute(hPhase, 1));
    heartGeo.setAttribute('aEdge', new THREE.BufferAttribute(hEdge, 1));

    this.heartCrownUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uReveal: { value: 0 },
      uAudioEnergy: { value: 0 },
      uColorA: { value: new THREE.Color('#f48ec5') },
      uColorB: { value: this.currentColors.starColor.clone() },
    };

    const heartMat = new THREE.ShaderMaterial({
      vertexShader: HEART_CROWN_VERT,
      fragmentShader: HEART_CROWN_FRAG,
      uniforms: this.heartCrownUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.heartCrownPoints = new THREE.Points(heartGeo, heartMat);
    this.starGroup.add(this.heartCrownPoints);

    // Subtle soft glowing pearl halo inside the heart crown
    this.heartHaloMat = new THREE.SpriteMaterial({
      map: this.softGlowTex,
      color: '#ffd6eb',
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const heartHalo = new THREE.Sprite(this.heartHaloMat);
    heartHalo.scale.set(2.25, 2.25, 1);
    this.starGroup.add(heartHalo);

    // Whisper-delicate Volumetric Starlight Beam
    this.godrayUniforms = {
      uColor: { value: this.currentColors.starColor.clone() },
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    };
    const godrayMat = new THREE.ShaderMaterial({
      vertexShader: GODRAY_VERT,
      fragmentShader: GODRAY_FRAG,
      uniforms: this.godrayUniforms,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const beamGeo = new THREE.ConeGeometry(2.5, 8.2, 32, 1, true);
    this.godrayMesh = new THREE.Mesh(beamGeo, godrayMat);
    this.godrayMesh.position.y = -3.9;
    this.starGroup.add(this.godrayMesh);
  }

  buildGiftBoxes() {
    this.giftGroup = new THREE.Group();
    this.treeRoot.add(this.giftGroup);

    // Procedural couture wrapping paper textures + satin metallic ribbons
    const COUTURE_STYLES = [
      { base: '#7c1720', foil: '#f5d08a', ribbon: '#f5d08a', pattern: 'stripes' },  // Imperial Burgundy + 24K Gold
      { base: '#064e3b', foil: '#fde68a', ribbon: '#fde68a', pattern: 'stars' },    // Royal Pine Velvet + Champagne Stars
      { base: '#172554', foil: '#cbd5e1', ribbon: '#e2e8f0', pattern: 'diamond' },  // Midnight Sapphire + Platinum Lattice
      { base: '#bfa37a', foil: '#7c2d12', ribbon: '#b91c1c', pattern: 'dots' },     // Antique Champagne Linen + Crimson Satin
      { base: '#4c1d6e', foil: '#f5d0fe', ribbon: '#f5d08a', pattern: 'stars' },    // Velvet Plum + Rose Gold Foil
      { base: '#8c2f10', foil: '#fde68a', ribbon: '#f5d08a', pattern: 'stripes' },  // Warm Cognac + Champagne Twill
    ];

    const styleMats = COUTURE_STYLES.map((st) => {
      const tex = createGiftWrapTexture(st.base, st.foil, st.pattern);
      return {
        boxMat: new THREE.MeshPhysicalMaterial({
          map: tex,
          emissive: st.base,
          emissiveIntensity: 0.04,
          roughness: 0.52,
          metalness: 0.08,
          clearcoat: 0.25,
          clearcoatRoughness: 0.38,
          envMapIntensity: 0.85,
        }),
        ribbonMat: new THREE.MeshPhysicalMaterial({
          color: st.ribbon,
          emissive: st.ribbon,
          emissiveIntensity: 0.12,
          roughness: 0.18,
          metalness: 0.88,
          clearcoat: 0.85,
          envMapIntensity: 1.5,
        }),
      };
    });

    const tagMat = new THREE.MeshStandardMaterial({
      color: '#fff8eb',
      roughness: 0.55,
      metalness: 0.05,
    });

    const innerStarMat = new THREE.MeshBasicMaterial({
      color: '#fff3c4',
    });

    // Helper: tag every child mesh with its giftIndex for reliable click raycasting
    const markGiftHit = (root, giftIndex) => {
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData = { isGift: true, giftIndex };
        }
      });
    };

    // Helper: create a beveled rounded couture box OR cylindrical Parisian hat-box
    const createSingleGift = ({ kind, w, h, d, styleIdx, pos, rotY, hasTag = true }) => {
      const giftIndex = this.giftBoxes.length;
      const { boxMat, ribbonMat } = styleMats[styleIdx % styleMats.length];

      const wrapper = new THREE.Group();
      wrapper.position.copy(pos);
      wrapper.rotation.y = rotY;

      const lidGroup = new THREE.Group();
      let lidBaseY = h * 0.5 + 0.03;

      if (kind === 'hatbox') {
        // Parisian Cylindrical Hat-Box Drum
        const radius = w * 0.52;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, h, 32), boxMat);
        wrapper.add(body);

        // Satin waist band + vertical metallic ribbon
        const waist = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.008, radius + 0.008, h * 0.2, 32), ribbonMat);
        const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.015, 16), ribbonMat);
        seal.rotation.x = Math.PI / 2;
        seal.position.set(0, 0, radius + 0.012);
        wrapper.add(waist, seal);

        // Overhanging beveled cylindrical lid
        lidBaseY = h * 0.5 + 0.025;
        const lidH = 0.09;
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.032, radius + 0.032, lidH, 32), boxMat);
        const lidRim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.032, 0.011, 8, 36), ribbonMat);
        lidRim.rotation.x = Math.PI / 2;
        lidRim.position.y = -lidH * 0.42;
        lidGroup.add(lid, lidRim);

        const bow = createSilkBow(ribbonMat, Math.max(0.8, radius * 2.5), true);
        bow.position.y = lidH * 0.5 + 0.006;
        lidGroup.add(bow);
      } else {
        // Rounded Beveled Couture Box (Square, Tall, or Wide Rectangular)
        const body = new THREE.Mesh(createRoundedBoxGeometry(w, h, d, 0.036), boxMat);
        wrapper.add(body);

        const stripW = Math.min(w, d) * 0.13;
        const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, h + 0.006, stripW), ribbonMat);
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(stripW, h + 0.006, d + 0.012), ribbonMat);
        wrapper.add(r1, r2);

        // Rounded beveled overhanging lid + cross ribbons + sculpted silk bow with cascading tails
        const lidH = 0.082;
        lidBaseY = h * 0.5 + 0.024;
        const lid = new THREE.Mesh(createRoundedBoxGeometry(w + 0.048, lidH, d + 0.048, 0.038), boxMat);
        const lidR1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.056, lidH + 0.008, stripW), ribbonMat);
        const lidR2 = new THREE.Mesh(new THREE.BoxGeometry(stripW, lidH + 0.008, d + 0.056), ribbonMat);
        lidGroup.add(lid, lidR1, lidR2);

        const bowScale = THREE.MathUtils.clamp(Math.min(w, d) * 1.95, 0.72, 1.32);
        const bow = createSilkBow(ribbonMat, bowScale, true);
        bow.position.y = lidH * 0.5 + 0.006;
        lidGroup.add(bow);

        if (hasTag) {
          const tag = createGiftTag(tagMat, ribbonMat);
          tag.position.set(w * 0.24, lidH * 0.5 + 0.01, d * 0.22);
          tag.rotation.y = 0.45;
          lidGroup.add(tag);
        }
      }

      lidGroup.position.y = lidBaseY;
      wrapper.add(lidGroup);

      // Hidden radiant star-heart nestled inside the gift box (shines warmly when popped open!)
      const innerStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), innerStarMat);
      innerStar.position.y = h * 0.22;
      innerStar.scale.setScalar(0.001);
      wrapper.add(innerStar);

      markGiftHit(wrapper, giftIndex);
      this.giftGroup.add(wrapper);

      this.giftBoxes.push({
        group: wrapper,
        lid: lidGroup,
        innerStar,
        baseY: wrapper.position.y,
        lidBaseY,
        popEnergy: 0,
      });

      return { topY: pos.y + h * 0.5 + 0.07 };
    };

    // Curated Architectural Gift Ensemble: 6 natural organic clusters around the velvet skirt (16 total gifts!)
    const floorY = TREE_BASE_Y - 0.06;
    const CLUSTERS = [
      // Cluster 1 (Front-Right Hero Stack: Wide Burgundy Box + Tilted Ivory Top Box + Small Hatbox)
      { angle: 0.48, dist: 2.68, kind: 'box', w: 0.76, h: 0.42, d: 0.62, style: 0, rot: 0.35, stack: { w: 0.44, h: 0.34, d: 0.44, style: 3, rot: 0.85 } },
      { angle: 0.78, dist: 3.18, kind: 'hatbox', w: 0.56, h: 0.44, d: 0.56, style: 1, rot: 0.2 },

      // Cluster 2 (Front-Left Couture Group: Tall Sapphire Box + Cylindrical Drum + Mini Jewelry Box)
      { angle: 2.25, dist: 2.74, kind: 'box', w: 0.56, h: 0.62, d: 0.56, style: 2, rot: -0.45 },
      { angle: 2.58, dist: 3.16, kind: 'hatbox', w: 0.62, h: 0.38, d: 0.62, style: 0, rot: 0.6 },
      { angle: 1.94, dist: 3.24, kind: 'box', w: 0.38, h: 0.28, d: 0.36, style: 3, rot: 0.9, hasTag: false },

      // Cluster 3 (Front-Center Accent Pair framed cleanly above dock)
      { angle: 1.38, dist: 2.86, kind: 'box', w: 0.68, h: 0.38, d: 0.52, style: 1, rot: 0.18, stack: { w: 0.38, h: 0.28, d: 0.38, style: 5, rot: -0.42 } },
      { angle: 1.66, dist: 3.28, kind: 'box', w: 0.42, h: 0.32, d: 0.42, style: 4, rot: 0.55 },

      // Cluster 4 (Right-Side Stacked Tower + Hatbox)
      { angle: -0.58, dist: 2.75, kind: 'box', w: 0.64, h: 0.46, d: 0.64, style: 4, rot: 0.2, stack: { w: 0.4, h: 0.32, d: 0.4, style: 0, rot: 0.72 } },
      { angle: -0.22, dist: 3.18, kind: 'box', w: 0.46, h: 0.34, d: 0.38, style: 3, rot: -0.3 },

      // Cluster 5 (Back-Left Royal Trio)
      { angle: 3.55, dist: 2.78, kind: 'box', w: 0.72, h: 0.44, d: 0.58, style: 5, rot: 0.4 },
      { angle: 3.92, dist: 3.14, kind: 'hatbox', w: 0.58, h: 0.48, d: 0.58, style: 2, rot: -0.1 },

      // Cluster 6 (Back-Right Stack)
      { angle: -1.65, dist: 2.82, kind: 'box', w: 0.66, h: 0.42, d: 0.58, style: 1, rot: 0.6, stack: { w: 0.42, h: 0.3, d: 0.42, style: 3, rot: 1.05 } },
      { angle: -1.24, dist: 3.22, kind: 'box', w: 0.48, h: 0.48, d: 0.48, style: 0, rot: -0.25 },
    ];

    for (const c of CLUSTERS) {
      const gx = Math.cos(c.angle) * c.dist;
      const gz = Math.sin(c.angle) * c.dist;
      const basePos = new THREE.Vector3(gx, floorY + c.h * 0.5, gz);

      const res = createSingleGift({
        kind: c.kind,
        w: c.w,
        h: c.h,
        d: c.d,
        styleIdx: c.style,
        pos: basePos,
        rotY: c.rot,
        hasTag: c.hasTag !== false,
      });

      // Add charming stacked upper gift box perched atop the base box
      if (c.stack) {
        const st = c.stack;
        const topPos = new THREE.Vector3(gx, res.topY + st.h * 0.5, gz);
        createSingleGift({
          kind: 'box',
          w: st.w,
          h: st.h,
          d: st.d,
          styleIdx: st.style,
          pos: topPos,
          rotY: st.rot,
          hasTag: true,
        });
      }
    }
  }

  buildMagicWandOrb() {
    // 3D golden starlight orb that follows the user's pointing index finger in real time!
    this.wandGroup = new THREE.Group();
    this.wandGroup.visible = false;

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      })
    );
    this.wandLight = new THREE.PointLight(0xfde68a, 3.0, 9, 1.6);
    this.wandGroup.add(core, halo, this.wandLight);
    this.scene.add(this.wandGroup);
  }

  buildSnowAndFireflies() {
    // 3-Layer Depth-of-Field Cinematic Winter Snow Scene (5,200 snowflakes total!)
    const SNOW_COUNT = 5200;
    const pos = new Float32Array(SNOW_COUNT * 3);
    const aSize = new Float32Array(SNOW_COUNT);
    const aSpeed = new Float32Array(SNOW_COUNT);
    const aPhase = new Float32Array(SNOW_COUNT);
    const aDrift = new Float32Array(SNOW_COUNT);
    const aLayer = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      if (i < 2600) {
        // Layer 0: Distant fine wintry snowfall across entire sky
        pos[i * 3] = (Math.random() - 0.5) * 36.0;
        pos[i * 3 + 1] = -5.5 + Math.random() * 26.0;
        pos[i * 3 + 2] = -18.0 + Math.random() * 24.0;
        aSize[i] = 0.115 + Math.random() * 0.13;
        aSpeed[i] = 0.56 + Math.random() * 0.68;
        aDrift[i] = 0.25 + Math.random() * 0.55;
        aLayer[i] = 0.0;
      } else if (i < 4500) {
        // Layer 1: Mid-ground crisp 6-point sparkling snow crystals around the tree
        const r = 1.4 + Math.sqrt(Math.random()) * 16.5;
        const ang = Math.random() * Math.PI * 2;
        pos[i * 3] = Math.cos(ang) * r;
        pos[i * 3 + 1] = -5.5 + Math.random() * 26.0;
        pos[i * 3 + 2] = Math.sin(ang) * r;
        aSize[i] = 0.19 + Math.random() * 0.23;
        aSpeed[i] = 0.76 + Math.random() * 0.82;
        aDrift[i] = 0.42 + Math.random() * 0.85;
        aLayer[i] = 1.0;
      } else {
        // Layer 2: Foreground soft out-of-focus snow bokeh orbs near camera
        pos[i * 3] = (Math.random() - 0.5) * 24.0;
        pos[i * 3 + 1] = -5.5 + Math.random() * 26.0;
        pos[i * 3 + 2] = 5.5 + Math.random() * 11.5;
        aSize[i] = 0.34 + Math.random() * 0.32;
        aSpeed[i] = 1.0 + Math.random() * 0.95;
        aDrift[i] = 0.55 + Math.random() * 0.95;
        aLayer[i] = 2.0;
      }
      aPhase[i] = Math.random() * Math.PI * 2;
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    snowGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
    snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    snowGeo.setAttribute('aDrift', new THREE.BufferAttribute(aDrift, 1));
    snowGeo.setAttribute('aLayer', new THREE.BufferAttribute(aLayer, 1));

    this.snowUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: this.pixelRatio },
      uSnowIntensity: { value: 0.06 },
      uWindStrength: { value: 0.58 },
    };

    const snowMat = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      uniforms: this.snowUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.snowParticles = new THREE.Points(snowGeo, snowMat);
    this.snowParticles.frustumCulled = false;
    this.scene.add(this.snowParticles);

    const FLY_COUNT = 220;
    const fPos = new Float32Array(FLY_COUNT * 3);
    this.fireflyMeta = [];
    for (let i = 0; i < FLY_COUNT; i++) {
      const r = 2.8 + Math.random() * 6.8;
      const ang = Math.random() * Math.PI * 2;
      const y = -3.8 + Math.random() * 11.2;
      fPos[i * 3] = Math.cos(ang) * r;
      fPos[i * 3 + 1] = y;
      fPos[i * 3 + 2] = Math.sin(ang) * r;
      this.fireflyMeta.push({
        r,
        ang,
        y,
        speedAng: (0.08 + Math.random() * 0.16) * (Math.random() < 0.5 ? 1 : -1),
        speedY: 0.14 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.fireflyGeo = new THREE.BufferGeometry();
    this.fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      color: this.currentColors.accentA.clone(),
      size: 0.3,
      map: this.softGlowTex,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.fireflies = new THREE.Points(this.fireflyGeo, this.fireflyMat);
    this.scene.add(this.fireflies);
  }

  buildDynamicFXPool() {
    this.MAX_FX = 6500;
    this.fxCursor = 0;

    this.fxPos = new Float32Array(this.MAX_FX * 3);
    this.fxVel = new Float32Array(this.MAX_FX * 3);
    this.fxCol = new Float32Array(this.MAX_FX * 3);
    this.fxSize = new Float32Array(this.MAX_FX);
    this.fxAlpha = new Float32Array(this.MAX_FX);
    this.fxLife = new Float32Array(this.MAX_FX);
    this.fxMaxLife = new Float32Array(this.MAX_FX);
    this.fxGravity = new Float32Array(this.MAX_FX);
    this.fxDrag = new Float32Array(this.MAX_FX);
    this.fxTwinkle = new Float32Array(this.MAX_FX);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.fxPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.fxCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.fxSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.fxAlpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 50);

    const mat = new THREE.ShaderMaterial({
      vertexShader: FIREWORK_PARTICLE_VERT,
      fragmentShader: FIREWORK_PARTICLE_FRAG,
      uniforms: {
        uPixelRatio: { value: this.pixelRatio },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.fxPoints = new THREE.Points(geo, mat);
    this.fxPoints.frustumCulled = false;
    this.scene.add(this.fxPoints);
  }

  spawnFXParticle({
    x, y, z,
    vx, vy, vz,
    color,
    size = 0.22,
    life = 1.5,
    gravity = -2.2,
    drag = 0.97,
    twinkle = 0.0,
  }) {
    const idx = this.fxCursor;
    this.fxCursor = (this.fxCursor + 1) % this.MAX_FX;
    const i3 = idx * 3;

    this.fxPos[i3] = x;
    this.fxPos[i3 + 1] = y;
    this.fxPos[i3 + 2] = z;

    this.fxVel[i3] = vx;
    this.fxVel[i3 + 1] = vy;
    this.fxVel[i3 + 2] = vz;

    this.fxCol[i3] = color.r;
    this.fxCol[i3 + 1] = color.g;
    this.fxCol[i3 + 2] = color.b;

    this.fxSize[idx] = size;
    this.fxAlpha[idx] = 1.0;
    this.fxLife[idx] = life;
    this.fxMaxLife[idx] = life;
    this.fxGravity[idx] = gravity;
    this.fxDrag[idx] = drag;
    this.fxTwinkle[idx] = twinkle;
  }

  // ---------- REAL-TIME HAND GESTURE INPUT ----------

  setHandMode(active) {
    this.handModeActive = active;
    if (!active) {
      this.handDetected = false;
      this.handGesture = 'none';
      this.targetGestureSpread = 0;
      this.handRotateVel = 0;
      this.handWandActive = false;
      this.wandGroup.visible = false;
      if (this.pinchFocusedPhoto) {
        this.closeFocusedPhoto();
      }
      this.controls.autoRotate = this.autoRotate;
    }
  }

  getFrontMostPhotoIndex() {
    if (this.photoFrames.length === 0) return -1;
    let bestIdx = 0;
    let bestScore = -Infinity;
    const camPos = this.camera.position;
    const camForward = new THREE.Vector3();
    this.camera.getWorldDirection(camForward);
    const toPhoto = new THREE.Vector3();

    for (let i = 0; i < this.photoFrames.length; i++) {
      const pf = this.photoFrames[i];
      toPhoto.copy(pf.group.position).sub(camPos);
      const dist = toPhoto.length();
      toPhoto.normalize();
      // Favor photos closest to the camera AND nearest screen center
      const align = toPhoto.dot(camForward);
      const score = align * 4.0 - dist * 0.14;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  focusPhoto(index, byPinch = false) {
    if (index < 0 || index >= this.photoFrames.length) return;
    const changed = this.focusedPhotoIndex !== index;
    this.focusedPhotoIndex = index;
    this.pinchFocusedPhoto = byPinch;
    if (changed) {
      const pf = this.photoFrames[index];
      this.audio?.playInteractionChime(0.65);
      this.spawnSparkBurst(pf.group.position, 48, 3.0, this.currentColors.starColor.clone());
      this.onPhotoFocusChange({
        index,
        total: this.photoFrames.length,
        meta: pf.meta,
        byPinch,
      });
    }
  }

  closeFocusedPhoto() {
    if (this.focusedPhotoIndex === -1) return;
    this.focusedPhotoIndex = -1;
    this.pinchFocusedPhoto = false;
    this.onPhotoFocusChange(null);
  }

  stepPhoto(delta) {
    if (this.photoFrames.length === 0) return;
    if (this.focusedPhotoIndex >= 0) {
      const next = (this.focusedPhotoIndex + delta + this.photoFrames.length) % this.photoFrames.length;
      this.focusPhoto(next, this.pinchFocusedPhoto);
    } else {
      // If browsing the tree, spin smoothly toward the next photo on left/right!
      this.spinTreeBy(delta * (Math.PI / 3));
    }
  }

  spinTreeBy(deltaRad) {
    // Negative deltaRad = front of tree spins LEFT (counter-clockwise from top);
    // Positive deltaRad = front of tree spins RIGHT (clockwise from top).
    this.spinInertia = THREE.MathUtils.clamp(this.spinInertia + deltaRad * 2.1, -6.5, 6.5);
    this.audio?.playInteractionChime(0.45);
  }

  /**
   * Replaces a hanging 3D Polaroid frame's artwork & handwritten caption with a user-uploaded image!
   * Auto center-crops any landscape/portrait photo into a crisp 768x768 square texture (zero distortion).
   */
  updatePhotoFrame(index, imgElement, customTitle = '', customSubtitle = 'MY MEMORY 2026') {
    const pf = this.photoFrames[index];
    if (!pf || !imgElement) return;

    const size = 768;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const iw = imgElement.naturalWidth || imgElement.width || size;
    const ih = imgElement.naturalHeight || imgElement.height || size;
    const minSide = Math.min(iw, ih);
    const sx = (iw - minSide) * 0.5;
    const sy = (ih - minSide) * 0.5;
    ctx.drawImage(imgElement, sx, sy, minSide, minSide, 0, 0, size, size);

    const newTex = new THREE.CanvasTexture(canvas);
    newTex.colorSpace = THREE.SRGBColorSpace;
    newTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    newTex.needsUpdate = true;

    if (pf.photoMat.map && pf.photoMat.map !== pf.defaultTexture) {
      pf.photoMat.map.dispose();
    }
    pf.photoMat.map = newTex;
    pf.photoMat.needsUpdate = true;

    const cleanTitle = (customTitle || `专属记忆 ${index + 1}`).trim().slice(0, 14);
    const cleanSub = (customSubtitle || 'MY MEMORY 2026').trim().slice(0, 22);
    pf.meta = { ...pf.meta, title: cleanTitle, subtitle: cleanSub, isCustom: true };

    if (pf.matMaterial) {
      const nextMatTex = createPolaroidMatTexture(cleanTitle, cleanSub);
      pf.matMaterial.map?.dispose();
      pf.matMaterial.map = nextMatTex;
      pf.matMaterial.needsUpdate = true;
    }

    this.spawnSparkBurst(pf.group.position, 55, 3.2, this.currentColors.starColor.clone());
    this.audio?.playInteractionChime(0.7);

    // Refresh caption pill immediately if this frame is currently enlarged!
    if (this.focusedPhotoIndex === index) {
      this.onPhotoFocusChange({
        index,
        total: this.photoFrames.length,
        meta: pf.meta,
        byPinch: this.pinchFocusedPhoto,
      });
    }
  }

  resetAllPhotos() {
    this.photoFrames.forEach((pf, i) => {
      if (pf.photoMat.map && pf.photoMat.map !== pf.defaultTexture) {
        pf.photoMat.map.dispose();
      }
      pf.photoMat.map = pf.defaultTexture;
      pf.photoMat.needsUpdate = true;
      pf.meta = { ...pf.defaultMeta };
      if (pf.matMaterial) {
        const nextMatTex = createPolaroidMatTexture(pf.defaultMeta.title, pf.defaultMeta.subtitle);
        pf.matMaterial.map?.dispose();
        pf.matMaterial.map = nextMatTex;
        pf.matMaterial.needsUpdate = true;
      }
      if (this.focusedPhotoIndex === i) {
        this.onPhotoFocusChange({
          index: i,
          total: this.photoFrames.length,
          meta: pf.meta,
          byPinch: this.pinchFocusedPhoto,
        });
      }
    });
    this.triggerTreePulse(new THREE.Vector3(0, 1.0, 0), true);
  }

  applyHandGesture(handState) {
    if (!this.handModeActive) return;

    const prevGesture = this.handGesture;
    this.handDetected = handState.detected;
    this.handGesture = handState.gesture;

    if (!handState.detected) {
      this.handWandActive = false;
      this.handRotateVel = 0;
      if (this.pinchFocusedPhoto) {
        this.closeFocusedPhoto();
      }
      return;
    }

    // 1. Pinch Gesture -> Reliably detach & enlarge the front-most keepsake photo!
    if (handState.gesture === 'pinch') {
      if (this.focusedPhotoIndex === -1) {
        const frontIdx = this.getFrontMostPhotoIndex();
        if (frontIdx >= 0) {
          this.focusPhoto(frontIdx, true);
        }
      } else {
        this.pinchFocusedPhoto = true;
      }
      this.handParallax.set(handState.handX * 0.28, handState.handY * 0.22);
      this.handRotateVel = 0;
    } else {
      if (this.pinchFocusedPhoto) {
        this.closeFocusedPhoto();
      }
      // 2. Open-Palm Left/Right Flick Momentum + Edge Steering
      if (Math.abs(handState.flickImpulse || 0) > 0.05) {
        this.spinInertia = THREE.MathUtils.clamp(
          this.spinInertia * 0.55 + handState.flickImpulse * 1.15,
          -6.5,
          6.5
        );
      }
      this.handRotateVel = handState.rotateVel || 0;
    }

    // 3. Continuous Analog Spread & Explicit Fist -> Always Reassemble into Christmas Tree!
    if (handState.gesture === 'fist') {
      this.targetGestureSpread = 0.0;
      // Ensure Fist ALWAYS snaps back to Tree (formation 0), never stuck in Snowflake/Heart/Galaxy!
      if (this.formationIndex !== 0) {
        this.formationIndex = 0;
        this.targetMorph.set(1, 0, 0, 0);
      }
      if (prevGesture !== 'fist' && performance.now() - this.lastGestureChime > 600) {
        this.lastGestureChime = performance.now();
        this.triggerTreePulse(new THREE.Vector3(0, 0.8, 0), true);
      }
    } else if (handState.gesture === 'open') {
      const isFlickingFast = Math.abs(handState.flickImpulse || 0) > 1.2;
      if (!isFlickingFast) {
        this.targetGestureSpread = THREE.MathUtils.clamp((handState.spread - 0.28) * 1.25, 0.0, 1.0);
      }
    } else if (handState.gesture === 'one' || handState.gesture === 'love' || handState.gesture === 'three') {
      // Keep formation silhouettes razor-sharp when switching via 1 / 🤟 / 3 fingers!
      this.targetGestureSpread = 0.0;
    }

    this.handTargetTiltX = THREE.MathUtils.clamp(handState.handY * 0.16, -0.16, 0.18);

    // 4. Index Finger 3D Magic Wand Tracking (active when pointing ☝️)
    if (handState.gesture === 'one') {
      this.handWandActive = true;
      this.handWandNDC.set(handState.indexX, handState.indexY);
    } else {
      this.handWandActive = false;
    }
  }

  // ---------- PUBLIC UI & INTERACTIVE ACTIONS ----------

  setTheme(index) {
    if (index < 0 || index >= THEMES.length) return;
    this.themeIndex = index;
    const theme = THEMES[index];
    this.targetColors = createThemeColors(theme);
    this.targetBloomStrength = theme.bloomStrength;
    this.triggerTreePulse(new THREE.Vector3(0, 0.6, 0), false);
  }

  cycleTheme() {
    const next = (this.themeIndex + 1) % THEMES.length;
    this.setTheme(next);
    return next;
  }

  setFormation(index) {
    if (index < 0 || index >= FORMATIONS.length) return;
    this.formationIndex = index;
    const w = FORMATIONS[index].weights;
    this.targetMorph.set(w[0], w[1], w[2], w[3]);
    this.targetGestureSpread = 0;
    this.triggerTreePulse(new THREE.Vector3(0, 1.0, 0), false);
    this.audio?.playInteractionChime(0.3 + index * 0.2);
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
    if (!this.handModeActive || !this.handDetected) {
      this.controls.autoRotate = enabled;
    }
  }

  resetCamera() {
    this.userInteracted = false;
    this.targetGestureSpread = 0;
    this.treeRoot.rotation.set(0, 0, 0);
    this.camera.position.set(0, 3.0, 18.4);
    this.controls.target.set(0, 0.72, 0);
    this.controls.update();
  }

  setSnowMode(mode) {
    this.snowMode = mode;
    if (mode === 'blizzard') {
      this.targetSnowIntensity = 1.38;
      this.targetWindStrength = 1.35;
    } else if (mode === 'off') {
      this.targetSnowIntensity = 0.0;
      this.targetWindStrength = 0.2;
    } else {
      this.targetSnowIntensity = 1.0;
      this.targetWindStrength = 0.58;
    }
  }

  cycleSnowMode() {
    const order = ['gentle', 'blizzard', 'off'];
    const next = order[(order.indexOf(this.snowMode) + 1) % order.length];
    this.setSnowMode(next);
    return next;
  }

  startConjuringIntro() {
    this.closeFocusedPhoto();
    this.introActive = true;
    this.introElapsed = 0;
    this.buildProgress = 0;
    this.ribbonProgress = 0;
    this.heartReveal = 0;
    this.starCrowned = false;
    this.baseRippleFired = false;
    this.giftsPopped.clear();
    this.userInteracted = false;
    this.targetGestureSpread = 0;
    this.currentGestureSpread = 0;
    this.treeRoot.rotation.set(0, 0, 0);

    // Centered cinematic framing for gift.open -> spiral -> scatter -> gather -> tree + snow!
    this.camera.position.set(0, 1.55, 19.4);
    this.controls.target.set(0, 0.35, 0);
    this.controls.autoRotate = false;
    this.controls.update();

    this.treeUniforms.uBuildProgress.value = 0;
    this.ribbonUniforms.uBuildProgress.value = 0;
    this.heartCrownUniforms.uReveal.value = 0;
    this.snowUniforms.uSnowIntensity.value = 0.06;
    this.noelIntro?.reset();
    this.onIntroProgress(0);
    this.onIntroStateChange('playing');
  }

  replayIntro() {
    this.formationIndex = 0;
    this.targetMorph.set(1, 0, 0, 0);
    this.currentMorph.set(1, 0, 0, 0);
    this.startConjuringIntro();
  }

  skipIntro() {
    if (!this.introActive && this.buildProgress >= 1) return;
    this.introActive = false;
    this.introElapsed = 19.0;
    this.buildProgress = 1.0;
    this.ribbonProgress = 1.0;
    this.heartReveal = 1.0;
    this.starCrowned = true;
    this.treeUniforms.uBuildProgress.value = 1.0;
    this.ribbonUniforms.uBuildProgress.value = 1.0;
    this.heartCrownUniforms.uReveal.value = 1.0;
    this.snowUniforms.uSnowIntensity.value = this.targetSnowIntensity;
    this.auroraGroup.visible = true;
    this.iceGround.visible = true;
    if (this.fireflies) this.fireflies.visible = true;
    this.noelIntro?.setCompletedState();
    this.camera.position.set(0, 2.85, 18.4);
    this.controls.target.set(0, 0.72, 0);
    this.controls.autoRotate = this.autoRotate;
    this.controls.update();
    this.triggerTreePulse(new THREE.Vector3(0, STAR_APEX_Y, 0), false);
    this.onIntroProgress(19.0);
    this.onIntroStateChange('complete');
  }

  triggerTreePulse(origin, withChime = true) {
    this.pulseOrigin.copy(origin);
    this.pulseAge = 0;
    this.pulseActive = 1.0;
    this.rippleAge = 0;
    this.rippleActive = 1.0;
    this.starPulseBoost = 1.0;

    if (withChime) {
      const hNorm = THREE.MathUtils.clamp((origin.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
      this.audio?.playInteractionChime(hNorm);
    }
  }

  spawnSparkBurst(origin, count = 75, speed = 4.0, colorOverride = null) {
    const theme = THEMES[this.themeIndex];
    const palette = theme.fireworks.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const spd = speed * (0.35 + Math.random() * 0.85);
      const col = colorOverride || palette[Math.floor(Math.random() * palette.length)];

      this.spawnFXParticle({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.cos(phi) * spd + 0.8,
        vz: Math.sin(phi) * Math.sin(theta) * spd,
        color: col,
        size: 0.15 + Math.random() * 0.18,
        life: 0.85 + Math.random() * 0.85,
        gravity: -2.2,
        drag: 0.955,
        twinkle: 0.7,
      });
    }
  }

  launchFirework(targetPos = null) {
    const theme = THEMES[this.themeIndex];
    const palette = theme.fireworks.map((hex) => new THREE.Color(hex));
    const colorA = palette[Math.floor(Math.random() * palette.length)];
    const colorB = palette[Math.floor(Math.random() * palette.length)];

    let dest;
    if (targetPos) {
      dest = targetPos.clone();
    } else {
      const ang = Math.random() * Math.PI * 2;
      const dist = 4.2 + Math.random() * 6.5;
      dest = new THREE.Vector3(
        Math.cos(ang) * dist,
        6.2 + Math.random() * 4.5,
        Math.sin(ang) * dist - 1.5
      );
    }

    const start = new THREE.Vector3(dest.x * 0.75, TREE_BASE_Y + 0.2, dest.z * 0.75);
    const flightDuration = 0.65 + Math.random() * 0.32;
    const style = Math.floor(Math.random() * 4);

    this.rockets.push({
      start,
      dest,
      pos: start.clone(),
      age: 0,
      duration: flightDuration,
      colorA,
      colorB,
      style,
    });
  }

  detonateFirework(rocket) {
    const { dest, colorA, colorB, style } = rocket;
    this.audio?.playFireworkBurst();

    this.fireworkLight.position.copy(dest);
    this.fireworkLight.color.copy(colorA);
    this.fireworkLight.intensity = 9.5;

    const count = style === 2 ? 190 : 165;
    const tiltX = (Math.random() - 0.5) * 1.1;
    const tiltZ = (Math.random() - 0.5) * 1.1;

    for (let i = 0; i < count; i++) {
      let vx, vy, vz;
      let col = i % 3 === 0 ? colorB : colorA;
      let life = 1.45 + Math.random() * 0.9;
      let gravity = -2.2;
      let drag = 0.965;
      let size = 0.2 + Math.random() * 0.16;

      if (style === 0) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const shell = i < count * 0.35 ? 0.52 : 1.0;
        const spd = (4.6 + Math.random() * 1.8) * shell;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = Math.cos(phi) * spd;
        vz = Math.sin(phi) * Math.sin(theta) * spd;
      } else if (style === 1) {
        if (i < count * 0.7) {
          const ang = (i / (count * 0.7)) * Math.PI * 2 + Math.random() * 0.08;
          const spd = 5.4 + (Math.random() - 0.5) * 0.7;
          const rx = Math.cos(ang) * spd;
          const ry = (Math.random() - 0.5) * 0.55;
          const rz = Math.sin(ang) * spd;
          const y1 = ry * Math.cos(tiltX) - rz * Math.sin(tiltX);
          const z1 = ry * Math.sin(tiltX) + rz * Math.cos(tiltX);
          vx = rx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
          vy = rx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ);
          vz = z1;
        } else {
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const spd = 2.4 + Math.random() * 1.2;
          vx = Math.sin(phi) * Math.cos(theta) * spd;
          vy = Math.cos(phi) * spd;
          vz = Math.sin(phi) * Math.sin(theta) * spd;
          col = new THREE.Color('#ffffff');
        }
      } else if (style === 2) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const spd = 3.2 + Math.random() * 3.0;
        vx = Math.sin(phi) * Math.cos(theta) * spd;
        vy = Math.cos(phi) * spd + 1.4;
        vz = Math.sin(phi) * Math.sin(theta) * spd;
        gravity = -3.4;
        drag = 0.975;
        life = 1.9 + Math.random() * 0.9;
        col = new THREE.Color('#fde68a').lerp(colorA, Math.random() * 0.5);
      } else {
        const arm = i % 5;
        const t = Math.random();
        const baseAng = (arm / 5) * Math.PI * 2;
        const nextAng = ((arm + 1) / 5) * Math.PI * 2;
        const rOuter = 6.2;
        const rInner = 2.6;
        const midAng = (baseAng + nextAng) * 0.5;
        const seg = Math.random() < 0.5;
        const sx = seg
          ? THREE.MathUtils.lerp(Math.cos(baseAng) * rOuter, Math.cos(midAng) * rInner, t)
          : THREE.MathUtils.lerp(Math.cos(midAng) * rInner, Math.cos(nextAng) * rOuter, t);
        const sy = seg
          ? THREE.MathUtils.lerp(Math.sin(baseAng) * rOuter, Math.sin(midAng) * rInner, t)
          : THREE.MathUtils.lerp(Math.sin(midAng) * rInner, Math.sin(nextAng) * rOuter, t);
        vx = sx + (Math.random() - 0.5) * 0.55;
        vy = sy + (Math.random() - 0.5) * 0.55;
        vz = (Math.random() - 0.5) * 1.4;
        drag = 0.96;
      }

      this.spawnFXParticle({
        x: dest.x,
        y: dest.y,
        z: dest.z,
        vx,
        vy,
        vz,
        color: col,
        size,
        life,
        gravity,
        drag,
        twinkle: 0.85,
      });
    }
  }

  launchWish(text) {
    const cleanText = text.trim().slice(0, 28);
    if (!cleanText) return;

    this.audio?.playWishChime();

    const orbMat = new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.98,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), orbMat);

    const haloMat = new THREE.MeshBasicMaterial({
      color: this.currentColors.accentA.clone(),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), haloMat);
    orb.add(halo);
    this.scene.add(orb);

    this.wishesAscending.push({
      text: cleanText,
      mesh: orb,
      age: 0,
      duration: 3.1,
      startAngle: Math.random() * Math.PI * 2,
    });
  }

  popGiftBox(giftIndex) {
    const gift = this.giftBoxes[giftIndex];
    if (!gift) return;
    gift.popEnergy = 1.0;

    const origin = new THREE.Vector3();
    gift.group.getWorldPosition(origin);
    origin.y += 0.4;
    this.audio?.playWishChime();
    this.rippleAge = 0;
    this.rippleActive = 1.0;

    const theme = THEMES[this.themeIndex];
    const palette = theme.fireworks.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < 85; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spread = 0.4 + Math.random() * 2.1;
      this.spawnFXParticle({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.cos(ang) * spread,
        vy: 3.6 + Math.random() * 4.2,
        vz: Math.sin(ang) * spread,
        color: palette[Math.floor(Math.random() * palette.length)],
        size: 0.16 + Math.random() * 0.18,
        life: 1.2 + Math.random() * 0.8,
        gravity: -4.2,
        drag: 0.97,
        twinkle: 0.8,
      });
    }
  }

  // ---------- POINTER EVENTS ----------

  bindEvents() {
    this._onResize = () => {
      this.width = this.container.clientWidth || window.innerWidth;
      this.height = this.container.clientHeight || window.innerHeight;
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

      this.camera.aspect = this.width / this.height;
      this.camera.updateProjectionMatrix();

      this.renderer.setSize(this.width, this.height);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.composer.setSize(this.width, this.height);
      this.bloomPass.setSize(this.width, this.height);

      this.treeUniforms.uPixelRatio.value = this.pixelRatio;
      this.ribbonUniforms.uPixelRatio.value = this.pixelRatio;
      this.snowUniforms.uPixelRatio.value = this.pixelRatio;
      this.heartCrownUniforms.uPixelRatio.value = this.pixelRatio;
      this.fxPoints.material.uniforms.uPixelRatio.value = this.pixelRatio;
      this.noelIntro?.setPixelRatio(this.pixelRatio);
    };

    const canvas = this.renderer.domElement;
    let pointerDownPos = { x: 0, y: 0 };
    let pointerDownTime = 0;

    this._onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerActive = true;

      this.raycaster.setFromCamera(this.pointerNDC, this.camera);

      // Check hanging keepsake photo hover first
      const photoHits = this.raycaster.intersectObjects(this.photoHitMeshes, false);
      if (photoHits.length > 0) {
        this.hoveredPhotoIndex = photoHits[0].object.userData.photoIndex;
        canvas.style.cursor = 'pointer';
        return;
      }
      this.hoveredPhotoIndex = -1;

      const giftHits = this.raycaster.intersectObjects(this.giftGroup.children, true);
      if (giftHits.length > 0) {
        canvas.style.cursor = 'pointer';
      } else {
        const treeHits = this.raycaster.intersectObject(this.treeHitCone, false);
        canvas.style.cursor = treeHits.length > 0 ? 'pointer' : 'grab';
        if (treeHits.length > 0) {
          this.pointerWorld.copy(treeHits[0].point);
          const now = performance.now();
          if (now - this.lastWandSpawn > 28) {
            this.lastWandSpawn = now;
            this.spawnFXParticle({
              x: treeHits[0].point.x + (Math.random() - 0.5) * 0.22,
              y: treeHits[0].point.y + (Math.random() - 0.5) * 0.22,
              z: treeHits[0].point.z + (Math.random() - 0.5) * 0.22,
              vx: (Math.random() - 0.5) * 0.6,
              vy: 0.4 + Math.random() * 0.7,
              vz: (Math.random() - 0.5) * 0.6,
              color: this.currentColors.accentA.clone().lerp(new THREE.Color('#ffffff'), 0.45),
              size: 0.13 + Math.random() * 0.11,
              life: 0.6 + Math.random() * 0.45,
              gravity: -0.32,
              drag: 0.96,
              twinkle: 0.6,
            });
          }
        }
      }
    };

    this._onPointerLeave = () => {
      this.pointerActive = false;
    };

    this._onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      pointerDownTime = performance.now();
    };

    this._onPointerUp = (e) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      const dt = performance.now() - pointerDownTime;
      if (Math.hypot(dx, dy) > 8 || dt > 360) return;

      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      // 0. Check Keepsake Photo Frames first (click to enlarge in 3D, click again or elsewhere to return!)
      const photoHits = this.raycaster.intersectObjects(this.photoHitMeshes, false);
      if (photoHits.length > 0) {
        const pIdx = photoHits[0].object.userData.photoIndex;
        if (this.focusedPhotoIndex === pIdx) {
          this.closeFocusedPhoto();
        } else {
          this.focusPhoto(pIdx, false);
          this.onInteraction('photo');
        }
        return;
      }

      // Clicking outside closes any currently enlarged photo smoothly
      if (this.focusedPhotoIndex >= 0 && !this.pinchFocusedPhoto) {
        this.closeFocusedPhoto();
        return;
      }

      const giftHits = this.raycaster.intersectObjects(this.giftGroup.children, true);
      if (giftHits.length > 0) {
        const gIdx = giftHits[0].object.userData?.giftIndex;
        if (typeof gIdx === 'number') {
          this.popGiftBox(gIdx);
          this.onInteraction('gift');
          return;
        }
      }

      const ornHits = this.raycaster.intersectObjects(this.ornamentHitMeshes, false);
      if (ornHits.length > 0) {
        const idx = ornHits[0].object.userData.index;
        this.ornamentData[idx].bounce = 1.0;
        this.triggerTreePulse(ornHits[0].point, true);
        this.spawnSparkBurst(ornHits[0].point, 75, 4.2);
        this.onInteraction('ornament');
        return;
      }

      const detailHits = this.raycaster.intersectObjects(this.treeDetailHitMeshes, false);
      if (detailHits.length > 0) {
        const dIdx = detailHits[0].object.userData?.detailIndex;
        if (typeof dIdx === 'number' && this.treeDetailData[dIdx]) {
          this.treeDetailData[dIdx].bounce = 1.0;
        }
        this.triggerTreePulse(detailHits[0].point, true);
        this.spawnSparkBurst(detailHits[0].point, 75, 4.2);
        this.onInteraction('ornament');
        return;
      }

      const treeHits = this.raycaster.intersectObject(this.treeHitCone, false);
      if (treeHits.length > 0) {
        this.triggerTreePulse(treeHits[0].point, true);
        this.spawnSparkBurst(treeHits[0].point, 60, 3.6);
        this.onInteraction('tree');
        return;
      }
    };

    this._onDblClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      const camDir = new THREE.Vector3();
      this.camera.getWorldDirection(camDir);
      this.skyPlane.setFromNormalAndCoplanarPoint(camDir, new THREE.Vector3(0, 4.5, 0));
      const target = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(this.skyPlane, target)) {
        target.y = THREE.MathUtils.clamp(target.y, 1.8, 12.5);
        target.x = THREE.MathUtils.clamp(target.x, -12, 12);
        target.z = THREE.MathUtils.clamp(target.z, -12, 12);
        this.launchFirework(target);
      } else {
        this.launchFirework();
      }
      this.onInteraction('firework');
    };

    window.addEventListener('resize', this._onResize);
    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerleave', this._onPointerLeave);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('dblclick', this._onDblClick);
  }

  // ---------- MAIN ANIMATION LOOP ----------

  animate() {
    if (this.isDisposed) return;
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;
    const t = this.elapsed;

    const audioEnergy = this.audio ? this.audio.update(dt) : 0;

    // 1. Noel.js Cinematic Gift-to-Tree Opening Choreography (0s -> 16.8s)
    if (this.introActive) {
      this.introElapsed += dt;
      const ie = this.introElapsed;

      const step = this.noelIntro.update(ie, t, this.currentColors);
      this.buildProgress = step.buildProgress;
      this.ribbonProgress = step.ribbonProgress;
      this.heartReveal = step.heartReveal;
      this.onIntroProgress(ie);

      // Pure velvety black night void throughout the smoky opening (NO compass floor, aurora, or yellow fireflies!)
      this.auroraGroup.visible = false;
      this.iceGround.visible = false;
      if (this.fireflies) this.fireflies.visible = false;

      // Also hide the base gift during the pure 00:03 -> 00:05.5 smoky nebula/strata silhouette so ONLY the smoke disc owns the stage!
      if (this.noelIntro?.giftGroup) {
        this.noelIntro.giftGroup.visible = ie < 4.35 || ie > 8.15;
        this.noelIntro.giftFlare.visible = ie < 4.35 || ie > 8.15;
      }

      // Smoothly lift camera gaze as tree rises & settles for the Merry Christmas snowfall finale
      if (!this.userInteracted && !this.handDetected) {
        const camT = THREE.MathUtils.clamp((ie - 6.0) / 5.5, 0, 1);
        const camEase = camT * camT * (3 - 2 * camT);
        this.camera.position.set(
          0,
          THREE.MathUtils.lerp(1.55, 2.85, camEase),
          THREE.MathUtils.lerp(19.4, 18.4, camEase)
        );
        this.controls.target.set(
          0,
          THREE.MathUtils.lerp(0.35, 0.72, camEase),
          0
        );
      }

      // Gently spin tree once crystallized so the snow & ribbon shimmer alive during the poem finale
      if (ie > 10.4) {
        this.treeRoot.rotation.y += dt * 0.24;
      }

      // Grand sparkle burst when "tree.tip = heart(dust)" crowns the summit (~13.2s)
      if (!this.starCrowned && this.heartReveal >= 0.88) {
        this.starCrowned = true;
        const apex = new THREE.Vector3(0, STAR_APEX_Y + 0.16, 0);
        this.triggerTreePulse(apex, false);
        this.spawnSparkBurst(apex, 110, 4.8, new THREE.Color('#ffb8df').lerp(this.currentColors.starColor, 0.45));
      }

      // Smooth snow intensity ramp from quiet night -> lush winter snow scene!
      const snowTarget = this.snowMode === 'off' ? 0 : step.snowIntensity * this.targetSnowIntensity;
      this.snowUniforms.uSnowIntensity.value +=
        (snowTarget - this.snowUniforms.uSnowIntensity.value) * Math.min(1, dt * 3.5);

      // Hand off cleanly to full interactive HUD after viewers finish reading the full winter poem
      if (ie >= 19.2) {
        this.introActive = false;
        this.auroraGroup.visible = true;
        this.iceGround.visible = true;
        if (this.fireflies) this.fireflies.visible = true;
        this.noelIntro?.setCompletedState();
        this.controls.autoRotate = this.autoRotate;
        this.onIntroStateChange('complete');
      }
    } else {
      // Continuous winter snowfall after intro completes!
      this.snowUniforms.uSnowIntensity.value +=
        (this.targetSnowIntensity - this.snowUniforms.uSnowIntensity.value) * Math.min(1, dt * 2.8);
    }
    this.snowUniforms.uWindStrength.value +=
      (this.targetWindStrength - this.snowUniforms.uWindStrength.value) * Math.min(1, dt * 2.2);

    const bp = this.buildProgress;
    this.treeUniforms.uBuildProgress.value = bp;
    this.ribbonUniforms.uBuildProgress.value = this.ribbonProgress;

    // Helper for elastic pop-in scale as Santa's magic brush sweeps past each height!
    const popReveal = (triggerStart, span = 0.12) => {
      if (bp >= 0.999) return 1.0;
      const u = THREE.MathUtils.clamp((bp - triggerStart) / span, 0, 1);
      if (u <= 0) return 0;
      if (u >= 1) return 1;
      const c1 = 1.65;
      const c3 = c1 + 1;
      return Math.max(0, 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));
    };

    // 2. Smooth Hand-Gesture Physics (Continuous Left/Right Rotation, Swipe Inertia, Bloom & Wand)
    this.currentGestureSpread += (this.targetGestureSpread - this.currentGestureSpread) * Math.min(1, dt * 4.2);
    this.treeUniforms.uGestureSpread.value = this.currentGestureSpread;

    // Apply silky inertial spin from open-palm left/right flicks or arrow-key rotation
    if (Math.abs(this.spinInertia) > 0.002) {
      this.treeRoot.rotation.y += this.spinInertia * dt;
      // Smooth velvet coasting decay (~1.2s natural deceleration)
      this.spinInertia *= Math.pow(0.16, dt);
    } else {
      this.spinInertia = 0;
    }

    if (this.handModeActive && this.handDetected) {
      this.controls.autoRotate = false;
      // Continuous left/right hand rotation!
      if (Math.abs(this.handRotateVel) > 0.01) {
        this.treeRoot.rotation.y += this.handRotateVel * 1.65 * dt;
      }
      this.treeRoot.rotation.x += (this.handTargetTiltX - this.treeRoot.rotation.x) * Math.min(1, dt * 3.8);

      // Index-finger 3D Magic Wand Comet
      if (this.handWandActive) {
        this.raycaster.setFromCamera(this.handWandNDC, this.camera);
        const viewDir = new THREE.Vector3();
        this.camera.getWorldDirection(viewDir);
        const wandPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(viewDir, new THREE.Vector3(0, 1.2, 2.2));
        const hitPt = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(wandPlane, hitPt)) {
          this.wandGroup.visible = true;
          this.wandGroup.position.lerp(hitPt, Math.min(1, dt * 14));
          this.wandGroup.rotation.y = t * 3.5;
          this.wandGroup.rotation.x = t * 2.1;

          const localWand = this.treeRoot.worldToLocal(this.wandGroup.position.clone());
          this.pointerWorld.copy(localWand);

          const now = performance.now();
          if (now - this.lastWandSpawn > 20) {
            this.lastWandSpawn = now;
            this.spawnFXParticle({
              x: this.wandGroup.position.x + (Math.random() - 0.5) * 0.16,
              y: this.wandGroup.position.y + (Math.random() - 0.5) * 0.16,
              z: this.wandGroup.position.z + (Math.random() - 0.5) * 0.16,
              vx: (Math.random() - 0.5) * 0.7,
              vy: 0.35 + Math.random() * 0.65,
              vz: (Math.random() - 0.5) * 0.7,
              color: this.currentColors.starColor.clone(),
              size: 0.16 + Math.random() * 0.12,
              life: 0.75 + Math.random() * 0.45,
              gravity: -0.28,
              drag: 0.96,
              twinkle: 0.75,
            });
          }
        }
      } else {
        this.wandGroup.visible = false;
      }
    } else {
      this.wandGroup.visible = false;
      this.treeRoot.rotation.x *= Math.pow(0.08, dt);
      // Pause gentle auto-orbit during Santa's intro or while reading an enlarged photo!
      this.controls.autoRotate = (this.introActive || this.focusedPhotoIndex >= 0) ? false : this.autoRotate;
    }

    // 3. Smooth Theme Color & Bloom Interpolation
    const lerpRate = Math.min(1, dt * 3.6);
    Object.keys(this.currentColors).forEach((k) => {
      this.currentColors[k].lerp(this.targetColors[k], lerpRate);
    });

    this.scene.background.copy(this.currentColors.bgTop);
    this.scene.fog.color.copy(this.currentColors.bgBottom);
    this.bloomPass.strength +=
      (this.targetBloomStrength + audioEnergy * 0.25 + this.currentGestureSpread * 0.16 - this.bloomPass.strength) *
      Math.min(1, dt * 6);

    // Sync shader uniforms & luxury PBR materials
    this.treeUniforms.uFoliageDeep.value.copy(this.currentColors.foliageDeep);
    this.treeUniforms.uFoliageMid.value.copy(this.currentColors.foliageMid);
    this.treeUniforms.uFoliageTip.value.copy(this.currentColors.foliageTip);
    this.treeUniforms.uAccentA.value.copy(this.currentColors.accentA);
    this.treeUniforms.uAccentB.value.copy(this.currentColors.accentB);
    this.treeUniforms.uAccentC.value.copy(this.currentColors.accentC);

    this.ribbonUniforms.uRibbonA.value.copy(this.currentColors.ribbonA);
    this.ribbonUniforms.uRibbonB.value.copy(this.currentColors.ribbonB);

    this.auroraUniforms.uAuroraA.value.copy(this.currentColors.auroraA);
    this.auroraUniforms.uAuroraB.value.copy(this.currentColors.auroraB);
    this.auroraUniforms.uAuroraC.value.copy(this.currentColors.auroraC);

    this.groundUniforms.uGroundGlow.value.copy(this.currentColors.groundGlow);
    this.groundUniforms.uAccentA.value.copy(this.currentColors.accentA);
    this.groundUniforms.uAccentB.value.copy(this.currentColors.accentB);

    this.pearlMat.color.copy(this.currentColors.pearlColor);
    this.pearlMat.emissive.copy(this.currentColors.accentA);

    this.ornamentMaterials[0].color.copy(this.currentColors.accentA);
    this.ornamentMaterials[0].emissive.copy(this.currentColors.accentA);
    this.ornamentMaterials[1].color.copy(this.currentColors.accentB);
    this.ornamentMaterials[1].emissive.copy(this.currentColors.accentB);
    this.ornamentMaterials[2].color.copy(this.currentColors.accentC);
    this.ornamentMaterials[2].emissive.copy(this.currentColors.accentC);

    const heartRose = new THREE.Color('#f7a2d2').lerp(this.currentColors.ribbonA, 0.4);
    this.heartCrownUniforms.uColorA.value.copy(heartRose);
    this.heartCrownUniforms.uColorB.value.copy(this.currentColors.starColor);
    this.heartCrownUniforms.uTime.value = t;
    this.heartCrownUniforms.uAudioEnergy.value = audioEnergy;
    this.heartHaloMat.color.copy(heartRose);
    this.godrayUniforms.uColor.value.copy(this.currentColors.starColor);
    this.starLight.color.copy(this.currentColors.starColor);
    this.coreLight.color.copy(this.currentColors.accentA);
    this.fireflyMat.color.copy(this.currentColors.accentA);

    // 4. Smooth Formation Morphing + Effective Tree Cohesion Factor
    this.currentMorph.lerp(this.targetMorph, Math.min(1, dt * 2.8));
    this.treeUniforms.uMorphWeights.value.copy(this.currentMorph);
    this.ribbonUniforms.uMorphWeights.value.copy(this.currentMorph);
    this.ribbonUniforms.uGestureSpread.value = this.currentGestureSpread;

    const spreadSmooth = this.currentGestureSpread * this.currentGestureSpread * (3 - 2 * this.currentGestureSpread);
    const treeCohesion = this.currentMorph.x * (1 - spreadSmooth);

    // Precompute synchronized live transforms for Galaxy (y), 3D Heart (z), and Giant Snowflake (w)!
    const wTree = this.currentMorph.x;
    const wGal = this.currentMorph.y;
    const wHeart = this.currentMorph.z;
    const wFlake = this.currentMorph.w;

    const galRot = t * 0.24;
    const galCos = Math.cos(galRot);
    const galSin = Math.sin(galRot);

    const beatCycle = (t * 0.78) % 1;
    const beatLub = Math.exp(-Math.pow((beatCycle - 0.12) * 14, 2));
    const beatDub = Math.exp(-Math.pow((beatCycle - 0.28) * 16, 2)) * 0.65;
    const heartScale = 1.0 + (beatLub + beatDub) * (0.065 + audioEnergy * 0.05);
    const heartSway = Math.sin(t * 0.45) * 0.22;
    const heartCos = Math.cos(heartSway);
    const heartSin = Math.sin(heartSway);
    const heartFloat = Math.sin(t * 1.3) * 0.14;

    const flakeRot = t * 0.18;
    const flakeCos = Math.cos(flakeRot);
    const flakeSin = Math.sin(flakeRot);

    // Shared 4-formation + open-palm blender for any 3D element!
    const blendElementPos = (out, basePos, galaxyPos, heartPos, flakePos, expPos) => {
      let fx = basePos.x * wTree;
      let fy = basePos.y * wTree;
      let fz = basePos.z * wTree;

      if (wGal > 0.001) {
        const gx = galaxyPos.x * galCos - galaxyPos.z * galSin;
        const gz = galaxyPos.x * galSin + galaxyPos.z * galCos;
        fx += gx * wGal;
        fy += galaxyPos.y * wGal;
        fz += gz * wGal;
      }
      if (wHeart > 0.001) {
        const hx0 = heartPos.x * heartScale;
        const hy0 = (heartPos.y - 1.25) * heartScale;
        const hz0 = heartPos.z * heartScale;
        const hx = hx0 * heartCos - hz0 * heartSin;
        const hz = hx0 * heartSin + hz0 * heartCos;
        fx += hx * wHeart;
        fy += (hy0 + 1.25 + heartFloat) * wHeart;
        fz += hz * wHeart;
      }
      if (wFlake > 0.001) {
        const sx0 = flakePos.x;
        const sy0 = flakePos.y - 1.25;
        const sx = sx0 * flakeCos - sy0 * flakeSin;
        const sy = sx0 * flakeSin + sy0 * flakeCos + 1.25;
        fx += sx * wFlake;
        fy += sy * wFlake;
        fz += flakePos.z * wFlake;
      }

      out.set(
        THREE.MathUtils.lerp(fx, expPos.x, spreadSmooth),
        THREE.MathUtils.lerp(fy, expPos.y, spreadSmooth),
        THREE.MathUtils.lerp(fz, expPos.z, spreadSmooth)
      );
    };
    const _expTmp = new THREE.Vector3();
    const _blendTmp = new THREE.Vector3();

    // 5. Pointer / Magic Wand Magnetic Swirl
    const ptrOn = this.pointerActive || this.handWandActive;
    const targetPtrStrength = ptrOn ? 1.0 : 0.0;
    this.pointerStrength += (targetPtrStrength - this.pointerStrength) * Math.min(1, dt * 6);
    this.treeUniforms.uPointerPos.value.lerp(this.pointerWorld, Math.min(1, dt * 12));
    this.treeUniforms.uPointerStrength.value = this.pointerStrength;

    // 6. Shockwaves & Uniform Clocks
    if (this.pulseActive > 0.001) {
      this.pulseAge += dt;
      if (this.pulseAge > 2.0) this.pulseActive = 0;
    }
    this.treeUniforms.uPulseOrigin.value.copy(this.pulseOrigin);
    this.treeUniforms.uPulseAge.value = this.pulseAge;
    this.treeUniforms.uPulseActive.value = this.pulseActive;

    if (this.rippleActive > 0.001) {
      this.rippleAge += dt;
      if (this.rippleAge > 1.7) this.rippleActive = 0;
    }
    this.groundUniforms.uRippleAge.value = this.rippleAge;
    this.groundUniforms.uRippleActive.value = this.rippleActive;

    this.treeUniforms.uTime.value = t;
    this.treeUniforms.uAudioEnergy.value = audioEnergy;
    this.ribbonUniforms.uTime.value = t;
    this.ribbonUniforms.uAudioEnergy.value = audioEnergy;
    this.auroraUniforms.uTime.value = t;
    this.auroraUniforms.uAudioEnergy.value = audioEnergy;
    this.groundUniforms.uTime.value = t;
    this.groundUniforms.uAudioEnergy.value = audioEnergy;
    this.snowUniforms.uTime.value = t;
    this.godrayUniforms.uTime.value = t;

    // 7. Animate 3D Particle Heart Crown ("tree.tip = heart(dust)") & Volumetric Starlight Beam
    this.starPulseBoost = Math.max(0, this.starPulseBoost - dt * 1.4);
    const starReveal = this.introActive ? this.heartReveal : 1.0;
    this.heartCrownUniforms.uReveal.value = starReveal;

    const starTargetY =
      (STAR_APEX_Y + 0.16) * wTree +
      0.85 * wGal +
      1.65 * wHeart +
      1.25 * wFlake;
    const starFinalY = THREE.MathUtils.lerp(starTargetY, 1.1, spreadSmooth);
    this.starGroup.position.y += (starFinalY - this.starGroup.position.y) * Math.min(1, dt * 4.5);
    // Keep the twin-lobed heart facing cleanly forward with gentle living sway
    this.starGroup.rotation.y = -this.treeRoot.rotation.y + Math.sin(t * 0.7) * 0.14;
    const starScale = 1.0 + Math.sin(t * 2.4) * 0.04 + audioEnergy * 0.16 + this.starPulseBoost * 0.2;
    this.starGroup.visible = starReveal > 0.01;
    this.starGroup.scale.setScalar(Math.max(0.001, starScale));
    this.heartHaloMat.opacity = 0.22 * starReveal;

    this.godrayMesh.visible = treeCohesion > 0.15 && starReveal > 0.25;
    this.godrayUniforms.uIntensity.value = treeCohesion * starReveal * (0.9 + audioEnergy * 0.45 + this.starPulseBoost * 0.55);
    this.starLight.intensity = (4.2 + audioEnergy * 2.8 + this.starPulseBoost * 3.4) * starReveal;
    this.starLight.position.y = this.starGroup.position.y;
    this.coreLight.intensity = 3.2 * Math.min(1, bp * 1.6);

    // 8. Animate Draped Catenary Pearl Garlands (morph cleanly into Spiral Arms / 3D Heart Outline / 6-Arm Snowflake!)
    for (let i = 0; i < this.pearlData.length; i++) {
      const p = this.pearlData[i];
      const reveal = popReveal(p.hNorm * 0.9, 0.1);
      if (reveal <= 0.001) {
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.pearlInstanced.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      const orbAng = p.angle + t * (0.18 + p.strand * 0.03);
      _expTmp.set(
        Math.cos(orbAng) * p.expR,
        p.expY + Math.sin(t * 1.1 + p.angle * 2.0) * 0.3,
        Math.sin(orbAng) * p.expR
      );
      blendElementPos(this._dummy.position, p.basePos, p.galaxyPos, p.heartPos, p.flakePos, _expTmp);

      const s = p.scale * reveal * (1.0 + audioEnergy * 0.18);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.pearlInstanced.setMatrixAt(i, this._dummy.matrix);
    }
    this.pearlInstanced.instanceMatrix.needsUpdate = true;

    // 9. Animate 88 Luxury Blown-Glass Ornaments & Crystal Finials
    for (let i = 0; i < this.ornamentData.length; i++) {
      const data = this.ornamentData[i];
      const reveal = popReveal(data.hNorm * 0.9 + 0.02, 0.11);
      if (reveal <= 0.005) {
        data.group.visible = false;
        continue;
      }
      data.group.visible = true;
      if (data.bounce > 0.001) {
        data.bounce = Math.max(0, data.bounce - dt * 2.4);
      }
      const bounceOffset = Math.sin(data.bounce * Math.PI * 3) * data.bounce * 0.2;

      const orbAngle = data.orbitAngle + t * 0.22;
      _expTmp.set(
        Math.cos(orbAngle) * data.orbitRadius,
        data.orbitY + Math.sin(t * 1.15 + data.phase) * 0.35,
        Math.sin(orbAngle) * data.orbitRadius
      );
      blendElementPos(_blendTmp, data.basePos, data.galaxyPos, data.heartPos, data.flakePos, _expTmp);
      data.group.position.set(
        _blendTmp.x,
        _blendTmp.y + Math.sin(t * 1.6 + data.phase) * 0.03 * wTree + bounceOffset,
        _blendTmp.z
      );

      if (data.kind === 'diamond') {
        data.group.rotation.y = t * 0.75 + data.phase;
      } else {
        data.group.rotation.y = t * 0.35 + data.phase;
        data.group.rotation.z = Math.sin(t * 1.1 + data.phase) * 0.05;
      }
      const s = data.baseScale * reveal * (1 + data.bounce * 0.42 + audioEnergy * 0.14);
      data.group.scale.setScalar(s);
    }

    // Sync velvet skirt, snowflake crystal & bell tint with active theme
    if (this.skirtMat) {
      this.skirtMat.emissive.copy(this.currentColors.groundGlow);
    }
    if (this.snowflakeCrystalMat) {
      this.snowflakeCrystalMat.emissive.copy(this.currentColors.accentC);
    }
    if (this.branchBowMat) {
      this.branchBowMat.color.copy(this.currentColors.accentB);
      this.branchBowMat.emissive.copy(this.currentColors.accentB);
    }

    // 9b. Animate Sculpted Tree Trunk & Velvet Skirt (trunk grows organically up behind Santa's beam!)
    if (this.baseEnsemble) {
      const baseReveal = popReveal(0.02, 0.13);
      const baseVisScale = (0.05 + 0.95 * treeCohesion) * baseReveal;
      this.baseEnsemble.scale.set(baseVisScale, baseVisScale, baseVisScale);
      this.baseEnsemble.visible = treeCohesion > 0.08 && baseReveal > 0.01;
      if (this.trunkMesh) {
        const trunkGrow = THREE.MathUtils.clamp((bp - 0.04) / 0.34, 0.01, 1.0);
        this.trunkMesh.scale.y = trunkGrow;
        this.trunkMesh.position.y = 0.25 + 1.4 * trunkGrow;
      }
    }

    // 9c. Animate Intricate Tree Details (Candy Canes, Gold Bells, 3D Snowflakes, Vintage Candles & Velvet Bows)
    for (let i = 0; i < this.treeDetailData.length; i++) {
      const d = this.treeDetailData[i];
      const reveal = popReveal(d.hNorm * 0.9 + 0.03, 0.11);
      if (reveal <= 0.005) {
        d.group.visible = false;
        continue;
      }
      d.group.visible = true;
      if (d.bounce > 0.001) {
        d.bounce = Math.max(0, d.bounce - dt * 2.4);
      }
      const bounceOffset = Math.sin(d.bounce * Math.PI * 3) * d.bounce * 0.2;

      const orbAngle = d.orbitAngle + t * 0.2;
      _expTmp.set(
        Math.cos(orbAngle) * d.orbitRadius,
        d.orbitY + Math.sin(t * 1.1 + d.phase) * 0.35,
        Math.sin(orbAngle) * d.orbitRadius
      );
      blendElementPos(_blendTmp, d.basePos, d.galaxyPos, d.heartPos, d.flakePos, _expTmp);
      d.group.position.set(
        _blendTmp.x,
        _blendTmp.y + Math.sin(t * 1.5 + d.phase) * 0.025 * wTree + bounceOffset,
        _blendTmp.z
      );

      if (d.kind === 'snowflake') {
        d.group.rotation.y = d.baseRotY + t * 0.65 + d.phase;
      } else if (d.kind === 'bell') {
        d.group.rotation.z = Math.sin(t * 2.2 + d.phase) * (0.08 + d.bounce * 0.38);
      } else if (d.kind === 'candy') {
        d.group.rotation.z = Math.sin(t * 1.3 + d.phase) * 0.06;
      }
      d.group.scale.setScalar(d.baseScale * reveal * (1 + d.bounce * 0.35 + audioEnergy * 0.1));
    }

    // Warm realistic living flicker on vintage European candle flames
    for (let i = 0; i < this.candleFlames.length; i++) {
      const fl = this.candleFlames[i];
      const flick = 0.86 + 0.18 * Math.sin(t * 14.0 + fl.phase) + 0.09 * Math.cos(t * 23.0 + fl.phase * 2.1);
      fl.mesh.scale.set(0.92 + flick * 0.1, flick * (1.05 + audioEnergy * 0.35), 0.92 + flick * 0.1);
    }

    // 9d. Animate 6 Gilded Keepsake Photo Frames (Branch-Mounted <-> Floating Gallery Ring <-> 3D Pinch/Click Enlarge!)
    this.treeRoot.updateMatrixWorld();
    const treeWorldQuat = new THREE.Quaternion();
    this.treeRoot.getWorldQuaternion(treeWorldQuat);

    const camForward = new THREE.Vector3();
    this.camera.getWorldDirection(camForward);
    const aspect = this.width / Math.max(1, this.height);
    const showcaseDist = aspect < 1 ? 5.15 : 4.75;
    const showcasePos = this.camera.position.clone().addScaledVector(camForward, showcaseDist);
    // Lift showcase slightly so it sits gracefully centered between top bar and bottom dock
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    showcasePos.addScaledVector(camUp, aspect < 1 ? 0.34 : 0.22);

    const showcaseScaleVal = aspect < 1
      ? THREE.MathUtils.clamp(aspect * 2.15, 1.32, 1.78)
      : 1.95;

    const parallaxEuler = new THREE.Euler(
      this.pinchFocusedPhoto ? -this.handParallax.y : Math.sin(t * 1.1) * 0.04,
      this.pinchFocusedPhoto ? this.handParallax.x : Math.cos(t * 0.85) * 0.06,
      0
    );
    const showcaseQuat = this.camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(parallaxEuler));

    const frontHintIdx = this.handModeActive && this.handDetected && this.focusedPhotoIndex === -1
      ? this.getFrontMostPhotoIndex()
      : -1;

    if (this.photoRibbonMat) {
      this.photoRibbonMat.color.copy(this.currentColors.accentB);
      this.photoRibbonMat.emissive.copy(this.currentColors.accentB);
    }

    const tmpTreePos = new THREE.Vector3();
    const tmpOrbitPos = new THREE.Vector3();
    const tmpHomePos = new THREE.Vector3();
    const tmpHomeQuat = new THREE.Quaternion();
    const tmpOrbitQuat = new THREE.Quaternion();
    const tmpLookDummy = new THREE.Object3D();

    for (let i = 0; i < this.photoFrames.length; i++) {
      const pf = this.photoFrames[i];
      const photoReveal = popReveal(pf.hNorm * 0.88 + 0.05, 0.12);
      if (photoReveal <= 0.005) {
        pf.group.visible = false;
        continue;
      }
      pf.group.visible = true;
      const isFocused = this.focusedPhotoIndex === i;
      const targetFocus = isFocused ? 1.0 : 0.0;
      pf.focusProgress += (targetFocus - pf.focusProgress) * Math.min(1, dt * 5.8);
      const fp = pf.focusProgress * pf.focusProgress * (3 - 2 * pf.focusProgress);

      // Blend across all 4 signature formations (Tree branch / Tilted Galaxy / Heart Arc / 6 Snowflake Tips) + Open-Palm Ring!
      // Keep orbAng strictly in treeRoot local space so hand-gesture rotation & flick inertia spin photos in 100% lockstep with the tree!
      const orbAng = pf.angle + t * 0.12;
      _expTmp.set(
        Math.cos(orbAng) * pf.orbitRadius,
        pf.orbitY + Math.sin(t * 1.1 + pf.phase) * 0.28,
        Math.sin(orbAng) * pf.orbitRadius
      );
      blendElementPos(tmpHomePos, pf.localPos, pf.galaxyPos, pf.heartPos, pf.flakePos, _expTmp);
      tmpHomePos.y += Math.sin(t * 1.45 + pf.phase) * 0.025 * wTree;
      tmpHomePos.applyMatrix4(this.treeRoot.matrixWorld);

      // Clean outward/front-facing frame orientation per formation
      tmpTreePos.copy(pf.localPos).applyMatrix4(this.treeRoot.matrixWorld);
      tmpHomeQuat.copy(treeWorldQuat).multiply(pf.localQuat);

      tmpLookDummy.position.copy(tmpHomePos);
      if (wHeart + wFlake > 0.45 && spreadSmooth < 0.3) {
        // Face warmly forward toward the viewer in Heart & Snowflake showcase modes!
        tmpLookDummy.lookAt(this.camera.position.x * 0.35, tmpHomePos.y, this.camera.position.z);
      } else {
        tmpLookDummy.lookAt(tmpHomePos.x * 2.5, tmpHomePos.y, tmpHomePos.z * 2.5);
      }
      tmpOrbitQuat.copy(tmpLookDummy.quaternion);
      tmpHomeQuat.slerpQuaternions(tmpOrbitQuat, tmpHomeQuat, treeCohesion);

      // Blend smoothly into Camera-Front Enlarged 3D Showcase when Pinched or Clicked!
      pf.group.position.lerpVectors(tmpHomePos, showcasePos, fp);
      pf.group.quaternion.slerpQuaternions(tmpHomeQuat, showcaseQuat, fp);

      const baseScale = THREE.MathUtils.lerp(1.16, 1.0, treeCohesion) * photoReveal;
      const targetScale = THREE.MathUtils.lerp(baseScale, showcaseScaleVal, fp);
      pf.group.scale.setScalar(targetScale);

      // Soft feathered radial halo when focused, hovered, or front-most ready for pinch!
      const isHighlighted = isFocused || this.hoveredPhotoIndex === i || frontHintIdx === i;
      const targetGlow = isFocused ? 0.24 : isHighlighted ? 0.22 : 0.0;
      pf.glowMat.opacity += (targetGlow - pf.glowMat.opacity) * Math.min(1, dt * 8);
      pf.glowMat.color.copy(this.currentColors.starColor);
      const bright = THREE.MathUtils.lerp(0.84, 0.9, fp);
      pf.photoMat.color.setRGB(bright, bright, bright);
    }

    // 10. Animate Couture Gift Boxes (Cascade-pop in during Santa's spell + Lid Spring on Click!)
    const giftScaleBase = 0.22 + 0.78 * treeCohesion;
    for (let i = 0; i < this.giftBoxes.length; i++) {
      const g = this.giftBoxes[i];
      const giftStart = 0.56 + (i / Math.max(1, this.giftBoxes.length)) * 0.32;
      const gReveal = popReveal(giftStart, 0.1);
      if (gReveal <= 0.005) {
        g.group.visible = false;
        continue;
      }
      g.group.visible = true;
      if (this.introActive && gReveal > 0.25 && !this.giftsPopped.has(i)) {
        this.giftsPopped.add(i);
        const gw = new THREE.Vector3();
        g.group.getWorldPosition(gw);
        this.spawnSparkBurst(gw, 14, 2.0, this.currentColors.starColor.clone());
      }
      if (g.popEnergy > 0.001) {
        g.popEnergy = Math.max(0, g.popEnergy - dt * 1.18);
      }
      const spring = Math.sin(g.popEnergy * Math.PI * 2.5) * g.popEnergy;
      g.lid.position.y = g.lidBaseY + Math.max(0, g.popEnergy) * 0.44;
      g.lid.rotation.z = spring * 0.45;
      g.lid.rotation.x = spring * 0.24;
      g.group.position.y = g.baseY + Math.abs(spring) * 0.14;
      g.group.scale.setScalar(giftScaleBase * gReveal * (1 + g.popEnergy * 0.12));

      if (g.innerStar) {
        const starS = Math.max(0.001, g.popEnergy * 1.55);
        g.innerStar.scale.setScalar(starS);
        g.innerStar.position.y = g.lidBaseY * 0.45 + g.popEnergy * 0.32;
        g.innerStar.rotation.y = t * 4.2;
      }
    }

    // 11. Animate Fireflies
    const fAttr = this.fireflyGeo.attributes.position;
    for (let i = 0; i < this.fireflyMeta.length; i++) {
      const m = this.fireflyMeta[i];
      m.ang += m.speedAng * dt;
      m.y += m.speedY * dt;
      if (m.y > 7.6) m.y = -3.8;
      const wobble = Math.sin(t * 1.5 + m.phase) * 0.32;
      fAttr.setXYZ(i, Math.cos(m.ang) * (m.r + wobble), m.y, Math.sin(m.ang) * (m.r + wobble));
    }
    fAttr.needsUpdate = true;

    // 12. Update Rockets & Firework Flash
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      const p = Math.min(1, r.age / r.duration);
      const ease = 1 - Math.pow(1 - p, 2.2);
      r.pos.lerpVectors(r.start, r.dest, ease);
      r.pos.x += Math.sin(p * Math.PI * 3) * 0.18;

      for (let k = 0; k < 2; k++) {
        this.spawnFXParticle({
          x: r.pos.x + (Math.random() - 0.5) * 0.1,
          y: r.pos.y,
          z: r.pos.z + (Math.random() - 0.5) * 0.1,
          vx: (Math.random() - 0.5) * 0.7,
          vy: -1.2 - Math.random() * 1.2,
          vz: (Math.random() - 0.5) * 0.7,
          color: r.colorA,
          size: 0.17,
          life: 0.36,
          gravity: -1.5,
          drag: 0.94,
          twinkle: 0.4,
        });
      }

      if (p >= 1) {
        this.detonateFirework(r);
        this.rockets.splice(i, 1);
      }
    }

    if (this.fireworkLight.intensity > 0.01) {
      this.fireworkLight.intensity *= Math.pow(0.06, dt);
    }

    // 13. Ascending Wishes & Projected 2D Orbiting Wish Tags
    let activeWishPos = null;
    for (let i = this.wishesAscending.length - 1; i >= 0; i--) {
      const w = this.wishesAscending[i];
      w.age += dt;
      const p = Math.min(1, w.age / w.duration);
      const smoothP = p * p * (3 - 2 * p);

      const y = THREE.MathUtils.lerp(TREE_BASE_Y + 0.3, this.starGroup.position.y, smoothP);
      const radius = Math.pow(Math.max(0, 1 - smoothP), 0.85) * 4.2 + 0.15;
      const angle = w.startAngle + smoothP * Math.PI * 6.5;

      const wx = Math.cos(angle) * radius;
      const wz = Math.sin(angle) * radius;
      w.mesh.position.set(wx, y, wz);
      activeWishPos = w.mesh.position;

      for (let k = 0; k < 3; k++) {
        this.spawnFXParticle({
          x: wx + (Math.random() - 0.5) * 0.14,
          y: y + (Math.random() - 0.5) * 0.14,
          z: wz + (Math.random() - 0.5) * 0.14,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.3 + Math.random() * 0.5,
          vz: (Math.random() - 0.5) * 0.6,
          color: new THREE.Color('#fef3c7').lerp(this.currentColors.accentA, Math.random() * 0.6),
          size: 0.15 + Math.random() * 0.12,
          life: 0.72 + Math.random() * 0.45,
          gravity: -0.2,
          drag: 0.96,
          twinkle: 0.7,
        });
      }

      if (p >= 1) {
        const apex = this.starGroup.position.clone();
        this.triggerTreePulse(apex, false);
        this.spawnSparkBurst(apex, 120, 5.2, this.currentColors.starColor.clone());
        this.scene.remove(w.mesh);
        w.mesh.geometry.dispose();
        w.mesh.material.dispose();

        this.orbitingWishes.push({
          id: `${Date.now()}-${Math.random()}`,
          text: w.text,
          angle: Math.random() * Math.PI * 2,
          radius: 4.1 + Math.random() * 1.5,
          height: 3.4 + Math.random() * 2.2,
          speed: 0.16 + Math.random() * 0.1,
        });
        if (this.orbitingWishes.length > 5) {
          this.orbitingWishes.shift();
        }
        this.wishesAscending.splice(i, 1);
      }
    }

    if (activeWishPos) {
      this.treeUniforms.uWishPos.value.copy(activeWishPos);
      this.treeUniforms.uWishActive.value = 1.0;
    } else {
      this.treeUniforms.uWishActive.value *= 0.9;
    }

    if (this.orbitingWishes.length > 0) {
      const projected = [];
      const v3 = new THREE.Vector3();
      for (const ow of this.orbitingWishes) {
        ow.angle += ow.speed * dt;
        v3.set(
          Math.cos(ow.angle) * ow.radius,
          ow.height + Math.sin(t * 1.4 + ow.angle) * 0.24,
          Math.sin(ow.angle) * ow.radius
        );
        const camDist = v3.distanceTo(this.camera.position);
        v3.project(this.camera);
        const visible = v3.z > -1 && v3.z < 1;
        projected.push({
          id: ow.id,
          text: ow.text,
          x: (v3.x * 0.5 + 0.5) * this.width,
          y: (-v3.y * 0.5 + 0.5) * this.height,
          visible,
          depthScale: THREE.MathUtils.clamp(16 / Math.max(8, camDist), 0.72, 1.08),
        });
      }
      this.onWishOrbitUpdate(projected);
    }

    // 14. Update Dynamic FX Pool
    const fxPosAttr = this.fxPoints.geometry.attributes.position;
    const fxAlphaAttr = this.fxPoints.geometry.attributes.aAlpha;
    const fxColAttr = this.fxPoints.geometry.attributes.aColor;
    const fxSizeAttr = this.fxPoints.geometry.attributes.aSize;

    for (let i = 0; i < this.MAX_FX; i++) {
      if (this.fxLife[i] <= 0) continue;
      this.fxLife[i] -= dt;
      if (this.fxLife[i] <= 0) {
        this.fxAlpha[i] = 0;
        continue;
      }

      const i3 = i * 3;
      const dragPow = Math.pow(this.fxDrag[i], dt * 60);
      this.fxVel[i3] *= dragPow;
      this.fxVel[i3 + 1] = this.fxVel[i3 + 1] * dragPow + this.fxGravity[i] * dt;
      this.fxVel[i3 + 2] *= dragPow;

      this.fxPos[i3] += this.fxVel[i3] * dt;
      this.fxPos[i3 + 1] += this.fxVel[i3 + 1] * dt;
      this.fxPos[i3 + 2] += this.fxVel[i3 + 2] * dt;

      const lifeRatio = this.fxLife[i] / this.fxMaxLife[i];
      const twinkle = this.fxTwinkle[i] > 0 ? 0.55 + 0.45 * Math.sin(t * 24.0 + i * 1.7) : 1.0;
      this.fxAlpha[i] = Math.pow(lifeRatio, 1.15) * twinkle;
    }
    fxPosAttr.needsUpdate = true;
    fxAlphaAttr.needsUpdate = true;
    fxColAttr.needsUpdate = true;
    fxSizeAttr.needsUpdate = true;

    this.starfield.rotation.y = t * 0.007;
    this.auroraGroup.rotation.y = Math.sin(t * 0.05) * 0.14;

    this.controls.update();
    this.composer.render();
  }

  dispose() {
    this.isDisposed = true;
    window.removeEventListener('resize', this._onResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this._onPointerMove);
    canvas.removeEventListener('pointerleave', this._onPointerLeave);
    canvas.removeEventListener('pointerdown', this._onPointerDown);
    canvas.removeEventListener('pointerup', this._onPointerUp);
    canvas.removeEventListener('dblclick', this._onDblClick);
    this.envRenderTarget?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    canvas.remove();
  }
}
