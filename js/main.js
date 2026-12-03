// Apartments Kotor: menu, language switch, filters, gallery, WhatsApp/Viber inquiry. No dependencies.
// Designed & Developed by BokaLab | https://bokalab.me
(() => {
  const WA = document.documentElement.dataset.wa;
  const T = JSON.parse(document.getElementById('i18n')?.textContent || '{}');
  const M = T.msg || {};
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);

  // Header turns solid once the hero is scrolled past (always solid on pages without a photo header)
  const header = document.querySelector('[data-header]');
  const fixedSolid = document.body.classList.contains('solid-header');
  const onScroll = () => header.classList.toggle('is-solid', fixedSolid || window.scrollY > 40);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  // Mobile menu
  const btn = document.querySelector('[data-menu]');
  const nav = document.getElementById('site-nav');
  const setMenu = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
  };
  btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  matchMedia('(min-width: 960px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });

  // Language menu closes on outside click / Escape
  const langBox = document.querySelector('[data-lang]');
  document.addEventListener('click', (e) => { if (langBox && langBox.open && !langBox.contains(e.target)) langBox.open = false; });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (langBox && langBox.open) { langBox.open = false; langBox.querySelector('summary').focus(); }
    if (nav.classList.contains('is-open')) { setMenu(false); btn.focus(); }
  });

  // Homes filter
  const chips = [...document.querySelectorAll('[data-filter]')];
  const homes = [...document.querySelectorAll('[data-homes] .home')];
  const status = document.querySelector('[data-filter-status]');
  chips.forEach((c) => c.addEventListener('click', () => {
    const f = c.dataset.filter;
    let shown = 0;
    homes.forEach((h) => {
      const ok = f === 'all' || h.dataset.type === f || h.dataset.loc === f || (h.dataset.tags || '').split(' ').includes(f);
      h.hidden = !ok;
      if (ok) shown++;
    });
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
    if (status) status.textContent = shown === 1 ? T.shown_one : fill(T.shown_many, { n: shown });
  }));

  // ----- Inquiry: build the message, open WhatsApp or Viber -----
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const fmt = (v) => new Date(v + 'T12:00:00').toLocaleDateString(M.locale || 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const datesLine = (a, b) => `${M.dates}: ${a && b ? `${fmt(a)} – ${fmt(b)}` : a ? `${M.from} ${fmt(a)}` : M.flex}`;
  const guestsLine = (a, k) => `${M.guests}: ${a} ${a === '1' ? M.adult : M.adults}${k !== '0' ? `, ${k} ${k === '1' ? M.child : M.children} (0–12)` : ''}`;
  const text = (lines) => lines.filter(Boolean).join('\n');
  // An anchor click is the most reliable way to open wa.me: it is never treated as a blocked popup
  const openUrl = (url) => {
    const a = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener' });
    document.body.appendChild(a); a.click(); a.remove();
  };
  const sendWA = (lines) => openUrl(`https://wa.me/${WA}?text=${encodeURIComponent(text(lines))}`);
  const sendViber = (lines, out) => {
    const msg = text(lines);
    if (out) out.textContent = T.vb_copied;
    // Viber cannot prefill text, so the message goes to the clipboard first (started in the click, before leaving the page)
    const copy = navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(msg) : Promise.reject();
    copy.catch(() => {
      try {
        const ta = Object.assign(document.createElement('textarea'), { value: msg });
        ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove();
        if (!ok && out) out.textContent = T.vb_nocopy;
      } catch (e) { if (out) out.textContent = T.vb_nocopy; }
    });
    location.href = `viber://chat?number=%2B${WA}`;
  };

  document.querySelectorAll('[data-wa-form]').forEach((form) => {
    const f = form.elements;
    if (f.arrival && f.departure) {
      f.arrival.min = today; f.departure.min = today;
      f.arrival.addEventListener('change', () => { if (f.arrival.value) f.departure.min = f.arrival.value; });
      f.departure.addEventListener('input', () => { f.departure.setCustomValidity(''); f.departure.removeAttribute('aria-invalid'); });
    }
    const err = form.querySelector('[data-dates-err]');
    const out = form.querySelector('[data-form-status]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const a = f.arrival.value, b = f.departure.value;
      if (a && b && b <= a) {
        if (err) { err.hidden = false; f.departure.setAttribute('aria-invalid', 'true'); f.departure.focus(); }
        else { f.departure.setCustomValidity(T.dates_err); f.departure.reportValidity(); }
        return;
      }
      if (err) err.hidden = true;
      const quick = form.dataset.waForm === 'quick';
      const lines = quick ? [
        M.hello_q,
        `${M.loc}: ${f.location.value || M.any}`,
        datesLine(a, b),
        guestsLine(f.adults.value, f.children.value),
      ] : [
        M.hello_b,
        f.name.value.trim() && `${M.name}: ${f.name.value.trim()}`,
        `${M.apt}: ${f.property.value || M.any_apt}`,
        datesLine(a, b),
        guestsLine(f.adults.value, f.children.value),
        f.message.value.trim() && `${M.msg}: ${f.message.value.trim()}`,
      ];
      if (e.submitter && e.submitter.value === 'viber') sendViber(lines, out); else sendWA(lines);
    });
  });

  // "Ask about AP1" picks the apartment in the booking form
  document.querySelectorAll('[data-pick-unit]').forEach((b) => b.addEventListener('click', () => {
    const sel = document.querySelector('#book [data-unit-select]');
    if (!sel) return;
    sel.value = b.dataset.pickUnit;
    document.getElementById('book').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => sel.focus({ preventScroll: true }), 400);
  }));

  // ----- Lightbox gallery -----
  const lb = document.querySelector('[data-lb]');
  if (lb && typeof lb.showModal === 'function') {
    const img = lb.querySelector('[data-lb-img]');
    const num = lb.querySelector('[data-lb-num]');
    const cap = lb.querySelector('[data-lb-count]');
    let list = [], i = 0, opener = null;
    const show = () => {
      const a = list[i];
      img.src = a.href; img.width = a.dataset.w; img.height = a.dataset.h;
      img.alt = a.querySelector('img').alt;
      num.textContent = `${i + 1} / ${list.length}`;
      cap.textContent = fill(T.photo_n, { i: i + 1, n: list.length });
      const nx = list[(i + 1) % list.length]; if (nx) new Image().src = nx.href;
    };
    const open = (group, start) => {
      list = [...document.querySelectorAll(`[data-lb-item="${group}"]`)];
      if (!list.length) return;
      i = start; opener = document.activeElement; show(); lb.showModal();
      lb.classList.toggle('lb-single', list.length < 2);
    };
    const step = (d) => { i = (i + d + list.length) % list.length; show(); };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-lb-item]');
      if (a) { e.preventDefault(); open(a.dataset.lbItem, [...document.querySelectorAll(`[data-lb-item="${a.dataset.lbItem}"]`)].indexOf(a)); }
      const o = e.target.closest('[data-lb-open]');
      if (o) open(o.dataset.lbOpen, 0);
    });
    lb.querySelector('[data-lb-prev]').addEventListener('click', () => step(-1));
    lb.querySelector('[data-lb-next]').addEventListener('click', () => step(1));
    lb.querySelector('[data-lb-close]').addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('close', () => { if (opener) opener.focus(); });
    lb.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
    let x0 = null;
    lb.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); x0 = null; });
  }

  // Route on the map draws once when it comes into view
  const route = document.querySelector('[data-route]');
  if (route && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    route.classList.add('is-waiting');
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { route.classList.remove('is-waiting'); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(route);
  }
})();
