/** Small-screen enhancements use the browser's animation and observation APIs. */
export function mountMotion() {
  const animations = new Set<Animation>();
  const reveal = (element: Element, distance = 20) => {
    const animation = element.animate(
      [{ transform: `translateY(${distance}px)` }, { transform: 'translateY(0)' }],
      { duration: 600, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
    animations.add(animation);
    animation.addEventListener('finish', () => animations.delete(animation), { once: true });
  };
  const heading = document.querySelector('.hero-copy h1, .page-head h1');
  if (heading && window.scrollY < 80) reveal(heading, 12);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal(entry.target);
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll(
    '.section-heading, .property-card, .category, .story > div, .cta, .footer-wordmark'
  ).forEach(element => {
    if (element.getBoundingClientRect().top >= innerHeight * .95) observer.observe(element);
  });
  document.documentElement.dataset.motion = 'ready';
  return () => {
    observer.disconnect();
    animations.forEach(animation => animation.cancel());
    delete document.documentElement.dataset.motion;
  };
}
