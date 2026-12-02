// Mobile menu
const menuBtn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
if (menuBtn) {
  const setMenu = (open) => { menuBtn.setAttribute('aria-expanded', open); nav.classList.toggle('open', open); };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
}

// Catalogue filter (products page)
const chips = document.querySelectorAll('.chip'), tiles = document.querySelectorAll('.tile');
chips.forEach((c) => c.addEventListener('click', () => {
  chips.forEach((x) => x.setAttribute('aria-pressed', x === c));
  tiles.forEach((t) => { t.hidden = c.dataset.filter !== 'all' && t.dataset.cat !== c.dataset.filter; });
}));

// Enquiry / dealership forms -> WhatsApp (no data stored)
document.querySelectorAll('form.enquiry').forEach((form) => form.addEventListener('submit', (e) => {
  e.preventDefault();
  const req = [...form.querySelectorAll('[required]')].find((el) => !el.value.trim());
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  if (req) { req.setAttribute('aria-invalid', 'true'); req.focus(); return; }
  const lines = [form.dataset.intro || 'Hi Sunstar, enquiry from the website.'];
  [...form.elements].forEach((el) => {
    if (!el.name || !el.value.trim()) return;
    if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) return;
    const label = el.type === 'radio' ? (el.closest('fieldset')?.querySelector('legend')?.textContent || el.name).trim() : (el.dataset.label || (el.closest('label')?.firstChild?.textContent || el.name).trim());
    lines.push(`${label}: ${el.value.trim()}`);
  });
  const url = `https://wa.me/${form.dataset.wa}?text=${encodeURIComponent(lines.join('\n'))}`;
  let link = form.querySelector('.enquiry__link');
  if (!link) { link = document.createElement('a'); link.className = 'link-arrow enquiry__link'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Open WhatsApp with your message'; form.appendChild(link); }
  link.href = url;
  const w = window.open(url, '_blank', 'noopener');
  if (!w) link.focus();
}));

// Hero carousel: scroll-snap track, arrow buttons, dots, gentle autoplay that stops on interaction.
(() => {
  const track = document.querySelector('[data-carousel]');
  if (!track) return;
  const root = track.closest('.hero-c, .hero-x');
  const slides = [...track.children];
  const dots = [...root.querySelectorAll('.hero-c__dots button, .hx-dots button')];
  const idx = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (i) => track.scrollTo({ left: ((i + slides.length) % slides.length) * track.clientWidth });
  root.querySelector('[data-prev]').addEventListener('click', () => { stop(); go(idx() - 1); });
  root.querySelector('[data-next]').addEventListener('click', () => { stop(); go(idx() + 1); });
  dots.forEach((d, i) => d.addEventListener('click', () => { stop(); go(i); }));
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { stop(); go(idx() + 1); } if (e.key === 'ArrowLeft') { stop(); go(idx() - 1); } });
  let t;
  track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const i = idx(); dots.forEach((d, j) => d.setAttribute('aria-selected', String(i === j))); }, 60); }, { passive: true });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = reduce ? null : setInterval(() => go(idx() + 1), 6000);
  function stop() { clearInterval(timer); timer = null; }
  ['pointerdown', 'wheel', 'touchstart'].forEach((ev) => track.addEventListener(ev, stop, { passive: true }));
})();

// Site search: toggles a panel under the header and filters an inline index of products and categories.
(() => {
  const btn = document.querySelector('.search-btn');
  const panel = document.getElementById('site-search');
  if (!btn || !panel) return;
  const input = panel.querySelector('input');
  const list = panel.querySelector('.search-results');
  const data = JSON.parse(document.getElementById('search-data').textContent);
  const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  const index = data.map((d) => ({ ...d, h: norm(`${d.t} ${d.s} ${d.k}`), hc: norm(`${d.t} ${d.k}`).replace(/ /g, '') }));
  const open = (v) => { panel.hidden = !v; btn.setAttribute('aria-expanded', String(v)); if (v) input.focus(); };
  btn.addEventListener('click', () => open(panel.hidden));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); } });
  const render = () => {
    const words = norm(input.value).trim().split(' ').filter(Boolean);
    if (!words.length) { list.innerHTML = ''; return; }
    const has = (d, w) => (/\d/.test(w) ? ` ${d.h} `.includes(` ${w} `) || d.hc.includes(w) && /[a-z]/.test(w) : d.h.includes(w) || d.hc.includes(w));
    const hits = index.filter((d) => words.every((w) => has(d, w))).slice(0, 8);
    list.innerHTML = hits.length
      ? hits.map((d) => `<li><a href="${d.u}">${d.t.replace(/</g, '&lt;')}<small>${d.s}</small></a></li>`).join('')
      : '<li class="empty">No scale found. Ask us on WhatsApp and we will tell you which model fits.</li>';
  };
  input.addEventListener('input', render);
  panel.querySelector('form').addEventListener('submit', (e) => { const first = list.querySelector('a'); if (first) { e.preventDefault(); location.href = first.href; } });
})();

