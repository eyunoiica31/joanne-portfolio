/* ───────── Dot-matrix type ─────────
   <span class="dot-type" data-text="LINE ONE|LINE TWO" data-cols="120">fallback</span>
   The text is drawn into a tiny canvas (one pixel per dot), then every
   filled pixel is redrawn as a circle at full size. */
const dotBlocks = Array.from(document.querySelectorAll('.dot-type[data-text]'));

function drawDots(block) {
  const lines = block.dataset.text.split('|');
  const cols = Number(block.dataset.cols || 90);
  const weight = block.dataset.weight || '800';
  const family = 'Outfit, "Noto Sans TC", system-ui, sans-serif';

  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `${weight} 100px ${family}`;
  const widest = Math.max(...lines.map(line => probe.measureText(line).width));
  const fontSize = 100 * (cols - 2) / widest;
  const lineHeight = Math.ceil(fontSize * 0.86);
  const rows = lineHeight * lines.length + 2;

  const tiny = document.createElement('canvas');
  tiny.width = cols;
  tiny.height = rows;
  const t = tiny.getContext('2d', { willReadFrequently: true });
  t.font = `${weight} ${fontSize}px ${family}`;
  t.textBaseline = 'alphabetic';
  t.fillStyle = '#000';
  lines.forEach((line, i) => {
    const w = t.measureText(line).width;
    const align = block.dataset.align === 'left' ? 1 : (cols - w) / 2;
    t.fillText(line, align, (i + 1) * lineHeight - fontSize * 0.08);
  });
  const pixels = t.getImageData(0, 0, cols, rows).data;

  const width = block.clientWidth || block.parentElement.clientWidth;
  if (!width) return;
  const cell = width / cols;
  const ratio = window.devicePixelRatio || 1;
  let canvas = block.querySelector('canvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    block.append(canvas);
  }
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(rows * cell * ratio);
  canvas.style.aspectRatio = `${cols} / ${rows}`;
  const c = canvas.getContext('2d');
  c.scale(ratio, ratio);
  c.fillStyle = getComputedStyle(block).color;
  const radius = cell * 0.4;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (pixels[(y * cols + x) * 4 + 3] > 110) {
        c.beginPath();
        c.arc(x * cell + cell / 2, y * cell + cell / 2, radius, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  block.setAttribute('data-ready', '');
}

if (dotBlocks.length) {
  const render = () => dotBlocks.forEach(drawDots);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(render);
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(render, 150);
  });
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
