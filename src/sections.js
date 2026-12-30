import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CONTACT } from './config.js';

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

export function initSections({ lenis, reduceMotion }) {
  // Pinned sections first so later triggers measure the correct offsets
  initGallery(lenis, reduceMotion);
  initMarquee(lenis, reduceMotion);
  initHeadings(reduceMotion);
  initReveals(reduceMotion);
  initProcess(reduceMotion);
  initCounters(reduceMotion);
  initCursor();
  initMagnetic();
  initContact();
}

/* ---------------------------------------------------------------------------
   Headings: line-by-line mask reveal
--------------------------------------------------------------------------- */
function initHeadings(reduceMotion) {
  if (reduceMotion) return;
  document.querySelectorAll('.split').forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      linesClass: 'split-line',
      mask: 'lines',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 110,
          duration: 1.25,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: { trigger: el, start: 'top 86%', once: true },
        }),
    });
  });
}

/* ---------------------------------------------------------------------------
   Fade-ups, image curtain reveals and parallax
--------------------------------------------------------------------------- */
function initReveals(reduceMotion) {
  if (reduceMotion) return;

  gsap.utils.toArray('.fade-up').forEach((el) => {
    gsap.from(el, {
      y: 40,
      autoAlpha: 0,
      duration: 1.1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    });
  });

  gsap.utils.toArray('.img-reveal').forEach((fig) => {
    const img = fig.querySelector('img');
    const tl = gsap.timeline({ scrollTrigger: { trigger: fig, start: 'top 85%', once: true } });
    tl.fromTo(fig, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut' });
    if (img) tl.fromTo(img, { scale: 1.5 }, { scale: 1.18, duration: 1.8, ease: 'expo.out' }, 0.1);
  });

  gsap.utils.toArray('.parallax').forEach((img) => {
    gsap.fromTo(
      img,
      { yPercent: -7 },
      {
        yPercent: 7,
        ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      }
    );
  });

  // Staggered entrance for cards/rows
  [
    ['.service', '#serviceList'],
    ['.stat', '.stats'],
  ].forEach(([items, trigger]) => {
    gsap.from(items, {
      y: 50,
      autoAlpha: 0,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.1,
      scrollTrigger: { trigger, start: 'top 85%', once: true },
    });
  });
}

/* ---------------------------------------------------------------------------
   Marquee: endless loop that speeds up / reverses with scroll velocity
--------------------------------------------------------------------------- */
function initMarquee(lenis, reduceMotion) {
  const track = document.getElementById('marquee');
  if (!track || reduceMotion) return;

  const loop = gsap.to(track, { xPercent: -50, duration: 32, ease: 'none', repeat: -1 });
  loop.totalTime(loop.duration() * 50); // head-room so it can run backwards

  let direction = 1;
  lenis.on('scroll', ({ velocity }) => {
    if (Math.abs(velocity) < 0.1) return;
    direction = velocity > 0 ? 1 : -1;
    const boost = 1 + Math.min(Math.abs(velocity) / 6, 5);
    gsap.to(loop, { timeScale: boost * direction, duration: 0.2, overwrite: true });
    gsap.to(loop, { timeScale: direction, duration: 1.2, delay: 0.25, ease: 'power2.out' });
  });
}

/* ---------------------------------------------------------------------------
   Portfolio: vertical scroll drives a horizontal track (desktop only)
--------------------------------------------------------------------------- */
function initGallery(lenis, reduceMotion) {
  const section = document.getElementById('gallery');
  const track = document.getElementById('galleryTrack');
  const prevBtn = document.getElementById('galleryPrev');
  const nextBtn = document.getElementById('galleryNext');
  if (!section || !track) return;

  const cards = Array.from(track.querySelectorAll('.space-card'));
  // Prev/next behaviour depends on the layout; each matchMedia branch sets it
  let step = () => {};
  let syncButtons = () => {};
  prevBtn?.addEventListener('click', () => step(-1));
  nextBtn?.addEventListener('click', () => step(1));

  const setDisabled = (atStart, atEnd) => {
    if (prevBtn) prevBtn.disabled = atStart;
    if (nextBtn) nextBtn.disabled = atEnd;
  };

  const mm = gsap.matchMedia();

  // Phones/tablets (≤860px): the track is a static photo grid in CSS – no
  // pinning, no horizontal movement, prev/next buttons hidden.

  mm.add('(min-width: 861px)', () => {
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: reduceMotion ? true : 0.6,
        invalidateOnRefresh: true,
        onUpdate: () => syncButtons(),
        onRefresh: () => syncButtons(),
      },
    });
    const st = tween.scrollTrigger;

    // 1px of vertical scroll moves the track 1px, so each card has an exact
    // page scroll position that brings it to the left edge.
    const stops = () => {
      const padL = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      const max = distance();
      return cards.map((c) => Math.min(max, Math.max(0, c.offsetLeft - padL)));
    };
    const current = () => Math.min(distance(), Math.max(0, lenis.scroll - st.start));

    syncButtons = () => {
      const pos = current();
      setDisabled(pos <= 2, pos >= distance() - 2);
    };
    step = (dir) => {
      const pos = current();
      const list = stops();
      const target =
        dir > 0
          ? (list.find((s) => s > pos + 4) ?? distance())
          : ([...list].reverse().find((s) => s < pos - 4) ?? 0);
      lenis.scrollTo(st.start + target, { duration: reduceMotion ? 0 : 1.1 });
    };
    syncButtons();

    // Cards lift into place as they enter from the right
    if (!reduceMotion) {
      gsap.utils.toArray('.space-card').forEach((card) => {
        gsap.from(card, {
          y: 80,
          rotate: 2,
          autoAlpha: 0.2,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: card,
            containerAnimation: tween,
            start: 'left 100%',
            end: 'left 65%',
            scrub: true,
          },
        });
      });
    }
  });
}

