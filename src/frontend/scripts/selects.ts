export {};
// Select-only combobox interaction follows the WAI-ARIA APG pattern:
// https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/
// The original select remains the form control and works without JavaScript.
const controls = new Map<HTMLSelectElement, { destroy: () => void }>();
let sequence = 0;
let active: { close: () => void; position: () => void; contains: (node: Node) => boolean } | undefined;

function enhance(select: HTMLSelectElement) {
  if (controls.has(select) || select.multiple || select.size > 1) return;
  const key = `site-select-${++sequence}`;
  const wrapper = document.createElement('span');
  wrapper.className = 'select-control';
  const label = document.createElement('span');
  label.id = `${key}-label`;
  label.className = 'sr-only';
  const labels = Array.from(select.labels || []).map(original => {
    const copy = original.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('select,button,.hint').forEach(node => node.remove());
    return copy.textContent?.trim() || '';
  }).filter(Boolean);
  label.textContent = labels.join(' ') || select.getAttribute('aria-label') || 'Choose an option';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = `${key}-trigger`;
  trigger.className = 'select-trigger';
  trigger.dataset.selectName = select.name || select.dataset.key || '';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', `${key}-list`);
  trigger.setAttribute('aria-labelledby', label.id);
  const value = document.createElement('span');
  value.className = 'select-value';
  trigger.appendChild(value);
  const menu = document.createElement('div');
  menu.id = `${key}-list`;
  menu.className = 'select-menu';
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-labelledby', label.id);
  menu.hidden = true;
  const error = document.createElement('span');
  error.id = `${key}-error`;
  error.className = 'select-error';
  error.hidden = true;
  const describedBy = select.getAttribute('aria-describedby');
  if (describedBy) trigger.setAttribute('aria-describedby', describedBy);
  let options: HTMLElement[] = [];
  let current = select.selectedIndex;
  let search = '';
  let searchTime = 0;
  let invalid = false;
  const enabled = () => Array.from(select.options).map((option, index) =>
    !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled) && !option.hidden ? index : -1
  ).filter(index => index >= 0);
  const paint = () => {
    options.forEach((option, index) => {
      option.setAttribute('aria-selected', String(index === select.selectedIndex));
      option.classList.toggle('is-active', index === current);
    });
    if (!menu.hidden && options[current]) {
      trigger.setAttribute('aria-activedescendant', options[current].id);
      options[current].scrollIntoView({ block: 'nearest' });
    }
  };
  const close = () => {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.removeAttribute('aria-activedescendant');
    wrapper.classList.remove('is-open');
    if (active?.close === close) active = undefined;
  };
  const position = () => {
    if (menu.hidden) return;
    const rect = trigger.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) { close(); return; }
    const width = Math.min(Math.max(rect.width, 200), innerWidth - 24);
    const below = innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const upward = below < 220 && above > below;
    menu.style.width = `${width}px`;
    menu.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - width - 12))}px`;
    menu.style.maxHeight = `${Math.max(80, Math.min(320, upward ? above : below))}px`;
    menu.style.top = upward ? 'auto' : `${rect.bottom + 7}px`;
    menu.style.bottom = upward ? `${innerHeight - rect.top + 7}px` : 'auto';
  };
  const clearError = () => {
    invalid = false;
    error.hidden = true;
    trigger.removeAttribute('aria-invalid');
    if (describedBy) trigger.setAttribute('aria-describedby', describedBy);
    else trigger.removeAttribute('aria-describedby');
  };
  const choose = (index: number) => {
    if (!enabled().includes(index)) return;
    select.selectedIndex = index;
    current = index;
    clearError();
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const render = () => {
    value.textContent = select.selectedOptions[0]?.textContent || 'Choose an option';
    trigger.disabled = select.disabled;
    trigger.setAttribute('aria-required', String(select.required));
    options = Array.from(select.options).map((option, index) => {
      const row = document.createElement('div');
      row.id = `${key}-option-${index}`;
      row.className = 'select-option';
      row.setAttribute('role', 'option');
      row.textContent = option.textContent;
      row.hidden = option.hidden;
      if (!enabled().includes(index)) row.setAttribute('aria-disabled', 'true');
      row.addEventListener('pointerdown', event => event.preventDefault());
      row.addEventListener('click', () => { choose(index); close(); trigger.focus(); });
      return row;
    });
    menu.replaceChildren(...options);
    paint();
    if (select.disabled) close();
  };
  const open = () => {
    if (select.disabled || !enabled().length) return;
    active?.close();
    current = enabled().includes(select.selectedIndex) ? select.selectedIndex : enabled()[0];
    menu.hidden = false;
    wrapper.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    active = { close, position, contains: node => wrapper.contains(node) || menu.contains(node) };
    position();
    paint();
  };
  trigger.addEventListener('click', () => menu.hidden ? open() : close());
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Escape') { if (!menu.hidden) { event.preventDefault(); event.stopPropagation(); close(); } return; }
    if (event.key === 'Tab') { if (!menu.hidden) choose(current); close(); return; }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (menu.hidden) open(); else { choose(current); close(); }
      return;
    }
    const items = enabled();
    if (!items.length) return;
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const wasClosed = menu.hidden;
      if (wasClosed) open();
      if (event.key === 'Home') current = items[0];
      else if (event.key === 'End') current = items[items.length - 1];
      else if (!wasClosed) current = items[Math.max(0, Math.min(items.length - 1, items.indexOf(current) + (event.key === 'ArrowDown' ? 1 : -1)))];
      paint();
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      search = Date.now() - searchTime > 700 ? event.key : search + event.key;
      searchTime = Date.now();
      const match = items.find(index => select.options[index].text.toLowerCase().startsWith(search.toLowerCase()));
      if (match !== undefined) { current = match; if (menu.hidden) choose(match); else paint(); }
    }
  });
  trigger.addEventListener('blur', () => { if (!menu.hidden) { choose(current); close(); } });
  select.addEventListener('change', () => { current = select.selectedIndex; if (select.validity.valid) clearError(); render(); });
  select.addEventListener('focus', () => trigger.focus());
  select.addEventListener('invalid', event => {
    event.preventDefault();
    invalid = true;
    error.textContent = select.validationMessage;
    error.hidden = false;
    trigger.setAttribute('aria-invalid', 'true');
    trigger.setAttribute('aria-describedby', [describedBy, error.id].filter(Boolean).join(' '));
    // The first invalid control receives focus; later invalid selects must not steal it.
    if (select.form?.querySelector(':invalid')?.isSameNode(select)) trigger.focus();
  });
  const reset = () => setTimeout(() => { close(); clearError(); current = select.selectedIndex; render(); }, 0);
  select.form?.addEventListener('reset', reset);
  select.parentNode!.insertBefore(wrapper, select);
  for (const node of [label, select, trigger, error]) wrapper.appendChild(node);
  select.classList.add('select-source');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  document.body.appendChild(menu);
  const observer = new MutationObserver(() => { render(); if (invalid && select.validity.valid) clearError(); });
  observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'required', 'selected', 'label', 'hidden'] });
  render();
  controls.set(select, { destroy: () => { close(); observer.disconnect(); select.form?.removeEventListener('reset', reset); menu.remove(); } });
}

document.querySelectorAll('select').forEach(enhance);
new MutationObserver(records => {
  for (const record of records) for (const node of record.addedNodes) {
    if (!(node instanceof HTMLElement)) continue;
    if (node instanceof HTMLSelectElement) enhance(node);
    node.querySelectorAll('select').forEach(enhance);
  }
  for (const [select, control] of controls) if (!select.isConnected) { control.destroy(); controls.delete(select); }
}).observe(document.body, { childList: true, subtree: true });
document.addEventListener('pointerdown', event => { if (active && !active.contains(event.target as Node)) active.close(); });
window.addEventListener('resize', () => active?.position());
window.addEventListener('scroll', event => { if (!(event.target instanceof HTMLElement && event.target.closest('.select-menu'))) active?.position(); }, true);
