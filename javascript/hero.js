/* DDbyAlfonzo hero: a 3D badge in the headline, a dot field that reacts to the pointer,
   and two rows of project tiles that can be dragged and flung.
   Everything degrades: no WebGL shows the badge picture, reduced motion shows a still page. */
(() => {
  const hero = document.querySelector(".hero");
  if (!hero) return;
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const paused = () => root.classList.contains("still");
  const ptr = { x: -999, y: -999, on: false };
  let seen = true;

  /* ---------- dot field ---------- */
  const field = document.getElementById("dots");
  const ctx = field.getContext("2d");
  const GAP = 22;
  const waves = [];
  let fw = 0, fh = 0;
  const ripple = (x, y, power = 1) => { if (!calm) { waves.push({ x, y, r: 0, power }); if (waves.length > 5) waves.shift(); } };

  function sizeField() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    fw = field.clientWidth; fh = field.clientHeight;
    field.width = fw * d; field.height = fh * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function drawField(t, dt) {
    ctx.clearRect(0, 0, fw, fh);
    for (let i = waves.length - 1; i >= 0; i--) { waves[i].r += dt * 780; if (waves[i].r > 1500) waves.splice(i, 1); }
    const cols = Math.ceil(fw / GAP), rows = Math.ceil(fh / GAP);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = i * GAP + (fw % GAP) / 2, y = j * GAP + 8;
        const nx = (x - fw / 2) / (fw * 0.62), ny = y / fh;
        const fade = clamp(1.15 - nx * nx - ny * ny * 0.95, 0, 1);
        let glow = 0, ox = 0, oy = 0;
        if (ptr.on) {
          const dx = x - ptr.x, dy = y - ptr.y, q = dx * dx + dy * dy;
          if (q < 32400) { const k = 1 - Math.sqrt(q) / 180; glow = k * k; const l = Math.sqrt(q) || 1; ox = (dx / l) * k * 12; oy = (dy / l) * k * 12; }
        }
        for (const w of waves) {
          const dx = x - w.x, dy = y - w.y, l = Math.hypot(dx, dy) || 1, off = Math.abs(l - w.r);
          if (off < 90) { const k = (1 - off / 90) * w.power * Math.max(0, 1 - w.r / 1300); glow = Math.max(glow, k); ox += (dx / l) * k * 16; oy += (dy / l) * k * 16; }
        }
        const a = fade * (0.4 + 0.24 * Math.sin(x * 0.012 + y * 0.017 - t * 1.1)) + glow * 0.85;
        if (a < 0.03) continue;
        const s = 1.9 + glow * 3.2;
        ctx.fillStyle = glow > 0.04 ? `rgba(255,${190 + glow * 20 | 0},${175 - glow * 55 | 0},${a.toFixed(2)})` : `rgba(255,170,158,${a.toFixed(2)})`;
        ctx.fillRect(x + ox - s / 2, y + oy - s / 2, s, s);
      }
    }
  }

  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = e.pointerType === "mouse";
  });
  hero.addEventListener("pointerleave", () => { ptr.on = false; });
  hero.addEventListener("click", (e) => {
    if (e.target.closest("a,button,.reel")) return;
    const r = hero.getBoundingClientRect();
    ripple(e.clientX - r.left, e.clientY - r.top, 0.7);
  });

  /* ---------- project rows ---------- */
  const reels = [...document.querySelectorAll(".reel")].map((el, i) => {
    const track = el.firstElementChild;
    const o = { el, track, dir: i % 2 ? 1 : -1, x: 0, v: 0, half: 0, drag: false, hover: false, focus: false, moved: 0, lx: 0, lt: 0 };
    if (calm) return o;
    el.addEventListener("pointerdown", (e) => { if (e.button) return; o.drag = true; o.moved = 0; o.lx = e.clientX; o.lt = e.timeStamp; o.v = 0; });
    addEventListener("pointermove", (e) => {
      if (!o.drag) return;
      const dx = e.clientX - o.lx, dt = Math.max(8, e.timeStamp - o.lt);
      o.moved += Math.abs(dx); o.x += dx; o.v = o.v * 0.4 + (dx / dt) * 600; o.lx = e.clientX; o.lt = e.timeStamp;
      if (o.moved > 6) el.classList.add("grab");
    });
    const drop = (e) => { if (!o.drag) return; o.drag = false; if (e.timeStamp - o.lt > 90) o.v = 0; o.v = clamp(o.v, -4200, 4200); setTimeout(() => el.classList.remove("grab"), 0); };
    addEventListener("pointerup", drop);
    addEventListener("pointercancel", drop);
    el.addEventListener("click", (e) => { if (o.moved > 6) { e.preventDefault(); e.stopPropagation(); o.moved = 0; } }, true);
    el.addEventListener("dragstart", (e) => e.preventDefault());
    el.addEventListener("pointerenter", (e) => { o.hover = e.pointerType === "mouse"; });
    el.addEventListener("pointerleave", () => { o.hover = false; });
    /* keyboard: stop the row and bring the focused tile to the middle */
    el.addEventListener("focusin", (e) => {
      if (!e.target.matches(":focus-visible")) return;
      o.focus = true; o.v = 0; el.scrollLeft = 0;
      o.x = el.clientWidth / 2 - e.target.offsetLeft - e.target.offsetWidth / 2;
    });
    el.addEventListener("focusout", () => { o.focus = false; });
    return o;
  });
  const sizeReels = () => reels.forEach((o) => { o.half = o.track.scrollWidth / 2; });

  function moveReels(dt) {
    reels.forEach((o) => {
      if (!o.drag) {
        const want = o.hover || o.focus || paused() ? 0 : o.dir * 46;
        o.v += (want - o.v) * (1 - Math.exp(-dt * 2.6));
        o.x += o.v * dt;
      }
      let x = o.x % o.half; if (x > 0) x -= o.half;
      if (o.focus) x = clamp(o.x, -o.half, 0);
      o.track.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${clamp(o.v * -0.0035, -7, 7).toFixed(2)}deg)`;
    });
  }

  /* ---------- badge ---------- */
  const canvas = document.getElementById("badge3d");
  const tap = document.getElementById("badgeTap");
  const spin = { a: calm ? 0 : -Math.PI * 2, v: 0, home: 0 };
  const look = { x: 0, y: 0 };
  let draw = null, burst = () => {};
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = canvas.getBoundingClientRect();
    look.tx = clamp((e.clientX - r.left - r.width / 2) / 500, -1, 1);
    look.ty = clamp((e.clientY - r.top - r.height / 2) / 400, -1, 1);
  });
  tap.addEventListener("pointerenter", () => { if (!calm && Math.abs(spin.v) < 2) spin.v += 7; });
  tap.addEventListener("click", () => {
    if (calm) return;
    spin.home += Math.PI * 2; spin.v += 8; burst();
    const h = hero.getBoundingClientRect(), r = tap.getBoundingClientRect();
    ripple(r.left + r.width / 2 - h.left, r.top + r.height / 2 - h.top, 1);
    reels.forEach((o) => { o.v += o.dir * 1500; });
  });

  /* outline and lettering traced from the original badge artwork */
  // prettier-ignore
  const BADGE = {"letters":[[[[-0.317,-0.554],[-0.313,-0.55,-0.313,-0.521,-0.313,-0.156],[-0.312,0.189,-0.312,0.153,-0.313,0.319],[-0.315,0.449,-0.32,0.461],[-0.332,0.488,-0.364,0.507,-0.385,0.499],[-0.388,0.498,-0.396,0.495,-0.401,0.493],[-0.416,0.488,-0.443,0.472,-0.47,0.451],[-0.472,0.449,-0.479,0.444,-0.484,0.44],[-0.546,0.394,-0.641,0.287,-0.68,0.219],[-0.695,0.194,-0.708,0.168,-0.713,0.155],[-0.715,0.15,-0.718,0.144,-0.719,0.141],[-0.727,0.125,-0.74,0.078,-0.745,0.045],[-0.752,-0.002,-0.74,-0.081,-0.72,-0.128],[-0.717,-0.134,-0.715,-0.14,-0.714,-0.142],[-0.709,-0.157,-0.671,-0.224,-0.657,-0.243],[-0.655,-0.245,-0.647,-0.255,-0.639,-0.265],[-0.632,-0.275,-0.62,-0.29,-0.612,-0.298],[-0.604,-0.307,-0.593,-0.319,-0.588,-0.326],[-0.543,-0.377,-0.466,-0.449,-0.382,-0.518],[-0.337,-0.556,-0.325,-0.563,-0.317,-0.554]],[[-0.467,-0.277],[-0.469,-0.277,-0.474,-0.272,-0.479,-0.267],[-0.483,-0.262,-0.491,-0.253,-0.497,-0.246],[-0.502,-0.24,-0.51,-0.23,-0.514,-0.225],[-0.518,-0.219,-0.526,-0.209,-0.532,-0.202],[-0.537,-0.195,-0.543,-0.188,-0.544,-0.186],[-0.545,-0.183,-0.554,-0.17,-0.559,-0.162],[-0.567,-0.151,-0.586,-0.112,-0.59,-0.102],[-0.59,-0.099,-0.593,-0.093,-0.595,-0.088],[-0.597,-0.083,-0.601,-0.072,-0.603,-0.063],[-0.605,-0.054,-0.608,-0.044,-0.609,-0.041],[-0.621,0.003,-0.61,0.074,-0.582,0.131],[-0.553,0.19,-0.481,0.274,-0.463,0.27],[-0.455,0.267,-0.455,0.272,-0.454,0.068],[-0.454,-0.009,-0.453,-0.117,-0.453,-0.171],[-0.452,-0.271,-0.452,-0.277,-0.456,-0.277],[-0.456,-0.277,-0.458,-0.277,-0.46,-0.278],[-0.462,-0.278,-0.465,-0.278,-0.467,-0.277]]],[[[0.011,-0.774],[0.026,-0.77,0.074,-0.745,0.101,-0.727],[0.108,-0.723,0.118,-0.716,0.123,-0.713],[0.152,-0.694,0.207,-0.654,0.23,-0.634],[0.255,-0.613,0.274,-0.585,0.277,-0.566],[0.278,-0.554,0.28,-0.349,0.28,-0.172],[0.28,-0.046,0.274,-0.035],[0.262,-0.01,0.235,0.017,0.2,0.038],[0.195,0.042,0.189,0.045,0.188,0.046],[0.187,0.047,0.184,0.049,0.181,0.05],[0.166,0.058,0.167,0.067,0.187,0.08],[0.247,0.122,0.272,0.15,0.281,0.184],[0.283,0.192,0.284,0.362,0.283,0.485],[0.282,0.562,0.275,0.577],[0.262,0.604,0.235,0.633,0.197,0.66],[0.192,0.663,0.185,0.668,0.181,0.671],[0.177,0.674,0.173,0.677,0.171,0.678],[0.169,0.679,0.165,0.681,0.162,0.684],[0.159,0.686,0.154,0.689,0.152,0.69],[0.149,0.691,0.145,0.694,0.142,0.696],[0.139,0.698,0.133,0.701,0.129,0.703],[0.114,0.711,0.105,0.716,0.099,0.719],[0.096,0.721,0.091,0.724,0.088,0.725],[0.085,0.726,0.078,0.728,0.074,0.731],[0.069,0.733,0.061,0.736,0.055,0.737],[0.049,0.739,0.042,0.741,0.038,0.743],[0.028,0.747,-0.009,0.748,-0.02,0.743],[-0.024,0.742,-0.034,0.739,-0.042,0.737],[-0.05,0.734,-0.059,0.731,-0.062,0.73],[-0.065,0.728,-0.071,0.726,-0.074,0.725],[-0.088,0.721,-0.145,0.692,-0.158,0.684],[-0.16,0.682,-0.164,0.68,-0.166,0.679],[-0.168,0.678,-0.173,0.675,-0.177,0.672],[-0.203,0.656,-0.216,0.647,-0.221,0.645],[-0.236,0.636,-0.289,0.597,-0.295,0.591],[-0.301,0.585,-0.298,0.575,-0.289,0.568],[-0.275,0.558,-0.254,0.534,-0.25,0.523],[-0.246,0.512,-0.245,0.5,-0.245,0.324],[-0.244,0.157,-0.244,0.093,-0.241,-0.326],[-0.239,-0.565,-0.237,-0.543,-0.264,-0.571],[-0.287,-0.595,-0.287,-0.595,-0.266,-0.611],[-0.254,-0.621,-0.231,-0.639,-0.222,-0.647],[-0.217,-0.652,-0.21,-0.657,-0.207,-0.659],[-0.205,-0.661,-0.195,-0.669,-0.185,-0.676],[-0.175,-0.684,-0.165,-0.691,-0.163,-0.693],[-0.16,-0.695,-0.149,-0.703,-0.14,-0.71],[-0.137,-0.712,-0.132,-0.715,-0.13,-0.716],[-0.128,-0.717,-0.123,-0.72,-0.12,-0.723],[-0.113,-0.727,-0.101,-0.735,-0.085,-0.744],[-0.08,-0.747,-0.074,-0.75,-0.071,-0.751],[-0.068,-0.752,-0.063,-0.755,-0.061,-0.756],[-0.058,-0.758,-0.053,-0.761,-0.049,-0.762],[-0.045,-0.764,-0.039,-0.766,-0.036,-0.768],[-0.025,-0.775,-0.003,-0.778,0.011,-0.774]],[[-0.015,-0.612],[-0.033,-0.606,-0.069,-0.581,-0.078,-0.566],[-0.09,-0.548,-0.09,-0.561,-0.088,-0.38],[-0.088,-0.296,-0.087,-0.185,-0.087,-0.133],[-0.087,-0.027,-0.087,-0.033,-0.079,-0.03],[-0.07,-0.028,-0.002,-0.028,0.012,-0.031],[0.059,-0.039,0.102,-0.069,0.112,-0.099],[0.117,-0.116,0.113,-0.536,0.108,-0.547],[0.1,-0.563,0.064,-0.594,0.043,-0.602],[0.04,-0.603,0.035,-0.606,0.032,-0.608],[0.021,-0.614,-0.003,-0.616,-0.015,-0.612]],[[-0.068,0.13],[-0.082,0.131,-0.083,0.132,-0.085,0.136],[-0.086,0.138,-0.087,0.184,-0.087,0.336],[-0.087,0.533,-0.083,0.541],[-0.049,0.61,0.097,0.585,0.119,0.506],[0.122,0.496,0.123,0.236,0.12,0.222],[0.112,0.181,0.082,0.151,0.033,0.135],[0.019,0.131,-0.038,0.128,-0.068,0.13]]],[[[0.37,-0.538],[0.372,-0.538,0.402,-0.517,0.439,-0.49],[0.453,-0.479,0.466,-0.469,0.468,-0.468],[0.491,-0.451,0.49,-0.454,0.492,-0.381],[0.492,-0.349,0.493,-0.311,0.494,-0.297],[0.494,-0.283,0.495,-0.244,0.495,-0.21],[0.496,-0.132,0.492,-0.14,0.53,-0.139],[0.542,-0.139,0.56,-0.138,0.57,-0.137],[0.602,-0.135,0.604,-0.137,0.595,-0.171],[0.593,-0.179,0.59,-0.194,0.588,-0.205],[0.586,-0.216,0.583,-0.232,0.581,-0.24],[0.58,-0.248,0.577,-0.259,0.576,-0.265],[0.575,-0.271,0.573,-0.281,0.572,-0.286],[0.571,-0.291,0.569,-0.301,0.568,-0.308],[0.567,-0.314,0.565,-0.324,0.563,-0.33],[0.555,-0.359,0.568,-0.362,0.59,-0.335],[0.599,-0.325,0.605,-0.317,0.614,-0.306],[0.63,-0.288,0.669,-0.231,0.682,-0.209],[0.684,-0.206,0.688,-0.198,0.692,-0.193],[0.701,-0.176,0.716,-0.144,0.725,-0.122],[0.728,-0.114,0.731,-0.107,0.732,-0.105],[0.734,-0.099,0.743,-0.067,0.745,-0.055],[0.752,-0.022,0.751,0.045,0.744,0.072],[0.743,0.075,0.74,0.085,0.737,0.095],[0.735,0.105,0.732,0.114,0.731,0.116],[0.73,0.118,0.728,0.124,0.726,0.129],[0.724,0.135,0.721,0.142,0.719,0.147],[0.717,0.151,0.715,0.156,0.714,0.159],[0.713,0.161,0.709,0.171,0.704,0.18],[0.699,0.189,0.693,0.201,0.691,0.205],[0.688,0.21,0.685,0.216,0.682,0.22],[0.68,0.223,0.677,0.228,0.676,0.23],[0.669,0.242,0.652,0.266,0.642,0.278],[0.637,0.285,0.628,0.297,0.623,0.303],[0.619,0.309,0.611,0.319,0.606,0.324],[0.568,0.368,0.557,0.38,0.54,0.398],[0.517,0.421,0.501,0.437,0.483,0.452],[0.477,0.458,0.465,0.468,0.456,0.476],[0.448,0.483,0.437,0.492,0.431,0.497],[0.425,0.501,0.418,0.507,0.414,0.51],[0.396,0.526,0.38,0.515,0.386,0.489],[0.387,0.481,0.387,0.475,0.386,0.431],[0.385,0.384,0.384,0.366,0.381,0.199],[0.378,0.054,0.377,0.025,0.375,-0.009],[0.374,-0.028,0.373,-0.06,0.372,-0.083],[0.371,-0.105,0.37,-0.135,0.37,-0.15],[0.369,-0.165,0.368,-0.202,0.367,-0.233],[0.365,-0.344,0.363,-0.388,0.36,-0.441],[0.356,-0.529,0.356,-0.542,0.367,-0.539],[0.368,-0.539,0.369,-0.538,0.37,-0.538]],[[0.514,-0.006],[0.507,-0.003,0.506,0.004,0.508,0.031],[0.511,0.059,0.513,0.104,0.515,0.166],[0.516,0.199,0.523,0.21,0.536,0.194],[0.558,0.167,0.589,0.112,0.6,0.078],[0.602,0.071,0.605,0.063,0.607,0.06],[0.618,0.033,0.62,-0.002,0.611,-0.005],[0.605,-0.006,0.519,-0.007,0.514,-0.006]]]],"outer":[[0.919,0.0],[0.914,0.064],[0.898,0.126],[0.876,0.186],[0.847,0.243],[0.815,0.297],[0.78,0.347],[0.744,0.395],[0.706,0.441],[0.668,0.485],[0.629,0.528],[0.59,0.569],[0.549,0.61],[0.507,0.649],[0.464,0.688],[0.42,0.727],[0.373,0.765],[0.325,0.803],[0.273,0.842],[0.219,0.88],[0.162,0.918],[0.1,0.953],[0.034,0.978],[-0.034,0.978],[-0.1,0.953],[-0.162,0.918],[-0.219,0.88],[-0.273,0.842],[-0.325,0.803],[-0.373,0.765],[-0.42,0.727],[-0.464,0.688],[-0.507,0.649],[-0.549,0.61],[-0.59,0.569],[-0.629,0.528],[-0.668,0.485],[-0.706,0.441],[-0.744,0.395],[-0.78,0.347],[-0.815,0.297],[-0.847,0.243],[-0.876,0.186],[-0.898,0.126],[-0.914,0.064],[-0.919,0.0],[-0.914,-0.064],[-0.898,-0.126],[-0.876,-0.186],[-0.847,-0.243],[-0.815,-0.297],[-0.78,-0.347],[-0.744,-0.395],[-0.706,-0.441],[-0.668,-0.485],[-0.629,-0.528],[-0.59,-0.569],[-0.549,-0.61],[-0.507,-0.649],[-0.464,-0.688],[-0.42,-0.727],[-0.373,-0.765],[-0.325,-0.803],[-0.273,-0.842],[-0.219,-0.88],[-0.162,-0.918],[-0.1,-0.953],[-0.034,-0.978],[0.034,-0.978],[0.1,-0.953],[0.162,-0.918],[0.219,-0.88],[0.273,-0.842],[0.325,-0.803],[0.373,-0.765],[0.42,-0.727],[0.464,-0.688],[0.507,-0.649],[0.549,-0.61],[0.59,-0.569],[0.629,-0.528],[0.668,-0.485],[0.706,-0.441],[0.744,-0.395],[0.78,-0.347],[0.815,-0.297],[0.847,-0.243],[0.876,-0.186],[0.898,-0.126],[0.914,-0.064]],"inner":[[0.841,0.0],[0.835,0.058],[0.821,0.115],[0.799,0.17],[0.773,0.222],[0.743,0.27],[0.71,0.316],[0.677,0.36],[0.643,0.402],[0.608,0.442],[0.572,0.48],[0.536,0.518],[0.499,0.555],[0.461,0.591],[0.422,0.626],[0.382,0.662],[0.34,0.697],[0.296,0.732],[0.249,0.768],[0.2,0.803],[0.148,0.838],[0.092,0.872],[0.031,0.898],[-0.031,0.898],[-0.092,0.872],[-0.148,0.838],[-0.2,0.803],[-0.249,0.768],[-0.296,0.732],[-0.34,0.697],[-0.382,0.662],[-0.422,0.626],[-0.461,0.591],[-0.499,0.555],[-0.536,0.518],[-0.572,0.48],[-0.608,0.442],[-0.643,0.402],[-0.677,0.36],[-0.71,0.316],[-0.743,0.27],[-0.773,0.222],[-0.799,0.17],[-0.821,0.115],[-0.835,0.058],[-0.841,0.0],[-0.835,-0.058],[-0.821,-0.115],[-0.799,-0.17],[-0.773,-0.222],[-0.743,-0.27],[-0.71,-0.316],[-0.677,-0.36],[-0.643,-0.402],[-0.608,-0.442],[-0.572,-0.48],[-0.536,-0.518],[-0.499,-0.555],[-0.461,-0.591],[-0.422,-0.626],[-0.382,-0.662],[-0.34,-0.697],[-0.296,-0.732],[-0.249,-0.768],[-0.2,-0.803],[-0.148,-0.838],[-0.092,-0.872],[-0.031,-0.898],[0.031,-0.898],[0.092,-0.872],[0.148,-0.838],[0.2,-0.803],[0.249,-0.768],[0.296,-0.732],[0.34,-0.697],[0.382,-0.662],[0.422,-0.626],[0.461,-0.591],[0.499,-0.555],[0.536,-0.518],[0.572,-0.48],[0.608,-0.442],[0.643,-0.402],[0.677,-0.36],[0.71,-0.316],[0.743,-0.27],[0.773,-0.222],[0.799,-0.17],[0.821,-0.115],[0.835,-0.058]]};

  function buildBadge() {
    const T = window.THREE;
    let gl;
    try { gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return; }
    gl.setPixelRatio(Math.min((devicePixelRatio || 1) * 1.25, 2.5));
    gl.outputEncoding = T.sRGBEncoding;
    gl.toneMapping = T.ACESFilmicToneMapping;
    gl.toneMappingExposure = 0.95;
    const scene = new T.Scene();
    /* the canvas is three badges tall, leaving room for the confetti */
    const cam = new T.PerspectiveCamera(28, 1, 0.1, 40);
    cam.position.z = 12.2;

    /* a small photo studio for the metal to reflect */
    const room = new T.Scene();
    room.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.MeshBasicMaterial({ color: 0x1a0705, side: T.BackSide })));
    const lamp = (x, y, z, w, h, c, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    lamp(-5, 5, 5, 5, 3, 0xfff0d8, 6);
    lamp(6, 2, 4, 1.4, 7, 0xffe2b8, 7);
    lamp(-7, -1, 2, 1.2, 6, 0xffc98a, 4);
    lamp(0, 8, 0, 8, 3, 0xffffff, 4);
    lamp(1, -7, 4, 7, 2, 0xff5a3c, 2.5);
    lamp(0, 5, 8, 8, 2.2, 0xffd9a0, 1.1);
    scene.environment = new T.PMREMGenerator(gl).fromScene(room, 0.03).texture;

    const gold = new T.MeshStandardMaterial({ color: 0xf0a93c, metalness: 1, roughness: 0.3 });
    const enamel = new T.MeshPhysicalMaterial({ color: 0x6e0201, metalness: 0, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.15, envMapIntensity: 0.25 });
    const badge = new T.Group();
    scene.add(badge);

    const loop = (pts, C = T.Shape) => new C(pts.map((p) => new T.Vector2(p[0], p[1])));
    const curve = (q, C) => {
      const s = new C(); s.moveTo(...q[0]);
      q.slice(1).forEach((g) => { if (g.length === 6) s.bezierCurveTo(...g); else { s.lineTo(g[0], g[1]); s.lineTo(g[2], g[3]); } });
      return s;
    };
    const ext = (shape, depth, bevel, mat, z) => {
      const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 4, curveSegments: 10 });
      const m = new T.Mesh(g, mat); m.position.z = z; badge.add(m); return m;
    };
    const rim = loop(BADGE.outer);
    rim.holes.push(loop(BADGE.inner, T.Path));
    ext(rim, 0.2, 0.045, gold, -0.1);
    ext(loop(BADGE.inner.map((p) => [p[0] * 1.02, p[1] * 1.02])), 0.12, 0.01, enamel, -0.06);
    /* lettering on both faces, so a spin always lands on the logo */
    BADGE.letters.forEach(([o, ...holes]) => {
      const s = curve(o, T.Shape);
      s.holes = holes.map((h) => curve(h, T.Path));
      const a = ext(s, 0.05, 0.022, gold, 0.07);
      const back = a.clone(); back.rotation.y = Math.PI; back.position.z = -0.07; badge.add(back);
    });
    const key = new T.PointLight(0xffe6c4, 0.75); scene.add(key);
    scene.add(new T.AmbientLight(0xffe2c4, 0.35));

    /* gold confetti */
    const bits = new T.InstancedMesh(new T.OctahedronGeometry(0.085, 0), gold, 60);
    bits.frustumCulled = false; bits.visible = false; scene.add(bits);
    const P = [], dummy = new T.Object3D();
    burst = () => {
      P.length = 0;
      for (let i = 0; i < 60; i++) {
        const a = Math.random() * 6.283, s = 1.6 + Math.random() * 3.2;
        P.push({ x: Math.cos(a) * 0.6, y: Math.sin(a) * 0.6, z: 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1.6, r: Math.random() * 6, l: 1 });
      }
      bits.visible = true;
    };

    let size = 0;
    draw = (dt, t) => {
      const s = canvas.clientWidth;
      if (s !== size) { size = s; gl.setSize(s, s, false); }
      badge.rotation.y = spin.a + look.x * 0.6 + (calm ? 0 : Math.sin(t * 0.8) * 0.2);
      badge.rotation.x = look.y * 0.4 + (calm ? 0 : Math.sin(t * 0.95) * 0.06);
      key.position.set(look.x * 4 + 0.6, -look.y * 4 + 1, 4);
      if (bits.visible) {
        let alive = false;
        P.forEach((p, i) => {
          p.vy -= 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 7; p.l -= dt * 0.9;
          if (p.l > 0) alive = true;
          dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r, p.r * 0.7, 0); dummy.scale.setScalar(clamp(p.l * 2, 0.001, 1));
          dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix);
        });
        bits.instanceMatrix.needsUpdate = true; bits.visible = alive;
      }
      gl.render(scene, cam);
    };
    draw(0, 0);
    hero.classList.add("live");
  }

  /* ---------- one loop for all three ---------- */
  let last = 0;
  function tick(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    if (seen && !document.hidden) {
      look.x += ((look.tx || 0) - look.x) * (1 - Math.exp(-dt * 6));
      look.y += ((look.ty || 0) - look.y) * (1 - Math.exp(-dt * 6));
      /* spin freely while fast, then settle facing forward */
      const near = Math.round((spin.a - spin.home) / Math.PI) * Math.PI + spin.home;
      spin.v += ((Math.abs(spin.v) > 9 ? 0 : near - spin.a) * 24 - spin.v * 2.6) * dt;
      spin.a += spin.v * dt;
      if (!paused()) drawField(now / 1000, dt);
      moveReels(dt);
      if (draw) draw(dt, now / 1000);
    }
    requestAnimationFrame(tick);
  }

  const resize = () => { sizeField(); sizeReels(); if (calm) drawField(0, 0); };
  resize();
  addEventListener("resize", resize);
  addEventListener("load", sizeReels);
  if ("IntersectionObserver" in window) new IntersectionObserver((es) => { seen = es[0].isIntersecting; }).observe(hero);
  if (!calm) requestAnimationFrame(tick);

  const s = document.createElement("script");
  s.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  s.onload = buildBadge;
  document.head.append(s);
})();
