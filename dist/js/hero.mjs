// Hero: "rebirth by fire". A WebGL2 scene of warm smoke lit from below, and an ember-particle
// wordmark that rises out of the ash and assembles over the real <h1>. The pointer is a heat
// source, the sound bus makes the embers pulse, and the scene deepens as the page scrolls away.
// The <h1> stays real DOM text; it is only made transparent while the particles are drawing it.
import { reducedMotion, smallScreen, finePointer, clamp, damp, onFrame, pointer, scroll, sound, visibility } from './core.mjs';

const hero = document.querySelector('.hero');
const inner = hero?.querySelector('.hero-inner');
const word = hero?.querySelector('.hero-word');
const scene = hero?.querySelector('.hero-scene');
const devanagari = hero?.querySelector('.hero-devanagari');
const cta = hero?.querySelector('.hero-cta');

const IGNITE = 0.2;   // seconds: the kicker title card types in out of the dark
const LAND = 1.95;    // seconds: the wordmark is whole and the rest of the hero slams in
const POINTER_RADIUS = 120;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------------------------------------------------------------- shaders
const RAMP = `
vec3 ramp(float h){
  vec3 c = mix(vec3(.05,.012,.008), vec3(.40,.07,.045), smoothstep(0., .3, h));
  c = mix(c, vec3(.86,.25,.08), smoothstep(.25, .58, h));
  c = mix(c, vec3(1.,.48,.14), smoothstep(.55, .85, h));
  c = mix(c, vec3(1.,.74,.28), smoothstep(.82, 1.12, h));
  return mix(c, vec3(1.,.94,.8), smoothstep(1.1, 1.55, h));
}`;

const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

const SMOKE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform float uAspect, uTime, uExit, uLevel, uKick, uFlash, uGlowAmt, uDevAmt;
uniform vec2 uDevShift;
uniform vec3 uPtr;
uniform sampler2D uGlowTex;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
const mat2 M = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * noise(p); p = M * p; a *= .5; } return s; }
void main(){
  vec2 uv = vUv;
  float t = uTime;
  vec2 p = (uv - vec2(.5, .32)) * vec2(uAspect, 1.);
  p *= (1. - .09 * uExit) * 1.18;
  vec2 q = vec2(fbm(p + vec2(0., -.05 * t)), fbm(p + vec2(5.2, 1.3) + vec2(.012 * t, -.04 * t)));
  vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) - vec2(0., .085 * t)), fbm(p + 2.6 * q + vec2(8.3, 2.8) - vec2(-.01 * t, .07 * t)));
  float f = fbm(p + 2.2 * r - vec2(0., .035 * t));
  // Density with real shadows: most of the frame is soot, wisps catch the light.
  float dens = smoothstep(.18, .95, f * f * 2.1 + .32 * r.x - .14);
  // Lit from below: the fire sits under the bottom edge of the frame.
  float light = exp(-uv.y * 3.4) * 1.05 + .035;
  light *= 1. + uLevel * .35 + uKick * .12 + uFlash * .45;
  float L = dens * light;
  vec3 col = vec3(.03, .02, .016);
  col = mix(col, vec3(.12, .036, .028), smoothstep(.02, .3, L));
  col = mix(col, vec3(.36, .09, .05), smoothstep(.24, .62, L));
  col = mix(col, vec3(.86, .29, .08), smoothstep(.5, 1., L) * (.35 + .65 * q.y));
  col = mix(col, vec3(.84, .6, .34), smoothstep(.85, 1.35, L) * clamp(length(r) - .5, 0., 1.));
  float bed = exp(-uv.y * 13.) * (.45 + .55 * fbm(vec2(p.x * 2.4, t * .32)));
  col += vec3(1., .34, .08) * bed * .42 * (1. + uLevel * .7 + uKick * .45);
  // पुनर्जन्म (rebirth), b channel: a faint ember-lit word inside the smoke, behind the wordmark.
  float dv = texture(uGlowTex, vec2(uv.x, 1. - uv.y) - uDevShift).b;
  float rim = clamp(dv * (1. - dv) * 4., 0., 1.);
  col += vec3(.62, .15, .055) * uDevAmt * (dv * (.07 + .3 * dens * light) + rim * (.1 + .35 * light));
  // Heat map of the wordmark: r = letter bodies, g = wide halo. The letters light the smoke around them.
  vec2 g = texture(uGlowTex, vec2(uv.x, 1. - uv.y)).rg;
  col += vec3(1., .3, .08) * g.y * uGlowAmt * (.35 + .65 * dens) * .55;
  col += vec3(.75, .16, .05) * g.x * uGlowAmt * .32;
  vec2 d = (uv - uPtr.xy) * vec2(uAspect, 1.);
  col += vec3(1., .4, .12) * exp(-dot(d, d) * 26.) * uPtr.z * (.05 + .35 * dens);
  o = vec4(col, 1.);
}`;

const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uSmoke;
uniform float uAspect, uFade, uExit, uTime;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = texture(uSmoke, vUv).rgb;
  vec2 v = (vUv - vec2(.5, .46)) * vec2(uAspect, 1.);
  float vig = 1. - smoothstep(.3, 1.2, length(v * vec2(.78, 1.)));
  c *= .38 + .62 * vig;
  c *= mix(.62, 1., smoothstep(1., .8, vUv.y));
  c *= (1. - .82 * uExit) * uFade;
  c += (hash(gl_FragCoord.xy + fract(uTime * 7.) * 97.) - .5) / 128.;
  o = vec4(max(c, 0.), 1.);
}`;

