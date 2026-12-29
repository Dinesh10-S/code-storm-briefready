import { useEffect } from 'react';

/** Lightweight scroll progress + scroll reveal. All motion respects reduced-motion preferences. */
export default function MotionEffects() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const updateScrollProgress = () => {
      const scrollable = Math.max(1, root.scrollHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / scrollable));
      root.style.setProperty('--scroll-progress', `${progress * 100}%`);
      frame = 0;
    };
    const scheduleScrollUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateScrollProgress);
    };
    updateScrollProgress();
    window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
    window.addEventListener('resize', scheduleScrollUpdate, { passive: true });

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const main = document.getElementById('main-workspace-content');
    if (!reducedMotion && main && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('motion-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });

      const observed = new WeakSet();
      const attachRevealTargets = (scope = main) => {
        if (scope.matches?.('.motion-card, [data-motion-reveal]') && !observed.has(scope)) {
          observed.add(scope);
          scope.classList.add('motion-reveal');
          observer.observe(scope);
        }
        scope.querySelectorAll?.('.motion-card, [data-motion-reveal]').forEach((element) => {
          if (observed.has(element)) return;
          observed.add(element);
          element.classList.add('motion-reveal');
          observer.observe(element);
        });
      };
      attachRevealTargets();
      const mutationObserver = new MutationObserver((records) => {
        records.forEach((record) => record.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) attachRevealTargets(node);
        }));
      });
      mutationObserver.observe(main, { childList: true, subtree: true });
      return () => {
        mutationObserver.disconnect();
        observer.disconnect();
        window.removeEventListener('scroll', scheduleScrollUpdate);
        window.removeEventListener('resize', scheduleScrollUpdate);
        if (frame) window.cancelAnimationFrame(frame);
        root.style.removeProperty('--scroll-progress');
      };
    }

    return () => {
      window.removeEventListener('scroll', scheduleScrollUpdate);
      window.removeEventListener('resize', scheduleScrollUpdate);
      if (frame) window.cancelAnimationFrame(frame);
      root.style.removeProperty('--scroll-progress');
    };
  }, []);

  return <div className="motion-scroll-progress" aria-hidden="true"><span /></div>;
}
