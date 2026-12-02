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

function loadNemoVideo(video, name, canDrawMask, version) {
  const path = 'assets/site/video/' + name;
  const webm = path + '.webm' + (version ? '?v=' + version : '');
  const mp4 = path + '-mask.mp4';
  let pending;
  let supportsAlpha;

  async function selectSource() {
    if (video.hasAttribute('data-nemo-mask') && video.getAttribute('src') === mp4 && !video.error &&
        video.readyState >= HTMLMediaElement.HAVE_METADATA && canDrawMask()) return true;
    if (supportsAlpha !== false && video.canPlayType('video/webm; codecs="vp9"') &&
        await loadNemoSource(video, webm, true)) {
      supportsAlpha ??= nemoVideoHasAlpha(video);
      if (supportsAlpha) {
        delete video.dataset.nemoMask;
        return true;
      }
    }
    // Safari can preload only metadata. Start decoding the MP4 when the action plays.
    if (video.canPlayType('video/mp4') && canDrawMask() && await loadNemoSource(video, mp4, false)) {
      video.dataset.nemoMask = '';
      return true;
    }
    return false;
  }

  return () => {
    pending ??= selectSource().finally(() => { pending = undefined; });
    return pending;
  };
}

function loadNemoSource(video, source, needsFrame) {
  const event = needsFrame ? 'loadeddata' : 'loadedmetadata';
  const minimum = needsFrame ? HTMLMediaElement.HAVE_CURRENT_DATA : HTMLMediaElement.HAVE_METADATA;
  if (video.getAttribute('src') === source && !video.error && video.readyState >= minimum) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timeout = setTimeout(failed, 2600);
    function complete(ready) {
      clearTimeout(timeout);
      video.removeEventListener(event, loaded);
      video.removeEventListener('error', failed);
      resolve(ready);
    }
    function loaded() { complete(true); }
    function failed() { complete(false); }
    video.addEventListener(event, loaded);
    video.addEventListener('error', failed);
    video.preload = 'auto';
    video.src = source;
    video.load();
  });
}

function nemoVideoHasAlpha(video) {
  try {
    const sample = document.createElement('canvas');
    sample.width = sample.height = 1;
    const context = sample.getContext('2d');
    // A decoder can recognize VP9 and still omit the alpha plane.
    context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
    return context.getImageData(0, 0, 1, 1).data[3] <= 5;
  } catch {
    return false;
  }
}

function createNemoVideoMask(canvas) {
  let render;
  let unavailable = false;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    render = undefined;
    unavailable = true;
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => { unavailable = false; });

  function available() {
    if (!unavailable && !render) {
      try { render = nemoVideoMaskRenderer(canvas); } catch {}
      unavailable = !render;
    }
    return !unavailable;
  }

  function draw(video) {
    if (!available()) return false;
    try {
      if (render(video)) return true;
    } catch {}
    unavailable = true;
    return false;
  }

  return { available, draw };
}

function nemoVideoMaskRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) return;

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = vec2(position.x + 1.0, 1.0 - position.y) * 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }`;
  const fragment = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D frame;
    void main() {
      vec2 colorUV = vec2(uv.x, uv.y * 0.5);
      vec3 color = texture2D(frame, colorUV).rgb;
      float alpha = texture2D(frame, colorUV + vec2(0.0, 0.5)).r;
      gl_FragColor = vec4(color * alpha, alpha);
    }`;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const position = gl.getAttribLocation(program, 'position');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  let lastVideo;
  let lastTime;
  return (video) => {
    if (gl.isContextLost()) return false;
    if (lastVideo === video && lastTime === video.currentTime) return true;
    const width = video.videoWidth;
    const height = video.videoHeight / 2;
    if (!width || !height || !Number.isInteger(height)) return false;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    if (lastVideo !== video && gl.getError() !== gl.NO_ERROR) return false;
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    lastVideo = video;
    lastTime = video.currentTime;
    return true;
  };
}
