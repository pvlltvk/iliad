export interface Reveal {
  keyframes: Keyframe[];
  duration: number;
  easing: string;
}

export const RISE: Reveal = {
  keyframes: [
    { transform: 'translateY(18px)', clipPath: 'inset(0 -12px 100% -12px)' },
    { transform: 'none', clipPath: 'inset(-12px)' },
  ],
  duration: 520,
  easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)',
};

export const KILN: Reveal = {
  keyframes: [
    { transform: 'translateY(26px) scale(0.96)', clipPath: 'inset(100% -10px -10px -10px)' },
    { transform: 'none', clipPath: 'inset(-10px)' },
  ],
  duration: 640,
  easing: 'cubic-bezier(0.2, 0.8, 0.25, 1)',
};

export const WIPE: Reveal = {
  keyframes: [
    { clipPath: 'inset(-2px 100% -2px 0)' },
    { clipPath: 'inset(-2px -2px -2px 0)' },
  ],
  duration: 600,
  easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
};

export const STAMP: Reveal = {
  keyframes: [
    { transform: 'scale(1.2) rotate(-3deg)' },
    { transform: 'scale(0.96) rotate(0.5deg)', offset: 0.65 },
    { transform: 'none' },
  ],
  duration: 420,
  easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)',
};

export const IRIS: Reveal = {
  keyframes: [
    { clipPath: 'circle(0% at 50% 42%)' },
    { clipPath: 'circle(90% at 50% 42%)' },
  ],
  duration: 800,
  easing: 'cubic-bezier(0.4, 0, 0.15, 1)',
};

const MAX_STAGGER_STEPS = 10;

let observers: IntersectionObserver[] = [];
let disposers: (() => void)[] = [];

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function finePointer(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export function staggerDelay(index: number, step: number): number {
  return Math.min(index, MAX_STAGGER_STEPS) * step;
}

export function onLeave(dispose: () => void): void {
  disposers.push(dispose);
}

export function resetMotion(): void {
  for (const observer of observers) observer.disconnect();
  for (const dispose of disposers) dispose();
  observers = [];
  disposers = [];
}

function play(element: Element, reveal: Reveal, delay: number): Animation {
  return element.animate(reveal.keyframes, { duration: reveal.duration, delay, easing: reveal.easing, fill: 'backwards' });
}

interface RevealOptions {
  reveal?: Reveal;
  step?: number;
  delay?: number;
}

/**
 * Final state is the default styling; the animation only fills backwards, so a failed
 * observer or a cancelled animation leaves the content visible.
 */
export function revealOnScroll(elements: Element[], { reveal = RISE, step = 45, delay = 0 }: RevealOptions = {}): void {
  if (elements.length === 0 || prefersReducedMotion() || typeof IntersectionObserver !== 'function' || !('animate' in elements[0]!)) return;

  const pending = new Map<Element, Animation>();
  for (const element of elements) {
    const animation = play(element, reveal, 0);
    animation.pause();
    pending.set(element, animation);
  }

  const release = (entries: IntersectionObserverEntry[]) => {
    const shown = entries.filter((entry) => entry.isIntersecting && pending.has(entry.target));
    shown.sort((a, b) => elements.indexOf(a.target) - elements.indexOf(b.target));
    shown.forEach((entry, index) => {
      const animation = pending.get(entry.target);
      pending.delete(entry.target);
      observer.unobserve(entry.target);
      if (!animation) return;
      animation.cancel();
      play(entry.target, reveal, delay + staggerDelay(index, step));
    });
  };

  const observer = new IntersectionObserver(release, { rootMargin: '0px 0px -6% 0px' });
  observers.push(observer);
  for (const element of elements) observer.observe(element);

  const failsafe = window.setTimeout(() => {
    for (const animation of pending.values()) animation.cancel();
    pending.clear();
  }, 4000);
  onLeave(() => window.clearTimeout(failsafe));
}

/** Calls back with the 0..1 progress of `element` through a line at 60% of the viewport height. */
export function scrollProgress(element: HTMLElement, onProgress: (progress: number) => void): boolean {
  if (prefersReducedMotion()) return false;
  let frame = 0;
  const update = () => {
    frame = 0;
    const box = element.getBoundingClientRect();
    const line = window.innerHeight * 0.6;
    const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    onProgress(atPageEnd ? 1 : Math.min(1, Math.max(0, (line - box.top) / Math.max(box.height, 1))));
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  onLeave(() => {
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
  });
  requestAnimationFrame(update);
  return true;
}

/** Gentle 3D tilt and a glaze sheen that follow the pointer; fine pointers only. */
export function tiltOnHover(root: HTMLElement, selector: string): void {
  if (prefersReducedMotion() || !finePointer()) return;
  root.addEventListener('pointermove', (event) => {
    const card = (event.target as Element).closest<HTMLElement>(selector);
    if (!card) return;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    card.style.setProperty('--tilt-y', `${((x - 0.5) * 9).toFixed(2)}deg`);
    card.style.setProperty('--tilt-x', `${((0.5 - y) * 9).toFixed(2)}deg`);
    card.style.setProperty('--sheen-x', `${(x * 100).toFixed(1)}%`);
    card.style.setProperty('--sheen-y', `${(y * 100).toFixed(1)}%`);
  });
  root.addEventListener('pointerout', (event) => {
    const card = (event.target as Element).closest<HTMLElement>(selector);
    if (!card || card.contains(event.relatedTarget as Node | null)) return;
    for (const name of ['--tilt-x', '--tilt-y']) card.style.removeProperty(name);
  });
}

interface InkPosition {
  x: number;
  y: number;
  width: number;
}

let lastInk: InkPosition | null = null;
let resync: (() => void) | null = null;

const poseOf = (at: InkPosition) => `translate(${at.x}px, ${at.y}px) scaleX(${at.width})`;

function measureInk(nav: HTMLElement): InkPosition | null {
  const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
  return current ? { x: current.offsetLeft, y: current.offsetTop + current.offsetHeight - 2, width: current.offsetWidth } : null;
}

/** Slides the active-nav underline from where it was on the previous render. */
export function placeNavInk(nav: HTMLElement, ink: HTMLElement): void {
  const next = measureInk(nav);
  if (!resync) window.addEventListener('resize', () => resync?.());
  resync = () => {
    const at = measureInk(nav);
    if (at) ink.style.transform = poseOf(at);
    lastInk = at;
  };
  if (!next) {
    ink.style.opacity = '0';
    lastInk = null;
    return;
  }
  ink.style.transform = poseOf(next);
  ink.style.opacity = '1';
  if (!prefersReducedMotion()) {
    const from = lastInk ?? { ...next, y: next.y + 6 };
    ink.animate(
      [
        { transform: poseOf(from), opacity: lastInk ? 1 : 0 },
        { transform: poseOf(next), opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(0.5, 0, 0.15, 1)' },
    );
  }
  lastInk = next;
}
