/* The first screen in 3D: line mountains, a mirror floor, one blue line and six screens on it.
   A small engine of its own on WebGL 2, no library. main.js loads this file once the text is on screen;
   tools/scene.html draws the still pictures of the same landscape with it. */

/* ---------- Where everything stands ---------- */
const CAMERA = 9, EYE = 0.72;                       // the camera: its distance from the middle screen, its height
const FOOT = 0.16;                                  // the screens float this high above the floor
const SHORE = -4.4;                                 // here the floor ends and the mountains begin
const INK = [8, 11, 18, 255];                       // a screen before its picture is there
const RATIOS = [9 / 16, 9 / 16, 16 / 9, 9 / 16, 9 / 16, 9 / 16];   // in link order, the showreel is wide
const REEL = 2;                                     // the showreel: in the middle at first
const FLOOR_PIXELS = 500000;                        // the scene never gets less sharp than this
export const FEET = { wide: 0.742, tall: 0.656 };   // where the middle screen stands in the still pictures, as a share of the height

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const isTall = aspect => aspect <= 1.25;            // the same border as the media query (max-aspect-ratio: 5/4)
const halfView = tall => Math.tan((tall ? 0.92 : 0.70) / 2);

/* Mean gap between frames in ms and the pixels drawn now give the pixels from now on. 0: this device cannot do it. */
export function pace(mean, pixels) {
  if (mean <= 21) return pixels;
  if (mean > 80) return 0;
  const slow = mean > 36;                           // an even 30 pictures a second (33.3 ms), as devices draw when they save energy, will do
  if (pixels > FLOOR_PIXELS) return slow ? FLOOR_PIXELS : Math.max(FLOOR_PIXELS, Math.round(pixels * 0.72));
  return slow ? 0 : pixels;
}

/* Where the middle screen stands (feet) and how high it may be (room), as shares of the window's height.
   textEnd, buttons: where the text above the screens ends and where the buttons below them begin, in px. */
export function stage(textEnd, buttons, width, height, tall) {
  if (!tall) return { feet: FEET.wide, room: FEET.wide - (textEnd + 12) / height };
  const room = Math.min(buttons - textEnd - 68, width * 0.4 * 16 / 9);   // 12px under the text, 56px for the play button
  return { feet: (textEnd + 12 + room) / height, room: room / height };
}

/* Six places around the chosen screen: two on its left, three on its right. Slot 0 is the middle. Every gap looks the
   same from the camera, and in wide windows the group is made as large as the window's width and `room` allow. */
const SLOT = {
  '-2': { turn: 0.40, z: 0.8, high: 2.35, gap: 0.036 },
  '-1': { turn: 0.30, z: 0.3, high: 2.3, gap: 0.036 },
  0: { turn: 0, z: 0, high: 2.6, gap: 0 },
  1: { turn: 0.56, z: 0.3, high: 2.3, gap: 0.016 },
  2: { turn: 0.74, z: 0.6, high: 2.25, gap: 0.020 },
  3: { turn: 0.90, z: 1, high: 2.2, gap: 0.026 },
};
const TALL_GAP = [0, 0.052, 0.10, 0.14];            // in tall windows, as shares of the width

export function places(front, { aspect, tall, room, ratios = RATIOS }) {
  const count = ratios.length, half = halfView(tall), whole = 2 * CAMERA * half;   // whole: the window's height at the middle screen
  const slots = ratios.map((_, i) => { const k = ((i - front) % count + count) % count; return k > 3 ? k - count : k; });
  const ratio = k => ratios[slots.indexOf(k)];
  const high = k => (ratio(k) > 1 ? (k ? 1.2 : 2.12) : SLOT[k].high);
  const gap = k => (tall ? TALL_GAP[Math.abs(k)] * 2 * half * aspect : SLOT[k].gap);
  const middle = tall ? 0 : -0.25;

  // Lays the group out at a size. `edge` is how far its outermost corner is from the middle of the window, seen from the camera.
  const lay = size => {
    const x = { 0: middle };
    let edge = 0;
    for (const side of [-1, 1]) {
      let end = 0;
      for (let k = 0; Math.abs(k) <= (side > 0 ? 3 : 2); k += side) {
        const { turn, z } = SLOT[k], width = high(k) * size * ratio(k) / 2;
        const across = width * Math.cos(turn), deep = width * Math.sin(turn);
        if (k) x[k] = (end + gap(k)) * (CAMERA - z * size + deep) + across;
        end = ((k ? x[k] : side * middle) + across) / (CAMERA - z * size - deep);
      }
      edge = Math.max(edge, end);
    }
    return { x, edge };
  };

  let size = room * whole / high(0);
  if (tall) {
    if (ratio(0) > 1) size = Math.min(size, 0.73 * aspect * whole / ratio(0) / high(0));
  } else {
    const widest = half * Math.min(aspect, 2) * 0.965;
    if (lay(size).edge > widest) {
      let small = 0.1;
      for (let i = 0; i < 30; i++) { const m = (small + size) / 2; if (lay(m).edge > widest) size = m; else small = m; }
      size = small;
    }
  }
  const { x } = lay(size);
  return slots.map(k => ({
    slot: k, x: k ? Math.sign(k) * x[k] : middle, z: SLOT[k].z * size, ry: -Math.sign(k) * SLOT[k].turn, h: high(k) * size, near: k ? 0 : 1,
  }));
}

