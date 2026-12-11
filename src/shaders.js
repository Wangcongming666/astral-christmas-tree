export const TREE_PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec4 uMorphWeights; // x: tree, y: galaxy, z: heart, w: snowflake
  uniform float uGestureSpread; // 0 = tight formation, 1 = bloomed starry nebula (driven smoothly by hand openness)
  uniform float uBuildProgress; // 0 = hidden (before Santa paints), 1 = fully conjured tree
  uniform float uAudioEnergy;
  uniform vec3 uPointerPos;
  uniform float uPointerStrength;
  uniform vec3 uPulseOrigin;
  uniform float uPulseAge;
  uniform float uPulseActive;
  uniform vec3 uWishPos;
  uniform float uWishActive;

  uniform vec3 uFoliageDeep;
  uniform vec3 uFoliageMid;
  uniform vec3 uFoliageTip;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  uniform vec3 uAccentC;

  attribute vec3 aPosGalaxy;
  attribute vec3 aPosHeart;
  attribute vec3 aPosSnowflake;
  attribute float aColorRole; // 0..1 deep->mid pine, 1..2 mid->tip frost, 2..3 gold, 3..4 ruby, 4..5 diamond
  attribute float aSize;
  attribute float aRandom;
  attribute float aPhase;
  attribute float aHeightNorm;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  varying float vIsStar;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    // 1. Per-formation living motion before blending
    vec3 pTree = position;
    vec3 pGalaxy = aPosGalaxy;
    vec3 pHeart = aPosHeart;
    vec3 pFlake = aPosSnowflake;

    // Galaxy: sweeping differential orbital swirl
    if (uMorphWeights.y > 0.001) {
      float swirlAngle = uTime * 0.3 * (1.2 - clamp(length(pGalaxy.xz) * 0.06, 0.0, 0.85));
      pGalaxy.xz = rot2(swirlAngle) * pGalaxy.xz;
      pGalaxy.y += sin(uTime * 1.1 + length(pGalaxy.xz) * 0.7 + aPhase) * 0.14;
    }

    // Heart: gentle living double-pulse heartbeat + dreamy hover
    if (uMorphWeights.z > 0.001) {
      float beatCycle = fract(uTime * 0.78);
      float lub = exp(-pow((beatCycle - 0.12) * 14.0, 2.0));
      float dub = exp(-pow((beatCycle - 0.28) * 16.0, 2.0)) * 0.65;
      float beatScale = 1.0 + (lub + dub) * (0.065 + uAudioEnergy * 0.05);
      pHeart -= vec3(0.0, 1.25, 0.0);
      pHeart *= beatScale;
      pHeart.xz = rot2(sin(uTime * 0.45) * 0.22) * pHeart.xz;
      pHeart += vec3(0.0, 1.25 + sin(uTime * 1.3) * 0.14, 0.0);
    }

    // Snowflake: majestic upright crystalline mandala rotation
    if (uMorphWeights.w > 0.001) {
      pFlake -= vec3(0.0, 1.25, 0.0);
      pFlake.xy = rot2(uTime * 0.18) * pFlake.xy;
      pFlake.z += sin(uTime * 1.6 + aPhase * 3.0) * 0.08;
      pFlake += vec3(0.0, 1.25, 0.0);
    }

    vec3 formedPos =
      pTree * uMorphWeights.x +
      pGalaxy * uMorphWeights.y +
      pHeart * uMorphWeights.z +
      pFlake * uMorphWeights.w;

    // 2. Continuous analog Hand-Gesture Expansion (Open Palm -> Blooming Constellation)
    float spreadEase = uGestureSpread * uGestureSpread * (3.0 - 2.0 * uGestureSpread);
    vec3 basePos = formedPos;
    if (spreadEase > 0.001) {
      float theta = aPhase * 2.0 + aRandom * 6.28318;
      float phi = acos(clamp(aHeightNorm * 2.0 - 1.0, -0.99, 0.99));
      float shellR = 3.8 + aRandom * 8.6;
      vec3 nebulaPos = vec3(
        shellR * sin(phi) * cos(theta),
        shellR * cos(phi) + 1.1,
        shellR * sin(phi) * sin(theta)
      );
      basePos = mix(formedPos, nebulaPos, spreadEase);
      float twist = spreadEase * (1.85 - aHeightNorm * 0.9) + uTime * 0.22 * spreadEase;
      basePos.xz = rot2(twist) * basePos.xz;
      basePos.y += sin(uTime * 0.8 + aPhase * 4.0) * 0.28 * spreadEase;
    }

    // 2b. Santa's Progressive Magic Conjuring Reveal (bottom -> top painting wave!)
    float revealEdge = uBuildProgress * 1.14 - 0.04;
    float birthMask = smoothstep(revealEdge + 0.015, revealEdge - 0.13, aHeightNorm);
    if (birthMask <= 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vSparkle = 0.0;
      vIsStar = 0.0;
      return;
    }
    float birthFlare = sin(clamp(birthMask, 0.0, 1.0) * 3.14159265) * (1.0 - smoothstep(0.95, 1.0, uBuildProgress));
    // Swirling golden emergence spiral as each bough tier materializes from Santa's wand!
    if (birthMask < 0.995) {
      float emergeT = 1.0 - birthMask;
      basePos.xz = rot2(emergeT * 2.4) * basePos.xz * (0.45 + 0.55 * birthMask);
      basePos.y -= emergeT * 0.65;
    }

    // Living breath motion
    float breath = sin(uTime * 1.25 + aPhase + aHeightNorm * 4.2) * 0.032;
    basePos.xz *= 1.0 + breath * (0.3 + 0.35 * uAudioEnergy) * uMorphWeights.x;

    // Gentle arctic breeze on tree tips
    float treeFactor = uMorphWeights.x * (1.0 - spreadEase);
    float wind = sin(uTime * 0.85 + basePos.y * 0.65 + aPhase) * 0.032 * treeFactor;
    basePos.x += wind;
    basePos.z += cos(uTime * 0.7 + basePos.y * 0.55) * 0.022 * treeFactor;

    // 3. Interactive 3D Pointer / Index-Finger Magic Wand magnetic swirl
    float pointerBoost = 0.0;
    if (uPointerStrength > 0.01) {
      vec3 toParticle = basePos - uPointerPos;
      float dist = length(toParticle);
      float radius = 2.85;
      if (dist < radius) {
        float influence = pow(1.0 - dist / radius, 2.0) * uPointerStrength;
        vec3 dir = dist > 0.001 ? toParticle / dist : vec3(0.0, 1.0, 0.0);
        vec3 swirl = normalize(cross(vec3(0.0, 1.0, 0.0), dir + vec3(0.001)));
        basePos += (dir * 0.68 + swirl * 0.62) * influence;
        pointerBoost = influence;
      }
    }

    // 4. Expanding chromatic shockwave pulse
    float pulseGlow = 0.0;
    if (uPulseActive > 0.01) {
      float waveRadius = uPulseAge * 9.8;
      float distToOrigin = distance(basePos, uPulseOrigin);
      float ringBand = exp(-pow((distToOrigin - waveRadius) * 1.18, 2.0));
      float fade = max(0.0, 1.0 - uPulseAge * 0.55);
      pulseGlow = ringBand * fade * uPulseActive;
      vec3 pushDir = normalize(basePos - uPulseOrigin + vec3(0.0001));
      basePos += pushDir * pulseGlow * 0.36;
    }

    // 5. Ascending wish orb proximity glow
    float wishGlow = 0.0;
    if (uWishActive > 0.01) {
      float dWish = distance(basePos, uWishPos);
      wishGlow = exp(-dWish * dWish * 0.45) * uWishActive;
      basePos += normalize(basePos - uWishPos + vec3(0.0001)) * wishGlow * 0.2;
    }

    // 6. Dynamic Couture Theme Coloring
    vec3 col;
    float isStar = 0.0;
    if (aColorRole < 1.0) {
      col = mix(uFoliageDeep, uFoliageMid, clamp(aColorRole, 0.0, 1.0));
    } else if (aColorRole < 2.0) {
      col = mix(uFoliageMid, uFoliageTip, clamp(aColorRole - 1.0, 0.0, 1.0));
    } else if (aColorRole < 3.0) {
      col = mix(uAccentA, uAccentC, aRandom * 0.25);
      isStar = 1.0;
    } else if (aColorRole < 4.0) {
      col = mix(uAccentB, uAccentC, aRandom * 0.2);
      isStar = 1.0;
    } else {
      col = uAccentC;
      isStar = 1.0;
    }

    // Fine diamond shimmer & gesture bloom radiance
    float twinkleSpeed = 2.0 + aRandom * 3.6;
    float twinkle = 0.62 + 0.38 * sin(uTime * twinkleSpeed + aPhase * 6.2831);
    float crispFlash = pow(max(0.0, sin(uTime * (1.7 + aRandom * 2.4) + aPhase * 12.0)), 9.0);

    float totalBoost =
      pointerBoost * 1.2 +
      pulseGlow * 1.6 +
      wishGlow * 1.9 +
      birthFlare * 2.2 +
      spreadEase * 0.35 +
      uAudioEnergy * (0.24 + isStar * 0.55);

    vec3 highlightTint = mix(uAccentA, uAccentC, 0.45);
    col = mix(col, highlightTint * 1.35, clamp(pulseGlow * 0.68 + wishGlow * 0.8 + pointerBoost * 0.5 + birthFlare * 0.9, 0.0, 0.92));

    // Rich jewel saturation on pine foliage; crisp sparkle on fairy-light accents
    float baseLuminance = mix(0.86, 1.34, isStar);
    col *= (baseLuminance + twinkle * 0.24 + crispFlash * (0.26 + isStar * 0.72) + totalBoost * 0.48);

    vec4 mvPosition = modelViewMatrix * vec4(basePos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float sizePulse = (1.0 + crispFlash * 0.38 + pulseGlow * 0.65 + wishGlow * 0.75 + birthFlare * 0.95 + pointerBoost * 0.4 + spreadEase * 0.22 + uAudioEnergy * 0.2) * (0.25 + 0.75 * birthMask);
    float finalSize = aSize * sizePulse * uPixelRatio * (158.0 / max(2.0, -mvPosition.z));
    gl_PointSize = clamp(finalSize, 1.6, 36.0);

    vColor = col;
    float baseAlpha = mix(0.42, 0.88, isStar);
    vAlpha = clamp((baseAlpha + twinkle * 0.14 + totalBoost * 0.32) * birthMask, 0.0, 1.0);
    vSparkle = crispFlash;
    vIsStar = isStar;
  }
