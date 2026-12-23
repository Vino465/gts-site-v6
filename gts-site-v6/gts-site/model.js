/* ==========================================================================
   model.js  -  interactive 3D model of the Global Trust School building.
   Modelled from the architect's renders and the site photos, with Three.js
   (r128 global build) and GSAP.

   The building: three storeys of grey painted brick, white string-course bands,
   a thick grey roof cap, deep-set windows, perforated brick screens, vertical
   fins, a double-height open porch at the front-right corner, a pale-teal core
   and a sage-green stair tower. The grounds follow the landscape drawing:
   paved plaza, planting beds, palms, a frangipani, lawn, trees, a play area.

   What you can do
   - Drag (or use the left / right arrow keys) to turn the building. That is all.

   To change the model, edit the FACES list (bay patterns per storey) and the
   colours in `MAT`.

   API:  const m = SchoolModel.create({ canvas, root, reduce });
         m.assemble()  floors drop into place (call once when the hero scrolls in)
         m.pause(bool) m.resize()
   ========================================================================== */
(function (global) {
  "use strict";
  var T3 = global.THREE;

  /* ---- size of the building (1 unit is about 1 metre) -------------------- */
  var H = 3.7;          // storey height
  var TH = 0.55;        // thickness of the brick skin
  var LIFT = 6.4;       // gap between floors when pulled apart
  var NAMES = ["Ground floor", "First floor", "Second floor", "Roof"];

  /* ---- small helpers ------------------------------------------------------ */
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cvs(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function ctex(c, rep) {
    var t = new T3.CanvasTexture(c);
    if (rep) { t.wrapS = t.wrapT = T3.RepeatWrapping; }
    t.anisotropy = 8; return t;
  }
  function col(hex) { return new T3.Color(hex); }

  /* ---- textures drawn with canvas (no image files needed) ----------------- */
  function speckle(x, w, h, n, r) {
    for (var s = 0; s < n; s++) { x.fillStyle = "rgba(" + (r() < .5 ? "0,0,0" : "255,255,255") + "," + (r() * .06) + ")"; x.fillRect(r() * w, r() * h, 2, 2); }
  }
  function shadeRect(x, r, px, py, w, h, base, spread) {
    var g = base + ((r() - .5) * spread | 0);
    x.fillStyle = "rgb(" + g + "," + (g - 1) + "," + (g + 3) + ")"; x.fillRect(px, py, w, h);
  }
  /* running-bond brick, one tile = 2 m x 2 m, courses 8.3 cm */
  function brickCanvas(seed) {
    var r = mulberry32(seed), c = cvs(480, 480), x = c.getContext("2d");
    x.fillStyle = "#8f8d92"; x.fillRect(0, 0, 480, 480);
    for (var row = 0; row < 24; row++) { var off = (row % 2) * 30; for (var i = -1; i < 9; i++) shadeRect(x, r, i * 60 + off + 1.5, row * 20 + 1.5, 57, 17, 206, 22); }
    speckle(x, 480, 480, 2600, r); return c;
  }
  /* the ground-floor "weave": 50 cm squares of bricks laid across and upright */
  function weaveCanvas(seed) {
    var r = mulberry32(seed), c = cvs(480, 480), x = c.getContext("2d");
    x.fillStyle = "#8c8a8f"; x.fillRect(0, 0, 480, 480);
    for (var ui = 0; ui < 4; ui++) for (var uj = 0; uj < 4; uj++) {
      var ox = ui * 120, oy = uj * 120, horiz = (ui + uj) % 2 === 0;
      x.save(); x.beginPath(); x.rect(ox, oy, 120, 120); x.clip();
      for (var a = 0; a < 5; a++) for (var b = -1; b < 3; b++) {
        var off = (a % 2) * 30;
        if (horiz) shadeRect(x, r, ox + b * 60 + off + 1.5, oy + a * 24 + 1.5, 57, 21, 204, 24);
        else shadeRect(x, r, ox + a * 24 + 1.5, oy + b * 60 + off + 1.5, 21, 57, 204, 24);
      }
      x.restore();
    }
    speckle(x, 480, 480, 2000, r); return c;
  }
  /* perforated brick: tile = 0.6 m x 0.5 m with two rows of two slots */
  function jaliCanvas(seed) {
    var r = mulberry32(seed), c = cvs(180, 150), x = c.getContext("2d");
    x.fillStyle = "#8f8d92"; x.fillRect(0, 0, 180, 150);
    for (var row = 0; row < 6; row++) { var off = (row % 2) * 30; for (var i = -1; i < 4; i++) shadeRect(x, r, i * 60 + off + 1, row * 25 + 1, 58, 23, 206, 20); }
    [[27, 31], [117, 31], [27, 106], [117, 106]].forEach(function (p) {
      x.fillStyle = "#17181c"; x.fillRect(p[0] - 17, p[1] - 11, 34, 22);
      x.fillStyle = "#2c2f36"; x.fillRect(p[0] - 17, p[1] - 11, 34, 6);
    });
    return c;
  }
  function paverCanvas(seed) {
    var r = mulberry32(seed), c = cvs(512, 512), x = c.getContext("2d");
    x.fillStyle = "#a9a398"; x.fillRect(0, 0, 512, 512);
    for (var row = 0; row < 16; row++) { var off = (row % 2) * 32; for (var i = -1; i < 9; i++) shadeRect(x, r, i * 64 + off + 1, row * 32 + 1, 62, 30, 214, 18); }
    speckle(x, 512, 512, 3000, r); return c;
  }
  function lawnCanvas() {
    var r = mulberry32(5), c = cvs(256, 256), x = c.getContext("2d");
    x.fillStyle = "#608f47"; x.fillRect(0, 0, 256, 256);
    x.fillStyle = "#66954c"; x.fillRect(0, 0, 128, 256);
    for (var k = 0; k < 3600; k++) { x.fillStyle = "rgba(" + (r() < .5 ? "28,64,20" : "200,236,150") + "," + (.06 + r() * .1) + ")"; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 2 + r() * 3); }
    return c;
  }
  /* window: white frame, panes, sky reflection; second canvas = lit panes for night */
  function glassCanvas(wm, hm, cols, rows, seed) {
    var P = 90, w = Math.round(wm * P), h = Math.round(hm * P), r = mulberry32(seed);
    var c = cvs(w, h), x = c.getContext("2d"), e = cvs(w, h), ex = e.getContext("2d"), f = 7;
    x.fillStyle = "#eceeef"; x.fillRect(0, 0, w, h); ex.fillStyle = "#000"; ex.fillRect(0, 0, w, h);
    var pw = (w - 2 * f - (cols - 1) * 4) / cols, ph = (h - 2 * f - (rows - 1) * 4) / rows;
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
      var px = f + i * (pw + 4), py = f + j * (ph + 4);
      var g = x.createLinearGradient(0, py, 0, py + ph); g.addColorStop(0, "#5b7388"); g.addColorStop(1, "#27333f");
      x.fillStyle = g; x.fillRect(px, py, pw, ph);
      x.fillStyle = "rgba(255,255,255,.1)"; x.beginPath(); x.moveTo(px, py + ph * .6); x.lineTo(px + pw * .6, py); x.lineTo(px + pw * .85, py); x.lineTo(px, py + ph * .9); x.fill();
      ex.fillStyle = "rgba(255,214,150," + (.5 + r() * .45) + ")"; ex.fillRect(px, py, pw, ph);
    }
    return { map: ctex(c), em: ctex(e) };
  }
  function paintSign(c) {
    var x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height);
    x.fillStyle = "#d9b25a"; x.font = "700 " + Math.round(c.height * .62) + "px Syne, Arial, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    if (x.letterSpacing !== undefined) x.letterSpacing = "5px";
    x.fillText("GLOBAL TRUST SCHOOL", c.width / 2, c.height / 2 + 3);
  }

  /* ---- the bay vocabulary: how each bay of a wall is built ----------------
     S solid brick   V silver (lighter) brick   F fins     J perforated screen
     W window        D narrow window            G glazed doors                     */
  var BAY = {
    S: { w: 3 }, V: { w: 3 }, F: { w: 2.2 }, J: { w: 3.6 },
    W: { w: 2.8, o: 2, sill: .85, head: 3.1, g: "W" },
    D: { w: 1.3, o: .6, sill: .5, head: 3.15, g: "D" },
    G: { w: 3.4, o: 2.4, sill: 0, head: 2.9, g: "G" }
  };

  /* every wall of the building:
     n = outward normal [x,z], o = start corner on the outer face, len = length
     (t runs to the right as seen from outside), ins = skin trimmed at each end,
     p = bay pattern for each storey                                              */
  var FACES = [
    /* front: left of the porch, and the full-width top storey */
    { n: [0, 1], o: [-22, 8], len: 30, ins: [0, 0], fl: [0, 1], p: ["JSDSWSDSWSDSJS", "FDSWSDSWSJSDSWS"] },
    { n: [0, 1], o: [-22, 8], len: 36, ins: [0, 0], fl: [2], p: ["SDSWSJSWSDSWSDSJS"] },
    /* back */
    { n: [0, -1], o: [14, -28], len: 36, ins: [0, 0], fl: [0, 1, 2], p: ["JSWSDSWSDSJSWSDS", "SWSJSWSDSWSFSWS", "FWSDSWSJSWSDSWS"] },
    /* right side: the full top storey, then the part behind the porch */
    { n: [1, 0], o: [14, 8], len: 36, ins: [TH, TH], fl: [2], p: ["SWSJSDSWSJSDSWS"] },
    { n: [1, 0], o: [14, 2.5], len: 30.5, ins: [TH, TH], fl: [0, 1], p: ["SDSJSDSWSJSDSDS", "SWSFSWSDSJSWSWS"] },
    /* porch: the wall that faces the right-hand side, and the back wall */
    { n: [1, 0], o: [8, 8], len: 5.5, ins: [TH, 0], fl: [0, 1], p: ["VGS", "SWS"] },
    { n: [0, 1], o: [8, 2.5], len: 6, ins: [0, 0], fl: [0, 1], p: ["S", "S"] },
    /* left side */
    { n: [-1, 0], o: [-22, -28], len: 36, ins: [TH, TH], fl: [0, 1, 2], p: ["JSDSWSDSJSDSWSDS", "SWSFSDSWSJSDSWS", "SDSWSJSWSDSWSFS"] }
  ];

  /* ---- geometry accumulator: all boxes of one material and storey merge into
     one mesh, so the whole site is only a few dozen draw calls ---------------- */
  function makeBuilder(KS) {
    var buckets = {};
    function B(f, m) { var k = f + "|" + m; return buckets[k] || (buckets[k] = { f: f, m: m, p: [], n: [], u: [], i: [] }); }
    function face(b, a, c1, c2, d, nx, ny, nz, uw, uh) {
      var o = b.p.length / 3;
      b.p.push(a[0], a[1], a[2], c1[0], c1[1], c1[2], c2[0], c2[1], c2[2], d[0], d[1], d[2]);
      for (var k = 0; k < 4; k++) b.n.push(nx, ny, nz);
      b.u.push(0, 0, uw, 0, uw, uh, 0, uh); b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    function box(f, m, x0, x1, y0, y1, z0, z1, skip) {
      if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
      skip = skip === undefined ? "-y" : skip;
      var b = B(f, m), k = KS[m] || 1, sx = (x1 - x0) * k, sy = (y1 - y0) * k, sz = (z1 - z0) * k;
      if (skip.indexOf("+x") < 0) face(b, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, sz, sy);
      if (skip.indexOf("-x") < 0) face(b, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, sz, sy);
      if (skip.indexOf("+y") < 0) face(b, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, sx, sz);
      if (skip.indexOf("-y") < 0) face(b, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, sx, sz);
      if (skip.indexOf("+z") < 0) face(b, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, sx, sy);
      if (skip.indexOf("-z") < 0) face(b, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, sx, sy);
    }
    function lp(F, t, d) { return [F.ox + t * F.tx + d * F.nx, F.oz + t * F.tz + d * F.nz]; }
    function lbox(F, f, m, t0, t1, y0, y1, d0, d1, skip) {
      var a = lp(F, t0, d0), c = lp(F, t1, d1);
      box(f, m, Math.min(a[0], c[0]), Math.max(a[0], c[0]), y0, y1, Math.min(a[1], c[1]), Math.max(a[1], c[1]), skip);
    }
    function lquad(F, f, m, t0, t1, y0, y1, d, uw, uh) {
      var a = lp(F, t0, d), c = lp(F, t1, d);
      face(B(f, m), [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], F.nx, 0, F.nz, uw, uh);
    }
    return { box: box, lbox: lbox, lquad: lquad, buckets: buckets };
  }

  function create(o) {
    var canvas = o.canvas, root = o.root, reduce = !!o.reduce;
    var renderer;
    try { renderer = new T3.WebGLRenderer({ canvas: canvas, antialias: true }); } catch (err) { return null; }
    if (!renderer || !renderer.getContext()) return null;
    var small = Math.min(root.clientWidth, root.clientHeight) < 700;
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;

    var scene = new T3.Scene();
    scene.fog = new T3.Fog(0xd6e6f4, 170, 520);
    var cam = new T3.PerspectiveCamera(36, 1, 1, 1500);

    /* ---- sky ------------------------------------------------------------- */
    var dome = new T3.Mesh(new T3.SphereGeometry(1000, 28, 18), new T3.MeshBasicMaterial({ vertexColors: true, side: T3.BackSide, fog: false, depthWrite: false }));
    dome.renderOrder = -2; dome.frustumCulled = false; scene.add(dome);
    dome.geometry.setAttribute("color", new T3.BufferAttribute(new Float32Array(dome.geometry.attributes.position.count * 3), 3));
    var starPos = new Float32Array(420 * 3), sr = mulberry32(77);
    for (var si = 0; si < 420; si++) { var u = sr() * 6.283, v = .08 + sr() * .9, rr = Math.sqrt(1 - v * v); starPos[si * 3] = Math.cos(u) * rr * 950; starPos[si * 3 + 1] = v * 950; starPos[si * 3 + 2] = Math.sin(u) * rr * 950; }
    var starGeo = new T3.BufferGeometry(); starGeo.setAttribute("position", new T3.BufferAttribute(starPos, 3));
    var stars = new T3.Points(starGeo, new T3.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    stars.frustumCulled = false; scene.add(stars);
    var DAY = { sky: ["#1f3f70", "#3f6ea8", "#d6e6f4"], fog: "#d6e6f4", sun: "#fff1dc", hemi: "#dbe9ff", ground: "#8a9a7a" };
    var NIGHT = { sky: ["#070c22", "#152350", "#3a4a82"], fog: "#3a4a82", sun: "#8fa8ff", hemi: "#6f85c8", ground: "#1c2a3a" };
    function mixHex(a, b, t) { return col(a).lerp(col(b), t); }
    function drawSky(t) {
      var pos = dome.geometry.attributes.position, colA = dome.geometry.attributes.color;
      var c0 = mixHex(DAY.sky[0], NIGHT.sky[0], t), c1 = mixHex(DAY.sky[1], NIGHT.sky[1], t), c2 = mixHex(DAY.sky[2], NIGHT.sky[2], t), c = new T3.Color();
      for (var i = 0; i < pos.count; i++) {
        var k = clamp(pos.getY(i) / 1000, 0, 1);
        if (k < .3) c.copy(c2).lerp(c1, k / .3); else c.copy(c1).lerp(c0, (k - .3) / .7);
        colA.setXYZ(i, c.r, c.g, c.b);
      }
      colA.needsUpdate = true; stars.material.opacity = clamp((t - .35) / .65, 0, 1);
    }

    /* ---- lights ---------------------------------------------------------- */
    var hemi = new T3.HemisphereLight(0xdbe9ff, 0x8a9a7a, .62); scene.add(hemi);
    var sun = new T3.DirectionalLight(0xfff1dc, .78); sun.position.set(-48, 66, 50); sun.target.position.set(-4, 0, -8); scene.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
    var sc = sun.shadow.camera; sc.left = -64; sc.right = 64; sc.top = 52; sc.bottom = -52; sc.near = 10; sc.far = 220;
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; scene.add(sun);
    var porchLight = new T3.PointLight(0xffc27a, 0, 24, 2); porchLight.position.set(11, 3.4, 5.5); scene.add(porchLight);


    var floors = [], building = new T3.Group(); scene.add(building);
    var world = new T3.Group(); scene.add(world);
    for (var fi = 0; fi < 4; fi++) { var gg = new T3.Group(); gg.userData.floor = fi; building.add(gg); floors.push(gg); }
    /* ---- materials ------------------------------------------------------- */
    var brickT = ctex(brickCanvas(11), true), weaveT = ctex(weaveCanvas(12), true), jaliT = ctex(jaliCanvas(13), true);
    var paverT = ctex(paverCanvas(14), true), lawnT = ctex(lawnCanvas(), true);
    function L(c) { return new T3.MeshLambertMaterial({ color: c }); }
    function S(c) { return new T3.MeshStandardMaterial({ color: c, flatShading: true, roughness: 1, metalness: 0 }); }
    var MAT = {
      brick: new T3.MeshLambertMaterial({ map: brickT, color: 0xb4aeb4 }),
      weave: new T3.MeshLambertMaterial({ map: weaveT, color: 0xbab4ba }),
      silver: new T3.MeshLambertMaterial({ map: brickT, color: 0xd2cfd2 }),
      fin: new T3.MeshLambertMaterial({ map: brickT, color: 0xdad7da }),
      jali: new T3.MeshLambertMaterial({ map: jaliT, color: 0xb4aeb4 }),
      white: L(0xf4f4f2), core: L(0x6f6b70), cap: L(0xa5a3a6), concrete: L(0xbdbab4),
      teal: L(0x9bb7bb), sage: L(0xa6bd8e), soffit: L(0xebe6d9), beam: L(0x8d8c90),
      paver: new T3.MeshLambertMaterial({ map: paverT, color: 0xe6e0d4 }),
      lawn: new T3.MeshLambertMaterial({ map: lawnT }),
      soil: L(0x4d3a2c), wallLight: L(0xd6d1c7), tank: L(0xe8ecee),
      red: L(0xd9342b), blue: L(0x3f86d4), yellow: L(0xf2c230), green: L(0x4aa24a), pole: L(0xe9ecee),
      flag: new T3.MeshLambertMaterial({ color: 0xf08a24, side: T3.DoubleSide }),
      trunk: L(0x6b4a32), planter: L(0xf0efec),
      lightwell: new T3.MeshBasicMaterial({ color: 0xdcebff })
    };
    var KS = { brick: .5, weave: .5, silver: .5, fin: .5, jali: 1, paver: .25, lawn: 1 / 6 };
    var facadeMats = [], GL = {};
    var gdefs = { W: [2, 2.25, 2, 4, 21], D: [.6, 2.65, 1, 6, 22], G: [2.4, 2.9, 4, 2, 23] };
    Object.keys(gdefs).forEach(function (k) {
      var d = gdefs[k], p = glassCanvas(d[0], d[1], d[2], d[3], d[4]);
      var m = new T3.MeshLambertMaterial({ map: p.map, emissiveMap: p.em, emissive: 0xffffff }); m.emissiveIntensity = 0;
      MAT["g" + k] = m; facadeMats.push(m);
    });

    /* ---- build all boxes -------------------------------------------------- */
    var bd = makeBuilder(KS), box = bd.box, lbox = bd.lbox, lquad = bd.lquad;

    function wall(f, fc) {
      var F = { ox: fc.o[0], oz: fc.o[1], nx: fc.n[0], nz: fc.n[1], tx: fc.n[1], tz: -fc.n[0] };
      var pat = fc.p[fc.fl.indexOf(f)], len = fc.len, i0 = fc.ins[0], i1 = fc.ins[1];
      var y0 = f * H, y1 = y0 + H, t0 = i0, t1 = len - i1, tot = 0, ch, k;
      for (k = 0; k < pat.length; k++) tot += BAY[pat[k]].w;
      var s = (t1 - t0) / tot, t = t0, base = f === 0 ? "weave" : "brick";
      for (k = 0; k < pat.length; k++) {
        ch = pat[k]; var bay = BAY[ch], bw = bay.w * s, a = t, b = t + bw; t = b;
        if (ch === "S") lbox(F, f, base, a, b, y0, y1, -TH, 0);
        else if (ch === "V") lbox(F, f, "silver", a, b, y0, y1, -TH, 0);
        else if (ch === "F") {
          lbox(F, f, base, a, b, y0, y1, -TH, 0);
          for (var q = 0; q < 5; q++) lbox(F, f, "fin", a + .3 + q * .3 * s, a + .43 + q * .3 * s, y0 + .1, y1 - .3, 0, .2);
        } else if (ch === "J") {
          lbox(F, f, base, a, b, y0, y1, -TH, 0);
          var pw = Math.floor((bw - .6) / .6) * .6, ph = Math.floor((H - 1) / .5) * .5, pa = a + (bw - pw) / 2, py = y0 + .5 + (H - 1 - ph) / 2;
          if (pw > 0) lquad(F, f, "jali", pa, pa + pw, py, py + ph, .012, pw / .6, ph / .5);
        } else {
          var o = Math.min(bay.o * (ch === "G" ? 1 : s), bw - .9), pr = (bw - o) / 2;
          lbox(F, f, base, a, a + pr, y0, y1, -TH, 0); lbox(F, f, base, b - pr, b, y0, y1, -TH, 0);
          if (bay.sill > 0) lbox(F, f, base, a + pr, b - pr, y0, y0 + bay.sill - .1, -TH, 0);
          lbox(F, f, base, a + pr, b - pr, y0 + bay.head, y1, -TH, 0);
          lquad(F, f, "g" + bay.g, a + pr, b - pr, y0 + bay.sill, y0 + bay.head, -TH + .08, 1, 1);
          if (bay.sill > 0) lbox(F, f, "white", a + pr - .08, b - pr + .08, y0 + bay.sill - .1, y0 + bay.sill, -TH + .05, .14);
        }
      }
      lbox(F, f, "white", i0 ? i0 : 0, len - (i1 ? i1 : 0), y1 - .3, y1 + .04, -TH, .07);       // string-course band
    }
    FACES.forEach(function (fc) { fc.fl.forEach(function (f) { wall(f, fc); }); });

    /* cores behind the skins (what you see through any gap) */
    for (var f = 0; f < 3; f++) {
      var cy0 = f * H, cy1 = cy0 + H;
      if (f < 2) { box(f, "core", -22 + TH, 8 - TH, cy0, cy1, -28 + TH, 8 - TH); box(f, "core", 8 - TH, 14 - TH, cy0, cy1, -28 + TH, 2.5 - TH); }
      else box(f, "core", -22 + TH, 14 - TH, cy0, cy1, -28 + TH, 8 - TH);
      box(f, "teal", -15, -12, cy0, cy1, 7.4, 9.2);                                         // pale-teal core behind the front fin
      box(f, "sage", 14, 16.4, cy0, cy1, -8.7, -4);                                      // green tower
    }
    box(3, "teal", -15, -12, 3 * H, 3 * H + 2.3, 5, 9.2); box(3, "sage", 14, 16.4, 3 * H, 3 * H + 1.9, -8.7, -4);
    var TF = { ox: 14, oz: -4, nx: 0, nz: 1, tx: 1, tz: 0 };                             // slit windows on the tower's front
    for (f = 0; f < 3; f++) [.35, 1.45].forEach(function (tt) { lquad(TF, f, "gD", tt, tt + .6, f * H + .6, f * H + H - .5, .02, 1, 1); });

    /* plinths, roof caps */
    [[-22, 14, -28, 8]].forEach(function (p) { box(0, "concrete", p[0] - .08, p[1] + .08, -.5, .35, p[2] - .08, p[3] + .08); });
    box(3, "cap", -22.2, 14.2, 3 * H, 3 * H + 1, -28.2, 8.2);

    /* porch: the first-floor slab reaches out over it, with edge beams, a soffit and a corner column */
    var sy = 2 * H;
    box(1, "soffit", 8, 14, sy - .35, sy, 2.5, 8, "");
    box(1, "beam", 8, 14, sy - .9, sy - .35, 7.55, 8); box(1, "beam", 13.5, 14, sy - .9, sy - .35, 2.5, 8);
    box(1, "beam", 8, 8.5, sy - .9, sy - .35, 2.5, 8); box(1, "beam", 8, 14, sy - .9, sy - .35, 2.5, 3);
    box(1, "beam", 9.8, 10.3, sy - .9, sy - .35, 3, 7.55); box(1, "beam", 11.6, 12.1, sy - .9, sy - .35, 3, 7.55);
    box(1, "white", 8, 14.07, sy - .3, sy + .04, 7.5, 8.07); box(1, "white", 13.5, 14.07, sy - .3, sy + .04, 2.5, 8.07);
    box(0, "weave", 12.4, 14, 0, H, 6.4, 8); box(1, "weave", 12.4, 14, H, sy - .9, 6.4, 8);
    box(0, "white", 12.35, 14.05, H - .3, H, 6.35, 8.05);
    box(0, "concrete", 7.6, 14.6, -.5, .24, 8.08, 8.8); box(0, "concrete", 7.6, 14.6, -.5, .12, 8.8, 9.5);       // steps
    /* roof: a few tanks and a stair head, so the roof is not a blank slab */
    var tankM = new T3.CylinderGeometry(.95, .95, 1.5, 16);
    [[7.5, -12], [10.5, -12], [10.5, -16]].forEach(function (p) { var m = new T3.Mesh(tankM, MAT.tank); m.position.set(p[0], 3 * H + 1.75, p[1]); m.castShadow = true; floors[3].add(m); });


    /* ---- the grounds ------------------------------------------------------ */
    var W_ = "w";
    box(W_, "paver", -42, 36, -.5, 0, 6.3, 30);                                          // front plaza
    box(W_, "paver", 14.6, 36, -.5, 0, -32, 6.3);                                        // paving along the right side
    
    box(W_, "concrete", -42, 36, -.5, .06, 30, 30.5);                                    // plaza kerb
    box(W_, "soil", -21.4, -15.6, -.5, .22, 8.4, 10); box(W_, "soil", -12, 7.4, -.5, .22, 8.1, 9.1);   // planting beds
    box(W_, "soil", 14.7, 18.8, -.5, .22, 3.4, 9.6);
    box(W_, "planter", 9.6, 11.8, -.5, .55, 11, 12.6);                                   // white planter for the frangipani
    box(W_, "planter", 3.6, 5.6, -.5, .5, 9.8, 11.2);
    /* wall around the site */
    [[-100, 90, -84, -83.5], [-100, 90, 100, 100.5], [-100, -99.5, -84, 100.5], [89.5, 90, -84, 100.5]].forEach(function (w) { box(W_, "wallLight", w[0], w[1], -.5, 2.4, w[2], w[3]); });
    /* play area: coloured panels, swing set */
    [["red", 3.4], ["blue", 4.2], ["yellow", 3.6], ["green", 3.1]].forEach(function (c, i) { box(W_, c[0], -52, -51.6, -.5, c[1], 12 + i * .75, 12.5 + i * .75); });
    [[-47, 22], [-47, 24.6]].forEach(function (p) { box(W_, "pole", p[0] - .06, p[0] + .06, -.5, 3, p[1] - .06, p[1] + .06); });
    [[-41, 22], [-41, 24.6]].forEach(function (p) { box(W_, "pole", p[0] - .06, p[0] + .06, -.5, 3, p[1] - .06, p[1] + .06); });
    box(W_, "pole", -47, -41, 2.9, 3.05, 21.95, 22.05); box(W_, "pole", -47, -41, 2.9, 3.05, 24.55, 24.65);
    box(W_, "yellow", -45.4, -44.4, .5, .6, 22.2, 24.5); box(W_, "green", -43.6, -42.6, .5, .6, 22.2, 24.5);
    [[-45.4, 22.2], [-44.4, 22.2], [-43.6, 22.2], [-42.6, 22.2], [-45.4, 24.5], [-44.4, 24.5], [-43.6, 24.5], [-42.6, 24.5]].forEach(function (p) { box(W_, "pole", p[0] - .02, p[0] + .02, .6, 2.95, p[1] - .02, p[1] + .02); });

    /* sign on the porch wall */
    var signC = cvs(1024, 96); paintSign(signC); var signT = ctex(signC);
    var sign = new T3.Mesh(new T3.PlaneGeometry(3.4, .32), new T3.MeshLambertMaterial({ map: signT, emissiveMap: signT, emissive: 0xffffff, transparent: true }));
    sign.material.emissiveIntensity = 0; sign.position.set(10.2, 2.5, 2.52); floors[0].add(sign);
    if (global.document && document.fonts && document.fonts.load) document.fonts.load("700 48px Syne").then(function () { paintSign(signC); signT.needsUpdate = true; });

    /* ---- flush merged geometry into meshes -------------------------------- */
    Object.keys(bd.buckets).forEach(function (k) {
      var b = bd.buckets[k], g = new T3.BufferGeometry();
      g.setAttribute("position", new T3.BufferAttribute(new Float32Array(b.p), 3));
      g.setAttribute("normal", new T3.BufferAttribute(new Float32Array(b.n), 3));
      g.setAttribute("uv", new T3.BufferAttribute(new Float32Array(b.u), 2));
      g.setIndex(b.i.length > 65000 ? new T3.Uint32BufferAttribute(b.i, 1) : new T3.Uint16BufferAttribute(b.i, 1));
      var m = new T3.Mesh(g, MAT[b.m]); m.castShadow = b.m !== "paver" && b.m !== "lawn"; m.receiveShadow = true;
      (b.f === "w" ? world : floors[b.f]).add(m);
    });

    /* ground and sky-level lawn */
    var ground = new T3.Mesh(new T3.CircleGeometry(900, 48), MAT.lawn);
    MAT.lawn.map.repeat.set(900 * 2 / 6, 900 * 2 / 6);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.05; ground.receiveShadow = true; world.add(ground);
    var mound = new T3.Mesh(new T3.SphereGeometry(7, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.lawn);
    mound.scale.set(1.2, .36, 1); mound.position.set(-50, -.05, 28); mound.receiveShadow = true; mound.castShadow = true; world.add(mound);

    /* ---- plants (instanced, so hundreds cost almost nothing) ---------------- */
    function pool(geo, mat, cap) { var im = new T3.InstancedMesh(geo, mat, cap); im.userData.n = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; world.add(im); return im; }
    var bladeG = new T3.ConeGeometry(.5, 1, 5, 1); bladeG.translate(0, .5, 0);
    var trunkG = new T3.CylinderGeometry(.6, 1, 1, 7); trunkG.translate(0, .5, 0);
    var pBlade = pool(bladeG, new T3.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true }), 1600);
    var pBlob = pool(new T3.IcosahedronGeometry(1, 1), new T3.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true }), 900);
    var pTrunk = pool(trunkG, new T3.MeshLambertMaterial({ color: 0xffffff }), 160);
    var pFlower = pool(new T3.IcosahedronGeometry(1, 0), new T3.MeshStandardMaterial({ roughness: .8, metalness: 0, flatShading: true }), 500);
    var dm = new T3.Object3D(), tcol = new T3.Color(); dm.rotation.order = "YZX";
    function put(im, x, y, z, rx, ry, rz, sx, sy, sz, hex) {
      dm.position.set(x, y, z); dm.rotation.set(rx, ry, rz); dm.scale.set(sx, sy, sz); dm.updateMatrix();
      var i = im.userData.n++; im.setMatrixAt(i, dm.matrix); tcol.setHex(hex); im.setColorAt(i, tcol);
    }
    var rnd = mulberry32(2024), GREENS = [0x2c6a2e, 0x3b8a36, 0x56a040, 0x2a5a2a, 0x6aae45], FL = [0xf08a24, 0xe8452c, 0xf6c33a];
    function pick(a) { return a[(rnd() * a.length) | 0]; }
    function bush(x, z, s, n, y0) {
      for (var i = 0; i < n; i++) {
        var a = rnd() * 6.283, d = rnd() * .7 * s, tilt = .15 + rnd() * .5;
        put(pBlade, x + Math.cos(a) * d, y0, z + Math.sin(a) * d, 0, a, tilt, (.5 + rnd() * .5) * s, (.7 + rnd() * .9) * s, (.18 + rnd() * .12) * s, pick(GREENS));
      }
    }
    function palm(x, z, h, y0) {
      put(pTrunk, x, y0, z, 0, 0, 0, .12 * h / 3, h, .12 * h / 3, 0x7a6048);
      for (var i = 0; i < 10; i++) { var a = i * .628 + rnd() * .3; put(pBlade, x, y0 + h, z, 0, a, .95 + rnd() * .5, .55 * h / 3 + .2, 1.5 * h / 3 + .6, .12, pick(GREENS)); }
    }
    function tree(x, z, s, y0) {
      put(pTrunk, x, y0, z, 0, 0, 0, .55 * s, 6.5 * s, .55 * s, 0x6b4a32);
      var n = 8;
      for (var i = 0; i < n; i++) {
        var a = rnd() * 6.283, d = rnd() * 3.2 * s, h = (6.5 + rnd() * 4.5) * s, r = (2.2 + rnd() * 1.6) * s;
        put(pBlob, x + Math.cos(a) * d, y0 + h, z + Math.sin(a) * d, 0, 0, 0, r, r * .85, r, pick([0x2f6a30, 0x3f8238, 0x4f9440, 0x2a5a2c]));
      }
    }
    function bedRun(x0, x1, z, y0, s, withFlowers) {
      for (var x = x0; x <= x1; x += .55 * s) { bush(x, z + (rnd() - .5) * .7, s, 5, y0); }
      if (withFlowers) for (var xf = x0; xf <= x1; xf += 1.3) { var fz = z + (rnd() - .5) * .8, fh = .9 + rnd() * .5; put(pFlower, xf, y0 + fh, fz, 0, 0, 0, .14, .14, .14, pick(FL)); put(pBlade, xf, y0, fz, 0, 0, 0, .05, fh, .05, 0x3a7a30); }
    }
    /* beds along the left wing and beside the porch (from the architect's landscape drawing) */
    bedRun(-21, -16, 9.2, .2, 1.1, true);
    bedRun(-12, 7, 8.6, .2, .85, false); bedRun(15, 18.4, 6.4, .2, 1.2, true);
    [-20.5, -18.2, -16.4].forEach(function (x, i) { palm(x, 9 + (i % 2) * .4, 2.2 + (i % 3) * .4, .2); });
    palm(16, 4.4, 2.6, .2); palm(18, 8.2, 2.2, .2); palm(-11.5, 8.6, 2, .2); palm(1.5, 8.6, 2.4, .2);
    bush(4.6, 10.5, 1.1, 14, .5);
    /* frangipani in the white planter */
    (function () {
      put(pTrunk, 10.7, .55, 11.8, 0, 0, 0, .13, 1.8, .13, 0x8b7a68); put(pTrunk, 10.7, 1.8, 11.8, 0, 0, .5, .08, 1.3, .08, 0x8b7a68); put(pTrunk, 10.7, 1.8, 11.8, 0, 0, -.5, .08, 1.2, .08, 0x8b7a68);
      for (var i = 0; i < 14; i++) { var a = rnd() * 6.283, d = rnd() * 1.4; put(pBlade, 10.7 + Math.cos(a) * d, 2.5 + rnd() * .8, 11.8 + Math.sin(a) * d, 0, a, 1.2, .55, 1.3, .22, pick(GREENS)); }
      bush(10.3, 11.8, .55, 9, .55);
    })();
    /* trees: a ring around the back and sides only (the front stays open) */
    for (var ti = 0; ti < 14; ti++) { var ta = ti / 14 * 6.283 + rnd() * .25, td = 56 + rnd() * 8, tz = -10 + Math.sin(ta) * td; if (tz > -14) continue; /* no trees in front of the building */ tree(-4 + Math.cos(ta) * td, tz, .95 + rnd() * .25, 0); }
    [[-58, -20], [52, -34]].forEach(function (p) { palm(p[0], p[1], 7.5, 0); });
    /* small shrub clumps on the lawn */
    for (var gi = 0; gi < 26; gi++) { var gx = -70 + rnd() * 140, gz = -50 + rnd() * 120; if (gx > -45 && gx < 40 && gz > -35 && gz < 47) continue; bush(gx, gz, 1 + rnd(), 6, -.05); }
    [pBlade, pBlob, pTrunk, pFlower].forEach(function (im) { im.count = im.userData.n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });

    /* flag mast on the plaza */
    var poleG = new T3.Group(); poleG.position.set(-9, 0, 14);
    var pole = new T3.Mesh(new T3.CylinderGeometry(.08, .1, 12, 8), MAT.pole); pole.position.y = 6; pole.castShadow = true; poleG.add(pole);
    var flag = new T3.Mesh(new T3.PlaneGeometry(2, 1.2), MAT.flag); flag.position.set(1.05, 11, 0); poleG.add(flag);
    world.add(poleG);

    /* ---- state ------------------------------------------------------------ */
    var st = { e: 0, night: 0 };
    var view = { theta: .85, phi: 1.3, r: 80, tx: -4, ty: 5.5, tz: -10 };
    var off = { x: 0, y: -.04 };
    var W = 1, Hh = 1, atHome = true, idle = 0, cardOpen = false, activeKey = null, tNow = 0;
    var drag = { on: false, x: 0, y: 0, moved: 0, vt: 0, id: -1 };
    var par = { x: 0, y: 0, tx: 0, ty: 0 };

    function fitR() { var a = W / Hh, span = a < 1 ? 50 : 88; return clamp(span / (2 * Math.tan(18 * Math.PI / 180) * a), 40, 190); }
    function home() { return { theta: .85, phi: 1.3, r: fitR(), tx: -4, ty: 5.5, tz: -10 }; }
    function resize() {
      W = Math.max(1, root.clientWidth); Hh = Math.max(1, root.clientHeight);
      renderer.setSize(W, Hh, false); cam.aspect = W / Hh;
      if (atHome) view.r = fitR();
    }
    function tween(to, dur) {
      var d = to.theta - view.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); to = Object.assign({}, to, { theta: view.theta + d });
      if (global.gsap && !reduce) global.gsap.to(view, Object.assign({ duration: dur || 1.6, ease: "power3.inOut", overwrite: true }, to));
      else Object.assign(view, to);
    }

    /* ---- day / night ------------------------------------------------------ */
    function applyNight() {
      var t = st.night;
      sun.intensity = lerp(.82, .12, t); sun.color.copy(mixHex(DAY.sun, NIGHT.sun, t));
      hemi.intensity = lerp(.62, .5, t); hemi.color.copy(mixHex(DAY.hemi, NIGHT.hemi, t)); hemi.groundColor.copy(mixHex(DAY.ground, NIGHT.ground, t));
      facadeMats.forEach(function (m) { m.emissiveIntensity = t; }); sign.material.emissiveIntensity = t * .8;
      porchLight.intensity = t * 1.6; MAT.lightwell.color.copy(mixHex("#dcebff", "#fff0b8", t));
      scene.fog.color.copy(mixHex(DAY.fog, NIGHT.fog, t)); drawSky(t);
      root.classList.toggle("is-night", t > .5);
    }
    function setNight(on) {
      if (global.gsap && !reduce) global.gsap.to(st, { night: on ? 1 : 0, duration: 1.4, ease: "power2.inOut", onUpdate: applyNight });
      else { st.night = on ? 1 : 0; applyNight(); }
    }

    /* ---- no markers, buttons or sliders: the visitor only turns the model ---- */
    var $ = function (sel) { return root.querySelector(sel); };
    var slider = null, camPos = new T3.Vector3();
    function reset() { atHome = true; tween(home(), 1.5); }

    /* ---- pointer: drag to turn ---------------------------------------------- */
    var hint = $(".drag-hint");
    canvas.addEventListener("pointerdown", function (e) {
      drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; drag.id = e.pointerId; drag.vt = 0; idle = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) { }
      canvas.classList.add("is-drag"); if (global.gsap) global.gsap.killTweensOf(view);
    });
    canvas.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      par.tx = ((e.clientX - r.left) / r.width - .5) * 2; par.ty = ((e.clientY - r.top) / r.height - .5) * 2;
      if (drag.on) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
        view.theta -= dx * .006; drag.vt = -dx * .006;
        if (e.pointerType !== "touch") view.phi = clamp(view.phi - dy * .005, .45, 1.5);
        atHome = false; idle = 0;
        if (hint && drag.moved > 8) hint.classList.add("is-gone");
      }
    });
    function endDrag(e) { drag.on = false; canvas.classList.remove("is-drag"); try { canvas.releasePointerCapture(e.pointerId); } catch (x) { } }
    canvas.addEventListener("pointerup", endDrag); canvas.addEventListener("pointercancel", endDrag);
    canvas.addEventListener("pointerleave", function () { par.tx = 0; par.ty = 0; });
    canvas.addEventListener("keydown", function (e) {
      var k = e.key, used = true; atHome = false; idle = 0;
      if (k === "ArrowLeft") view.theta += .12; else if (k === "ArrowRight") view.theta -= .12;
      else if (k === "ArrowUp") view.phi = clamp(view.phi - .08, .45, 1.5); else if (k === "ArrowDown") view.phi = clamp(view.phi + .08, .45, 1.5);
      else used = false;
      if (used) e.preventDefault();
    });

    /* ---- loop --------------------------------------------------------------- */
    var running = false, visible = true, paused = false, raf = 0, last = 0;
    function update(dt) {
      tNow += dt; idle += dt;
      if (!drag.on) { view.theta += drag.vt; drag.vt *= Math.pow(.92, dt * 60); if (Math.abs(drag.vt) < .00005) drag.vt = 0; }
      if (!reduce && !drag.on && !cardOpen && idle > 3.5 && !drag.vt) view.theta += dt * .07;
      par.x += (par.tx - par.x) * Math.min(1, dt * 3); par.y += (par.ty - par.y) * Math.min(1, dt * 3);
      floors.forEach(function (g, i) { g.position.y = st.e * i * LIFT; });
      flag.rotation.y = Math.sin(tNow * 1.6) * .18;
    }
    function render() {
      var th = view.theta + par.x * .04, ph = clamp(view.phi + par.y * .02, .4, 1.55);
      cam.position.set(view.tx + view.r * (1 + st.e * .3) * Math.sin(ph) * Math.sin(th), view.ty + view.r * (1 + st.e * .3) * Math.cos(ph) + st.e * 4, view.tz + view.r * (1 + st.e * .3) * Math.sin(ph) * Math.cos(th));
      cam.lookAt(view.tx, view.ty + st.e * 4, view.tz); dome.position.copy(cam.position); stars.position.copy(cam.position);
      cam.setViewOffset(W, Hh, off.x * W, off.y * Hh, W, Hh);
      cam.updateMatrixWorld(); camPos.copy(cam.position);
      renderer.render(scene, cam);
    }
    function frame(now) { raf = requestAnimationFrame(frame); var dt = Math.min(.05, (now - last) / 1000 || .016); last = now; update(dt); render(); }
    function sync() {
      var go = visible && !paused && !document.hidden;
      if (go && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
      else if (!go && running) { running = false; cancelAnimationFrame(raf); }
    }
    if ("IntersectionObserver" in global) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { rootMargin: "80px" }).observe(root);
    document.addEventListener("visibilitychange", sync);
    if ("ResizeObserver" in global) new ResizeObserver(resize).observe(root); else global.addEventListener("resize", resize);

    drawSky(0); applyNight(); resize(); view.r = fitR(); render(); sync();

    return {
      assemble: function () {
        if (reduce || !global.gsap) return;
        st.e = 1; if (slider) slider.value = 100;
        global.gsap.to(st, { e: 0, duration: 2.6, ease: "power3.out", delay: .15, onUpdate: function () { if (slider) slider.value = Math.round(st.e * 100); } });
      },
      pause: function (f) { paused = !!f; sync(); },
      resize: resize, reset: reset, setNight: setNight,
      state: st, view: view
    };
  }

  global.SchoolModel = { create: create };
})(window);