/* How far the camera looks up so that the middle screen's feet stand at `feet` of the window's height. */
const pitchFor = (feet, tall) => Math.atan((FOOT - EYE) / CAMERA) - Math.atan((1 - 2 * feet) * halfView(tall));

/* ---------- Vectors and matrices ---------- */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function perspective(half, aspect, near, far) {
  const k = 1 / (near - far);
  return [1 / half / aspect, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, (far + near) * k, -1, 0, 0, 2 * far * near * k, 0];
}
function lookAt(eye, at) {
  const z = unit(add(eye, at, -1)), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}
function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i];
  return o;
}
const project = (m, p) => {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, w];
};

/* ---------- The mountains: folded noise, made once and kept for the next scene ---------- */
const ACROSS = 430, DEEP = 118;
const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  let f = x - i, g = y - j;
  f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
}
function mountain(x, z) {
  let sum = 0, size = 0.5, step = 0.17, weight = 1;
  for (let i = 0; i < 6; i++) {
    let ridge = 1 - Math.abs(noise(x * step + 17.3, z * step + 5.1) * 2 - 1);
    ridge *= ridge;
    sum += ridge * size * weight;
    weight = Math.min(1, ridge * 1.7); step *= 2.05; size *= 0.52;
  }
  const side = smooth(2.6, 12.5, Math.abs(x)), foot = smooth(SHORE, SHORE - 7.5, z) * 0.92 + smooth(SHORE, SHORE - 1.2, z) * 0.08;
  return sum * (2.1 + 6.7 * side) * foot;
}
const shoreLine = x => 0.05 + 0.34 * smooth(4.2, 10, Math.abs(x)) * (0.6 + noise(x * 0.5, 3.3)) + 0.05 * noise(x * 0.9, 1.7);

const reachOf = aspect => Math.max(halfView(isTall(aspect)) * aspect, halfView(false) * 1.9);   // half the window's width, seen from 1 away
let land = null;
function* growLand(reach) {                         // stops after every row, so that others can go on in between
  if (land && land.reach >= reach) return;
  const n = ACROSS * DEEP, P = new Float32Array((n + ACROSS) * 3), N = new Float32Array((n + ACROSS) * 3), R = new Float32Array(n + ACROSS);
  const index = new Uint32Array((ACROSS - 1) * DEEP * 6);
  for (let j = 0, v = 0; j < DEEP; j++) {
    const s = j / (DEEP - 1), z = SHORE - 40 * Math.pow(s, 1.45), width = (CAMERA - z) * reach * 1.16;
    for (let i = 0; i < ACROSS; i++, v++) {
      const x = (i / (ACROSS - 1) * 2 - 1) * width;
      P.set([x, mountain(x, z) + shoreLine(x) * (1 - smooth(0, 3, SHORE - z)), z], v * 3);
      R[v] = s * 104;
    }
    yield;
  }
  for (let j = 0, v = 0; j < DEEP; j++) {
    for (let i = 0; i < ACROSS; i++, v++) {
      const l = v - (i > 0), r = v + (i < ACROSS - 1), x = P[v * 3], z = P[v * 3 + 2];
      const dx = (P[r * 3 + 1] - P[l * 3 + 1]) / (P[r * 3] - P[l * 3]), dz = (mountain(x, z + 0.18) - mountain(x, z - 0.18)) / 0.36;
      N.set(unit([-dx, 1, -dz]), v * 3);
    }
    yield;
  }
  // One more row at the end: the front edge again, let down through the floor, so that no sky shows under the land.
  for (let i = 0; i < ACROSS; i++) {
    P.set([P[i * 3], -0.05, SHORE], (n + i) * 3);
    N.set(N.subarray(i * 3, i * 3 + 3), (n + i) * 3);
    R[n + i] = -0.4;                                // between two lines
  }
  let k = 0;
  const strip = (a, b) => { for (let i = 0; i < ACROSS - 1; i++, k += 6) index.set([a + i, a + i + 1, b + i, a + i + 1, b + i + 1, b + i], k); };
  for (let j = 0; j < DEEP - 1; j++) strip(j * ACROSS, (j + 1) * ACROSS);
  strip(n, 0);
  land = { reach, P, N, R, index };
}
function landFor(reach) {
  for (const work = growLand(reach); !work.next().done;);
  return land;
}

/* ---------- Shaders. Lit by the blue line; `mouse` and `head` are the two brighter spots that run along it ---------- */
const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
const LAND_V = `in vec3 a,b;in float c;uniform mat4 vp;out vec3 P,N;out float row;void main(){P=a;N=b;row=c;gl_Position=vp*vec4(a,1.);}`;
const LAND_F = `in vec3 P,N;in float row;out vec4 o;uniform vec3 eye;uniform float shore,mouse,head,power;
void main(){
  vec3 n=normalize(N);float f=fwidth(row),l=abs(fract(row)-.5),line=1.-smoothstep(f*.30,f*1.15,l);
  line=mix(line,.30,smoothstep(.35,.95,f));                                  // lines too close to tell apart become a tone
  float fog=exp(-max(length(P-eye)-13.,0.)*.042),q=P.z-shore,L=1./(1.+(q*q*.30+P.y*P.y*.55));
  L*=(.5+1.5*exp(-pow((P.x-mouse)*.26,2.))+2.8*exp(-pow((P.x-head)*.36,2.)))*power;
  float face=max(0.,dot(n,normalize(vec3(0.,.25,1.)))),moon=max(0.,dot(n,normalize(vec3(-.55,.55,.35))));
  vec3 c=vec3(.011,.017,.030)+vec3(.055,.085,.155)*moon*moon*.55+vec3(.10,.25,.95)*L*face*.62;
  c+=mix(vec3(.46,.53,.66),vec3(.72,.83,1.),clamp(L*1.4,0.,1.))*line*(.13+.42*fog*(.35+.65*moon)+min(L,1.6)*.55);
  o=vec4(mix(vec3(.045,.075,.150),c,clamp(fog+.12,0.,1.)),1.);}`;
