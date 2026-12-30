import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { FRAMES, INTRO_LENGTH } from './config.js';
import { createFramePlayer } from './frames.js';
import { initSections } from './sections.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
// Don't recalculate every pin when a phone's URL bar slides in/out
ScrollTrigger.config({ ignoreMobileResize: true });

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Set by the inline script in index.html: phones skip the intro entirely
const noIntro = document.documentElement.classList.contains('no-intro');
const $ = (id) => document.getElementById(id);

// Always start at the top (launch screen on desktop, Studio on phones)
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------------------------------------------------------------------------
   Smooth scroll – snappier than before (higher lerp + wheel multiplier)
--------------------------------------------------------------------------- */
const lenis = new Lenis({
  lerp: 0.12,
  wheelMultiplier: 1.2,
  touchMultiplier: 1.4,
  smoothWheel: !reduceMotion,
});
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);
lenis.stop(); // locked until the frames are loaded (desktop) / the splash ends (phones)

// The phone/desktop choice is made once at load. If the window is resized
// across the breakpoint (e.g. browser dev tools), reload into the right version.
// Keep this query in sync with the inline script in index.html.
window
  .matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)')
  .addEventListener('change', (e) => {
    if (e.matches !== noIntro) location.reload();
  });

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href');
    const target = id === '#top' ? 0 : document.querySelector(id);
    if (target === null) return;
    e.preventDefault();
    lenis.scrollTo(target, { duration: 1.4 });
  });
});

const header = $('siteHeader');
const headerProgress = $('headerProgress');

