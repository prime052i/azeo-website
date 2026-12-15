// azeo website: the only script. Every page works without it; it adds the motion (only when the visitor allows motion),
// sizes the embedded tuning demo, hides a video whose files are not published yet, and runs the operator HMI tour:
// the video's chapters, the tab-by-tab gallery, its lightbox and the addresses (#video, #chapter-x, #tab-id, #view-tab-id).
"use strict";
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The tuning demo posts {type: "azeo-tuning-demo:height", height} to its parent; without this listener the iframe
  // keeps the fixed heights in site.css, which fit the tallest event.
  // When the address names a place below the frame (demo.html#after-try), the browser jumps there before the frame
  // has its height; jump again after each resize until the visitor scrolls, clicks or presses a key themselves.
  let visitorMoved = false;
  for (const ev of ["wheel", "touchstart", "keydown", "mousedown"]) addEventListener(ev, () => { visitorMoved = true; }, { once: true, passive: true });
  addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.type !== "azeo-tuning-demo:height" || !(d.height > 0)) return;
    for (const f of document.querySelectorAll("iframe.azeo-demo")) {
      if (f.contentWindow !== e.source) continue;
      const h = Math.ceil(d.height) + "px";
      if (f.style.height === h) continue;
      f.style.height = h;
      const id = decodeURIComponent(location.hash.slice(1));
      const target = id && document.getElementById(id);
      if (target && !visitorMoved && f.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) target.scrollIntoView();
    }
  });

  // A video marked data-optional that cannot be loaded (its files not published yet) is replaced by the note after it,
  // so visitors never see an empty black player.
  for (const v of document.querySelectorAll("video[data-optional]")) {
    const sources = v.querySelectorAll("source");
    const last = sources[sources.length - 1];
    const showNote = () => {
      const fig = v.closest("figure");
      const note = fig && fig.nextElementSibling;
      if (fig && note && note.classList.contains("pending")) {
        fig.hidden = true; note.hidden = false;
        for (const c of document.querySelectorAll(".chapters")) c.hidden = true;
      }
    };
    if (last) last.addEventListener("error", showNote);
    v.addEventListener("error", showNote);
    if (v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) showNote();
  }

  // ---- Scroll reveal and counters ----------------------------------------------------------------------------------
  // Only parts that start below the fold are hidden, so nothing the visitor already sees ever blinks.
  const canObserve = "IntersectionObserver" in window && !still;
  const countUp = (el) => {
    const end = Number(el.dataset.count);
    if (!Number.isFinite(end) || end < 1) return;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 900);
      el.textContent = String(Math.round(end * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const observer = canObserve ? new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      observer.unobserve(el);
      if (el.classList.contains("reveal-wait")) {
        el.classList.add("reveal-in");
        el.classList.remove("reveal-wait");
        el.addEventListener("transitionend", () => { el.classList.remove("reveal-in"); el.style.transitionDelay = ""; }, { once: true });
      }
      for (const n of el.querySelectorAll("[data-count]")) countUp(n);
      if (el.matches("[data-count]")) countUp(el);
    }
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  const reveal = (els) => {
    if (!observer) return;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight) {
        const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.tagName === el.tagName) : [];
        el.style.transitionDelay = Math.min(sibs.indexOf(el), 5) * 70 + "ms";
        el.classList.add("reveal-wait");
      }
      observer.observe(el);
    }
  };
  reveal(document.querySelectorAll("main .section .card, main .component, main .workflow, main .facts li, main .section figure.video, main .note"));

  // ---- Workflow progress line ---------------------------------------------------------------------------------------
  for (const wf of document.querySelectorAll(".workflow")) {
    if (still) break; // the line stays full and every step lit
    const steps = [...wf.querySelectorAll(".steps li")];
    wf.classList.add("js-progress");
    let queued = false;
    const update = () => {
      queued = false;
      const r = wf.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.25)));
      wf.style.setProperty("--p", p.toFixed(3));
      steps.forEach((li, i) => li.classList.toggle("lit", p >= (i + 0.5) / steps.length));
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  }

  // ---- Operator HMI: chapters of the tour video ---------------------------------------------------------------------
  // Each chapter link is <a id="chapter-x" data-start="s" href="video.mp4#t=s">: without the script it opens the file at
  // that time; with it, it seeks the player on the page and plays (the video has no sound, so play() is allowed).
  const video = document.getElementById("hmi-video");
  const CHAPTERS = new Map();
  for (const a of document.querySelectorAll(".chapters a[data-start]")) {
    const start = Number(a.dataset.start);
    if (a.id.startsWith("chapter-") && Number.isFinite(start)) CHAPTERS.set(a.id.slice(8), { start, time: a.querySelector(".t").textContent, a });
  }
  const seek = (start, play) => {
    if (!video || video.closest("[hidden]")) return;
    const go = () => { video.currentTime = start; if (play) video.play().catch(() => {}); };
    if (video.readyState >= 1) go(); else video.addEventListener("loadedmetadata", go, { once: true });
    video.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
  };
  // A jump from a card or a picture ("Watch this part") adds a history entry and a link back to the card, so Back and
  // the link both return to where the visitor was; a jump from the chapter list replaces the address.
  let backLink = null;
  if (video) {
    const fig = video.closest("figure");
    backLink = document.createElement("p");
    backLink.className = "back-to-card";
    backLink.hidden = true;
    backLink.append(document.createElement("a"));
    if (fig) fig.after(backLink);
    backLink.firstChild.addEventListener("click", (e) => {
      if (backLink.dataset.pushed === location.hash && history.length > 1) { e.preventDefault(); history.back(); }
    });
  }
  const hideBack = () => { if (backLink) { backLink.hidden = true; backLink.dataset.pushed = ""; } };
  const playChapter = (id, back) => {
    seek(CHAPTERS.get(id).start, true);
    if (back) {
      history.replaceState(null, "", "#" + back.id);
      history.pushState(null, "", "#chapter-" + id);
      const a = backLink.firstChild;
      a.href = "#" + back.id; a.textContent = "Back to " + back.title;
      backLink.dataset.pushed = "#chapter-" + id;
      backLink.hidden = false;
    } else {
      history.replaceState(history.state, "", "#chapter-" + id);
      hideBack();
    }
    video.focus({ preventScroll: true });
  };
  let closeLightbox = null; // set by the gallery: closes the open picture before a jump into the video, gives its card
  let cardOf = null; // set by the gallery: the card {id, title} a link sits in
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#chapter-"], .chapters a[data-start]');
    if (!a || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const id = a.matches(".chapters a") ? a.id.slice(8) : a.getAttribute("href").slice(9);
    if (!CHAPTERS.has(id) || !video) return;
    e.preventDefault();
    let back = null;
    if (!a.closest(".chapters")) back = (closeLightbox && closeLightbox()) || (cardOf && cardOf(a)) || null;
    playChapter(id, back);
  });
  if (video && CHAPTERS.size) {
    // mark the chapter that is playing
    let shown = null;
    video.addEventListener("timeupdate", () => {
      let now = null;
      for (const c of CHAPTERS.values()) if (c.start <= video.currentTime + 0.05) now = c;
      if (now === shown) return;
      if (shown) shown.a.removeAttribute("aria-current");
      if (now) now.a.setAttribute("aria-current", "true");
      shown = now;
    });
  }
  // #chapter-x and #t=seconds in the address: seek there and show the player, without playing
  const routeVideo = (e) => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (backLink && !backLink.hidden && backLink.dataset.pushed !== location.hash) hideBack();
    if (h.startsWith("chapter-") && CHAPTERS.has(h.slice(8))) seek(CHAPTERS.get(h.slice(8)).start, false);
    else if (/^t=\d+(\.\d+)?$/.test(h)) seek(Number(h.slice(2)), false);
  };
  // on arrival, after the browser's own jump to the chapter's link in the list
  if (document.readyState === "complete") routeVideo(null); else addEventListener("load", () => routeVideo(null), { once: true });
  addEventListener("hashchange", (e) => { if (!/#view-/.test(e.oldURL)) routeVideo(e); });

  // ---- Operator HMI: the tab-by-tab gallery from assets/hmi/tour.json -------------------------------------------------
  // tour.json: {"format": "azeo.site.hmi-tour", "version": 1, "tabs": [{"title", "image", "width", "height", "alt",
  // "description", "roles": ["viewer" | "operator" | "engineer" | "administrator", ...]}, ...]}, with an optional "id"
  // (the card's address, #id, and the picture's, #view-id) and an optional "chapter" (a chapter id of the video).
  // An entry with a missing or unknown member is left out (and said in the console); with no entry left, or no file,
  // the page shows its "being prepared" note instead of an empty space.
  const gallery = document.getElementById("hmi-gallery");
  if (gallery) {
    const pending = document.getElementById("hmi-gallery-pending");
    const ROLE_WORD = { viewer: "Viewer", operator: "Operator", engineer: "Engineer", administrator: "Administrator" };
    const KEYS = new Set(["id", "chapter", "title", "image", "width", "height", "alt", "description", "roles"]);
    const ACCENTS = ["ac-operate", "ac-ctrl", "ac-models", "ac-data", "ac-deploy", "ac-history"];
    const valid = (t) => {
      if (!t || typeof t !== "object") return "not an object";
      for (const k of Object.keys(t)) if (!KEYS.has(k)) return `unknown member "${k}"`;
      for (const k of ["title", "alt", "description"]) if (typeof t[k] !== "string" || !t[k].trim()) return `no ${k}`;
      if (typeof t.image !== "string" || !/^assets\/hmi\/[A-Za-z0-9._-]+\.(png|jpe?g|webp)$/.test(t.image)) return "image not under assets/hmi/";
      if (!(Number.isInteger(t.width) && t.width > 0 && Number.isInteger(t.height) && t.height > 0)) return "no width and height";
      if (!Array.isArray(t.roles) || !t.roles.length || !t.roles.every((r) => r in ROLE_WORD)) return "roles not known";
      return "";
    };
    const el = (tag, props = {}, kids = []) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(props)) if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v);
      for (const c of kids) e.append(c);
      return e;
    };
    const rolesList = (ul, roles) => ul.replaceChildren(...roles.map((r) => el("li", { text: ROLE_WORD[r] })));
    const watchLabel = (c) => `Watch this part (${c.time})`;
    const cards = []; // {t, hid, li, button, h3}
    const byId = new Map();

    // The lightbox: one picture at a time, Previous and Next (buttons, arrow keys, a swipe), its own address #view-id.
    const dialog = document.getElementById("hmi-lightbox");
    const $ = (id) => document.getElementById(id);
    let cur = -1, pushed = false, byHistory = false, closeTo = null, refocus = null;
    // On a narrow screen the picture fits the width; Zoom shows it at a readable size, to pan with a finger.
    const zoomBtn = $("hmi-lightbox-zoom");
    const setZoom = (on) => {
      if (!dialog) return;
      dialog.querySelector(".lightbox-shot").classList.toggle("zoomed", on);
      if (zoomBtn) { zoomBtn.setAttribute("aria-pressed", String(on)); zoomBtn.textContent = on ? "Fit to screen" : "Zoom in"; }
    };
    if (zoomBtn) zoomBtn.addEventListener("click", () => setZoom(zoomBtn.getAttribute("aria-pressed") !== "true"));
    const show = (i) => {
      cur = i;
      const { t } = cards[i];
      const img = $("hmi-lightbox-img");
      img.src = t.image; img.alt = t.alt; img.width = t.width; img.height = t.height;
      $("hmi-lightbox-title").textContent = t.title;
      $("hmi-lightbox-count").textContent = `${i + 1} of ${cards.length}`;
      $("hmi-lightbox-text").textContent = t.description;
      rolesList($("hmi-lightbox-roles"), t.roles);
      $("hmi-lightbox-full").href = t.image;
      setZoom(false);
      const c = CHAPTERS.get(t.chapter), watch = $("hmi-lightbox-watch");
      watch.hidden = !c;
      if (c) { watch.href = "#chapter-" + t.chapter; watch.textContent = watchLabel(c); }
      const prev = $("hmi-lightbox-prev"), next = $("hmi-lightbox-next");
      prev.disabled = i === 0; next.disabled = i === cards.length - 1;
      if (i > 0) prev.setAttribute("aria-label", "Previous: " + cards[i - 1].t.title); else prev.removeAttribute("aria-label");
      if (i < cards.length - 1) next.setAttribute("aria-label", "Next: " + cards[i + 1].t.title); else next.removeAttribute("aria-label");
      if (document.activeElement && document.activeElement.disabled) (i === 0 ? next : prev).focus();
    };
    const openAt = (i, how) => {
      if (!dialog || typeof dialog.showModal !== "function") { location.href = cards[i].t.image; return; }
      show(i);
      refocus = null;
      const hid = cards[i].hid;
      if (hid && how === "push") { history.pushState({ lightbox: 1 }, "", "#view-" + hid); pushed = true; }
      else if (hid && how === "replace") { history.replaceState(null, "", "#view-" + hid); pushed = false; }
      else pushed = how === "hash"; // opened by following a #view- link: Back leaves it
      if (!dialog.open) dialog.showModal();
    };
    const step = (d) => {
      const i = cur + d;
      if (!dialog.open || i < 0 || i >= cards.length) return;
      show(i);
      if (cards[i].hid) history.replaceState(history.state, "", "#view-" + cards[i].hid);
    };
    if (dialog) {
      closeLightbox = () => {
        if (!dialog.open) return null;
        const c = cards[cur];
        // the close event comes later than the jump's pushState: set the address now and let the event leave it
        history.replaceState(null, "", c && c.hid ? "#" + c.hid : location.pathname + location.search);
        closeTo = true;
        dialog.close();
        return c && c.hid ? { id: c.hid, title: c.t.title } : null;
      };
      dialog.addEventListener("close", () => {
        const c = cards[cur];
        if (closeTo) { /* a jump into the video set the address and takes the focus */ }
        else {
          if (!byHistory) {
            if (pushed) { history.back(); refocus = c && c.button; } // focused again on the hashchange Back causes
            else history.replaceState(null, "", c && c.hid ? "#" + c.hid : location.pathname + location.search);
          }
          if (c) c.button.focus();
        }
        pushed = byHistory = false; closeTo = null;
      });
      dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
      $("hmi-lightbox-prev").addEventListener("click", () => step(-1));
      $("hmi-lightbox-next").addEventListener("click", () => step(1));
      dialog.addEventListener("keydown", (e) => {
        if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.altKey && !e.target.matches("input, textarea, select")) {
          e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); return;
        }
        if (e.key !== "Tab") return; // keep Tab inside the picture's window
        const f = [...dialog.querySelectorAll("a[href]:not([hidden]), button:not([disabled])")].filter((x) => x.getClientRects().length);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      });
      const shot = dialog.querySelector(".lightbox-shot");
      let sx = null, sy = 0;
      shot.addEventListener("pointerdown", (e) => { sx = shot.classList.contains("zoomed") ? null : e.clientX; sy = e.clientY; });
      shot.addEventListener("pointercancel", () => { sx = null; });
      shot.addEventListener("pointerup", (e) => {
        if (sx === null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
      });
    }

    // #id goes to the card, #view-id opens its picture; Back closes an open picture instead of leaving the page.
    cardOf = (a) => {
      const li = a.closest("li.hmi-tab[id]");
      const i = li ? byId.get(li.id) : undefined;
      return i === undefined ? null : { id: li.id, title: cards[i].t.title };
    };
    const goCard = (i) => {
      cards[i].li.scrollIntoView({ block: "start" });
      cards[i].h3.focus({ preventScroll: true });
    };
    const route = (e) => {
      if (refocus) { refocus.focus(); refocus = null; } // Back moved the focus to the page; give it to the card again
      const h = decodeURIComponent(location.hash.slice(1));
      const view = h.startsWith("view-") && byId.has(h.slice(5)) ? byId.get(h.slice(5)) : -1;
      if (view >= 0) {
        if (!dialog || !dialog.open) { cards[view].li.scrollIntoView({ block: "start" }); openAt(view, e ? "hash" : "replace"); }
        else if (view !== cur) show(view);
        return;
      }
      if (dialog && dialog.open) { byHistory = true; dialog.close(); return; }
      if (e && /#view-/.test(e.oldURL || "")) return;
      if (byId.has(h)) goCard(byId.get(h));
      // on arrival the browser jumped before the cards made the page long enough: jump again (#tour, #video)
      else if (!e && h && !h.startsWith("chapter-") && document.getElementById(h)) document.getElementById(h).scrollIntoView();
    };

    const showPending = (why) => { if (why) console.warn("HMI tour: " + why); if (pending) pending.hidden = false; };
    fetch(gallery.dataset.tour, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("tour.json: HTTP " + r.status))))
      .then((tour) => {
        if (!tour || tour.format !== "azeo.site.hmi-tour" || tour.version !== 1 || !Array.isArray(tour.tabs)) throw new Error("tour.json: not an azeo.site.hmi-tour version 1");
        const tabs = tour.tabs.filter((t, i) => { const why = valid(t); if (why) console.warn(`HMI tour: tab ${i + 1} left out: ${why}`); return !why; });
        if (!tabs.length) throw new Error("tour.json: no tab to show");
        tabs.forEach((t, i) => {
          let hid = "";
          if (typeof t.id === "string") {
            if (/^[a-z0-9-]+$/.test(t.id) && !byId.has(t.id) && !document.getElementById(t.id)) hid = t.id;
            else console.warn(`HMI tour: tab ${i + 1}: id "${t.id}" not used (not a-z, 0-9 and -, or taken)`);
          }
          if (t.chapter !== undefined && !CHAPTERS.has(t.chapter)) console.warn(`HMI tour: tab ${i + 1}: no chapter "${t.chapter}"`);
          const n = i + 1, img = el("img", { src: t.image, alt: t.alt, width: t.width, height: t.height, loading: "lazy", decoding: "async" });
          const desc = el("p", { id: `hmi-tab-${n}-text`, text: t.description });
          const button = el("button", { type: "button", class: "shot-button", "aria-label": "Open larger: " + t.title, "aria-describedby": desc.id }, [img]);
          button.addEventListener("click", () => openAt(i, "push"));
          const roles = el("ul", { class: "roles", "aria-label": "Roles" });
          rolesList(roles, t.roles);
          const h3 = el("h3", { tabindex: "-1" }, [el("span", { class: "num", "aria-hidden": "true", text: String(n) }), t.title]);
          const body = [h3, desc, el("div", { class: "roles-row" }, [el("span", { class: "roles-label", "aria-hidden": "true", text: "Roles:" }), roles])];
          const c = CHAPTERS.get(t.chapter);
          if (c) body.push(el("p", { class: "watch-row" }, [el("a", { class: "watch-part", href: "#chapter-" + t.chapter, text: watchLabel(c) })]));
          const li = el("li", { class: `card hmi-tab ${ACCENTS[i % ACCENTS.length]}` }, [button, el("div", { class: "shot-body" }, body)]);
          if (hid) { li.id = hid; byId.set(hid, i); }
          cards.push({ t, hid, li, button, h3 });
        });
        gallery.replaceChildren(...cards.map((c) => c.li));
        // the list of screens to jump to
        const jump = document.getElementById("hmi-jump");
        const linked = cards.filter((c) => c.hid);
        if (jump && linked.length) {
          jump.replaceChildren(el("ul", {}, linked.map((c) => el("li", {}, [el("a", { href: "#" + c.hid, text: c.t.title })]))));
          jump.hidden = false;
        }
        if (!location.hash) reveal(cards.map((c) => c.li)); // a card the address points at never starts hidden
        route(null);
        addEventListener("hashchange", route);
        addEventListener("popstate", () => {
          const h = location.hash.slice(1);
          const v = h.startsWith("view-") && byId.has(h.slice(5));
          if (dialog && dialog.open && !v) { byHistory = true; dialog.close(); }
        });
      })
      .catch((e) => showPending(e && e.message));
  }
})();