const FLOOR_V = `in vec3 a;uniform mat4 vp;out vec3 P;void main(){P=a;gl_Position=vp*vec4(a,1.);}`;
const FLOOR_F = `in vec3 P;out vec4 o;uniform vec3 eye,C[6],R[6],U[6];uniform float D[6],t,shore,mouse,head,power,low,soft;
uniform sampler2D ripples,s0,s1,s2,s3,s4,s5;
vec3 mirrored(sampler2D tx,int i,vec3 d){                                    // what a ray from the floor sees of one screen
  if(D[i]<.01)return vec3(0.);
  vec3 n=cross(R[i],U[i]);float k=dot(C[i]-P,n)/dot(d,n);if(k<=0.)return vec3(0.);
  vec3 X=P+d*k-C[i];float a=dot(X,R[i])/dot(R[i],R[i]),b=dot(X,U[i])/dot(U[i],U[i]),h=b*.5+.5,e=.04+.14*clamp(h,0.,1.);
  float m=(1.-smoothstep(1.-e,1.+e,abs(a)))*(1.-smoothstep(1.-e,1.+e,abs(b)));
  return m<=0.?vec3(0.):textureLod(tx,vec2(a,b)*.5+.5,1.6+3.2*h).rgb*m*D[i]*(1.-.72*h);}
void main(){
  vec2 w=texture(ripples,P.xz*vec2(.016,.05)+t*.0035).xy-.5+(texture(ripples,P.xz*vec2(.07,.19)-t*.006).zw-.5)*.6;
  vec3 V=normalize(P-eye),n=normalize(vec3(w.x*.045,1.,w.y*.085)),d=reflect(V,n);
  float shine=.34+.60*pow(1.-max(0.,-V.y),4.);
  vec3 c=vec3(.010,.014,.024)+vec3(.035,.062,.135)*shine*exp(-max(d.y,0.)*5.);
  c+=(mirrored(s0,0,d)+mirrored(s1,1,d)+mirrored(s2,2,d)+mirrored(s3,3,d)+mirrored(s4,4,d)+mirrored(s5,5,d))*shine*.95
    *mix(.45,1.,smoothstep(low,low+soft,gl_FragCoord.y));                     // quiet behind the small print
  float q=P.z-shore,k=(shore-P.z)/min(d.z,-1e-3),y=max(d.y*k,0.),x=P.x+d.x*k;
  float spot=.55+1.3*exp(-pow((x-mouse)*.26,2.))+2.6*exp(-pow((x-head)*.36,2.));
  c+=(vec3(.10,.24,.95)*(.62/(1.+q*q*.55)+.30*exp(-y*1.7))+vec3(.62,.76,1.)*exp(-y*9.)*.55)*spot*power*shine;
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;o=vec4(c,1.);}`;   // a grain of noise against bands
const LINE_V = `in vec3 a,b;in vec2 c;uniform mat4 vp;uniform vec2 size;uniform float width;out float s;out vec3 P;
void main(){vec4 p=vp*vec4(a,1.),q=vp*vec4(b,1.);vec2 d=(q.xy/q.w-p.xy/p.w)*size;d/=max(length(d),1e-6);
  p.xy+=vec2(-d.y,d.x)*c.x*width/size*2.*p.w;s=c.x;P=a;gl_Position=p;}`;
const LINE_F = `in float s;in vec3 P;out vec4 o;uniform vec3 eye;uniform float width,scale,power,mouse,head,glow;
void main(){float d=abs(s)*width/scale,thick=clamp(9./length(P-eye),.22,2.2);
  float hot=exp(-pow((P.x-mouse)*.3,2.))*.55+exp(-pow((P.x-head)*.42,2.))*1.5;
  vec3 core=vec3(.95,.97,1.)*exp(-d*d/(1.5*thick*thick))*1.15+vec3(.42,.6,1.)*(.42+hot*.35)/(1.+pow(d/(3.6*thick),2.));
  vec3 halo=vec3(.10,.24,.95)*exp(-d/(34.*thick))*(.20+hot*.22);
  o=vec4(mix(core,halo,glow)*smoothstep(1.,.5,abs(s))*power,0.);}`;
const SCREEN_V = `in vec2 a;uniform mat4 vp;uniform vec3 C,R,U;uniform float grow;out vec2 uv;
void main(){vec2 k=(a*2.-1.)*grow;uv=k*.5+.5;gl_Position=vp*vec4(C+R*k.x+U*k.y,1.);}`;
const SCREEN_F = `in vec2 uv;out vec4 o;uniform sampler2D tx;uniform vec2 size;uniform float dim,seen,lit,sheen;
void main(){vec2 q=(uv-.5)*size,b=abs(q)-size*.5+.06;float d=length(max(b,0.))+min(max(b.x,b.y),0.)-.06,w=fwidth(d);
  vec3 c=texture(tx,uv).rgb*dim;float s=max(1.-abs((uv.x*.8+uv.y*.35)-sheen)*2.6,0.);c+=vec3(.55,.66,.95)*s*s*.07;
  c=mix(c,vec3(.62,.74,1.)*(.38+lit*.62),smoothstep(-w*2.4,-w*.6,d)*.85);o=vec4(c,1.)*(1.-smoothstep(-w,0.,d))*seen;}`;