// Sunstar assistant: a short guided chat that drafts a WhatsApp message. No server, nothing stored.
(() => {
  const root = document.querySelector('[data-bot]');
  if (!root) return;
  const data = JSON.parse(document.getElementById('bot-data').textContent);
  const launch = root.querySelector('.bot__launch');
  const panel = root.querySelector('.bot__panel');
  const log = root.querySelector('.bot__log');
  const chips = root.querySelector('.bot__chips');
  const form = root.querySelector('.bot__form');
  const input = form.querySelector('input');
  const wa = root.dataset.wa;
  const tel = root.dataset.tel;
  const pageProduct = root.dataset.product || '';
  const ans = {};
  let step = null;
  let started = false;

  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const say = (text, who = 'bot') => { const li = document.createElement('li'); li.className = `bot__msg bot__msg--${who}`; li.textContent = text; log.append(li); scroll(); };
  const setChips = (opts) => {
    chips.innerHTML = '';
    opts.forEach((o) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o; b.addEventListener('click', () => answer(o)); chips.append(b); });
  };

  // Each step: question, optional chips, key to store, next step (fn or name). Free text always allowed.
  const steps = {
    intent: { q: 'Namaste! I can get you today’s price from the Sunstar team. What do you need?', c: ['Buy a scale', 'Repair or calibration', 'Bulk or company order', 'Something else'], key: 'intent',
      next: (v) => (/repair|calib/i.test(v) ? 'repairWhat' : /bulk|company/i.test(v) ? 'company' : /else/i.test(v) ? 'question' : pageProduct ? 'confirmProduct' : 'cat') },
    confirmProduct: { q: () => `Is it for the ${pageProduct}?`, c: ['Yes, this one', 'A different scale'], key: '_confirm',
      next: (v) => (/yes/i.test(v) ? (ans.model = pageProduct, 'qty') : 'cat') },
    cat: { q: 'Which type of scale?', c: () => [...data.cats.map((c) => c.short), 'Not sure'], key: 'type',
      next: (v) => { const c = data.cats.find((x) => x.short === v); ans._cat = c; return c && c.items.length ? 'model' : 'capacity'; } },
    model: { q: 'Any model in mind?', c: () => [...ans._cat.items, 'Help me choose'], key: 'model', next: (v) => (/help/i.test(v) ? (delete ans.model, 'capacity') : 'qty') },
    capacity: { q: 'What is the most weight you need to weigh at once?', c: ['Up to 30 kg', '50 to 300 kg', '500 kg to 2 tonnes', 'Above 2 tonnes', 'Gold or silver (grams)'], key: 'capacity', next: 'qty' },
    qty: { q: 'How many pieces?', c: ['1', '2 to 5', '6 to 20', 'More than 20'], key: 'qty', next: 'city' },
    repairWhat: { q: 'Which scale needs service, and what is wrong with it?', c: ['Not switching on', 'Wrong reading', 'Needs calibration', 'Display not working'], key: 'issue', next: 'city' },
    company: { q: 'What is your company name?', key: 'company', next: 'bulkWhat' },
    bulkWhat: { q: 'Which scales, and roughly how many?', key: 'need', next: 'city' },
    question: { q: 'Sure. Type your question below.', key: 'question', next: 'city' },
    city: { q: 'Which city or area should we deliver or come to?', c: ['Bahadurgarh', 'Delhi NCR', 'Rohtak', 'Jammu', 'Rajasthan'], key: 'city', next: 'name' },
    name: { q: 'Last one: your name?', c: ['Skip'], key: 'name', next: 'done' },
  };

  const draft = () => {
    const L = ['Hi Sunstar,'];
    if (/repair|calib/i.test(ans.intent)) L.push(`I need service for my weighing scale. Problem: ${ans.issue}.`);
    else if (/bulk|company/i.test(ans.intent)) L.push(`This is ${ans.company}. We need a bulk quote for: ${ans.need}.`);
    else if (/else/i.test(ans.intent)) L.push(ans.question);
    else {
      L.push('Please share today’s price for:');
      if (ans.model) L.push(`• Model: ${ans.model}`); else if (ans.type && ans.type !== 'Not sure') L.push(`• Type: ${ans.type}`);
      if (ans.capacity) L.push(`• Capacity: ${ans.capacity}`);
      if (ans.qty) L.push(`• Quantity: ${ans.qty}`);
    }
    if (ans.city) L.push(`Location: ${ans.city}`);
    if (ans.name && ans.name !== 'Skip') L.push(`Name: ${ans.name}`);
    return L.join('\n');
  };

  const showDraft = () => {
    say('Here is your message. Edit anything, then send it on WhatsApp.');
    chips.innerHTML = '';
    const li = document.createElement('li');
    li.className = 'bot__draft';
    li.innerHTML = `<label for="bot-draft">Message to Sunstar</label><textarea id="bot-draft">${esc(draft())}</textarea><div class="row"><a class="btn btn--wa" target="_blank" rel="noopener">Send on WhatsApp</a><a class="btn btn--line btn--sm" href="${tel}">Call instead</a><button class="btn btn--line btn--sm" type="button" data-restart>Start again</button></div>`;
    const ta = li.querySelector('textarea');
    const link = li.querySelector('.btn--wa');
    const sync = () => { link.href = `https://wa.me/${wa}?text=${encodeURIComponent(ta.value)}`; };
    ta.addEventListener('input', sync); sync();
    li.querySelector('[data-restart]').addEventListener('click', restart);
    log.append(li); scroll();
    form.hidden = true;
  };

  const ask = (name) => {
    step = name;
    if (name === 'done') { showDraft(); return; }
    const st = steps[name];
    say(typeof st.q === 'function' ? st.q() : st.q);
    setChips(st.c ? (typeof st.c === 'function' ? st.c() : st.c) : []);
    input.value = ''; input.focus({ preventScroll: true });
  };

  function answer(v) {
    v = v.trim();
    if (!v || !step || step === 'done') return;
    say(v, 'me');
    const st = steps[step];
    ans[st.key] = v;
    const nx = typeof st.next === 'function' ? st.next(v) : st.next;
    setTimeout(() => ask(nx), 250);
  }

  function restart() { Object.keys(ans).forEach((k) => delete ans[k]); log.innerHTML = ''; form.hidden = false; ask('intent'); }

  const open = (v) => {
    panel.hidden = !v; launch.setAttribute('aria-expanded', String(v));
    if (v && !started) { started = true; ask('intent'); } else if (v) input.focus({ preventScroll: true });
    if (!v) launch.focus();
  };
  launch.addEventListener('click', () => open(true));
  // "How may I help you?" nudge: shows once per visit after a few seconds, never while the chat is open.
  const nudge = root.querySelector('.bot__nudge');
  const seen = () => { try { return sessionStorage.getItem('ss-nudge') === '1'; } catch (e) { return false; } };
  const markSeen = () => { try { sessionStorage.setItem('ss-nudge', '1'); } catch (e) { /* storage blocked */ } };
  const hideNudge = () => { nudge.hidden = true; markSeen(); };
  if (nudge && !seen()) setTimeout(() => { if (panel.hidden) { nudge.hidden = false; } }, 4000);
  nudge?.querySelector('.bot__nudge-open').addEventListener('click', () => { hideNudge(); open(true); });
  nudge?.querySelector('.bot__nudge-x').addEventListener('click', hideNudge);
  launch.addEventListener('click', () => { if (nudge) hideNudge(); });
  root.querySelector('.bot__close').addEventListener('click', () => open(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) open(false); });
  form.addEventListener('submit', (e) => { e.preventDefault(); answer(input.value); });
})();