`;

export const TREE_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSparkle;
  varying float vIsStar;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Razor-crisp jewel pinpoint + silky circular halo
    float core = exp(-d * d * 28.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.5) * 0.42;

    // 4-point diamond diffraction glint on fairy lights & shimmering needles
    float crossX = exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 7.5);
    float crossY = exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 7.5);
    float starFlare = (crossX + crossY) * (vIsStar * 0.44 + vSparkle * 0.48);

    float intensity = core * 1.12 + halo + starFlare;
    vec3 finalCol = vColor * intensity + vec3(1.0) * core * (vIsStar * 0.24 + vSparkle * 0.18);

    gl_FragColor = vec4(finalCol, clamp(intensity * vAlpha, 0.0, 1.0));
  }
`;

export const RIBBON_PARTICLE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec3 uRibbonA;
  uniform vec3 uRibbonB;
  uniform vec4 uMorphWeights; // x: tree, y: galaxy, z: heart, w: snowflake
  uniform float uGestureSpread;
  uniform float uBuildProgress;
  uniform float uAudioEnergy;

  attribute float aT;
  attribute float aStrand;
  attribute float aSpread;
  attribute float aSize;
  attribute float aRandom;

  varying vec3 vColor;
  varying float vAlpha;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float t = fract(aT + uTime * (0.042 + aStrand * 0.01));

    // 1. Tree double-helix ribbon
    float height = -4.15 + t * 9.85;
    float coneRadius = pow(max(0.0, 1.0 - t), 0.92) * 3.82 + 0.16;
    float angle = t * 5.6 * 6.283185 + aStrand * 3.1415926 + uTime * 0.28;
    float rTree = coneRadius + sin(t * 22.0 + uTime * 2.2) * 0.07 + aSpread;
    vec3 posTree = vec3(
      cos(angle) * rTree,
      height + sin(angle * 2.0 + uTime * 1.8) * 0.06 + (aRandom - 0.5) * 0.14,
      sin(angle) * rTree
    );

    // 2. Galaxy tilted luminous twin spiral arms
    float gR = 1.1 + t * 8.6 + aSpread * 1.4;
    float gAng = gR * 0.72 + aStrand * 3.1415926 + uTime * 0.26;
    vec3 posGalaxy = vec3(cos(gAng) * gR, (aRandom - 0.5) * 0.45 + 0.85, sin(gAng) * gR);
    posGalaxy.yz = rot2(0.38) * posGalaxy.yz;

    // 3. Giant 3D Heart luminous perimeter outline!
    float hu = t * 6.283185;
    float hx = 16.0 * pow(sin(hu), 3.0) * 0.345;
    float hy = (13.0 * cos(hu) - 5.0 * cos(2.0 * hu) - 2.0 * cos(3.0 * hu) - cos(4.0 * hu)) * 0.345;
    float hDepth = (aStrand - 0.5) * 1.35 + aSpread * 1.6;
    vec3 posHeart = vec3(hx, hy, hDepth);
    posHeart.xz = rot2(sin(uTime * 0.45) * 0.22) * posHeart.xz;
    posHeart.y += 1.55 + sin(uTime * 1.3) * 0.14;

    // 4. Giant 6-Pointed Crystalline Snowflake Star Contour!
    float su = t * 6.283185;
    float starWave = 3.6 + 2.55 * pow(abs(cos(su * 3.0)), 1.6);
    float sR = starWave * (aStrand < 0.5 ? 1.0 : 0.48) + aSpread * 0.9;
    vec3 posFlake = vec3(cos(su) * sR, sin(su) * sR, (aRandom - 0.5) * 0.35);
    posFlake.xy = rot2(uTime * 0.18) * posFlake.xy;
    posFlake.y += 1.25;

    vec3 formedPos =
      posTree * uMorphWeights.x +
      posGalaxy * uMorphWeights.y +
      posHeart * uMorphWeights.z +
      posFlake * uMorphWeights.w;

    // Open-palm bloom expansion
    float spreadEase = uGestureSpread * uGestureSpread * (3.0 - 2.0 * uGestureSpread);
    float expandR = 6.8 + aStrand * 2.2 + aSpread * 3.2;
    float expandAngle = aT * 6.283185 * 2.0 + uTime * (0.24 + aStrand * 0.08);
    vec3 orbitPos = vec3(
      cos(expandAngle) * expandR,
      sin(expandAngle * 2.0 + aStrand * 1.6) * 2.6 + (aRandom - 0.5) * 1.1,
      sin(expandAngle) * expandR
    );

    vec3 finalPos = mix(formedPos, orbitPos, spreadEase);

    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float buildMask = smoothstep(uBuildProgress + 0.02, uBuildProgress - 0.1, t);
    if (buildMask <= 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    float edgeFade = mix(1.0, smoothstep(0.0, 0.07, t) * smoothstep(1.0, 0.93, t), uMorphWeights.x);
    float twinkle = 0.65 + 0.35 * sin(uTime * 4.8 + aRandom * 20.0);

    vec3 col = mix(uRibbonA, uRibbonB, aStrand * 0.72 + sin(t * 6.28 + uTime) * 0.16);
    col *= (1.16 + uAudioEnergy * 0.45);

    vColor = col;
    vAlpha = edgeFade * twinkle * (0.64 + uAudioEnergy * 0.24) * buildMask;

    float sz = aSize * (1.0 + uAudioEnergy * 0.28) * uPixelRatio * (162.0 / max(2.0, -mvPosition.z));
    gl_PointSize = clamp(sz, 1.6, 26.0);
  }