const GLOW_F = `in vec2 uv;out vec4 o;uniform sampler2D tx;uniform vec2 size;uniform float amount,high,soft;
void main(){float d=length(max(abs(uv-.5)-.5,0.)*size);vec3 c=textureLod(tx,clamp(uv,.08,.92),6.).rgb;
  vec2 e=smoothstep(vec2(0.),vec2(.18),min(uv+.55,1.55-uv)/2.1);o=vec4(c*exp(-d*2.4)*amount*e.x*e.y*mix(1.,.45,smoothstep(high-soft,high,gl_FragCoord.y)),0.);}`;

/* ---------- The graphics chip ---------- */
// chipOnly: none from a browser that draws in software, a few pictures a second. Later calls get the same one, whatever they ask for.
const contextOf = (canvas, chipOnly = false) => canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: chipOnly });
const PROGRAMS = [[LAND_V, LAND_F], [FLOOR_V, FLOOR_F], [LINE_V, LINE_F], [SCREEN_V, SCREEN_F], [SCREEN_V, GLOW_F]];
const begun = new WeakMap();                        // canvas: its programs, which the chip compiles on its own
function compile(canvas, gl) {
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, HEAD + source); gl.compileShader(s);
    return s;
  };
  if (!begun.has(canvas)) begun.set(canvas, PROGRAMS.map(([vertex, fragment]) => {
    const p = gl.createProgram(), v = shader(gl.VERTEX_SHADER, vertex), f = shader(gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(p, v); gl.attachShader(p, f);
    ['a', 'b', 'c'].forEach((name, i) => gl.bindAttribLocation(p, i, name));
    gl.linkProgram(p);
    return { p, v, f };
  }));
  return begun.get(canvas);
}
function chip(gl) {
  const program = ({ p, v, f }) => {                // waits for the chip if it is not ready
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f)].join(' '));
    // Each value is sent in the form the shader declares, never guessed from its length.
    const uniforms = new Map(), samplers = [];
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name, type } = gl.getActiveUniform(p, i), at = gl.getUniformLocation(p, name), key = name.replace('[0]', '');
      if (type === gl.SAMPLER_2D) samplers.push([key, at]);
      else uniforms.set(key, { [gl.FLOAT]: v => gl.uniform1fv(at, v.length ? v : [v]), [gl.FLOAT_VEC2]: v => gl.uniform2fv(at, v),
        [gl.FLOAT_VEC3]: v => gl.uniform3fv(at, v), [gl.FLOAT_MAT4]: v => gl.uniformMatrix4fv(at, false, v) }[type]);
    }
    return values => {
      gl.useProgram(p);
      uniforms.forEach((send, name) => send(values[name]));
      samplers.forEach(([name, at], slot) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, values[name]); gl.uniform1i(at, slot); });
    };
  };
  const mesh = (attributes, index) => {
    const vao = gl.createVertexArray(), buffers = [];
    const fill = (target, data) => { const b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); };
    gl.bindVertexArray(vao);
    attributes.forEach(([size, data], i) => {
      fill(gl.ARRAY_BUFFER, data);
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 0, 0);
    });
    if (index) fill(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bindVertexArray(null);
    const count = index ? index.length : attributes[0][1].length / attributes[0][0];
    return {
      draw() { gl.bindVertexArray(vao); if (index) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, count); },
      free() { buffers.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); },
    };
  };
  const texture = (width, data, wrap) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, width, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const upload = (t, source) => {                   // a picture or the present frame of a video
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  return { program, mesh, texture, upload };
}

/* The blue line: a ribbon along the shore that always turns its flat side to the camera. */
function ribbon() {
  const at = i => { const x = (i / 130 - 1) * 26; return [x, shoreLine(x) + 0.012, SHORE + 0.02]; }, here = [], ahead = [], side = [];
  for (let i = 0; i <= 260; i++) {
    const p = at(i), q = add(p, unit(add(at(Math.min(260, i + 1)), at(Math.max(0, i - 1)), -1)), 0.05);
    for (const s of [-1, 1]) { here.push(...p); ahead.push(...q); side.push(s, 0); }
  }
  return [[3, new Float32Array(here)], [3, new Float32Array(ahead)], [2, new Float32Array(side)]];
}
/* Random numbers for the ripples, the same ones every time. */
function grains() {
  const d = new Uint8Array(256 * 256 * 4);
  for (let i = 0, s = 7; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s & 255; }
  return d;
}

/* ---------- The scene ----------
   screens: [{ picture: <img>, video: <video> or null, ratio }] in link order, or [] for the landscape alone.
   Null without WebGL 2. resize() comes before the first frame. */