const PARTICLE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aHome;
layout(location=1) in vec2 aMeta;
layout(location=2) in vec4 aDyn;
uniform vec2 uView, uCenter;
uniform float uDpr, uTime, uFlash, uKick, uLevel, uExit;
out vec3 vCol;
${RAMP}
float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main(){
  float seed = aMeta.x;
  float r1 = fract(seed * 13.731), r2 = fract(seed * 71.173), r3 = fract(seed * 5.917);
  vec2 p = aHome + aDyn.xy;
  float e = uExit;
  p.y -= e * e * (170. + 400. * r1) + e * 36.;
  p.x += e * (r2 - .5) * 130. + e * e * sin(seed * 40. + uTime * 1.3) * 24.;
  p = uCenter + (p - uCenter) * (1. + .08 * e);
  float hp = vnoise(vec3(aHome * .011, uTime * .2));
  float tw = .5 + .5 * sin(uTime * (1.4 + 3.2 * r1) + seed * 60.);
  float smoulder = .34 + .85 * hp * hp * hp + .18 * tw * tw;
  float life = aDyn.w;
  float heat = mix(.04 + .05 * tw, smoulder, life) + aDyn.z + uFlash * (.55 + .7 * r3) + uKick * (.22 + .3 * r2) + uLevel * .1 + e * .3;
  float alpha = 1. - smoothstep(.4, .95, e * (.75 + .5 * r1));
  gl_Position = vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., 0., 1.);
  gl_PointSize = aMeta.y * uDpr * (.78 + .32 * clamp(heat, 0., 1.6));
  float energy = pow(clamp(heat, 0., 1.3), 1.5);
  vCol = ramp(heat) * (.1 + .9 * energy) * alpha * .66;
}`;

const PARTICLE_FS = `#version 300 es
precision mediump float;
in vec3 vCol;
out vec4 o;
void main(){
  vec2 c = gl_PointCoord * 2. - 1.;
  float d = dot(c, c);
  if (d > 1.) discard;
  o = vec4(vCol * max(exp(-d * 4.8) - .01, 0.), 1.);
}`;

const SPARK_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
layout(location=1) in vec3 aProp;
layout(location=2) in vec2 aVel;
uniform vec2 uView;
uniform float uDpr, uExit;
out vec3 vCol;
out vec2 vDir;
out float vK;
${RAMP}
void main(){
  float sp = length(aVel);
  vDir = sp > 1. ? aVel / sp : vec2(0., 1.);
  vK = 1. + clamp(sp / 240., 0., 2.6) * 1.7;
  gl_Position = vec4(aPos.x / uView.x * 2. - 1., 1. - aPos.y / uView.y * 2., 0., 1.);
  gl_PointSize = aProp.z * uDpr * vK;
  vCol = ramp(aProp.x) * aProp.y * (1. - uExit * .5);
}`;

const SPARK_FS = `#version 300 es
precision mediump float;
in vec3 vCol;
in vec2 vDir;
in float vK;
out vec4 o;
void main(){
  vec2 c = gl_PointCoord * 2. - 1.;
  float along = dot(c, vDir), across = dot(c, vec2(-vDir.y, vDir.x));
  float d = along * along + across * across * vK * vK;
  if (d > 1.) discard;
  o = vec4(vCol * exp(-d * 3.4), 1.);
}`;

