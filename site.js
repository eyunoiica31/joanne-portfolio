const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);

/* Each row encodes five columns of an original seven-row sign alphabet. */
const glyphRows = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30],
  C:[15,16,16,16,16,16,15], D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17],
  I:[31,4,4,4,4,4,31], J:[7,2,2,2,2,18,12],
  K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17],
  O:[14,17,17,17,17,17,14], P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14], V:[17,17,17,17,10,10,4],
  W:[17,17,17,21,21,27,17], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14],
  2:[14,17,1,2,4,8,31], 3:[30,1,1,14,1,1,30],
  4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8],
  8:[14,17,17,14,17,17,14], 9:[14,17,17,15,1,1,14],
  '/':[1,1,2,4,8,16,16], '-':[0,0,0,31,0,0,0]
};
const dotBlocks = Array.from(document.querySelectorAll('.dot-type[data-text]'));
const pitches = [0.72, 1.02, 1.55, 0.88, 1.24, 0.82];
const heights = [0.96, 0.85, 1, 0.92, 1, 0.9];

function layoutDots(block) {
  const lines = block.dataset.text.split('|').map(line => Array.from(line, (ch, i) => {
    const style = i % pitches.length;
    return { glyph: glyphRows[ch], pitch: pitches[style], height: heights[style],
      advance: ch === ' ' ? 2.7 : 5 * pitches[style] + 0.95, ring: style === 3, index: i };
  }));
  const widths = lines.map(line => line.reduce((sum, letter) => sum + letter.advance, 0));
  const cols = Math.max(...widths) + 1;
  const rows = lines.length * 8.4 - 0.7;
  const dots = [];
  lines.forEach((line, row) => {
    let left = 0.6 + (block.dataset.align === 'left' ? 0 : (Math.max(...widths) - widths[row]) / 2);
    for (const letter of line) {
      letter.glyph?.forEach((bits, y) => {
        for (let x = 0; x < 5; x++) {
          if (!(bits & (16 >> x))) continue;
          const px = left + (x + 0.5) * letter.pitch;
          dots.push({ x: px - 0.5, y: row * 8.4 + 6.35 - (6-y) * letter.height,
            rx: letter.pitch * 0.455, ry: letter.height * 0.423, ring: letter.ring,
            slide: Math.sin(letter.index * 1.45 + 0.5) * 0.25 + (x - 2) * 0.045,
            rank: px / cols * 0.85 + Math.random() * 0.15 });
        }
      });
      left += letter.advance;
    }
  });
  dots.sort((a, b) => a.rank - b.rank);
  const width = block.clientWidth || block.parentElement.clientWidth;
  if (!width) return false;
  const ratio = window.devicePixelRatio || 1;
  let canvas = block.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    block.append(canvas);
  }
  const cell = width / cols;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(rows * cell * ratio);
  canvas.style.aspectRatio = `${cols} / ${rows}`;
  block._dots = { dots, cell, ratio, canvas, shown: -1 };
  block.setAttribute('data-ready', '');
  return true;
}

function paintDots(block, amount = 1) {
  const d = block._dots;
  if (!d) return;
  if (landingType.has(block)) block._landingAmount = amount;
  const count = Math.round(d.dots.length * clamp(amount));
  d.amount = amount;
  const hover = block._typeHover || 0;
  if (count === d.shown && hover === d.lastHover) return;
  d.lastHover = hover;
  d.shown = count;
  const c = d.canvas.getContext('2d');
  c.setTransform(d.ratio, 0, 0, d.ratio, 0, 0);
  c.clearRect(0, 0, d.canvas.width, d.canvas.height);
  c.fillStyle = getComputedStyle(block).color;
  c.strokeStyle = c.fillStyle;
  // the newest 6 % of dots are drawn small, so the edge of the sweep shimmers
  const soft = Math.max(1, Math.round(d.dots.length * 0.06));
  for (let i = 0; i < count; i++) {
    const dot = d.dots[i];
    const fresh = amount < 1 && i > count - soft;
    c.beginPath();
    const size = d.cell * (fresh ? 0.65 : 1);
    const ring = dot.ring && size >= 3;
    const inset = ring ? 0.83 : 1;
    c.ellipse((dot.x + 0.5 + dot.slide * hover) * d.cell, (dot.y + 0.5) * d.cell,
      size * dot.rx * inset, size * dot.ry * inset, 0, 0, Math.PI * 2);
    if (ring) {
      c.lineWidth = size * 0.15;
      c.stroke();
    } else c.fill();
  }
}