export function createScene(canvas, screens) {
  const gl = contextOf(canvas);
  if (!gl) return null;
  const { program, mesh, texture, upload } = chip(gl);
  const [drawLand, drawFloor, drawLine, drawScreen, drawGlow] = compile(canvas, gl).map(program);
  const ripples = texture(256, grains(), gl.REPEAT), blank = texture(1, new Uint8Array(INK), gl.CLAMP_TO_EDGE);
  const floor = mesh([[3, new Float32Array([-60, 0, SHORE, 60, 0, SHORE, -60, 0, 14, 60, 0, 14])]]);
  const line = mesh(ribbon()), square = mesh([[2, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])]]);
  const ratios = screens.map(s => s.ratio);
  let mountains = null, reach = 0, gone = false, feetNow = null, vp = null;
  const view = { w: 1, h: 1, aspect: 1 };

  const list = screens.map(({ picture, video, ratio }) => {
    const s = { picture, video, ratio, texture: texture(1, new Uint8Array(INK), gl.CLAMP_TO_EDGE), film: null, live: false, shown: 0, source: null, fresh: false, place: null, hover: 0, seen: 1 };
    if (video && video.requestVideoFrameCallback) {
      const next = () => { if (gone) return; s.fresh = true; video.requestVideoFrameCallback(next); };
      video.requestVideoFrameCallback(next);
    }
    return s;
  });

  /* A loop fades in over its picture as soon as it plays and has a frame. In the middle it keeps its last frame when it
     pauses; anywhere else, and without its film, the picture comes back. */
  function refresh(s, dt, inFront) {
    if (!s.source && s.picture.complete && s.picture.naturalWidth) { upload(s.texture, s.picture); s.source = 'picture'; }
    const v = s.video;
    if (!v) return;
    if (!v.paused && v.readyState >= 2) s.live = true;
    else if (!inFront || v.readyState === 0) s.live = false;
    if (s.live && !v.seeking && (v.requestVideoFrameCallback ? s.fresh : !v.paused)) {
      s.film = s.film || texture(1, new Uint8Array(INK), gl.CLAMP_TO_EDGE);
      upload(s.film, v);
      s.fresh = false;
    }
    s.shown = s.film ? lerp(s.shown, s.live ? 1 : 0, 1 - Math.exp(-dt * 9)) : 0;
    if (Math.abs(s.shown - 0.5) > 0.49) s.shown = Math.round(s.shown);
    if (s.source) s.source = s.shown > 0.5 ? 'video' : 'picture';
  }

  function camera(progress, [mx, my], tall) {
    const f = smooth(0, 1, progress), eye = [mx * 0.85 * (1 - f), lerp(EYE + my * 0.16, 4.3, f), lerp(CAMERA, -1.2, f * f * 0.7 + f * 0.3)];
    const at = [mx * 0.22, lerp(EYE + CAMERA * Math.tan(pitchFor(feetNow, tall)), 1.1, f), lerp(0, -14, f)];
    vp = multiply(perspective(halfView(tall), view.aspect, 0.1, 90), lookAt(eye, at));
    return eye;
  }

  /* Moves every screen towards its place, then sets its corners for this frame. */
  function arrange({ t, dt, front, hover, room, mouse: [mx, my] }, tall) {
    const ease = 1 - Math.exp(-dt * 5.5), grown = smooth(0, 2, t);
    const targets = places(front, { aspect: view.aspect, tall, room, ratios });
    list.forEach((s, i) => {
      const target = { ...targets[i], y: FOOT, rx: 0 };
      if (!s.place) s.place = target;
      else {
        if (s.place.slot !== null && Math.abs(target.slot - s.place.slot) > 2) { s.place = target; s.seen = 0; }   // around the back: comes in anew
        for (const k of ['x', 'y', 'z', 'ry', 'rx', 'h', 'near']) s.place[k] = lerp(s.place[k], target[k], ease);
        s.place.slot = target.slot;
      }
      s.seen = lerp(s.seen, 1, ease);
      s.hover = lerp(s.hover, i === hover ? 1 : 0, 1 - Math.exp(-dt * 9));
      const p = s.place, float = Math.sin(t * 0.8 + i * 1.7) * 0.035 * grown;
      const ry = p.ry * (1 - s.hover * 0.25) - mx * 0.06, rx = p.rx - my * 0.02;
      const [a, A, b, B] = [Math.sin(rx), Math.cos(rx), Math.sin(ry), Math.cos(ry)];
      s.w = p.h * s.ratio; s.h = p.h; s.ry = ry;
      s.C = [p.x - mx * 0.10, p.y + p.h / 2 + float + s.hover * 0.06, p.z + s.hover * 0.3];
      s.R = [B * s.w / 2, 0, -b * s.w / 2];
      s.U = [a * b * p.h / 2, A * p.h / 2, a * B * p.h / 2];
      s.dim = lerp(0.84, 1, Math.max(p.near, s.hover * 0.9));
      s.alpha = smooth(0.1, 0.8, s.seen);
      s.depth = project(vp, s.C)[2];
    });
  }

  function paintScreens(mx, high, soft) {
    const order = list.filter(s => s.alpha > 0.01 && s.depth > 0.1).sort((p, q) => q.depth - p.depth);
    gl.disable(gl.DEPTH_TEST);                      // nothing ever stands in front of them, and flat ones may reach below the floor
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
    for (const s of order) {
      const amount = (s.place.near * 0.75 + s.hover * 0.35) * s.alpha;
      if (amount > 0.01) for (const [tx, much] of [[s.texture, 1 - s.shown], [s.film, s.shown]]) {
        if (much) { drawGlow({ vp, C: s.C, R: s.R, U: s.U, grow: 2.1, size: [s.w, s.h], amount: amount * much, high, soft, tx }); square.draw(); }
      }
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const s of order) for (const [tx, much] of [[s.texture, s.shown < 1 ? 1 : 0], [s.film, s.shown]]) {   // the film lies over the picture
      if (!much) continue;
      drawScreen({ vp, C: s.C, R: s.R, U: s.U, grow: 1, size: [s.w, s.h], dim: s.dim, seen: s.alpha * much,
        lit: Math.max(s.place.near * 0.6, s.hover), sheen: 0.55 + mx * 0.7 + s.ry * 0.5, tx });
      square.draw();
    }
  }

  return {
    /* Takes the canvas's size on the page. pixels: how many it may draw at most. */
    resize(pixels) {
      view.w = canvas.clientWidth; view.h = canvas.clientHeight; view.aspect = view.w / view.h;
      const sharp = Math.min(devicePixelRatio, Math.sqrt(pixels / (view.w * view.h)));
      canvas.width = Math.round(view.w * sharp); canvas.height = Math.round(view.h * sharp);
      const need = reachOf(view.aspect);
      if (!mountains || need > reach) {
        const m = landFor(need);
        if (mountains) mountains.free();
        mountains = mesh([[3, m.P], [3, m.N], [1, m.R]], m.index);
        reach = m.reach;
      }
    },

    /* The screens begin in these boxes of the window, facing the camera of the still picture, and ease to their places. */
    start(boxes) {
      const tall = isTall(view.aspect), half = halfView(tall);
      feetNow = tall ? FEET.tall : FEET.wide;
      const up = pitchFor(feetNow, tall), [s, c] = [Math.sin(up), Math.cos(up)];
      list.forEach((screen, i) => {
        const b = boxes[i], h = b.height / view.h * 2 * half * CAMERA;
        const x = ((b.x + b.width / 2) / view.w * 2 - 1) * half * view.aspect * CAMERA, y = (1 - (b.y + b.height / 2) / view.h * 2) * half * CAMERA;
        screen.place = { slot: null, x, y: EYE + y * c + CAMERA * s - h / 2, z: CAMERA + y * s - CAMERA * c, ry: 0, rx: up, h, near: i === REEL ? 1 : 0 };
        screen.seen = 1;
      });
    },

    /* t: seconds since the scene began. dt: seconds since the last frame; 9 puts everything in its place at once.
       quiet: text stands above the first and below the second of these shares of the window's height, so glow and reflections fade there. */
    frame({ t, dt, progress, mouse, front, hover, feet, room, quiet = [-1, 2] }) {
      const tall = isTall(view.aspect), time = t + 2;   // the light begins where the still picture shows it
      feetNow = feetNow === null ? feet : lerp(feetNow, feet, 1 - Math.exp(-dt * 5.5));
      const eye = camera(progress, mouse, tall), power = (1 + 0.06 * Math.sin(time * 2.1)) * (1 - 0.5 * smooth(0, 1, progress));
      if (list.length) arrange({ t, dt, front, hover, room, mouse }, tall);
      list.forEach((s, i) => refresh(s, dt, i === front));

      const light = { vp, eye, shore: SHORE, mouse: mouse[0] * 6.5, head: lerp(-18.7, 18.7, clamp(time % 6.5 / 6.5 * 2.2)), power };
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const [high, low] = quiet.map(share => (1 - share) * canvas.height), soft = canvas.height * 0.06;
      const six = key => Array.from({ length: 6 }, (_, i) => (list[i] ? list[i][key] : [0, 0, 0])).flat();
      drawFloor({ ...light, t: time, low, soft, ripples, C: six('C'), R: six('R'), U: six('U'), D: Array.from({ length: 6 }, (_, i) => (list[i] ? list[i].dim * list[i].alpha : 0)),
        ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['s' + i, list[i] ? (list[i].shown > 0.5 ? list[i].film : list[i].texture) : blank])) });
      floor.draw();
      drawLand(light); mountains.draw();
      gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
      const scale = canvas.height / 900, size = [canvas.width, canvas.height];
      drawLine({ ...light, size, scale, width: 26 * scale, glow: 0 }); line.draw();
      drawLine({ ...light, size, scale, width: 130 * scale, glow: 1 }); line.draw();
      paintScreens(mouse[0], high, soft);
    },

    /* Where the screens are in the window after the last frame, in CSS px. A screen behind the camera has no size. */
    boxes() {
      return list.map(s => {
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => project(vp, add(add(s.C, s.R, i), s.U, j)));
        if (corners.some(c => c[2] < 0.05)) return { x: 0, y: 0, width: 0, height: 0, depth: s.depth, source: s.source };
        const X = corners.map(c => (c[0] * 0.5 + 0.5) * view.w), Y = corners.map(c => (0.5 - c[1] * 0.5) * view.h);
        const x = Math.min(...X), y = Math.min(...Y);
        return { x, y, width: Math.max(...X) - x, height: Math.max(...Y) - y, depth: s.depth, source: s.source };
      });
    },

    /* Gives the graphics chip back. The canvas cannot be used again. */
    dispose() {
      gone = true;
      release(canvas);
    },
  };
}
function release(canvas) {
  const gl = contextOf(canvas), lose = gl && gl.getExtension('WEBGL_lose_context');
  if (lose) lose.loseContext();
}

