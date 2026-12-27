'use strict';
function drawIcons() {
  for (const el of document.querySelectorAll('i[data-lucide]')) {
    const name = el.dataset.lucide;
    if (!/^[a-z0-9-]+$/.test(name)) continue;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, val] of Object.entries({
      class: 'icon ' + el.className,
      width: 18,
      height: 18,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.85,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    }))
      svg.setAttribute(key, val);
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.append(use);
    el.replaceWith(svg);
  }
}
function createHomeLedgerUI(api) {
  'use strict';
  const $ = (sel) => document.querySelector(sel);

  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const sum = (arr, fn = (r) => r.amount) => round(arr.reduce((n, row) => n + fn(row), 0));
  const icon = (name, size = 18) =>
    `<svg aria-hidden="true" class="icon" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><use href="#i-${name}"></use></svg>`;
  const logo = () =>
    look.logo
      ? `<img src="${esc(look.logo)}" alt="" width="36" height="36" style="object-fit:contain">`
      : `<svg viewBox="0 0 40 40" width="36" height="36" fill="none" aria-hidden="true"><path d="M3.5 16.7Q3.5 13.8 5.9 12L16.8 3.9Q20 1.65 23.2 3.9L34.1 12Q36.5 13.8 36.5 16.7V32.4A4.6 4.6 0 0 1 31.9 37H8.1A4.6 4.6 0 0 1 3.5 32.4Z" fill="${look.mark}"/><path d="M12.8 29.1v-6.8M20 29.1V15.5M27.2 29.1V19.3" stroke="white" stroke-width="3.75" stroke-linecap="round"/></svg>`;

  function hero(s) {
    const resident = asResident !== null,
      r = resident ? getRow(asResident) : null;
    const paid = resident ? r.paid : s.collected,
      billed = resident ? r.bill : s.billed,
      due = resident ? Math.max(0, r.due) : s.outstanding;
    const positive = resident ? Math.max(0, billed) : sum(s.rows, (row) => Math.max(0, row.bill));
    const percent =
      positive > 0
        ? Math.max(0, Math.min(due > 0 ? 99 : 100, Math.round(((positive - due) / positive) * 100)))
        : due > 0
          ? 0
          : 100;
    const credit = resident ? Math.max(0, -r.due) : s.credits;
    const endText = due > 0 ? money(due) + ' due' : credit ? money(credit) + ' credit' : 'Fully paid';
    return `<section class="hero panel">
  <div class="illustration"></div>
  <div class="inner">
    <div class="hero-title">${icon('wallet', 20)}${resident ? 'Your payments' : 'Total collected'}</div>
    <div class="amount ${money(paid).length + money(billed).length > 17 ? 'long' : ''}"><strong>${money(paid)}</strong><span> / ${money(billed)}</span></div>
    <div class="progress-block"><div class="track" role="progressbar" aria-valuenow="${percent}" aria-label="Percent collected" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div>
    <div class="progress-label"><span>${percent}% ${resident ? 'paid' : credit ? 'covered' : 'collected'}</span><b>${endText}</b></div>
    ${!resident && credit && due ? '<div class="credit-note">' + money(credit) + ' in resident credits</div>' : ''}</div>
    ${!resident ? action('summary', 'Download summary', 'download', 'glass', 'id="btn-summary-pdf"')
      : due > 0 && api.bkashNumber() ? action('bkash', 'Pay with bKash', 'smartphone', 'glass bkash-btn', 'aria-haspopup="dialog"')
      : action('history:' + esc(r.id), 'Payment history', 'clock-3', 'glass')}
  </div>
 </section>`;
  }
  function chart(s, deep = false) {
    const data = categoryData();
    const sliceCount = data.length;
    let start = 0;
    const arcs = data
      .map((d, i) => {
        const frac = d.amount / s.expenses;
        const gap = sliceCount === 1 ? 0 : Math.min(0.009, frac * 0.25);
        const len = frac - gap;
        const val = `<circle class="arc" data-seg="${i}" stroke="${d.color}" r="53" cx="64" cy="64" pathLength="1" stroke-dasharray="${len} ${1 - len}" stroke-dashoffset="${-start - gap / 2}"></circle>`;
        start += frac;
        return val;
      })
      .join('');
    const segs = data
      .map(
        ({ name, color, amount }, i) =>
          `<div class="legend-line" data-seg="${i}" data-amount="${money(amount)}" data-percent="${Math.round((amount / s.expenses) * 100)}% of total"><i style="background:${color}"></i><span>${esc(name)}</span><b>${money(amount)}</b></div>`,
      )
      .join('');
    return `<section class="panel cost-panel">
  <div class="panel-heading"><h2>${deep ? 'Expense breakdown' : 'Shared expenses'}</h2>${deep ? '' : `<button data-act="${asResident === null ? 'go:expenses' : 'shared'}" class="link">View all ${icon('arrow-right', 16)}</button>`}</div>
  <div class="chart-content">
   <div class="donut">
    <svg viewBox="0 0 128 128" role="img" aria-label="Expense breakdown by category" stroke-width="16" fill="none">${arcs || '<circle stroke="#e8ece9" r="53" cx="64" cy="64"></circle>'}</svg>
    <div class="center" data-default="${money(s.expenses)}"><strong>${money(s.expenses)}</strong><small>Total</small></div>
   </div>
   <div class="legend">${segs || '<span class="muted">No shared costs yet.</span>'}</div>
  </div>
  ${deep ? `<div class="share-foot">${icon('split', 17)}Split ${s.divisor} ways <strong>${money(s.share)} each</strong></div>` : ''}
 </section>`;
  }

  /* Design system and local export. All images, fonts and application code are embedded. */
  function defaults() {
    return {
      brand: 'HomeLedger',
      logo: '',
      art: '',
      mode: 'light',
      accent: '#165544',
      ink: '#1d2a27',
      background: '#f8f9f6',
      surface: '#ffffff',
      mark: '#f26a41',
      chart: ['#f47e55', '#39947d', '#f3ba51', '#a69bd8'],
      font: 'DM Sans',
      radius: 21,
      density: 'normal',
      motion: 'smooth',
      speed: 1,
      figures: true,
      charts: true,
      panels: true,
      feedback: true,
      showArt: true,
      showChart: true,
      showAvatars: true,
      showLocation: true,
    };
  }
  let look = defaults();
  const systemMode = matchMedia('(prefers-color-scheme:dark)');
  const designKeys = Object.keys(defaults());
  function parseLook(x) {
    if (!x || typeof x !== 'object') throw Error('Select a HomeLedger theme file.');
    const obj = defaults(),
      color = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
    const choices = {
      motion: ['smooth', 'subtle', 'off'],
      mode: ['light', 'dark', 'system'],
      font: ['DM Sans', 'Manrope', 'Outfit', 'Georgia', 'System'],
      density: ['compact', 'normal', 'spacious'],
    };
    for (const key of designKeys) {
      if (!(key in x) && ['motion', 'speed', 'figures', 'charts', 'panels', 'feedback'].includes(key))
        continue;
      const v = x[key];
      let valid = typeof v === typeof obj[key];
      if (valid) {
        if (key === 'brand') valid = v.trim().length > 0 && v.length <= 24;
        else if (key === 'logo' || key === 'art')
          valid =
            !v || (v.length < 4250000 && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(v));
        else if (choices[key]) valid = choices[key].includes(v);
        else if (key === 'speed') valid = Number.isFinite(v) && v >= 0.5 && v <= 1.5;
        else if (key === 'radius') valid = Number.isFinite(v) && v <= 32 && v >= 0;
        else if (key === 'chart') valid = Array.isArray(v) && v.length === 4 && v.every(color);
        else if (typeof obj[key] === 'string') valid = color(v);
      }
      if (!valid) throw Error('Invalid or missing field “' + key + '”. Choose an exported HomeLedger theme.');
      obj[key] = v;
    }
    return obj;
  }
  const mix = (color, amount, other) => `color-mix(in srgb, ${color} ${amount}%, ${other})`;
  function contrast(hex) {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v < 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#10211b' : '#ffffff';
  }
  function setLook(value) {
    look = structuredClone(value);
    const root = document.documentElement,
      v = look,
      isDark = v.mode === 'dark' || (v.mode === 'system' && systemMode.matches);
    const ink = isDark ? '#edf4ef' : v.ink,
      surface = isDark ? '#1b2826' : v.surface,
      background = isDark ? '#101a18' : v.background;
    const accent = v.accent,
      link = isDark
        ? mix(accent, 43, '#f0fff8')
        : contrast(accent) === '#ffffff'
          ? accent
          : mix(accent, 55, '#08251a');
    const face =
      { 'DM Sans': 'DM', Manrope: 'Manrope', Outfit: 'Outfit', Georgia: 'Georgia', System: 'system-ui' }[
        v.font
      ] || 'DM';
    root.dataset.density = v.density;
    root.dataset.scheme = isDark ? 'dark' : 'light';
    root.classList.toggle('no-art', !v.showArt);
    root.classList.toggle('custom-art', !!v.art && v.showArt);
    root.classList.toggle('no-avatar', !v.showAvatars);
    const paint = {
      ink,
      green: accent,
      link,
      mark: v.mark,
      surface,
      paper: background,
      'green-text': contrast(accent),
      text: mix(ink, 85, surface),
      muted: mix(ink, 67, surface),
      line: mix(ink, 12, surface),
      subtle: mix(ink, 3, surface),
      hover: mix(link, 6, surface),
      mint: mix(link, 10, surface),
      dark: mix(accent, 83, 'black'),
      radius: v.radius + 'px',
      control: Math.min(v.radius * 0.65, 12) + 'px',
      face: face + ',Bangla,system-ui,sans-serif',
    };
    for (const [key, val] of Object.entries(paint)) root.style.setProperty('--' + key, val);
    $('#top').style.setProperty('--brand-width', v.brand.length > 13 ? '16vw' : 'auto');
    document.querySelector('[name=theme-color]').content = background;
    refreshDesign();
  }
  systemMode.addEventListener('change', () => {
    if (look.mode === 'system') setLook(look);
  });
  function downloadFile(name, body, type) {
    const url = URL.createObjectURL(new Blob([body], { type }));
    const anchor = document.createElement('a');
    anchor.download = name;
    anchor.href = url;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
  function downloadTheme() {
    downloadFile(
      'HomeLedger-theme.json',
      JSON.stringify({ format: 'homeledger-theme', version: 1, appearance: look }, null, 2),
      'application/json',
    );
  }
  async function importTheme(file) {
    if (!file || file.size > 9000000) throw Error('Choose a HomeLedger theme file smaller than 9 MB.');
    let raw;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw Error('This isn’t a readable JSON theme file.');
    }
    if (raw?.format !== 'homeledger-theme' || raw.version !== 1)
      throw Error('Choose a HomeLedger theme exported from this demo.');
    return parseLook(raw.appearance);
  }

  function openStudio() {
    if (document.getElementById('hl-studio')) return;
    const copy = (v) => ({ ...v, chart: [...v.chart] });
    const original = copy(look),
      base = defaults(),
      origin = document.activeElement;
    let draft = copy(look),
      tab = 'Colors';
    const standard = {
      accent: base.accent,
      mark: base.mark,
      ink: base.ink,
      background: base.background,
      surface: base.surface,
      chart: base.chart,
    };
    const palettes = {
      Badda: standard,
      Coast: {
        accent: '#17599a',
        mark: '#24a2bb',
        ink: '#152844',
        background: '#f0f6fa',
        surface: '#ffffff',
        chart: ['#4286df', '#35bea9', '#ffac65', '#ac9adb'],
      },
      Fig: {
        accent: '#6b4096',
        mark: '#b8507b',
        ink: '#35293e',
        background: '#f6f2fa',
        surface: '#ffffff',
        chart: ['#9c72d0', '#ed8aab', '#78beb5', '#efb454'],
      },
      Clay: {
        accent: '#9d4527',
        mark: '#de713e',
        ink: '#3a2924',
        background: '#faf3ec',
        surface: '#fffefd',
        chart: ['#dd713b', '#d5a149', '#4c9488', '#b17883'],
      },
      Olive: {
        accent: '#4f602c',
        mark: '#bd811a',
        ink: '#272d1e',
        background: '#f6f6ec',
        surface: '#fffefb',
        chart: ['#819449', '#d9a03e', '#e17962', '#719ea5'],
      },
      Graphite: {
        accent: '#292d36',
        mark: '#e05b49',
        ink: '#1e2128',
        background: '#f2f3f5',
        surface: '#ffffff',
        chart: ['#404859', '#899ab7', '#f3826f', '#e4bd61'],
      },
    };
    const dlg = document.createElement('dialog');
    dlg.id = 'hl-studio';
    dlg.setAttribute('aria-labelledby', 'hs-title');
    dlg.innerHTML = `<div class="hs-shell"><div class="hs-head">
  <div class="hs-row"><span class="hs-icon">${icon('sliders-horizontal', 20)}</span>
  <h2 id="hs-title">Customize</h2>
  <button class="hs-quiet" data-hs="preview">${icon('eye', 16)} Preview</button>
  <button class="hs-cross" aria-label="Close and discard changes" data-hs="cancel">${icon('x', 19)}</button></div>
  <div class="hs-nav" role="group" aria-label="Design settings">${['Colors', 'Layout', 'Motion', 'Brand', 'Export'].map((t) => `<button data-hs="tab" data-key="${t}">${t}</button>`).join('')}</div>
 </div>
 <div class="hs-scroll"></div>
 <div class="hs-bottom">
 <div role="status" class="hs-status"></div>
 <div class="hs-row"><button class="hs-quiet" data-hs="reset" title="Restore all design settings">${icon('rotate-ccw', 15)} Reset</button>
 <button class="hs-btn" data-hs="cancel">Cancel</button><button class="hs-btn hs-main" data-hs="apply">${icon('check', 16)} Apply</button></div>
 </div></div>
 <button class="hs-back hs-btn hs-main" data-hs="back">${icon('sliders-horizontal', 16)} Back to editor</button>`;
    document.body.append(dlg);
    const el = (sel) => dlg.querySelector(sel),
      all = (sel) => [...dlg.querySelectorAll(sel)];
    const scroll = el('.hs-scroll'),
      status = el('.hs-status');
    function message(text = '', error = false) {
      status.textContent = text;
      status.classList.toggle('hs-error', error);
    }
    function change(values) {
      draft = copy({ ...draft, ...values });
      setLook(copy(draft));
      message();
    }
    function colorValue(k) {
      return k.startsWith('chart') ? draft.chart[Number(k.at(-1))] : draft[k];
    }
    function colorInput(key, name) {
      const color = colorValue(key);
      return `<div class="hs-color"><input type="color" data-color="${key}" aria-label="${name} color" value="${color}">
     <label>${name}<input type="text" data-hex="${key}" aria-label="${name} hex" value="${color}" spellcheck="false" maxlength="7" autocomplete="off"></label></div>`;
    }
    function options(key, choices) {
      return `<div class="hs-modes" role="group" aria-label="${key}">${choices.map((value) => `<button data-hs="choose" data-for="${key}" data-key="${value}" aria-pressed="${draft[key] === value}">${value}</button>`).join('')}</div>`;
    }
    function toggle(key, name) {
      return `<label class="hs-switch">${name}<input type="checkbox" role="switch" data-prop="${key}" ${draft[key] ? 'checked' : ''}></label>`;
    }
    function matchPalette() {
      const lum = (hex) => {
        const [r, g, b] = hex
          .slice(1)
          .match(/../g)
          .map((v) => parseInt(v, 16) / 255)
          .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return r * 0.2126 + g * 0.7152 + b * 0.0722;
      };
      const low = ['surface', 'background'].some((k) => {
        const a = lum(draft.ink),
          b = lum(draft[k]);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5;
      });
      el('.hs-alert').hidden = !low;
      all('[data-hs="palette"]').forEach((b) => {
        const p = palettes[b.dataset.key];
        b.setAttribute(
          'aria-pressed',
          String(Object.keys(p).every((k) => String(p[k]).toLowerCase() === String(draft[k]).toLowerCase())),
        );
      });
    }
    function upload(key, title) {
      const custom = draft[key];
      return `<section><div class="hs-row"><h3>${title}</h3>${custom ? `<button class="hs-quiet" data-hs="clear" data-key="${key}">${icon('rotate-ccw', 14)} Restore</button>` : ''}</div>
    <div class="hs-asset">
    <div class="hs-thumb hs-${key}">${custom || key === 'art' ? `<img src="${esc(custom || scene.src)}" alt="">` : logo()}</div>
    <button data-hs="file" data-key="${key}" class="hs-btn">${icon('plus', 15)} Choose image</button>
    <input hidden type="file" data-file="${key}" accept="image/png,image/jpeg,image/webp"></div>
    ${key === 'art' ? '<p>Use a wide image with the subject on the right.</p>' : ''}</section>`;
    }
    function fileAction(key, ic, title, detail) {
      return `<button class="hs-action" data-hs="${key}"><span class="hs-icon">${icon(ic, 19)}</span><span><b>${title}</b><small>${detail}</small></span>${icon('chevron-right', 17)}</button>`;
    }
    function draw(top = false) {
      const pos = top ? 0 : scroll.scrollTop,
        focus = dlg.contains(document.activeElement) ? document.activeElement : null;
      all('[data-hs="tab"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === tab)));
      if (tab === 'Colors') {
        scroll.innerHTML = `<section><h3>Palette</h3><div class="hs-grid">${Object.entries(palettes)
          .map(
            ([name, p]) => `<button class="hs-swatch" data-hs="palette" data-key="${name}">
      <span>${[p.accent, p.mark, p.chart[1], p.chart[3]].map((v) => `<i style="background:${v}"></i>`).join('')}</span>${name}${icon('check', 15)}</button>`,
          )
          .join('')}</div></section>
    <section><h3>Display mode</h3>${options('mode', ['light', 'dark', 'system'])}
    <p>Dark mode automatically adjusts text, page and panel colors.</p></section>
    <section><h3>Interface colors</h3><div class="hs-grid">${[
      ['accent', 'Accent'],
      ['mark', 'Logo'],
      ['ink', 'Text'],
      ['background', 'Page'],
      ['surface', 'Panels'],
    ]
      .map(([key, title]) => colorInput(key, title))
      .join('')}</div>
    <p class="hs-alert">Text may be hard to read in light mode. Try increasing the contrast.</p></section>
    <section><h3>Chart colors</h3><div class="hs-grid">${['Electricity', 'Cleaning', 'Gas & water', 'Wi-Fi'].map((n, i) => colorInput('chart' + i, n)).join('')}</div></section>`;
        matchPalette();
      } else if (tab === 'Layout') {
        scroll.innerHTML = `<section><h3>Typeface</h3><div class="hs-types">${['DM Sans', 'Manrope', 'Outfit', 'Georgia', 'System'].map((f) => `<button data-hs="choose" data-key="${f}" data-for="font" aria-pressed="${draft.font === f}"><b style="font-family:${f === 'DM Sans' ? 'DM' : f === 'System' ? 'system-ui' : f}">Aa</b>${f}${icon('check', 16)}</button>`).join('')}</div></section>
    <section><h3>Spacing</h3>${options('density', ['compact', 'normal', 'spacious'])}</section>
    <section><div class="hs-row"><h3><label for="hs-radius">Corner radius</label></h3><output for="hs-radius">${draft.radius}px</output></div>
    <input id="hs-radius" type="range" data-prop="radius" min="0" max="32" value="${draft.radius}"></section>
    <section><h3>Visibility</h3>${toggle('showArt', 'Banner artwork')}${toggle('showChart', 'Expense chart')}${toggle('showAvatars', 'Avatars')}${toggle('showLocation', 'Location')}</section>`;
      } else if (tab === 'Motion') {
        const disabled = reducedMotion.matches || draft.motion === 'off';
        scroll.innerHTML = motionControls(draft, options, toggle, disabled);
      } else if (tab === 'Brand') {
        scroll.innerHTML = `<section><h3><label for="hs-brand">App name</label></h3>
      <input id="hs-brand" type="text" value="${esc(draft.brand)}" data-prop="brand" maxlength="24" placeholder="HomeLedger" autocomplete="off">
      <p>Choose PNG, JPEG or WebP images under 3 MB each. Files stay on this device.</p></section>
      ${upload('logo', 'Logo')}${upload('art', 'Banner artwork')}`;
      } else {
        scroll.innerHTML = `<section><h3>Keep your design</h3>
    <p>Apply saves your design in this browser. Export a copy to use on another device.</p>
    ${fileAction('download', 'download', 'Export theme', 'Save colors, layout and branding as JSON.')}</section>
    <section><h3>Reuse a theme</h3>${fileAction('import', 'arrow-up-right', 'Import theme', 'Load a theme JSON file to preview it.')}
    <input hidden type="file" data-file="import" accept="application/json,.json">
    <p>Theme files contain appearance settings and images only.</p></section>`;
      }
      scroll.scrollTop = pos;
      if (focus && focus.dataset.hs && !dlg.contains(focus)) {
        all('[data-hs]')
          .find((b) => b.dataset.hs === focus.dataset.hs && b.dataset.key === focus.dataset.key)
          ?.focus({ preventScroll: true });
      }
    }
    function finish(keep) {
      reducedMotion.removeEventListener('change', updateMotionTab);
      if (keep && !persistDesign()) {
        message('Storage is full. Use smaller images or export the theme first.', true);
        return;
      }
      if (!keep) setLook(original);
      dlg.close();
      dlg.remove();
      const button = origin?.isConnected
        ? origin
        : origin?.dataset?.act
          ? document.querySelector('[data-act="' + CSS.escape(origin.dataset.act) + '"]')
          : null;
      button?.focus({ preventScroll: true });
    }
    function peek(on) {
      dlg.classList.toggle('hs-peek', on);
      el(on ? '.hs-back' : '[data-hs="preview"]').focus({ preventScroll: true });
    }
    dlg.oncancel = (e) => {
      e.preventDefault();
      if (dlg.classList.contains('hs-peek')) peek(false);
      else finish(false);
    };
    dlg.onclick = async (e) => {
      const b = e.target.closest('[data-hs]');
      if (!b) return;
      dlg.classList.add('hs-settled');
      const { hs, key, for: prop } = b.dataset;
      try {
        switch (hs) {
          case 'preview':
          case 'replay':
            peek(true);
            if (tab === 'Motion') replayMotion();
            break;
          case 'back':
            peek(false);
            break;
          case 'tab':
            tab = key;
            message();
            draw(true);
            break;
          case 'choose':
            change({ [prop]: key });
            draw();
            break;
          case 'palette':
            change(palettes[key]);
            draw();
            break;
          case 'reset':
            change(base);
            draw(true);
            message('Defaults restored. Cancel to undo.');
            break;
          case 'clear':
            change({ [key]: '' });
            draw();
            break;
          case 'file':
            el('[data-file="' + key + '"]').click();
            break;

          case 'download':
            await downloadTheme();
            break;
          case 'import':
            el('[data-file="import"]').click();
            break;
          case 'apply':
            finish(true);
            break;
          case 'cancel':
            finish(false);
            break;
        }
      } catch (err) {
        message(err.message, true);
      }
    };
    dlg.oninput = (e) => {
      const input = e.target,
        { color, hex, prop } = input.dataset;
      if (prop) {
        const v =
          prop === 'radius' || prop === 'speed'
            ? Number(input.value)
            : prop === 'brand'
              ? input.value.trim() || base.brand
              : input.checked;
        if (prop === 'radius') el('output').textContent = v + 'px';
        if (prop === 'speed') el('output').textContent = v.toFixed(1) + '×';
        change({ [prop]: v });
      } else if (color || hex) {
        const k = color || hex;
        if (!/^#?[\da-f]{6}$/i.test(input.value)) return;
        const v = '#' + input.value.replace('#', '').toLowerCase();
        if (k.startsWith('chart')) {
          const chart = [...draft.chart];
          chart[Number(k.at(-1))] = v;
          change({ chart });
        } else change({ [k]: v });
        el('[data-' + (color ? 'hex' : 'color') + '="' + k + '"]').value = v;
        matchPalette();
      }
    };
    dlg.addEventListener('focusout', (e) => {
      if (e.target.dataset.hex) e.target.value = colorValue(e.target.dataset.hex);
      if (e.target.dataset.prop === 'brand') e.target.value = draft.brand;
    });
    dlg.onchange = async (e) => {
      const input = e.target,
        k = input.dataset.file;
      if (!k || !input.files.length) return;
      const file = input.files[0];
      input.value = '';
      try {
        let values;
        if (k === 'import') values = await importTheme(file);
        else {
          if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size >= 3 * 1024 * 1024)
            throw Error('Choose a PNG, JPEG or WebP under 3 MB.');
          const src = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(Error('Unable to read this file.'));
            r.readAsDataURL(file);
          });
          const img = new Image();
          img.src = src;
          await img.decode().catch(() => {
            throw Error('This image could not be opened.');
          });
          values = k === 'art' ? { art: src, showArt: true } : { logo: src };
        }
        if (!input.isConnected) return;
        change(values);
        draw();
        message(k === 'import' ? 'Theme loaded. Apply to keep it.' : 'Image added.');
      } catch (err) {
        message(err.message, true);
      }
    };
    function updateMotionTab() {
      dlg.classList.add('hs-settled');
      if (tab === 'Motion') draw();
    }
    reducedMotion.addEventListener('change', updateMotionTab);
    draw();
    dlg.showModal();
  }

  /* Motion enhances the last committed state. There are no pending data changes or
   * timers that the interface has to wait for before a second user action. */
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const runningEffects = new Set();
  const smoothEase = 'cubic-bezier(.2,.76,.25,1)';
  let previousView = null;
  function syncMotion() {
    const mode = reducedMotion.matches || !Element.prototype.animate ? 'off' : look.motion;
    document.documentElement.dataset.motion = mode;
    document.documentElement.style.setProperty('--pace', (mode === 'subtle' ? 0.7 : 1) / look.speed);
    if (mode === 'off') stopMotion();
    return mode;
  }
  reducedMotion.addEventListener('change', syncMotion);
  function stopMotion() {
    for (const animation of runningEffects) animation.cancel();
    runningEffects.clear();
  }
  function effect(el, frames, ms, wait = 0, easing = smoothEase) {
    const mode = document.documentElement.dataset.motion;
    if (!el || mode === 'off') return;
    const scale = (mode === 'subtle' ? 0.64 : 1) / look.speed;
    const animation = el.animate(frames, {
      duration: ms * scale,
      delay: wait * scale,
      easing,
      fill: 'backwards',
    });
    runningEffects.add(animation);
    animation.onfinish = animation.oncancel = () => runningEffects.delete(animation);
    return animation;
  }
  function takeView(s) {
    return {
      key: [page, asResident, index].join('/'),
      total: $('.amount strong')?.textContent,
      width: $('.track i')?.style.width,
      costs: cycle()
        .expenses.map((x) => [x.category, x.amount].join('/'))
        .join('|'),
      labels: filter + ledgerFilter,
      bills: new Map(s.rows.map((r) => [r.id, [r.paid, r.bill, r.due].join('/')])),
      status: new Map(s.rows.map((r) => [r.id, r.status])),
      tab: document.querySelector('nav [aria-current]')?.getBoundingClientRect(),
    };
  }
  function arrive(el, wait = 0, dist = 12, ms = 425) {
    const shift = document.documentElement.dataset.motion === 'smooth' ? dist : 0;
    effect(
      el,
      [
        { opacity: 0, translate: `0 ${shift}px` },
        { opacity: 1, translate: '0 0' },
      ],
      ms,
      wait,
    );
  }
  function revealChart() {
    const svg = $('.donut svg');
    if (!svg || !look.charts) return;
    if (look.motion === 'subtle') {
      arrive(svg, 40, 0, 330);
      return;
    }
    // Each segment starts where its neighbor ends, revealing one clockwise sweep.
    const arcs = [...svg.querySelectorAll('circle.arc')];
    let elapsed = 0;
    arcs.forEach((arc, i) => {
      const size = Number(arc.getAttribute('stroke-dasharray').split(' ')[0]);
      const duration = Math.max(100, Math.sqrt(size) * 415);
      effect(
        arc,
        [{ strokeDasharray: '0 1' }, { strokeDasharray: arc.getAttribute('stroke-dasharray') }],
        duration,
        150 + elapsed,
        i === arcs.length - 1 ? 'cubic-bezier(.1,.55,.35,1)' : 'cubic-bezier(.32,.1,.65,.9)',
      );
      elapsed += duration * 0.94;
    });
    arrive($('.donut .center'), 270, 7, 365);
    document.querySelectorAll('.legend-line').forEach((l, i) => arrive(l, 190 + Math.min(i, 6) * 60, 6, 320));
  }
  function rollAmount(previous = '') {
    const el = $('.amount strong');
    if (!el || !look.figures) return;
    const final = el.textContent;
    if (look.motion === 'subtle') {
      arrive(el, 25, 0, 300);
      return;
    }
    // Keep the actual value accessible throughout. The other figures are generated
    // only by CSS and cannot leak into a copied amount or printed receipt.
    const starts = previous.padStart(final.length, '0').slice(-final.length);
    const fragment = document.createDocumentFragment();
    let order = 0;
    for (const [i, digit] of [...final].entries()) {
      if (!/[0-9]/.test(digit) || (previous && starts[i] === digit)) {
        fragment.append(digit);
        continue;
      }
      const cell = document.createElement('span'),
        glyph = document.createElement('span');
      cell.className = 'digit-mask';
      glyph.className = 'digit-face';
      glyph.dataset.from = /\d/.test(starts[i]) ? starts[i] : '0';
      glyph.dataset.mid = (Number(digit) + 9) % 10;
      glyph.textContent = digit;
      cell.append(glyph);
      fragment.append(cell);
      effect(
        glyph,
        [{ transform: 'translateY(200%)' }, { transform: 'translateY(0)' }],
        previous ? 500 : 645,
        previous ? 30 : 110 + order++ * 45,
        'cubic-bezier(.2,.66,.2,1)',
      );
    }
    el.setAttribute('aria-label', final);
    el.replaceChildren(fragment);
  }
  function paintMotion(s, reason) {
    const before = previousView,
      current = takeView(s),
      mode = syncMotion();
    previousView = current;
    stopMotion();
    if (mode === 'off' || (reason === 'style' && before)) return;
    const entering = !before || before.key !== current.key || reason === 'replay';
    const costsChanged = before?.costs !== current.costs;
    if (entering) {
      if (look.panels) {
        arrive($('.headline'), 0, 8, 330);
        for (const [i, selector] of [
          '.hero',
          '.cost-panel',
          '.bills',
          '.dual',
          '#view-expenses:not(.hidden)>div',
          '#view-residents:not(.hidden)>div',
          '#view-settings:not(.hidden)>div',
          '.people',
        ].entries())
          arrive($(selector), 40 + Math.min(i, 2) * 55);
        document.querySelectorAll('.person,.entry,.txns>.txn').forEach((row, i) => {
          if (i < 9) arrive(row, 145 + Math.min(i, 6) * 55, 11, 390);
        });
      }
      const active = $('nav button[aria-current]');
      if (mode === 'smooth' && active && before?.tab && current.tab && before.tab.left !== current.tab.left) {
        // Move only the selected tab's background. Buttons and hit targets stay put.
        const dx = before.tab.left - current.tab.left;
        const pill = document.createElement('i');
        pill.className = 'travel-pill';
        active.append(pill);
        active.classList.add('travelling');
        const anim = effect(
          pill,
          [
            { transform: `translateX(${dx}px) scaleX(${before.tab.width / current.tab.width})` },
            { transform: 'none' },
          ],
          330,
        );
        const done = () => {
          active.classList.remove('travelling');
          pill.remove();
        };
        anim.finished.then(done, done);
      }
    } else if (before.labels !== current.labels && look.panels) {
      document.querySelectorAll('.entry,.txns>.txn').forEach((row, i) => {
        if (i < 12) arrive(row, Math.min(i, 6) * 29, 6, 260);
      });
    }
    if (entering || costsChanged) revealChart();
    if (entering || before.total !== current.total) rollAmount(entering ? '' : before.total);
    if (look.figures && (entering || before.width !== current.width)) {
      effect(
        $('.track i'),
        [{ width: entering ? '0%' : before.width || '0%' }, { width: current.width || '0%' }],
        entering ? 845 : 540,
        entering ? 110 : 0,
        'cubic-bezier(.23,.68,.21,1)',
      );
      arrive($('.progress-label'), entering ? 140 : 0, 4, 330);
    }
    if (!entering && look.feedback) {
      for (const [id, value] of current.bills) {
        if (before.bills.get(id) === value) continue;
        const row = document
          .querySelector(`.entry .resident-link[data-bill="${CSS.escape(String(id))}"]`)
          ?.closest('.entry');
        if (!row) continue;
        effect(row, [{ backgroundColor: 'var(--mint)' }, { backgroundColor: 'transparent' }], 1160, 15);
        if (before.status.get(id) !== current.status.get(id) && mode === 'smooth') {
          effect(
            row.querySelector('.badge'),
            [
              { transform: 'scale(.85)', opacity: 0.4 },
              { transform: 'scale(1.075)', opacity: 1, offset: 0.58 },
              { transform: 'scale(1)' },
            ],
            460,
            50,
          );
        }
      }
    }
  }
  function replayMotion() {
    if (syncMotion() === 'off') return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    paintMotion(stats(), 'replay');
  }
  function motionControls(draft, options, toggle, disabled) {
    return `<section class="motion-group">
  <h3>Animation style</h3>${options('motion', ['off', 'subtle', 'smooth'])}
  <p>${reducedMotion.matches ? 'Your device requests reduced motion. Animations are paused.' : draft.motion === 'off' ? 'Changes appear immediately.' : draft.motion === 'subtle' ? 'Short fades keep changes easy to follow.' : 'Watch totals roll, the chart draw and bills settle.'}</p>
  </section>
  <section class="motion-group">
  <div class="hs-row"><h3><label for="hs-speed">Playback speed</label></h3><output for="hs-speed">${draft.speed.toFixed(1)}×</output></div>
  <input type="range" id="hs-speed" min="0.5" max="1.5" step="0.1" data-prop="speed" value="${draft.speed}">
  </section>
  <section class="motion-group"><h3>Effects</h3>
  ${toggle('figures', 'Totals and collection bar')}
  ${toggle('charts', 'Expense chart')}
  ${toggle('panels', 'Page and list transitions')}
  ${toggle('feedback', 'Bill update highlights')}
  <button class="hs-btn hs-main hs-motion-play" data-hs="replay" ${disabled ? 'disabled' : ''}>${icon('rotate-ccw', 16)} Replay animation</button>
  <p>Your device’s reduced-motion setting takes priority.</p>
  </section>`;
  }

  // Derive a view model from the ledger's own billing results. No demo records or alternate split calculations.
  let page = 'overview',
    asResident = null,
    index = '',
    filter = 'All statuses',
    ledgerFilter = '',
    current;
  const cycle = () => api.cycle();
  const stats = () => current;
  const getRow = (id) => current.rows.find((r) => r.id === id);
  const money = (n) => esc(api.fmt(n));
  const scene = { src: 'assets/badda.webp' };
  const dialog = $('#dialog'),
    menu = $('#menu'),
    headMenu = $('#head-menu');
  const badge = (s) => `<span class="badge ${s.toLowerCase()}"><i></i>${s}</span>`;
  const action = (a, txt, ic = '', cls = '', extra = '') =>
    `<button type="button" class="btn ${cls}" data-act="${a}" ${extra}>${ic ? icon(ic, 17) : ''}<span>${txt}</span></button>`;
  // Store the portrait choice on the person. Older records retain their original default.
  const portraitLabels = ['Wavy hair', 'Long hair', 'Glasses', 'Headscarf', 'Beard', 'Initials'];
  function portraitChoice(r) {
    const saved = r ? r.avatar : api.state().settings.ownerAvatar;
    if (Number.isInteger(saved) && portraitLabels[saved]) return saved;
    if (!r) return 4;
    const position = api.state().residents.findIndex((p) => p.id === r.id);
    return position >= 0 && position < 4 ? position : 5;
  }
  function portrait(i, name, px, cls) {
    if (i >= 0 && i < 5 && Number.isInteger(i))
      return `<img class="${cls}" src="assets/avatar${i}.svg" alt="" width="${px}" height="${px}">`;
    const letters = String(name || '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => Array.from(p)[0])
      .join('')
      .toUpperCase();
    return `<span class="${cls} monogram" aria-hidden="true" style="width:${px}px;height:${px}px">${esc(letters || 'Aa')}</span>`;
  }
  function avatarFor(r, px = 40) {
    return portrait(portraitChoice(r), r ? r.name : api.state().settings.ownerName, px, 'avatar');
  }
  function avatarButton(r, px = 40) {
    const label = esc('Change avatar for ' + r.name);
    return `<button type="button" class="portrait-edit" title="${label}" aria-label="${label}" data-avatar-id="${esc(r.id)}">${avatarFor(r, px)}<span class="edit-dot">${icon('pencil', 10)}</span></button>`;
  }
  function portraitChoices(selected, name) {
    return `<fieldset class="portraits"><legend>Avatar</legend>
      <div class="portrait-options">${portraitLabels
        .map(
          (label, i) => `<label title="${label}">
        <input type="radio" name="portrait" value="${i}" aria-label="${label}" ${selected === i ? 'checked' : ''}>
        ${portrait(i, name, 52, 'portrait-sample')}<span class="pick-check">${icon('check', 11)}</span>
      </label>`,
        )
        .join('')}</div></fieldset>`;
  }
  function residentChoices(r) {
    const next = api.state().residents.length;
    $('#resident-portraits').innerHTML = portraitChoices(
      r ? portraitChoice(r) : next < 4 ? next : 5,
      r?.name,
    );
  }
  function pickAvatar(id) {
    if (api.session().role !== 'owner') return;
    const r = id === null ? null : getRow(id)?.detail.resident;
    if (id !== null && !r) return;
    const name = r ? r.name : api.state().settings.ownerName || 'Homeowner';
    const initial = portraitChoice(r);
    dialog.innerHTML = `<form class="bill-inner pick-portrait">
      <div class="dialog-head"><h2 id="bill-heading">Choose an avatar</h2>
      <button type="button" class="mini" aria-label="Close" data-act="dismiss">${icon('x')}</button></div>
      <p>${esc(name)}</p>
      ${portraitChoices(initial, name)}
      <div class="dialog-actions"><button type="button" class="btn" data-act="dismiss">Cancel</button><button class="btn primary" type="submit">Save avatar</button></div>
    </form>`;
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const choice = Number(new FormData(e.currentTarget).get('portrait'));
      dialog.close();
        const stored = r ? r.avatar : api.state().settings.ownerAvatar;
        if (choice !== stored && Number.isInteger(choice) && portraitLabels[choice])
        api.saveAvatar(id, choice);
    };
    dialog.showModal();
    dialog.querySelector('input:checked').focus({ preventScroll: true });
  }

  function adapt(stats) {
    const rows = stats.residentSummaries.map((row) => {
      const { resident, remaining: due, totalPayable: bill, totalPaid: paid } = row;
      return {
        id: resident.id,
        name: resident.name,
        room: resident.room,
        detail: row,
        paid,
        bill,
        due,
        status: due < 0 ? 'Credit' : due === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
      };
    });
    return {
      rows,
      expenses: stats.totalExpense,
      share: stats.sharePerPerson,
      divisor: stats.divisor,
      collected: stats.totalPaid,
      billed: stats.totalBilled,
      outstanding: stats.totalOwedToOwner,
      credits: stats.totalOwnerOwes,
    };
  }
  function categoryData() {
    const group = new Map();
    for (const item of cycle().expenses) {
      const name = item.category || 'Other';
      group.set(name, (group.get(name) || 0) + (Number(item.amount) || 0));
    }
    const colors = [...look.chart, '#76a6c2', '#d88a94', '#9aaf6d', '#c48a5a', '#837ac6'];
    const taken = new Set();
    return [...group]
      .sort((a, b) => b[1] - a[1])
      .filter(([, amount]) => amount > 0)
      .map(([name, amount], i) => {
        let n = ['electricity', 'maid & cleaning', 'gas & water', 'wi-fi'].indexOf(name.toLowerCase());
        if (n < 0) n = 4 + i;
        while (taken.has(n)) n++;
        taken.add(n);
        return { name, amount, color: colors[n % colors.length] };
      });
  }
  function graphEvents(graph) {
    if (!graph) return;
    const num = graph.querySelector('.center strong'),
      label = graph.querySelector('.center small');
    const segments = [...graph.querySelectorAll('[data-seg]')];
    function focus(i) {
      for (const el of segments) {
        el.classList.toggle('hot', el.dataset.seg === i);
        el.style.opacity = i == null || el.dataset.seg === i ? 1 : 0.48;
      }
      const item = graph.querySelector('.legend-line[data-seg="' + i + '"]');
      num.textContent = item?.dataset.amount || num.parentNode.dataset.default;
      label.textContent = item?.dataset.percent || 'Total';
    }
    for (const el of segments) {
      el.onpointerenter = () => focus(el.dataset.seg);
      el.onpointerleave = () => focus(null);
      if (el.matches('.legend-line')) {
        el.tabIndex = 0;
        el.onfocus = () => focus(el.dataset.seg);
        el.onblur = () => focus(null);
      }
    }
  }
  function expenseChart(c, raw) {
    const el = $('#expense-chart');
    $('#expense-chart-sub').textContent = c.expenseMonth + ' · ' + api.fmt(raw.totalExpense) + ' total';
    if (page !== 'expenses') {
      el.replaceChildren();
      return;
    }
    el.innerHTML = chart(adapt(raw), true);
    graphEvents(el.querySelector('.chart-content'));
  }
  function billActions(r) {
    return [
      ['pay', 'Record payment', 'banknote'],
      ['adjust', 'Adjust bill / IOU', 'arrow-left-right'],
      ['receipt', 'Receipt / PDF', 'file-down'],
      ['edit-resident', 'Edit resident', 'pencil'],
    ]
      .map(
        ([a, label, ic]) =>
          `<button type="button" class="menu-item" data-action="${a}" data-id="${esc(r.id)}">${icon(ic, 17)}${label}</button>`,
      )
      .join('');
  }
  function billDetails(r) {
    if (!r) return;
    const d = r.detail,
      c = cycle();
    const line = (label, amt, cls = '') =>
      `<div class="line ${cls}"><span>${esc(label)}</span><strong>${money(amt)}</strong></div>`;
    dialog.innerHTML = `<div class="bill-inner">
  <div class="dialog-head"><h2 id="bill-heading">Resident bill</h2><button type="button" class="mini" aria-label="Close" data-act="dismiss">${icon('x')}</button></div>
  <div class="strip">${avatarFor(d.resident, 44)}<div><b>${esc(r.name)}</b><small>${esc(r.room)}</small></div>${badge(r.status)}</div>
  <div class="details">
   ${line(c.rentMonth + ' rent', d.rent)}
   ${line(c.expenseMonth + ' expenses (÷ ' + current.divisor + ')', d.expenseShare)}
   ${d.carryOver ? line('Previous balance', d.carryOver) : ''}
   ${d.paidSharedOutOfPocket ? line('Paid out of pocket', -d.paidSharedOutOfPocket) : ''}
   ${d.adjustments.map((a) => line(a.reason || a.type, (a.type === 'credit' ? -1 : 1) * Number(a.amount))).join('')}
   ${line('Total bill', r.bill, 'total')}
   ${line('Paid', r.paid)}
   ${line(r.due < 0 ? 'I owe them' : r.due > 0 ? 'They owe me' : 'Settled', Math.abs(r.due), 'total')}
  </div>
  <div class="bill-actions">${billActions(r)}</div>
  ${
    d.payments.length
      ? `<h3>Payment history</h3>${[...d.payments]
          .reverse()
          .map((p) => line([p.date, p.method, p.note].filter(Boolean).join(' · '), p.amount))
          .join('')}`
      : ''
  }
  </div>`;
    dialog.showModal();
  }
  function renderBills() {
    const host = $('#bill-rows');
    if (!host) return;
    const rows = current.rows.filter((r) => filter === 'All statuses' || r.status === filter);
    host.innerHTML =
      rows
        .map(
          (r) => `<div class="grid-row entry">
   <div class="bill-person">${avatarButton(r.detail.resident)}<button type="button" class="resident-link" data-bill="${esc(r.id)}" aria-label="View bill for ${esc(r.name)}"><span class="res-info"><b>${esc(r.name)}</b><span class="mobile-room">${esc(r.room)}</span>${r.detail.isIncluded ? '' : '<small>Inactive</small>'}</span></button></div>
   <span class="room">${esc(r.room) || '—'}</span>
   <div class="bill-amounts"><span class="cell bill"><small>Total bill</small>${money(r.bill)}</span>
   <span class="cell paid"><small>Paid</small>${money(r.paid)}</span>
   <span class="cell due ${r.due > 0 ? 'owing' : 'zero'}"><small>They owe me</small>${money(Math.max(0, r.due))}</span>
   <span class="cell credit-due ${r.due < 0 ? 'over' : 'zero'}"><small>I owe them</small>${money(Math.max(0, -r.due))}</span></div>
   ${badge(r.status)}
   <button type="button" class="mini more" data-options="${esc(r.id)}" aria-label="Actions for ${esc(r.name)}" aria-expanded="false">${icon('ellipsis', 20)}</button>
  </div>`,
        )
        .join('') ||
      `<div class="empty">${current.rows.length ? 'No matching bills.' : 'Add a resident to start splitting expenses.'}${current.rows.length ? action('clear', 'Show all', '', 'small') : ''}</div>`;
  }
  function table(c, s) {
    return `<section class="panel bills"><div class="table-header">
   <div><div class="title-line"><h2>Resident bills</h2><span class="count">${s.rows.length}</span></div>
   <p>${esc(c.rentMonth)} rent + ${esc(c.expenseMonth)} expenses</p></div>
   <div class="actions"><label class="btn picker small status-select">${icon('list-filter', 17)}<span><b>${esc(filter)}</b>${icon('chevron-down', 15)}</span>
    <select id="status-select" aria-label="Payment status">${['All statuses', 'Paid', 'Partial', 'Unpaid', 'Credit'].map((o) => `<option ${o === filter ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    <button type="button" id="btn-quick-add-resident" class="btn small" data-action="open-add-resident">${icon('user-round-plus', 17)}Add resident</button>
   </div>
  </div>
  <div class="tabular" id="resident-bills-grid">
   <div class="grid-row labels"><span>Resident</span><span>Room</span><span>Total bill</span><span>Paid</span><span>They owe me</span><span>I owe them</span><span>Status</span><span></span></div>
   <div id="bill-rows"></div>
  </div>
  <div class="direction-totals" aria-label="All residents this month">
    <div class="incoming">${icon('circle-arrow-down', 19)}<span>They owe me</span><b>${money(s.outstanding)}</b></div>
    <div class="outgoing">${icon('circle-arrow-up', 19)}<span>I owe them</span><b>${money(s.credits)}</b></div>
  </div>
  <details class="formula"><summary>How bills are calculated</summary><p>${esc(c.expenseMonth)} expenses of ${money(s.expenses)} split ${s.divisor} ways come to ${money(s.share)} per person. Each bill includes ${esc(c.rentMonth)} rent, the shared cost, carry-over, charges and credits.</p>
   <div>Each resident’s payments and credits reduce their own bill. An overpayment appears under “I owe them”. The two totals include all residents for the selected month, even when you filter the list.</div></details>
 </section>`;
  }
  function header(c, raw) {
    const owner = asResident === null,
      info = api.state().settings,
      person = owner ? null : getRow(asResident)?.detail.resident;
    const name = owner ? info.ownerName || 'Homeowner' : person?.name || 'Resident';
    const role = owner ? 'Owner' : 'Resident';
    const residence = info.houseName || 'My Shared House';
    const home = page === 'overview',
      title = owner
        ? home
          ? residence
          : {
              expenses: 'Shared expenses',
              residents: 'Residents',
              ledger: 'Transaction ledger',
              settings: 'Settings',
            }[page]
        : 'Hello, ' + name;
    document.title = title + ' · ' + look.brand;
    document.body.classList.toggle('resident', !owner);
    document.body.dataset.tab = page;
    $('#owner-nav').hidden = !owner;
    for (const el of document.querySelectorAll('#owner-nav .tab-btn')) {
      if (owner && el.dataset.tab === page) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    }
    for (const id of ['btn-alerts', 'btn-open-new-cycle', 'btn-settings', 'btn-owner-avatar'])
      $('#' + id).hidden = !owner;
    $('#btn-alerts').classList.toggle('unread', current.outstanding > 0);
    $('#btn-profile').innerHTML =
      avatarFor(person, 38) +
      `<span><strong>${esc(name)}</strong><small>${role}</small></span>${icon('chevron-down', 16)}`;
    $('#header-role-badge').textContent = role;
    $('#header-house-name').textContent = title;
    $('#header-subtitle').innerHTML =
      owner && home
        ? (info.address && look.showLocation
            ? icon('map-pin', 16) + esc(info.address) + '<i class="middot"></i>'
            : '') +
          icon('users-round', 16) +
          raw.activeCount +
          ' resident' +
          (raw.activeCount === 1 ? '' : 's')
        : icon('house', 16) + esc(residence) + (!owner && person?.room ? ' · ' + esc(person.room) : '');
    $('#cycle-select').innerHTML = api
      .state()
      .cycles.map(
        (x) =>
          `<option value="${esc(x.id)}" ${x.id === c.id ? 'selected' : ''}>${esc(x.expenseMonth)} expenses · ${esc(x.rentMonth)} rent</option>`,
      )
      .join('');
    $('#cycle-title').textContent = c.expenseMonth;
    $('#btn-quick-add-expense').hidden = !owner || !home;
    $('#btn-header-summary').hidden = !owner || !['residents', 'ledger', 'expenses'].includes(page);
    $('#btn-style-settings').hidden = !owner || page !== 'settings';
    $('#btn-rp-receipt').hidden = owner;
  }
  function mount(c, raw, session, tab) {
    closePop();
    if (dialog.open) dialog.close();
    const person = session.role === 'owner' ? null : session.residentId;
    if (index !== c.id || person !== asResident) filter = 'All statuses';
    asResident = person;
    page = person === null ? tab : 'overview';
    index = c.id;
    const s = (current = adapt(raw));
    header(c, raw);
    const owner = person === null;
    for (const section of ['overview', 'expenses', 'residents', 'settings']) {
      const visible = owner && section === (page === 'ledger' ? 'residents' : page);
      $('#view-' + section).classList.toggle('hidden', !visible);
    }
    $('#view-resident-portal').classList.toggle('hidden', owner);
    $('#view-overview').replaceChildren();
    $('#resident-overview').replaceChildren();
    $('#expense-chart').replaceChildren();
    if (page === 'overview') {
      const host = $(owner ? '#view-overview' : '#resident-overview');
      host.innerHTML =
        `<div class="overview ${look.showChart ? '' : 'single'}">${hero(s)}${look.showChart ? chart(s) : ''}</div>` +
        (owner ? table(c, s) : '');
      renderBills();
      graphEvents(host.querySelector('.chart-content'));
      if (look.showArt) {
        const pic = new Image();
        pic.alt = '';
        pic.src = look.art || scene.src;
        host.querySelector('.illustration').appendChild(pic);
      }
    }
  }
  function finish(reason) {
    if (current) paintMotion(current, reason);
  }
  function showBalance(s) {
    const info = api.state().settings;
    const number = api.bkashNumber();
    const methods = [number && 'bKash ' + number, info.ownerPhone].filter(Boolean).join(' / ');
    const t = s.remaining < 0 ? 'Credit' : s.remaining > 0 ? 'Balance due' : 'Fully paid';
    $('#rp-balance').innerHTML =
      `<div class="line total"><b>${t}</b><strong>${money(Math.abs(s.remaining))}</strong></div>${s.remaining > 0 ? `<p>Pay ${esc(info.ownerName || 'the owner')}${methods ? ' · ' + esc(methods) : ''}</p>` : ''}`;
  }

  function showBkash() {
    const number = api.bkashNumber();
    const due = asResident !== null && getRow(asResident)?.due;
    if (!number || !Number.isFinite(due) || due <= 0) return;
    const field = (label, value, type) => `<div class="bkash-field">
      <div><small>${label}</small><strong>${value}</strong></div>
      ${action('copy-' + type, 'Copy', 'copy', 'small', `aria-label="Copy ${type}"`)}
    </div>`;
    dialog.innerHTML = `<div class="bill-inner bkash-sheet">
      <div class="dialog-head"><h2 id="bill-heading">Pay with bKash</h2>
        <button type="button" class="mini" aria-label="Close" data-act="dismiss">${icon('x')}</button>
      </div>
      <p>${esc(api.state().settings.ownerName || 'Homeowner')} · ${esc(cycle().rentMonth)} rent + ${esc(cycle().expenseMonth)} expenses</p>
      <div class="bkash-details">
        ${field('Recipient number', number, 'number')}
        ${field('Balance due', money(due), 'amount')}
      </div>
      <div role="status"></div>
      <p>Choose <b>Send Money</b> in the bKash app or dial <b>*247#</b>. Enter the number and amount, then check the recipient before confirming.</p>
      <a class="btn primary bkash-btn" href="https://bka.sh/dlwb" target="_blank" rel="noopener noreferrer">Open or get bKash ${icon('arrow-up-right')}</a>
      <button type="button" class="btn report-transfer">Already sent? Submit payment ${icon('arrow-right',16)}</button>
      <small>Your balance updates after the owner approves your payment.</small>
    </div>`;
    dialog.querySelector('.report-transfer').onclick = () => api.reviews.report();
    const status = dialog.querySelector('[role="status"]');
    for (const [type, value] of [['number', number], ['amount', String(due)]]) {
      const button = dialog.querySelector(`[data-act="copy-${type}"]`);
      button.onclick = async () => {
        try {
          await navigator.clipboard.writeText(value);
          status.textContent = type === 'number' ? 'Number copied' : 'Amount copied';
        } catch {
          status.textContent = `Select the ${type} above and copy it manually.`;
        }
      };
    }
    dialog.showModal();
  }

  let anchor = null,
    triggerY = 0;
  function closePop() {
    if (anchor) anchor.setAttribute('aria-expanded', 'false');
    anchor = null;
    menu.hidden = true;
    headMenu.hidden = true;
    menu.replaceChildren();
  }
  function pop(btn, html) {
    const same = anchor === btn;
    closePop();
    if (same) return;
    const el = btn.id === 'btn-profile' ? headMenu : menu;
    if (el === menu) el.innerHTML = html;
    el.hidden = false;
    const r = btn.getBoundingClientRect();
    el.style.top =
      Math.max(
        6,
        r.bottom + el.offsetHeight + 12 > innerHeight && r.top > el.offsetHeight + 8
          ? r.top - el.offsetHeight - 6
          : r.bottom + 6,
      ) + 'px';
    el.style.left = Math.max(6, Math.min(innerWidth - el.offsetWidth - 6, r.right - el.offsetWidth)) + 'px';
    anchor = btn;
    triggerY = r.top;
    btn.setAttribute('aria-expanded', 'true');
    el.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => {
    if (anchor && e.key === 'Escape') {
      anchor.focus({ preventScroll: true });
      closePop();
    }
  });
  document.addEventListener('focusin', (e) => {
    if (anchor && !e.target.closest('#menu,#head-menu') && anchor !== e.target) closePop();
  });
  window.addEventListener('resize', closePop);
  window.addEventListener(
    'scroll',
    () => {
      if (anchor && Math.abs(anchor.getBoundingClientRect().top - triggerY) > 2) closePop();
    },
    { passive: true },
  );
  document.addEventListener('change', (e) => {
    if (e.target.id === 'status-select') {
      filter = e.target.value;
      e.target.parentElement.querySelector('b').textContent = filter;
      renderBills();
      finish('filter');
    }
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) {
      closePop();
      return;
    }
    if (btn.id === 'btn-profile') return pop(btn);
    if (btn.id === 'btn-owner-avatar' || btn.hasAttribute('data-avatar-id')) {
      closePop();
      return pickAvatar(btn.dataset.avatarId ?? null);
    }
    if (btn.id === 'btn-alerts') {
      const due = current.rows.filter((r) => r.due > 0);
      return pop(
        btn,
        api.reviews.menu() + `<small class="menuTitle">Outstanding bills</small>` +
          (due.length
            ? due
                .map(
                  (r) =>
                    `<button type="button" data-bill="${esc(r.id)}" class="menu-item">${esc(r.name)} · ${money(r.due)}</button>`,
                )
                .join('')
            : '<div class="menuTitle">All bills settled</div>'),
      );
    }
    if (btn.hasAttribute('data-options')) return pop(btn, billActions(getRow(btn.dataset.options)));
    closePop();
    if (btn.hasAttribute('data-bill')) billDetails(getRow(btn.dataset.bill));
    if (btn.id === 'btn-design' || btn.id === 'btn-style-settings') openStudio();
    if (btn.id === 'hl-home' && asResident === null) api.change('overview');
    if (btn.id === 'btn-settings') api.change('settings');
    const a = btn.dataset.act;
    if (a === 'replay') replayMotion();
    if (a === 'summary') api.summary();
    if (a === 'bkash') showBkash();
    if (a === 'review-payments') api.reviews.open();
    if (a === 'go:expenses') api.change('expenses');
    if (a === 'shared') $('#shared-list').scrollIntoView();
    if (a?.startsWith('history:')) $('#rp-history-list').scrollIntoView();
    if (a === 'clear') {
      filter = 'All statuses';
      api.refresh();
    }
    if (a === 'dismiss' || (btn.dataset.action && dialog.open)) dialog.close();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  const themeKey = 'homeledger_design_v1';
  function refreshDesign() {
    document.documentElement.style.setProperty(
      '--scene',
      look.showArt ? 'url("' + (look.art || scene.src) + '")' : 'none',
    );
    for (const el of document.querySelectorAll('[data-hl-logo]')) el.innerHTML = logo();
    for (const el of document.querySelectorAll('[data-hl-brand]')) el.textContent = look.brand;
    syncMotion();
    if (current) {
      const c = cycle(),
        raw = api.stats(c);
      mount(c, raw, api.session(), page);
      if (page === 'expenses') expenseChart(c, raw);
      finish('style');
    }
  }
  function persistDesign() {
    try {
      localStorage.setItem(themeKey, JSON.stringify(look));
      return true;
    } catch {
      return false;
    }
  }
  try {
    const raw = localStorage.getItem(themeKey);
    if (raw) look = parseLook(JSON.parse(raw));
  } catch {}
  setLook(look);
  return { mount, finish, expenseChart, showBalance, avatarButton, residentChoices, closePop };
}