// "Get a Quote" opens the chat assistant when it is on the page (falls back to WhatsApp link).
document.querySelectorAll('[data-open-bot]').forEach((a) => a.addEventListener('click', (e) => {
  const launch = document.querySelector('.bot__launch');
  if (!launch) return;
  e.preventDefault(); launch.click();
}));

// ---------- Motion (reference: eprnexuss.com), all off under prefers-reduced-motion ----------
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  if (reduce) { root.classList.add('no-motion'); return; }

  // Scroll reveal: headings fade up, grids stagger their children
  document.querySelectorAll('[data-stagger]').forEach((g) => [...g.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8))));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    setTimeout(() => e.target.classList.add('is-done'), 1600);
    e.target.querySelectorAll('[data-count]').forEach(count);
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  document.querySelectorAll('[data-reveal], [data-stagger]').forEach((el) => io.observe(el));

  // Count-up for stat numbers (years count from 1950 so the number stays readable)
  function count(el) {
    const end = +el.dataset.count; const start = end > 1000 ? end - 30 : 0; const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(start + (end - start) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // Hero: mark the visible slide so its background zooms and copy fades up
  const track = document.querySelector('.hero-x__track');
  if (track) {
    const slides = [...track.children];
    const mark = () => { const i = Math.round(track.scrollLeft / track.clientWidth); slides.forEach((s, j) => s.classList.toggle('is-active', i === j)); };
    let t; track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(mark, 80); }, { passive: true });
    mark();
  }
})();


