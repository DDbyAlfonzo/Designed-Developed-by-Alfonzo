/* DDbyAlfonzo project showcase: the hero stays pinned while you scroll.
   The badge lifts out of the headline, grows, breaks into diamonds, and the diamonds rebuild as a phone or laptop
   showing each project. Everything is driven by scroll position, so it runs backwards too.
   Without WebGL the same steps show flat framed screens instead. */
(() => {
  const flow = document.getElementById("flow");
  if (!flow) return;
  const hero = flow.querySelector(".hero"), show = document.getElementById("show"), canvas = document.getElementById("showGL");
  const steps = [...show.querySelectorAll(".step")], pills = [...show.querySelectorAll(".pill")], chips = [...show.querySelectorAll(".chips")], flats = [...show.querySelectorAll(".flat")];
  const copy = hero.querySelector(".hero-copy"), slot = hero.querySelector(".bdg"), work = document.getElementById("work");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const N = steps.length, IN = 1.1, STEP = 0.95, OUT = 0.6; /* lengths in screens */
  const state = { x: 0, y: 0, h: 0, sx: 0, sy: 0, sh: 1, lift: 0 };
  let W = 0, H = 0, tall = false, step = -1, shown = null;

  const SIZE = { phone: [4.5, 7.6], desk: [9.7, 6.9], both: [10.5, 7.3] }; /* room each device needs, in its own units */

  function size() {
    W = hero.clientWidth; H = hero.clientHeight; tall = matchMedia("(max-width:760px),(max-aspect-ratio:95/100)").matches;
    flow.style.height = `${(1 + IN + STEP * N + OUT) * H}px`;
    work.style.top = `${(IN + 0.06) * H}px`; work.style.height = `${STEP * N * H}px`;
    /* the free space for a device, measured so it can never touch the heading, the text or the step numbers */
    const o = hero.getBoundingClientRect(), txt = show.querySelector(".show-txt").getBoundingClientRect(), head = show.querySelector("h2").getBoundingClientRect(), bar = document.querySelector(".dock");
    const x0 = tall ? 14 : txt.right - o.left + 26, x1 = W - (tall ? 14 : 36);
    const y0 = tall ? head.bottom - o.top + 14 : 84, y1 = tall ? txt.top - o.top - 16 : H - (bar ? bar.offsetHeight : 58) - 34;
    state.x = (x0 + x1) / 2; state.y = (y0 + y1) / 2;
    state.fit = (w, h) => Math.max(0.05, Math.min((x1 - x0) / w, (y1 - y0) / h)) * (10 / H); /* scale for something w by h units */
    state.h = Math.min((y1 - y0) * 0.94, (x1 - x0) * 0.94, H * 0.6);
    show.style.setProperty("--dx", `${state.x}px`); show.style.setProperty("--dy", `${state.y}px`);
    /* labels are placed in the device's own units, so they keep their distance at every size */
    chips.forEach((el) => el.style.setProperty("--u", `${(Math.min(state.fit(...SIZE[el.dataset.kind]), 1.08) * H) / 100}px`));
  }

  function setStep(i) {
    if (i === step) return;
    step = i;
    [steps, chips, flats].forEach((list) => list.forEach((el, k) => el.classList.toggle("on", k === i)));
    pills.forEach((el, k) => { el.classList.toggle("on", k === i); if (k === i) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current"); });
  }
  pills.forEach((el, i) => el.addEventListener("click", () => {
    const top = flow.getBoundingClientRect().top + scrollY + (IN + STEP * (i + 0.3)) * H;
    scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  }));

  /* ---------- 3D ---------- */
  let render = null;
  const src = (f) => (window.DBA_INLINE && window.DBA_INLINE[f]) || f;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { look.tx = e.clientX / innerWidth - 0.5; look.ty = e.clientY / innerHeight - 0.5; } });

  const SCENES = [
    { phone: "fnb-phone" },
    { desk: "discovery-desktop", phone: "discovery-phone" },
    { phone: "capitec-phone" },
    { desk: "huawei-desktop" },
    { desk: "absa-desktop" },
    { desk: "vikela-desktop" },
  ];

  function build() {
    const T = window.THREE;
    let gl;
    try { gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: "high-performance" }); } catch { return; }
    gl.setClearColor(0, 0);
    const dpr = () => Math.min(devicePixelRatio || 1, 1.6);
    const cam = new T.PerspectiveCamera(28, 1, 1, 60);
    const D = 5 / Math.tan((14 * Math.PI) / 180); /* the view is ten units tall */
    cam.position.z = D;

    /* studio light for the metal */
    const room = new T.Scene();
    room.add(new T.Mesh(new T.SphereGeometry(12, 24, 16), new T.MeshBasicMaterial({ color: 0x140806, side: T.BackSide })));
    [[-6, 4, 5, 3, 7, 0xffffff, 3.2], [7, 2, 3, 1.4, 9, 0xffd9b0, 4], [0, 9, 1, 9, 3, 0xffffff, 2.4], [2, -8, 3, 8, 2, 0xff3b22, 2.2]].forEach(([x, y, z, w, h, c, k]) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    });
    const env = new T.PMREMGenerator(gl).fromScene(room, 0.03).texture;
    const metal = new T.MeshStandardMaterial({ color: 0x8b8582, metalness: 1, roughness: 0.3, envMap: env });
    const glassy = new T.MeshStandardMaterial({ color: 0x050505, metalness: 0.4, roughness: 0.35, envMap: env });

    const rounded = (w, h, r) => {
      const s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    };
    const slab = (w, h, r, d, mat, bevel = 0.05) => {
      const g = new T.ExtrudeGeometry(rounded(w - bevel * 2, h - bevel * 2, r), { depth: d, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
      g.translate(0, 0, -d / 2);
      return new T.Mesh(g, mat);
    };
    const face = (w, h, r, mat, z) => {
      const g = new T.ShapeGeometry(rounded(w, h, r), 14), p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
      const m = new T.Mesh(g, mat); m.position.z = z; return m;
    };
    const loader = new T.TextureLoader();
    const screenMat = (name) => {
      const t = loader.load(src(`img/show/${name}.webp`));
      t.encoding = T.sRGBEncoding; t.anisotropy = 8;
      return new T.MeshBasicMaterial({ map: t });
    };
    const glare = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 256, 256);
      g.addColorStop(0, "rgba(255,255,255,.2)"); g.addColorStop(0.34, "rgba(255,255,255,.05)"); g.addColorStop(0.345, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
    })();

    function phone(name) {
      const g = new T.Group(), w = 3.05, h = 6.5;
      g.add(slab(w, h, 0.46, 0.2, metal, 0.07), face(w - 0.09, h - 0.09, 0.46, glassy, 0.173), face(w - 0.25, h - 0.25, 0.39, screenMat(name), 0.18), face(w - 0.25, h - 0.25, 0.39, glare, 0.19));
      const isl = face(0.84, 0.23, 0.114, new T.MeshBasicMaterial({ color: 0 }), 0.2); isl.position.y = h / 2 - 0.36; g.add(isl);
      [1.35, 0.6].forEach((y) => { const b = new T.Mesh(new T.BoxGeometry(0.05, 0.5, 0.09), metal); b.position.set(-w / 2 - 0.01, y, 0); g.add(b); });
      const p = new T.Mesh(new T.BoxGeometry(0.05, 0.8, 0.09), metal); p.position.set(w / 2 + 0.01, 0.95, 0); g.add(p);
      return g;
    }
    const keys = (() => {
      const c = document.createElement("canvas"); c.width = 1024; c.height = 640;
      const x = c.getContext("2d"); x.fillStyle = "#4a4442"; x.fillRect(0, 0, 1024, 640);
      x.fillStyle = "#1a1615"; x.fillRect(90, 40, 844, 330);
      x.fillStyle = "#2b2625"; for (let r = 0; r < 5; r++) for (let k = 0; k < 14; k++) x.fillRect(100 + k * 59.4, 50 + r * 63, 52, 55);
      x.fillStyle = "#57504e"; x.fillRect(330, 400, 364, 210);
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
    })();
    function laptop(name) {
      const g = new T.Group(), w = 7.6, h = 4.86, lid = new T.Group();
      lid.add(slab(w, h, 0.22, 0.05, metal, 0.035), face(w - 0.07, h - 0.07, 0.2, glassy, 0.062), face(w - 0.3, (w - 0.3) / 1.6, 0.1, screenMat(name), 0.07), face(w - 0.3, (w - 0.3) / 1.6, 0.1, glare, 0.08));
      lid.position.y = h / 2; const hinge = new T.Group(); hinge.add(lid); hinge.rotation.x = -0.2;
      const base = new T.Group(); base.add(slab(w, 4.2, 0.24, 0.1, metal, 0.04), face(w - 0.12, 4.08, 0.2, new T.MeshBasicMaterial({ map: keys }), 0.1));
      base.rotation.x = -Math.PI / 2; base.position.set(0, -0.06, 2.1);
      g.add(hinge, base); hinge.position.y = 0; g.children.forEach((c) => { c.position.y -= 2.1; });
      return g;
    }

    /* the same badge as the headline, lit the same way */
    function badge(sc) {
      sc.environment = window.DBA.studio(T, gl);
      sc.add(new T.AmbientLight(0xffe2c4, 0.35));
      const key = new T.PointLight(0xffe6c4, 0.75); key.position.set(4, 5, D); sc.add(key);
      return window.DBA.makeBadge(T);
    }

    const scenes = [{ badge: true }, ...SCENES].map((d) => {
      const sc = new T.Scene(), rig = new T.Group(); sc.add(rig);
      if (d.badge) { rig.add(badge(sc)); return { sc, rig, kind: "badge" }; }
      if (d.desk) {
        const l = laptop(d.desk); rig.add(l);
        if (d.phone) {
          /* the base ends at z 4.2; the phone stands in front of it, on the same surface */
          const p = phone(d.phone), k = 0.47; p.scale.setScalar(k); p.position.set(3.5, -2.26 + 3.25 * k, 4.75); p.rotation.y = -0.1; rig.add(p);
        }
        return { sc, rig, kind: d.phone ? "both" : "desk" };
      }
      rig.add(phone(d.phone)); return { sc, rig, kind: "phone" };
    });

    /* two pictures and a dissolve between them. Each cell shrinks to a diamond, drifts, and the next picture grows back out */
    const opts = { format: T.RGBAFormat, encoding: T.sRGBEncoding };
    const target = () => (gl.capabilities.isWebGL2 ? new T.WebGLMultisampleRenderTarget(4, 4, opts) : new T.WebGLRenderTarget(4, 4, opts));
    const A = target(), B = target();
    const mix = new T.ShaderMaterial({
      uniforms: { a: { value: A.texture }, b: { value: B.texture }, t: { value: 0 }, res: { value: new T.Vector2() }, cell: { value: 14 }, mid: { value: new T.Vector2() } },
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `
        uniform sampler2D a,b;uniform float t,cell;uniform vec2 res,mid;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        vec4 pass(sampler2D s,vec2 px,float k,float way){
          if(k<=0.)return texture2D(s,px/res);
          vec2 id=floor(px/cell),c=(id+.5)*cell;
          float n=hash(id),far=length((c-mid)/res.y);
          float th=clamp(.55*n+.45*clamp(far*1.5,0.,1.),0.,1.)*.62;
          float q=smoothstep(th,th+.38,k);
          if(q<=.002)return texture2D(s,px/res);
          vec2 drift=vec2(n-.5,hash(id+7.)-.2)*q*q*cell*6.*way;
          vec4 col=texture2D(s,(c-drift)/res);
          vec2 d=abs(px-c)/cell;
          float r=(1.-q)*1.05,m=1.-smoothstep(r-.09,r,d.x+d.y);
          float lum=dot(col.rgb,vec3(.3,.59,.11));
          vec3 ember=mix(vec3(.82,.14,.11),vec3(.95,.79,.51),lum);
          col.rgb=mix(col.rgb,ember*col.a,smoothstep(.15,.7,q)*.8);
          return col*m;
        }
        void main(){
          vec2 px=gl_FragCoord.xy;
          vec4 o=t<1.?pass(a,px,clamp(t*1.3,0.,1.),1.):vec4(0.);
          vec4 i=t>0.?pass(b,px,1.-clamp(t*1.3-.3,0.,1.),-1.):vec4(0.);
          if(t<=0.)i=vec4(0.);
          gl_FragColor=i+o*(1.-i.a);
        }`,
      depthTest: false, depthWrite: false, blending: T.NoBlending,
    });
    const quad = new T.Scene(), flat = new T.Camera(); quad.add(new T.Mesh(new T.PlaneGeometry(2, 2), mix));

    let cw = 0, ch = 0, cd = 0;
    function fit() {
      const d = dpr();
      if (cw === W && ch === H && cd === d) return;
      cw = W; ch = H; cd = d;
      gl.setPixelRatio(d); gl.setSize(W, H, false);
      A.setSize(W * d, H * d); B.setSize(W * d, H * d);
      cam.aspect = W / H; cam.updateProjectionMatrix();
      mix.uniforms.res.value.set(W * d, H * d); mix.uniforms.cell.value = Math.round((tall ? 9 : 12) * d);
      mix.uniforms.mid.value.set(state.x * d, (H - state.y) * d);
    }

    /* pose: a slow turn as you scroll through a step, plus a little lean towards the pointer */
    function pose(s, local, now) {
      const u = 10 / H, x = (state.x - W / 2) * u, y = (H / 2 - state.y) * u, r = s.rig, turn = calm ? 0 : local, sway = calm ? 0 : Math.sin(now * 0.7) * 0.05;
      r.position.set(x, y + (calm ? 0 : Math.sin(now * 0.9) * 0.05), 0);
      if (s.kind === "badge") {
        /* from its place in the headline to the middle of the stage, with one full turn on the way */
        const e = calm ? 1 : state.lift, sx = (state.sx - W / 2) * u, sy = (H / 2 - state.sy) * u;
        r.position.set(sx + (x - sx) * e, sy + (y - sy) * e - Math.sin(e * Math.PI) * 0.5, 0);
        r.scale.setScalar(((state.sh + (state.h - state.sh) * e) * u) / 2);
        r.rotation.set(window.DBA.rx * (1 - e) + 0.08 * e, window.DBA.ry * (1 - e) + Math.PI * 2 * e - 0.3 * e, 0);
        return;
      }
      if (s.kind === "phone") {
        r.scale.setScalar(Math.min(state.fit(...SIZE.phone), 1.06));
        r.rotation.set(0.12 + look.y * 0.16, -0.5 + turn * 0.3 + look.x * 0.3 + sway, -0.12 + turn * 0.05);
      } else {
        const both = s.kind === "both", k = Math.min(both ? state.fit(...SIZE.both) : state.fit(...SIZE.desk), 1.12);
        r.scale.setScalar(k);
        r.position.x += (both ? 0.1 : 0.45) * k; r.position.y += (both ? 0.45 : 0.1) * k;
        r.rotation.set(0.14 + look.y * 0.1, -0.4 + turn * 0.26 + look.x * 0.22 + sway * 0.6, 0.015);
      }
    }

    render = (i, t, local, now) => {
      fit();
      const a = scenes[i], b = scenes[Math.min(i + 1, scenes.length - 1)];
      pose(a, local, now);
      gl.setRenderTarget(A); gl.clear(); gl.render(a.sc, cam);
      if (t > 0) { pose(b, local - 1, now); gl.setRenderTarget(B); gl.clear(); gl.render(b.sc, cam); }
      gl.setRenderTarget(null);
      mix.uniforms.t.value = t;
      gl.render(quad, flat);
    };
    /* compile and upload while nobody is looking, so the first scroll doesn't stutter */
    fit(); scenes.forEach((s, i) => { if (i < scenes.length - 1) render(i, 0.5, 0.5, 0); });
    show.classList.add("gl");
    canvas.addEventListener("webglcontextlost", () => { render = null; show.classList.remove("gl"); });
  }

  /* ---------- scroll ---------- */
  function frame(ms) {
    requestAnimationFrame(frame);
    const r = flow.getBoundingClientRect();
    if (r.bottom < 0 || document.hidden) return;
    const p = -r.top / H;
    look.x += (look.tx - look.x) * 0.06; look.y += (look.ty - look.y) * 0.06;

    const g = clamp(p / IN), q = (p - IN) / STEP;
    state.lift = smooth(0.01, 0.54, g);
    if (g === 0) {
      const b = slot.getBoundingClientRect(), o = hero.getBoundingClientRect();
      state.sx = b.left - o.left + b.width / 2; state.sy = b.top - o.top + b.height / 2; state.sh = parseFloat(getComputedStyle(slot).fontSize) * 1.282;
    }
    const fade = smooth(0.05, 0.36, g);
    copy.style.opacity = (1 - fade).toFixed(3);
    copy.style.transform = fade ? `translateY(${(-fade * 60).toFixed(1)}px)` : "";
    copy.style.filter = fade > 0 && fade < 1 && !calm ? `blur(${(fade * 8).toFixed(1)}px)` : "";
    const on = g > 0.36;
    if (on !== shown) { shown = on; show.classList.toggle("on", on); copy.inert = on; show.inert = !on; hero.classList.toggle("past", on); }

    /* the big badge takes over from the one in the headline as soon as you scroll */
    const swap = render && g > 0 && (!calm || g > 0.36) ? 1 : 0;
    canvas.style.opacity = swap; hero.classList.toggle("lift", !!swap);

    let i = 0, t = 0, local = 0;
    if (q < 0) { t = smooth(0.6, 1, g); local = clamp((g - 0.58) / 0.42); if (t >= 1) { i = 1; t = 0; local = 0; } }
    else { const k = clamp(q, 0, N - 0.0001); i = Math.floor(k) + 1; local = k - Math.floor(k); t = i < N ? smooth(0.66, 1, local) : 0; }
    if (calm) t = t > 0.5 ? 1 : 0;
    const now = i - 1 + (t > 0.5 ? 1 : 0);
    if (g > 0.66 || q >= 0) setStep(clamp(q < 0 ? 0 : now, 0, N - 1)); else setStep(-1);
    pills.forEach((el, k) => el.style.setProperty("--p", k === step ? clamp(q - k).toFixed(3) : k < step ? 1 : 0));
    show.style.setProperty("--chip", (1 - Math.max(smooth(0, 0.3, t) * (t < 0.5 ? 1 : 0), t >= 0.5 ? 1 - smooth(0.75, 1, t) : 0)).toFixed(2));

    /* the stage shrinks into a rounded card as the light page arrives */
    const out = smooth(0, 1, (p - IN - STEP * N) / OUT);
    hero.style.clipPath = out ? `inset(0 ${(out * 2.2).toFixed(2)}% ${(out * 2.2).toFixed(2)}% round ${(out * 44).toFixed(0)}px)` : "";
    if (render && swap > 0 && r.bottom > 0) render(i, t, local, ms / 1000);
  }

  size();
  addEventListener("resize", size);
  if (document.fonts) document.fonts.ready.then(size);
  requestAnimationFrame(frame);
  /* pictures can't be used as textures when the page is opened straight from a folder, so that shows the flat screens */
  if (location.protocol === "file:" && !window.DBA_INLINE) return;
  let tries = 0;
  const go = () => { if (window.THREE) build(); else if (tries++ < 160) setTimeout(go, 120); };
  go();
})();
