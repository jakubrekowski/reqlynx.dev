/** Ładuje demo dopiero, gdy jego sekcja zbliża się do ekranu. */
const all = import.meta.glob(['./*.js', '!./index.js', '!./kit.js']);
const stage = document.querySelector('[data-demo]');
if (stage)
  new IntersectionObserver(
    async (entries, observer) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      const demo = await all[`./${stage.dataset.demo}.js`]();
      demo.default(stage);
      stage.dataset.ready = '';
    },
    { rootMargin: '900px' },
  ).observe(stage);