`;

export const RIBBON_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 32.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.6) * 0.42;
    vec3 col = vColor * (core + halo) + vec3(1.0) * core * 0.18;
    gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`;

export const AURORA_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave =
      sin(uv.x * 9.0 + uTime * 0.32) * 2.4 +
      cos(uv.x * 16.0 - uTime * 0.24) * 1.15;
    pos.z += wave;
    pos.y += sin(uv.x * 6.0 + uTime * 0.18) * 1.2;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const AURORA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform vec3 uAuroraC;
  uniform float uAudioEnergy;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float curtain1 = noise(vec2(vUv.x * 14.0 + uTime * 0.11, vUv.y * 2.0 - uTime * 0.07));
    float curtain2 = noise(vec2(vUv.x * 28.0 - uTime * 0.16, vUv.y * 3.5));
    float rays = pow(curtain1 * 0.65 + curtain2 * 0.45, 1.9);

    float verticalFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
    float horizFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

    vec3 col = mix(uAuroraA, uAuroraB, smoothstep(0.15, 0.68, vUv.y + curtain1 * 0.22));
    col = mix(col, uAuroraC, smoothstep(0.55, 0.96, vUv.y + curtain2 * 0.25));

    float alpha = rays * verticalFade * horizFade * (0.36 + uAudioEnergy * 0.2);
    gl_FragColor = vec4(col * (1.18 + uAudioEnergy * 0.3), clamp(alpha, 0.0, 0.62));
  }
