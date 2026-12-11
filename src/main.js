import { THEMES } from './themes.js';
import { ChristmasAudio } from './audio.js';
import { ChristmasTreeScene, FORMATIONS, MEMORY_PHOTOS } from './treeScene.js';
import { HandGestureTracker, GESTURE_LABELS } from './handTracker.js';

const stage = document.getElementById('canvas-stage');
const wishOrbitLayer = document.getElementById('wish-orbit-layer');
const themeSwatchesEl = document.getElementById('theme-swatches');
const formationPillsEl = document.getElementById('formation-pills');
const btnGesture = document.getElementById('btn-gesture');
const btnSnow = document.getElementById('btn-snow');
const btnMusic = document.getElementById('btn-music');
const noelGreetingStage = document.getElementById('noel-greeting-stage');
const noelGreetingTitle = document.getElementById('noel-greeting-title');
const noelGreetingTo = document.getElementById('noel-greeting-to');
const noelGreetingPoem = document.getElementById('noel-greeting-poem');
const btnZen = document.getElementById('btn-zen');
const btnRestoreHud = document.getElementById('btn-restore-hud');
const btnFirework = document.getElementById('btn-firework');
const btnGallery = document.getElementById('btn-gallery');
const btnCustomPhotos = document.getElementById('btn-custom-photos');
const btnWish = document.getElementById('btn-wish');
const btnOrbit = document.getElementById('btn-orbit');
const btnReplay = document.getElementById('btn-replay');
const btnReset = document.getElementById('btn-reset');
const btnSkipIntro = document.getElementById('btn-skip-intro');
const photoCaptionBar = document.getElementById('photo-caption-bar');
const photoCaptionTitle = document.getElementById('photo-caption-title');
const photoCaptionSub = document.getElementById('photo-caption-sub');
const btnPhotoPrev = document.getElementById('btn-photo-prev');
const btnPhotoNext = document.getElementById('btn-photo-next');
const btnPhotoReplace = document.getElementById('btn-photo-replace');
const btnPhotoClose = document.getElementById('btn-photo-close');
const photoPopover = document.getElementById('photo-popover');
const btnPhotoPopoverClose = document.getElementById('btn-photo-popover-close');
const photoSlotGrid = document.getElementById('photo-slot-grid');
const photoTitleInput = document.getElementById('photo-title-input');
const btnPhotoBatch = document.getElementById('btn-photo-batch');
const btnPhotoReset = document.getElementById('btn-photo-reset');
const inputPhotoSingle = document.getElementById('input-photo-single');
const inputPhotoBatch = document.getElementById('input-photo-batch');
const gestureLegend = document.getElementById('gesture-legend');
const wishPopover = document.getElementById('wish-popover');
const btnWishClose = document.getElementById('btn-wish-close');
const wishForm = document.getElementById('wish-form');
const wishInput = document.getElementById('wish-input');
const wishPresets = document.getElementById('wish-presets');
const toastEl = document.getElementById('toast');

// Hand-gesture PiP elements
const gesturePanel = document.getElementById('gesture-panel');
const gestureVideo = document.getElementById('gesture-video');
const gestureCanvas = document.getElementById('gesture-canvas');
const gestureIconEl = document.getElementById('gesture-icon');
const gestureNameEl = document.getElementById('gesture-name');
const spreadMeterFill = document.getElementById('spread-meter-fill');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('visible');
  }, 2400);
}

// Track rendered 2D wish tag DOM nodes by id
const wishTagMap = new Map();
function syncOrbitingWishes(projected) {
  const activeIds = new Set();
  for (const item of projected) {
    activeIds.add(item.id);
    let el = wishTagMap.get(item.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'wish-tag';
      el.textContent = `✦ ${item.text}`;
      wishOrbitLayer.appendChild(el);
      wishTagMap.set(item.id, el);
    }
    if (item.visible) {
      el.style.opacity = '0.92';
      el.style.transform = `translate3d(${item.x.toFixed(1)}px, ${item.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${item.depthScale.toFixed(2)})`;
    } else {
      el.style.opacity = '0';
    }
  }
  for (const [id, el] of wishTagMap.entries()) {
    if (!activeIds.has(id)) {
      el.remove();
      wishTagMap.delete(id);
    }
  }
}