// Keep native headings selectable and preserve links, icons and existing line-break groups.
for (const heading of document.querySelectorAll('h1:not(.sr-only), h2:not(.sr-only), h3:not(.sr-only)')) {
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.trim()) nodes.push(walker.currentNode);
  }
  let index = 0;
  for (const node of nodes) {
    const run = document.createElement('span');
    run.className = 'heading-run';
    for (const token of node.textContent.match(/\s+|[a-zA-Z0-9]+|./gu) || []) {
      if (!token.trim()) { run.append(token); continue; }
      const word = document.createElement('span');
      word.className = 'heading-word';
      for (const ch of token) {
        const letter = document.createElement('span');
        letter.className = 'heading-letter';
        letter.dataset.variant = index++ % 4;
        letter.textContent = ch;
        word.append(letter);
      }
      run.append(word);
    }
    node.replaceWith(run);
  }
}

if (!reduceMotion && matchMedia('(hover: hover)').matches) {
  for (const block of dotBlocks) {
    const target = block.closest('.hero-center')?.parentElement || block;
    let frame;
    const glide = goal => {
      cancelAnimationFrame(frame);
      const start = performance.now();
      const from = block._typeHover || 0;
      const step = now => {
        const t = clamp((now - start) / 420);
        block._typeHover = from + (goal - from) * ease(t);
        if (block._dots) paintDots(block, block._dots.amount ?? 0);
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    target.addEventListener('pointerenter', () => glide(1));
    target.addEventListener('pointerleave', () => glide(0));
  }
}

function animateDots(block, duration = 1100) {
  if (reduceMotion) { paintDots(block, 1); return; }
  const start = performance.now();
  block._animating = true;
  const step = now => {
    const t = clamp((now - start) / duration);
    paintDots(block, ease(t));
    if (t < 1) requestAnimationFrame(step);
    else block._animating = false;
  };
  requestAnimationFrame(step);
}

const monogram = document.querySelector('.hero-center .dot-type');
const portfolioTitle = document.querySelector('.hero-title .dot-type');
const landingType = new Set([monogram, portfolioTitle].filter(Boolean));
const scrollDriven = new Set();   // blocks whose reveal follows the scroll position

function setupDots() {
  dotBlocks.forEach(block => {
    if (!layoutDots(block)) return;
    if (landingType.has(block) && !reduceMotion) {
      paintDots(block, block._landingAmount ?? 1);
    } else if (block.hasAttribute('data-scramble') && !reduceMotion) {
      scrollDriven.add(block);
      paintDots(block, block._progress || 0);
    } else if (block._revealed || reduceMotion) {
      paintDots(block, 1);
    } else {
      paintDots(block, 0);
    }
  });
}

if (dotBlocks.length) {
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    setupDots();
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const block = entry.target;
        if (entry.isIntersecting && !block._revealed && !scrollDriven.has(block)) {
          block._revealed = true;
          animateDots(block);
          observer.unobserve(block);
        }
      });
    }, { threshold: 0.25 }) : null;
    dotBlocks.forEach(block => {
      if (scrollDriven.has(block) || landingType.has(block)) return;
      if (observer) observer.observe(block);
      else { block._revealed = true; paintDots(block, 1); }
    });
  });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(setupDots, 150);
  });
}