`;

export const ICE_GROUND_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ICE_GROUND_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uGroundGlow;
  uniform vec3 uAccentA;
  uniform vec3 uAccentB;
  uniform float uAudioEnergy;
  uniform float uRippleAge;
  uniform float uRippleActive;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float r = length(p);
    float angle = atan(p.y, p.x);

    float diskFade = smoothstep(22.0, 3.0, r);
    if (diskFade <= 0.001) discard;

    // Soft velvety obsidian-mirror reflection pool
    float centerPool = exp(-r * r * 0.085);
    float outerHalo = exp(-pow(r - 4.3, 2.0) * 0.3) * 0.28;

    // Fine watchmaker-style engraved concentric filigree rings
    float ring1 = exp(-pow(abs(r - 4.25) * 24.0, 2.0));
    float ring2 = exp(-pow(abs(r - 5.85) * 28.0, 2.0));
    float ring3 = exp(-pow(abs(r - 7.9) * 22.0, 2.0)) * 0.45;

    // Delicate 12-point compass filigree ticks
    float ticks = pow(max(0.0, cos(angle * 12.0 + uTime * 0.14)), 24.0) *
                  exp(-pow(abs(r - 5.05) * 2.6, 2.0)) * 0.48;
    float innerStar = pow(max(0.0, cos(angle * 6.0 - uTime * 0.1)), 14.0) *
                      exp(-pow(abs(r - 2.95) * 1.6, 2.0)) * 0.28;

    // Expanding shockwave ring
    float shockRing = 0.0;
    if (uRippleActive > 0.01) {
      float waveR = uRippleAge * 11.5;
      shockRing = exp(-pow((r - waveR) * 2.6, 2.0)) * max(0.0, 1.0 - uRippleAge * 0.65) * uRippleActive;
    }

    // Crisp circular frosted-ice diamond pinpoints
    vec2 gridP = p * 2.3;
    vec2 cell = floor(gridP);
    vec2 local = fract(gridP) - 0.5;
    float rnd = hash(cell);
    vec2 jitter = vec2(hash(cell + 17.3) - 0.5, hash(cell + 41.7) - 0.5) * 0.45;
    float sparkDot = exp(-dot(local - jitter, local - jitter) * 90.0);
    float glint = step(0.87, rnd) * sparkDot * (0.35 + 0.65 * sin(uTime * 3.0 + rnd * 40.0)) * exp(-r * 0.11);

    vec3 col = uGroundGlow * (0.3 + centerPool * 1.05);
    col += mix(uAccentA, uAccentB, 0.5 + 0.5 * sin(angle * 2.0 + uTime * 0.35)) *
           (centerPool * 0.24 + outerHalo * (0.35 + uAudioEnergy * 0.45));
    col += uAccentA * (ring1 * (0.55 + uAudioEnergy * 0.65) + ticks + innerStar);
    col += uAccentB * (ring2 * 0.42 + ring3 * 0.28);
    col += mix(uAccentA, vec3(1.0), 0.5) * (shockRing * 1.55 + glint * 0.9);

    float alpha = clamp(
      (0.22 + centerPool * 0.48 + ring1 * 0.48 + ring2 * 0.32 + shockRing * 0.78 + glint * 0.5) * diskFade,
      0.0,
      0.9
    );
    gl_FragColor = vec4(col, alpha);
  }
`;

