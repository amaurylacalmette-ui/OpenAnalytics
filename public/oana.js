/**
 * OpenAnalytics tracking script — lightweight, cookieless.
 * Usage:
 *   <script async defer src="https://your-oana-host/oana.js" data-domain="yoursite.com"></script>
 * Custom events:
 *   window.oana('Signed Up')
 *   or mark up buttons with data-oana-event="Signed Up"
 */
(function () {
  if (window.oanaLoaded) return;
  window.oanaLoaded = true;

  var script =
    document.currentScript ||
    (function () {
      var all = document.getElementsByTagName("script");
      for (var i = all.length - 1; i >= 0; i--) {
        if (all[i].src && all[i].src.indexOf("oana.js") !== -1) return all[i];
      }
      return null;
    })();

  var domain = script ? script.getAttribute("data-domain") : location.hostname;
  var endpoint = (function () {
    var src = script && script.src ? script.src : "";
    if (!src) return "/api/track";
    try {
      return new URL(src).origin + "/api/track";
    } catch (e) {
      return "/api/track";
    }
  })();

  // opt-out support
  try {
    if (window.localStorage.getItem("oa_ignore") === "1") return;
  } catch (e) {}

  function vid() {
    try {
      var v = sessionStorage.getItem("oa_vid");
      if (!v) {
        v = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem("oa_vid", v);
      }
      return v;
    } catch (e) {
      return "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

  var sidSeed = null;
  try {
    sidSeed = sessionStorage.getItem("oa_sid");
    if (!sidSeed) {
      sidSeed = "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem("oa_sid", sidSeed);
    }
  } catch (e) {
    sidSeed = "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function tz() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch (e) {
      return "";
    }
  }

  function send(payload) {
    payload.d = domain;
    payload.id = vid();
    payload.sid = sidSeed;
    payload.tz = tz();
    payload.scr = window.screen ? window.screen.width + "x" + window.screen.height : "";
    try {
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(function () {});
    } catch (e) {}
  }

  function pageview() {
    send({
      n: "pageview",
      u: location.pathname + location.search,
      r: document.referrer || "",
    });
  }

  // SPA navigation hooks
  var push = history.pushState;
  if (push) {
    history.pushState = function () {
      push.apply(history, arguments);
      pageview();
    };
    window.addEventListener("popstate", pageview);
  }

  // custom events
  window.oana = function (name) {
    if (!name) return;
    send({ n: String(name).slice(0, 64), u: location.pathname + location.search, r: document.referrer || "" });
  };

  document.addEventListener(
    "click",
    function (ev) {
      var el = ev.target;
      while (el && el !== document.body) {
        if (el.getAttribute && el.getAttribute("data-oana-event")) {
          window.oana(el.getAttribute("data-oana-event"));
          return;
        }
        el = el.parentNode;
      }
    },
    true
  );

  if (document.visibilityState === "prerender") {
    document.addEventListener("visibilitychange", function onVis() {
      if (document.visibilityState === "visible") {
        document.removeEventListener("visibilitychange", onVis);
        pageview();
      }
    });
  } else {
    pageview();
  }
})();
