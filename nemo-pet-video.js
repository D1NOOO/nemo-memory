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
const NEMO_SHEET_COLUMNS = 5;
const NEMO_SHEET_ROWS = 4;
const NEMO_SHEET_FRAMES = NEMO_SHEET_COLUMNS * NEMO_SHEET_ROWS;
const NEMO_FRAME_COUNT = NEMO_FRAME_RATE * NEMO_CLIP_DURATION;

function createNemoVideo() {
  const { userAgent, platform, maxTouchPoints } = navigator;
  // Alook can open its own player for a page video. iPad can identify itself as a Mac.
  const device = userAgent + ' ' + platform;
  const touchWebKit = maxTouchPoints > 1 && (/Mac/.test(device) || CSS.supports('-webkit-touch-callout', 'none'));
  if (/\b(iPhone|iPad|iPod|Alook)\b/i.test(device) || touchWebKit) return;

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
  let pending;
  let supportsAlpha;

  return () => {
    if (supportsAlpha === false) return false;
    pending ??= loadNemoSource(video, source).then((ready) => {
      if (ready) supportsAlpha ??= nemoVideoHasAlpha(video);
      if (ready && supportsAlpha) return true;
      video.removeAttribute('src');
      video.load();
      return false;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}

function loadNemoSource(video, source) {
  if (video.getAttribute('src') === source && !video.error && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const timeout = setTimeout(failed, 2600);
    function complete(ready) {
      clearTimeout(timeout);
      video.removeEventListener('loadeddata', loaded);
      video.removeEventListener('error', failed);
      resolve(ready);
    }
    function loaded() { complete(true); }
    function failed() { complete(false); }
    video.addEventListener('loadeddata', loaded);
    video.addEventListener('error', failed);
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

function loadNemoImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timeout = setTimeout(failed, 4500);
    function cleanup() {
      clearTimeout(timeout);
      image.onload = image.onerror = null;
    }
    function failed() {
      cleanup();
      reject(new Error('Could not load ' + source));
    }
    function loaded() {
      cleanup();
      resolve(image);
    }
    image.onload = () => image.decode ? image.decode().then(loaded, loaded) : loaded();
    image.onerror = failed;
    image.src = source;
  });
}

function loadNemoFrames(name, version, time = 0) {
  const indexAt = (t) => Math.min(Math.floor(t * NEMO_FRAME_RATE), NEMO_FRAME_COUNT - 1);
  const sheetAt = (frame) => Math.floor(frame / NEMO_SHEET_FRAMES);
  const suffix = version ? '?v=' + version : '';

  function loadSheet(index) {
    const sheet = { index };
    const url = 'assets/site/video/frames/' + name + '-' + index + '.webp' + suffix;
    sheet.ready = loadNemoImage(url).then((image) => {
      if (image.naturalWidth % NEMO_SHEET_COLUMNS || image.naturalHeight % NEMO_SHEET_ROWS) {
        sheet.failed = true;
      } else {
        sheet.image = image;
      }
    }, () => { sheet.failed = true; });
    return sheet;
  }

  let current = loadSheet(sheetAt(indexAt(time)));
  let next;
  function frameAt(t) {
    const frame = indexAt(t);
    const index = sheetAt(frame);
    if (index !== current.index) {
      if (next?.index !== index) next = loadSheet(index);
      if (!next.image) return next.failed ? null : undefined;
      current = next;
      next = undefined;
    }
    // Buffer one sheet ahead, then release each sheet once it has played.
    if (!next && index < sheetAt(NEMO_FRAME_COUNT - 1)) next = loadSheet(index + 1);
    return { image: current.image, slot: frame % NEMO_SHEET_FRAMES };
  }

  return current.ready.then(() => current.image ? { frameAt } : undefined);
}

function createNemoFrameRenderer(canvas) {
  let context;
  try { context = canvas.getContext('2d'); } catch {}
  if (!context) return;
  let lastImage;
  let lastSlot;
  canvas.addEventListener('contextrestored', () => { lastImage = undefined; });
  return (frame) => {
    if (!frame) {
      lastImage = undefined;
      return false;
    }
    if (context.isContextLost?.()) return false;
    const { image, slot } = frame;
    if (image === lastImage && slot === lastSlot) return true;
    const w = image.naturalWidth / NEMO_SHEET_COLUMNS;
    const h = image.naturalHeight / NEMO_SHEET_ROWS;
    try {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      } else {
        context.clearRect(0, 0, w, h);
      }
      context.drawImage(image, slot % NEMO_SHEET_COLUMNS * w, Math.floor(slot / NEMO_SHEET_COLUMNS) * h, w, h, 0, 0, w, h);
    } catch {
      return false;
    }
    lastImage = image;
    lastSlot = slot;
    return true;
  };
}
