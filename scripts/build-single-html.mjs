import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RELEASE_DIR = path.join(ROOT, 'release');
const TMP_OUT = path.join(ROOT, 'release', '.tmp-single');
const FINAL_HTML = path.join(RELEASE_DIR, '星穹圣诞树-双击直接看.html');

fs.mkdirSync(RELEASE_DIR, { recursive: true });

// 1. Virtual stub for @mediapipe/tasks-vision so single-file HTML stays ultra-lean & zero-CORS under file://
const mediapipeStubPlugin = {
  name: 'mediapipe-single-html-stub',
  resolveId(id) {
    if (id === '@mediapipe/tasks-vision') return '\0mediapipe-stub';
    return null;
  },
  load(id) {
    if (id === '\0mediapipe-stub') {
      return 'export const FilesetResolver = {}; export const HandLandmarker = {};';
    }
    return null;
  },
};

// 2. Bundle entire Three.js app into a single classic IIFE script (works natively via file:// double-click!)
await build({
  root: ROOT,
  configFile: false,
  logLevel: 'warn',
  plugins: [mediapipeStubPlugin],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: TMP_OUT,
    emptyOutDir: true,
    minify: 'esbuild',
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: path.join(ROOT, 'src/main.js'),
      name: 'AstralChristmasTree',
      formats: ['iife'],
      fileName: () => 'bundle.iife.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

const bundleJs = fs.readFileSync(path.join(TMP_OUT, 'bundle.iife.js'), 'utf8');
const stylesCss = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');
const rawHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// 3. Inline all 6 built-in keepsake artworks as Base64 data URIs (zero CORS / zero broken textures offline!)
const embeddedMemories = {};
for (let i = 1; i <= 6; i++) {
  const rel = `memories/memory-${i}.jpg`;
  const abs = path.join(ROOT, 'public', rel);
  const b64 = fs.readFileSync(abs).toString('base64');
  embeddedMemories[rel] = `data:image/jpeg;base64,${b64}`;
}

// Escape closing </script> tags safely inside inline script payloads
const safeJs = bundleJs.replace(/<\/script>/gi, '<\\/script>');
const safeCss = stylesCss.replace(/<\/style>/gi, '<\\/style>');

const bootstrapScript = `window.__SINGLE_HTML_MODE__=true;window.__EMBEDDED_MEMORIES__=${JSON.stringify(embeddedMemories)};`;

// Clean beginner-friendly polish for offline single-file HTML: hide camera-only button so every visible control works 100% offline!
const offlineExtraCss = `
#btn-gesture, #gesture-panel { display: none !important; }
`;

// 4. Assemble single self-contained HTML file
let singleHtml = rawHtml
  .replace(
    '点击树上金框照片可 3D 放大赏鉴 · 开启手势可左右旋转与捏合放大 · 双击夜空放烟花',
    '鼠标拖拽旋转 · 滚轮缩放 · 点击树上金框照片 3D 放大 · 点底部「传图」可换自己的合照 · 双击夜空放烟花'
  )
  .replace('<link rel="stylesheet" href="./src/styles.css" />', `<style>\n${safeCss}\n${offlineExtraCss}\n</style>`)
  .replace(
    '<script type="module" src="./src/main.js"></script>',
    `<script>${bootstrapScript}</script>\n<script>\n${safeJs}\n</script>`
  );

fs.writeFileSync(FINAL_HTML, singleHtml, 'utf8');
fs.rmSync(TMP_OUT, { recursive: true, force: true });

const mb = (fs.statSync(FINAL_HTML).size / 1024 / 1024).toFixed(2);
console.log(`[build-single-html] Built ${FINAL_HTML} (${mb} MB)`);