// ---------- Language: Google Translate via googtrans cookie ----------
(() => {
  const sel = document.querySelector('[data-lang]');
  if (!sel) return;
  const cur = (document.cookie.match(/(?:^|; )googtrans=\/[^/]+\/([^;]+)/) || [])[1] || 'en';
  sel.value = [...sel.options].some((o) => o.value === cur) ? cur : 'en';
  const setCookie = (v) => {
    const host = location.hostname, parts = host.split('.');
    const doms = ['', host, parts.length > 2 ? '.' + parts.slice(-2).join('.') : '.' + host];
    doms.forEach((d) => { document.cookie = `googtrans=${v ? '/en/' + v : ''}; path=/${d ? '; domain=' + d : ''}${v ? '' : '; expires=Thu, 01 Jan 1970 00:00:00 GMT'}`; });
  };
  sel.addEventListener('change', () => { if (sel.value === 'en') setCookie(''); else setCookie(sel.value); location.reload(); });
  if (cur !== 'en') {
    window.googleTranslateElementInit = () => new window.google.translate.TranslateElement({ pageLanguage: 'en', autoDisplay: false }, 'gt-el');
    const el = document.createElement('div'); el.id = 'gt-el'; el.hidden = true; document.body.appendChild(el);
    const s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'; s.async = true; document.head.appendChild(s);
    document.documentElement.lang = cur;
  }
})();

// ---------- Chat panel stays above the mobile keyboard ----------
(() => {
  const vv = window.visualViewport, bot = document.querySelector('.bot');
  if (!vv || !bot) return;
  const fit = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    bot.style.setProperty('--kb', kb + 'px');
    bot.style.setProperty('--vvh', vv.height + 'px');
    bot.classList.toggle('kb-open', kb > 80);
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
  const input = bot.querySelector('#bot-in');
  input && input.addEventListener('focus', () => setTimeout(() => { fit(); bot.querySelector('.bot__log')?.lastElementChild?.scrollIntoView({ block: 'end' }); }, 350));
})();