// ---------- CALLIGRAPHIC "Merry Christmas" WINTER GREETING ----------

const GREETING_TITLE = 'Merry Christmas';
const GREETING_TO = 'TO: 亲爱的你';
const GREETING_POEM =
  '圣诞快乐！\n但愿这个冬天，爱与好运同在，\n在无法预料的未来里，\n我们平安就好。\n祝眉目舒展，顺问冬安。';

let lastTypingKey = '';
function renderNoelTyping(ie) {
  if (!noelGreetingStage) return;

  const q = Math.floor(ie * 24);
  const key = `${q}`;
  if (key === lastTypingKey) return;
  lastTypingKey = key;

  // Right-side "Merry Christmas" & winter greeting card (13.3s -> 19.2s, full poem finishes by 16.4s!)
  const showGreeting = ie >= 13.3 && ie < 19.2;
  noelGreetingStage.classList.toggle('visible', showGreeting);
  if (showGreeting) {
    const titleChars = Math.floor(Math.min(1, Math.max(0, (ie - 13.35) / 1.0)) * GREETING_TITLE.length);
    noelGreetingTitle.textContent = GREETING_TITLE.slice(0, titleChars);

    const toChars = Math.floor(Math.min(1, Math.max(0, (ie - 14.35) / 0.42)) * GREETING_TO.length);
    noelGreetingTo.textContent = GREETING_TO.slice(0, toChars);

    const poemChars = Math.floor(Math.min(1, Math.max(0, (ie - 14.8) / 1.6)) * GREETING_POEM.length);
    noelGreetingPoem.textContent = GREETING_POEM.slice(0, poemChars);
  } else {
    noelGreetingTitle.textContent = '';
    noelGreetingTo.textContent = '';
    noelGreetingPoem.textContent = '';
  }
}

const audio = new ChristmasAudio();

const treeScene = new ChristmasTreeScene(stage, {
  audio,
  onWishOrbitUpdate: syncOrbitingWishes,
  onInteraction: (type) => {
    if (type === 'gift') {
      showToast('拆开了一枚高定圣诞礼盒 ✨');
    }
  },
  onPhotoFocusChange: (info) => {
    if (info) {
      photoCaptionTitle.textContent = `✦ ${info.meta.title}`;
      photoCaptionSub.textContent = info.byPinch
        ? `${info.index + 1} / ${info.total} · 捏合赏鉴中，松手返回树上`
        : `${info.index + 1} / ${info.total} · 左右键或挥手切换`;
      photoCaptionBar.classList.add('open');
      photoCaptionBar.setAttribute('aria-hidden', 'false');
      btnGallery.classList.add('active');
    } else {
      photoCaptionBar.classList.remove('open');
      photoCaptionBar.setAttribute('aria-hidden', 'true');
      btnGallery.classList.remove('active');
    }
  },
  onIntroStateChange: (state) => {
    document.body.classList.toggle('intro-playing', state === 'playing');
    if (state !== 'playing') {
      noelGreetingStage?.classList.remove('visible');
    }
  },
  onIntroProgress: (ie) => {
    renderNoelTyping(ie);
  },
});

// Build Theme Swatches
const swatchButtons = [];
THEMES.forEach((theme, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `theme-swatch${index === 0 ? ' active' : ''}`;
  btn.title = `${theme.name} (${index + 1})`;
  btn.setAttribute('aria-label', `切换主题：${theme.name}`);
  btn.setAttribute('role', 'radio');
  btn.setAttribute('aria-checked', index === 0 ? 'true' : 'false');
  btn.style.background = `conic-gradient(from 135deg, ${theme.swatch[0]}, ${theme.swatch[1]}, ${theme.swatch[2]}, ${theme.swatch[0]})`;

  btn.addEventListener('click', () => selectTheme(index));
  themeSwatchesEl.appendChild(btn);
  swatchButtons.push(btn);
});

function syncThemeUI(index) {
  swatchButtons.forEach((b, i) => {
    b.classList.toggle('active', i === index);
    b.setAttribute('aria-checked', i === index ? 'true' : 'false');
  });
}

function selectTheme(index) {
  treeScene.setTheme(index);
  syncThemeUI(index);
  showToast(`已切换高定配色 · ${THEMES[index].name}`);
}