// ---------------------------------------------------------------- state
let gl = null, canvas = null, unsubscribe = null, observer = null, resizeTimer = 0;
let progs = null, quadVao = null, quadBuf = null, fbo = null, smokeTex = null, glowTex = null;
let partVao = null, partStatic = null, partDynBuf = null, sparkVao = null, sparkBuf = null;
let lost = false, stopped = false, layoutKey = '';
let parts = null, sparks = null, lastSample = null, devGeom = null, devReady = false;
let W = 1, H = 1, dpr = 1, sw = 1, sh = 1, heroTop = 0, heroLeft = 0;
let dprCap = smallScreen.matches ? 2 : 1.5;
let smokeScale = smallScreen.matches ? 0.42 : 0.5;
let downgraded = false, slowFrames = 0, sampledFrames = 0;
let T = 0, clock = 0, flash = 0, level = 0, kick = 0, lastKick = 0, influence = 0;
let ignited = false, landed = false;
let lastPX = pointer.x, lastPY = pointer.y, lastMove = -10, sparkDebt = 0;
let devX = 0, devY = 0, ctaHeat = -1;
const state = { exit: 0, ptr: null };
const glowCanvas = document.createElement('canvas');
const vis = visibility(hero, '0px');
const catches = [0.04, 0.26, 0.5];

function goStatic() {
  if (!hero) return;
  hero.classList.remove('is-driven', 'is-live');
  hero.classList.add('is-static');
}

function stop() {
  stopped = true;
  unsubscribe?.();
  observer?.disconnect();
  canvas?.remove();
}

if (hero && inner && word && scene) {
  if (reducedMotion.matches) goStatic();
  else start().catch(error => { console.error('[hero]', error); stop(); goStatic(); });
}

async function start() {
  canvas = document.createElement('canvas');
  canvas.className = 'hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return goStatic();
  const fontsReady = document.fonts?.load
    ? Promise.race([document.fonts.load('400 200px Anton', 'REINCAROCK').catch(() => {}), sleep(2500)])
    : Promise.resolve();
  document.fonts?.load?.("400 100px 'Rozha One'", 'पुनर्जन्म').then(() => { if (parts && !devReady) drawGlow(); }).catch(() => {});
  initGL();
  await fontsReady;
  if (stopped) return;
  if (reducedMotion.matches) return goStatic();
  scene.append(canvas);
  resize(true);
  if (!parts) throw new Error('could not sample the wordmark');
  // If the module arrived very late, skip straight to the finished wordmark instead of hiding content again.
  if (performance.now() > 2300) T = LAND;
  hero.classList.add('is-driven', 'is-live');
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  observer = new ResizeObserver(() => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => resize(false), 160); });
  observer.observe(hero);
  observer.observe(word);
  document.fonts?.addEventListener?.('loadingdone', () => {
    if (!devReady) drawGlow();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resize(false), 160);
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', event => { if (event.matches) { stop(); goStatic(); } });
  // Safety net: never leave the hero copy hidden if frames stop arriving while it is on screen.
  setTimeout(() => { if (!landed && vis.visible && !stopped) land(false); }, 5000);
  unsubscribe = onFrame(frame);
}

// ---------------------------------------------------------------- GL setup
function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) || 'shader compile failed');
  return shader;
}

function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || 'program link failed');
  const u = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i);
    u[info.name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

function texture(filter) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

function initGL() {
  progs = {
    smoke: program(QUAD_VS, SMOKE_FS),
    comp: program(QUAD_VS, COMPOSITE_FS),
    part: program(PARTICLE_VS, PARTICLE_FS),
    spark: program(SPARK_VS, SPARK_FS),
  };
  quadVao = gl.createVertexArray();
  gl.bindVertexArray(quadVao);
  quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  smokeTex = texture(gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, smokeTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  glowTex = texture(gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  partVao = gl.createVertexArray();
  gl.bindVertexArray(partVao);
  partStatic = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, partStatic);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
  partDynBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, partDynBuf);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, 0);

  sparkVao = gl.createVertexArray();
  gl.bindVertexArray(sparkVao);
  sparkBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 8);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20);
  gl.bindVertexArray(null);

  if (!sparks) sparks = createSparks(smallScreen.matches ? 220 : 520);
  gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf);
  gl.bufferData(gl.ARRAY_BUFFER, sparks.out.byteLength, gl.DYNAMIC_DRAW);
  if (parts) uploadParticles();
}

function onContextLost(event) {
  event.preventDefault();
  lost = true;
  hero.classList.remove('is-live');
  if (!landed) land(false);
}

function onContextRestored() {
  try {
    initGL();
    resize(true);
    lost = false;
    hero.classList.add('is-live');
  } catch (error) {
    console.error('[hero]', error);
    stop();
    goStatic();
  }
}

