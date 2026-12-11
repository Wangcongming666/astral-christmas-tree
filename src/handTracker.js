import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const GESTURE_LABELS = {
  none: { icon: '✦', name: '等待手势', desc: '将手置于镜头前即可感应' },
  fist: { icon: '✊', name: '握拳 · 聚拢圣树', desc: '收拢星尘重塑圣诞树' },
  open: { icon: '🖐️', name: '张掌 · 星穹绽放', desc: '树体绽放，左右甩掌旋转' },
  one: { icon: '☝️', name: '比一 · 银河漩涡', desc: '化作倾斜四旋臂银河' },
  love: { icon: '🤟', name: '爱意 · 璀璨星心', desc: '化作跳动的 3D 立体巨心' },
  three: { icon: '3️⃣', name: '三指 · 极光雪晶', desc: '化作六瓣水晶雪花曼陀罗' },
  pinch: { icon: '🤏', name: '捏合 · 放大照片', desc: '拉近赏鉴正前方珍藏照片' },
  rotateLeft: { icon: '👈', name: '向左旋转', desc: '圣诞树顺势向左旋转' },
  rotateRight: { icon: '👉', name: '向右旋转', desc: '圣诞树顺势向右旋转' },
  peace: { icon: '✌️', name: '比耶 · 切换配色', desc: '流转五套高定极光配色' },
  thumbsUp: { icon: '👍', name: '点赞 · 漫天烟花', desc: '燃放漫天 3D 璀璨烟花' },
};

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export class HandGestureTracker {
  constructor({ videoEl, overlayCanvas, onUpdate, onDiscreteGesture, onStatusChange }) {
    this.videoEl = videoEl;
    this.canvas = overlayCanvas;
    this.ctx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    this.onUpdate = onUpdate || (() => {});
    this.onDiscreteGesture = onDiscreteGesture || (() => {});
    this.onStatusChange = onStatusChange || (() => {});

    this.landmarker = null;
    this._modelPromise = null;
    this._preloadProgress = 0;
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
    this.lastInferMs = 0;
    this.stream = null;
    this.active = false;
    this.loading = false;
    this.rafId = null;
    this.lastVideoTime = -1;

    this.state = {
      detected: false,
      gesture: 'none',
      displayGesture: 'none',
      handX: 0,
      handY: 0,
      spread: 0,
      pinch: 0,
      rotateVel: 0,
      flickImpulse: 0,
      indexX: 0,
      indexY: 0,
      handScale: 0.25,
    };

    this.candidateGesture = 'none';
    this.candidateFrames = 0;
    this.lastPeaceTrigger = 0;
    this.lastFireworkTrigger = 0;
    this.lastFormationTrigger = 0;
    this.lastSwipeTrigger = 0;
    this.lastFlickDir = 0;
    this.flickDisplayUntil = 0;
    this.prevRawHandX = null;
    this.prevFrameMs = 0;
    this.xHistory = [];
    this.lostFrames = 0;
  }

  async _fetchModelBytes(modelPath, onProgress) {
    // Persist model bytes in Cache API so repeat visits start with 0 KB download!
    const cacheName = 'astral-tree-mediapipe-v1';
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(cacheName);
        const cached = await cache.match(modelPath);
        if (cached) {
          onProgress?.(100);
          return new Uint8Array(await cached.arrayBuffer());
        }
      } catch {
        // Cache API unavailable in private browsing; fall through to network fetch
      }
    }

    const res = await fetch(modelPath);
    if (!res.ok) throw new Error(`模型加载失败 (HTTP ${res.status})`);

    // Clone into Cache API asynchronously before streaming body
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(cacheName);
        cache.put(modelPath, res.clone()).catch(() => {});
      } catch {
        // ignore cache write failure
      }
    }

    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body || !total) {
      const buf = new Uint8Array(await res.arrayBuffer());
      onProgress?.(100);
      return buf;
    }

    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onProgress?.(Math.min(99, Math.round((received / total) * 100)));
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    onProgress?.(100);
    return merged;
  }

  /**
   * Silently preloads WASM + HandLandmarker in background (e.g. while user enjoys the opening animation)
   * so clicking "手势感应" opens instantaneously (< 0.3s)!
   */
  preload() {
    if (this.landmarker || this._modelPromise) return this._modelPromise;
    if (!window.isSecureContext || window.location.protocol === 'file:') return null;
    return this.initModel(true).catch(() => {
      this._modelPromise = null;
    });
  }

  async initModel(silent = false) {
    if (this.landmarker) return;
    if (this._modelPromise) {
      if (!silent && this._preloadProgress < 100) {
        this.onStatusChange('loading', `正在加载手势模型 ${this._preloadProgress}%…`);
      }
      return this._modelPromise;
    }

    this._modelPromise = (async () => {
      if (!silent) this.onStatusChange('loading', '正在加载本地手势模型…');
      const base = import.meta.env.BASE_URL || './';
      const wasmPath = `${base}mediapipe/wasm`;
      const modelPath = `${base}mediapipe/hand_landmarker.task`;

      // Download WASM runtime & model bytes in parallel for maximum startup speed!
      let lastReported = -1;
      const [vision, modelBuffer] = await Promise.all([
        FilesetResolver.forVisionTasks(wasmPath),
        this._fetchModelBytes(modelPath, (pct) => {
          this._preloadProgress = pct;
          if (!silent && this.loading && pct - lastReported >= 12) {
            lastReported = pct;
            this.onStatusChange('loading', pct >= 100 ? '正在初始化视觉引擎…' : `正在加载手势模型 ${pct}%…`);
          }
        }),
      ]);

      const commonOpts = {
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      };

      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          ...commonOpts,
          baseOptions: { modelAssetBuffer: modelBuffer.slice(), delegate: 'GPU' },
        });
      } catch {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          ...commonOpts,
          baseOptions: { modelAssetBuffer: modelBuffer.slice(), delegate: 'CPU' },
        });
      }
    })();

    try {
      await this._modelPromise;
    } catch (err) {
      this._modelPromise = null;
      throw err;
    }
  }

  async start() {
    if (this.active || this.loading) return true;
    this.loading = true;

    try {
      if (!window.isSecureContext) {
        throw new Error('调用摄像头需使用 HTTPS 网址（当前为 HTTP，请配置 SSL 证书后访问）');
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('当前浏览器不支持摄像头访问，请使用 Safari / Chrome 打开');
      }

      // Request front camera permission & await model initialization IN PARALLEL!
      const camOpts = this.isMobile
        ? { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user', frameRate: { ideal: 24, max: 30 } }
        : { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: 'user', frameRate: { ideal: 30, max: 60 } };

      this.onStatusChange('loading', this.landmarker ? '正在开启摄像头…' : '正在开启摄像头并加载模型…');
      const [stream] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: camOpts, audio: false }),
        this.initModel(false),
      ]);
      this.stream = stream;

      // Mandatory iOS Safari inline video attributes
      this.videoEl.setAttribute('playsinline', '');
      this.videoEl.setAttribute('webkit-playsinline', '');
      this.videoEl.muted = true;
      this.videoEl.srcObject = this.stream;
      await new Promise((resolve) => {
        if (this.videoEl.readyState >= 1) {
          this.videoEl.play().then(resolve).catch(resolve);
        } else {
          this.videoEl.onloadedmetadata = () => {
            this.videoEl.play().then(resolve).catch(resolve);
          };
        }
      });

      if (this.canvas) {
        this.canvas.width = this.isMobile ? 192 : 256;
        this.canvas.height = this.isMobile ? 144 : 176;
      }

      this.active = true;
      this.loading = false;
      this.lastVideoTime = -1;
      this.prevRawHandX = null;
      this.xHistory = [];
      this.onStatusChange('active', '手势已开启 · 不同手势可切换圣树/星河/星心/雪晶');
      this.loop();
      return true;
    } catch (err) {
      this.loading = false;
      this.stop();
      const msg = err?.name === 'NotAllowedError'
        ? '摄像头权限被拒绝，请在浏览器设置中允许摄像头访问后重试'
        : err?.name === 'NotFoundError'
          ? '未检测到可用前置摄像头'
          : err?.message || '手势识别启动失败';
      this.onStatusChange('error', msg);
      return false;
    }
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
    this.state.detected = false;
    this.state.gesture = 'none';
    this.state.displayGesture = 'none';
    this.state.rotateVel = 0;
    this.state.flickImpulse = 0;
    this.prevRawHandX = null;
    this.onUpdate(this.state);
    this.onStatusChange('idle', '手势已关闭');
  }

  classifyHand(lm) {
    const wrist = lm[0];
    const thumbIp = lm[3];
    const thumbTip = lm[4];
    const indexMcp = lm[5];
    const indexPip = lm[6];
    const indexTip = lm[8];
    const middleMcp = lm[9];
    const middlePip = lm[10];
    const middleTip = lm[12];
    const ringPip = lm[14];
    const ringTip = lm[16];
    const pinkyPip = lm[18];
    const pinkyTip = lm[20];

    const palmSize = Math.max(0.06, dist2D(wrist, middleMcp));

    const indexExt = dist2D(wrist, indexTip) / (dist2D(wrist, indexPip) + 0.001);
    const middleExt = dist2D(wrist, middleTip) / (dist2D(wrist, middlePip) + 0.001);
    const ringExt = dist2D(wrist, ringTip) / (dist2D(wrist, ringPip) + 0.001);
    const pinkyExt = dist2D(wrist, pinkyTip) / (dist2D(wrist, pinkyPip) + 0.001);

    const indexReach = dist2D(wrist, indexTip) / palmSize;
    const middleReach = dist2D(wrist, middleTip) / palmSize;
    const ringReach = dist2D(wrist, ringTip) / palmSize;
    const pinkyReach = dist2D(wrist, pinkyTip) / palmSize;
    const thumbReach = dist2D(wrist, thumbTip) / palmSize;

    const isIndexUp = indexExt > 1.2 && indexReach > 1.4;
    const isMiddleUp = middleExt > 1.2 && middleReach > 1.42;
    const isRingUp = ringExt > 1.18 && ringReach > 1.32;
    const isPinkyUp = pinkyExt > 1.16 && pinkyReach > 1.18;

    // Anatomically true "clenched fist": all 4 fingertips curled back down to/below knuckle level!
    const indexTucked = indexReach < 1.06;
    const middleTucked = middleReach < 1.06;
    const ringTucked = ringReach < 1.02;
    const pinkyTucked = pinkyReach < 0.98;
    const isTightFist = indexTucked && middleTucked && ringTucked && pinkyTucked;

    const thumbOut = dist2D(thumbTip, indexMcp) > palmSize * 0.56;
    const isThumbUpVertical = thumbTip.y < thumbIp.y - 0.035 && thumbTip.y < indexMcp.y - 0.025;

    const avgTipDist = (indexReach + middleReach + ringReach + pinkyReach) / 4;
    const rawSpread = Math.min(1, Math.max(0, (avgTipDist - 1.02) / 0.92));

    // Thumb-Index Pinch check (robust for both OK-sign & natural relaxed pinch!)
    const pinchDist = dist2D(thumbTip, indexTip) / palmSize;
    const rawPinch = Math.min(1, Math.max(0, 1 - (pinchDist - 0.22) / 0.55));
    const pinchThreshold = this.state.gesture === 'pinch' ? 0.56 : 0.44;
    const isPinchLoopOut = indexReach > 1.08 && thumbReach > 1.02;
    const anyOtherUp = isMiddleUp || isRingUp || isPinkyUp || middleReach > 1.18 || ringReach > 1.14;
    const isPinching = pinchDist < pinchThreshold && !isTightFist && (isPinchLoopOut || anyOtherUp);

    const upCount =
      (isIndexUp ? 1 : 0) +
      (isMiddleUp ? 1 : 0) +
      (isRingUp ? 1 : 0) +
      (isPinkyUp ? 1 : 0);

    // Distinct 1-hand formation & control gestures (zero overlap!):
    // - pinch    (🤏): Enlarge front-most photo
    // - love     (🤟): Index + Pinky (+ optional Thumb) up, Middle & Ring curled -> 璀璨星心 (3D Heart)
    // - three    (3️⃣): Index + Middle + Ring up, Pinky down -> 极光雪晶 (Giant Snowflake)
    // - peace    (✌️): Index + Middle up, Ring & Pinky down -> Cycle color theme
    // - one      (☝️): Only Index up -> 银河漩涡 (Galaxy) + Magic Wand
    // - thumbsUp (👍): Only Thumb up -> Fireworks
    // - fist     (✊): All 4 fingers tucked -> 聚拢圣树 (Tree)
    // - open     (🖐️): 4+ fingers extended -> Bloom & Left/Right flick spin
    let gesture = 'open';
    if (isPinching) {
      gesture = 'pinch';
    } else if (isIndexUp && isPinkyUp && !isMiddleUp && !isRingUp) {
      gesture = 'love';
    } else if (isIndexUp && isMiddleUp && isRingUp && !isPinkyUp) {
      gesture = 'three';
    } else if (isIndexUp && isMiddleUp && !isRingUp && !isPinkyUp) {
      gesture = 'peace';
    } else if (isIndexUp && !isMiddleUp && !isRingUp && !isPinkyUp) {
      gesture = 'one';
    } else if (upCount === 0 && isThumbUpVertical && thumbOut && middleTucked && ringTucked) {
      gesture = 'thumbsUp';
    } else if (isTightFist || (upCount === 0 && rawSpread < 0.18 && pinchDist >= 0.42)) {
      gesture = 'fist';
    } else if (upCount >= 4 || rawSpread > 0.46) {
      gesture = 'open';
    } else if (rawSpread < 0.24) {
      gesture = 'fist';
    }

    const cx = (wrist.x + middleMcp.x) * 0.5;
    const cy = (wrist.y + middleMcp.y) * 0.5;

    return {
      gesture,
      rawSpread,
      rawPinch,
      handX: (0.5 - cx) * 2.0,
      handY: (0.5 - cy) * 2.0,
      indexX: (0.5 - indexTip.x) * 2.0,
      indexY: (0.5 - indexTip.y) * 2.0,
      handScale: palmSize,
    };
  }

  drawSkeleton(landmarks, displayGesture, spinIndicator) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.globalAlpha = 0.36;
    ctx.drawImage(this.videoEl, 0, 0, w, h);
    ctx.restore();

    if (Math.abs(spinIndicator) > 0.15) {
      ctx.save();
      ctx.fillStyle = spinIndicator < 0 ? 'rgba(56, 189, 248, 0.38)' : 'rgba(251, 191, 36, 0.38)';
      if (spinIndicator < 0) ctx.fillRect(0, 0, 14, h);
      else ctx.fillRect(w - 14, 0, 14, h);
      ctx.restore();
    }

    if (!landmarks) return;

    const accent =
      displayGesture === 'fist' ? '#34d399'
        : displayGesture === 'open' ? '#fcd34d'
          : displayGesture === 'pinch' ? '#38bdf8'
            : displayGesture === 'love' ? '#fb7185'
              : displayGesture === 'three' ? '#bae6fd'
                : displayGesture === 'one' ? '#c084fc'
                  : displayGesture === 'peace' ? '#e879f9'
                    : displayGesture === 'thumbsUp' ? '#f59e0b'
                      : '#67e8f9';

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.0;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;

    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo((1 - pa.x) * w, pa.y * h);
      ctx.lineTo((1 - pb.x) * w, pb.y * h);
      ctx.stroke();
    }

    if (displayGesture === 'pinch') {
      const t4 = landmarks[4];
      const t8 = landmarks[8];
      const mx = ((1 - t4.x) + (1 - t8.x)) * 0.5 * w;
      const my = (t4.y + t8.y) * 0.5 * h;
      ctx.beginPath();
      ctx.arc(mx, my, 12, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    for (let i = 0; i < landmarks.length; i++) {
      const p = landmarks[i];
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.beginPath();
      ctx.arc((1 - p.x) * w, p.y * h, isTip ? 3.8 : 2.2, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? '#ffffff' : accent;
      ctx.fill();
    }
    ctx.restore();
  }

  loop() {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(() => this.loop());

    if (!this.videoEl || this.videoEl.readyState < 2 || !this.landmarker) return;

    const nowMs = performance.now();
    // Throttle inference cleanly to ~24fps on mobile so WebGL 3D tree + camera stay cool & silky smooth
    if (this.isMobile && nowMs - this.lastInferMs < 42) return;
    if (this.videoEl.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.videoEl.currentTime;
    this.lastInferMs = nowMs;

    const results = this.landmarker.detectForVideo(this.videoEl, nowMs);
    const lm = results?.landmarks?.[0] || null;

    if (lm) {
      this.lostFrames = 0;
      const info = this.classifyHand(lm);

      let flickImpulse = 0;
      if (this.prevRawHandX !== null && this.prevFrameMs > 0) {
        const dtSec = Math.max(0.012, (nowMs - this.prevFrameMs) / 1000);
        const dx = info.handX - this.prevRawHandX;
        const instVelX = dx / dtSec;

        if (
          (info.gesture === 'open' || this.state.gesture === 'open') &&
          Math.abs(instVelX) > 0.72 &&
          Math.abs(dx) > 0.018
        ) {
          flickImpulse = Math.max(-4.5, Math.min(4.5, instVelX * 1.35));
          this.lastFlickDir = Math.sign(flickImpulse);
          this.flickDisplayUntil = nowMs + 480;
        }
      }
      this.prevRawHandX = info.handX;
      this.prevFrameMs = nowMs;

      const smooth = 0.25;
      this.state.detected = true;
      this.state.handX += (info.handX - this.state.handX) * smooth;
      this.state.handY += (info.handY - this.state.handY) * smooth;
      this.state.indexX += (info.indexX - this.state.indexX) * 0.36;
      this.state.indexY += (info.indexY - this.state.indexY) * 0.36;
      this.state.spread += (info.rawSpread - this.state.spread) * 0.18;
      this.state.pinch += (info.rawPinch - this.state.pinch) * 0.28;
      this.state.handScale += (info.handScale - this.state.handScale) * 0.2;
      this.state.flickImpulse = flickImpulse;

      this.xHistory.push({ x: info.handX, t: nowMs });
      while (this.xHistory.length > 0 && nowMs - this.xHistory[0].t > 240) {
        this.xHistory.shift();
      }
      if (this.xHistory.length >= 4 && nowMs - this.lastSwipeTrigger > 650) {
        const dx = this.xHistory[this.xHistory.length - 1].x - this.xHistory[0].x;
        const dtSec = (this.xHistory[this.xHistory.length - 1].t - this.xHistory[0].t) / 1000;
        if (dtSec > 0.05 && Math.abs(dx) > 0.36 && Math.abs(dx / dtSec) > 1.7) {
          this.lastSwipeTrigger = nowMs;
          this.xHistory = [];
          this.lastFlickDir = dx < 0 ? -1 : 1;
          this.flickDisplayUntil = nowMs + 600;
          this.onDiscreteGesture(dx < 0 ? 'swipeLeft' : 'swipeRight');
        }
      }

      if (info.gesture === this.candidateGesture) {
        this.candidateFrames++;
      } else {
        this.candidateGesture = info.gesture;
        this.candidateFrames = 1;
      }

      const neededFrames = info.gesture === 'pinch' ? 2 : 3;
      if (this.candidateFrames >= neededFrames) {
        const prevStable = this.state.gesture;
        this.state.gesture = info.gesture;

        if (info.gesture === 'peace' && nowMs - this.lastPeaceTrigger > 1600) {
          this.lastPeaceTrigger = nowMs;
          this.onDiscreteGesture('peace');
        } else if (info.gesture === 'thumbsUp' && nowMs - this.lastFireworkTrigger > 1800) {
          this.lastFireworkTrigger = nowMs;
          this.onDiscreteGesture('thumbsUp');
        } else if (
          (info.gesture === 'fist' || info.gesture === 'one' || info.gesture === 'love' || info.gesture === 'three') &&
          (prevStable !== info.gesture || nowMs - this.lastFormationTrigger > 1600)
        ) {
          if (nowMs - this.lastFormationTrigger > 650) {
            this.lastFormationTrigger = nowMs;
            this.onDiscreteGesture(`formation:${info.gesture}`);
          }
        }
      }

      let rotVel = 0;
      if (this.state.gesture === 'open' && Math.abs(this.state.handX) > 0.48) {
        const sign = Math.sign(this.state.handX);
        const mag = Math.min(1, (Math.abs(this.state.handX) - 0.48) / 0.42);
        rotVel = sign * mag * 0.65;
      }
      this.state.rotateVel += (rotVel - this.state.rotateVel) * 0.22;

      let display = this.state.gesture;
      if (this.state.gesture === 'open' && nowMs < this.flickDisplayUntil && this.lastFlickDir !== 0) {
        display = this.lastFlickDir < 0 ? 'rotateLeft' : 'rotateRight';
      } else if (this.state.gesture === 'open' && Math.abs(this.state.rotateVel) > 0.25) {
        display = this.state.rotateVel < 0 ? 'rotateLeft' : 'rotateRight';
      }
      this.state.displayGesture = display;

      const indicator = nowMs < this.flickDisplayUntil ? this.lastFlickDir : this.state.rotateVel;
      this.drawSkeleton(lm, display, indicator);
      this.onUpdate(this.state);
    } else {
      this.lostFrames++;
      this.prevRawHandX = null;
      this.state.flickImpulse = 0;
      this.drawSkeleton(null, 'none', 0);
      if (this.lostFrames > 14 && this.state.detected) {
        this.state.detected = false;
        this.state.gesture = 'none';
        this.state.displayGesture = 'none';
        this.state.rotateVel = 0;
        this.onUpdate(this.state);
      }
    }
  }
}