export const SNOW_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSnowIntensity;
  uniform float uWindStrength;

  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aDrift;
  attribute float aLayer; // 0 = distant fine flurry, 1 = mid crisp 6-point crystal, 2 = near soft bokeh orb

  varying float vAlpha;
  varying float vRot;
  varying float vLayer;

  void main() {
    if (uSnowIntensity <= 0.005) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vRot = 0.0;
      vLayer = aLayer;
      return;
    }

    vec3 pos = position;
    float totalH = 26.0;
    float fallRate = aSpeed * (0.85 + uWindStrength * 0.45);
    float y = mod(pos.y - uTime * fallRate + 5.5, totalH) - 5.5;
    pos.y = y;

    // Gentle diagonal winter breeze + individual swirling eddy turbulence
    float gust = sin(uTime * 0.28 + aPhase * 0.4) * 0.65 + 0.55;
    float windX = (uTime * 0.55 * uWindStrength + sin(uTime * 0.65 + aPhase + y * 0.2) * aDrift) * gust;
    float spanX = 36.0;
    pos.x = mod(pos.x + windX + spanX * 0.5, spanX) - spanX * 0.5;
    pos.z += cos(uTime * 0.52 + aPhase * 1.37 + y * 0.18) * aDrift * 0.9;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float fadeY = smoothstep(-5.5, -3.2, y) * smoothstep(20.5, 16.0, y);
    float twinkle = 0.68 + 0.32 * sin(uTime * 2.1 + aPhase * 2.7);
    float layerAlpha = aLayer > 1.5 ? 0.52 : (aLayer > 0.5 ? 0.9 : 0.72);
    vAlpha = fadeY * twinkle * layerAlpha * uSnowIntensity;
    vRot = uTime * (0.45 + aSpeed * 0.3) + aPhase;
    vLayer = aLayer;

    float depthScale = 230.0 / max(1.8, -mvPosition.z);
    float maxPt = aLayer > 1.5 ? 44.0 : 28.0;
    gl_PointSize = clamp(aSize * uPixelRatio * depthScale, 1.6, maxPt);
  }
`;

export const SNOW_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vRot;
  varying float vLayer;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float c = cos(vRot);
    float s = sin(vRot);
    vec2 ruv = mat2(c, -s, s, c) * uv;

    float intensity;
    if (vLayer > 1.5) {
      // Foreground dreamy out-of-focus cinematic snow bokeh
      float bokeh = pow(max(0.0, 1.0 - d * 2.0), 1.65);
      float rim = exp(-pow((d - 0.33) * 10.0, 2.0)) * 0.22;
      intensity = bokeh * 0.78 + rim;
    } else if (vLayer > 0.5) {
      // Mid-ground crisp 6-pointed sparkling snow crystal
      float angle = atan(ruv.y, ruv.x);
      float spokes = pow(abs(cos(angle * 3.0)), 6.0) * smoothstep(0.49, 0.08, d);
      float hexCore = smoothstep(0.24, 0.04, d);
      float halo = exp(-d * d * 18.0) * 0.62;
      intensity = max(halo, spokes * 0.92 + hexCore * 0.75);
    } else {
      // Distant soft wintry sky flakes
      intensity = exp(-d * d * 22.0);
    }

    vec3 col = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.99, 1.0), clamp(intensity, 0.0, 1.0));
    gl_FragColor = vec4(col * intensity, clamp(intensity * vAlpha, 0.0, 1.0));
  }
`;