// ---------- Hero live weight readouts ----------
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = (el) => {
    const t = +el.dataset.read, d = +el.dataset.dec, ro = el.closest('.readout');
    ro.classList.remove('is-stable');
    if (reduce) { el.textContent = t.toFixed(d); ro.classList.add('is-stable'); return; }
    const t0 = performance.now(), dur = 1600;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const jitter = k < 1 ? (Math.random() - .5) * t * 0.004 * (1 - k) : 0;
      el.textContent = Math.max(0, t * e + jitter).toFixed(d);
      if (k < 1) requestAnimationFrame(step); else ro.classList.add('is-stable');
    };
    el.textContent = (0).toFixed(d); requestAnimationFrame(step);
  };
  const slides = document.querySelectorAll('.hx');
  if (!slides.length) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.intersectionRatio > .6) { const v = e.target.querySelector('[data-read]'); v && run(v); } }), { threshold: [.6] });
  slides.forEach((s) => io.observe(s));
})();

// ---------- Clients: auto-scroll + drag/swipe ----------
(() => {
  document.querySelectorAll('[data-marq]').forEach((m) => {
    m.classList.add('marq--js');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = false, down = false, sx = 0, sl = 0, moved = false, resume;
    const half = () => m.scrollWidth / 2;
    const wrap = () => { const h = half(); if (m.scrollLeft >= h) m.scrollLeft -= h; else if (m.scrollLeft < 0) m.scrollLeft += h; };
    let last = performance.now(), acc = 0;
    const tick = (now) => { const dt = now - last; last = now; if (!paused && !down && !reduce) { acc += dt * 0.045; const px = Math.floor(acc); if (px) { m.scrollLeft += px; acc -= px; wrap(); } } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const pause = () => { paused = true; clearTimeout(resume); };
    const later = () => { clearTimeout(resume); resume = setTimeout(() => { paused = false; }, 2500); };
    m.addEventListener('mouseenter', pause); m.addEventListener('mouseleave', later);
    m.addEventListener('touchstart', pause, { passive: true }); m.addEventListener('touchend', later);
    m.addEventListener('wheel', () => { pause(); later(); }, { passive: true });
    m.addEventListener('scroll', () => { if (!down) wrap(); }, { passive: true });
    m.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = m.scrollLeft; m.classList.add('is-drag'); });
    window.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; m.scrollLeft = sl - dx; wrap(); });
    window.addEventListener('pointerup', () => { if (!down) return; down = false; m.classList.remove('is-drag'); later(); });
    m.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    m.addEventListener('dragstart', (e) => e.preventDefault());
  });
})();

// ---------- FAQ: smooth open/close ----------
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.faq-x details').forEach((d) => {
    const s = d.querySelector('summary');
    s.addEventListener('click', (e) => {
      if (reduce || d.dataset.anim) return;
      e.preventDefault();
      const start = d.offsetHeight;
      d.dataset.anim = '1';
      if (d.open) {
        const end = s.offsetHeight + parseFloat(getComputedStyle(d).borderTopWidth) * 2;
        const a = d.animate({ height: [start + 'px', end + 'px'] }, { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' });
        a.onfinish = () => { d.open = false; delete d.dataset.anim; };
      } else {
        d.style.height = start + 'px'; d.open = true;
        const end = d.scrollHeight + 2; d.style.height = '';
        const a = d.animate({ height: [start + 'px', end + 'px'] }, { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.onfinish = () => { delete d.dataset.anim; };
      }
    });
  });
})();

// ---------- Product gallery (studio + real photo) ----------
(() => {
  document.querySelectorAll('[data-pgal]').forEach((g) => {
    const t = g.querySelector('.pgal__track'), btns = [...g.querySelectorAll('.pgal__thumbs button')];
    btns.forEach((b, i) => b.addEventListener('click', () => t.scrollTo({ left: i * t.clientWidth, behavior: 'smooth' })));
    t.addEventListener('scroll', () => { const i = Math.round(t.scrollLeft / t.clientWidth); btns.forEach((b, j) => b.setAttribute('aria-current', String(i === j))); }, { passive: true });
  });
})();

// ---------- Reach map: start drawing when visible ----------
(() => {
  const m = document.querySelector('[data-reach]');
  if (!m) return;
  const svg = m.querySelector('svg');
  try { svg.pauseAnimations(); } catch (e) {}
  new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { m.classList.add('is-in'); try { svg.setCurrentTime(0); svg.unpauseAnimations(); } catch (er) {} o.disconnect(); } }), { threshold: .3 }).observe(m);
})();