// ---------------------------------------------------------------- layout and wordmark sampling
function resize(force) {
  if (!gl || stopped) return;
  const heroRect = hero.getBoundingClientRect();
  const innerRect = inner.getBoundingClientRect();
  const nextW = Math.max(1, Math.round(heroRect.width));
  const nextH = Math.max(1, Math.round(heroRect.height));
  const wordRect = word.getBoundingClientRect();
  const key = [nextW, nextH, Math.round(wordRect.left - innerRect.left), Math.round(wordRect.top - innerRect.top), Math.round(wordRect.width), Math.round(wordRect.height), dprCap, smokeScale].join(':');
  heroTop = heroRect.top + scrollY;
  heroLeft = heroRect.left + scrollX;
  if (!force && key === layoutKey) return;
  layoutKey = key;
  W = nextW;
  H = nextH;
  dpr = Math.min(devicePixelRatio || 1, dprCap);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  sw = Math.max(1, Math.round(canvas.width * smokeScale));
  sh = Math.max(1, Math.round(canvas.height * smokeScale));
  gl.bindTexture(gl.TEXTURE_2D, smokeTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const sample = sampleWordmark(innerRect);
  if (!sample) return;
  const reflow = parts && T >= LAND;
  parts = buildParticles(sample);
  uploadParticles();
  lastSample = sample;
  devGeom = measureDevanagari(innerRect);
  drawGlow();
  // A resize after the intro re-ignites the letters instead of snapping them silently.
  if (reflow) for (let i = 0; i < parts.n; i++) parts.hot[i] = 0.35 + Math.random() * 0.3;
}

// Draws each glyph of the real <h1> at its exact DOM position (via Range rects), then samples the pixels.
function sampleWordmark(originRect) {
  const range = document.createRange();
  const glyphs = [];
  const walker = document.createTreeWalker(word, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const style = getComputedStyle(node.parentElement);
    const size = parseFloat(style.fontSize);
    for (let i = 0; i < node.length; i++) {
      const ch = node.data[i];
      if (!ch.trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      glyphs.push({ ch, size, family: style.fontFamily, x: r.left - originRect.left, y: r.top - originRect.top, w: r.width, h: r.height });
    }
  }
  if (!glyphs.length) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const g of glyphs) {
    minX = Math.min(minX, g.x); minY = Math.min(minY, g.y);
    maxX = Math.max(maxX, g.x + g.w); maxY = Math.max(maxY, g.y + g.h);
  }
  minX = Math.floor(minX - 6); minY = Math.floor(minY - 6);
  const bw = Math.ceil(maxX + 6 - minX), bh = Math.ceil(maxY + 6 - minY);
  const cv = document.createElement('canvas');
  cv.width = bw;
  cv.height = bh;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  for (const g of glyphs) {
    ctx.font = `400 ${g.size}px ${g.family}`;
    const m = ctx.measureText(g.ch);
    const asc = m.fontBoundingBoxAscent || g.size * 1.175;
    const desc = m.fontBoundingBoxDescent || g.size * 0.33;
    g.baseline = g.y + g.h * asc / (asc + desc);
    ctx.fillText(g.ch, g.x - minX, g.baseline - minY);
  }
  const data = ctx.getImageData(0, 0, bw, bh).data;
  let filled = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 127) filled++;
  if (!filled) return null;
  const target = smallScreen.matches ? 2300 : 7200;
  const step = Math.max(1.4, Math.sqrt(filled / target));
  const pts = [];
  for (let y = 0; y < bh; y += step) {
    for (let x = 0; x < bw; x += step) {
      const px = x + Math.random() * step, py = y + Math.random() * step;
      const ix = px | 0, iy = py | 0;
      if (ix < bw && iy < bh && data[(iy * bw + ix) * 4 + 3] > 127) pts.push(px + minX, py + minY);
    }
  }
  return { pts, step, glyphs, box: { x: minX, y: minY, w: bw, h: bh } };
}

function buildParticles(sample) {
  const n = sample.pts.length / 2;
  const f32 = () => new Float32Array(n);
  const P = {
    n, step: sample.step, box: sample.box,
    hx: f32(), hy: f32(), sx: f32(), sy: f32(), delay: f32(), dur: f32(), spin: f32(), seed: f32(),
    dx: f32(), dy: f32(), vx: f32(), vy: f32(), hot: f32(),
    stat: new Float32Array(n * 4), dyn: new Float32Array(n * 4),
    introEnd: 0, awake: true,
  };
  const size = sample.step * (smallScreen.matches ? 1.8 : 1.95);
  let lastLand = 0;
  for (let i = 0; i < n; i++) {
    const x = sample.pts[i * 2], y = sample.pts[i * 2 + 1];
    const xn = clamp((x - sample.box.x) / sample.box.w);
    P.hx[i] = x;
    P.hy[i] = y;
    // Ash bed: a heap along the bottom of the scene, loosely under each ember's letter.
    P.sx[i] = x + (Math.random() * W - x) * 0.42;
    P.sy[i] = H * (1 - 0.012 - 0.15 * Math.random() ** 2);
    P.delay[i] = 0.16 + xn * 0.5 + Math.random() * 0.3;
    P.dur[i] = Math.min(0.78 + Math.random() * 0.36, LAND - 0.02 - P.delay[i]);
    P.spin[i] = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.9);
    P.seed[i] = Math.random();
    lastLand = Math.max(lastLand, P.delay[i] + P.dur[i]);
    P.stat[i * 4] = x;
    P.stat[i * 4 + 1] = y;
    P.stat[i * 4 + 2] = P.seed[i];
    P.stat[i * 4 + 3] = size * (0.72 + Math.random() * 0.56);
    P.dyn[i * 4 + 3] = 1;
  }
  P.introEnd = lastLand + 1.1;
  return P;
}

