'use strict';

const NEMO_PET_CLIP = {
  width: 940,
  height: 940 * 510 / 672,
  floorOffset: 35,
  // Seconds and forehead coordinates in the 672 × 510 source before mirroring.
  forehead: [
    [0, 151, 300], [1.25, 151, 300], [1.625, 151, 298], [1.875, 156, 285],
    [2.125, 166, 249], [2.375, 170, 198], [2.625, 169, 140], [2.875, 168, 100],
    [3.125, 194, 66], [3.375, 206, 60], [3.625, 205, 64], [3.875, 194, 69],
    [4.125, 182, 96], [4.375, 181, 145], [4.625, 170, 214], [5, 151, 300],
  ],
};

const NEMO_CLIP_DURATION = 5;
const NEMO_FRAME_RATE = 24;
const NEMO_SHEET_COLUMNS = 6;
const NEMO_OPENING_ROWS = 2;
const NEMO_SHEET_ROWS = 3;
const NEMO_OPENING_FRAMES = NEMO_SHEET_COLUMNS * NEMO_OPENING_ROWS;
const NEMO_SHEET_FRAMES = NEMO_SHEET_COLUMNS * NEMO_SHEET_ROWS;
const NEMO_FRAME_COUNT = NEMO_FRAME_RATE * NEMO_CLIP_DURATION;
const NEMO_FRAME_VERSION = 9;
const NEMO_SHEETS_AHEAD = 2;
const nemoOpenings = new Map();

function createNemoVideo() {
  const { userAgent, platform, maxTouchPoints } = navigator;
  // Alook can open its own player for a page video. iPad can identify itself as a Mac.
  const device = userAgent + ' ' + platform;
  const touchWebKit = maxTouchPoints > 1 && (/Mac/.test(device) || CSS.supports('-webkit-touch-callout', 'none'));
  if (matchMedia('(pointer: coarse)').matches || /\b(iPhone|iPad|iPod|Alook)\b/i.test(device) || touchWebKit) return;

  const video = document.createElement('video');
  if (!video.canPlayType('video/webm; codecs="vp9"')) return;
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.preload = 'none';
  video.hidden = true;
  return video;
}

function loadNemoVideo(video, name, version) {
  const source = 'assets/site/video/' + name + '.webm' + (version ? '?v=' + version : '');
  let supportsAlpha;

  return async (signal) => {
    if (supportsAlpha === false) return false;
    const ready = await loadNemoSource(video, source, signal);
    if (signal.aborted) return false;
    if (ready) supportsAlpha ??= nemoVideoHasAlpha(video);
    if (ready && supportsAlpha) return true;
    unloadNemoVideo(video);
    return false;
  };
}

function unloadNemoVideo(video) {
  if (!video.hasAttribute('src')) return;
  video.removeAttribute('src');
  video.load();
}

function loadNemoSource(video, source, signal) {
  if (video.getAttribute('src') === source && !video.error && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    const timeout = setTimeout(failed, 1400);
    function complete(ready) {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', loaded);
      video.removeEventListener('error', failed);
      signal.removeEventListener('abort', aborted);
      resolve(ready);
    }
    function loaded() { complete(true); }
    function failed() { complete(false); }
    function aborted() {
      complete(false);
      unloadNemoVideo(video);
    }
    video.addEventListener('loadeddata', loaded);
    video.addEventListener('error', failed);
    signal.addEventListener('abort', aborted, { once: true });
    video.preload = 'auto';
    video.src = source;
    video.load();
  });
}

function nemoVideoHasAlpha(video) {
  try {
    const sample = document.createElement('canvas');
    const size = 16;
    sample.width = sample.height = size;
    const context = sample.getContext('2d');
    // A decoder can recognize VP9 and still omit the alpha plane.
    context.drawImage(video, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    let transparent = false;
    let opaque = false;
    for (let i = 3; i < pixels.length; i += 4) {
      transparent ||= pixels[i] <= 5;
      opaque ||= pixels[i] >= 250;
    }
    return transparent && opaque;
  } catch {
    return false;
  }
}

function loadNemoImage(source, { signal, priority = 'auto', timeout = 4500 } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const image = new Image();
    const timer = setTimeout(failed, timeout);
    function cleanup() {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      signal?.removeEventListener('abort', failed);
    }
    function failed() {
      cleanup();
      image.removeAttribute('src');
      reject(new Error('Could not load ' + source));
    }
    function loaded() {
      cleanup();
      resolve(image);
    }
    image.onload = () => image.decode ? image.decode().then(loaded, loaded) : loaded();
    image.onerror = failed;
    signal?.addEventListener('abort', failed, { once: true });
    image.fetchPriority = priority;
    image.src = source;
  });
}