/* ---------- On the page ---------- */
const nextFrame = () => new Promise(done => requestAnimationFrame(done));

/* What takes long happens before the scene is built, while the page goes on: the chip compiles its programs, the land
   grows a few rows per frame, the pictures are unpacked. False without WebGL 2 on a graphics chip. */
async function prepare(canvas, aspect, pictures) {
  const gl = contextOf(canvas, true);
  if (!gl) return false;
  const programs = compile(canvas, gl), later = gl.getExtension('KHR_parallel_shader_compile');
  let since = performance.now();
  for (const work = growLand(reachOf(aspect)); !work.next().done;) {
    if (performance.now() - since > 6) { await nextFrame(); since = performance.now(); }
  }
  while (later && !programs.every(({ p }) => gl.getProgramParameter(p, later.COMPLETION_STATUS_KHR))) await nextFrame();
  await Promise.all(pictures.map(p => p.decode().catch(() => {})));   // a missing picture leaves its screen dark
  return true;
}

/* Lifts the six linked pictures of the first screen into 3D. The links stay what they are and lie over their screens.
     silent    starts and stops the films without sound: rest(video or null), held
     open      (link, where the focus returns to) opens the player
     keepPlace (change) keeps what the visitor reads in its place while the page gets longer or shorter
     signal    ends the work before the scene stands
     slow      is called when this device cannot do it, after the scene has gone
     back      is called when a lost graphics chip has returned
   Gives the handle that also stands in view.scene, or null. */
