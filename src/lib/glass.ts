// Behaviour for the glass surfaces in index.css: a specular highlight that follows the finger or
// pointer, and (Chromium only) an edge-refraction displacement map for the floating dock.

let started = false;

export function initGlass() {
  if (started || typeof window === 'undefined') return;
  started = true;
  initSpecular();
  initRefraction();
}

// One delegated listener: whichever .glass panel is under the pointer gets --mx/--my (its own
// coordinates) and --spec (how bright the highlight is). Lifting the finger fades it back out.
function initSpecular() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let active: HTMLElement | null = null;
  let frame = 0;
  let last: PointerEvent | null = null;

  const apply = () => {
    frame = 0;
    const e = last;
    if (!e) return;
    const el = (e.target as Element | null)?.closest?.('.glass, .glass-dark') as HTMLElement | null;
    if (active && active !== el) active.style.setProperty('--spec', '0');
    active = el;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
    el.style.setProperty('--spec', '1');
  };
  const queue = (e: PointerEvent) => {
    last = e;
    if (!frame) frame = requestAnimationFrame(apply);
  };
  const release = () => {
    last = null;
    if (active) active.style.setProperty('--spec', '0');
    active = null;
  };
  document.addEventListener('pointerdown', queue, { passive: true });
  document.addEventListener('pointermove', (e) => { if (e.pressure > 0 || e.pointerType === 'mouse') queue(e); }, { passive: true });
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
}

// Liquid-glass rim: a displacement map where pixels near the edge of the dock push the backdrop
// inwards, so content behind it bends at the rim like a lens. Generated once per size on a canvas.
function initRefraction() {
  const ua = navigator.userAgent;
  const chromium = /Chrome\/|Chromium\//.test(ua) && !/Edg\/|OPR\//.test(ua) && !/iPhone|iPad/.test(ua);
  if (!chromium) return;

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.innerHTML =
    '<filter id="liquid-glass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    '<feImage id="liquid-glass-map" x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="map"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="map" scale="26" xChannelSelector="R" yChannelSelector="G"/>' +
    '</filter>';
  document.body.appendChild(svg);
  const image = svg.querySelector('#liquid-glass-map') as SVGElement;

  let lastKey = '';
  const rebuild = (w: number, h: number) => {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === lastKey || w < 8 || h < 8) return;
    lastKey = key;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(canvas.width, canvas.height);
    const radius = Math.min(canvas.width, canvas.height) / 2; // the dock is a full pill
    const rim = Math.min(radius, 20); // how far in from the edge the bending reaches
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        // distance inside a rounded rectangle (signed distance, negative inside)
        const qx = Math.abs(x + 0.5 - cx) - (cx - radius);
        const qy = Math.abs(y + 0.5 - cy) - (cy - radius);
        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const dist = Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
        const depth = -dist; // distance in from the edge
        let dx = 0;
        let dy = 0;
        if (depth < rim) {
          const f = Math.pow(1 - Math.max(depth, 0) / rim, 2); // strongest at the very edge
          // outward normal of the rounded rectangle
          let nx = qx > 0 ? ox : 0;
          let ny = qy > 0 ? oy : 0;
          if (nx === 0 && ny === 0) {
            if (qx > qy) nx = 1; else ny = 1;
          }
          const len = Math.hypot(nx, ny) || 1;
          nx = (nx / len) * Math.sign(x + 0.5 - cx || 1);
          ny = (ny / len) * Math.sign(y + 0.5 - cy || 1);
          // pull the backdrop from further in, so the rim shows a compressed, magnified edge
          dx = -nx * f;
          dy = -ny * f;
        }
        const i = (y * canvas.width + x) * 4;
        img.data[i] = 128 + dx * 127;
        img.data[i + 1] = 128 + dy * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    image.setAttribute('href', canvas.toDataURL());
    document.documentElement.classList.add('has-glass-refraction');
  };

  const watch = () => {
    const el = document.querySelector('.glass-liquid') as HTMLElement | null;
    if (el) rebuild(el.offsetWidth, el.offsetHeight);
  };
  new ResizeObserver(watch).observe(document.body);
  new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  watch();
}
