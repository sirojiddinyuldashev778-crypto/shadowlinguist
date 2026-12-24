/* The sky of Ulugh Beg, a proposal: each finished lesson lights one constellation over the madrasa.
   Off by default. It shows only at /?osmon (lessons really finished) or /?osmon=3 (a preview of three).
   To drop the idea, delete this file, its import and the `sky` lines in main.js, and `.osmon` in site.css. */

// Real stars, J2000: right ascension in hours, declination in degrees. `lines` join them by number.
const CONSTELLATIONS = [
  {
    // Cassiopeia
    stars: [[0.153, 59.15], [0.675, 56.54], [0.945, 60.72], [1.43, 60.24], [1.907, 63.67]],
    lines: [[0, 1, 2, 3, 4]],
  },
  {
    // Cygnus
    stars: [[20.69, 45.28], [20.37, 40.26], [19.938, 35.08], [19.512, 27.96], [20.77, 33.97], [19.75, 45.13]],
    lines: [[0, 1, 2, 3], [4, 1, 5]],
  },
  {
    // Ursa Major, the seven bright stars
    stars: [[13.792, 49.31], [13.399, 54.93], [12.9, 55.96], [12.257, 57.03], [11.897, 53.69], [11.031, 56.38], [11.062, 61.75]],
    lines: [[0, 1, 2, 3, 4, 5, 6, 3]],
  },
  {
    // Leo
    stars: [[10.139, 11.97], [10.122, 16.76], [10.333, 19.84], [10.278, 23.42], [9.879, 26.01], [9.764, 23.77], [11.235, 20.52], [11.818, 14.57], [11.237, 15.43]],
    lines: [[5, 4, 3, 2, 1, 0, 8, 7, 6, 2], [6, 8]],
  },
  {
    // Orion
    stars: [[5.919, 7.41], [5.419, 6.35], [5.533, -0.3], [5.604, -1.2], [5.679, -1.94], [5.796, -9.67], [5.242, -8.2]],
    lines: [[0, 1, 2, 3, 4, 0], [4, 5, 6, 2]],
  },
];

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aP; layout(location=1) in vec4 aI; // number, place along the line, brightness, random
uniform vec2 uRes; uniform float uDpr,uTime,uShown,uBig; uniform vec4 uC[5];
out vec3 vC; out float vA;
void main(){
  vec4 c=uC[int(aI.x)]; float star=step(.5,aI.z),on=smoothstep(aI.y-.08,aI.y+.02,c.w*1.1);
  vec2 px=c.xy+aP*c.z; gl_Position=vec4(px.x/uRes.x*2.-1.,1.-px.y/uRes.y*2.,0.,1.);
  float tw=.82+.18*sin(uTime*(1.+aI.w*2.)+aI.w*40.);
  vA=uShown*tw*mix(on*.62,mix(.5,1.25,on),star); vC=mix(vec3(.66,.8,1.),vec3(1.,.86,.58),on);
  gl_PointSize=uDpr*mix(1.7,mix(3.4,8.,on)*aI.z,star)*uBig;
}`,
  FS = `#version 300 es
precision mediump float; in vec3 vC; in float vA; out vec4 o;
void main(){float d=length(gl_PointCoord-.5); o=vec4(vC*vA*(smoothstep(.5,.12,d)*.75+smoothstep(.2,.0,d)*.6),1.);}`;

// The stars of one constellation on a flat picture, 1 wide or 0.62 high at most, east at the left as seen from the ground
function flat({ stars }) {
  const rad = Math.PI / 180,
    ra0 = stars.reduce((a, s) => a + s[0], 0) / stars.length,
    p = stars.map(([ra, dec]) => [-(ra - ra0) * 15 * Math.cos(dec * rad), -dec]),
    [x, y] = [0, 1].map((i) => p.map((q) => q[i])),
    mid = (a) => (Math.min(...a) + Math.max(...a)) / 2,
    span = (a) => Math.max(...a) - Math.min(...a),
    k = Math.min(1 / span(x), 0.62 / span(y));
  return p.map(([a, b]) => [(a - mid(x)) * k, (b - mid(y)) * k]);
}

export function createSky(gl, program) {
  const asked = new URLSearchParams(location.search).get('osmon');
  if (asked === null) return null;
  document.body.classList.add('osmon');
  const data = [];
  CONSTELLATIONS.forEach((c, n) => {
    const at = flat(c),
      total = c.lines.reduce((a, l) => a + l.length - 1, 0);
    let done = 0;
    for (const line of c.lines)
      for (let i = 1; i < line.length; i++, done++) {
        const [a, b] = [at[line[i - 1]], at[line[i]]],
          m = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 60);
        for (let j = 1; j < m; j++) data.push(a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m, n, (done + j / m) / total, 0, Math.random());
      }
    at.forEach(([x, y], i) => data.push(x, y, n, i / at.length, 0.8 + Math.random() * 0.4, Math.random()));
  });
  const { p, u } = program(VS, FS),
    va = gl.createVertexArray(),
    lit = CONSTELLATIONS.map(() => 0),
    place = new Float32Array(CONSTELLATIONS.length * 4);
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
  return {
    draw(o) {
      if (o.shown < 0.01) return;
      const wide = o.W >= 900,
        n = asked === '' ? o.lit : Number(asked);
      lit.forEach((v, i) => {
        // One after another, each drawn from its first star to its last
        const next = i === 0 || lit[i - 1] > 0.6;
        if (o.calm) lit[i] = i < n ? 1 : 0;
        else if (i < n && next && o.shown > 0.9) lit[i] = Math.min(1, v + o.dt / 1.4);
        const a = (i - 2) / 2;
        place.set(
          wide
            ? [o.W * (0.5 + a * 0.4), o.H * (0.135 + 0.05 * a * a), Math.min(o.W * 0.125, o.H * 0.23), lit[i]]
            : [o.W * (0.5 + a * 0.385), 94, o.W * 0.15, lit[i]],
          i * 4,
        );
      });
      gl.useProgram(p);
      gl.bindVertexArray(va);
      gl.uniform2f(u.uRes, o.W, o.H);
      gl.uniform1f(u.uDpr, o.dpr);
      gl.uniform1f(u.uTime, o.calm ? 0 : o.t % 1000);
      gl.uniform1f(u.uShown, o.shown);
      gl.uniform1f(u.uBig, wide ? 1 : 0.75);
      gl.uniform4fv(u['uC[0]'], place);
      gl.drawArrays(gl.POINTS, 0, data.length / 6);
    },
  };
}
