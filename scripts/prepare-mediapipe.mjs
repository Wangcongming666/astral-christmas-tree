import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist', 'mediapipe');
const distWasmDir = path.join(distDir, 'wasm');
const srcWasmDir = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const localModel = path.join(root, 'public', 'mediapipe', 'hand_landmarker.task');
const distModel = path.join(distDir, 'hand_landmarker.task');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

fs.mkdirSync(distWasmDir, { recursive: true });

// 1. Copy MediaPipe WASM files from node_modules into dist/mediapipe/wasm
if (fs.existsSync(srcWasmDir)) {
  for (const file of fs.readdirSync(srcWasmDir)) {
    fs.copyFileSync(path.join(srcWasmDir, file), path.join(distWasmDir, file));
  }
  console.log('[prepare-mediapipe] Copied WASM runtime to dist/mediapipe/wasm');
}

// 2. Ensure hand_landmarker.task exists in dist/mediapipe/
if (fs.existsSync(localModel)) {
  fs.copyFileSync(localModel, distModel);
  console.log('[prepare-mediapipe] Copied local hand_landmarker.task to dist/mediapipe/');
} else if (!fs.existsSync(distModel)) {
  console.log('[prepare-mediapipe] Downloading hand_landmarker.task during build...');
  const res = await fetch(MODEL_URL);
  if (!res.ok) {
    throw new Error(`Failed to download hand_landmarker.task: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(distModel, buf);
  console.log(`[prepare-mediapipe] Downloaded hand_landmarker.task (${(buf.length / 1048576).toFixed(2)} MB)`);
}