/* ───────── Reveal on scroll ───────── */
const revealItems = Array.from(document.querySelectorAll('[data-reveal]'));
if (revealItems.length) {
  revealItems.forEach(el => {
    const siblings = Array.from(el.parentElement.children).filter(c => c.hasAttribute('data-reveal'));
    el.style.setProperty('--i', siblings.indexOf(el) % 6);
  });
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach(el => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealItems.forEach(el => io.observe(el));
  }
}

/* ───────── Scroll scene: hero fly-through + parallax ───────── */
const hero = document.querySelector('[data-hero]');
const flyStage = hero && hero.querySelector('[data-fly]');
const bubbles = flyStage ? Array.from(flyStage.querySelectorAll('.bubble')) : [];
const heroCenter = hero && hero.querySelector('.hero-center');
const heroBottom = hero && hero.querySelector('[data-hero-bottom]');
const statement = hero && hero.querySelector('[data-statement]');
const statementCircle = statement && statement.querySelector('.statement-circle');
const statementDots = statement && statement.querySelector('.dot-type');
const copies = statement ? Array.from(statement.querySelectorAll('.statement-copy')) : [];
const parallax = Array.from(document.querySelectorAll('[data-speed]'));

// Bubbles live on a slowly turning 3D sphere; scrolling flies the camera into it.
const rand = seed => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const golden = Math.PI * (3 - Math.sqrt(5));
const sphere = bubbles.map((b, i, all) => {
  const n = all.length;
  const slot = (i * (Math.round(n * 0.44) | 1)) % n;        // spread sizes evenly over the sphere (top and bottom alike)
  const yy = 1 - (2 * (slot + 0.5)) / n;                     // fibonacci sphere direction
  const ring = Math.sqrt(1 - yy * yy);
  const th = slot * golden;
  const depth = 0.62 + rand(i + 1) * 0.38;                // some bubbles sit inside the shell
  return { el: b, x: Math.cos(th) * ring * depth, y: yy * depth, z: Math.sin(th) * ring * depth, size: parseFloat(b.style.getPropertyValue('--s')) || 8 };
});
function placeSphere(p, time, spread) {
  const stageW = flyStage.clientWidth;
  const R = stageW * 0.48;                                // sphere radius in px
  const f = R * 3;                                        // focal length
  const cam = f - p * (f + R * 0.5);                         // camera z: from outside, through, past the centre
  const turn = time * 0.00012 + p * 3.2;                  // idle spin + scroll spin
  const tilt = 0.2;
  const cy = Math.cos(turn), sy = Math.sin(turn), ct = Math.cos(tilt), st = Math.sin(tilt);
  sphere.forEach((b, i) => {
    const x1 = b.x * cy + b.z * sy, z1 = -b.x * sy + b.z * cy;    // spin around Y
    const y2 = b.y * ct - z1 * st, z2 = b.y * st + z1 * ct;       // tilt toward the viewer
    const d = cam - z2 * R;                                       // distance in front of the camera
    const el = b.el.style;
    if (d < R * 0.06) { el.opacity = '0'; el.visibility = 'hidden'; return; }
    const k = f / d;
    el.visibility = spread === 0 ? 'hidden' : '';
    let x = x1 * R * k, y = y2 * R * k;
    if (spread < 1 && monogram?._dots?.dots.length) {
      const { dots, cell, canvas, ratio } = monogram._dots;
      const dot = dots[Math.floor(i * dots.length / sphere.length)];
      const originX = (dot.x + 0.5) * cell - canvas.width / (2 * ratio);
      const originY = (dot.y + 0.5) * cell - canvas.height / (2 * ratio);
      x = originX + (x - originX) * spread;
      y = originY + (y - originY) * spread;
    }
    el.translate = `calc(-50% + ${x.toFixed(1)}px) calc(-50% + ${y.toFixed(1)}px)`;
    el.scale = (k * 0.78 * (0.04 + 0.96 * spread)).toFixed(3);
    const near = clamp((d - R * 0.06) / (R * 0.4));               // fade as it reaches the lens
    const far = 0.55 + 0.45 * clamp((f + R - d) / (2 * R) + 0.35);// far side a little dimmer
    el.opacity = (near * far * (1 - clamp((p - 0.82) / 0.18))).toFixed(3);
    el.zIndex = String(Math.round(5000 - d));
    el.pointerEvents = p > 0.08 ? 'none' : '';
  });
}
if (flyStage && !reduceMotion && sphere.length) {
  flyStage.classList.add('is-sphere');
  const playIntro = !window.scrollY && (!location.hash || location.hash === '#home');
  const start = performance.now();
  let introFinished = !playIntro;
  let navPending = document.documentElement.classList.contains('landing-start');
  landingType.forEach(block => {
    layoutDots(block);
    block._revealed = true;
    paintDots(block, introFinished ? 1 : 0);
  });
  const loop = time => {
    const rect = hero.getBoundingClientRect();
    if (navPending && (introFinished || rect.top < -1 || time - start >= 2400)) {
      document.documentElement.classList.replace('landing-start', 'landing-nav-ready');
      navPending = false;
    }
    if (rect.bottom > 0) {
      const p = clamp(-rect.top / (hero.offsetHeight - window.innerHeight));
      const elapsed = time - start;
      if (!introFinished && (p > 0.01 || elapsed >= 5000)) introFinished = true;
      const phase = introFinished ? 1 : clamp((elapsed - 1450) / 3550);
      const spread = phase * phase * (3 - 2 * phase);
      if (monogram) {
        if (!introFinished) monogram.style.filter = `brightness(${spread.toFixed(3)})`;
        else if (monogram.style.filter) monogram.style.removeProperty('filter');
        paintDots(monogram, introFinished ? 1 : ease(clamp(elapsed / 1150)));
      }
      if (portfolioTitle) paintDots(portfolioTitle, introFinished ? 1 : ease(clamp((elapsed - 1700) / 3300)));
      placeSphere(p, time, spread);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

let ticking = false;
function onScroll() {
  ticking = false;
  const vh = window.innerHeight;

  if (hero && !reduceMotion) {
    const rect = hero.getBoundingClientRect();
    const p = clamp(-rect.top / (hero.offsetHeight - vh));
    const a = clamp(p);
    if (heroCenter) {
      heroCenter.style.opacity = (1 - clamp(a * 3)).toFixed(3);
      heroCenter.style.visibility = a >= 0.34 ? 'hidden' : '';   // faded out: stop painting the big scaled canvas
      heroCenter.style.scale = (1 + a * 2.5).toFixed(3);
    }
    if (heroBottom) {
      const fade = clamp((p - 0.03) / 0.12);
      heroBottom.style.opacity = (1 - fade).toFixed(3);
      heroBottom.style.translate = `0 ${(fade * 60).toFixed(1)}px`;
    }
    if (statement) {
      const b = clamp((p - 0.3) / 0.2);           // phase B: circle grows in
      statement.style.opacity = clamp(b * 2).toFixed(3);
      const drift = clamp((p - 0.86) / 0.14);     // phase D: everything floats up
      statement.style.translate = `0 ${(-drift * vh * 0.35).toFixed(1)}px`;
      if (statementCircle) {
        statementCircle.style.scale = (0.25 + ease(b) * 0.75).toFixed(3);
        statementCircle.style.rotate = `${((1 - b) * -40).toFixed(1)}deg`;
      }
      if (statementDots) {                         // phase C: the dot sign switches on
        statementDots._progress = clamp((p - 0.42) / 0.2);
        paintDots(statementDots, statementDots._progress);
      }
      if (copies[0]) copies[0].style.opacity = (clamp((p - 0.6) / 0.08) * (1 - clamp((p - 0.76) / 0.06))).toFixed(3);
      if (copies[1]) copies[1].style.opacity = clamp((p - 0.8) / 0.06).toFixed(3);
    }
  }

  if (!reduceMotion) {
    parallax.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const offset = (r.top + r.height / 2 - vh / 2) * Number(el.dataset.speed);
      el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
    });
  }
}

/* Safety net: when scrolling stops (or the tab/page comes back), redraw every dot sign in its
   final state. Fast scroll-backs or a tab switch could leave a canvas half painted. */
function settleDots() {
  dotBlocks.forEach(block => {
    const d = block._dots;
    if (!d || block._animating) return;
    let amount = null;
    if (landingType.has(block)) amount = block._landingAmount ?? 1;
    else if (scrollDriven.has(block)) amount = clamp(block._progress || 0);
    else if (block._revealed || reduceMotion) amount = 1;
    if (amount === null) return;
    d.shown = -1;
    paintDots(block, amount);
  });
}
let settleTimer;
window.addEventListener('scroll', () => { clearTimeout(settleTimer); settleTimer = setTimeout(settleDots, 140); }, { passive: true });
window.addEventListener('pageshow', () => { settleDots(); onScroll(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { settleDots(); onScroll(); } });

if (hero || parallax.length) {
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request);
  onScroll();
}

/* ───────── Navigation state on the home page ───────── */
const navLinks = Array.from(document.querySelectorAll('[data-section-nav] a[href^="#"]'));
const navSections = navLinks.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);

