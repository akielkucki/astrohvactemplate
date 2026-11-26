/* HVAC lead site: menu, FAQ, symptom chips, lead form, SMS preview, mobile dock. No libraries. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);

  const formatPhone = (raw) => {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length === 11 && d[0] === '1') d = d.slice(1);
    return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : String(raw || '').trim();
  };

  /* ---------- Main nav: mega panels (desktop) and drawer accordions (mobile) ---------- */
  const nav = $('[data-nav]');
  const header = $('[data-header]');
  const drawerBtn = $('[data-menu-toggle]');
  const toggles = $$('[data-mega-toggle]');
  const desktop = window.matchMedia('(min-width: 1120px)');
  const hoverable = window.matchMedia('(hover: hover) and (pointer: fine)');
  const panelOf = (btn) => document.getElementById(btn.getAttribute('aria-controls'));
  const isOpen = (btn) => btn.getAttribute('aria-expanded') === 'true';
  let hoverOpenedAt = 0;
  let closeTimer;
  let pinned = null; // a panel opened by click stays open until a click outside or Escape

  const setPanel = (btn, open) => {
    btn.setAttribute('aria-expanded', String(open));
    panelOf(btn).hidden = !open;
    if (!open && pinned === btn) pinned = null;
  };
  const closePanels = (except) => toggles.forEach((b) => b !== except && isOpen(b) && setPanel(b, false));
  const setDrawer = (open) => {
    if (!drawerBtn || !nav) return;
    drawerBtn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
    if (!open) closePanels();
  };

  toggles.forEach((btn) => {
    const item = btn.closest('.nav-item');
    btn.addEventListener('click', () => {
      clearTimeout(closeTimer);
      // A mouse that just opened the panel by hovering should not close it with the same click.
      if (desktop.matches && isOpen(btn) && Date.now() - hoverOpenedAt < 600) {
        pinned = btn;
        return;
      }
      const open = !isOpen(btn);
      if (desktop.matches) closePanels(btn);
      setPanel(btn, open);
      if (open && desktop.matches) pinned = btn;
    });
    item.addEventListener('mouseenter', () => {
      if (!desktop.matches || !hoverable.matches) return;
      clearTimeout(closeTimer);
      if (isOpen(btn)) return;
      const switching = toggles.some(isOpen);
      closeTimer = setTimeout(() => {
        closePanels(btn);
        setPanel(btn, true);
        hoverOpenedAt = Date.now();
      }, switching ? 0 : 90);
    });
    item.addEventListener('mouseleave', () => {
      if (!desktop.matches || !hoverable.matches || pinned === btn) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => setPanel(btn, false), 220);
    });
    // Keyboard: close a desktop panel once focus moves past its last link.
    item.addEventListener('focusout', (e) => {
      if (desktop.matches && isOpen(btn) && e.relatedTarget && !item.contains(e.relatedTarget)) setPanel(btn, false);
    });
  });

  if (drawerBtn) drawerBtn.addEventListener('click', () => setDrawer(drawerBtn.getAttribute('aria-expanded') !== 'true'));
  if (nav) {
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) setDrawer(false);
    });
  }
  document.addEventListener('click', (e) => {
    if (header && !header.contains(e.target)) {
      closePanels();
      if (nav && nav.classList.contains('is-open')) setDrawer(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = toggles.find(isOpen);
    if (open && desktop.matches) {
      setPanel(open, false);
      open.focus();
    } else if (nav && nav.classList.contains('is-open')) {
      setDrawer(false);
      drawerBtn.focus();
    }
  });
  desktop.addEventListener('change', () => setDrawer(false));

  /* ---------- Marquee pause (moving content needs a way to stop it) ---------- */
  $$('[data-marquee]').forEach((m) => {
    const b = $('[data-marquee-toggle]', m);
    if (!b) return;
    b.addEventListener('click', () => {
      const paused = m.classList.toggle('is-paused');
      b.setAttribute('aria-pressed', String(paused));
      b.textContent = paused ? 'Play' : 'Pause';
    });
  });

  /* ---------- FAQ (open without JS, collapsed with JS) ---------- */
  $$('[data-faq-toggle]').forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel) return;
    btn.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      panel.hidden = open;
    });
  });

  /* ---------- Mobile dock hides while the form has focus ---------- */
  const leadForms = $$('form[data-lead-form]');
  document.addEventListener('focusin', (e) => {
    if (e.target.closest('form[data-lead-form]')) document.body.classList.add('dock-hidden');
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      const active = document.activeElement;
      if (!active || !active.closest('form[data-lead-form]')) document.body.classList.remove('dock-hidden');
    }, 0);
  });

  /* ---------- Lead form ---------- */
  leadForms.forEach((form) => {
    const card = form.closest('.form-card') || form.parentElement;
    const endpoint = (form.dataset.endpoint || '').trim();
    const submit = $('[data-submit]', form);
    const submitLabel = submit.textContent;
    const alertBox = $('[data-form-alert]', form);
    const success = $('[data-form-success]', card);
    const issue = form.elements.issue;
    const chips = $$('input[name="topic"]', form);
    let prefill = '';

    // SMS preview on the same page (homepage).
    const ownerBubble = $('[data-sms-owner]');
    const smsLabel = $('[data-sms-label]');
    const sample = ownerBubble ? {
      name: ownerBubble.dataset.sampleName,
      phone: ownerBubble.dataset.samplePhone,
      issue: ownerBubble.dataset.sampleIssue,
    } : null;
    const sampleLabel = smsLabel ? smsLabel.textContent : '';

    const updatePreview = () => {
      if (!ownerBubble) return;
      const name = form.elements.name.value.trim();
      const phone = form.elements.phone.value.trim();
      const text = issue.value.trim().replace(/,$/, '');
      const live = Boolean(name || phone || text);
      const vals = {
        name: name || sample.name,
        phone: phone ? formatPhone(phone) : sample.phone,
        issue: text || sample.issue,
      };
      ownerBubble.textContent = ownerBubble.dataset.template.replace(/\{(\w+)\}/g, (_, k) => vals[k] || '');
      if (smsLabel) smsLabel.textContent = live ? 'Live preview of the text your request sends' : sampleLabel;
    };
    form.addEventListener('input', updatePreview);

    const selectTopic = (value) => {
      const chip = chips.find((c) => c.value.toLowerCase() === String(value).toLowerCase());
      if (!chip) return;
      chip.checked = true;
      chip.dispatchEvent(new Event('change', { bubbles: true }));
    };

    chips.forEach((chip) => {
      chip.addEventListener('change', () => {
        const current = issue.value.trim();
        const untouched = !current || current === prefill.trim();
        if (untouched) {
          prefill = chip.value === 'Something else' ? '' : `${chip.value}, `;
          issue.value = prefill;
        }
        updatePreview();
        setInvalid(issue, false);
      });
    });

    const setInvalid = (input, bad, msg = '') => {
      const field = input.closest('.field, .consent-wrap');
      const err = field && $('.field-error', field);
      if (field) field.classList.toggle('is-invalid', bad);
      input.setAttribute('aria-invalid', bad ? 'true' : 'false');
      if (err) {
        err.textContent = bad ? msg : '';
        err.hidden = !bad;
      }
    };

    // Clear a field's error as soon as it is fixed.
    ['name', 'phone', 'issue'].forEach((n) => {
      const el = form.elements[n];
      if (el) el.addEventListener('input', () => el.getAttribute('aria-invalid') === 'true' && setInvalid(el, false));
    });

    const showAlert = (kind) => {
      $$('[data-alert]', alertBox).forEach((p) => { p.hidden = p.dataset.alert !== kind; });
    };

    const validate = () => {
      const name = form.elements.name;
      const phone = form.elements.phone;
      const consent = form.elements.consent;
      const digits = phone.value.replace(/\D/g, '');
      const phoneOk = digits.length === 10 || (digits.length === 11 && digits[0] === '1');
      const checks = [
        [name, !name.value.trim(), 'Add your name so we know who to ask for.'],
        [phone, !phoneOk, 'Enter a 10-digit phone number so we can text you back.'],
        [issue, !issue.value.trim().replace(/,$/, ''), 'Tell us what is going on. A few words is enough.'],
      ];
      if (consent) checks.push([consent, !consent.checked, 'Check the box so we can text you about this request.']);
      let first = null;
      for (const [el, bad, msg] of checks) {
        setInvalid(el, bad, msg);
        if (bad && !first) first = el;
      }
      return first;
    };

    const setLoading = (on) => {
      submit.disabled = on;
      submit.textContent = on ? 'Sending…' : submitLabel;
      form.setAttribute('aria-busy', String(on));
    };

    const showSuccess = (phone) => {
      const target = $('[data-success-phone]', success);
      if (target) target.textContent = formatPhone(phone) || 'your phone';
      form.hidden = true;
      $$('.form-head', card).forEach((h) => { h.hidden = true; });
      success.hidden = false;
      success.focus({ preventScroll: true });
      success.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      document.body.classList.remove('dock-hidden');
    };

    // Demo mode: no endpoint configured. Add ?form-error to the URL to preview the error state.
    const demoSend = (payload) => new Promise((resolve, reject) => {
      console.info('[demo] form.endpoint is empty, nothing was sent. Payload:', payload);
      setTimeout(() => (params.has('form-error') ? reject(new Error('demo error')) : resolve()), 1200);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.getAttribute('aria-busy') === 'true') return;
      showAlert(null);

      const bad = validate();
      if (bad) {
        showAlert('invalid');
        bad.focus();
        return;
      }

      const payload = {
        name: form.elements.name.value.trim(),
        phone: form.elements.phone.value.trim(),
        email: form.elements.email ? form.elements.email.value.trim() : '',
        topic: (chips.find((c) => c.checked) || {}).value || '',
        issue: issue.value.trim().replace(/,$/, ''),
        consent: form.elements.consent ? form.elements.consent.checked : true,
        page: location.pathname,
        submittedAt: new Date().toISOString(),
      };

      // Honeypot filled in: act like it worked, send nothing.
      if (form.elements.website && form.elements.website.value) {
        showSuccess(payload.phone);
        return;
      }

      setLoading(true);
      try {
        if (!endpoint) {
          await demoSend(payload);
        } else {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
        }
        setLoading(false);
        showSuccess(payload.phone);
      } catch (err) {
        console.error('Lead form failed:', err);
        setLoading(false);
        showAlert('failed');
        submit.focus();
      }
    });

    // Preselect a chip from ?topic=Maintenance
    if (params.get('topic')) selectTopic(params.get('topic'));
    form.selectTopic = selectTopic;
  });

  /* ---------- Links that jump to the form ---------- */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#request"], a[data-topic]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const target = href.startsWith('#') ? document.getElementById(href.slice(1)) : null;
    const form = target && ($('form[data-lead-form]', target) || $('form[data-lead-form]', target.parentElement));
    if (!target || !form || form.hidden) return;
    e.preventDefault();
    if (link.dataset.topic && form.selectTopic) form.selectTopic(link.dataset.topic);
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    form.elements.name.focus({ preventScroll: true });
    history.replaceState(null, '', href);
  });
})();
