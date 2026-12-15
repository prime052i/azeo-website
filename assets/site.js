// azeo website: the only script. Every page works without it; it adds the motion (only when the visitor allows motion),
// sizes the embedded tuning demo, hides a video whose files are not published yet, and renders the operator HMI tour.
"use strict";
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The tuning demo posts {type: "azeo-tuning-demo:height", height} to its parent; without this listener the iframe
  // keeps the fixed heights in site.css, which fit the tallest event.
  addEventListener("message", (e) => {
    const d = e.data;
    if (!d || d.type !== "azeo-tuning-demo:height" || !(d.height > 0)) return;
    for (const f of document.querySelectorAll("iframe.azeo-demo")) {
      if (f.contentWindow === e.source) f.style.height = Math.ceil(d.height) + "px";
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
      if (fig && note && note.classList.contains("pending")) { fig.hidden = true; note.hidden = false; }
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

  // ---- Operator HMI: the tab-by-tab gallery from assets/hmi/tour.json -------------------------------------------------
  // tour.json: {"format": "azeo.site.hmi-tour", "version": 1, "tabs": [{"title", "image", "width", "height", "alt",
  // "description", "roles": ["viewer" | "operator" | "engineer" | "administrator", ...]}, ...]} (an optional "id").
  // An entry with a missing or unknown member is left out (and said in the console); with no entry left, or no file,
  // the page shows its "being prepared" note instead of an empty space.
  const gallery = document.getElementById("hmi-gallery");
  if (gallery) {
    const pending = document.getElementById("hmi-gallery-pending");
    const ROLE_WORD = { viewer: "Viewer", operator: "Operator", engineer: "Engineer", administrator: "Administrator" };
    const KEYS = new Set(["id", "title", "image", "width", "height", "alt", "description", "roles"]);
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
    const rolesList = (ul, roles) => {
      ul.replaceChildren(...roles.map((r) => el("li", { text: ROLE_WORD[r] })));
    };
    const dialog = document.getElementById("hmi-lightbox");
    const open = (t, opener) => {
      if (!dialog || typeof dialog.showModal !== "function") { location.href = t.image; return; }
      const img = document.getElementById("hmi-lightbox-img");
      img.src = t.image; img.alt = t.alt; img.width = t.width; img.height = t.height;
      document.getElementById("hmi-lightbox-title").textContent = t.title;
      document.getElementById("hmi-lightbox-text").textContent = t.description;
      rolesList(document.getElementById("hmi-lightbox-roles"), t.roles);
      const full = document.getElementById("hmi-lightbox-full");
      if (full) full.href = t.image;
      dialog.addEventListener("close", () => opener.focus(), { once: true });
      dialog.showModal();
    };
    if (dialog) dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    const showPending = (why) => { if (why) console.warn("HMI tour: " + why); if (pending) pending.hidden = false; };
    fetch(gallery.dataset.tour, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("tour.json: HTTP " + r.status))))
      .then((tour) => {
        if (!tour || tour.format !== "azeo.site.hmi-tour" || tour.version !== 1 || !Array.isArray(tour.tabs)) throw new Error("tour.json: not an azeo.site.hmi-tour version 1");
        const tabs = tour.tabs.filter((t, i) => { const why = valid(t); if (why) console.warn(`HMI tour: tab ${i + 1} left out: ${why}`); return !why; });
        if (!tabs.length) throw new Error("tour.json: no tab to show");
        const items = tabs.map((t, i) => {
          const img = el("img", { src: t.image, alt: t.alt, width: t.width, height: t.height, loading: "lazy", decoding: "async" });
          // the button's name is "Open larger:" and the picture's alt text, so screen readers hear the description
          const button = el("button", { type: "button", class: "shot-button" }, [el("span", { class: "visually-hidden", text: "Open larger: " }), img]);
          button.addEventListener("click", () => open(t, button));
          const roles = el("ul", { class: "roles", "aria-label": "Roles" });
          rolesList(roles, t.roles);
          const rolesRow = el("div", { class: "roles-row" }, [el("span", { class: "roles-label", "aria-hidden": "true", text: "Roles:" }), roles]);
          const h3 = el("h3", {}, [el("span", { class: "num", "aria-hidden": "true", text: String(i + 1) }), t.title]);
          return el("li", { class: `card hmi-tab ${ACCENTS[i % ACCENTS.length]}` }, [button, el("div", { class: "shot-body" }, [h3, el("p", { text: t.description }), rolesRow])]);
        });
        gallery.replaceChildren(...items);
        reveal(items);
      })
      .catch((e) => showPending(e && e.message));
  }
})();