if (navSections.length) {
  let pending = false;
  const update = () => {
    const line = window.innerHeight * 0.35;
    let active = -1;
    navSections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= line) active = index;
    });
    navLinks.forEach((link, index) => {
      if (index === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    pending = false;
  };
  window.addEventListener('scroll', () => {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* ───────── Image lightbox ───────── */
const lightbox = document.querySelector('[data-lightbox]');

if (lightbox && typeof lightbox.showModal === 'function') {
  const image = lightbox.querySelector('img');
  const caption = lightbox.querySelector('[data-lightbox-caption]');

  document.querySelectorAll('[data-enlarge]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const thumbnail = link.querySelector('img');
      const figcaption = link.closest('figure')?.querySelector('figcaption');
      image.src = link.href;
      image.alt = thumbnail ? thumbnail.alt : '';
      caption.textContent = figcaption ? figcaption.textContent : (thumbnail ? thumbnail.alt : '');
      lightbox.showModal();
    });
  });

  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', () => image.removeAttribute('src'));
}

/* ───────── Calendar marquee: duplicate the strip for a seamless loop ───────── */
document.querySelectorAll('[data-marquee]').forEach(track => {
  Array.from(track.children).forEach(child => {
    const copy = child.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('img').forEach(img => { img.alt = ''; });
    track.append(copy);
  });
});

/* ───────── Split buttons with a dot-matrix arrow (reference v2) ───────── */
(() => {
  // a 5×5 arrow → made of dots: shaft + head
  const DOTS = [[-2,0],[-1,0],[0,0],[1,0],[2,0],[1,-1],[0,-2],[1,1],[0,2]];
  const makeArrow = () => {
    const s = document.createElement('span');
    s.className = 'dot-arrow'; s.setAttribute('aria-hidden', 'true');
    DOTS.forEach(([dx, dy], k) => {
      const i = document.createElement('i');
      i.style.setProperty('--dx', dx); i.style.setProperty('--dy', dy); i.style.setProperty('--k', k);
      s.appendChild(i);
    });
    return s;
  };
  document.querySelectorAll('.button').forEach(btn => {
    btn.querySelectorAll('.arrow').forEach(a => a.remove());
    const label = document.createElement('span');
    label.className = 'button-label';
    while (btn.firstChild) label.appendChild(btn.firstChild);
    label.textContent = label.textContent.trim();
    btn.append(label, makeArrow());
    btn.classList.add('is-split');
  });
  document.querySelectorAll('.ai-card > a').forEach(card => {
    const go = document.createElement('span');
    go.className = 'card-go'; go.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'button-label'; label.textContent = '看作業';
    go.append(label, makeArrow());
    card.appendChild(go);
  });
})();