function uploadParticles() {
  gl.bindBuffer(gl.ARRAY_BUFFER, partStatic);
  gl.bufferData(gl.ARRAY_BUFFER, parts.stat, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, partDynBuf);
  gl.bufferData(gl.ARRAY_BUFFER, parts.dyn, gl.DYNAMIC_DRAW);
  parts.awake = true;
}

// Where the DOM Devanagari sits (ignoring its scroll parallax), so the GL copy lands in the same place.
function measureDevanagari(originRect) {
  if (!devanagari) return null;
  const style = getComputedStyle(devanagari);
  const previous = devanagari.style.translate;
  devanagari.style.translate = '-50% var(--hero-dev-y, -50%)';
  const r = devanagari.getBoundingClientRect();
  devanagari.style.translate = previous;
  const size = parseFloat(style.fontSize);
  return {
    text: devanagari.textContent.trim(),
    cx: r.left + r.width / 2 - originRect.left,
    cy: r.top + r.height / 2 - originRect.top,
    size,
    family: style.fontFamily,
    lineHeight: parseFloat(style.lineHeight) || size * 1.2,
    rotate: (parseFloat(style.rotate) || 0) * Math.PI / 180,
  };
}

// A soft, quarter-resolution heat map: r = wordmark bodies, g = wordmark halo, b = the Devanagari word.
function drawGlow() {
  const sample = lastSample;
  if (!sample || !gl) return;
  const s = 0.25;
  glowCanvas.width = Math.max(1, Math.round(W * s));
  glowCanvas.height = Math.max(1, Math.round(H * s));
  const ctx = glowCanvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, glowCanvas.width, glowCanvas.height);
  // Green channel: a wide, soft halo. Drawn far off-canvas so only the shadow lands.
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#0f0';
  ctx.shadowColor = '#0f0';
  const off = glowCanvas.width + 200;
  for (const [blur, alpha] of [[0.5, 0.7], [0.18, 0.6]]) {
    ctx.globalAlpha = alpha;
    for (const g of sample.glyphs) {
      ctx.font = `400 ${g.size * s}px ${g.family}`;
      ctx.shadowBlur = g.size * blur * s;
      ctx.shadowOffsetX = off;
      ctx.fillText(g.ch, g.x * s - off, g.baseline * s);
    }
  }
  // Red channel: the letter bodies, barely softened.
  ctx.globalAlpha = 1;
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.fillStyle = '#f00';
  for (const g of sample.glyphs) {
    ctx.font = `400 ${g.size * s}px ${g.family}`;
    ctx.fillText(g.ch, g.x * s, g.baseline * s);
  }
  // Blue channel: पुनर्जन्म, only once Rozha One is really available (a fallback face would look wrong).
  const dev = devGeom;
  devReady = !!dev && !!dev.text && (!document.fonts?.check || document.fonts.check(`400 ${dev.size}px 'Rozha One'`, dev.text));
  if (devReady) {
    ctx.save();
    ctx.fillStyle = '#00f';
    ctx.translate(dev.cx * s, dev.cy * s);
    ctx.rotate(dev.rotate);
    ctx.font = `400 ${dev.size * s}px ${dev.family}`;
    ctx.textAlign = 'center';
    const m = ctx.measureText(dev.text);
    const asc = m.fontBoundingBoxAscent || dev.size * s, desc = m.fontBoundingBoxDescent || dev.size * s * 0.42;
    const lh = dev.lineHeight * s;
    ctx.fillText(dev.text, 0, -lh / 2 + (lh - asc - desc) / 2 + asc);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
  gl.bindTexture(gl.TEXTURE_2D, glowTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, glowCanvas);
}

// ---------------------------------------------------------------- sparks
function createSparks(max) {
  const f32 = () => new Float32Array(max);
  const S = { max, next: 0, x: f32(), y: f32(), vx: f32(), vy: f32(), age: f32(), ttl: f32(), size: f32(), heat: f32(), seed: f32(), out: new Float32Array(max * 7), live: 0 };
  S.age.fill(1);
  S.ttl.fill(0);
  return S;
}

