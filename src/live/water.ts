/* The background: EMBER's paper and comic dots, now the surface of something liquid. One small shader,
   24 pictures a second, none at all while the window is hidden. It times itself: where a picture takes longer than
   a graphics card needs, it gives up at once and the old still picture stays. */
import { animate, still } from './motion'
const rings: { x: number; y: number; at: number; p: number }[] = []
export function ripple(x: number, y: number, p = 1) { rings.push({ x, y, at: performance.now() / 1000, p }); if (rings.length > 5) rings.shift() }
const VS = 'attribute vec2 q;void main(){gl_Position=vec4(q,0.,1.);}'
const FS = `precision highp float;uniform vec2 R;uniform float K,T,M;uniform vec4 G[5];
float wave(vec2 p){return sin(p.y*.0113+T*.55)*5.+sin(p.x*.0091-T*.42+p.y*.004)*4.+sin((p.x+p.y)*.021+T*.8)*1.6;}
float field(vec2 p){float w=wave(p),a=1.+(p.x-(R.x*.93-p.y*.3)+w)/120.,b=1.+(p.y-(max(R.y*.8,648.)-p.x*.16)+w)/90.,f=mix(a,b,M);
 for(int i=0;i<5;i++){float d=distance(p,G[i].xy)-G[i].z;f+=G[i].w*sin(d*.075)*exp(-d*d/1800.);}return f;}
void main(){vec2 p=vec2(gl_FragCoord.x,R.y*K-gl_FragCoord.y)/K;float c=smoothstep(-.004,.004,field(p)-1.),j0=floor(p.y/7.5);
 if(c<1.)for(int j=-1;j<3;j++){float j1=j0+float(j),o=mod(j1,2.)*7.5;float i0=floor((p.x-o)/15.);for(int i=0;i<2;i++){vec2 q=vec2((i0+float(i))*15.+o,j1*7.5);
  float r=min(max(0.,min(field(q),1.))*9.18,11.25);if(r>.7)c=max(c,clamp((r-distance(p,q))*K+.5,0.,1.));}}
 gl_FragColor=vec4(vec3(c),1.);}`
export interface Water { kind: (m: 'listing' | 'options') => void; stop: () => void }
const forced = import.meta.env.DEV && location.search.includes('gl'), SLOW = 6
export function water(c: HTMLCanvasElement, first: 'listing' | 'options'): Water | null {
  const g = c.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !forced }); if (!g) return null
  const p = g.createProgram()!; for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]] as const) { const h = g.createShader(t)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h) } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(p)); return null }
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'q'); g.vertexAttribPointer(g.getAttribLocation(p, 'q'), 2, g.FLOAT, false, 0, 0)
  const u = (n: string) => g.getUniformLocation(p, n), uR = u('R'), uK = u('K'), uT = u('T'), uM = u('M'), uG = u('G'); let m = first === 'options' ? 1 : 0, to = m, k = 1, wait = 1, lost = false
  const size = () => { k = Math.min(1.5, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * k); c.height = Math.round(c.clientHeight * k); g.viewport(0, 0, c.width, c.height); wait = 1 }
  const o = new ResizeObserver(size); o.observe(c); size(); const onLost = (e: Event) => { e.preventDefault(); lost = true }; c.addEventListener('webglcontextlost', onLost)
  const quit = () => { lost = true; o.disconnect(); c.style.display = 'none'; g.getExtension('WEBGL_lose_context')?.loseContext() }, one = new Uint8Array(4); let tries = 0, cost = 1e9
  const end = animate((dt, now) => {
    if (lost) return false; wait += dt; const busy = m !== to || rings.some(r => now - r.at < 1.6); if (document.hidden || wait < (busy ? 1 / 60 : document.hasFocus() ? 1 / 24 : 1 / 10) - .004) return; m += Math.max(-wait * 2.1, Math.min(wait * 2.1, to - m)); wait = 0
    const a = new Float32Array(20); rings.forEach((r, i) => { const t = now - r.at; a.set([r.x, r.y, t * 330, t < 1.8 ? .34 * r.p * Math.exp(-t * 2.4) * Math.min(1, t * 9) : 0], i * 4) })
    g.uniform2f(uR, c.clientWidth, c.clientHeight); g.uniform1f(uK, k); g.uniform1f(uT, now % 6000); g.uniform1f(uM, m * m * (3 - 2 * m)); g.uniform4fv(uG, a); const t0 = performance.now(); g.drawArrays(g.TRIANGLES, 0, 3)
    // the first pictures are waited for, which shows what they really cost. The best of four counts
    if (tries < 4) { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, one); cost = Math.min(cost, performance.now() - t0); if (++tries === 4 && cost > SLOW && !forced) { quit(); return false } }
  })
  return { kind: x => { to = x === 'options' ? 1 : 0; if (still()) m = to }, stop: () => { end(); if (!lost) quit(); c.removeEventListener('webglcontextlost', onLost) } }
}
