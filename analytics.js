/* Creator Studio AI — Vercel Web Analytics (free Hobby plan: page views, no cookies, nothing stored).
 *
 * Hobby has no custom events, so key actions are sent as virtual page views:
 *   /_action/<action>/<tool>/<lang>[/<detail>]
 * e.g. /_action/run/thumbnails/ru/demo, /_action/click/nicheradar/en/telegram.
 * Vercel dashboard -> Analytics -> Pages, filter "/_action" to see them.
 * Real page views stay as they are (/, /ru/thumbnails, ...).
 *
 * Needs Analytics switched on once: Vercel -> Project -> Analytics -> Enable.
 * Does nothing on localhost / sandbox previews.
 */
(function () {
  "use strict";
  var host = location.hostname;
  if (location.protocol === "file:" || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host) || /\.e2b\.app$/.test(host)) return;

  var DEMO = /0TZPOmktw2U|@rem-tex/i;   // demo video (all tools) and demo channel (NicheRadar)
  var pending = null;   // path of the action being sent right now
  var queue = [];       // actions clicked before the Vercel script loaded

  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };

  function clean(v) {
    return String(v || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  }

  function tool() {
    var p = location.pathname.replace(/^\/(ru|uk)(\/|$)/, "/").replace(/\.html$/, "");
    if (/^\/thumbnails/.test(p)) return "thumbnails";
    if (/^\/repurpose/.test(p)) return "repurpose";
    return "nicheradar";
  }

  function lang() {
    var l = (document.documentElement.lang || "en").slice(0, 2);
    return l === "uk" ? "ua" : (l === "ru" ? "ru" : "en");
  }

  // Only the path and utm_* tags are sent; for an action the path is replaced by the action path.
  window.va("beforeSend", function (ev) {
    try {
      var u = new URL(ev.url);
      if (pending) {
        u.pathname = pending;
        u.search = "";
      } else {
        var keep = new URLSearchParams();
        u.searchParams.forEach(function (v, k) { if (/^utm_|^ref$|^source$/.test(k)) keep.set(k, v); });
        u.search = keep.toString();
      }
      u.hash = "";
      ev.url = u.href;
    } catch (e) {}
    return ev;
  });

  function send(path) {
    pending = path;
    try { window.va("pageview", {}); } finally { pending = null; }   // beforeSend runs synchronously
  }

  function track(action, detail) {
    var path = "/_action/" + clean(action) + "/" + tool() + "/" + lang() + (detail ? "/" + clean(detail) : "");
    if (window.vai) send(path); else if (queue.length < 20) queue.push(path);
  }

  window.CSA = { track: track };

  // ---- clicks: outbound links (Telegram bot, KoShorts, CreatorDirectory, YouTube), downloads, copies
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var a = t.closest("a[href]");
    if (a) {
      var href = a.getAttribute("href") || "";
      var to = /t\.me\/remtex_shorts_ai_bot/i.test(href) ? "telegram"
        : /koshorts\.vercel\.app/i.test(href) ? "koshorts"
        : /creator-directory/i.test(href) ? "creatordirectory"
        : /youtube\.com|youtu\.be/i.test(href) ? "youtube"
        : /^https?:\/\//i.test(href) && href.indexOf(location.host) < 0 ? "other" : "";
      if (to) track("click", to);
      return;
    }
    if (t.closest(".chip-demo")) { track("demo"); return; }
    if (t.closest("button[data-dl]")) { track("download", "png"); return; }
    var c = t.closest("button[data-copy]");
    if (c) track("copy", /^\d+$/.test(c.getAttribute("data-copy")) ? "title" : c.getAttribute("data-copy"));
  }, true);

  // ---- tool runs: POST /api/analyze | /api/thumbnails | /api/repurpose (background pictures are not counted)
  if (window.fetch) {
    var orig = window.fetch;
    window.fetch = function (input, init) {
      var p = orig.apply(this, arguments);
      try {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        var body = init && typeof init.body === "string" ? init.body : "";
        if (init && /post/i.test(init.method || "") && /\/api\/(analyze|thumbnails|repurpose)\b/.test(url) && body.indexOf('"bg"') < 0) {
          var kind = DEMO.test(body) ? "demo" : "own";
          p.then(function (r) { return r.clone().json(); })
            .then(function (d) { track(d && d.success ? "run" : "fail", kind); },
                  function () { track("fail", kind); });
        }
      } catch (e) {}
      return p;
    };
  }

  var s = document.createElement("script");
  s.defer = true;
  s.src = "/_vercel/insights/script.js";
  s.onload = function () {
    setTimeout(function () { while (queue.length) send(queue.shift()); }, 0);
  };
  (document.head || document.documentElement).appendChild(s);
})();
