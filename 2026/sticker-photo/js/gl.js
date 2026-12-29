// 실시간 화면 필터 (WebGL1, 내장 그래픽에서도 60fps 목표)
// 한 번의 그리기로: 카메라 → (거울) → 잘라내기 → 얼굴 왜곡(왕눈이 등) → 색 효과

export const MODES = { soft: 0, film: 1, toon: 2, pop: 3, pixel: 4, thermal: 5, mirror: 6, kaleido: 7, vhs: 8, sketch: 9, dream: 10, none: 11 };

const VS = `attribute vec2 a; varying vec2 v;
void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }`;

const FS = `precision highp float;
varying vec2 v;
uniform sampler2D T;
uniform vec2 R;      // 출력 크기(px)
uniform vec4 C;      // 잘라내기: xy=시작, zw=크기 (카메라 uv)
uniform float M;     // 거울 1/0
uniform float mode;
uniform float t;
uniform vec4 W[8];   // 왜곡점: xy 중심(uv), z 반지름(세로 기준), w 세기(+확대 -축소)
uniform float nW;

vec2 vid(vec2 p){ p = clamp(p, 0.001, .999); if(M > .5) p.x = 1. - p.x; return C.xy + p * C.zw; }
vec3 tx(vec2 p){ return texture2D(T, vid(p)).rgb; }
float luma(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }

vec2 warp(vec2 p){
  vec2 asp = vec2(R.x / R.y, 1.);
  for(int i = 0; i < 8; i++){
    if(float(i) >= nW) break;
    vec4 w = W[i];
    vec2 d = (p - w.xy) * asp;
    float L = length(d);
    if(L < w.z){
      float k = L / w.z;
      float f = 1. - w.w * (1. - k*k) * (1. - k*k);
      p = w.xy + d * f / asp;
    }
  }
  return p;
}
float edge(vec2 p){
  vec2 o = 1.5 / R;
  float tl=luma(tx(p+vec2(-o.x,-o.y))), tc=luma(tx(p+vec2(0.,-o.y))), tr=luma(tx(p+vec2(o.x,-o.y)));
  float ml=luma(tx(p+vec2(-o.x,0.))), mr=luma(tx(p+vec2(o.x,0.)));
  float bl=luma(tx(p+vec2(-o.x,o.y))), bc=luma(tx(p+vec2(0.,o.y))), br=luma(tx(p+vec2(o.x,o.y)));
  float gx = -tl-2.*ml-bl+tr+2.*mr+br, gy = -tl-2.*tc-tr+bl+2.*bc+br;
  return length(vec2(gx, gy));
}
vec3 thermal(float l){
  vec3 a=vec3(0.,0.,.25), b=vec3(.45,0.,.7), c=vec3(1.,.1,.2), d=vec3(1.,.75,0.), e=vec3(1.,1.,.85);
  if(l<.25) return mix(a,b,l/.25);
  if(l<.5) return mix(b,c,(l-.25)/.25);
  if(l<.75) return mix(c,d,(l-.5)/.25);
  return mix(d,e,(l-.75)/.25);
}

void main(){
  vec2 p = v;
  float m = mode;
  if(m == 6.){ p.x = p.x < .5 ? p.x : 1. - p.x; }
  if(m == 7.){
    vec2 q = (p - .5) * vec2(R.x/R.y, 1.);
    float r = length(q), a = atan(q.y, q.x);
    float seg = 6.2831853 / 8.;
    a = mod(a + t * .15, seg); a = abs(a - seg * .5);
    p = .5 + vec2(cos(a), sin(a)) * r / vec2(R.x/R.y, 1.) * .9;
  }
  p = warp(p);
  vec3 c = tx(p);

  if(m == 0.){                       // 기본: 살짝 화사하게
    c = pow(c, vec3(.9));
    c = mix(c, smoothstep(0., 1., c), .25);
    c *= vec3(1.03, 1.0, .98);
  } else if(m == 1.){                // 흑백 필름
    float l = luma(c);
    l = smoothstep(.04, .96, l);
    l += (hash(p * R + t) - .5) * .09;
    float vg = smoothstep(.95, .35, length(v - .5));
    c = vec3(l * (.55 + .45 * vg));
  } else if(m == 2.){                // 만화
    vec3 q = floor(c * 5. + .5) / 5.;
    q = mix(vec3(luma(q)), q, 1.35);
    float e = smoothstep(.25, .55, edge(p));
    c = mix(q, vec3(.08), e);
  } else if(m == 3.){                // 팝아트 망점
    float l = luma(c);
    vec3 col = l > .62 ? vec3(1., .9, .2) : (l > .36 ? vec3(1., .3, .55) : vec3(.12, .25, .95));
    vec2 g = v * R / 9.;
    vec2 rg = mat2(.707,-.707,.707,.707) * g;
    float d = length(fract(rg) - .5);
    float dt = step(d, (1. - l) * .55);
    c = mix(col, col * .25, dt);
  } else if(m == 4.){                // 8비트
    vec2 b = vec2(64., 64. * R.y / R.x);
    vec2 q = (floor(v * b) + .5) / b;
    c = tx(warp(q));
    c = floor(c * 4. + .5) / 4.;
  } else if(m == 5.){                // 열화상
    c = thermal(smoothstep(.05, .95, luma(c)));
  } else if(m == 8.){                // VHS
    float wob = sin(v.y * 40. + t * 3.) * .0015 + (hash(vec2(floor(v.y * 90.), floor(t * 12.))) - .5) * .004;
    vec2 o = vec2(.006, 0.);
    c = vec3(tx(p + o + wob).r, tx(p + wob).g, tx(p - o + wob).b);
    c = mix(vec3(luma(c)), c, .8) * (.92 + .08 * sin(v.y * R.y * 1.6));
    c += (hash(v * R + t) - .5) * .06;
  } else if(m == 9.){                // 연필 스케치
    float e = edge(p);
    float l = luma(c);
    float s = 1. - smoothstep(.08, .5, e);
    float hatch = l < .45 ? step(.5, fract((v.x + v.y) * R.y / 7.)) * .25 : 0.;
    c = vec3(clamp(s - hatch, 0., 1.)) * vec3(.98, .97, .94);
  } else if(m == 10.){               // 몽글 파스텔
    vec3 s = vec3(0.);
    for(int i = 0; i < 8; i++){ float a = float(i) * .785; s += tx(p + vec2(cos(a), sin(a)) * 6. / R); }
    s /= 8.;
    c = mix(c, max(c, s), .6);
    c = pow(c, vec3(.82)) * vec3(1.04, .98, 1.03) + vec3(.04, .0, .03);
  }
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

export class FilterGL {
  constructor(canvas) {
    const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false }) || canvas.getContext("experimental-webgl", { preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL을 쓸 수 없어요");
    this.gl = gl;
    this.cv = canvas;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.u = {};
    for (const n of ["T", "R", "C", "M", "mode", "t", "W", "nW"]) this.u[n] = gl.getUniformLocation(p, n);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(this.u.T, 0);
    this.W = new Float32Array(32);
  }
  size(w, h) {
    if (this.cv.width !== w || this.cv.height !== h) {
      this.cv.width = w;
      this.cv.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }
  // src: video/canvas/image, o: {mode, crop:[x,y,w,h](0~1), mirror, time, warps:[{x,y,r,s}]}
  draw(src, o) {
    const gl = this.gl,
      u = this.u;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.uniform2f(u.R, this.cv.width, this.cv.height);
    gl.uniform4f(u.C, ...o.crop);
    gl.uniform1f(u.M, o.mirror ? 1 : 0);
    gl.uniform1f(u.mode, o.mode);
    gl.uniform1f(u.t, o.time % 1000);
    const ws = (o.warps || []).slice(0, 8);
    this.W.fill(0);
    ws.forEach((w, i) => this.W.set([w.x, w.y, w.r, w.s], i * 4));
    gl.uniform4fv(u.W, this.W);
    gl.uniform1f(u.nW, ws.length);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
