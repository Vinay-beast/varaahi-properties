import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

export function mountMotion() {
  const splits: SplitText[] = [];
  const context = gsap.context(() => {
    // Word movement echoes React Bits' SplitText effect while keeping Astro's HTML.
    const heading = document.querySelector<HTMLElement>('.hero-copy h1, .page-head h1');
    if (heading && heading.getBoundingClientRect().bottom > 0 && window.scrollY < 80) {
      const split = SplitText.create(heading, { type: 'words', aria: 'auto' });
      splits.push(split);
      gsap.from(split.words, { yPercent: 28, duration: .7, stagger: .055, ease: 'power3.out' });
    }
    const visual = document.querySelector('.hero-visual');
    if (visual && window.scrollY < 80) gsap.from(visual, { y: 22, scale: .97, duration: .9, ease: 'power3.out' });

    if (document.body.classList.contains('signature-site')) {
      gsap.from('.signature-hero .plot-parcel', { opacity: .6, duration: .8, stagger: .015, ease: 'power2.out' });
      if (matchMedia('(min-width: 1101px) and (hover: hover) and (pointer: fine)').matches) {
        gsap.to('.signature-hero .plot-scene', { y: -24, ease: 'none', scrollTrigger: { trigger: '.signature-hero', start: 'top top', end: 'bottom top', scrub: .8 } });
      }
    }

    document.querySelectorAll<HTMLElement>(
      '.section-heading, .property-card, .category, .story > div, .cta, .footer-wordmark, .signature-search-heading, .signature-process-step'
    ).forEach(element => {
      // Do not re-hide anything already visible or revisited through scroll restoration.
      if (element.getBoundingClientRect().top < innerHeight * .95) return;
      gsap.from(element, {
        y: 28, duration: .65, ease: 'power2.out',
        scrollTrigger: { trigger: element, start: 'top 94%', once: true },
        onComplete: () => { gsap.set(element, { clearProps: 'transform' }); }
      });
    });
  });

  const desktop = gsap.matchMedia();
  desktop.add('(min-width: 1101px) and (hover: hover) and (pointer: fine)', () => {
    const lenis = new Lenis({
      duration: .85, smoothWheel: true, syncTouch: false,
      prevent: node => !!node.closest('dialog, .select-menu, .select-options, .table-wrap, textarea, input, select, .mobile-menu, .property-tabs')
    });
    const tick = (seconds: number) => lenis.raf(seconds * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    const syncDialog = () => document.querySelector('dialog[open]') ? lenis.stop() : lenis.start();
    const observer = new MutationObserver(syncDialog);
    document.querySelectorAll('dialog').forEach(dialog => observer.observe(dialog, { attributes: true, attributeFilter: ['open'] }));
    syncDialog();
    return () => { observer.disconnect(); gsap.ticker.remove(tick); lenis.destroy(); };
  });

  document.documentElement.dataset.motion = 'ready';
  return () => {
    desktop.revert();
    context.revert();
    splits.forEach(split => split.revert());
    delete document.documentElement.dataset.motion;
  };
}