/* ---------------------------------------------------------------------------
   Process: progress line draws down, steps light up
--------------------------------------------------------------------------- */
function initProcess(reduceMotion) {
  const steps = document.getElementById('steps');
  if (!steps) return;

  gsap.fromTo(
    '#stepLineFill',
    { scaleY: 0 },
    {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: { trigger: steps, start: 'top 60%', end: 'bottom 60%', scrub: reduceMotion ? true : 0.4 },
    }
  );

  steps.querySelectorAll('.step').forEach((step) => {
    ScrollTrigger.create({
      trigger: step,
      start: 'top 62%',
      onEnter: () => step.classList.add('is-on'),
      onLeaveBack: () => step.classList.remove('is-on'),
    });
    if (!reduceMotion) {
      gsap.from(step.querySelectorAll('.step-no, h3, p'), {
        // Slide sideways on wide screens; on phones that would push the page
        // wider than the viewport, so rise up instead.
        ...(window.innerWidth > 640 ? { x: 40 } : { y: 24 }),
        autoAlpha: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: step, start: 'top 80%', once: true },
      });
    }
  });
}

/* ---------------------------------------------------------------------------
   Count-up numbers
--------------------------------------------------------------------------- */
function initCounters(reduceMotion) {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    if (reduceMotion) {
      el.textContent = target;
      return;
    }
    const obj = { v: 0 };
    gsap.to(obj, {
      v: target,
      duration: 2.4,
      ease: 'expo.out',
      onUpdate: () => (el.textContent = Math.round(obj.v)),
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });
}

/* ---------------------------------------------------------------------------
   Custom cursor
--------------------------------------------------------------------------- */
function initCursor() {
  if (!finePointer) return;
  const ring = document.getElementById('cursor');
  const dot = document.getElementById('cursorDot');
  const label = document.getElementById('cursorLabel');
  document.documentElement.classList.add('has-cursor');

  const ringX = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });
  const dotX = gsap.quickTo(dot, 'x', { duration: 0.08 });
  const dotY = gsap.quickTo(dot, 'y', { duration: 0.08 });
  let shown = false;

  window.addEventListener('mousemove', (e) => {
    if (!shown) {
      shown = true;
      gsap.set([ring, dot], { x: e.clientX, y: e.clientY });
      gsap.to([ring, dot], { opacity: 1, duration: 0.3 });
    }
    ringX(e.clientX);
    ringY(e.clientY);
    dotX(e.clientX);
    dotY(e.clientY);
  });
  document.addEventListener('mouseleave', () => {
    shown = false;
    gsap.to([ring, dot], { opacity: 0, duration: 0.3 });
  });

  document.addEventListener('mouseover', (e) => {
    const labelled = e.target.closest('[data-cursor]');
    const hoverable = e.target.closest('a, button, [data-hover], .chips label, .service');
    ring.classList.toggle('is-label', !!labelled);
    ring.classList.toggle('is-hover', !labelled && !!hoverable);
    label.textContent = labelled ? labelled.dataset.cursor : '';
    gsap.to(dot, { scale: labelled || hoverable ? 0 : 1, duration: 0.25 });
  });
}

/* ---------------------------------------------------------------------------
   Magnetic buttons
--------------------------------------------------------------------------- */
function initMagnetic() {
  if (!finePointer) return;
  document.querySelectorAll('.magnetic').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.3);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' });
    });
  });
}

/* ---------------------------------------------------------------------------
   Contact details + WhatsApp enquiry form
--------------------------------------------------------------------------- */
function initContact() {
  const set = (key, fn) => document.querySelectorAll(`[data-contact="${key}"]`).forEach(fn);
  const waBase = `https://wa.me/${CONTACT.whatsapp}`;

  set('phone', (a) => {
    a.href = `tel:${CONTACT.phoneHref}`;
    a.textContent = CONTACT.phoneDisplay;
  });
  set('email', (a) => {
    a.href = `mailto:${CONTACT.email}`;
    a.textContent = CONTACT.email;
  });
  set('instagram', (a) => {
    a.href = CONTACT.instagram;
    if (a.textContent.trim() === '—') a.textContent = CONTACT.instagramHandle;
  });
  set('address', (el) => (el.textContent = CONTACT.address));
  set('hours', (el) => (el.textContent = CONTACT.hours));
  set('whatsapp', (a) => (a.href = waBase));

  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.classList.remove('is-error');

    let firstInvalid = null;
    form.querySelectorAll('input:not([type="radio"]), textarea').forEach((field) => {
      const ok = field.checkValidity();
      field.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) {
      status.textContent = 'Please add your name and a valid phone number.';
      status.classList.add('is-error');
      firstInvalid.focus();
      return;
    }

    const data = new FormData(form);
    const clean = (v) => String(v ?? '').trim();
    const lines = [
      'Hello Samaeshta, I would like to discuss a project.',
      '',
      `Name: ${clean(data.get('name'))}`,
      `Phone: ${clean(data.get('phone'))}`,
      clean(data.get('email')) && `Email: ${clean(data.get('email'))}`,
      `Project: ${clean(data.get('type'))}`,
      clean(data.get('message')) && `\n${clean(data.get('message'))}`,
    ].filter(Boolean);

    window.open(`${waBase}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
    status.textContent = 'Opening WhatsApp with your message…';
    form.reset();
  });
}
