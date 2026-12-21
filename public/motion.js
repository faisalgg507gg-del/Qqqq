(() => {
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const menu = $("menu"),
    nav = $("nav");
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("open", open);
  }
  menu.onclick = () => setMenu(!nav.classList.contains("open"));
  document.addEventListener("click", (e) => {
    if (nav.classList.contains("open") && !menu.contains(e.target))
      setMenu(false);
  });
  document.addEventListener("focusin", (e) => {
    if (
      nav.classList.contains("open") &&
      !menu.contains(e.target) &&
      !nav.contains(e.target)
    )
      setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    }
  });
  // Keep native details semantics and let rapid taps reverse the active animation.
  for (const detail of document.querySelectorAll(".answers details")) {
    const summary = detail.querySelector("summary"),
      answer = detail.querySelector(".answer");
    if (!answer.animate) continue;
    let animation = null;
    function settle() {
      animation.onfinish = null;
      animation.cancel();
      detail.open = !detail.classList.contains("closing");
      detail.classList.remove("closing");
      answer.style.overflow = "";
      answer.inert = false;
      animation = null;
      request();
    }
    summary.addEventListener("click", (event) => {
      if (calm.matches || event.defaultPrevented) return;
      event.preventDefault();
      if (animation) {
        answer.inert = detail.classList.toggle("closing");
        animation.reverse();
        return;
      }
      const closing = detail.open;
      detail.classList.toggle("closing", closing);
      answer.inert = closing;
      detail.open = true;
      answer.style.overflow = "hidden";
      const frames = [
        { height: "0px", opacity: 0, transform: "translateY(-5px)" },
        {
          height: answer.offsetHeight + "px",
          opacity: 1,
          transform: "translateY(0)",
        },
      ];
      animation = answer.animate(closing ? frames.reverse() : frames, {
        duration: closing ? 235 : 310,
        easing: "cubic-bezier(.25,.65,.25,1)",
        fill: "both",
      });
      animation.onfinish = settle;
    });
    calm.addEventListener("change", () => {
      if (calm.matches && animation) settle();
    });
  }
  const slider = $("wipe"),
    viewport = $("viewport"),
    low = $("beforePic"),
    high = $("scenePic");
  const left = viewport.querySelector(".left"),
    right = viewport.querySelector(".right");
  function draw() {
    const x = Number(slider.value),
      w = viewport.clientWidth;
    viewport.style.setProperty("--cut", x + "%");
    left.hidden = (w * x) / 100 < 74;
    right.hidden = (w * (100 - x)) / 100 < 74;
    slider.setAttribute("aria-valuetext", x + "٪ قبل، " + (100 - x) + "٪ بعد");
  }
  slider.addEventListener("input", draw);
  slider.addEventListener("change", draw);
  draw();
  // The native range control is always physical left-to-right, including in RTL layouts.
  const original = [low.getAttribute("src"), high.getAttribute("src")];
  let generation = 0,
    active = [];
  async function loadArt() {
    if (
      location.hostname !== "7lm.online" &&
      !location.hostname.endsWith(".workers.dev")
    )
      return;
    const task = ++generation,
      blobs = [];
    try {
      const [before, after] = await Promise.all(
        ["/cover-before", "/cover"].map(async (p) => {
          const r = await fetch(p, { cache: "no-store" });
          if (r.status === 204) return null;
          if (!r.ok || !r.headers.get("content-type")?.startsWith("image/"))
            throw Error("cover");
          return r.blob();
        }),
      );
      if (task !== generation) return;
      const sources = [before, after].map((file, i) => {
        if (!file) return original[i];
        const url = URL.createObjectURL(file);
        blobs.push(url);
        return url;
      });
      if (blobs.length)
        await Promise.all(
          sources.map((src) => {
            const img = new Image();
            img.src = src;
            return img.decode();
          }),
        );
      if (task !== generation) return;
      low.src = sources[0];
      high.src = sources[1];
      active.forEach((url) => URL.revokeObjectURL(url));
      active = blobs;
    } catch {
    } finally {
      if (blobs !== active) blobs.forEach((url) => URL.revokeObjectURL(url));
    }
  }
  window.addEventListener("cover-changed", loadArt);
  loadArt();
  const rows = [...document.querySelectorAll(".feature")];
  if (typeof IntersectionObserver !== "undefined" && !calm.matches) {
    const cards = document.querySelector(".platforms");
    const entrance = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        cards.classList.add("arrived");
        entrance.disconnect();
      },
      { rootMargin: "0px 0px 16px" },
    );
    entrance.observe(cards);
  }
  // Only the source moves. In the listener's frame of reference, north is straight ahead.
  const spatialMap = $("spatialMap"),
    source = $("soundSource");
  const bearings = Array.from(spatialMap.querySelectorAll("[data-bearing]"));
  const restAngle = 51,
    lap = 4800;
  let frame = null,
    began = null,
    visible = false,
    marked = -1;
  function point(angle) {
    const side = Math.floor((angle + 45) / 90) % 4;
    source.setAttribute(
      "transform",
      "rotate(" + angle.toFixed(2) + " 220 220)",
    );
    if (side !== marked) {
      bearings.forEach((label) =>
        label.classList.toggle("lit", Number(label.dataset.bearing) === side),
      );
      marked = side;
    }
  }
  function orbit(time) {
    if (began === null) began = time;
    const p = Math.min(1, Math.max(0, (time - began) / lap));
    if (p === 1) {
      frame = null;
      point(restAngle);
      return;
    }
    point(
      restAngle +
        360 * (p - (Math.sin(2 * Math.PI * p) / (2 * Math.PI)) * 0.53),
    );
    frame = requestAnimationFrame(orbit);
  }
  function syncOrbit() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    began = null;
    point(restAngle);
    if (visible && !calm.matches && !document.hidden)
      frame = requestAnimationFrame(orbit);
  }
  if (typeof IntersectionObserver !== "undefined") {
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        // Avoid restarting the lap on small scrolls near the edge of the screen.
        if (!visible && last.intersectionRatio >= 0.42) {
          visible = true;
          syncOrbit();
        } else if (visible && !last.isIntersecting) {
          visible = false;
          syncOrbit();
        }
      },
      { threshold: [0, 0.42] },
    );
    observer.observe(spatialMap);
    document.addEventListener("visibilitychange", syncOrbit);
    calm.addEventListener("change", syncOrbit);
  }
  point(restAngle);
  let busy = false;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function paint() {
    busy = false;
    const h = innerHeight,
      still = calm.matches,
      y = scrollY;
    const tops = rows.map((row) => row.getBoundingClientRect().top);
    $("reading").style.transform =
      "scaleX(" +
      clamp(y / Math.max(1, document.documentElement.scrollHeight - h)) +
      ")";
    rows.forEach((row, i) => {
      const p =
        still || row.contains(document.activeElement)
          ? 1
          : clamp((h - tops[i]) / Math.min(260, h * 0.38));
      row.style.setProperty("--reveal", String(0.35 + 0.65 * p));
      row.style.setProperty("--offset", (1 - p) * 18 + "px");
      row.style.setProperty("--progress", Math.round(p * 100) + "%");
    });
  }
  function request() {
    if (!busy) {
      busy = true;
      requestAnimationFrame(paint);
    }
  }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", () => {
    draw();
    request();
  });
  window.addEventListener("pageshow", request);
  document.addEventListener("toggle", request, true);
  if (typeof ResizeObserver !== "undefined")
    new ResizeObserver(request).observe(document.body);
  document.addEventListener("focusin", request);
  calm.addEventListener("change", request);
  if (document.fonts) document.fonts.ready.then(request);
  request();
})();
