/* Interactive distribution plots for the blog.
 *
 * Put this in a post (blank lines around it):
 *   <div class="distplot" data-dist="binom" data-n="100" data-p="0.1"></div>
 * Optional: data-from / data-to shade an interval and print its exact probability,
 *           data-xmin / data-xmax fix the x axis, data-<param>-max widens a slider.
 * Families: bernoulli(p), binom(n,p), poisson(lambda), geom(p), nbinom(r,p),
 *           hyper(total N, good M, sample n), exp(lambda).
 * No libraries; every number is computed exactly from the pmf/pdf (no simulation).
 */
(function () {
  "use strict";

  // ---- maths -------------------------------------------------------------
  var G = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7];
  function lgamma(z) {                      // Lanczos, good to ~15 digits for z > 0
    if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lgamma(1 - z);
    z -= 1;
    var a = G[0], t = z + 7.5;
    for (var i = 1; i < 9; i++) a += G[i] / (z + i);
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
  }
  function lchoose(n, k) { return lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1); }
  function logp(p) { return p > 0 ? Math.log(p) : -Infinity; }

  var DISTS = {
    bernoulli: {
      title: function (v) { return "Bernoulli(p = " + v.p + ")"; },
      params: { p: [0.01, 0.99, 0.01, 0.8] },
      pmf: function (x, v) { return x === 1 ? v.p : x === 0 ? 1 - v.p : 0; },
      range: function () { return [0, 1]; },
      mean: function (v) { return v.p; }, variance: function (v) { return v.p * (1 - v.p); },
      xlabel: "x  (0 = failure, 1 = success)"
    },
    binom: {
      title: function (v) { return "Binomial(n = " + v.n + ", p = " + v.p + ")"; },
      params: { n: [1, 200, 1, 100], p: [0.01, 0.99, 0.01, 0.5] },
      pmf: function (x, v) {
        if (x < 0 || x > v.n) return 0;
        return Math.exp(lchoose(v.n, x) + x * logp(v.p) + (v.n - x) * logp(1 - v.p));
      },
      range: function (v) { return [0, v.n]; },
      mean: function (v) { return v.n * v.p; }, variance: function (v) { return v.n * v.p * (1 - v.p); },
      xlabel: "number of successes, x"
    },
    poisson: {
      title: function (v) { return "Poisson(\u03bb = " + v.lambda + ")"; },
      params: { lambda: [0.5, 150, 0.5, 5] },
      pmf: function (x, v) { return x < 0 ? 0 : Math.exp(x * Math.log(v.lambda) - v.lambda - lgamma(x + 1)); },
      range: function (v) { return [0, Math.ceil(v.lambda + 6 * Math.sqrt(v.lambda) + 5)]; },
      mean: function (v) { return v.lambda; }, variance: function (v) { return v.lambda; },
      xlabel: "number of events, x"
    },
    geom: {
      title: function (v) { return "Geometric(p = " + v.p + ")"; },
      params: { p: [0.01, 0.99, 0.01, 0.2] },
      pmf: function (k, v) { return k < 1 ? 0 : Math.pow(1 - v.p, k - 1) * v.p; },
      range: function (v) { return [1, Math.max(5, Math.ceil(Math.log(0.002) / Math.log(1 - v.p)))]; },
      mean: function (v) { return 1 / v.p; }, variance: function (v) { return (1 - v.p) / (v.p * v.p); },
      xlabel: "trial on which the first success comes, k"
    },
    nbinom: {
      title: function (v) { return "Negative binomial(r = " + v.r + ", p = " + v.p + ")"; },
      params: { r: [1, 20, 1, 3], p: [0.01, 0.99, 0.01, 0.2] },
      pmf: function (y, v) {
        if (y < 0) return 0;
        return Math.exp(lchoose(y + v.r - 1, y) + v.r * logp(v.p) + y * logp(1 - v.p));
      },
      range: function (v) {
        var m = v.r * (1 - v.p) / v.p, s = Math.sqrt(v.r * (1 - v.p)) / v.p;
        return [0, Math.max(10, Math.ceil(m + 5 * s))];
      },
      mean: function (v) { return v.r * (1 - v.p) / v.p; },
      variance: function (v) { return v.r * (1 - v.p) / (v.p * v.p); },
      xlabel: "failures before the r-th success, y"
    },
    hyper: {   // sliders: total N, successes M, sample n (M and n are capped at N)
      labels: { total: "N", good: "M", sample: "n" },
      fix: function (v) { v.good = Math.min(v.good, v.total); v.sample = Math.min(v.sample, v.total); },
      title: function (v) { return "Hypergeometric(N = " + v.total + ", M = " + v.good + ", n = " + v.sample + ")"; },
      params: { total: [2, 500, 1, 50], good: [0, 500, 1, 20], sample: [1, 500, 1, 20] },
      pmf: function (x, v) {
        if (x < Math.max(0, v.sample - (v.total - v.good)) || x > Math.min(v.sample, v.good)) return 0;
        return Math.exp(lchoose(v.good, x) + lchoose(v.total - v.good, v.sample - x) - lchoose(v.total, v.sample));
      },
      range: function (v) {
        var lo = Math.max(0, v.sample - (v.total - v.good)), hi = Math.min(v.sample, v.good);
        var mu = DISTS.hyper.mean(v), sd = Math.sqrt(DISTS.hyper.variance(v));
        return [Math.max(lo, Math.floor(mu - 6 * sd - 2)), Math.min(hi, Math.ceil(mu + 6 * sd + 2))];
      },
      mean: function (v) { return v.sample * v.good / v.total; },
      variance: function (v) {
        var q = v.good / v.total;
        return v.total > 1 ? v.sample * q * (1 - q) * (v.total - v.sample) / (v.total - 1) : 0;
      },
      compare: {   // the same draws made with replacement
        label: "red dots: Binomial(n, p = M/N), i.e. drawing with replacement",
        pmf: function (x, v) { return DISTS.binom.pmf(x, { n: v.sample, p: v.good / v.total }); },
        variance: function (v) { var q = v.good / v.total; return v.sample * q * (1 - q); }
      },
      xlabel: "successes in the sample, x"
    },
    exp: {
      continuous: true,
      title: function (v) { return "Exponential(\u03bb = " + v.lambda + ")"; },
      params: { lambda: [0.05, 10, 0.05, 1] },
      pdf: function (t, v) { return t < 0 ? 0 : v.lambda * Math.exp(-v.lambda * t); },
      cdf: function (t, v) { return t <= 0 ? 0 : 1 - Math.exp(-v.lambda * t); },
      range: function (v) { return [0, -Math.log(0.005) / v.lambda]; },
      mean: function (v) { return 1 / v.lambda; }, variance: function (v) { return 1 / (v.lambda * v.lambda); },
      xlabel: "waiting time, t"
    }
  };

  // ---- helpers -----------------------------------------------------------
  // Styles live here, not in the site CSS, so a stale cached stylesheet can't break the plots.
  var CSS = ".distplot { margin: 1.5rem 0; padding: 1rem 1rem .6rem; border: 1px solid #e5e5e5; border-radius: 6px; background: #fcfcfc; font-family: 'PT Sans', Helvetica, Arial, sans-serif; font-size: .9rem; color: #313131; }\n.distplot-controls { display: flex; flex-wrap: wrap; gap: .4rem 1.5rem; }\n.distplot-param { display: flex; align-items: center; gap: .5rem; flex: 1 1 14rem; margin: 0; }\n.distplot-name { font-style: italic; font-family: 'PT Serif', Georgia, serif; min-width: 1.2rem; }\n.distplot-param input[type=range] { flex: 1; accent-color: #2A7AB0; }\n.distplot-param output { min-width: 2.6rem; text-align: right; font-variant-numeric: tabular-nums; }\n.distplot-interval { margin-top: .5rem; }\n.distplot-interval input { width: 5.5rem; padding: .1rem .3rem; font: inherit; border: 1px solid #ccc; border-radius: 3px; }\n.distplot-result { color: #D1495B; }\n.distplot-svg { display: block; width: 100%; height: auto; margin-top: .4rem; }\n.distplot-stats, .distplot-hover { color: #717171; white-space: pre-wrap; font-variant-numeric: tabular-nums; }\n.distplot-hover { min-height: 1.3em; }";
  var LOOK = {   // SVG presentation attributes per class
    "dp-grid": { stroke: "#ececec" },
    "dp-axis": { stroke: "#9a9a9a" },
    "dp-tick": { "font-size": 12, fill: "#555" },
    "dp-label": { "font-size": 13, fill: "#555" },
    "dp-title": { "font-size": 14, fill: "#313131", "font-family": "'PT Serif', Georgia, serif" },
    "dp-bar": { fill: "#2A7AB0", "fill-opacity": 0.85 },
    "dp-in": { fill: "#D1495B", "fill-opacity": 0.9 },
    "dp-curve": { fill: "none", stroke: "#2A7AB0", "stroke-width": 2.5 },
    "dp-cmp": { fill: "#D1495B", stroke: "#fff", "stroke-width": 1 },
    "dp-legend": { "font-size": 12, fill: "#D1495B" },
    "dp-shade": { fill: "#D1495B", "fill-opacity": 0.3, stroke: "none" }
  };
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    (attrs["class"] || "").split(" ").forEach(function (c) {
      var look = LOOK[c]; for (var k in look) e.setAttribute(k, look[k]);
    });
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceStep(span, n) {
    var raw = span / n;
    if (!(raw > 1e-12) || !isFinite(raw)) return 1;          // never 0 or NaN: loops below step by this
    var mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
  }
  var MAX_BARS = 1500, MAX_TICKS = 40;
  function fmt(x, d) {
    if (x === 0) return "0";
    if (Math.abs(x) < 1e-4) return x.toExponential(2);
    return (+x.toFixed(d === undefined ? 4 : d)).toString();
  }
  function decimals(step) { return Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); }

  // ---- widget ------------------------------------------------------------
  function build(root) {
    var D = DISTS[root.dataset.dist];
    if (!D) return;
    var v = {}, sliders = {}, outs = {};
    var box = h("div", "distplot-controls", root);
    Object.keys(D.params).forEach(function (name) {
      var spec = D.params[name].slice(), init = parseFloat(root.dataset[name]);
      if (!isNaN(init)) spec[3] = init;
      var mx = parseFloat(root.dataset[name + "Max"]);
      if (!isNaN(mx)) spec[1] = mx; else if (spec[3] > spec[1]) spec[1] = spec[3] * 2;
      v[name] = spec[3];
      var lab = h("label", "distplot-param", box);
      h("span", "distplot-name", lab, name === "lambda" ? "\u03bb" : (D.labels && D.labels[name]) || name);
      var s = h("input", null, lab);
      s.type = "range"; s.min = spec[0]; s.max = spec[1]; s.step = spec[2]; s.value = spec[3];
      var out = h("output", null, lab, String(spec[3]));
      s.addEventListener("input", function () {
        v[name] = +(+s.value).toFixed(decimals(spec[2]));
        out.textContent = v[name];
        schedule();
      });
      sliders[name] = s; outs[name] = out;
    });

    var hasInt = root.dataset.from !== undefined || root.dataset.to !== undefined;
    var from, to;
    if (hasInt) {
      var ib = h("div", "distplot-interval", root);
      h("span", null, ib, "P(");
      from = h("input", null, ib); from.type = "number"; from.value = root.dataset.from || 0;
      h("span", null, ib, D.continuous ? " < " + (D.continuous ? "T" : "X") + " < " : " \u2264 X \u2264 ");
      to = h("input", null, ib); to.type = "number"; to.value = root.dataset.to || 0;
      var res = h("strong", "distplot-result", ib);
      if (D.continuous) { from.step = to.step = "any"; }
      [from, to].forEach(function (i) { i.addEventListener("input", schedule); });
    }

    var W = 640, H = 300, m = { l: 52, r: 14, t: 30, b: 46 };
    var svg = el("svg", { "class": "distplot-svg", role: "img", width: "100%",
      "font-family": "'PT Sans', Helvetica, Arial, sans-serif" }, root);
    svg.style.display = "block"; svg.style.width = "100%"; svg.style.height = "auto";
    var stats = h("div", "distplot-stats", root);
    var hover = h("div", "distplot-hover", root, "\u00a0");

    function draw() {
      // draw at the real width so text stays legible on phones
      if (D.fix) { D.fix(v); for (var nm in outs) outs[nm].textContent = v[nm]; }
      W = Math.max(280, Math.round(svg.getBoundingClientRect().width || root.clientWidth || 640));
      H = Math.round(Math.min(300, Math.max(230, W * 0.55)));
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var r = D.range(v), xmin = r[0], xmax = r[1];
      // a fixed axis (data-xmin/xmax) is kept only while it still shows almost all of the probability
      var fx0 = root.dataset.xmin ? +root.dataset.xmin : xmin, fx1 = root.dataset.xmax ? +root.dataset.xmax : xmax;
      if (root.dataset.xmin || root.dataset.xmax) {
        if (massIn(Math.max(fx0, xmin), Math.min(fx1, xmax)) > 0.99) { xmin = fx0; xmax = fx1; }
      }
      if (!D.continuous) xmax = Math.min(xmax, xmin + MAX_BARS);
      var a = hasInt ? +from.value : NaN, b = hasInt ? +to.value : NaN, pts = [], ymax = 0;
      if (!isFinite(a)) a = 0; if (!isFinite(b)) b = 0;
      if (D.continuous) {
        for (var i = 0; i <= 300; i++) {
          var t = xmin + (xmax - xmin) * i / 300; pts.push([t, D.pdf(t, v)]);
        }
      } else {
        for (var k = xmin; k <= xmax; k++) pts.push([k, D.pmf(k, v)]);
      }
      if (D.compare) pts.forEach(function (p) { p[2] = D.compare.pmf(p[0], v); });
      pts.forEach(function (p) { ymax = Math.max(ymax, p[1], p[2] || 0); });
      ymax = ymax > 1e-12 ? ymax * 1.08 : 1;
      var lo = D.continuous ? xmin : xmin - 0.6, hi = D.continuous ? xmax : xmax + 0.6;
      function X(x) { return m.l + (x - lo) / (hi - lo) * (W - m.l - m.r); }
      function Y(y) { return H - m.b - y / ymax * (H - m.t - m.b); }

      // grid + axes
      var ys = niceStep(ymax, 4), xs = Math.max(D.continuous ? 0 : 1, niceStep(hi - lo, W < 480 ? 5 : 8));
      var widest = 1;   // room for the longest y tick label, so it never meets the axis title
      for (var yy = 0, c0 = 0; yy <= ymax + 1e-12 && c0++ < MAX_TICKS; yy += ys) widest = Math.max(widest, fmt(yy, decimals(ys) + 1).length);
      m.l = 34 + widest * 7;
      for (var y = 0, c1 = 0; y <= ymax + 1e-12 && c1++ < MAX_TICKS; y += ys) {
        el("line", { x1: m.l, x2: W - m.r, y1: Y(y), y2: Y(y), class: "dp-grid" }, svg);
        el("text", { x: m.l - 8, y: Y(y) + 4, class: "dp-tick", "text-anchor": "end" }, svg).textContent = fmt(y, decimals(ys) + 1);
      }
      for (var x = Math.ceil(lo / xs) * xs, c2 = 0; x <= hi && c2++ < MAX_TICKS; x += xs) {
        el("line", { x1: X(x), x2: X(x), y1: H - m.b, y2: H - m.b + 5, class: "dp-axis" }, svg);
        el("text", { x: X(x), y: H - m.b + 19, class: "dp-tick", "text-anchor": "middle" }, svg).textContent = fmt(x, decimals(xs));
      }
      el("line", { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: "dp-axis" }, svg);
      el("text", { x: (m.l + W - m.r) / 2, y: H - 6, class: "dp-label", "text-anchor": "middle" }, svg).textContent = D.xlabel;
      el("text", { x: 14, y: (m.t + H - m.b) / 2, class: "dp-label", "text-anchor": "middle",
        transform: "rotate(-90 14 " + (m.t + H - m.b) / 2 + ")" }, svg).textContent = D.continuous ? "density f(t)" : "probability";
      el("text", { x: W - m.r, y: 18, class: "dp-title", "text-anchor": "end" }, svg).textContent = D.title(v);

      var inside = function (x) { return hasInt && x >= Math.min(a, b) && x <= Math.max(a, b); };
      if (D.continuous) {
        if (hasInt) {
          var s0 = Math.max(xmin, Math.min(a, b)), s1 = Math.min(xmax, Math.max(a, b)), d = "M" + X(s0) + "," + Y(0);
          for (var j = 0; j <= 80; j++) { var tt = s0 + (s1 - s0) * j / 80; d += "L" + X(tt) + "," + Y(D.pdf(tt, v)); }
          el("path", { d: d + "L" + X(s1) + "," + Y(0) + "Z", class: "dp-shade" }, svg);
        }
        el("path", { d: "M" + pts.map(function (p) { return X(p[0]) + "," + Y(p[1]); }).join("L"), class: "dp-curve" }, svg);
      } else {
        var bw = Math.max(1, Math.min(40, (W - m.l - m.r) / (hi - lo) * 0.7));
        pts.forEach(function (p) {
          el("rect", { x: X(p[0]) - bw / 2, y: Y(p[1]), width: bw, height: Math.max(0, Y(0) - Y(p[1])),
            "data-k": p[0], "data-p": p[1], "class": inside(p[0]) ? "dp-bar dp-in" : "dp-bar" }, svg);
        });
        if (D.compare) {
          pts.forEach(function (p) {
            if (p[2] > 1e-6) el("circle", { cx: X(p[0]), cy: Y(p[2]), r: Math.max(2, Math.min(4.5, bw / 3)), "class": "dp-cmp" }, svg);
          });
        }
      }

      var mu = D.mean(v), va = D.variance(v);
      stats.textContent = "mean = " + fmt(mu, 3) + "    variance = " + fmt(va, 3) + "    sd = " + fmt(Math.sqrt(va), 3);
      if (D.compare) stats.textContent += "\n" + D.compare.label + "\nbinomial variance = " + fmt(D.compare.variance(v), 3) +
        "    correction (N\u2212n)/(N\u22121) = " + fmt(v.total > 1 ? (v.total - v.sample) / (v.total - 1) : 0, 3);
      if (hasInt) {
        var pr;
        if (D.continuous) pr = Math.abs(D.cdf(Math.max(a, b), v) - D.cdf(Math.min(a, b), v));
        else {
          pr = massIn(Math.min(a, b), Math.max(a, b));
        }
        res.textContent = ") = " + fmt(pr, 4);
      }
    }
    // exact probability of [lo, hi]; discrete sums are clipped to where the mass actually is
    function massIn(lo, hi) {
      if (D.continuous) return Math.max(0, D.cdf(hi, v) - D.cdf(lo, v));
      var r = D.range(v), k0 = Math.max(Math.ceil(lo), r[0]), k1 = Math.min(Math.floor(hi), r[1] + 50), t = 0;
      for (var q = k0; q <= k1 && q - k0 < 200000; q++) t += D.pmf(q, v);
      return t;
    }
    var pending = false;          // at most one redraw per frame, however fast the slider moves
    function schedule() {
      if (pending) return;
      pending = true;
      (window.requestAnimationFrame || setTimeout)(function () { pending = false; draw(); });
    }
    svg.addEventListener("mousemove", function (e) {   // one listener for every bar
      var t = e.target;
      if (t && t.getAttribute && t.getAttribute("data-k") !== null)
        hover.textContent = "P(X = " + t.getAttribute("data-k") + ") = " + fmt(+t.getAttribute("data-p"), 6);
    });
    svg.addEventListener("mouseleave", function () { hover.textContent = "\u00a0"; });
    draw();
    var lastW = Math.round(svg.getBoundingClientRect().width);
    function refit() {
      var w = Math.round(svg.getBoundingClientRect().width);
      if (w && w !== lastW) { lastW = w; schedule(); }
    }
    if (window.ResizeObserver) new ResizeObserver(refit).observe(root);
    window.addEventListener("resize", refit);
    window.addEventListener("load", refit);
  }

  function init() {
    if (!document.getElementById("distplot-css")) {
      var st = document.createElement("style"); st.id = "distplot-css"; st.textContent = CSS;
      document.head.appendChild(st);
    } Array.prototype.forEach.call(document.querySelectorAll(".distplot"), build); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