export const NOEL_DUST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScatter;    // 0 -> 1: wide billowing spiral smoke nebula (00:03)
  uniform float uGather;     // 0 -> 1: condensed thick milky-pink glowing smoke cloud (00:04)
  uniform float uBaseSkirt;  // 0 -> 1: radial smoky mist base skirt + reflection (00:05 -> 00:08)
  uniform float uOpacity;

  attribute float aAngle;
  attribute float aRadius;
  attribute float aArm;
  attribute float aSize;
  attribute float aRand;
  attribute float aKind; // 0 = wispy billowing FBM smoke puff, 1 = fine luminous stardust grain

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vRot;
  varying float vSeed;

  void main() {
    if (uOpacity <= 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vKind = aKind;
      vRot = 0.0;
      vSeed = aRand;
      return;
    }

    float sc = smoothstep(0.0, 1.0, uScatter);
    float ga = smoothstep(0.0, 1.0, uGather);
    float bs = smoothstep(0.0, 1.0, uBaseSkirt);

    // 1. Wide billowing spiral smoke nebula disc (00:03 scatter)
    float spiralR = mix(0.25, aRadius * 7.8, sc);
    float spinAngle = aAngle + aArm * 2.0944 + spiralR * 0.56 - uTime * (0.95 - aRadius * 0.35);
    float ridgeWave = sin(spiralR * 1.15 - uTime * 1.8 + aRand * 6.28) * (0.28 + aRadius * 0.24);
    vec3 galaxyPos = vec3(
      cos(spinAngle) * spiralR,
      mix(4.6, -2.2 + ridgeWave + (aRand - 0.5) * 0.85, sc),
      sin(spinAngle) * spiralR
    );

    // 2. Dense cottony milky-pink horizontal smoke cloud pillow (00:04 gather)
    float cloudR = pow(aRadius, 0.72) * 3.85;
    float cloudAng = spinAngle + ga * 1.35;
    float cloudThick = sqrt(max(0.04, 1.0 - aRadius * aRadius)) * 1.18;
    vec3 cloudPos = vec3(
      cos(cloudAng) * cloudR,
      -0.75 + (aRand - 0.5) * cloudThick * 1.55 + sin(uTime * 1.9 + aAngle) * 0.08,
      sin(cloudAng) * cloudR
    );

    vec3 pos = mix(galaxyPos, cloudPos, ga);

    // 3. Exact radial smoky mist base skirt + soft reflection below (00:05 user screenshot!)
    float spokeBoost = 0.0;
    if (bs > 0.001) {
      // Even 360-degree distribution across 22 radial smoky-white tendrils fanning outward!
      float spokeIdx = floor(aRand * 22.0);
      float localJitter = (fract(aRand * 97.3) - 0.5) * 0.16;
      float spokeAngle = (spokeIdx / 22.0) * 6.2831853 + localJitter;
      float uniformAng = fract(aRand * 37.13) * 6.2831853;
      float swirlDrift = aRadius * 0.16 + uTime * 0.11;
      // 58% aligned cleanly along the 22 radial smoke ribs, 42% filling the misty mauve skirt uniformly
      float onSpoke = step(0.42, fract(aRand * 13.7));
      float baseAng = mix(uniformAng + uTime * 0.08, spokeAngle + swirlDrift, onSpoke);
      float baseR = 0.25 + pow(aRadius, 0.85) * 4.55;

      // Subtle domed mist mound + faint mirrored smoke reflection below base plane
      float isReflect = step(0.86, aRand);
      float domeH = (1.0 - aRadius * 0.55) * 0.72 * (0.45 + 0.55 * abs(sin(baseAng * 11.0 + aRadius * 3.0)));
      float skirtY = isReflect > 0.5
        ? -4.38 - (aRand - 0.86) * 4.2
        : -4.22 + domeH * (0.28 + 0.72 * fract(aRand * 17.3));

      vec3 skirtPos = vec3(cos(baseAng) * baseR, skirtY, sin(baseAng) * baseR);
      pos = mix(pos, skirtPos, bs);

      spokeBoost = onSpoke * (0.45 + 0.55 * aRadius) * (1.0 - isReflect * 0.8) * bs;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Faithful mauve-rose-milky-white smoke palette calibrated so additive sum NEVER blows out white on base skirt!
    vec3 deepMauve = vec3(0.36, 0.14, 0.29);
    vec3 dustyPink = vec3(0.68, 0.36, 0.58);
    vec3 milkyRose = vec3(0.95, 0.78, 0.9);

    float coreBias = exp(-aRadius * 1.45);
    vec3 col = mix(deepMauve, dustyPink, clamp(aRand * 0.55 + coreBias * 0.45, 0.0, 1.0));
    col = mix(col, milkyRose, clamp(ga * (1.0 - bs) * 0.65 + coreBias * (1.0 - bs) * 0.3 + spokeBoost * 0.55, 0.0, 0.92));

    // Subtle dimming on the mirrored mist reflection underneath the base skirt
    float reflectDim = bs > 0.5 && aRand > 0.86 ? 0.38 : 1.0;

    float twinkle = aKind > 0.5
      ? (0.58 + 0.42 * sin(uTime * 6.0 + aRand * 32.0))
      : (0.86 + 0.14 * sin(uTime * 1.4 + aRand * 12.0));

    // Dial additive density cleanly down during baseSkirt so all 22 smoky ribs read crisp and moody (zero white washout!)
    float nebulaPuffA = 0.085 + ga * (1.0 - bs) * 0.095;
    float skirtPuffA = 0.032 + spokeBoost * 0.048;
    float nebulaGrainA = 0.42;
    float skirtGrainA = 0.24 + spokeBoost * 0.36;

    float baseAlpha = aKind > 0.5
      ? mix(nebulaGrainA, skirtGrainA, bs)
      : mix(nebulaPuffA, skirtPuffA, bs);

    vColor = col * (aKind > 0.5 ? 0.98 : 0.76) * reflectDim;
    vAlpha = uOpacity * baseAlpha * twinkle * (0.62 + 0.38 * (1.0 - aRadius * 0.38));
    vKind = aKind;
    vRot = aAngle + uTime * (0.18 + aRand * 0.22);
    vSeed = aRand;

    float sizeScale = aKind > 0.5 ? 160.0 : mix(260.0, 195.0, bs);
    float sz = aSize * uPixelRatio * (sizeScale / max(2.2, -mvPosition.z));
    gl_PointSize = clamp(sz, aKind > 0.5 ? 1.4 : 8.0, aKind > 0.5 ? 11.0 : mix(82.0, 48.0, bs));
  }
`;

export const NOEL_DUST_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vRot;
  varying float vSeed;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(3.7, 1.9);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    if (vAlpha <= 0.003) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (vKind > 0.5) {
      // Fine luminous stardust sparkle grain inside the smoke
      float core = exp(-d * d * 28.0);
      float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4) * 0.42;
      vec3 col = vColor * (core * 1.15 + halo) + vec3(1.0, 0.94, 0.98) * core * 0.18;
      gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
    } else {
      // Billowing organic wispy FBM smoke/mist puff!
      float c = cos(vRot);
      float s = sin(vRot);
      vec2 ruv = mat2(c, -s, s, c) * uv;
      float n = fbm(ruv * 4.2 + vec2(vSeed * 19.3, vSeed * 7.1));
      float radial = smoothstep(0.5, 0.04, d);
      float puff = radial * radial * (0.48 + 0.72 * n);
      gl_FragColor = vec4(vColor * puff, clamp(puff * vAlpha, 0.0, 0.85));
    }
  }
`;

export const NOEL_STRATA_SMOKE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uForm;    // 0 -> 1: smoky 36-tier cone rises from base mist into full silhouette (00:05)
  uniform float uIgnite;  // 0 -> 1: bottom-to-top frosted crystallization wave sweeping across smoky strata (00:06)
  uniform float uOpacity;

  attribute float aHeightNorm; // 0..1 across 36 discrete horizontal smoky strata layers
  attribute float aAngle;
  attribute float aRadialFrac; // 0 = inner mist core, 1 = outer wispy bough edge
  attribute float aSize;
  attribute float aRand;
  attribute float aKind;       // 0 = soft smoky cloud puff, 1 = granular mist particle

  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vRot;
  varying float vSeed;

  void main() {
    if (uOpacity <= 0.004 || uForm <= 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vKind = aKind;
      vRot = 0.0;
      vSeed = aRand;
      return;
    }

    // Progressive emergence from base to apex so the smoky tree rises organically out of the gathered cloud
    float emergeEdge = uForm * 1.18;
    float emergeMask = smoothstep(emergeEdge + 0.02, emergeEdge - 0.16, aHeightNorm);
    if (emergeMask <= 0.003) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vKind = aKind;
      vRot = 0.0;
      vSeed = aRand;
      return;
    }

    // Fade away behind the upward bright crystallization wave (keeps smoky upper cone visible at 00:06!)
    float igniteEdge = uIgnite * 1.16 - 0.05;
    float consumed = smoothstep(igniteEdge - 0.14, igniteEdge + 0.04, aHeightNorm);
    float waveFlash = exp(-pow((aHeightNorm - igniteEdge) * 11.0, 2.0)) * step(0.01, uIgnite) * (1.0 - smoothstep(0.94, 1.0, uIgnite));
    // Keep a delicate outer smoky halo clinging lightly around the tree perimeter as it crystallizes
    float perimeterMist = (1.0 - consumed) * smoothstep(0.75, 1.0, aRadialFrac) * 0.24 * (1.0 - smoothstep(0.85, 1.0, uIgnite));
    float visMask = emergeMask * max(consumed, perimeterMist);

    if (visMask <= 0.003 && waveFlash <= 0.01) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vKind = aKind;
      vRot = 0.0;
      vSeed = aRand;
      return;
    }

    vec3 pos = position;
    // Gentle organic smoke billow & horizontal drift around the stratified pine boughs
    float rotA = uTime * 0.18 + (1.0 - emergeMask) * 1.4;
    float cr = cos(rotA);
    float sr = sin(rotA);
    pos.xz = mat2(cr, -sr, sr, cr) * pos.xz;

    float wisp = sin(uTime * 1.5 + aHeightNorm * 14.0 + aAngle * 3.0) * 0.09 * aRadialFrac;
    pos.x += wisp * cos(aAngle);
    pos.z += wisp * sin(aAngle);
    pos.y -= (1.0 - emergeMask) * 0.55;
    pos.y += sin(uTime * 1.1 + aAngle * 2.0 + aRand * 6.28) * 0.035;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Exact translucent smoky plum-mauve -> dusty rose strata palette matching user's 00:05 screenshot!
    // Compensate for smaller cone circumference near the apex so the top tiers stay moody plum-mauve (zero white blowout!)
    float apexDensityComp = mix(0.22, 1.0, pow(max(0.02, 1.0 - aHeightNorm), 0.78));

    vec3 deepPlum = vec3(0.28, 0.1, 0.23);
    vec3 smokyRose = vec3(0.58, 0.28, 0.49);
    vec3 frostedMist = vec3(0.95, 0.8, 0.92);

    float rimBright = smoothstep(0.45, 1.0, aRadialFrac);
    vec3 col = mix(deepPlum, smokyRose, 0.3 + rimBright * 0.55 + aRand * 0.15);
    col = mix(col, frostedMist, clamp(waveFlash * 0.88, 0.0, 1.0));

    float baseAlpha = (aKind > 0.5
      ? (0.26 + rimBright * 0.2)
      : (0.055 + rimBright * 0.045)) * apexDensityComp;

    vColor = col * (0.85 + waveFlash * 0.95);
    vAlpha = uOpacity * max(visMask, waveFlash * 0.78) * baseAlpha;
    vKind = aKind;
    vRot = aAngle + uTime * 0.25;
    vSeed = aRand;

    float sizeScale = aKind > 0.5 ? 155.0 : 210.0;
    float sz = aSize * uPixelRatio * (sizeScale / max(2.2, -mvPosition.z)) * mix(0.62, 1.0, 1.0 - aHeightNorm);
    gl_PointSize = clamp(sz, aKind > 0.5 ? 1.4 : 6.0, aKind > 0.5 ? 9.5 : 44.0);
  }