function spawn(x, y, vx, vy, ttl, size, heat) {
  const S = sparks, i = S.next;
  S.next = (i + 1) % S.max;
  S.x[i] = x; S.y[i] = y; S.vx[i] = vx; S.vy[i] = vy;
  S.age[i] = 0; S.ttl[i] = ttl; S.size[i] = size; S.heat[i] = heat; S.seed[i] = Math.random();
}

function burstFromBottom(count, power = 1) {
  for (let i = 0; i < count; i++) {
    const x = W * (0.1 + Math.random() * 0.8);
    spawn(x, H - 4 - Math.random() * 30, (Math.random() - 0.5) * 120, -(140 + Math.random() * 260) * power, 0.8 + Math.random() * 1.2, 1.6 + Math.random() * 1.6, 1.05 + Math.random() * 0.35);
  }
}

function burstFromWordmark(count) {
  const P = parts, cx = P.box.x + P.box.w / 2, cy = P.box.y + P.box.h / 2;
  for (let i = 0; i < count; i++) {
    const j = (Math.random() * P.n) | 0;
    const x = P.hx[j], y = P.hy[j];
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
    const speed = 90 + Math.random() * 320;
    spawn(x, y, dx / d * speed * 0.8 + (Math.random() - 0.5) * 80, dy / d * speed * 0.45 - 120 - Math.random() * 180, 0.7 + Math.random() * 1.1, 1.5 + Math.random() * 1.7, 1.15 + Math.random() * 0.35);
  }
}

function updateSparks(dt, exit) {
  const S = sparks, out = S.out;
  // Ambient embers drifting up from the fire below the frame.
  const rate = (smallScreen.matches ? 5 : 10) + level * 12 + exit * 10;
  sparkDebt += rate * dt;
  while (sparkDebt >= 1) {
    sparkDebt -= 1;
    spawn(Math.random() * W, H + 6, (Math.random() - 0.5) * 24, -(45 + Math.random() * 95), 3 + Math.random() * 3.5, 1.4 + Math.random() * 1.9, 0.7 + Math.random() * 0.5);
  }
  let o = 0;
  for (let i = 0; i < S.max; i++) {
    if (S.age[i] >= S.ttl[i]) continue;
    S.age[i] += dt;
    const a = S.age[i] / S.ttl[i];
    if (a >= 1 || S.y[i] < -40) { S.ttl[i] = 0; continue; }
    S.vy[i] -= 38 * dt;
    S.vx[i] += Math.sin(clock * 2.1 + S.seed[i] * 31 + S.y[i] * 0.013) * 80 * dt;
    const drag = Math.exp(-0.85 * dt);
    S.vx[i] *= drag;
    S.vy[i] *= drag;
    S.x[i] += S.vx[i] * dt;
    S.y[i] += S.vy[i] * dt;
    const flicker = 0.72 + 0.28 * Math.sin(clock * 23 + S.seed[i] * 90);
    out[o++] = S.x[i];
    out[o++] = S.y[i];
    out[o++] = S.heat[i] * (1 - a * 0.55);
    out[o++] = Math.min(1, S.age[i] * 12) * (1 - a * a) * flicker;
    out[o++] = S.size[i];
    out[o++] = S.vx[i];
    out[o++] = S.vy[i];
  }
  S.live = o / 7;
}

