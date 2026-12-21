// Shader WebGL polar-swirl inspirado diretamente em Balatro (LocalThunk / Azkun/balatroShader)
// Reage dinamicamente ao bioma, calor de combo, BREAK e Fase 2 dos chefes.

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec2 v_uv;
uniform float u_time;
uniform vec2 u_res;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform float u_spin;
uniform float u_contrast;
uniform float u_pixelFac;

void main() {
  float pixelSize = length(u_res) / u_pixelFac;
  vec2 uv = (floor(gl_FragCoord.xy / pixelSize) * pixelSize - 0.5 * u_res) / length(u_res);
  float uvLen = length(uv);

  float speed = u_time * 0.32;
  float newPixelAngle = atan(uv.y, uv.x) + speed - 20.0 * (u_spin * uvLen + (1.0 - u_spin));
  vec2 mid = (u_res / length(u_res)) * 0.5;
  uv = vec2(uvLen * cos(newPixelAngle) + mid.x, uvLen * sin(newPixelAngle) + mid.y) - mid;

  uv *= 28.0;
  float sTime = u_time * 1.15;
  vec2 uv2 = vec2(uv.x + uv.y);

  for (int i = 0; i < 5; i++) {
    uv2 += sin(max(uv.x, uv.y)) + uv;
    uv += 0.5 * vec2(
      cos(5.1123314 + 0.353 * uv2.y + sTime * 0.131121),
      sin(uv2.x - 0.113 * sTime)
    );
    uv -= 1.0 * cos(uv.x + uv.y) - 1.0 * sin(uv.x * 0.711 - uv.y);
  }

  float contrastMod = (0.25 * u_contrast + 0.5 * u_spin + 1.2);
  float paintRes = min(2.0, max(0.0, length(uv) * 0.035 * contrastMod));
  float c1p = max(0.0, 1.0 - contrastMod * abs(1.0 - paintRes));
  float c2p = max(0.0, 1.0 - contrastMod * abs(paintRes));
  float c3p = 1.0 - min(1.0, c1p + c2p);

  vec3 col = (0.3 / u_contrast) * u_c1
           + (1.0 - 0.3 / u_contrast) * (u_c1 * c1p + u_c2 * c2p + u_c3 * c3p);

  // Vinheta suave dark-fantasy
  float vig = smoothstep(0.95, 0.22, uvLen);
  col *= (0.48 + 0.52 * vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

const PALETTES = {
  title: { c1: [0.58, 0.09, 0.22], c2: [0.16, 0.12, 0.34], c3: [0.03, 0.04, 0.08], spin: 0.32, contrast: 1.45 },
  forest: { c1: [0.07, 0.42, 0.32], c2: [0.06, 0.16, 0.26], c3: [0.02, 0.05, 0.08], spin: 0.26, contrast: 1.3 },
  forge: { c1: [0.68, 0.24, 0.05], c2: [0.26, 0.08, 0.12], c3: [0.05, 0.03, 0.06], spin: 0.34, contrast: 1.4 },
  abyss: { c1: [0.64, 0.06, 0.24], c2: [0.24, 0.07, 0.38], c3: [0.04, 0.02, 0.07], spin: 0.38, contrast: 1.5 },
  heat: { c1: [0.95, 0.48, 0.06], c2: [0.78, 0.08, 0.26], c3: [0.09, 0.03, 0.06], spin: 0.52, contrast: 1.75 },
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

class BalatroShaderBg {
  constructor() {
    this.instances = [];
    this.targetTheme = 'title';
    this.heat = 0; // 0..1 spike de intensidade no combo/BREAK/Limit
    this.time = 0;
    this.last = 0;
    this.running = false;
  }

  attach(canvasEl, theme = 'title') {
    if (!canvasEl) return;
    const glOpts = { alpha: false, antialias: false, preserveDrawingBuffer: false };
    const gl = canvasEl.getContext('webgl2', glOpts) || canvasEl.getContext('webgl', glOpts);
    if (!gl) {
      const ctx2d = canvasEl.getContext('2d');
      const p = PALETTES[theme] || PALETTES.title;
      this.instances.push({
        canvas: canvasEl,
        gl: null,
        ctx2d,
        theme,
        cur: { c1: [...p.c1], c2: [...p.c2], c3: [...p.c3], spin: p.spin, contrast: p.contrast },
      });
      this.resizeAll();
      this.startLoop();
      return;
    }

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uniforms = {
      time: gl.getUniformLocation(prog, 'u_time'),
      res: gl.getUniformLocation(prog, 'u_res'),
      c1: gl.getUniformLocation(prog, 'u_c1'),
      c2: gl.getUniformLocation(prog, 'u_c2'),
      c3: gl.getUniformLocation(prog, 'u_c3'),
      spin: gl.getUniformLocation(prog, 'u_spin'),
      contrast: gl.getUniformLocation(prog, 'u_contrast'),
      pixelFac: gl.getUniformLocation(prog, 'u_pixelFac'),
    };

    const p = PALETTES[theme] || PALETTES.title;
    this.instances.push({
      canvas: canvasEl,
      gl,
      prog,
      uniforms,
      theme,
      cur: { c1: [...p.c1], c2: [...p.c2], c3: [...p.c3], spin: p.spin, contrast: p.contrast },
    });
    this.resizeAll();
    window.addEventListener('resize', () => this.resizeAll());
    this.startLoop();
  }

  setTheme(theme) {
    this.targetTheme = PALETTES[theme] ? theme : 'abyss';
    for (const inst of this.instances) {
      if (inst.canvas.dataset.dynamicTheme === 'true') {
        inst.theme = this.targetTheme;
      }
    }
  }

  pulseHeat(amount = 0.65) {
    this.heat = Math.min(1, this.heat + amount);
  }

  resizeAll() {
    for (const inst of this.instances) {
      const rect = inst.canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor((rect.width || window.innerWidth) * 0.65));
      const h = Math.max(1, Math.floor((rect.height || window.innerHeight) * 0.65));
      inst.canvas.width = w;
      inst.canvas.height = h;
      if (inst.gl) inst.gl.viewport(0, 0, w, h);
    }
  }

  startLoop() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.heat = Math.max(0, this.heat - dt * 0.55);
      this.time += dt * (1 + this.heat * 2.2);

      for (const inst of this.instances) {
        if (!inst.canvas.offsetParent) continue; // pausa se tela estiver escondida
        const base = PALETTES[inst.theme] || PALETTES.title;
        const hPal = PALETTES.heat;
        const h = inst.canvas.dataset.dynamicTheme === 'true' ? this.heat : 0;

        for (let k = 0; k < 3; k++) {
          const tc1 = lerp(base.c1[k], hPal.c1[k], h);
          const tc2 = lerp(base.c2[k], hPal.c2[k], h);
          const tc3 = lerp(base.c3[k], hPal.c3[k], h);
          inst.cur.c1[k] = lerp(inst.cur.c1[k], tc1, dt * 3.5);
          inst.cur.c2[k] = lerp(inst.cur.c2[k], tc2, dt * 3.5);
          inst.cur.c3[k] = lerp(inst.cur.c3[k], tc3, dt * 3.5);
        }
        inst.cur.spin = lerp(inst.cur.spin, lerp(base.spin, hPal.spin, h), dt * 3.5);
        inst.cur.contrast = lerp(inst.cur.contrast, lerp(base.contrast, hPal.contrast, h), dt * 3.5);

        if (inst.gl) {
          const { gl, uniforms, canvas, cur } = inst;
          gl.useProgram(inst.prog);
          gl.uniform1f(uniforms.time, this.time);
          gl.uniform2f(uniforms.res, canvas.width, canvas.height);
          gl.uniform3fv(uniforms.c1, cur.c1);
          gl.uniform3fv(uniforms.c2, cur.c2);
          gl.uniform3fv(uniforms.c3, cur.c3);
          gl.uniform1f(uniforms.spin, cur.spin);
          gl.uniform1f(uniforms.contrast, cur.contrast);
          gl.uniform1f(uniforms.pixelFac, 420.0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } else if (inst.ctx2d) {
          const { ctx2d, canvas, cur } = inst;
          const w = canvas.width;
          const h = canvas.height;
          const rgb = (arr, a = 1) => `rgba(${Math.round(arr[0] * 255)},${Math.round(arr[1] * 255)},${Math.round(arr[2] * 255)},${a})`;
          ctx2d.fillStyle = rgb(cur.c3, 1);
          ctx2d.fillRect(0, 0, w, h);
          const ang = this.time * 0.45;
          const g1 = ctx2d.createRadialGradient(
            w * (0.5 + Math.cos(ang) * 0.18),
            h * (0.5 + Math.sin(ang) * 0.18),
            10,
            w * 0.5,
            h * 0.5,
            Math.max(w, h) * 0.72
          );
          g1.addColorStop(0, rgb(cur.c1, 0.78));
          g1.addColorStop(0.5, rgb(cur.c2, 0.45));
          g1.addColorStop(1, rgb(cur.c3, 1));
          ctx2d.fillStyle = g1;
          ctx2d.fillRect(0, 0, w, h);
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

export const balatroShader = new BalatroShaderBg();
