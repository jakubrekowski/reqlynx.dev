/**
 * Linki do sekcji: przez ekran przejeżdża płaska taśma smyczy z nazwą sekcji
 * i podmienia stary widok na nowy.
 *
 * Skrypt trafia do <head> wprost (zob. Base.astro), bo przy przejściu z innej strony
 * musi zdążyć przed jej pierwszą klatką. Bez View Transitions link działa zwyczajnie.
 */
(() => {
  const TIME = 750;
  const EASING = 'cubic-bezier(.6, 0, .25, 1)';
  const TILT = 3; // stopnie
  const KEY = 'strap';
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let running = null;

  const div = (name, parent) => {
    const el = document.createElement('div');
    el.className = name;
    parent.append(el);
    return el;
  };

  const makeStrap = (label) => {
    const layer = div('wipe', document.body);
    layer.setAttribute('aria-hidden', 'true');
    const strap = div('wipe-strap', layer);
    const text = div('wipe-text', strap);
    text.textContent = `${label}\u00a0\u00a0\u00a0`.repeat(Math.ceil(120 / (label.length + 3)));
    return { layer, strap, text };
  };

  /** Taśma jedzie z dołu do góry: nad nią jest jeszcze stary widok, pod nią już nowy. */
  const animate = ({ layer, strap, text }) => {
    const width = layer.clientWidth;
    const rise = (width / 2) * Math.tan((TILT * Math.PI) / 180);
    const margin = strap.offsetHeight / 2 + rise + 10;
    const path = [layer.clientHeight + margin, -margin];
    // na telefonie zrzut strony obejmuje też pasek adresu, a warstwa nie
    const box = new DOMMatrix(getComputedStyle(root, '::view-transition-group(wipe)').transform);
    const above = (y) => `polygon(0 -100vh, 100% -100vh, 100% ${y + box.f - rise}px, 0 ${y + box.f + rise}px)`;

    const options = { duration: TIME, easing: EASING, fill: 'both' };
    strap.animate(path.map((y) => ({ transform: `translateY(${y - strap.offsetHeight / 2}px) rotate(${-TILT}deg)` })), options);
    text.animate([{ transform: 'none' }, { transform: `translateX(${-width * 0.35}px)` }], options);
    root.animate(path.map((y) => ({ clipPath: above(y) })), { ...options, pseudoElement: '::view-transition-old(root)' });
  };

  const play = (transition, getParts) => {
    running = transition;
    transition.ready.then(() => animate(getParts())).catch(() => {});
    transition.finished.catch(() => {}).then(() => {
      getParts()?.layer.remove();
      if (running !== transition) return; // w trakcie kliknięto kolejny link
      running = null;
      root.classList.remove('is-wiping');
    });
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href*="#"]');
    if (!link || link.target || link.origin !== location.origin || link.hash.length < 2) return;
    if (still.matches || !document.startViewTransition) return;
    const { hash } = link;
    const label = (document.querySelector(`.top nav a[href$="${CSS.escape(hash).replace('\\#', '#')}"]`) ?? link).textContent.trim();

    if (link.pathname !== location.pathname) {
      try { sessionStorage.setItem(KEY, JSON.stringify({ hash, label })); } catch {}
      return;
    }
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    event.preventDefault();
    root.classList.add('is-wiping');
    let parts;
    const transition = document.startViewTransition(() => {
      if (location.hash !== hash) history.pushState(null, '', hash);
      target.scrollIntoView({ behavior: 'instant' });
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
      parts = makeStrap(label);
    });
    play(transition, () => parts);
  });

  const waiting = () => {
    try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
  };
  addEventListener('pageswap', (event) => {
    const next = waiting();
    const url = event.activation?.entry?.url;
    if (event.viewTransition && next && url && new URL(url).hash === next.hash) root.classList.add('is-wiping');
    else try { sessionStorage.removeItem(KEY); } catch {}
  });
  addEventListener('pagereveal', (event) => {
    root.classList.remove('is-wiping'); // powrót przyciskiem wstecz
    const next = waiting();
    try { sessionStorage.removeItem(KEY); } catch {}
    if (!event.viewTransition || !next || next.hash !== location.hash || !document.body) return;
    root.classList.add('is-wiping');
    const parts = makeStrap(next.label);
    play(event.viewTransition, () => parts);
  });
})();