// ---------------------------------------------------------------- particle simulation
function updateParticles(dt, ptr) {
  const P = parts, dyn = P.dyn;
  const intro = T < P.introEnd;
  const R = POINTER_RADIUS, R2 = R * R;
  const near = ptr.inf > 0.01 && ptr.x > P.box.x - R && ptr.x < P.box.x + P.box.w + R && ptr.y > P.box.y - R && ptr.y < P.box.y + P.box.h + R;
  if (!intro && !near && !P.awake) return false;
  const K = 64, C = 6.2, PUSH = 1500 + ptr.speedN * 2600, GUST = 1.5;
  const decay = Math.exp(-2.6 * dt);
  let awake = intro;
  for (let i = 0; i < P.n; i++) {
    let fx = 0, fy = 0, hot = 0, life = 1;
    if (intro) {
      const delay = P.delay[i], dur = P.dur[i];
      const u = (T - delay) / dur;
      if (u <= 0) {
        // Still ash: a dim heap that catches just before it lifts.
        const c = clamp((T - delay + 0.22) / 0.22);
        fx = P.sx[i] - P.hx[i];
        fy = P.sy[i] - P.hy[i];
        life = c;
        hot = c * 0.55;
      } else if (u < 1) {
        const k = 1 - u;
        const ey = 1 - k * k * k, ex = u * u * (3 - 2 * u);
        const bx = (P.sx[i] - P.hx[i]) * (1 - ex), by = (P.sy[i] - P.hy[i]) * (1 - ey);
        const a = P.spin[i] * u * k * 2.2, ca = Math.cos(a), sa = Math.sin(a);
        const w = u * k * k * 70;
        fx = bx * ca - by * sa + Math.sin(T * 5.1 + P.seed[i] * 40) * w;
        fy = bx * sa + by * ca + Math.cos(T * 4.3 + P.seed[i] * 23) * w * 0.5;
        hot = 0.22 + 0.4 * k;
      }
      const tl = T - delay - dur;
      if (tl > -0.12) hot += 0.8 * (tl < 0 ? 1 + tl / 0.12 : Math.exp(-tl * 4.5));
    }
    if (near) {
      const px = P.hx[i] + fx + P.dx[i] - ptr.x, py = P.hy[i] + fy + P.dy[i] - ptr.y;
      const d2 = px * px + py * py;
      if (d2 < R2) {
        const d = Math.sqrt(d2) + 0.001, f = 1 - d / R, ff = f * f * ptr.inf;
        const push = PUSH * ff / d;
        P.vx[i] += (px * push + ptr.vx * GUST * ff) * dt;
        P.vy[i] += (py * push + ptr.vy * GUST * ff - 260 * ff) * dt;
        const h = ff * (0.6 + ptr.speedN * 0.8);
        if (h > P.hot[i]) P.hot[i] = h;
      }
    }
    let vx = P.vx[i], vy = P.vy[i];
    if (vx || vy || P.dx[i] || P.dy[i]) {
      vx += (-K * P.dx[i] - C * vx) * dt;
      vy += (-K * P.dy[i] - C * vy) * dt;
      P.dx[i] += vx * dt;
      P.dy[i] += vy * dt;
      if (Math.abs(P.dx[i]) + Math.abs(P.dy[i]) < 0.03 && Math.abs(vx) + Math.abs(vy) < 0.3) { P.dx[i] = P.dy[i] = vx = vy = 0; }
      else awake = true;
      P.vx[i] = vx;
      P.vy[i] = vy;
    }
    if (P.hot[i] > 0.004) { P.hot[i] *= decay; awake = true; } else P.hot[i] = 0;
    const o = i * 4;
    dyn[o] = fx + P.dx[i];
    dyn[o + 1] = fy + P.dy[i];
    dyn[o + 2] = hot + P.hot[i];
    dyn[o + 3] = life;
  }
  P.awake = awake;
  return true;
}

// ---------------------------------------------------------------- timeline
function land(withFlash) {
  if (!ignited) { ignited = true; hero.classList.add('is-ignited'); }
  landed = true;
  hero.classList.add('is-landed');
  if (withFlash && parts && sparks) {
    flash = 1;
    burstFromWordmark(smallScreen.matches ? 50 : 110);
  }
}

// ---------------------------------------------------------------- frame
function frame(time, dt) {
  if (stopped || lost || !parts) return;
  if (!vis.visible) return;
  try {
    step(dt);
    render();
  } catch (error) {
    console.error('[hero]', error);
    stop();
    goStatic();
  }
}

function step(dt) {
  T += dt;
  clock += dt;
  if (!ignited && T >= IGNITE) { ignited = true; hero.classList.add('is-ignited'); }
  if (!landed && T >= LAND) land(true);
  while (catches.length && T >= catches[0]) { catches.shift(); burstFromBottom(smallScreen.matches ? 5 : 9, 0.9); }
  flash *= Math.exp(-dt * 3.4);

  level = damp(level, sound.enabled ? sound.level : 0, 5, dt);
  const k = sound.enabled ? sound.kick : 0;
  kick = Math.max(k, kick * Math.exp(-dt * 7));
  if (k > 0.6 && lastKick <= 0.6 && T > LAND) burstFromBottom(smallScreen.matches ? 3 : 6, 1.2);
  lastKick = k;

  const exit = clamp((scroll.y - heroTop) / (H * 0.9));

  if (pointer.x !== lastPX || pointer.y !== lastPY) { lastMove = clock; lastPX = pointer.x; lastPY = pointer.y; }
  const fine = finePointer.matches;
  const target = pointer.active ? (fine ? 1 : Math.exp(-(clock - lastMove) * 2.2)) : 0;
  influence = damp(influence, target, 10, dt);
  const ptr = {
    x: pointer.x + scrollX - heroLeft,
    y: pointer.y + scroll.y - heroTop,
    vx: pointer.vx,
    vy: pointer.vy,
    speedN: clamp(pointer.speed / 1800),
    inf: T > 0.6 ? influence : 0,
  };
  // Fast moves throw sparks off the cursor.
  if (ptr.inf > 0.3 && pointer.speed > 650 && ptr.y > 0 && ptr.y < H) {
    const n = Math.min(3, Math.floor(clamp((pointer.speed - 650) / 900, 0, 1) * 150 * dt + Math.random()));
    for (let i = 0; i < n; i++) {
      spawn(ptr.x + (Math.random() - 0.5) * 8, ptr.y + (Math.random() - 0.5) * 8, ptr.vx * 0.22 + (Math.random() - 0.5) * 150, ptr.vy * 0.22 - 60 - Math.random() * 130, 0.5 + Math.random() * 0.8, 1.4 + Math.random() * 1.4, 1.2 + Math.random() * 0.3);
    }
  }

  if (updateParticles(dt, ptr)) {
    gl.bindBuffer(gl.ARRAY_BUFFER, partDynBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, parts.dyn);
  }
  updateSparks(dt, exit);
  if (sparks.live) {
    gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, sparks.out, 0, sparks.live * 7);
  }

  state.exit = exit;
  state.ptr = ptr;

  // The Devanagari backdrop drifts against the pointer, breathes slowly and lags the scroll (parallax).
  devX = damp(devX, -pointer.nx * 16, 2, dt);
  devY = damp(devY, -pointer.ny * 9 + Math.sin(clock * 0.23) * 5, 2, dt);
  if (cta) {
    const heat = sound.enabled ? Math.round(Math.min(1, kick * 0.8 + level * 0.5) * 50) / 50 : 0;
    if (heat !== ctaHeat) { ctaHeat = heat; cta.style.setProperty('--hero-heat', String(heat)); }
  }

  // Adaptive quality: if the machine struggles for ~2s, halve the smoke cost and the pixel ratio.
  if (!downgraded && T > 2.5) {
    sampledFrames++;
    if (dt > 0.026) slowFrames++;
    if (sampledFrames >= 120) {
      if (slowFrames > 72) {
        downgraded = true;
        dprCap = 1;
        smokeScale *= 0.7;
        resize(true);
      }
      sampledFrames = slowFrames = 0;
    }
  }
}