`;

export const NOEL_STRATA_SMOKE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vRot;
  varying float vSeed;

  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    if (vAlpha <= 0.003) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    if (vKind > 0.5) {
      // Soft misty fine stratum particle
      float soft = exp(-d * d * 20.0);
      gl_FragColor = vec4(vColor * soft, clamp(soft * vAlpha, 0.0, 1.0));
    } else {
      // Wispy layered smoke puff
      float c = cos(vRot);
      float s = sin(vRot);
      vec2 ruv = mat2(c, -s, s, c) * uv;
      float n = 0.55 * vnoise(ruv * 3.8 + vec2(vSeed * 13.7, vSeed * 5.3))
              + 0.45 * vnoise(ruv * 7.6 + vec2(2.4, 8.1));
      float radial = smoothstep(0.5, 0.06, d);
      float puff = radial * radial * (0.45 + 0.7 * n);
      gl_FragColor = vec4(vColor * puff, clamp(puff * vAlpha, 0.0, 0.8));
    }
  }
`;

export const HEART_CROWN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uReveal; // 0 -> 1 coalescing from swirling stardust into 3D heart topper!
  uniform float uAudioEnergy;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  attribute float aSize;
  attribute float aPhase;
  attribute float aEdge;

  varying vec3 vColor;
  varying float vAlpha;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    if (uReveal <= 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    float rev = smoothstep(0.0, 1.0, uReveal);
    float beat = 1.0 + sin(uTime * 3.0) * 0.035 + uAudioEnergy * 0.12;
    vec3 pos = position * beat;

    // Swirl inward from dispersed stardust as uReveal climbs 0 -> 1
    if (rev < 0.999) {
      float inv = 1.0 - rev;
      pos.xz = rot2(inv * 4.2 + aPhase * inv) * pos.xz * (1.0 + inv * 2.4);
      pos.y += inv * (sin(aPhase * 5.0) * 1.15 - 0.5);
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float twinkle = 0.65 + 0.35 * sin(uTime * 5.2 + aPhase * 8.0);
    vec3 col = mix(uColorA, uColorB, aEdge * 0.65 + sin(aPhase + uTime) * 0.15);
    col = mix(col, vec3(1.0, 0.96, 0.99), aEdge * 0.45);
    vColor = col * (1.28 + uAudioEnergy * 0.35);
    vAlpha = rev * twinkle * (0.72 + aEdge * 0.28);

    float sz = aSize * uPixelRatio * (165.0 / max(1.8, -mvPosition.z));
    gl_PointSize = clamp(sz, 1.8, 22.0);
  }
`;

export const HEART_CROWN_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 32.0);
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.5) * 0.48;
    vec3 col = vColor * (core * 1.2 + halo) + vec3(1.0) * core * 0.25;
    gl_FragColor = vec4(col, clamp((core + halo) * vAlpha, 0.0, 1.0));
  }
`;

export const FIREWORK_PARTICLE_VERT = /* glsl */ `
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
    gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / max(2.0, -mvPosition.z)), 0.0, 32.0);
  }
`;

export const FIREWORK_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 34.0);
    float glow = pow(max(0.0, 1.0 - d * 2.0), 2.6) * 0.52;
    vec3 col = vColor * (core * 1.35 + glow) + vec3(1.0) * core * 0.25;
    gl_FragColor = vec4(col, clamp((core + glow) * vAlpha, 0.0, 1.0));
  }
`;

export const GODRAY_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const GODRAY_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uIntensity;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.7);
    float vertical = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
    float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.0 + uTime * 1.4);
    float alpha = fresnel * vertical * shimmer * 0.1 * uIntensity;
    gl_FragColor = vec4(uColor * 1.15, clamp(alpha, 0.0, 0.24));
  }
`;
