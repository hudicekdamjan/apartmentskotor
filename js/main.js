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
        `${M.apt}: ${f.property.value || M.any_apt}`,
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

  // Quick form: the Apartment list shows only the houses in the chosen place
  document.querySelectorAll('[data-loc-select]').forEach((loc) => {
    const apt = loc.form.elements.property;
    const sync = () => {
      apt.querySelectorAll('optgroup').forEach((g) => { const off = !!loc.value && g.dataset.village !== loc.value; g.hidden = off; g.disabled = off; });
      if (apt.selectedOptions[0]?.disabled) { apt.value = ''; apt.dispatchEvent(new Event('change')); }
    };
    loc.addEventListener('change', sync);
    apt.addEventListener('change', () => { const g = apt.selectedOptions[0]?.parentElement; if (g?.dataset.village && loc.value !== g.dataset.village) { loc.value = g.dataset.village; sync(); } });
    sync();
  });

  // "Ask about AP1" picks the apartment in the booking form
  document.querySelectorAll('[data-pick-unit]').forEach((b) => b.addEventListener('click', () => {
    const sel = document.querySelector('#book [data-unit-select]');
    if (!sel) return;
    sel.value = b.dataset.pickUnit;
    sel.dispatchEvent(new Event('change'));
    document.getElementById('book').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setTimeout(() => sel.focus({ preventScroll: true }), 400);
  }));

  // ----- Booking.com availability: /availability.json is written every hour by the GitHub Action -----
  const calBoxes = [...document.querySelectorAll('.avail[data-cal]')];
  const availMsgs = [...document.querySelectorAll('[data-avail-msg]')];
  const datePairs = [...document.querySelectorAll('[data-wa-form]')].filter((fm) => fm.elements.arrival && fm.elements.departure);
  let AV = {}; // apartment key -> booked [start, end) ranges, once /availability.json has loaded
  if (calBoxes.length || availMsgs.length || datePairs.length) fetch('/availability.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((av) => {
    const units = (av && av.units) || {};
    AV = units;
    const L = T.locale || 'en-GB';
    // Dates are 'YYYY-MM-DD' strings in UTC, so string comparison is date comparison; a range [s, e) books the nights s .. e-1
    const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    const isBooked = (key, day) => units[key].some(([s, e]) => s <= day && day < e);
    const wd = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(L, { weekday: 'narrow', timeZone: 'UTC' }));
    const month = (key, y, m) => {
      const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      let cells = '<span></span>'.repeat(lead);
      for (let d = 1; d <= days; d++) {
        const day = iso(y, m, d), past = day < today, b = !past && isBooked(key, day);
        cells += `<span class="${past ? 'is-past' : b ? 'is-booked' : 'is-free'}">${d}${b ? `<span class="sr"> ${T.avail_booked}</span>` : ''}</span>`;
      }
      const title = new Date(Date.UTC(y, m, 1)).toLocaleDateString(L, { month: 'long', year: 'numeric', timeZone: 'UTC' });
      return `<div class="cal-month"><p class="cal-title">${title}</p><div class="cal-grid"><b aria-hidden="true">${wd.join('</b><b aria-hidden="true">')}</b>${cells}</div></div>`;
    };
    const now = new Date();
    calBoxes.forEach((box) => {
      const key = box.dataset.cal;
      if (!Array.isArray(units[key])) return;
      const prev = box.querySelector('[data-cal-prev]'), next = box.querySelector('[data-cal-next]'), out = box.querySelector('[data-cal-months]');
      let off = 0;
      const draw = () => {
        const y = now.getFullYear(), m = now.getMonth() + off;
        out.innerHTML = month(key, y, m) + month(key, y, m + 1);
        prev.disabled = off <= 0; next.disabled = off >= 10;
      };
      prev.addEventListener('click', () => { off--; draw(); });
      next.addEventListener('click', () => { off++; draw(); });
      draw();
      box.hidden = false;
    });
    // The booking form says at once whether the chosen nights are free in that apartment
    availMsgs.forEach((msg) => {
      const f = msg.closest('form').elements;
      const check = () => {
        const opt = f.property.selectedOptions[0], key = opt && opt.dataset.cal, a = f.arrival.value, b = f.departure.value;
        if (!key || !Array.isArray(units[key]) || !a || !b || b <= a) { msg.hidden = true; return; }
        const clash = units[key].some(([s, e]) => a < e && b > s);
        msg.textContent = clash ? T.booked_warn : T.dates_free;
        msg.classList.toggle('is-bad', clash);
        msg.hidden = false;
      };
      [f.property, f.arrival, f.departure].forEach((el) => el.addEventListener('change', check));
      check();
    });
  }).catch(() => {}); // no data (local preview, first deploy): calendars stay hidden, the form works as before

  // ----- Date picker: tapping Arrival/Departure opens one calendar for the pair, with booked nights struck out -----
  if (datePairs.length) {
    const L = T.locale || 'en-GB';
    const isoD = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    const nextDay = (s) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
    // Apartments the form is asking about: the chosen one, its house (optgroup), or every apartment listed
    const keysFor = (form) => {
      const sel = form.elements.property, opt = sel && sel.selectedOptions[0];
      if (opt && opt.dataset.cal) return opt.dataset.cal.split(' ');
      if (opt && opt.parentElement.tagName === 'OPTGROUP') return [...opt.parentElement.querySelectorAll('[data-cal]')].map((o) => o.dataset.cal);
      const loc = form.elements.location && form.elements.location.selectedOptions[0];
      if (loc && loc.dataset.cal) return loc.dataset.cal.split(' ');
      return sel ? [...sel.querySelectorAll('[data-cal]')].map((o) => o.dataset.cal) : [];
    };
    // A night counts as taken only when every apartment in question is booked that night
    const fullOn = (keys, day) => keys.length > 0 && keys.every((k) => AV[k].some(([s, e]) => s <= day && day < e));
    const narrow = matchMedia('(max-width: 600px)');
    const pop = document.createElement('div');
    pop.className = 'dp'; pop.hidden = true;
    pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', T.pick_date);
    pop.innerHTML = `<div class="dp-head"><button class="cal-btn" type="button" data-dp-prev aria-label="${T.avail_prev}">‹</button>`
      + `<p class="dp-hint" data-dp-hint aria-live="polite"></p><button class="cal-btn" type="button" data-dp-next aria-label="${T.avail_next}">›</button></div>`
      + '<div class="cal-months dp-months" data-dp-months></div>'
      + `<div class="dp-foot"><p class="avail-legend"><span><i class="lg lg-free"></i>${T.avail_free}</span><span><i class="lg lg-booked"></i>${T.avail_booked}</span></p>`
      + `<button class="dp-link" type="button" data-dp-clear>${T.clear_dates}</button><button class="btn btn-solid dp-done" type="button" data-dp-close>${T.close}</button></div>`;
    document.body.append(pop);
    let cur = null; // {form, a, b (hidden inputs), sa, sb (shown inputs), mode 'a'|'b', off}
    const set = (h, v) => { h.value = v; h._show.value = v ? fmt(v) : ''; h.dispatchEvent(new Event('change', { bubbles: true })); };
    const draw = () => {
      const keys = keysFor(cur.form).filter((k) => Array.isArray(AV[k]));
      const A = cur.a.value, B = cur.b.value, dep = cur.mode === 'b';
      let limit = null; // departure can be the morning a booking starts, never later
      if (dep) for (let d = A, i = 0; i < 400 && !limit; i++, d = nextDay(d)) if (fullOn(keys, d)) limit = d;
      const now = new Date(), n = narrow.matches ? 1 : 2;
      let html = '';
      for (let j = 0; j < n; j++) {
        const y = now.getFullYear(), m = now.getMonth() + cur.off + j;
        const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        let cells = '<span></span>'.repeat(lead);
        for (let d = 1; d <= days; d++) {
          const day = isoD(y, m, d), past = day < today, full = !past && fullOn(keys, day) && day !== limit;
          const off = past || (dep ? day <= A || (limit && day > limit) : full);
          const sel = A && (day === A || day === B) ? ' is-end' : A && B && day > A && day < B ? ' is-in' : '';
          const label = new Date(day + 'T12:00:00Z').toLocaleDateString(L, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) + (full ? `, ${T.avail_booked}` : '');
          cells += `<button type="button" class="${past ? 'is-past' : full ? 'is-booked' : 'is-free'}${sel}" data-day="${day}" aria-label="${label}"${off ? ' disabled' : ''}>${d}</button>`;
        }
        const title = new Date(Date.UTC(y, m, 1)).toLocaleDateString(L, { month: 'long', year: 'numeric', timeZone: 'UTC' });
        html += `<div class="cal-month"><p class="cal-title">${title}</p><div class="cal-grid"><b aria-hidden="true">${wdays.join('</b><b aria-hidden="true">')}</b>${cells}</div></div>`;
      }
      pop.querySelector('[data-dp-months]').innerHTML = html;
      pop.querySelector('[data-dp-hint]').textContent = dep ? T.pick_out : T.pick_in;
      pop.querySelector('[data-dp-prev]').disabled = cur.off <= 0;
      pop.querySelector('[data-dp-next]').disabled = cur.off >= 11;
    };
    const wdays = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(L, { weekday: 'narrow', timeZone: 'UTC' }));
    const place = () => {
      pop.classList.toggle('dp-sheet', narrow.matches);
      if (narrow.matches) { pop.style.left = pop.style.top = ''; return; }
      const r = (cur.mode === 'b' ? cur.sb : cur.sa).closest('.q-field, .f-row').getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(r.left + scrollX, document.documentElement.clientWidth + scrollX - pop.offsetWidth - 8)) + 'px';
      pop.style.top = r.bottom + scrollY + 6 + 'px';
    };
    const focusDay = () => (pop.querySelector('.is-end:not(:disabled)') || pop.querySelector('[data-day]:not(:disabled)'))?.focus({ preventScroll: true });
    const close = (back) => { if (!cur) return; pop.hidden = true; if (back) (cur.mode === 'b' ? cur.sb : cur.sa).focus(); cur = null; };
    const open = (pair, mode) => {
      const start = (mode === 'b' && pair.a.value) || pair.a.value || today;
      const now = new Date(), s = new Date(start + 'T12:00:00Z');
      cur = { ...pair, mode: mode === 'b' && pair.a.value ? 'b' : 'a', off: Math.max(0, (s.getUTCFullYear() - now.getFullYear()) * 12 + s.getUTCMonth() - now.getMonth()) };
      pop.hidden = false; draw(); place(); focusDay();
    };
    datePairs.forEach((form) => {
      const pair = { form };
      [['arrival', 'a'], ['departure', 'b']].forEach(([nm, k]) => {
        const show = form.elements[nm], h = document.createElement('input');
        h.type = 'hidden'; h.name = nm; h._show = show;
        show.removeAttribute('name'); show.removeAttribute('min'); show.type = 'text'; show.readOnly = true;
        show.placeholder = T.pick_date; show.autocomplete = 'off'; show.setAttribute('inputmode', 'none'); show.setAttribute('aria-haspopup', 'dialog');
        show.after(h);
        pair[k] = h; pair['s' + k] = show;
        show.addEventListener('click', () => open(pair, k));
        show.addEventListener('keydown', (e) => { if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); open(pair, k); } });
      });
    });
    pop.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t || t.disabled) return;
      if (t.dataset.day) {
        if (cur.mode === 'a') { set(cur.a, t.dataset.day); set(cur.b, ''); cur.mode = 'b'; draw(); place(); focusDay(); }
        else { set(cur.b, t.dataset.day); close(true); }
      } else if (t.hasAttribute('data-dp-prev')) { cur.off--; draw(); }
      else if (t.hasAttribute('data-dp-next')) { cur.off++; draw(); }
      else if (t.hasAttribute('data-dp-clear')) { set(cur.a, ''); set(cur.b, ''); cur.mode = 'a'; draw(); place(); }
      else if (t.hasAttribute('data-dp-close')) close(true);
    });
    document.addEventListener('pointerdown', (e) => { if (cur && !pop.contains(e.target) && e.target !== cur.sa && e.target !== cur.sb) close(false); });
    document.addEventListener('keydown', (e) => { if (cur && e.key === 'Escape') close(true); });
    addEventListener('resize', () => { if (cur) { draw(); place(); } });
  }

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