export async function mount(view, { silent, open, keepPlace, signal, slow, back }) {
  const root = document.documentElement, hero = view.parentElement, find = s => view.querySelector(s);
  const links = [...view.querySelectorAll('.hero__screens a')], items = links.map(a => a.parentElement);
  const pictures = links.map(a => a.querySelector('.card__poster')), films = links.map(a => a.querySelector('.card__video'));
  const [name, text, foot, play] = ['.hero__name', '.hero__text', '.hero__foot', '.hero__play'].map(find), buttons = foot.firstElementChild;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__canvas';
  canvas.setAttribute('aria-hidden', 'true');

  // Someone who is on the way is not moved: it waits until the page rests, at the top or with the first screen out of view.
  // At rest: 150 ms of drawn frames without a scroll. A frame counts 50 ms at most, because a busy computer also stops in the middle of a glide.
  let rest = Infinity, drawn = performance.now();
  const roll = () => { rest = 0; }, calm = () => rest > 150 && (window.scrollY < 2 || view.getBoundingClientRect().bottom <= 0);
  window.addEventListener('scroll', roll, { passive: true });
  const ready = await prepare(canvas, view.clientWidth / view.clientHeight, pictures);
  while (ready && !signal.aborted && !calm()) await new Promise(done => requestAnimationFrame(now => { rest += Math.min(now - drawn, 50); drawn = now; done(); }));
  window.removeEventListener('scroll', roll);
  if (!ready) return null;
  if (signal.aborted) { release(canvas); return null; }

  const scene = createScene(canvas, links.map((_, i) => ({ picture: pictures[i], video: films[i], ratio: RATIOS[i] })));
  const events = new AbortController(), on = (el, type, act, options) => el.addEventListener(type, act, { ...options, signal: events.signal });
  let width = 0, height = 0, feet = 0, room = 0, quiet = [], pixels = 1300000;
  let front = REEL, hover = -1, turned = -1e9, waiting = 0;
  let t = 0, last = 0, frames = 0, gaps = 0, spent = 0, counted = 0, asked = 0, inView = true, gone = false;
  let progress = 0, shown = 1, mouse = [0, 0], pointer = null;
  const placed = links.map(() => [-9, -9, -9, -9]);

  const scrolled = () => { const b = hero.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - view.clientHeight)); };
  function measure() {
    const top = view.getBoundingClientRect().top, textEnd = text.getBoundingClientRect().bottom - top, row = buttons.getBoundingClientRect();
    ({ feet, room } = stage(textEnd, row.top - top, width, height, isTall(width / height)));
    quiet = [textEnd / height, (row.bottom - top) / height];
    view.style.setProperty('--feet', feet * height + 'px');
  }
  function fit() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    scene.resize(pixels);
    measure();
  }

  function draw(dt) {
    scene.frame({ t, dt, progress, mouse, front, hover, feet, room, quiet });
    frames++;
    scene.boxes().forEach((b, i) => {
      const box = [b.x, b.y, b.width, b.height];
      if (box.every((v, k) => Math.abs(v - placed[i][k]) < 0.5)) return;
      placed[i] = box;
      Object.assign(items[i].style, { transform: `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)`, width: b.width.toFixed(1) + 'px', height: b.height.toFixed(1) + 'px' });
    });
    const flight = smooth(0, 1, progress);
    name.style.transform = `translate3d(${(-mouse[0] * 16).toFixed(2)}px, ${(mouse[1] * 7 + flight * height * 0.42).toFixed(2)}px, 0) scale(${(1 + flight * 0.12).toFixed(4)})`;
    const left = 1 - smooth(0.04, 0.28, scrolled());   // the text goes with the scroll itself, the camera glides after it
    if (left !== shown) [text, foot, play].forEach(el => { el.style.opacity = left; el.style.pointerEvents = left > 0.2 ? '' : 'none'; });
    shown = left;
  }
  // The film in the middle plays while the first screen is there. After a turn it waits until the group has come to rest,
  // or the player has opened (520 ms).
  function film() {
    if (gone || !inView || progress > 0.8) silent.rest(null);
    else if (performance.now() - turned > 600) silent.rest(films[front]);
  }
  function tick(now) {
    asked = requestAnimationFrame(tick);
    if (silent.held) return;                        // nothing moves behind the open player
    const since = last ? now - last : 16.7, gap = Math.min(since, 100), dt = Math.min(gap, 50) / 1000;   // a pause is not a slow device
    last = now;
    t += dt;
    gaps += gap; spent += Math.min(since, 1000); counted++;
    if (counted === 50 || spent > 3000) { handle.feed(gaps / counted); gaps = spent = counted = 0; if (gone) return; }
    const goal = scrolled(), aim = pointer || [Math.sin(t * 0.32) * 0.45, Math.sin(t * 0.21) * 0.3];   // without a mouse it sways a little
    progress = Math.abs(goal - progress) < 0.0005 ? goal : lerp(progress, goal, 1 - Math.exp(-dt * 9));
    mouse = mouse.map((v, k) => lerp(v, aim[k], 1 - Math.exp(-dt * 4.5)));
    draw(dt);
    film();
  }

  function turn(i) {
    i = (i + links.length) % links.length;
    if (waiting || i === front) return;
    front = i;
    turned = performance.now();
    play.textContent = 'Play ' + links[i].dataset.title;
  }

  const handle = {
    get front() { return front; },
    get frames() { return frames; },
    get pixels() { return pixels; },
    turn,
    boxes: scene.boxes,
    /* Ends all easing at once, with the mouse in the middle. */
    settle() { progress = scrolled(); mouse = [0, 0]; draw(9); },
    /* The mean gap between the last 50 frames, or those of the last 3 s, in ms. */
    feed(mean) {
      const next = pace(mean, pixels);
      if (next === pixels) return;
      if (!next) { destroy(); slow(); return; }
      pixels = next;
      scene.resize(pixels);
    },
    destroy,
  };
  function destroy() {
    if (gone) return;
    gone = true;
    events.abort(); watcher.disconnect(); cancelAnimationFrame(asked);
    film();
    keepPlace(() => {
      root.classList.remove('has-scene');
      canvas.remove();
      [name, text, foot, play, ...items].forEach(el => { el.style.cssText = ''; });
      view.style.removeProperty('--feet');
    });
    play.textContent = 'Play ' + links[REEL].dataset.title;
    view.scene = null;
    scene.dispose();
  }

  /* Mouse, finger and keys */
  let grip = null, moved = 0, swiped = false, byKey = false;
  on(window, 'pointermove', e => {
    if (e.pointerType === 'mouse') pointer = [clamp(e.clientX / window.innerWidth * 2 - 1, -1), clamp(1 - e.clientY / window.innerHeight * 2, -1)];
    if (!e.buttons) grip = null;                    // let go outside the window
    if (!grip) return;
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    moved = Math.max(moved, Math.hypot(dx, dy));
    if (!grip.done && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { grip.done = swiped = true; turn(front + (dx < 0 ? 1 : -1)); }
  }, { passive: true });
  on(root, 'pointerleave', () => { pointer = null; });
  on(view, 'pointerdown', e => { moved = 0; swiped = false; grip = e.button === 0 ? { x: e.clientX, y: e.clientY, done: false } : null; });
  on(window, 'pointerdown', e => { if (!e.isPrimary) grip = null; });   // two fingers enlarge the page
  ['pointerup', 'pointercancel'].forEach(type => on(window, type, () => { grip = null; }));
  links.forEach((a, i) => {
    on(a, 'pointerenter', e => { if (e.pointerType === 'mouse') hover = i; });
    on(a, 'pointerleave', () => { if (hover === i) hover = -1; });
  });
  // The page's own click opens the player at once: right for the screen in the middle and for Enter. Any other screen turns there first.
  // Whoever has just turned the group, or pushed a screen further than a finger trembles (a browser allows a tap 15px), meant no click.
  on(view, 'click', e => {
    const i = links.findIndex(a => a.contains(e.target)), pushed = e.detail && (swiped || (i >= 0 && moved >= 16));
    if (!pushed && (i < 0 || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    if (!pushed && !waiting && (i === front || !e.detail)) return;
    e.preventDefault(); e.stopPropagation();
    if (pushed || waiting) return;
    turn(i);
    waiting = setTimeout(() => { waiting = 0; open(links[i], links[i]); }, 520);
  }, { capture: true });
  on(document, 'pointerdown', () => { byKey = false; }, { capture: true });
  on(document, 'keydown', e => {
    if (e.key === 'Tab') byKey = true;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || silent.held || !inView || scrolled() > 0.28 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    turn(front + step);
    if (links.includes(document.activeElement)) links[front].focus({ preventScroll: true });
  });
  on(view, 'focusin', e => {
    if (!byKey) return;
    if (scrolled() > 0.04) window.scrollTo({ top: 0 });
    if (links.includes(e.target)) turn(links.indexOf(e.target));
  });

  on(window, 'resize', () => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;   // only the address bar of a phone came or went
    fit();
    handle.settle();
  });
  on(canvas, 'webglcontextlost', e => {
    e.preventDefault();                             // asks for it back
    destroy();
    canvas.addEventListener('webglcontextrestored', () => { release(canvas); back(); }, { once: true });
  });
  const watcher = new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].isIntersecting;
    film();
    cancelAnimationFrame(asked);
    if (inView) asked = requestAnimationFrame(tick);
  });

  /* The change itself: everything in one step, so that nothing flashes. In tall windows the screens begin where the flat pictures stand. */
  const top = view.getBoundingClientRect(), flat = links.map(a => a.getBoundingClientRect()).map(b => ({ x: b.left - top.left, y: b.top - top.top, width: b.width, height: b.height }));
  keepPlace(() => {
    find('.hero__stage').before(canvas);
    root.classList.add('has-scene');
    fit();
    if (isTall(width / height) && window.scrollY < 2) scene.start(flat);
    progress = scrolled();
    draw(0);
  });
  document.fonts.ready.then(() => { if (!gone) measure(); });
  watcher.observe(view);
  return (view.scene = handle);
}
