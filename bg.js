/* The whole party background in one GPU shader: rainbow sky, two sunbursts, rainbow halo, bursting rings,
   six spotlights, eight lasers and two rows of marquee bulbs. One layer instead of about 120, so it stays smooth.
   If WebGL is missing the page keeps its CSS version of the same layers (they show unless <html> has class "gl"). */
(function () {
  'use strict';
  var api = { ok: false, beat: function () {}, boom: function () {} };
  window.PartyBG = api;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VS = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform vec2 S; uniform float K; uniform float T; uniform float BEAT; uniform float BOOM; uniform float N;',
    'const float PI = 3.14159265;',
    'vec3 rgb(float r, float g, float b) { return vec3(r, g, b) / 255.0; }',
    'vec3 sky(float i) {',
    '  if (i < 1.0) return rgb(255.,0.,128.); if (i < 2.0) return rgb(255.,140.,0.); if (i < 3.0) return rgb(255.,230.,0.);',
    '  if (i < 4.0) return rgb(0.,230.,118.); if (i < 5.0) return rgb(0.,176.,255.); if (i < 6.0) return rgb(124.,77.,255.);',
    '  if (i < 7.0) return rgb(255.,0.,229.); return rgb(255.,0.,128.); }',
    'vec3 bow(float i) {',
    '  if (i < 1.0) return rgb(255.,0.,76.); if (i < 2.0) return rgb(255.,138.,0.); if (i < 3.0) return rgb(255.,230.,0.);',
    '  if (i < 4.0) return rgb(0.,210.,106.); if (i < 5.0) return rgb(0.,168.,255.); return rgb(138.,43.,255.); }',
    'vec3 bulbc(float i) {',
    '  if (i < 1.0) return rgb(255.,43.,214.); if (i < 2.0) return rgb(255.,240.,43.); if (i < 3.0) return rgb(43.,255.,234.);',
    '  if (i < 4.0) return rgb(107.,255.,43.); if (i < 5.0) return rgb(255.,107.,43.); return rgb(176.,43.,255.); }',
    // CSS "ease-in-out alternate": 0 -> 1 -> 0 over 2 * dur
    'float alt(float t, float dur) { float x = fract(t / (2.0 * dur)) * 2.0; x = x > 1.0 ? 2.0 - x : x; return 0.5 - 0.5 * cos(PI * x); }',
    'float band(float x, float lo, float hi, float aa) { return smoothstep(lo - aa, lo + aa, x) - smoothstep(hi - aa, hi + aa, x); }',
    // a rotated box element from CSS: origin at its bottom centre, rotated clockwise by ang (radians)
    'vec2 local(vec2 p, vec2 o, float ang) { vec2 v = p - o; float c = cos(ang), s = sin(ang); return vec2(v.x * c + v.y * s, -v.x * s + v.y * c); }',
    'vec3 beam(vec3 col, vec2 p, float left, vec3 c, float dur, float delay) {',
    '  float ang = radians(-35.0 + 70.0 * alt(T - delay, dur));',
    '  vec2 l = local(p, vec2(left + S.x * 0.11, S.y * 1.1), ang);',
    '  float e = length(vec2(l.x / (S.x * 0.11), l.y / (S.y * 1.4)));',
    '  return mix(col, c, clamp(1.0 - e / 0.75, 0.0, 1.0) * 0.5); }',
    'vec3 laser(vec3 col, vec2 p, float x, vec3 c, float dur, float a, float b, float delay) {',
    '  float ang = radians(mix(a, b, alt(T - delay, dur)));',
    '  vec2 l = local(p, vec2(x, S.y * 1.02), ang);',
    '  float len = S.y * 1.7;',
    '  if (l.y > 14.0 || l.y < -len - 14.0) return col;',
    '  float d = abs(l.x);',
    '  col = mix(col, c, (1.0 - smoothstep(0.0, 11.0, d - 2.5)) * 0.9);',
    '  float f = -l.y / len;',
    '  vec3 core = f < 0.08 ? mix(vec3(1.0), c, f / 0.08) : c;',
    '  float ca = f < 0.08 ? 1.0 : clamp(1.0 - (f - 0.08) / 0.72, 0.0, 1.0);',
    '  return mix(col, core, ca * (1.0 - smoothstep(2.0, 3.0, d))); }',
    'vec3 bulbs(vec3 col, vec2 p, float y) {',
    '  float slot = S.x / N; float i = floor(p.x / slot); vec2 c = vec2((i + 0.5) * slot, y);',
    '  float d = length(p - c); vec3 bc = bulbc(mod(i, 6.0));',
    '  float on = fract((T - mod(i, 3.0) * 0.27) / 0.8) < 0.5 ? 1.0 : 0.12;',
    '  float glow = (1.0 - smoothstep(4.0, 22.0, d)) * 0.85;',
    '  col = mix(col, bc, glow * on);',
    '  return mix(col, bc, (1.0 - smoothstep(5.5, 6.5, d)) * on); }',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, S.y * K - gl_FragCoord.y) / K;',
    '  float vmin = min(S.x, S.y) / 100.0;',
    // sky: one rainbow cycle per screen width, sliding left
    '  float u = fract(p.x / S.x + T / 4.5) * 7.0; float ui = floor(u);',
    '  vec3 col = mix(sky(ui), sky(ui + 1.0), fract(u));',
    // sunbursts around (50vw, 45vh); angle clockwise from straight up
    '  vec2 d = p - vec2(S.x * 0.5, S.y * 0.45); float r = max(length(d), 1.0); float ang = atan(d.x, -d.y);',
    '  float p1 = PI / 10.0; float s1 = fract((ang - T * 2.0 * PI / 30.0) / p1);',
    '  float aa1 = 0.8 / (r * p1);',
    '  col = mix(col, vec3(1.0), band(s1, 0.0, 1.0 / 3.0, aa1) * (0.28 + 0.2 * BEAT));',
    '  float p2 = PI / 4.0; float s2 = fract((ang - radians(3.0) + T * 2.0 * PI / 22.0) / p2); float aa2 = 0.8 / (r * p2);',
    '  col = mix(col, rgb(255.,0.,212.), band(s2, 0.0, 4.0 / 45.0, aa2) * 0.3);',
    '  col = mix(col, rgb(0.,255.,242.), band(s2, 15.0 / 45.0, 19.0 / 45.0, aa2) * 0.3);',
    '  col = mix(col, rgb(255.,246.,0.), band(s2, 30.0 / 45.0, 34.0 / 45.0, aa2) * 0.3);',
    // rainbow halo, breathing; BOOM makes it jump
    '  float hs = mix(0.9, 1.12, alt(T, 1.6)) * (1.0 + 0.6 * BOOM);',
    '  float hr = r / (vmin * 77.78 * hs);',
    '  if (hr > 0.37 && hr < 0.63 && r < vmin * 55.0 * hs) { float hi = floor((hr - 0.38) / 0.04);',
    '    if (hi >= 0.0 && hi < 6.0) col = mix(col, bow(hi), 0.6 + 0.3 * BOOM); }',
    // five rings bursting out of the middle
    '  for (int k = 0; k < 5; k++) { float fk = float(k); float ph = fract((T + fk * 0.7) / 3.5);',
    '    float e = 1.0 - (1.0 - ph) * (1.0 - ph); float sc = 0.2 + 4.8 * e;',
    '    float ro = vmin * 15.0 * sc, w = vmin * 1.4 * sc;',
    '    col = mix(col, bow(mod(fk * 2.0, 6.0)), band(r, ro - w, ro, 1.0) * 0.9 * (1.0 - e)); }',
    // spotlights
    '  col = beam(col, p, 0.0, rgb(255.,43.,214.), 2.1, 0.0);',
    '  col = beam(col, p, S.x * 0.16, rgb(43.,255.,234.), 1.7, -1.0);',
    '  col = beam(col, p, S.x * 0.34, rgb(255.,240.,43.), 2.6, -2.0);',
    '  col = beam(col, p, S.x * 0.52, rgb(107.,255.,43.), 1.9, -0.5);',
    '  col = beam(col, p, S.x * 0.68, rgb(43.,123.,255.), 2.3, -1.7);',
    '  col = beam(col, p, S.x * 0.84, rgb(255.,107.,43.), 1.6, -2.4);',
    // lasers from the bottom corners
    '  float lx = S.x * 0.01 + 2.5, rx = S.x * 0.99 - 2.5;',
    '  col = laser(col, p, lx, rgb(255.,0.,255.), 1.3, 5.0, 80.0, 0.0);',
    '  col = laser(col, p, lx, rgb(0.,255.,255.), 1.7, 20.0, 70.0, -0.6);',
    '  col = laser(col, p, lx, rgb(255.,255.,0.), 2.1, 10.0, 60.0, -1.1);',
    '  col = laser(col, p, lx, rgb(0.,255.,102.), 1.1, 30.0, 85.0, -0.3);',
    '  col = laser(col, p, rx, rgb(255.,43.,107.), 1.4, -5.0, -80.0, 0.0);',
    '  col = laser(col, p, rx, rgb(43.,176.,255.), 1.9, -20.0, -70.0, -0.9);',
    '  col = laser(col, p, rx, rgb(255.,166.,43.), 1.2, -10.0, -60.0, -0.4);',
    '  col = laser(col, p, rx, rgb(176.,43.,255.), 2.3, -30.0, -85.0, -1.5);',
    // marquee bulbs along the top and bottom
    '  if (p.y < 40.0) col = bulbs(col, p, 15.0);',
    '  if (p.y > S.y - 40.0) col = bulbs(col, p, S.y - 15.0);',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  var cv = document.createElement('canvas'); cv.id = 'bg'; cv.setAttribute('aria-hidden', 'true');
  var gl = null;
  try { gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
  if (!gl) return;
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
  var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['S', 'K', 'T', 'BEAT', 'BOOM', 'N'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  document.body.insertBefore(cv, document.body.firstChild);
  document.documentElement.classList.add('gl');
  api.ok = true;

  // Render a little below screen resolution (it is all soft light) and adapt if the computer struggles.
  var W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1), Q = 0.75, k = 1;
  function size() {
    W = innerWidth; H = innerHeight; k = Math.max(0.3, Math.min(1, DPR * Q));
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    gl.viewport(0, 0, cv.width, cv.height);
  }
  size(); addEventListener('resize', size);

  var beat = 0, boom = 0, t0 = performance.now(), prev = 0, avg = 16, lastTune = 0, lost = false;
  api.beat = function (s) { beat = Math.max(beat, s || 1); };
  api.boom = function () { boom = 1; };
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; document.documentElement.classList.remove('gl'); api.ok = false; });

  function frame(now) {
    if (lost) return;
    var dt = prev ? Math.min(100, now - prev) : 16; prev = now; avg = avg * 0.92 + dt * 0.08;
    if (now - lastTune > 1000) {
      lastTune = now;
      var q0 = Q;
      if (avg > 21 && Q > 0.4) Q = Math.max(0.4, Q - 0.1); else if (avg < 17.5 && Q < 1) Q = Math.min(1, Q + 0.05);
      if (Q !== q0) size();
    }
    beat *= Math.pow(0.9, dt / 16); boom *= Math.pow(0.93, dt / 16);
    var t = ((now - t0) / 1000) * (calm ? 0.15 : 1);
    gl.uniform2f(U.S, W, H); gl.uniform1f(U.K, k); gl.uniform1f(U.T, t % 100000);
    gl.uniform1f(U.BEAT, beat); gl.uniform1f(U.BOOM, boom); gl.uniform1f(U.N, Math.max(12, Math.floor(W / 30)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
