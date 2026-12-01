'use strict';

const NEMO_MORPH_SIZE = 1200;

function createNemoMorph(canvas) {
  let data;
  let loading;
  let drawFrame;
  let unavailable = false;

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    drawFrame = undefined;
    unavailable = true;
    canvas.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', () => { unavailable = false; });

  function preload() {
    loading ??= fetch('assets/site/morph/flows.json').then(async (response) => {
      if (!response.ok) return;
      const pack = await response.json();
      if (pack.canvas === NEMO_MORPH_SIZE && Number.isInteger(pack.grid) && pack.grid > 1 && pack.grid <= 128 && pack.quant > 0 && pack.pairs) {
        data = pack;
      }
    }).catch(() => {});
    return loading;
  }

  function findField(a, b) {
    const flipped = a.endsWith('~') && b.endsWith('~');
    if (flipped) {
      a = a.slice(0, -1);
      b = b.slice(0, -1);
    }
    const direct = `${a}|${b}`;
    if (Object.hasOwn(data.pairs, direct)) return { key: direct, sign: 1, flipped };
    const reverse = `${b}|${a}`;
    if (Object.hasOwn(data.pairs, reverse)) return { key: reverse, sign: -1, flipped };
  }

  function draw(a, b, amount, scene) {
    if (!data || unavailable) return false;
    const field = findField(a.name, b.name);
    if (!field) return false;
    try {
      drawFrame ??= nemoWebGL(canvas, data);
      if (drawFrame) return drawFrame(a, b, amount, field, scene);
    } catch {
      drawFrame = undefined;
    }
    unavailable = true;
    return false;
  }

  return { preload, draw };
}

function nemoWebGL(canvas, data) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) return;

  const vertex = `#version 300 es
    out vec2 point;
    void main() {
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      point = vec2(corner.x, 1.0 - corner.y);
      gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    in vec2 point;
    out vec4 color;
    uniform sampler2D fromPose, toPose, field;
    uniform vec4 fromBox, toBox;
    uniform vec2 facing;
    uniform vec3 fieldFormat;
    uniform float amount;

    vec2 flowAt(vec2 p) {
      if (fieldFormat.z > 0.5) p.x = 1.0 - p.x;
      vec2 value = texture(field, p * (1.0 - fieldFormat.x) + 0.5 * fieldFormat.x).rg * fieldFormat.y;
      if (fieldFormat.z > 0.5) value.x = -value.x;
      return value;
    }

    vec4 poseAt(sampler2D pose, vec4 box, float direction, vec2 p) {
      vec2 uv = (p - box.xy) / box.zw;
      if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return vec4(0.0);
      if (direction < 0.0) uv.x = 1.0 - uv.x;
      return texture(pose, uv);
    }

    void main() {
      // Registration defines flow on the midpoint. Follow it back from the current frame.
      vec2 midpoint = point;
      for (int i = 0; i < 3; i++) midpoint = point - (amount - 0.5) * flowAt(midpoint);
      vec2 shift = flowAt(midpoint);
      vec4 a = poseAt(fromPose, fromBox, facing.x, point - amount * shift);
      vec4 b = poseAt(toPose, toBox, facing.y, point + (1.0 - amount) * shift);
      float overlap = smoothstep(0.05, 0.5, min(a.a, b.a));
      color = mix(a, b, mix(smoothstep(0.12, 0.88, amount), amount, overlap));
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    const compiled = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (compiled) gl.attachShader(program, shader);
    gl.deleteShader(shader);
    if (!compiled) {
      gl.deleteProgram(program);
      return;
    }
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const uniforms = {};
  for (const name of ['fromPose', 'toPose', 'field', 'fromBox', 'toBox', 'facing', 'fieldFormat', 'amount']) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  gl.uniform1i(uniforms.fromPose, 0);
  gl.uniform1i(uniforms.toPose, 1);
  gl.uniform1i(uniforms.field, 2);

  const poses = new Map();
  const fields = new Map();
  function bindTexture(cache, key, unit, upload) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (cache.has(key)) {
      gl.bindTexture(gl.TEXTURE_2D, cache.get(key));
      return;
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    upload();
    cache.set(key, texture);
  }

  function bindPose(pose, unit) {
    bindTexture(poses, pose.image, unit, () => {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pose.image);
    });
  }

  return (a, b, amount, field, scene) => {
    const { left, top, scale, stretch } = scene;
    const width = data.canvas * scale;
    const resolution = Math.min(960, Math.ceil(width * Math.min(window.devicePixelRatio, 2)));
    if (!resolution || gl.isContextLost()) return false;
    if (canvas.width !== resolution || canvas.height !== resolution) {
      canvas.width = canvas.height = resolution;
      gl.viewport(0, 0, resolution, resolution);
    }
    canvas.style.width = width + 'px';
    canvas.style.height = width * stretch + 'px';
    canvas.style.transform = `translate(${left}px, ${top}px)`;

    bindPose(a, 0);
    bindPose(b, 1);
    bindTexture(fields, field.key, 2, () => {
      const encoded = atob(data.pairs[field.key]);
      if (encoded.length !== data.grid * data.grid * 4) throw new Error('Invalid pose field');
      const bytes = Uint8Array.from(encoded, (byte) => byte.charCodeAt(0));
      const view = new DataView(bytes.buffer);
      const values = new Float32Array(bytes.length / 2);
      for (let i = 0; i < values.length; i += 1) values[i] = view.getInt16(i * 2, true) / (data.canvas * data.quant);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, data.grid, data.grid, 0, gl.RG, gl.FLOAT, values);
    });
    gl.uniform4fv(uniforms.fromBox, a.box);
    gl.uniform4fv(uniforms.toBox, b.box);
    gl.uniform2f(uniforms.facing, a.direction, b.direction);
    gl.uniform3f(uniforms.fieldFormat, 1 / data.grid, field.sign, Number(field.flipped));
    gl.uniform1f(uniforms.amount, amount);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  };
}
