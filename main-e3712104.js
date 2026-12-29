{
  'use strict';
  const d = document, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
  d.documentElement.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  /* analytics: dataLayer only, never PII */
  window.dataLayer = window.dataLayer || [];
  const page = d.body.dataset.page || 'home';
  const track = (event, params = {}) => window.dataLayer.push({ event, page_type: page, ...params });
  d.addEventListener('click', (e) => {
    const a = e.target.closest('[data-track]');
    if (a) track(a.dataset.track, { link_location: a.closest('section,header,footer,nav,aside')?.className.split(' ')[0] || 'float' });
  });

  /* attribution: first touch per session, refreshed when new campaign params arrive */
  const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  const qs = new URLSearchParams(location.search);
  let attr = store.get('emma_attr');
  if (!attr || KEYS.some((k) => qs.get(k))) {
    attr = { landing_page: location.pathname + location.search, referrer: d.referrer || '' };
    KEYS.forEach((k) => { if (qs.get(k)) attr[k] = qs.get(k).slice(0, 200); });
    store.set('emma_attr', attr);
  }

  /* mobile menu */
  const menu = $('[data-menu]'), openBtn = $('[data-menu-open]');
  let lastFocus;
  const trap = (e) => {
    if (e.key === 'Escape') return closeMenu();
    if (e.key !== 'Tab') return;
    const f = $$('a,button', menu), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  function openMenu() { lastFocus = d.activeElement; menu.hidden = false; openBtn.setAttribute('aria-expanded', 'true'); d.body.style.overflow = 'hidden'; menu.addEventListener('keydown', trap); $('[data-menu-close]', menu).focus(); }
  function closeMenu() { menu.hidden = true; openBtn.setAttribute('aria-expanded', 'false'); d.body.style.overflow = ''; menu.removeEventListener('keydown', trap); lastFocus?.focus(); }
  openBtn?.addEventListener('click', openMenu);
  $('[data-menu-close]', menu)?.addEventListener('click', closeMenu);
  $$('[data-menu-link]', menu).forEach((a) => a.addEventListener('click', () => { if (!a.dataset.soon) closeMenu(); }));

  /* pages not built yet (development only) */
  const soon = $('[data-soon-dialog]');
  d.addEventListener('click', (e) => {
    const a = e.target.closest('[data-soon]');
    if (!a || !soon) return;
    e.preventDefault();
    if (!menu.hidden) closeMenu();
    $('[data-soon-title]', soon).textContent = a.dataset.soon;
    soon.showModal();
  });
  $$('[data-soon-close]', soon).forEach((b) => b.addEventListener('click', () => soon.close()));

  /* horizontal carousels (events tiles <1020px, reviews always): native scroll-snap, RTL-aware buttons, keyboard, count */
  const carousel = (trackEl, navEl, sel) => {
    if (!trackEl || !navEl) return;
    const items = [...trackEl.children], prev = $(sel.prev, navEl), next = $(sel.next, navEl), count = $(sel.count, navEl);
    const pad = () => parseFloat(getComputedStyle(trackEl).paddingRight) || 0;
    const current = () => {
      const edge = trackEl.getBoundingClientRect().right - pad(); let best = 0, bd = Infinity;
      items.forEach((it, i) => { const dd = Math.abs(it.getBoundingClientRect().right - edge); if (dd < bd) { bd = dd; best = i; } });
      return best;
    };
    const go = (i) => items[Math.max(0, Math.min(items.length - 1, i))].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest', inline: 'start' });
    const sync = () => {
      const over = trackEl.scrollWidth > trackEl.clientWidth + 4;
      if (sel.hideWhenFits) navEl.hidden = !over;
      trackEl.tabIndex = over ? 0 : -1;
      prev.disabled = !over || current() === 0;
      next.disabled = !over || Math.abs(trackEl.scrollLeft) + trackEl.clientWidth >= trackEl.scrollWidth - 4;
      count.textContent = `${current() + 1} / ${items.length}`;
    };
    prev.addEventListener('click', () => go(current() - 1));
    next.addEventListener('click', () => go(current() + 1));
    trackEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() + 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current() - 1); }
    });
    trackEl.addEventListener('scroll', sync, { passive: true });
    new ResizeObserver(sync).observe(trackEl);
  };
  carousel($('[data-evtrack]'), $('[data-evnav]'), { prev: '[data-prev]', next: '[data-next]', count: '[data-count]', hideWhenFits: true });
  carousel($('[data-rvtrack]'), $('[data-rvnav]'), { prev: '[data-rv-prev]', next: '[data-rv-next]', count: '[data-rv-count]' });

  /* video: muted, plays only while visible, never with sound, respects reduced motion */
  const vids = $$('video[data-autoplay]');
  if (vids.length && !reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.preload = 'auto'; x.target.play().catch(() => {}); } else x.target.pause(); }), { threshold: .25 });
    vids.forEach((v) => io.observe(v));
  }

  /* lightbox */
  const lb = $('[data-lb]'), shots = $$('[data-lb-open]');
  let idx = 0;
  const show = (i) => {
    idx = (i + shots.length) % shots.length;
    const node = $('.m', shots[idx]).cloneNode(true);
    node.querySelectorAll('img').forEach((im) => { im.loading = 'eager'; im.sizes = '100vw'; });
    const v = node.querySelector('video'); if (v) { v.controls = true; v.removeAttribute('data-autoplay'); v.preload = 'metadata'; }
    $('[data-lb-stage]', lb).replaceChildren(node);
    $('[data-lb-cap]', lb).textContent = `${shots[idx].getAttribute('aria-label').replace('הגדלה: ', '')} · ${idx + 1} מתוך ${shots.length}`;
  };
  shots.forEach((b, i) => b.addEventListener('click', () => { lastFocus = b; show(i); lb.showModal(); }));
  $('[data-lb-close]', lb)?.addEventListener('click', () => lb.close());
  $('[data-lb-prev]', lb)?.addEventListener('click', () => show(idx - 1));
  $('[data-lb-next]', lb)?.addEventListener('click', () => show(idx + 1));
  lb?.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') show(idx + 1); if (e.key === 'ArrowRight') show(idx - 1); });
  lb?.addEventListener('close', () => { $('[data-lb-stage]', lb).replaceChildren(); lastFocus?.focus(); });
  lb?.addEventListener('click', (e) => { if (e.target === lb || e.target.matches('[data-lb-stage]')) lb.close(); });
  let tx = 0;
  lb?.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  lb?.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) show(idx + (dx > 0 ? 1 : -1)); });

  /* reviews: expand truncated text */
  $$('[data-clamp]').forEach((t) => {
    const btn = t.nextElementSibling, p = t.firstElementChild;
    if (p.scrollHeight <= p.clientHeight + 2) { t.classList.remove('is-clamped'); return; }
    btn.hidden = false;
    btn.addEventListener('click', () => { const closed = t.classList.toggle('is-clamped'); btn.setAttribute('aria-expanded', String(!closed)); btn.textContent = closed ? btn.dataset.more : btn.dataset.less; });
  });

  /* lead form */
  /* brit offer dialog */
  const ofd = $('[data-offer]');
  if (ofd) {
    let ofdFrom = null;
    $$('[data-offer-open]').forEach((b) => b.addEventListener('click', () => { ofdFrom = b; ofd.showModal(); track('offer_open', { offer_id: 'brit150' }); }));
    $('[data-offer-close]', ofd).addEventListener('click', () => ofd.close());
    ofd.addEventListener('click', (e) => { if (e.target === ofd) ofd.close(); });
    ofd.addEventListener('close', () => ofdFrom?.focus());
  }

  /* lead forms (contact + offer) */
  $$('[data-form]').forEach((form) => {
    const FID = form.dataset.form || 'lead', P = form.dataset.idp || '';
    const evFixed = form.querySelector('input[type=hidden][name=event]');
    const M = JSON.parse(form.dataset.msg);
    const fName = form.elements.name, fPhone = form.elements.phone, evSet = $('.fld--ev', form);
    const status = $('[data-status]', form), submit = $('.form__submit', form), label = $('[data-submit-label]', form), labelText = label.textContent;
    const test = form.dataset.test === 'true', endpoint = form.dataset.endpoint;
    Object.entries(attr).forEach(([k, v]) => { if (form.elements[k]) form.elements[k].value = v; });
    const preset = d.body.dataset.event; // event pages preset the event and hide the choice
    if (preset && !evFixed) { const r = form.querySelector(`input[name=event][value="${preset}"]`); if (r) r.checked = true; }

    let started = false;
    form.addEventListener('focusin', () => { if (!started) { started = true; track('form_start', { form_id: FID }); } });

    const norm = (v) => v.replace(/[\s\-().]/g, '').replace(/^\+972/, '0').replace(/^972/, '0');
    const okPhone = (v) => /^0(5\d{8}|[23489]\d{7}|7\d{8})$/.test(norm(v));
    const setErr = (el, errId, msg) => { if (!el) return; el.setAttribute('aria-invalid', msg ? 'true' : 'false'); d.getElementById(P + errId).textContent = msg || ''; };
    const validate = () => {
      const bad = [];
      if (fName.value.trim().length < 2) { setErr(fName, 'e-name', M.name); bad.push(fName); } else setErr(fName, 'e-name', '');
      if (!okPhone(fPhone.value)) { setErr(fPhone, 'e-phone', M.phone); bad.push(fPhone); } else setErr(fPhone, 'e-phone', '');
      const ev = evFixed || form.querySelector('input[name=event]:checked');
      if (!ev) { setErr(evSet, 'e-event', M.event); bad.push(form.querySelector('input[name=event]')); } else setErr(evSet, 'e-event', '');
      return bad;
    };
    [fName, fPhone].forEach((i) => i.addEventListener('blur', () => { if (i.value) validate(); }));
    $$('input[name=event]', form).forEach((r) => r.addEventListener('change', () => setErr(evSet, 'e-event', '')));

    const done = (title, text) => {
      form.hidden = true;
      const box = $('[data-done]', form.parentElement); box.hidden = false;
      $('[data-done-title]', box).textContent = title; $('[data-done-text]', box).textContent = text || '';
      box.focus();
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (submit.getAttribute('aria-busy') === 'true') return;
      status.textContent = ''; status.classList.remove('is-err');
      const bad = validate();
      if (bad.length) { bad[0].focus(); track('form_error', { form_id: FID, error_count: bad.length }); return; }
      if (form.elements.website.value) return; // honeypot; server must also rate-limit

      const data = Object.fromEntries(new FormData(form));
      delete data.website;
      data.phone = norm(data.phone);
      data.submitted_at = new Date().toISOString();
      const fp = `${data.phone}|${data.event}|${FID}`;
      if (store.get('emma_last_lead') === fp) { done(M.success, ''); return; } // duplicate: no second conversion

      submit.setAttribute('aria-busy', 'true'); label.textContent = M.loading;
      if (test) {
        await new Promise((r) => setTimeout(r, 600));
        done('מצב בדיקה – הפרטים לא נשלחים.', 'הטופס תקין, אבל לא נשלחה פנייה ולא נרשמה המרה. יעד הלידים עדיין לא הוגדר.');
        return;
      }
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(String(res.status));
        store.set('emma_last_lead', fp);
        track('generate_lead', { form_id: FID, event_type: data.event }); // only after confirmed delivery
        done(M.success, '');
      } catch {
        submit.removeAttribute('aria-busy'); label.textContent = labelText;
        status.classList.add('is-err'); status.textContent = M.error;
        track('form_error', { form_id: FID, error_type: 'network' });
      }
    });
  });

  const gal = $('[data-gal]');
  if (gal) {
    const step = () => gal.clientWidth * 0.8;
    $('[data-gal-next]')?.addEventListener('click', () => gal.scrollBy({ left: -step(), behavior: 'smooth' }));
    $('[data-gal-prev]')?.addEventListener('click', () => gal.scrollBy({ left: step(), behavior: 'smooth' }));
  }

  $$('[data-year]').forEach((y) => { y.textContent = new Date().getFullYear(); });
}
