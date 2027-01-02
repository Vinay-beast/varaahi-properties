const menu = document.querySelector<HTMLDetailsElement>('.mobile-menu');
if (menu) {
  document.addEventListener('click', event => {
    if (menu.open && event.target instanceof Element &&
        (!menu.contains(event.target) || event.target.closest('a'))) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  });
}

const toggle = document.querySelector<HTMLButtonElement>('#filter-toggle');
const filters = document.querySelector<HTMLFormElement>('#property-filters');
if (toggle && filters) {
  const mobile = matchMedia('(max-width: 767px)');
  const expand = (open: boolean) => {
    filters.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };
  const sync = () => {
    toggle.hidden = !mobile.matches;
    expand(!mobile.matches || filters.contains(document.activeElement));
  };
  sync();
  mobile.addEventListener('change', sync);
  toggle.addEventListener('click', () => expand(filters.hasAttribute('hidden')));
}
