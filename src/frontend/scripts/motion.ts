// Load enhancement libraries after the document; the server-rendered page is always usable.
const preference = matchMedia('(prefers-reduced-motion: reduce)');
let dispose: (() => void) | undefined;
let generation = 0;

async function start() {
  const current = ++generation;
  dispose?.();
  dispose = undefined;
  if (document.body.classList.contains('owner-page') || preference.matches) return;
  try {
    const { mountMotion } = await import('./motion-effects');
    await document.fonts.ready;
    if (current !== generation || preference.matches) return;
    dispose = mountMotion();
  } catch {
    // Animation/network failures must not affect navigation or readable content.
  }
}

preference.addEventListener('change', start);
window.addEventListener('pagehide', () => { generation++; dispose?.(); dispose = undefined; });
window.addEventListener('pageshow', event => { if (event.persisted) void start(); });
if (document.readyState === 'complete') void start();
else window.addEventListener('load', () => { void start(); }, { once: true });