// Build Formation Morph Pills
const formationButtons = [];
const SHORT_LABELS = ['圣树', '星河', '星心', '雪晶'];
FORMATIONS.forEach((form, index) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `formation-pill${index === 0 ? ' active' : ''}`;
  btn.textContent = SHORT_LABELS[index] || form.name;
  btn.title = form.name;
  btn.setAttribute('role', 'tab');
  btn.setAttribute('aria-selected', index === 0 ? 'true' : 'false');

  btn.addEventListener('click', () => selectFormation(index));
  formationPillsEl.appendChild(btn);
  formationButtons.push(btn);
});

function syncFormationUI(index) {
  formationButtons.forEach((b, i) => {
    b.classList.toggle('active', i === index);
    b.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
}

function selectFormation(index, silent = false) {
  treeScene.setFormation(index);
  syncFormationUI(index);
  if (!silent) showToast(`粒子形态 · ${FORMATIONS[index].name}`);
}

// ---------- REAL-TIME HAND GESTURE CONTROLLER ----------

const FORMATION_BY_GESTURE = {
  fist: { index: 0, toast: '✊ 握拳凝聚 · 聚拢成圣树' },
  one: { index: 1, toast: '☝️ 比一手势 · 化作银河漩涡' },
  love: { index: 2, toast: '🤟 爱意手势 · 化作璀璨星心' },
  three: { index: 3, toast: '3️⃣ 三指手势 · 化作极光雪晶' },
};

const legendItems = gestureLegend ? Array.from(gestureLegend.querySelectorAll('li[data-g]')) : [];

const handTracker = new HandGestureTracker({
  videoEl: gestureVideo,
  overlayCanvas: gestureCanvas,
  onUpdate: (handState) => {
    treeScene.applyHandGesture(handState);
    const activeKey = handState.displayGesture || handState.gesture;
    const meta = GESTURE_LABELS[activeKey] || GESTURE_LABELS.none;
    gestureIconEl.textContent = meta.icon;
    gestureNameEl.textContent = meta.name;
    const pct = handState.detected ? Math.round(handState.spread * 100) : 0;
    spreadMeterFill.style.width = `${pct}%`;

    // Highlight active gesture row right inside the right-hand legend!
    const highlightKey = activeKey === 'rotateLeft' || activeKey === 'rotateRight' ? 'open' : activeKey;
    legendItems.forEach((li) => {
      li.classList.toggle('active', handState.detected && li.dataset.g === highlightKey);
    });
  },
  onDiscreteGesture: (gesture) => {
    if (gesture === 'peace') {
      const nextIdx = treeScene.cycleTheme();
      syncThemeUI(nextIdx);
      audio.playInteractionChime(0.65);
      showToast(`✌️ 手势切换配色 · ${THEMES[nextIdx].name}`);
    } else if (gesture === 'thumbsUp') {
      launchSalvo();
      showToast('👍 手势触发 · 燃放漫天烟花');
    } else if (gesture.startsWith('formation:')) {
      const key = gesture.slice('formation:'.length);
      const spec = FORMATION_BY_GESTURE[key];
      if (spec && treeScene.formationIndex !== spec.index) {
        selectFormation(spec.index, true);
        showToast(spec.toast);
      } else if (key === 'fist') {
        syncFormationUI(0);
      }
    } else if (gesture === 'swipeLeft') {
      if (treeScene.focusedPhotoIndex >= 0) {
        treeScene.stepPhoto(1);
        showToast('👈 向左甩掌 · 下一张珍藏照片');
      } else {
        treeScene.spinTreeBy(-Math.PI * 0.55);
        showToast('👈 向左甩掌 · 圣诞树向左旋转');
      }
    } else if (gesture === 'swipeRight') {
      if (treeScene.focusedPhotoIndex >= 0) {
        treeScene.stepPhoto(-1);
        showToast('👉 向右甩掌 · 上一张珍藏照片');
      } else {
        treeScene.spinTreeBy(Math.PI * 0.55);
        showToast('👉 向右甩掌 · 圣诞树向右旋转');
      }
    }
  },
  onStatusChange: (status, message) => {
    btnGesture.classList.toggle('loading', status === 'loading');
    btnGesture.classList.toggle('active', status === 'active');
    const label = btnGesture.querySelector('.btn-label');
    if (status === 'loading') {
      label.textContent = '启动中…';
    } else if (status === 'active') {
      label.textContent = '手势中';
      gesturePanel.classList.add('open');
      gesturePanel.setAttribute('aria-hidden', 'false');
      treeScene.setHandMode(true);
    } else {
      label.textContent = '手势感应';
      gesturePanel.classList.remove('open');
      gesturePanel.setAttribute('aria-hidden', 'true');
      treeScene.setHandMode(false);
    }
    if (message) showToast(message);
  },
});

async function toggleHandGesture() {
  if (window.location.protocol === 'file:' || window.__SINGLE_HTML_MODE__) {
    showToast('当前为离线单文件展示版，可用底部按钮切换四大形态/传图/放烟花；摄像头手势需通过本地服务或 HTTPS 链接开启');
    return;
  }
  if (handTracker.active) {
    handTracker.stop();
  } else {
    await handTracker.start();
  }
}
btnGesture.addEventListener('click', toggleHandGesture);

// Silently preload the offline hand-tracking model in background during the opening animation
// so clicking "手势感应" starts almost instantaneously!
setTimeout(() => {
  if (!window.__SINGLE_HTML_MODE__ && window.isSecureContext && window.location.protocol !== 'file:') {
    handTracker.preload();
  }
}, 2400);

// Music Box Toggle
function toggleMusic() {
  const playing = audio.toggleMusic();
  btnMusic.classList.toggle('playing', playing);
  btnMusic.querySelector('.btn-label').textContent = playing ? '旋律中' : '八音盒';
  showToast(playing ? '八音盒旋律已开启，粒子随音律律动' : '八音盒已暂停');
}
btnMusic.addEventListener('click', toggleMusic);

// Zen Mode Toggle
function toggleZen() {
  const isZen = document.body.classList.toggle('zen-mode');
  if (isZen) closeWishPopover();
}
btnZen.addEventListener('click', toggleZen);
btnRestoreHud.addEventListener('click', toggleZen);

// Firework Salvo Button
function launchSalvo() {
  treeScene.launchFirework();
  setTimeout(() => treeScene.launchFirework(), 260);
  setTimeout(() => treeScene.launchFirework(), 540);
}
btnFirework.addEventListener('click', launchSalvo);

// 3D Keepsake Photo Gallery Toggle & Navigation
function toggleGalleryFocus() {
  if (treeScene.focusedPhotoIndex >= 0) {
    treeScene.closeFocusedPhoto();
  } else {
    closeWishPopover();
    const frontIdx = treeScene.getFrontMostPhotoIndex();
    treeScene.focusPhoto(frontIdx >= 0 ? frontIdx : 0, false);
  }
}
btnGallery.addEventListener('click', toggleGalleryFocus);
btnPhotoPrev.addEventListener('click', () => treeScene.stepPhoto(-1));
btnPhotoNext.addEventListener('click', () => treeScene.stepPhoto(1));
btnPhotoClose.addEventListener('click', () => treeScene.closeFocusedPhoto());

// ---------- CUSTOM PHOTO UPLOAD MANAGER ----------

const base = import.meta.env.BASE_URL || './';
const resolveMemorySrc = (file) => window.__EMBEDDED_MEMORIES__?.[file] || `${base}${file}`;
const photoSlotPreviews = MEMORY_PHOTOS.map((m) => ({
  src: resolveMemorySrc(m.file),
  title: m.title,
  isCustom: false,
}));
let pendingReplaceSlot = 0;

function renderPhotoSlotGrid() {
  photoSlotGrid.innerHTML = '';
  photoSlotPreviews.forEach((slot, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'photo-slot-card';
    card.title = `点击替换第 ${idx + 1} 帧照片`;
    card.innerHTML = `
      <img src="${slot.src}" alt="${slot.title}" />
      <span class="photo-slot-badge">${slot.isCustom ? '已替换' : `#${idx + 1}`}</span>
      <span class="photo-slot-label">${slot.title}</span>
    `;
    card.addEventListener('click', () => {
      pendingReplaceSlot = idx;
      inputPhotoSingle.value = '';
      inputPhotoSingle.click();
    });
    photoSlotGrid.appendChild(card);
  });
}
renderPhotoSlotGrid();

function openPhotoPopover() {
  closeWishPopover();
  treeScene.closeFocusedPhoto();
  photoPopover.classList.add('open');
  photoPopover.setAttribute('aria-hidden', 'false');
  btnCustomPhotos.classList.add('active');
  btnCustomPhotos.setAttribute('aria-pressed', 'true');
}

function closePhotoPopover() {
  photoPopover.classList.remove('open');
  photoPopover.setAttribute('aria-hidden', 'true');
  btnCustomPhotos.classList.remove('active');
  btnCustomPhotos.setAttribute('aria-pressed', 'false');
}

btnCustomPhotos.addEventListener('click', () => {
  if (photoPopover.classList.contains('open')) closePhotoPopover();
  else openPhotoPopover();
});
btnPhotoPopoverClose.addEventListener('click', closePhotoPopover);

btnPhotoReplace.addEventListener('click', () => {
  pendingReplaceSlot = Math.max(0, treeScene.focusedPhotoIndex);
  inputPhotoSingle.value = '';
  inputPhotoSingle.click();
});

btnPhotoBatch.addEventListener('click', () => {
  inputPhotoBatch.value = '';
  inputPhotoBatch.click();
});

function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function deriveTitleFromFile(file, fallbackIndex) {
  const customInput = photoTitleInput.value.trim();
  if (customInput) return customInput;
  const raw = (file.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  if (raw && raw.length <= 14 && !/^(IMG|DSC|PXL|Screenshot|media|image|photo)\s*\d*/i.test(raw)) {
    return raw;
  }
  return `专属记忆 ${fallbackIndex + 1}`;
}

inputPhotoSingle.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const { img, url } = await loadImageFile(file);
    const title = deriveTitleFromFile(file, pendingReplaceSlot);
    treeScene.updatePhotoFrame(pendingReplaceSlot, img, title, 'MY CHRISTMAS 2026');
    photoSlotPreviews[pendingReplaceSlot] = { src: url, title, isCustom: true };
    renderPhotoSlotGrid();
    photoTitleInput.value = '';
    showToast(`已替换第 ${pendingReplaceSlot + 1} 帧 · 「${title}」`);
  } catch {
    showToast('图片读取失败，请尝试 JPG / PNG / WebP 格式');
  }
});

inputPhotoBatch.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []).slice(0, MEMORY_PHOTOS.length);
  if (files.length === 0) return;
  let loaded = 0;
  for (let i = 0; i < files.length; i++) {
    try {
      const { img, url } = await loadImageFile(files[i]);
      const title = deriveTitleFromFile(files[i], i);
      treeScene.updatePhotoFrame(i, img, title, 'MY CHRISTMAS 2026');
      photoSlotPreviews[i] = { src: url, title, isCustom: true };
      loaded++;
    } catch {
      // skip invalid file
    }
  }
  renderPhotoSlotGrid();
  photoTitleInput.value = '';
  closePhotoPopover();
  if (loaded > 0) {
    showToast(`已换上 ${loaded} 张你的专属圣诞照片 ✨`);
  }
});

btnPhotoReset.addEventListener('click', () => {
  treeScene.resetAllPhotos();
  MEMORY_PHOTOS.forEach((m, i) => {
    photoSlotPreviews[i] = { src: resolveMemorySrc(m.file), title: m.title, isCustom: false };
  });
  renderPhotoSlotGrid();
  showToast('已恢复默认 6 幅圣诞珍藏画作');
});

// Auto-Orbit Toggle
let orbitEnabled = true;
btnOrbit.addEventListener('click', () => {
  orbitEnabled = !orbitEnabled;
  treeScene.setAutoRotate(orbitEnabled);
  btnOrbit.classList.toggle('active', orbitEnabled);
  btnOrbit.setAttribute('aria-pressed', orbitEnabled ? 'true' : 'false');
  const label = btnOrbit.querySelector('span');
  if (label) label.textContent = orbitEnabled ? '环绕中' : '环绕';
  showToast(orbitEnabled ? '已开启自动环绕' : '已暂停自动环绕');
});

// Snow Scene Mode Toggle (Romantic Snow -> Winter Blizzard -> Off)
function toggleSnowMode() {
  const mode = treeScene.cycleSnowMode();
  const label = btnSnow?.querySelector('.btn-label');
  btnSnow?.classList.toggle('snow-active', mode === 'gentle');
  btnSnow?.classList.toggle('snow-blizzard', mode === 'blizzard');
  if (mode === 'blizzard') {
    if (label) label.textContent = '漫天大雪';
    showToast('❄️ 已切换 · 漫天大雪场景');
  } else if (mode === 'off') {
    if (label) label.textContent = '已停雪';
    showToast('已暂停下雪场景');
  } else {
    if (label) label.textContent = '飘雪';
    showToast('❄️ 已开启 · 浪漫冬夜飘雪');
  }
}

btnSnow?.addEventListener('click', toggleSnowMode);

// Reset Camera & Noel Opening Replay / Skip
btnReset.addEventListener('click', () => {
  treeScene.resetCamera();
  showToast('视角已复位');
});

btnSkipIntro.addEventListener('click', () => {
  treeScene.skipIntro();
});

btnReplay.addEventListener('click', () => {
  closeWishPopover();
  selectFormation(0);
  treeScene.replayIntro();
});

// Wish Popover Management
function openWishPopover() {
  closePhotoPopover();
  wishPopover.classList.add('open');
  wishPopover.setAttribute('aria-hidden', 'false');
  btnWish.classList.add('active');
  btnWish.setAttribute('aria-pressed', 'true');
  setTimeout(() => wishInput.focus(), 60);
}

function closeWishPopover() {
  wishPopover.classList.remove('open');
  wishPopover.setAttribute('aria-hidden', 'true');
  btnWish.classList.remove('active');
  btnWish.setAttribute('aria-pressed', 'false');
}

btnWish.addEventListener('click', () => {
  if (wishPopover.classList.contains('open')) {
    closeWishPopover();
  } else {
    openWishPopover();
  }
});

btnWishClose.addEventListener('click', closeWishPopover);

wishForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = wishInput.value.trim();
  if (!val) return;
  treeScene.launchWish(val);
  wishInput.value = '';
  closeWishPopover();
  showToast(`星愿「${val}」正化作流光升向树顶`);
});

wishPresets.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-wish]');
  if (!btn) return;
  const text = btn.getAttribute('data-wish');
  treeScene.launchWish(text);
  closeWishPopover();
  showToast(`星愿「${text}」正化作流光升向树顶`);
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (document.activeElement === wishInput || document.activeElement === photoTitleInput) {
    if (e.key === 'Escape') {
      closeWishPopover();
      closePhotoPopover();
    }
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    launchSalvo();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    treeScene.stepPhoto(-1);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    treeScene.stepPhoto(1);
  } else if (e.key === 'Escape') {
    treeScene.closeFocusedPhoto();
    closeWishPopover();
    closePhotoPopover();
  } else if (e.key === 'p' || e.key === 'P') {
    toggleGalleryFocus();
  } else if (e.key === 'g' || e.key === 'G') {
    toggleHandGesture();
  } else if (e.key === 'h' || e.key === 'H') {
    toggleZen();
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMusic();
  } else if (e.key === 's' || e.key === 'S') {
    toggleSnowMode();
  } else if (e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    openWishPopover();
  } else if (e.key === 'r' || e.key === 'R') {
    treeScene.resetCamera();
    showToast('视角已复位');
  } else if (e.key === 'b' || e.key === 'B') {
    closeWishPopover();
    selectFormation(0);
    treeScene.replayIntro();
  } else if (e.key >= '1' && e.key <= '5') {
    selectTheme(Number(e.key) - 1);
  }
});

// Expose subtle debug hook for programmatic gesture testing
window.__CHRISTMAS_TREE__ = {
  scene: treeScene,
  simulateGesture(gesture, spread = 0, handX = 0, handY = 0) {
    treeScene.setHandMode(true);
    treeScene.applyHandGesture({
      detected: true,
      gesture,
      spread,
      pinch: gesture === 'pinch' ? 1 : 0,
      handX,
      handY,
      indexX: handX,
      indexY: handY,
      handScale: 0.28,
    });
  },
  stopSimulation() {
    treeScene.setHandMode(false);
  },
};