/* ---------------------------------------------------------------------------
   Intro (desktop / tablet only): launch screen, scroll-scrubbed frames and
   the logo flying into the header. Returns the scroll position where it ends.
--------------------------------------------------------------------------- */
function initIntro() {
  const stage = $('introStage');
  const canvas = $('frames');
  const launch = $('launch');
  const heroLogo = $('heroLogo');
  const heroMark = $('heroMark');
  const heroWord = $('heroWord');
  const brandMark = $('brandMark');
  const brandText = header.querySelector('.brand-text');
  const nav = header.querySelector('.site-nav');
  const chapters = gsap.utils.toArray('.chapter');
  const meter = document.querySelector('.intro-meter');
  const chapterNow = $('chapterNow');

  const player = createFramePlayer(canvas, FRAMES);
  const playhead = { frame: 0 };
  const lastFrame = FRAMES.count - 1;

  /* Logo flight target: where the center monogram must go to land on the
     header monogram. Measured without transforms, relative to the pinned stage. */
  const flight = { x: 0, y: 0, scale: 0.1 };

  function measureFlight() {
    const saved = heroLogo.style.transform;
    heroLogo.style.transform = 'none';
    const stageR = stage.getBoundingClientRect();
    const logoR = heroLogo.getBoundingClientRect();
    const markR = heroMark.getBoundingClientRect();
    heroLogo.style.transform = saved;
    const headerR = header.getBoundingClientRect();
    const slotR = brandMark.getBoundingClientRect();

    const scale = slotR.height / markR.height;
    flight.scale = scale;
    flight.x = slotR.left - (logoR.left - stageR.left) - (markR.left - logoR.left) * scale;
    flight.y = slotR.top - headerR.top - (logoR.top - stageR.top) - (markR.top - logoR.top) * scale;
    return flight;
  }

  /* Intro timeline (10 units, scrubbed + pinned)
     0.0–0.9  launch out · 0.3–1.2 logo in
     0.0–8.2  frames 1→190, chapters 01–04
     8.4–10   logo flies to header */
  const VIDEO_END = 8.2;
  const frameToTime = (f) => (f / lastFrame) * VIDEO_END;
  const chapterFrames = [0, 45, 100, 145, lastFrame]; // boundaries in the video

  const intro = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: stage,
      start: 'top top',
      end: () => `+=${window.innerHeight * INTRO_LENGTH}`,
      pin: true,
      scrub: 0.3,
      invalidateOnRefresh: true,
      onUpdate: (self) => header.classList.toggle('is-active', self.progress > 0.97),
    },
  });

  intro
    .to(launch, { autoAlpha: 0, scale: 1.08, duration: 0.9, ease: 'power1.in' }, 0)
    .fromTo(heroLogo, { autoAlpha: 0, y: 40, scale: 1 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power2.out' }, 0.3)
    .to(
      playhead,
      {
        frame: lastFrame,
        duration: VIDEO_END,
        onUpdate: () => {
          player.draw(playhead.frame);
          let c = chapterFrames.findIndex((f) => playhead.frame < f) - 1;
          if (c < 0) c = chapters.length - 1;
          chapterNow.textContent = String(Math.max(1, c + 1)).padStart(2, '0');
        },
      },
      0
    )
    .fromTo(canvas, { scale: 1 }, { scale: 1.08, duration: VIDEO_END }, 0)
    .to(meter, { autoAlpha: 1, duration: 0.3 }, 0.9)
    .fromTo('#introFill', { scaleX: 0 }, { scaleX: 1, duration: VIDEO_END - 0.9 }, 0.9)
    .to(meter, { autoAlpha: 0, duration: 0.3 }, VIDEO_END);

  // Chapters fade/slide in and out over their part of the video
  chapters.forEach((el, i) => {
    const start = Math.max(1, frameToTime(chapterFrames[i]));
    const end = frameToTime(chapterFrames[i + 1]);
    intro
      .fromTo(el, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, start)
      .to(el, { autoAlpha: 0, y: -30, duration: 0.35, ease: 'power2.in' }, end - 0.35);
  });

  intro
    .to(heroWord, { autoAlpha: 0, duration: 0.7 }, 8.4)
    .to(
      heroLogo,
      {
        x: () => measureFlight().x,
        y: () => flight.y,
        scale: () => flight.scale,
        duration: 1.5,
        ease: 'power3.inOut',
      },
      8.4
    )
    .to(header, { backgroundColor: 'rgba(31, 92, 166, 0.85)', duration: 0.8 }, 9.2)
    .to([brandText, nav], { opacity: 1, duration: 0.6 }, 9.4)
    .to(brandMark, { opacity: 1, duration: 0.1 }, 9.9)
    .to(heroLogo, { autoAlpha: 0, duration: 0.1 }, 9.9);

  /* Preload frames, then unlock scrolling */
  const loader = $('loader');
  const loaderBar = $('loaderBar');
  const loaderNum = $('loaderNum');

  const loading = player.preload((p) => {
    loaderBar.style.transform = `scaleX(${p})`;
    loaderNum.textContent = Math.round(p * 100);
    loader.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, 15000)); // never trap the user

  Promise.race([loading, timeout]).then(() => {
    document.body.classList.remove('is-loading');
    window.scrollTo(0, 0);
    lenis.start();
    ScrollTrigger.refresh();
  });

  return () => intro.scrollTrigger.end;
}

/* ---------------------------------------------------------------------------
   Phone splash (no frames, no scrolling): the logo shows on brand blue, the
   monogram flies up into the header and the Studio is revealed underneath.
   `onReveal` runs as the splash starts to clear, so the Studio's entrance
   animations play while it comes into view.
--------------------------------------------------------------------------- */
function runSplash(onReveal) {
  const splash = $('splash');
  const bg = $('splashBg');
  const logo = $('splashLogo');
  const mark = $('splashMark');
  const word = $('splashWord');
  const brandMark = $('brandMark');

  const finish = () => {
    gsap.set(brandMark, { opacity: 1 });
    splash.remove();
    document.body.classList.remove('is-loading');
    lenis.start();
  };

  if (reduceMotion) {
    onReveal();
    finish();
    return;
  }

  // Wait for the logo images (max 2.5s) so they never pop in half-loaded
  const ready = Promise.race([
    Promise.all([mark, word].map((img) => img.decode().catch(() => {}))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  ready.then(() => {
    // Where the monogram must land: the header logo slot
    const flight = () => {
      const from = mark.getBoundingClientRect();
      const to = brandMark.getBoundingClientRect();
      return { x: to.left - from.left, y: to.top - from.top, scale: to.height / from.height };
    };

    let target;
    gsap
      .timeline({ onComplete: finish })
      .fromTo(logo, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power2.out' })
      .to(word, { autoAlpha: 0, y: 10, duration: 0.45, ease: 'power2.in' }, '+=0.7')
      .add(() => {
        target = flight();
        onReveal();
      })
      .to(
        mark,
        {
          x: () => target.x,
          y: () => target.y,
          scale: () => target.scale,
          transformOrigin: '0 0',
          duration: 1.1,
          ease: 'power3.inOut',
        },
        '<0.15'
      )
      .to(bg, { autoAlpha: 0, duration: 0.8, ease: 'power2.inOut' }, '<0.25')
      .to(logo, { filter: 'drop-shadow(0 0 0 rgba(0,0,0,0))', duration: 0.6 }, '<');
  });
}

let introEnd = () => 0;
if (noIntro) {
  runSplash(() => initSections({ lenis, reduceMotion }));
} else {
  introEnd = initIntro();
}

/* ---------------------------------------------------------------------------
   Header: page progress line + hide on scroll down / show on scroll up
--------------------------------------------------------------------------- */
let headerHidden = false;
lenis.on('scroll', ({ scroll, direction, progress }) => {
  gsap.set(headerProgress, { scaleX: Math.min(1, Math.max(0, progress)) });
  const shouldHide = scroll > introEnd() + 400 && direction === 1;
  if (shouldHide !== headerHidden) {
    headerHidden = shouldHide;
    gsap.to(header, { yPercent: shouldHide ? -100 : 0, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
  }
});

/* ---------------------------------------------------------------------------
   Rest of the page
--------------------------------------------------------------------------- */
if (!noIntro) initSections({ lenis, reduceMotion }); // phones: started by the splash
$('year').textContent = new Date().getFullYear();

document.fonts?.ready.then(() => ScrollTrigger.refresh());