function render() {
  const ptr = state.ptr, exit = state.exit;
  const assembled = clamp((T - (LAND - 0.9)) / 0.9);
  const fade = clamp(T / 1.1);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.viewport(0, 0, sw, sh);
  gl.disable(gl.BLEND);
  let u = progs.smoke.u;
  gl.useProgram(progs.smoke.p);
  gl.uniform1f(u.uAspect, W / H);
  gl.uniform1f(u.uTime, clock + 20);
  gl.uniform1f(u.uExit, exit);
  gl.uniform1f(u.uLevel, level);
  gl.uniform1f(u.uKick, kick);
  gl.uniform1f(u.uFlash, flash);
  gl.uniform1f(u.uGlowAmt, assembled * (1 - exit) ** 2.5 * (0.75 + flash * 1.6 + kick * 0.4));
  const devIn = clamp((T - 0.7) / 2.2);
  gl.uniform1f(u.uDevAmt, devReady ? devIn * devIn * (3 - 2 * devIn) * (1 + kick * 0.25) : 0);
  gl.uniform2f(u.uDevShift, devX / W, (devY + Math.min(Math.max(scroll.y - heroTop, 0), 1000) * 0.3) / H);
  gl.uniform3f(u.uPtr, ptr.x / W, 1 - ptr.y / H, ptr.inf * (0.5 + ptr.speedN));
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, glowTex);
  gl.uniform1i(u.uGlowTex, 0);
  gl.bindVertexArray(quadVao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  u = progs.comp.u;
  gl.useProgram(progs.comp.p);
  gl.bindTexture(gl.TEXTURE_2D, smokeTex);
  gl.uniform1i(u.uSmoke, 0);
  gl.uniform1f(u.uAspect, W / H);
  gl.uniform1f(u.uFade, fade * fade * (3 - 2 * fade) * (1 + flash * 0.3));
  gl.uniform1f(u.uExit, exit);
  gl.uniform1f(u.uTime, clock);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  u = progs.part.u;
  gl.useProgram(progs.part.p);
  gl.uniform2f(u.uView, W, H);
  gl.uniform2f(u.uCenter, parts.box.x + parts.box.w / 2, parts.box.y + parts.box.h / 2);
  gl.uniform1f(u.uDpr, dpr);
  gl.uniform1f(u.uTime, clock);
  gl.uniform1f(u.uFlash, flash);
  gl.uniform1f(u.uKick, kick);
  gl.uniform1f(u.uLevel, level);
  gl.uniform1f(u.uExit, exit);
  gl.bindVertexArray(partVao);
  gl.drawArrays(gl.POINTS, 0, parts.n);

  if (sparks.live) {
    u = progs.spark.u;
    gl.useProgram(progs.spark.p);
    gl.uniform2f(u.uView, W, H);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1f(u.uExit, exit);
    gl.bindVertexArray(sparkVao);
    gl.drawArrays(gl.POINTS, 0, sparks.live);
  }
  gl.bindVertexArray(null);
}
