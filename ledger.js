(function () {
  'use strict';

  const STORAGE_KEY = 'homeledger_rent_tracker_v2';
  const CLOUD_STORAGE_KEY = 'homeledger_cloud_config_v1';
  const MONTHS = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  function uid(prefix) {
    return prefix + '_' + Math.random().toString(36).slice(2, 9);
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createSampleState() {
    const r1 = 'res_1',
      r2 = 'res_2',
      r3 = 'res_3',
      r4 = 'res_4';
    const c1 = 'cyc_dec2026';
    return {
      settings: {
        houseName: 'Badda Shared Residence',
        address: 'Badda, Dhaka, Bangladesh',
        ownerName: 'Homeowner',
        ownerPin: '1234',
        ownerPhone: 'bKash / Cash',
        currencySymbol: '৳',
        currencyCode: 'BDT',
        ownerInSplit: false,
        categories: [
          'Electricity',
          'Gas & Water',
          'Wi-Fi',
          'Maid & Cleaning',
          'Groceries',
          'Maintenance',
          'Other',
        ],
      },
      residents: [
        {
          id: r1,
          name: 'Resident 1',
          room: 'Room A',
          monthlyRent: 7500,
          pin: '1111',
          phone: '',
          active: true,
        },
        {
          id: r2,
          name: 'Resident 2',
          room: 'Room B',
          monthlyRent: 7500,
          pin: '2222',
          phone: '',
          active: true,
        },
        {
          id: r3,
          name: 'Resident 3',
          room: 'Room C',
          monthlyRent: 7500,
          pin: '3333',
          phone: '',
          active: true,
        },
        {
          id: r4,
          name: 'Resident 4',
          room: 'Room D',
          monthlyRent: 7500,
          pin: '4444',
          phone: '',
          active: true,
        },
      ],
      activeCycleId: c1,
      cycles: [
        {
          id: c1,
          expenseMonth: 'December 2026',
          rentMonth: 'January 2027',
          createdAt: '2026-12-24',
          expenses: [
            {
              id: 'exp_1',
              title: 'Electricity Bill (DESCO)',
              amount: 4200,
              category: 'Electricity',
              date: '2026-12-20',
              paidBy: 'owner',
              recurring: false,
            },
            {
              id: 'exp_2',
              title: 'Gas & Water Utility',
              amount: 2100,
              category: 'Gas & Water',
              date: '2026-12-18',
              paidBy: 'owner',
              recurring: true,
            },
            {
              id: 'exp_3',
              title: 'High-Speed Wi-Fi',
              amount: 1200,
              category: 'Wi-Fi',
              date: '2026-12-05',
              paidBy: 'owner',
              recurring: true,
            },
            {
              id: 'exp_4',
              title: 'Maid & House Cleaning',
              amount: 2500,
              category: 'Maid & Cleaning',
              date: '2026-12-22',
              paidBy: 'owner',
              recurring: true,
            },
          ],
          carryOvers: { [r1]: 0, [r2]: 0, [r3]: 0, [r4]: 0 },
          adjustments: [
            {
              id: 'adj_1',
              residentId: r3,
              type: 'credit',
              amount: 1500,
              date: '2026-12-15',
              reason: 'Owner owed for plumbing repair paid by Resident 3',
            },
          ],
          payments: [
            {
              id: 'pay_1',
              residentId: r1,
              amount: 9000,
              date: '2026-12-24',
              method: 'Cash',
              note: 'Partial payment — 1,000 remaining',
            },
            {
              id: 'pay_2',
              residentId: r2,
              amount: 10000,
              date: '2026-12-24',
              method: 'bKash',
              note: 'Paid in full',
            },
            {
              id: 'pay_3',
              residentId: r3,
              amount: 8500,
              date: '2026-12-24',
              method: 'Bank Transfer',
              note: 'Settled after 1,500 credit',
            },
            {
              id: 'pay_4',
              residentId: r4,
              amount: 6000,
              date: '2026-12-23',
              method: 'Cash',
              note: 'First installment',
            },
          ],
        },
      ],
    };
  }

  function createBlankState() {
    const c1 = uid('cyc');
    const now = new Date();
    const expM = MONTHS[now.getMonth()] + ' ' + now.getFullYear();
    const nextIdx = (now.getMonth() + 1) % 12;
    const nextYr = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const rentM = MONTHS[nextIdx] + ' ' + nextYr;
    return {
      settings: {
        houseName: 'My Shared House',
        address: '',
        ownerName: 'Homeowner',
        ownerPin: '1234',
        ownerPhone: '',
        currencySymbol: '৳',
        currencyCode: 'BDT',
        ownerInSplit: false,
        categories: [
          'Electricity',
          'Gas & Water',
          'Wi-Fi',
          'Maid & Cleaning',
          'Groceries',
          'Maintenance',
          'Other',
        ],
      },
      residents: [],
      activeCycleId: c1,
      cycles: [
        {
          id: c1,
          expenseMonth: expM,
          rentMonth: rentM,
          createdAt: todayISO(),
          expenses: [],
          carryOvers: {},
          adjustments: [],
          payments: [],
        },
      ],
    };
  }

  function localBkashNumber(value) {
    const digits = String(value || '').replace(/[\s-]/g, '').replace(/^\+?880/, '0');
    return /^01[3-9]\d{8}$/.test(digits) ? digits : '';
  }

  function bkashNumber() {
    return state.settings.currencyCode === 'BDT' ? localBkashNumber(state.settings.bkashNumber) : '';
  }

  function normalizeState(s) {
    // Import only an explicitly labelled bKash recipient from the previous payment field.
    if (s.settings.bkashNumber == null) {
      const match = /^bKash (01[3-9]\d{8})(?: \/ (Cash))?$/i.exec(s.settings.ownerPhone || '');
      if (match) {
        s.settings.bkashNumber = match[1];
        s.settings.ownerPhone = match[2] || '';
      }
    }
    if (!s.settings.ownerPin) s.settings.ownerPin = '1234';
    (s.residents || []).forEach((r, idx) => {
      if (!r.pin) r.pin = String(1111 + idx * 1111).slice(0, 4);
    });
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('homeledger_rent_tracker_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.cycles) && parsed.cycles.length > 0) {
          return normalizeState(parsed);
        }
      }
    } catch (e) {
      // ignore
    }
    return createSampleState();
  }

  function loadCloudConfig() {
    const baked = window.HOMELEDGER_CLOUD_CONFIG || {};
    let saved = {};
    try {
      const raw = localStorage.getItem(CLOUD_STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) || {};
    } catch (e) {
      // ignore
    }
    return {
      supabaseUrl: baked.supabaseUrl || saved.supabaseUrl || '',
      supabaseAnonKey: baked.supabaseAnonKey || saved.supabaseAnonKey || '',
      houseCode: (baked.houseCode || saved.houseCode || 'MY-HOUSE-01').toUpperCase(),
      requireLoginOnStart: Boolean(baked.requireLoginOnStart),
    };
  }

  function saveCloudConfig(cfg) {
    cloudConfig = cfg;
    try {
      localStorage.setItem(CLOUD_STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {
      // ignore
    }
  }

  let state = loadState();
  let cloudConfig = loadCloudConfig();
  let supabaseClient = null;
  let cloudConnected = false;
  let houseVersion;
  let writes = Promise.resolve();
  let pendingWrites = 0;
  let revision = 0;

  // Session: { role: 'owner' | 'resident', residentId: string | null }
  let session = { role: 'owner', residentId: null };
  let activeTab = 'overview';
  let loginPending = cloudConfig.requireLoginOnStart;
  let currentReceiptResidentId = null;
  let confirmCallback = null;

  function getSupabaseHeaders(extra) {
    const key = (cloudConfig.supabaseAnonKey || '').trim();
    const headers = Object.assign({ apikey: key }, extra || {});
    if (key.startsWith('eyJ')) {
      headers['Authorization'] = 'Bearer ' + key;
    }
    return headers;
  }

  function initSupabaseClient() {
    const url = (cloudConfig.supabaseUrl || '').trim().replace(/\/+$/, '');
    const key = (cloudConfig.supabaseAnonKey || '').trim();
    cloudConnected = Boolean(url && key);
    supabaseClient = cloudConnected ? { url, key } : null;
    houseVersion = undefined;
    revision++;
    reviews.reset();
    updateCloudBadges();
  }

  function updateCloudBadges() {
    const hBadge = document.getElementById('header-sync-badge');
    const pill = document.getElementById('cloud-status-pill');
    if (cloudConnected) {
      hBadge.textContent = `Cloud: ${cloudConfig.houseCode}`;
      hBadge.className =
        'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 shrink-0';
      if (pill) {
        pill.textContent = `Connected (${cloudConfig.houseCode})`;
        pill.className =
          'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';
      }
    } else {
      hBadge.textContent = 'Local Mode';
      hBadge.className =
        'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 shrink-0';
      if (pill) {
        pill.textContent = 'Local Only';
        pill.className = 'px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600';
      }
    }
  }

  function setSyncBadgeState(text, kind) {
    const hBadge = document.getElementById('header-sync-badge');
    if (!hBadge) return;
    hBadge.textContent = text;
    if (kind === 'ok') {
      hBadge.className =
        'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0';
    } else if (kind === 'error') {
      hBadge.className =
        'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 shrink-0';
    } else {
      hBadge.className =
        'hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 shrink-0';
    }
  }

  // Both the ledger and inbox use conditional writes. A stale tab cannot replace a newer record.
  async function readRow(code) {
    const endpoint = `${supabaseClient.url}/rest/v1/homeledger_houses?house_code=eq.${encodeURIComponent(code)}&select=data,updated_at&limit=1`;
    const res = await fetch(endpoint, {
      cache: 'no-store', headers: getSupabaseHeaders({ Accept: 'application/json' }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Error('Could not load data. Check your connection.');
    const rows = await res.json();
    return rows[0] || null;
  }

  async function writeRow(code, data, version) {
    const insert = version === null;
    const stamp = new Date(Math.max(Date.now(), (Date.parse(version) || 0) + 1)).toISOString();
    const query = insert ? '' : `?house_code=eq.${encodeURIComponent(code)}&updated_at=eq.${encodeURIComponent(version)}`;
    const res = await fetch(supabaseClient.url + '/rest/v1/homeledger_houses' + query, {
      method: insert ? 'POST' : 'PATCH',
      headers: getSupabaseHeaders({ 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify({ ...(insert ? { house_code: code } : {}), data, updated_at: stamp }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 409) return null;
    if (!res.ok) throw Error('Could not confirm the save. Refresh before retrying.');
    const rows = await res.json();
    return rows[0]?.updated_at || null;
  }

  async function saveHouse(snapshot) {
    const client = supabaseClient;
    if (houseVersion === undefined) throw Error('Load the latest cloud data first.');
    const version = await writeRow(cloudConfig.houseCode, snapshot, houseVersion);
    if (!version || client !== supabaseClient) throw Error('Household changed. Refresh and check the latest records.');
    houseVersion = version;
  }

  function pushToCloud(silent) {
    if (!cloudConnected || !supabaseClient) return false;
    const snapshot = structuredClone(state), client = supabaseClient;
    pendingWrites++;
    revision++;
    writes = writes.then(async () => {
      try {
        if (client !== supabaseClient) return false;
        await saveHouse(snapshot);
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setSyncBadgeState(`Synced ${t}`, 'ok');
        if (!silent) showToast('Synced to cloud!');
        return true;
      } catch (err) {
        setSyncBadgeState('Sync Error', 'error');
        showToast('Cloud push failed: ' + err.message, 'error');
        return false;
      } finally {
        pendingWrites--;
      }
    });
    setSyncBadgeState('Syncing...', 'info');
    return writes;
  }

  async function pullFromCloud(silent, onlyChanged = false) {
    if (!cloudConnected || !supabaseClient) return false;
    try {
      if (pendingWrites) await writes;
      const before = revision;
      const row = await readRow(cloudConfig.houseCode);
      if (before !== revision || reviews.busy() || (silent && document.querySelector('dialog[open]'))) return false;
      if (!row) houseVersion = null;
      if (onlyChanged && row?.updated_at === houseVersion) return true;
      const record = row?.data;
      if (record && Array.isArray(record.cycles)) {
        houseVersion = row.updated_at;
        revision++;
        if (session.role === 'resident' && record.cycles.some(c => c.id === state.activeCycleId))
          record.activeCycleId = state.activeCycleId;
        state = normalizeState(record);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {}
        renderAll();
        reviews.refresh();
        const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setSyncBadgeState(`Synced ${t}`, 'ok');
        if (!silent) showToast('Loaded latest data from cloud!');
        return true;
      } else {
        if (!silent) showToast('No cloud record yet — click Push Now to upload.', 'info');
        return false;
      }
    } catch (err) {
      setSyncBadgeState('Sync Error', 'error');
      if (!silent) showToast('Cloud pull failed: ' + (err.message || 'check config/table'), 'error');
      return false;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // ignore
    }
    if (cloudConnected && session.role === 'owner') {
      pushToCloud(true);
    }
  }

  function getActiveCycle() {
    return state.cycles.find((c) => c.id === state.activeCycleId) || state.cycles[0];
  }

  function fmt(amount, forPdf) {
    const num = Number(amount) || 0;
    const absStr = Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: num % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
    const sign = num < 0 ? '-' : '';
    if (forPdf) {
      return `${sign}${state.settings.currencyCode} ${absStr}`;
    }
    return `${sign}${state.settings.currencySymbol}${absStr}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    const colors =
      type === 'error'
        ? 'bg-rose-600 text-white'
        : type === 'info'
          ? 'bg-slate-800 text-white'
          : 'bg-brand-600 text-white';
    el.className = `${colors} px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium pointer-events-auto transition-all duration-200 flex items-center gap-2`;
    el.textContent = message;
    container.replaceChildren(el);
    setTimeout(() => {
      el.classList.add('opacity-0', 'translate-y-1');
      setTimeout(() => el.remove(), 220);
    }, 2800);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg || 'Copied!'))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || 'Copied!');
    } catch (e) {
      showToast('Could not copy text', 'error');
    }
    ta.remove();
  }

  function openConfirm(title, message, onOk) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    confirmCallback = onOk;
    document.getElementById('modal-confirm').classList.remove('hidden');
  }

  // Core Financial Calculation Engine
  function computeCycleStats(cycle) {
    const activeResidents = state.residents.filter((r) => r.active);
    const totalExpense = cycle.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const divisor = activeResidents.length + (state.settings.ownerInSplit ? 1 : 0);
    const sharePerPerson = divisor > 0 ? totalExpense / divisor : 0;

    const residentSummaries = state.residents.map((res) => {
      const isIncluded = res.active;
      const expenseShare = isIncluded ? sharePerPerson : 0;
      const rent = isIncluded ? Number(res.monthlyRent) || 0 : 0;
      const carryOver = Number((cycle.carryOvers && cycle.carryOvers[res.id]) || 0);

      const paidSharedOutOfPocket = cycle.expenses
        .filter((e) => e.paidBy === res.id)
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);

      const resAdjustments = (cycle.adjustments || []).filter((a) => a.residentId === res.id);
      const extraCharges = resAdjustments
        .filter((a) => a.type === 'charge')
        .reduce((s, a) => s + (Number(a.amount) || 0), 0);
      const manualCredits = resAdjustments
        .filter((a) => a.type === 'credit')
        .reduce((s, a) => s + (Number(a.amount) || 0), 0);

      const totalCredits = manualCredits + paidSharedOutOfPocket;
      const totalPayable = carryOver + expenseShare + rent + extraCharges - totalCredits;

      const resPayments = (cycle.payments || []).filter((p) => p.residentId === res.id);
      const totalPaid = resPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
      const remaining = Math.round((totalPayable - totalPaid) * 100) / 100;

      return {
        resident: res,
        isIncluded,
        expenseShare,
        rent,
        carryOver,
        paidSharedOutOfPocket,
        extraCharges,
        manualCredits,
        totalCredits,
        totalPayable: Math.round(totalPayable * 100) / 100,
        totalPaid: Math.round(totalPaid * 100) / 100,
        remaining,
        adjustments: resAdjustments,
        payments: resPayments,
      };
    });

    const totalBilled = residentSummaries.reduce((s, r) => s + r.totalPayable, 0);
    const totalPaid = residentSummaries.reduce((s, r) => s + r.totalPaid, 0);
    const netRemaining = Math.round((totalBilled - totalPaid) * 100) / 100;
    const totalOwedToOwner = residentSummaries
      .filter((r) => r.remaining > 0)
      .reduce((s, r) => s + r.remaining, 0);
    const totalOwnerOwes = residentSummaries
      .filter((r) => r.remaining < 0)
      .reduce((s, r) => s + Math.abs(r.remaining), 0);

    return {
      totalExpense,
      activeCount: activeResidents.length,
      divisor,
      sharePerPerson,
      residentSummaries,
      totalBilled,
      totalPaid,
      netRemaining,
      totalOwedToOwner,
      totalOwnerOwes,
    };
  }

  // Render Everything

  function renderAll() {
    if (loginPending) return;
    const cycle = getActiveCycle(),
      stats = computeCycleStats(cycle);
    const owner = session.role === 'owner';
    const row = stats.residentSummaries.find((x) => x.resident.id === session.residentId);
    if (!owner && !row) {
      loginPending = true;
      openLoginModal('resident', true);
      return;
    }
    ui.mount(cycle, stats, session, activeTab);
    if (owner) {
      renderExpenses(cycle, stats);
      renderResidentsAndLedger(cycle, stats);
      renderSettings();
    } else {
      renderResidentPortal(cycle, stats, row);
    }
    updateCloudBadges();
    drawIcons();
    ui.finish();
    reviews.render();
  }
  function renderResidentPortal(cycle, stats, s) {
    document.getElementById('rp-cycle-sub').textContent =
      cycle.rentMonth + ' rent + ' + cycle.expenseMonth + ' expenses';
    ui.showBalance(s);
    // Breakdown rows
    const rows = [
      [
        `${cycle.expenseMonth} Shared Expense Share (÷ ${stats.divisor})`,
        fmt(s.expenseShare),
        'text-slate-900',
      ],
      [`${cycle.rentMonth} Monthly Rent`, fmt(s.rent), 'text-slate-900'],
    ];
    if (s.carryOver !== 0) {
      rows.push([
        'Previous Balance Carry-Over',
        fmt(s.carryOver),
        s.carryOver > 0 ? 'text-rose-600' : 'text-indigo-600',
      ]);
    }
    if (s.paidSharedOutOfPocket > 0) {
      rows.push([
        'Credit: Shared bills you paid out of pocket',
        '-' + fmt(s.paidSharedOutOfPocket),
        'text-indigo-600',
      ]);
    }
    s.adjustments.forEach((a) => {
      rows.push([
        `${a.type === 'credit' ? 'Credit (Owner Owes You)' : 'Extra Charge'}: ${a.reason}`,
        (a.type === 'credit' ? '-' : '+') + fmt(a.amount),
        a.type === 'credit' ? 'text-indigo-600' : 'text-amber-700',
      ]);
    });

    document.getElementById('rp-breakdown-list').innerHTML =
      rows
        .map(
          ([lbl, val, cls]) => `
          <div class="flex items-center justify-between pt-2 first:pt-0">
            <span class="text-slate-600">${escapeHtml(lbl)}</span>
            <span class="font-semibold ${cls}">${escapeHtml(val)}</span>
          </div>`,
        )
        .join('') +
      `
          <div class="flex items-center justify-between pt-3 border-t-2 border-slate-200 font-bold text-slate-900">
            <span>Total Payable</span>
            <span>${fmt(s.totalPayable)}</span>
          </div>`;

    // History list
    const hist = [];
    s.payments.forEach((p) =>
      hist.push({
        date: p.date,
        label: `Paid via ${p.method}`,
        note: p.note,
        val: fmt(p.amount),
        badge: 'bg-emerald-50 text-emerald-700',
      }),
    );
    s.adjustments.forEach((a) =>
      hist.push({
        date: a.date,
        label: a.type === 'credit' ? 'Credit (Owner Owes You)' : 'Extra Charge',
        note: a.reason,
        val: (a.type === 'credit' ? '-' : '+') + fmt(a.amount),
        badge: a.type === 'credit' ? 'bg-indigo-50 text-indigo-700' : 'bg-amber-50 text-amber-700',
      }),
    );
    hist.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    document.getElementById('rp-history-list').innerHTML = hist.length
      ? hist
          .map(
            (h) => `
              <div class="px-5 py-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <span class="inline-block px-2 py-0.5 rounded-full font-semibold ${h.badge}">${escapeHtml(h.label)}</span>
                  <div class="text-slate-500 mt-0.5">${escapeHtml(h.date)}${h.note ? ' • ' + escapeHtml(h.note) : ''}</div>
                </div>
                <span class="font-bold text-sm text-slate-900">${escapeHtml(h.val)}</span>
              </div>`,
          )
          .join('')
      : `<div class="p-6 text-center text-xs text-slate-500">No payments or adjustments recorded yet.</div>`;

    // Transparent shared expenses list
    document.getElementById('rp-exp-total-badge').textContent =
      `Total ${fmt(stats.totalExpense)} • Your Share ${fmt(s.expenseShare)}`;
    document.getElementById('rp-expenses-list').innerHTML = cycle.expenses.length
      ? cycle.expenses
          .map(
            (e) => `
              <div class="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span class="text-sm font-semibold text-slate-900">${escapeHtml(e.title)}</span>
                  <span class="ml-1.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">${escapeHtml(e.category)}</span>
                  <div class="text-slate-500 mt-0.5">${escapeHtml(e.date)}</div>
                </div>
                <div class="text-right">
                  <div class="text-slate-500">House: ${fmt(e.amount)}</div>
                  <div class="font-bold text-slate-900">Your share: ${fmt(s.isIncluded && stats.divisor > 0 ? e.amount / stats.divisor : 0)}</div>
                </div>
              </div>`,
          )
          .join('')
      : `<div class="p-6 text-center text-xs text-slate-500">No shared expenses added for this cycle yet.</div>`;
  }

  function renderExpenses(cycle, stats) {
    const catSelect = document.getElementById('exp-category');
    const currentCat = catSelect.value;
    catSelect.innerHTML = state.settings.categories
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join('');
    if (currentCat && state.settings.categories.includes(currentCat)) catSelect.value = currentCat;

    const filterCat = document.getElementById('exp-filter-cat');
    const currentFilter = filterCat.value || 'ALL';
    filterCat.innerHTML =
      `<option value="ALL">All categories</option>` +
      state.settings.categories
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
    filterCat.value = currentFilter;

    const paidBySelect = document.getElementById('exp-paidby');
    const currentPaidBy = paidBySelect.value || 'owner';
    paidBySelect.innerHTML =
      `<option value="owner">${escapeHtml(state.settings.ownerName || 'Homeowner')} (Owner)</option>` +
      state.residents
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (Auto-credit)</option>`)
        .join('');
    paidBySelect.value = currentPaidBy;

    const dateInput = document.getElementById('exp-date');
    if (!dateInput.value) dateInput.value = todayISO();

    const filtered =
      currentFilter === 'ALL' ? cycle.expenses : cycle.expenses.filter((e) => e.category === currentFilter);

    document.getElementById('expense-count-badge').textContent =
      `${filtered.length} item${filtered.length === 1 ? '' : 's'} • ${fmt(filtered.reduce((s, e) => s + Number(e.amount), 0))}`;

    const listEl = document.getElementById('expense-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">No shared expenses recorded for this filter.</div>`;
    } else {
      listEl.innerHTML = filtered
        .map((exp) => {
          const payerName =
            exp.paidBy === 'owner'
              ? state.settings.ownerName || 'Owner'
              : ((state.residents.find((r) => r.id === exp.paidBy) || {}).name || 'Resident') + ' (Credited)';
          return `
              <div class="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                <span class="hl-txn-icon" aria-hidden="true"><i data-lucide="receipt"></i></span><div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm font-semibold text-slate-900">${escapeHtml(exp.title)}</span>
                    <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">${escapeHtml(exp.category)}</span>
                    ${exp.recurring ? `<span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Recurring</span>` : ''}
                  </div>
                  <div class="text-xs text-slate-500 mt-0.5">
                    ${escapeHtml(exp.date)} • Paid by ${escapeHtml(payerName)}
                  </div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span class="text-sm font-bold text-slate-900 mr-1">${escapeHtml(fmt(exp.amount))}</span>
                  <button data-action="edit-expense" data-id="${escapeHtml(exp.id)}" type="button" title="Edit expense" aria-label="Edit ${escapeHtml(exp.title)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium">
                    <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    <span>Edit</span>
                  </button>
                  <button data-action="delete-expense" data-id="${escapeHtml(exp.id)}" type="button" title="Delete expense" aria-label="Delete ${escapeHtml(exp.title)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-medium">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    <span>Delete</span>
                  </button>
                </div>
              </div>`;
        })
        .join('');
    }

    renderExpenseChart(cycle, stats);
    drawIcons();
  }

  function renderExpenseChart(cycle, stats) {
    ui.expenseChart(cycle, stats);
  }
  function renderResidentsAndLedger(cycle, stats) {
    const resList = document.getElementById('residents-manage-list');
    if (state.residents.length === 0) {
      resList.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">Add your first resident to get started.</div>`;
    } else {
      resList.innerHTML = stats.residentSummaries
        .map((s) => {
          const r = s.resident;
          return `
              <article class="hl-profile">
                <div class="hl-profile-top">${ui.avatarButton(r, 52)}<span class="hl-status ${r.active ? 'hl-in' : 'hl-out'}">${r.active ? 'Active' : 'Inactive'}</span></div>
                <h3>${escapeHtml(r.name)}</h3>
                <p>${[r.room, r.phone].filter(Boolean).map(escapeHtml).join(' · ')}</p>
                <dl>
                  <div><dt>Monthly rent</dt><dd>${escapeHtml(fmt(r.monthlyRent))}</dd></div>
                  <div><dt>Expense share</dt><dd>${escapeHtml(fmt(s.expenseShare))}</dd></div>
                  <div><dt>Carry-over</dt><dd>${escapeHtml(fmt(s.carryOver))}</dd></div>
                  <div><dt>${s.remaining < 0 ? 'Credit' : 'Balance due'}</dt><dd>${escapeHtml(fmt(Math.abs(s.remaining)))}</dd></div>
                </dl>
                <details><summary>Portal PIN</summary><strong>${escapeHtml(r.pin || '----')}</strong></details>
                <div class="hl-profile-actions">
                  <button type="button" data-action="preview-as-resident" data-id="${escapeHtml(r.id)}">View portal</button>
                  <button type="button" data-action="edit-resident" data-id="${escapeHtml(r.id)}">Edit</button>
                  <button type="button" data-action="delete-resident" title="Remove resident" aria-label="Remove ${escapeHtml(r.name)}" data-id="${escapeHtml(r.id)}"><i data-lucide="trash-2" aria-hidden="true"></i><span class="sr-only">Remove</span></button>
                </div>
              </article>`;
        })
        .join('');
    }

    const filterSel = document.getElementById('ledger-filter-resident');
    const currentResFilter = filterSel.value || 'ALL';
    filterSel.innerHTML =
      `<option value="ALL">All residents</option>` +
      state.residents
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}</option>`)
        .join('');
    filterSel.value = currentResFilter;

    const entries = [];
    (cycle.payments || []).forEach((p) => {
      entries.push({
        kind: 'payment',
        id: p.id,
        residentId: p.residentId,
        date: p.date,
        amount: Number(p.amount) || 0,
        title: `Payment · ${p.method}`,
        note: p.note || '',
      });
    });
    (cycle.adjustments || []).forEach((a) => {
      entries.push({
        kind: 'adjustment',
        adjType: a.type,
        id: a.id,
        residentId: a.residentId,
        date: a.date,
        amount: Number(a.amount) || 0,
        title: a.type === 'credit' ? 'Resident credit' : 'Extra charge',
        note: a.reason || '',
      });
    });

    const filteredEntries = entries
      .filter((e) => currentResFilter === 'ALL' || e.residentId === currentResFilter)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const ledgerEl = document.getElementById('ledger-list');
    if (filteredEntries.length === 0) {
      ledgerEl.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">No payments or IOU adjustments recorded in this cycle yet.</div>`;
    } else {
      ledgerEl.innerHTML = filteredEntries
        .map((item) => {
          const res = state.residents.find((r) => r.id === item.residentId);
          const resName = res ? res.name : 'Former Resident';
          let badgeClass = 'bg-emerald-50 text-emerald-700';
          let amountText = `+${fmt(item.amount)}`;
          if (item.kind === 'adjustment') {
            if (item.adjType === 'credit') {
              badgeClass = 'bg-indigo-50 text-indigo-700';
              amountText = `-${fmt(item.amount)} credit`;
            } else {
              badgeClass = 'bg-amber-50 text-amber-700';
              amountText = `+${fmt(item.amount)} charge`;
            }
          }
          return `
              <div class="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50">
                <span class="hl-txn-icon" aria-hidden="true"><i data-lucide="${item.kind === 'payment' ? 'banknote' : 'arrow-left-right'}"></i></span><div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm font-semibold text-slate-900">${escapeHtml(resName)}</span>
                    <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full ${badgeClass}">${escapeHtml(item.title)}</span>
                  </div>
                  <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(item.date)}${item.note ? ' • ' + escapeHtml(item.note) : ''}</div>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                  <span class="text-sm font-bold text-slate-900">${escapeHtml(amountText)}</span>
                  <button data-action="${item.kind === 'payment' ? 'delete-payment' : 'delete-adjustment'}" data-id="${escapeHtml(item.id)}" type="button" title="Delete entry" aria-label="Delete ${escapeHtml(item.title)} for ${escapeHtml(resName)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-medium">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    <span>Delete</span>
                  </button>
                </div>
              </div>`;
        })
        .join('');
    }
    drawIcons();
  }

  function renderSettings() {
    document.getElementById('set-house-name').value = state.settings.houseName || '';
    document.getElementById('set-house-address').value = state.settings.address || '';
    document.getElementById('set-owner-name').value = state.settings.ownerName || '';
    document.getElementById('set-owner-pin').value = state.settings.ownerPin || '1234';
    document.getElementById('set-owner-phone').value = state.settings.ownerPhone || '';
    bkashInput.value = state.settings.bkashNumber || '';
    bkashInput.setCustomValidity('');
    document.getElementById('set-owner-in-split').checked = Boolean(state.settings.ownerInSplit);

    document.getElementById('cloud-url').value = cloudConfig.supabaseUrl || '';
    document.getElementById('cloud-key').value = cloudConfig.supabaseAnonKey || '';
    document.getElementById('cloud-house-code').value = cloudConfig.houseCode || 'MY-HOUSE-01';

    const presetKey = `${state.settings.currencySymbol}|${state.settings.currencyCode}`;
    const presetSel = document.getElementById('set-currency-preset');
    const presetValues = Array.from(presetSel.options).map((o) => o.value);
    const customWrap = document.getElementById('custom-currency-wrap');
    if (presetValues.includes(presetKey)) {
      presetSel.value = presetKey;
      customWrap.classList.add('hidden');
    } else {
      presetSel.value = 'custom';
      customWrap.classList.remove('hidden');
      document.getElementById('set-currency-sym').value = state.settings.currencySymbol;
      document.getElementById('set-currency-code').value = state.settings.currencyCode;
    }

    const catList = document.getElementById('categories-list');
    catList.innerHTML = state.settings.categories
      .map(
        (c) => `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
            ${escapeHtml(c)}
            ${state.settings.categories.length > 1 ? `<button data-action="delete-category" aria-label="Remove ${escapeHtml(c)}" data-cat="${escapeHtml(c)}" type="button" class="text-slate-400 hover:text-rose-600">&times;</button>` : ''}
          </span>`,
      )
      .join('');
  }

  // Login Modal Logic
  function openLoginModal(defaultTab, lockClose) {
    document.getElementById('login-house-title').textContent =
      state.settings.houseName || 'HomeLedger Sign In';
    document.getElementById('btn-close-login').classList.toggle('hidden', Boolean(lockClose));
    const resSelect = document.getElementById('login-res-select');
    resSelect.innerHTML = state.residents.length
      ? state.residents
          .map(
            (r) =>
              `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)}${r.room ? ' (' + escapeHtml(r.room) + ')' : ''}</option>`,
          )
          .join('')
      : `<option value="">No residents configured</option>`;
    document.getElementById('login-res-pin').value = '';
    document.getElementById('login-owner-pin').value = '';
    document.getElementById('login-res-error').classList.add('hidden');
    document.getElementById('login-owner-error').classList.add('hidden');

    // Offer local sample hints only for unchanged sample accounts.
    const resHint = document.getElementById('login-res-hint');
    const ownerHint = document.getElementById('login-owner-hint');
    resHint.classList.add('hidden');
    ownerHint.classList.add('hidden');
    resHint.textContent = ownerHint.textContent = '';
    if (!cloudConnected) {
      const sample = createSampleState();
      const pristine =
        state.residents.length === sample.residents.length &&
        state.residents.every(
          (r, i) =>
            r.name === sample.residents[i].name &&
            r.id === sample.residents[i].id &&
            r.pin === sample.residents[i].pin,
        );
      if (pristine) {
        resHint.textContent =
          'Try the sample account for ' +
          sample.residents[0].name +
          ' with PIN ' +
          sample.residents[0].pin +
          '.';
        resHint.classList.remove('hidden');
      }
      if ((pristine || !state.residents.length) && state.settings.ownerPin === sample.settings.ownerPin) {
        ownerHint.textContent =
          'The initial homeowner PIN is ' +
          sample.settings.ownerPin +
          '. Change it in settings after signing in.';
        ownerHint.classList.remove('hidden');
      }
    }

    setLoginTab(defaultTab || 'resident');
    document.getElementById('modal-login').classList.remove('hidden');
    document.documentElement.classList.remove('hl-login-wait');
    drawIcons();
  }

  function setLoginTab(tab) {
    const isRes = tab === 'resident';
    document.getElementById('tab-login-resident').setAttribute('aria-pressed', String(isRes));
    document.getElementById('tab-login-owner').setAttribute('aria-pressed', String(!isRes));
    document.getElementById('tab-login-resident').classList.toggle('active', isRes);
    document.getElementById('tab-login-owner').classList.toggle('active', !isRes);
    document.getElementById('resident-login-form').classList.toggle('hidden', !isRes);
    document.getElementById('owner-login-form').classList.toggle('hidden', isRes);
  }

  // Receipt Rendering & PDF Generation
  function openReceiptModal(residentId) {
    currentReceiptResidentId = residentId;
    const cycle = getActiveCycle();
    const stats = computeCycleStats(cycle);
    const s = stats.residentSummaries.find((x) => x.resident.id === residentId);
    if (!s) return;

    const r = s.resident;
    const receiptNo = `REC-${cycle.id.slice(-4).toUpperCase()}-${r.id.slice(-3).toUpperCase()}`;

    const expenseRows = cycle.expenses
      .map(
        (e) => `
          <tr class="border-b border-slate-100">
            <td class="py-1.5 text-slate-700">${escapeHtml(e.title)} <span class="text-xs text-slate-400">(${escapeHtml(e.category)})</span></td>
            <td class="py-1.5 text-right text-slate-600">${fmt(e.amount)}</td>
            <td class="py-1.5 text-right font-medium text-slate-800">${fmt(s.isIncluded && stats.divisor > 0 ? e.amount / stats.divisor : 0)}</td>
          </tr>`,
      )
      .join('');

    const adjRows = s.adjustments
      .map(
        (a) => `
          <tr class="border-b border-slate-100">
            <td class="py-1.5 text-slate-700">${a.type === 'credit' ? 'Credit (Owner Owes)' : 'Extra Charge'}: ${escapeHtml(a.reason)}</td>
            <td class="py-1.5 text-right font-medium ${a.type === 'credit' ? 'text-indigo-600' : 'text-amber-700'}">
              ${a.type === 'credit' ? '-' : '+'}${fmt(a.amount)}
            </td>
          </tr>`,
      )
      .join('');

    const outOfPocketRow =
      s.paidSharedOutOfPocket > 0
        ? `<tr class="border-b border-slate-100">
              <td class="py-1.5 text-slate-700">Credit: Paid shared bills out of pocket</td>
              <td class="py-1.5 text-right font-medium text-indigo-600">-${fmt(s.paidSharedOutOfPocket)}</td>
            </tr>`
        : '';

    const paymentRows =
      s.payments.length > 0
        ? s.payments
            .map(
              (p) => `
              <tr class="border-b border-slate-100">
                <td class="py-1.5 text-slate-700">${escapeHtml(p.date)} • ${escapeHtml(p.method)}${p.note ? ' (' + escapeHtml(p.note) + ')' : ''}</td>
                <td class="py-1.5 text-right font-semibold text-emerald-700">${fmt(p.amount)}</td>
              </tr>`,
            )
            .join('')
        : `<tr><td colspan="2" class="py-2 text-xs text-slate-400 italic">No payments recorded yet</td></tr>`;

    const balanceStatus =
      s.remaining > 0.009
        ? `<div class="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-center justify-between">
               <span class="text-xs font-bold uppercase text-rose-700">Remaining Balance Due</span>
               <span class="text-lg font-bold text-rose-700">${fmt(s.remaining)}</span>
             </div>`
        : s.remaining < -0.009
          ? `<div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center justify-between">
                 <span class="text-xs font-bold uppercase text-indigo-700">Credit Balance (Owner Owes Resident)</span>
                 <span class="text-lg font-bold text-indigo-700">${fmt(Math.abs(s.remaining))}</span>
               </div>`
          : `<div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
                 <span class="text-xs font-bold uppercase text-emerald-700">Status: Paid in Full</span>
                 <span class="text-lg font-bold text-emerald-700">${fmt(0)}</span>
               </div>`;

    document.getElementById('print-receipt-area').innerHTML = `
          <div class="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 class="text-lg font-bold text-slate-900">${escapeHtml(state.settings.houseName)}</h2>
              ${state.settings.address ? `<p class="text-xs text-slate-500">${escapeHtml(state.settings.address)}</p>` : ''}
              <p class="text-xs text-slate-500 mt-0.5">Owner: ${escapeHtml(state.settings.ownerName)}${state.settings.ownerPhone ? ' • ' + escapeHtml(state.settings.ownerPhone) : ''}</p>
            </div>
            <div class="text-right">
              <span class="inline-block px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-bold tracking-wide">RECEIPT</span>
              <p class="text-xs text-slate-500 mt-1">#${escapeHtml(receiptNo)}</p>
              <p class="text-xs text-slate-500">Issued: ${todayISO()}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 bg-slate-50 rounded-xl p-3.5 border border-slate-200 text-xs">
            <div>
              <span class="text-slate-500 block">Billed To</span>
              <strong class="text-sm text-slate-900">${escapeHtml(r.name)}</strong>
              ${r.room ? `<span class="block text-slate-600">${escapeHtml(r.room)}</span>` : ''}
            </div>
            <div class="text-right">
              <span class="text-slate-500 block">Billing Period</span>
              <strong class="text-slate-900 block">${escapeHtml(cycle.expenseMonth)} Expenses</strong>
              <strong class="text-slate-900 block">+ ${escapeHtml(cycle.rentMonth)} Rent</strong>
            </div>
          </div>

          <div>
            <h4 class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Shared Expenses Breakdown (÷ ${stats.divisor})</h4>
            <table class="w-full text-xs">
              <thead>
                <tr class="border-b border-slate-200 text-slate-500">
                  <th class="text-left pb-1.5 font-semibold">Item</th>
                  <th class="text-right pb-1.5 font-semibold">House Total</th>
                  <th class="text-right pb-1.5 font-semibold">Your Share</th>
                </tr>
              </thead>
              <tbody>${expenseRows || '<tr><td colspan="3" class="py-2 text-slate-400 italic">No shared expenses</td></tr>'}</tbody>
            </table>
          </div>

          <div>
            <h4 class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Bill Summary</h4>
            <table class="w-full text-xs">
              <tbody>
                <tr class="border-b border-slate-100">
                  <td class="py-1.5 text-slate-700">${escapeHtml(cycle.expenseMonth)} Shared Expense Share</td>
                  <td class="py-1.5 text-right font-medium text-slate-900">${fmt(s.expenseShare)}</td>
                </tr>
                <tr class="border-b border-slate-100">
                  <td class="py-1.5 text-slate-700">${escapeHtml(cycle.rentMonth)} Monthly Rent</td>
                  <td class="py-1.5 text-right font-medium text-slate-900">${fmt(s.rent)}</td>
                </tr>
                ${
                  s.carryOver !== 0
                    ? `
                <tr class="border-b border-slate-100">
                  <td class="py-1.5 text-slate-700">Previous Balance Carry-Over</td>
                  <td class="py-1.5 text-right font-medium ${s.carryOver > 0 ? 'text-rose-600' : 'text-indigo-600'}">${fmt(s.carryOver)}</td>
                </tr>`
                    : ''
                }
                ${outOfPocketRow}
                ${adjRows}
                <tr class="border-t-2 border-slate-200 font-bold text-sm">
                  <td class="py-2 text-slate-900">Total Payable</td>
                  <td class="py-2 text-right text-slate-900">${fmt(s.totalPayable)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h4 class="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Payments Recorded</h4>
            <table class="w-full text-xs"><tbody>${paymentRows}</tbody></table>
          </div>

          ${balanceStatus}

          <div class="pt-4 border-t border-slate-200 flex items-end justify-between text-xs text-slate-500">
            <div>Thank you for your timely payment.</div>
            <div class="text-right">
              <div class="w-36 border-b border-slate-300 mb-1"></div>
              <span>${escapeHtml(state.settings.ownerName)} (Signature)</span>
            </div>
          </div>`;

    document.getElementById('modal-receipt').classList.remove('hidden');
    drawIcons();
  }

  function generateResidentPDF(residentId) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('PDF library still loading — use Print → Save as PDF', 'error');
      return;
    }
    const cycle = getActiveCycle();
    const stats = computeCycleStats(cycle);
    const s = stats.residentSummaries.find((x) => x.resident.id === residentId);
    if (!s) return;

    const r = s.resident;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const pageW = doc.internal.pageSize.getWidth();
    const rightX = pageW - margin;
    let y = 50;

    doc.setFillColor(5, 150, 105);
    doc.rect(0, 0, pageW, 10, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text(state.settings.houseName || 'Shared House', margin, y);

    doc.setFontSize(11);
    doc.setTextColor(5, 150, 105);
    doc.text('RENT & EXPENSE RECEIPT', rightX, y, { align: 'right' });

    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    if (state.settings.address) doc.text(state.settings.address, margin, y);
    const receiptNo = `REC-${cycle.id.slice(-4).toUpperCase()}-${r.id.slice(-3).toUpperCase()}`;
    doc.text(`Receipt #: ${receiptNo}  |  Date: ${todayISO()}`, rightX, y, { align: 'right' });

    y += 14;
    doc.text(
      `Owner: ${state.settings.ownerName || 'Homeowner'}${state.settings.ownerPhone ? ' (' + state.settings.ownerPhone + ')' : ''}`,
      margin,
      y,
    );

    y += 16;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, rightX, y);

    y += 18;
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, rightX - margin, 48, 6, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Resident: ${r.name}${r.room ? ' (' + r.room + ')' : ''}`, margin + 12, y + 19);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Billing Cycle: ${cycle.expenseMonth} Expenses + ${cycle.rentMonth} Rent`, margin + 12, y + 36);
    doc.text(`Split Divisor: ${stats.divisor} people`, rightX - 12, y + 36, { align: 'right' });

    y += 70;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Shared Expenses (${cycle.expenseMonth})`, margin, y);
    y += 14;

    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Description', margin, y);
    doc.text('House Total', rightX - 110, y, { align: 'right' });
    doc.text('Resident Share', rightX, y, { align: 'right' });
    y += 6;
    doc.line(margin, y, rightX, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    if (cycle.expenses.length === 0) {
      doc.text('No shared expenses recorded.', margin, y);
      y += 16;
    } else {
      cycle.expenses.forEach((e) => {
        if (y > 720) {
          doc.addPage();
          y = 50;
        }
        doc.text(`${e.title} (${e.category})`, margin, y);
        doc.text(fmt(e.amount, true), rightX - 110, y, { align: 'right' });
        doc.text(fmt(s.isIncluded && stats.divisor > 0 ? e.amount / stats.divisor : 0, true), rightX, y, {
          align: 'right',
        });
        y += 16;
      });
    }

    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('Bill Calculation', margin, y);
    y += 8;
    doc.line(margin, y, rightX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const lines = [
      [`${cycle.expenseMonth} Shared Expense Share`, fmt(s.expenseShare, true)],
      [`${cycle.rentMonth} Monthly Rent`, fmt(s.rent, true)],
    ];
    if (s.carryOver !== 0) lines.push(['Previous Balance Carry-Over', fmt(s.carryOver, true)]);
    if (s.paidSharedOutOfPocket > 0)
      lines.push(['Credit: Paid shared bills out-of-pocket', '-' + fmt(s.paidSharedOutOfPocket, true)]);
    s.adjustments.forEach((a) => {
      const prefix = a.type === 'credit' ? '-' : '+';
      const lbl = `${a.type === 'credit' ? 'Credit (Owner Owes)' : 'Extra Charge'}: ${a.reason}`;
      lines.push([lbl, prefix + fmt(a.amount, true)]);
    });

    lines.forEach(([label, val]) => {
      doc.text(label, margin, y);
      doc.text(val, rightX, y, { align: 'right' });
      y += 16;
    });

    doc.line(margin, y - 4, rightX, y - 4);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Total Payable', margin, y);
    doc.text(fmt(s.totalPayable, true), rightX, y, { align: 'right' });
    y += 24;

    doc.setFontSize(10);
    doc.text('Payments Recorded', margin, y);
    y += 8;
    doc.line(margin, y, rightX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (s.payments.length === 0) {
      doc.text('No payments recorded yet.', margin, y);
      y += 16;
    } else {
      s.payments.forEach((p) => {
        doc.text(`${p.date} — ${p.method}${p.note ? ' (' + p.note + ')' : ''}`, margin, y);
        doc.text(fmt(p.amount, true), rightX, y, { align: 'right' });
        y += 16;
      });
    }

    doc.setFont('helvetica', 'bold');
    doc.text('Total Paid', margin, y + 4);
    doc.text(fmt(s.totalPaid, true), rightX, y + 4, { align: 'right' });
    y += 26;

    let boxFill = [236, 253, 245];
    let textCol = [4, 120, 87];
    let statusLabel = 'STATUS: PAID IN FULL';
    let statusVal = fmt(0, true);
    if (s.remaining > 0.009) {
      boxFill = [255, 241, 242];
      textCol = [190, 18, 60];
      statusLabel = 'REMAINING BALANCE DUE';
      statusVal = fmt(s.remaining, true);
    } else if (s.remaining < -0.009) {
      boxFill = [238, 242, 255];
      textCol = [67, 56, 202];
      statusLabel = 'CREDIT BALANCE (OWNER OWES RESIDENT)';
      statusVal = fmt(Math.abs(s.remaining), true);
    }

    doc.setFillColor(...boxFill);
    doc.roundedRect(margin, y, rightX - margin, 36, 6, 6, 'F');
    doc.setTextColor(...textCol);
    doc.setFontSize(11);
    doc.text(statusLabel, margin + 14, y + 22);
    doc.text(statusVal, rightX - 14, y + 22, { align: 'right' });

    y += 70;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Generated by HomeLedger', margin, y);
    doc.line(rightX - 130, y - 12, rightX, y - 12);
    doc.text(`${state.settings.ownerName || 'Homeowner'} (Signature)`, rightX, y, { align: 'right' });

    const safeName = `${r.name.replace(/[^a-z0-9]/gi, '_')}_${cycle.rentMonth.replace(/[^a-z0-9]/gi, '_')}_Receipt.pdf`;
    doc.save(safeName);
    showToast(`Downloaded ${safeName}`);
  }

  function generateHouseSummaryPDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showToast('PDF library unavailable', 'error');
      return;
    }
    const cycle = getActiveCycle();
    const stats = computeCycleStats(cycle);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const margin = 44;
    const pageW = doc.internal.pageSize.getWidth();
    const rightX = pageW - margin;
    let y = 50;

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 10, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(`${state.settings.houseName || 'Shared House'} — Monthly Summary`, margin, y);
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Cycle: ${cycle.expenseMonth} Expenses + ${cycle.rentMonth} Rent  |  Generated: ${todayISO()}`,
      margin,
      y,
    );
    y += 24;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Total Shared Cost: ${fmt(stats.totalExpense, true)}   (Per Person: ${fmt(stats.sharePerPerson, true)} across ${stats.divisor})`,
      margin,
      y,
    );
    y += 16;
    doc.text(
      `Total Billed: ${fmt(stats.totalBilled, true)}   |   Collected: ${fmt(stats.totalPaid, true)}   |   Net Remaining: ${fmt(stats.netRemaining, true)}`,
      margin,
      y,
    );
    y += 16;
    doc.text(
      `They owe me: ${fmt(stats.totalOwedToOwner, true)}   |   I owe them: ${fmt(stats.totalOwnerOwes, true)}`,
      margin,
      y,
    );
    y += 26;

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Resident', margin, y);
    doc.text('Rent + Split', margin + 170, y, { align: 'right' });
    doc.text('Carry/IOU', margin + 255, y, { align: 'right' });
    doc.text('Total Bill', margin + 340, y, { align: 'right' });
    doc.text('Paid', margin + 420, y, { align: 'right' });
    doc.text('Balance', rightX, y, { align: 'right' });
    y += 6;
    doc.line(margin, y, rightX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    stats.residentSummaries.forEach((s) => {
      const adjNet = s.carryOver + s.extraCharges - s.totalCredits;
      const balStr =
        s.remaining > 0.009
          ? `Due ${fmt(s.remaining, true)}`
          : s.remaining < -0.009
            ? `Credit ${fmt(Math.abs(s.remaining), true)}`
            : 'Settled';
      doc.text(`${s.resident.name}`, margin, y);
      doc.text(fmt(s.rent + s.expenseShare, true), margin + 170, y, { align: 'right' });
      doc.text(fmt(adjNet, true), margin + 255, y, { align: 'right' });
      doc.text(fmt(s.totalPayable, true), margin + 340, y, { align: 'right' });
      doc.text(fmt(s.totalPaid, true), margin + 420, y, { align: 'right' });
      doc.text(balStr, rightX, y, { align: 'right' });
      y += 18;
    });

    y += 18;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Itemized Shared Expenses (${cycle.expenseMonth})`, margin, y);
    y += 8;
    doc.line(margin, y, rightX, y);
    y += 16;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    cycle.expenses.forEach((e) => {
      doc.text(`${e.date} — ${e.title} (${e.category})`, margin, y);
      doc.text(fmt(e.amount, true), rightX, y, { align: 'right' });
      y += 15;
    });

    const safeName = `House_Summary_${cycle.expenseMonth.replace(/[^a-z0-9]/gi, '_')}.pdf`;
    doc.save(safeName);
    showToast(`Downloaded ${safeName}`);
  }

  function copyReceiptText() {
    const cycle = getActiveCycle();
    const stats = computeCycleStats(cycle);
    const s = stats.residentSummaries.find((x) => x.resident.id === currentReceiptResidentId);
    if (!s) return;
    const r = s.resident;
    const statusLine =
      s.remaining > 0.009
        ? `Remaining Due: ${fmt(s.remaining)}`
        : s.remaining < -0.009
          ? `Credit (Owner Owes You): ${fmt(Math.abs(s.remaining))}`
          : `Status: Paid in Full`;

    const text = [
      `${state.settings.houseName} — Rent & Expense Receipt`,
      `Resident: ${r.name}${r.room ? ' (' + r.room + ')' : ''}`,
      `Period: ${cycle.expenseMonth} Expenses + ${cycle.rentMonth} Rent`,
      `-------------------------`,
      `Shared Expense Share (${fmt(stats.totalExpense)} / ${stats.divisor}): ${fmt(s.expenseShare)}`,
      `${cycle.rentMonth} Rent: ${fmt(s.rent)}`,
      s.carryOver !== 0 ? `Previous Carry-Over: ${fmt(s.carryOver)}` : null,
      s.extraCharges > 0 ? `Extra Charges: +${fmt(s.extraCharges)}` : null,
      s.totalCredits > 0 ? `Credits (Owner Owes): -${fmt(s.totalCredits)}` : null,
      `Total Payable: ${fmt(s.totalPayable)}`,
      `Total Paid: ${fmt(s.totalPaid)}`,
      statusLine,
    ]
      .filter(Boolean)
      .join('\n');

    copyToClipboard(text, 'Receipt text copied!');
  }

  function switchTab(tabName) {
    if (loginPending || session.role !== 'owner') return;
    activeTab = tabName;
    renderAll();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openResidentModal(residentId) {
    const cycle = getActiveCycle();
    const form = document.getElementById('resident-form');
    form.reset();
    if (residentId) {
      const r = state.residents.find((x) => x.id === residentId);
      if (!r) return;
      document.getElementById('resident-modal-title').textContent = 'Edit Resident';
      document.getElementById('res-id').value = r.id;
      document.getElementById('res-name').value = r.name;
      document.getElementById('res-room').value = r.room || '';
      document.getElementById('res-rent').value = r.monthlyRent;
      document.getElementById('res-pin').value = r.pin || '1111';
      document.getElementById('res-phone').value = r.phone || '';
      document.getElementById('res-carryover').value = (cycle.carryOvers && cycle.carryOvers[r.id]) || 0;
      document.getElementById('res-active').checked = r.active;
    } else {
      document.getElementById('resident-modal-title').textContent = 'Add Resident';
      document.getElementById('res-id').value = '';
      document.getElementById('res-pin').value = String(Math.floor(1000 + Math.random() * 9000));
      document.getElementById('res-carryover').value = 0;
      document.getElementById('res-active').checked = true;
    }
    ui.residentChoices(residentId ? state.residents.find((r) => r.id === residentId) : null);
    document.getElementById('modal-resident').classList.remove('hidden');
  }

  function suggestNextMonthNames(currentCycle) {
    const parts = (currentCycle.rentMonth || '').split(' ');
    const mIdx = MONTHS.indexOf(parts[0]);
    const yr = parseInt(parts[1], 10);
    if (mIdx >= 0 && !isNaN(yr)) {
      const nextIdx = (mIdx + 1) % 12;
      const nextYr = mIdx === 11 ? yr + 1 : yr;
      return { expMonth: currentCycle.rentMonth, rentMonth: `${MONTHS[nextIdx]} ${nextYr}` };
    }
    return { expMonth: 'Next Month', rentMonth: 'Following Month' };
  }

  // Event Listeners
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('cycle-select').addEventListener('change', (e) => {
    state.activeCycleId = e.target.value;
    saveState();
    renderAll();
  });

  document.getElementById('btn-switch-account').addEventListener('click', () => {
    openLoginModal(session.role === 'owner' ? 'resident' : 'owner', false);
  });

  document.getElementById('tab-login-resident').addEventListener('click', () => setLoginTab('resident'));
  document.getElementById('tab-login-owner').addEventListener('click', () => setLoginTab('owner'));

  document.getElementById('resident-login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const resId = document.getElementById('login-res-select').value;
    const pin = document.getElementById('login-res-pin').value.trim();
    const errEl = document.getElementById('login-res-error');
    const res = state.residents.find((r) => r.id === resId);
    if (!res) {
      errEl.textContent = 'Please select a valid resident.';
      errEl.classList.remove('hidden');
      return;
    }
    if (pin !== String(res.pin || '')) {
      errEl.textContent = 'Incorrect PIN. Please check with the homeowner.';
      errEl.classList.remove('hidden');
      return;
    }
    session = { role: 'resident', residentId: res.id };
    loginPending = false;
    activeTab = 'overview';
    document.getElementById('modal-login').classList.add('hidden');
    renderAll();
    showToast(`Logged in as ${res.name}`);
    reviews.refresh();
  });

  document.getElementById('owner-login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const pin = document.getElementById('login-owner-pin').value.trim();
    const errEl = document.getElementById('login-owner-error');
    if (pin !== String(state.settings.ownerPin || '1234')) {
      errEl.textContent = 'Incorrect Owner PIN.';
      errEl.classList.remove('hidden');
      return;
    }
    session = { role: 'owner', residentId: null };
    loginPending = false;
    activeTab = 'overview';
    document.getElementById('modal-login').classList.add('hidden');
    renderAll();
    showToast('Logged in as Homeowner');
    reviews.refresh();
  });

  // Resident Portal buttons
  document.getElementById('btn-rp-receipt').addEventListener('click', () => {
    if (session.residentId) openReceiptModal(session.residentId);
  });
  document.getElementById('btn-rp-refresh').addEventListener('click', () => {
    if (cloudConnected) {
      pullFromCloud(false);
    } else {
      renderAll();
      showToast('Up to date (Local Mode)', 'info');
    }
  });

  document.getElementById('btn-header-summary').addEventListener('click', generateHouseSummaryPDF);
  document.getElementById('btn-quick-add-expense').addEventListener('click', () => {
    switchTab('expenses');
    document.getElementById('exp-title').focus();
  });

  document.getElementById('btn-add-resident-tab').addEventListener('click', () => openResidentModal(null));

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).classList.add('hidden');
    });
  });

  document.getElementById('btn-confirm-cancel').addEventListener('click', () => {
    document.getElementById('modal-confirm').classList.add('hidden');
    confirmCallback = null;
  });
  document.getElementById('btn-confirm-ok').addEventListener('click', () => {
    document.getElementById('modal-confirm').classList.add('hidden');
    if (confirmCallback) confirmCallback();
    confirmCallback = null;
  });

  // Delegated clicks inside main content
  document.querySelector('main').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    if (loginPending || session.role !== 'owner') return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const cycle = getActiveCycle();

    if (action === 'open-add-resident') {
      openResidentModal(null);
    } else if (action === 'preview-as-resident') {
      session = { role: 'resident', residentId: id };
      renderAll();
      showToast('Viewing Resident Portal (click Switch / Log Out to return)', 'info');
      reviews.refresh();
    } else if (action === 'pay') {
      const stats = computeCycleStats(cycle);
      const s = stats.residentSummaries.find((x) => x.resident.id === id);
      if (!s) return;
      document.getElementById('pay-resident-id').value = id;
      document.getElementById('pay-date').value = todayISO();
      document.getElementById('pay-amount').value = s.remaining > 0 ? s.remaining : '';
      document.getElementById('pay-note').value = '';
      document.getElementById('pay-modal-resident-info').innerHTML =
        `<strong>${escapeHtml(s.resident.name)}</strong> • Total Bill: <strong>${fmt(s.totalPayable)}</strong> • Already Paid: <strong>${fmt(s.totalPaid)}</strong> • Remaining: <strong>${fmt(s.remaining)}</strong>`;
      document.getElementById('btn-fill-full-due').dataset.due = s.remaining > 0 ? s.remaining : 0;
      document.getElementById('modal-payment').classList.remove('hidden');
    } else if (action === 'adjust') {
      const res = state.residents.find((r) => r.id === id);
      if (!res) return;
      document.getElementById('adj-resident-id').value = id;
      document.getElementById('adj-modal-resident-name').textContent =
        `Resident: ${res.name}${res.room ? ' (' + res.room + ')' : ''}`;
      document.getElementById('adj-amount').value = '';
      document.getElementById('adj-reason').value = '';
      document.getElementById('adj-date').value = todayISO();
      document.getElementById('modal-adjustment').classList.remove('hidden');
    } else if (action === 'receipt') {
      openReceiptModal(id);
    } else if (action === 'edit-expense') {
      const exp = cycle.expenses.find((x) => x.id === id);
      if (!exp) return;
      document.getElementById('expense-form-title').textContent = 'Edit expense';
      document.getElementById('exp-edit-id').value = exp.id;
      document.getElementById('exp-title').value = exp.title;
      document.getElementById('exp-amount').value = exp.amount;
      document.getElementById('exp-category').value = exp.category;
      document.getElementById('exp-date').value = exp.date;
      document.getElementById('exp-paidby').value = exp.paidBy || 'owner';
      document.getElementById('exp-recurring').checked = Boolean(exp.recurring);
      document.getElementById('btn-cancel-exp-edit').classList.remove('hidden');
      document.getElementById('exp-title').focus();
    } else if (action === 'delete-expense') {
      openConfirm('Delete Expense', 'Remove this shared expense from the current cycle?', () => {
        cycle.expenses = cycle.expenses.filter((x) => x.id !== id);
        saveState();
        renderAll();
        showToast('Expense deleted');
      });
    } else if (action === 'edit-resident') {
      openResidentModal(id);
    } else if (action === 'delete-resident') {
      openConfirm(
        'Remove Resident',
        'Remove this resident from the house list? Past payment entries will remain in the ledger.',
        () => {
          state.residents = state.residents.filter((r) => r.id !== id);
          saveState();
          renderAll();
          showToast('Resident removed');
        },
      );
    } else if (action === 'delete-payment') {
      openConfirm(
        'Delete Payment',
        'Delete this payment entry? The resident balance will recalculate automatically.',
        () => {
          cycle.payments = cycle.payments.filter((p) => p.id !== id);
          saveState();
          renderAll();
          showToast('Payment deleted');
        },
      );
    } else if (action === 'delete-adjustment') {
      openConfirm('Delete Adjustment', 'Delete this IOU / adjustment entry?', () => {
        cycle.adjustments = cycle.adjustments.filter((a) => a.id !== id);
        saveState();
        renderAll();
        showToast('Adjustment deleted');
      });
    } else if (action === 'delete-category') {
      const cat = btn.dataset.cat;
      state.settings.categories = state.settings.categories.filter((c) => c !== cat);
      saveState();
      renderAll();
      showToast('Category removed');
    }
  });

  document.getElementById('btn-fill-full-due').addEventListener('click', (e) => {
    const due = Number(e.target.dataset.due) || 0;
    document.getElementById('pay-amount').value = due > 0 ? due : '';
  });

  // Forms
  document.getElementById('payment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cycle = getActiveCycle();
    const residentId = document.getElementById('pay-resident-id').value;
    const amount = parseFloat(document.getElementById('pay-amount').value);
    if (!residentId || isNaN(amount) || amount <= 0) return;

    cycle.payments.push({
      id: uid('pay'),
      residentId,
      amount,
      date: document.getElementById('pay-date').value || todayISO(),
      method: document.getElementById('pay-method').value,
      note: document.getElementById('pay-note').value.trim(),
    });
    saveState();
    document.getElementById('modal-payment').classList.add('hidden');
    renderAll();
    showToast(`Recorded payment of ${fmt(amount)}`);
  });

  document.getElementById('adjustment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cycle = getActiveCycle();
    const residentId = document.getElementById('adj-resident-id').value;
    const type = document.querySelector('input[name="adj-type"]:checked').value;
    const amount = parseFloat(document.getElementById('adj-amount').value);
    const reason = document.getElementById('adj-reason').value.trim();
    if (!residentId || isNaN(amount) || amount <= 0 || !reason) return;

    cycle.adjustments.push({
      id: uid('adj'),
      residentId,
      type,
      amount,
      date: document.getElementById('adj-date').value || todayISO(),
      reason,
    });
    saveState();
    document.getElementById('modal-adjustment').classList.add('hidden');
    renderAll();
    showToast(type === 'credit' ? `Added credit of ${fmt(amount)}` : `Added extra charge of ${fmt(amount)}`);
  });

  document.getElementById('expense-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cycle = getActiveCycle();
    const editId = document.getElementById('exp-edit-id').value;
    const title = document.getElementById('exp-title').value.trim();
    const amount = parseFloat(document.getElementById('exp-amount').value);
    if (!title || isNaN(amount) || amount <= 0) return;

    const payload = {
      id: editId || uid('exp'),
      title,
      amount,
      category: document.getElementById('exp-category').value,
      date: document.getElementById('exp-date').value || todayISO(),
      paidBy: document.getElementById('exp-paidby').value || 'owner',
      recurring: document.getElementById('exp-recurring').checked,
    };

    if (editId) {
      const idx = cycle.expenses.findIndex((x) => x.id === editId);
      if (idx >= 0) cycle.expenses[idx] = payload;
      showToast('Expense updated');
    } else {
      cycle.expenses.push(payload);
      showToast('Shared expense added');
    }
    resetExpenseForm();
    saveState();
    renderAll();
  });

  function resetExpenseForm() {
    document.getElementById('expense-form-title').textContent = 'Add expense';
    document.getElementById('exp-edit-id').value = '';
    document.getElementById('exp-title').value = '';
    document.getElementById('exp-amount').value = '';
    document.getElementById('exp-recurring').checked = false;
    document.getElementById('btn-cancel-exp-edit').classList.add('hidden');
  }

  document.getElementById('btn-cancel-exp-edit').addEventListener('click', resetExpenseForm);
  document
    .getElementById('exp-filter-cat')
    .addEventListener('change', () => renderExpenses(getActiveCycle(), computeCycleStats(getActiveCycle())));
  document
    .getElementById('ledger-filter-resident')
    .addEventListener('change', () =>
      renderResidentsAndLedger(getActiveCycle(), computeCycleStats(getActiveCycle())),
    );

  document.getElementById('resident-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const cycle = getActiveCycle();
    const id = document.getElementById('res-id').value;
    const name = document.getElementById('res-name').value.trim();
    const room = document.getElementById('res-room').value.trim();
    const monthlyRent = parseFloat(document.getElementById('res-rent').value) || 0;
    const pin = document.getElementById('res-pin').value.trim() || '1111';
    const phone = document.getElementById('res-phone').value.trim();
    const carryOver = parseFloat(document.getElementById('res-carryover').value) || 0;
    const active = document.getElementById('res-active').checked;
    const avatar = Number(document.querySelector('#resident-portraits input:checked').value);
    if (!name) return;

    if (!cycle.carryOvers) cycle.carryOvers = {};
    if (id) {
      const res = state.residents.find((r) => r.id === id);
      if (res) {
        res.name = name;
        res.room = room;
        res.monthlyRent = monthlyRent;
        res.pin = pin;
        res.phone = phone;
        res.active = active;
        res.avatar = avatar;
        cycle.carryOvers[id] = carryOver;
      }
      showToast('Resident updated');
    } else {
      const newId = uid('res');
      state.residents.push({ id: newId, name, room, monthlyRent, pin, phone, active, avatar });
      cycle.carryOvers[newId] = carryOver;
      showToast('Resident added');
    }

    saveState();
    document.getElementById('modal-resident').classList.add('hidden');
    renderAll();
  });

  document.getElementById('btn-open-new-cycle').addEventListener('click', () => {
    const current = getActiveCycle();
    const suggested = suggestNextMonthNames(current);
    document.getElementById('nc-exp-month').value = suggested.expMonth;
    document.getElementById('nc-rent-month').value = suggested.rentMonth;
    document.getElementById('modal-new-cycle').classList.remove('hidden');
  });

  document.getElementById('new-cycle-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const prevCycle = getActiveCycle();
    const prevStats = computeCycleStats(prevCycle);
    const expMonth = document.getElementById('nc-exp-month').value.trim();
    const rentMonth = document.getElementById('nc-rent-month').value.trim();
    const carry = document.getElementById('nc-carry-balance').checked;
    const copyRec = document.getElementById('nc-copy-recurring').checked;
    if (!expMonth || !rentMonth) return;

    const carryOvers = {};
    prevStats.residentSummaries.forEach((s) => {
      carryOvers[s.resident.id] = carry ? s.remaining : 0;
    });

    const expenses = copyRec
      ? prevCycle.expenses
          .filter((ex) => ex.recurring)
          .map((ex) => ({ ...ex, id: uid('exp'), date: todayISO() }))
      : [];

    const newCycle = {
      id: uid('cyc'),
      expenseMonth: expMonth,
      rentMonth: rentMonth,
      createdAt: todayISO(),
      expenses,
      carryOvers,
      adjustments: [],
      payments: [],
    };

    state.cycles.unshift(newCycle);
    state.activeCycleId = newCycle.id;
    saveState();
    document.getElementById('modal-new-cycle').classList.add('hidden');
    renderAll();
    showToast(`Started ${expMonth} → ${rentMonth} cycle`);
  });

  // Receipt Modal Buttons
  document.getElementById('btn-download-receipt-pdf').addEventListener('click', () => {
    if (currentReceiptResidentId) generateResidentPDF(currentReceiptResidentId);
  });
  document.getElementById('btn-print-receipt').addEventListener('click', () => window.print());
  document.getElementById('btn-copy-receipt-text').addEventListener('click', copyReceiptText);

  // Cloud Sync Form & Helpers
  document.getElementById('cloud-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('cloud-url').value.trim();
    const key = document.getElementById('cloud-key').value.trim();
    const houseCode = (
      document.getElementById('cloud-house-code').value.trim() || 'MY-HOUSE-01'
    ).toUpperCase();
    saveCloudConfig({ ...cloudConfig, supabaseUrl: url, supabaseAnonKey: key, houseCode });
    initSupabaseClient();
    if (cloudConnected) {
      // Connecting to an existing household must not replace it with this tab's data.
      if (await pullFromCloud(true)) return showToast('Connected and loaded household');
      const ok = await pushToCloud(false);
      if (ok) showToast(`Connected & synced house "${houseCode}"`);
    } else {
      showToast('Saved local mode (enter both URL and Anon Key to connect)', 'info');
    }
  });

  document.getElementById('btn-cloud-pull').addEventListener('click', () => {
    if (!cloudConnected) return showToast('Enter Supabase URL & Key first', 'info');
    pullFromCloud(false);
  });
  document.getElementById('btn-cloud-push').addEventListener('click', () => {
    if (!cloudConnected) return showToast('Enter Supabase URL & Key first', 'info');
    pushToCloud(false);
  });

  document.getElementById('btn-copy-sql').addEventListener('click', () => {
    const sql = [
      'create table if not exists homeledger_houses (',
      '  house_code text primary key,',
      '  data jsonb not null,',
      '  updated_at timestamptz default now()',
      ');',
      'alter table homeledger_houses enable row level security;',
      'create policy "Allow app read/write" on homeledger_houses for all using (true) with check (true);',
    ].join('\n');
    copyToClipboard(sql, 'Supabase SQL copied! Paste in Supabase SQL Editor.');
  });

  document.getElementById('btn-copy-cloud-snippet').addEventListener('click', () => {
    const url =
      document.getElementById('cloud-url').value.trim() || cloudConfig.supabaseUrl || 'YOUR_SUPABASE_URL';
    const key =
      document.getElementById('cloud-key').value.trim() ||
      cloudConfig.supabaseAnonKey ||
      'YOUR_SUPABASE_ANON_KEY';
    const code = (
      document.getElementById('cloud-house-code').value.trim() ||
      cloudConfig.houseCode ||
      'MY-HOUSE-01'
    ).toUpperCase();
    const snippet = [
      'window.HOMELEDGER_CLOUD_CONFIG = {',
      `  supabaseUrl: '${url}',`,
      `  supabaseAnonKey: '${key}',`,
      `  houseCode: '${code}',`,
      '  requireLoginOnStart: true',
      '};',
    ].join('\n');
    copyToClipboard(snippet, 'GitHub Pages config copied! Replace HOMELEDGER_CLOUD_CONFIG in index.html.');
  });

  // Settings Form
  document.getElementById('set-currency-preset').addEventListener('change', (e) => {
    document.getElementById('custom-currency-wrap').classList.toggle('hidden', e.target.value !== 'custom');
  });

  const bkashInput = document.getElementById('set-bkash');
  bkashInput.addEventListener('input', () => bkashInput.setCustomValidity(''));
  document.getElementById('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const recipient = localBkashNumber(bkashInput.value);
    if (bkashInput.value.trim() && !recipient) {
      bkashInput.setCustomValidity('Enter a Bangladesh mobile number starting with 01 or +8801.');
      bkashInput.reportValidity();
      return;
    }
    state.settings.bkashNumber = recipient;
    state.settings.houseName = document.getElementById('set-house-name').value.trim() || 'My Shared House';
    state.settings.address = document.getElementById('set-house-address').value.trim();
    state.settings.ownerName = document.getElementById('set-owner-name').value.trim() || 'Homeowner';
    state.settings.ownerPin = document.getElementById('set-owner-pin').value.trim() || '1234';
    state.settings.ownerPhone = document.getElementById('set-owner-phone').value.trim();
    state.settings.ownerInSplit = document.getElementById('set-owner-in-split').checked;

    const preset = document.getElementById('set-currency-preset').value;
    if (preset === 'custom') {
      state.settings.currencySymbol = document.getElementById('set-currency-sym').value.trim() || '$';
      state.settings.currencyCode = document.getElementById('set-currency-code').value.trim() || 'USD';
    } else {
      const [sym, code] = preset.split('|');
      state.settings.currencySymbol = sym;
      state.settings.currencyCode = code;
    }
    saveState();
    renderAll();
    showToast('Settings saved');
  });

  document.getElementById('category-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('new-category-input');
    const val = input.value.trim();
    if (!val) return;
    if (!state.settings.categories.includes(val)) {
      state.settings.categories.push(val);
      saveState();
      renderAll();
      showToast('Category added');
    }
    input.value = '';
  });

  // Backup Export / Import / CSV / Reset
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HomeLedger_Backup_${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON downloaded');
  });

  document.getElementById('input-import-json').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        if (!imported || !Array.isArray(imported.cycles) || !Array.isArray(imported.residents)) {
          throw new Error('Invalid format');
        }
        state = normalizeState(imported);
        saveState();
        renderAll();
        showToast('Backup restored successfully');
      } catch (err) {
        showToast('Invalid backup JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('btn-export-csv').addEventListener('click', () => {
    const cycle = getActiveCycle();
    const stats = computeCycleStats(cycle);
    const headers = [
      'Resident',
      'Room',
      'Expense Share',
      'Rent',
      'Carry Over',
      'Extra Charges',
      'Credits (Owner Owes)',
      'Total Payable',
      'Total Paid',
      'Remaining Balance',
      'They owe me',
      'I owe them',
    ];
    const rows = stats.residentSummaries.map((s) => [
      `"${(s.resident.name || '').replace(/"/g, '""')}"`,
      `"${(s.resident.room || '').replace(/"/g, '""')}"`,
      s.expenseShare.toFixed(2),
      s.rent.toFixed(2),
      s.carryOver.toFixed(2),
      s.extraCharges.toFixed(2),
      s.totalCredits.toFixed(2),
      s.totalPayable.toFixed(2),
      s.totalPaid.toFixed(2),
      s.remaining.toFixed(2),
      Math.max(0, s.remaining).toFixed(2),
      Math.max(0, -s.remaining).toFixed(2),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `HomeLedger_${cycle.expenseMonth.replace(/[^a-z0-9]/gi, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Cycle CSV exported');
  });

  document.getElementById('btn-reset-demo').addEventListener('click', () => {
    openConfirm('Load Sample Data', 'Replace current records with the 4-resident sample data?', () => {
      state = createSampleState();
      saveState();
      renderAll();
      showToast('Sample data loaded');
    });
  });

  document.getElementById('btn-start-blank').addEventListener('click', () => {
    openConfirm(
      'Clear All Records',
      'Erase all residents, expenses, and payment history to start from scratch?',
      () => {
        state = createBlankState();
        saveState();
        renderAll();
        showToast('Started fresh');
      },
    );
  });

  // Auto-refresh from cloud when returning to the tab/browser
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cloudConnected && !loginPending) {
      if (document.querySelector('dialog[open], .modal-backdrop:not(.hidden)')) return;
      pullFromCloud(true, true).then(() => reviews.refresh());
    }
  });

  // Boot
  const reviews = createPaymentReviews({
    state: () => state, session: () => loginPending ? null : session,
    cycle: getActiveCycle, stats: computeCycleStats, bkashNumber, fmt, todayISO, showToast,
    inbox: () => cloudConnected ? 'bkash_' + cloudConfig.houseCode : '',
    readRow, writeRow, pull: () => pullFromCloud(true, true),
    saveLocalInbox(reports) {
      if (cloudConnected || loginPending || session.role !== 'resident') throw Error('Please refresh your bill.');
      const next = { ...state, bkashInbox: reports };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      state = next;
    },
    async commit(next) {
      if (loginPending || session.role !== 'owner' || pendingWrites) throw Error('Wait for syncing to finish and retry.');
      revision++;
      if (cloudConnected) await saveHouse(next);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
      catch { if (!cloudConnected) throw Error('Could not save to this device.'); }
      state = next;
    },
    render: renderAll, escape: escapeHtml,
  });
  const ui = createHomeLedgerUI({
    reviews,
    bkashNumber,
    state: () => state,
    session: () => session,
    cycle: getActiveCycle,
    stats: computeCycleStats,
    fmt,
    refresh: renderAll,
    change: switchTab,
    summary: generateHouseSummaryPDF,
    saveAvatar(id, portrait) {
      if (loginPending || session.role !== 'owner') return;
      if (id === null) state.settings.ownerAvatar = portrait;
      else {
        const resident = state.residents.find((r) => r.id === id);
        if (!resident) return;
        resident.avatar = portrait;
      }
      saveState();
      renderAll();
      showToast('Avatar updated');
    },
  });

  drawIcons();
  if (!loginPending) document.documentElement.classList.remove('hl-login-wait');

  initSupabaseClient();
  renderAll();
  if (cloudConnected) {
    pullFromCloud(true).then(() => {
      if (cloudConfig.requireLoginOnStart) openLoginModal('resident', true);
    });
  } else if (cloudConfig.requireLoginOnStart) {
    openLoginModal('resident', true);
  }
})();