async function readNemoSheet(url, { signal, priority, timeout }) {
  if (typeof createImageBitmap === 'function' && AbortSignal.timeout && AbortSignal.any) {
    const deadline = AbortSignal.timeout(timeout);
    const request = signal ? AbortSignal.any([signal, deadline]) : deadline;
    let blob;
    try {
      const response = await fetch(url, { signal: request, priority });
      if (!response.ok) return;
      blob = await response.blob();
    } catch { return; }
    try {
      const bitmap = await createImageBitmap(blob);
      if (!request.aborted) return bitmap;
      bitmap.close();
      return;
    } catch {}
  }
  return loadNemoImage(url, { signal, priority, timeout }).catch(() => undefined);
}

async function loadNemoSheet(name, index, options) {
  const url = `assets/site/video/frames/${name}-${index}.webp?v=${NEMO_FRAME_VERSION}`;
  const image = await readNemoSheet(url, options);
  if (!image) return;
  const width = image.naturalWidth ?? image.width;
  const height = image.naturalHeight ?? image.height;
  const rows = index === 0 ? NEMO_OPENING_ROWS : NEMO_SHEET_ROWS;
  if (width && height && width % NEMO_SHEET_COLUMNS === 0 && height % rows === 0) {
    return { image, width: width / NEMO_SHEET_COLUMNS, height: height / rows };
  }
  image.close?.();
}

async function warmNemoOpening(name) {
  if (nemoOpenings.has(name)) return;
  const sheet = await loadNemoSheet(name, 0, { priority: 'low', timeout: 2500 });
  if (!sheet) return;
  if (nemoOpenings.has(name)) {
    sheet.image.close?.();
    return;
  }
  nemoOpenings.set(name, sheet);
  return sheet;
}

async function loadNemoFrames(name, signal, { time = 0, recovering = false } = {}) {
  const indexAt = (t) => Math.min(Math.floor(t * NEMO_FRAME_RATE), NEMO_FRAME_COUNT - 1);
  const sheetAt = (frame) => frame < NEMO_OPENING_FRAMES ? 0 : 1 + Math.floor((frame - NEMO_OPENING_FRAMES) / NEMO_SHEET_FRAMES);
  const lastSheet = sheetAt(NEMO_FRAME_COUNT - 1);

  async function loadSheet(index, retry) {
    const options = { signal, priority: 'high', timeout: retry ? 4000 : 2000 };
    const attempts = retry ? 2 : 1;
    for (let attempt = 0; attempt < attempts && !signal.aborted; attempt += 1) {
      const sheet = await loadNemoSheet(name, index, options);
      if (sheet && !signal.aborted) return sheet;
      sheet?.image.close?.();
    }
    return null;
  }

  let current = sheetAt(indexAt(time));
  const warmed = current === 0 ? nemoOpenings.get(name) : undefined;
  const first = warmed ?? await loadSheet(current, recovering);
  if (!first || signal.aborted) return;
  if (current === 0 && !nemoOpenings.has(name)) nemoOpenings.set(name, first);

  const sheets = new Map([[current, { data: first }]]);
  let queuedThrough = current;
  let queue = Promise.resolve(true);
  function bufferAhead() {
    // Download in order. Keeping two sheets ahead absorbs a slow request without delaying the opening frame.
    while (queuedThrough < lastSheet && queuedThrough < current + NEMO_SHEETS_AHEAD) {
      const index = ++queuedThrough;
      const sheet = {};
      queue = queue.then((ready) => ready && !signal.aborted ? loadSheet(index, true) : null).then((data) => {
        sheet.data = data;
        return Boolean(data);
      });
      sheet.ready = queue;
      sheets.set(index, sheet);
    }
  }

  function frameAt(t) {
    const frame = indexAt(t);
    const index = sheetAt(frame);
    const sheet = sheets.get(index);
    if (!sheet || sheet.data === null) return null;
    if (!sheet.data) return sheet.ready;
    if (index !== current) {
      const old = sheets.get(current).data;
      if (old !== nemoOpenings.get(name)) old.image.close?.();
      sheets.delete(current);
      current = index;
      bufferAhead();
    }
    const slot = index === 0 ? frame : (frame - NEMO_OPENING_FRAMES) % NEMO_SHEET_FRAMES;
    return { ...sheet.data, slot };
  }

  bufferAhead();
  return { frameAt };
}

function createNemoFrameRenderer(canvas) {
  let context;
  try { context = canvas.getContext('2d'); } catch {}
  if (!context) return;
  let lastImage;
  let lastSlot;
  canvas.addEventListener('contextrestored', () => { lastImage = undefined; });
  return (frame) => {
    if (context.isContextLost?.()) return false;
    const { image, slot, width: w, height: h } = frame;
    if (image === lastImage && slot === lastSlot) return true;
    try {
      context.globalCompositeOperation = 'copy';
      context.drawImage(image, slot % NEMO_SHEET_COLUMNS * w, Math.floor(slot / NEMO_SHEET_COLUMNS) * h,
        w, h, 0, 0, canvas.width, canvas.height);
    } catch {
      return false;
    }
    lastImage = image;
    lastSlot = slot;
    return true;
  };
}
