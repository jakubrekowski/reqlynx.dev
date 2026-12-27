/**
 * Przejścia między stronami (View Transitions między dokumentami).
 * Elementy o tej samej nazwie na obu stronach płynnie zmieniają się jeden w drugi:
 *   shot   zrzut ekranu i główny obraz projektu
 *   title  nazwa projektu i nagłówek strony
 * Przeglądarka bez tej funkcji po prostu otwiera stronę.
 */
let chosen = null; // kliknięty link
let undo = []; // przywraca stronę, gdy użytkownik do niej wróci

const named = (el, name) => {
  const before = el.style.viewTransitionName;
  el.style.viewTransitionName = name;
  undo.push(() => (el.style.viewTransitionName = before));
};
const restore = () => {
  undo.forEach((fn) => fn());
  undo = [];
};

document.addEventListener('click', (event) => {
  chosen = event.target.closest?.('a') ?? null;
});

addEventListener('pageswap', (event) => {
  const link = chosen;
  chosen = null;
  if (!event.viewTransition || !link) return;
  restore();
  const parts = link.querySelectorAll('[data-morph]');
  if (!parts.length && !link.takeApart) return;
  // ta strona może już mieć własny nagłówek i obraz o tych nazwach
  document.querySelectorAll('.morph-title, .morph-shot').forEach((el) => named(el, 'none'));
  parts.forEach((el) => named(el, el.dataset.morph));
  // naklejka rozkłada się na warstwy, zob. wall.js
  if (link.takeApart) undo.push(link.takeApart());
});

// powrót przyciskiem wstecz: nazwy zostają na czas animacji w drugą stronę
addEventListener('pagereveal', (event) => {
  if (event.viewTransition) event.viewTransition.finished.finally(restore);
  else restore();
});
