'use strict';
// The inbox contains unverified reports only. Payment and decision are saved together in the ledger.
function createPaymentReviews(api) {
  const $ = s => document.querySelector(s);
  const dialog = $('#dialog'), bell = $('#btn-alerts'), banner = $('#review-alert'), feed = $('#transfer-status');
  const esc = api.escape, money = n => esc(api.fmt(n));
  const txnPattern = /^[A-Z0-9]{8,20}$/;
  let inbox = [], generation = 0, busy = false, failed = false;
  const owner = () => api.session()?.role === 'owner';
  const cycleOf = r => api.state().cycles.find(c => c.id === r.cycleId);
  const residentOf = r => api.state().residents.find(p => p.id === r.residentId);
  const decisions = () => api.state().cycles.flatMap(c => c.bkashReviews || []);
  const due = r => api.stats(cycleOf(r)).residentSummaries.find(s => s.resident.id === r.residentId)?.remaining;
  const validAmount = n => Number.isFinite(n) && n > 0 && Number.isSafeInteger(Math.round(n * 100)) && Math.round(n * 100) / 100 === n;
  function valid(r) {
    return r && typeof r.id === 'string' && /^[a-f0-9-]{36}$/.test(r.id) &&
      typeof r.trx === 'string' && txnPattern.test(r.trx) && validAmount(r.amount) &&
      typeof r.residentId === 'string' && typeof r.cycleId === 'string' &&
      typeof r.sent === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.sent);
  }
  function pending(items = inbox) {
    const done = new Set(decisions().map(r => r.id));
    return items.filter(r => valid(r) && cycleOf(r) && residentOf(r) && !done.has(r.id));
  }
  function recorded(trx) {
    return api.state().cycles.some(c => c.payments.some(p => p.trx === trx ||
      (p.method === 'bKash' && String(p.note || '').toUpperCase().split(/[^A-Z0-9]+/).includes(trx))));
  }

  async function load() {
    if (!api.inbox()) return { items: api.state().bkashInbox || [], version: null };
    const row = await api.readRow(api.inbox());
    if (row && !Array.isArray(row.data?.reports)) throw Error('Unable to read the payment inbox.');
    return { items: row?.data.reports || [], version: row?.updated_at ?? null };
  }
  async function refresh() {
    if (!api.session() || busy) return;
    const token = ++generation;
    try {
      const { items } = await load();
      if (token !== generation) return;
      if (!failed && JSON.stringify(inbox) === JSON.stringify(items)) return;
      inbox = items;
      failed = false;
    } catch {
      if (token !== generation) return;
      if (failed) return;
      failed = true;
    }
    render();
  }

  function menu() {
    const count = pending().length;
    return `<button type="button" class="menu-item" data-act="review-payments">bKash submissions <span class="badge ${count ? 'partial' : ''}">${count}</span></button><hr>`;
  }
  function render() {
    const list = pending(), count = list.length;
    const label = count + ' bKash payment' + (count === 1 ? '' : 's') + ' to review';
    const main = owner() && document.body.dataset.tab === 'overview';
    bell.classList.toggle('has-reports', owner() && count > 0);
    bell.dataset.reports = count > 9 ? '9+' : String(count);
    bell.setAttribute('aria-label', count && owner() ? label + ' and outstanding bills' : 'Outstanding bills');
    banner.hidden = !main || (!count && !failed);
    banner.innerHTML = banner.hidden ? '' : `<div class="review-notice panel">
      <div><strong>${count ? label : 'Payment inbox unavailable'}</strong>
      <small>${failed ? 'Check your connection and retry.' : 'Check each transfer in bKash before approving.'}</small></div>
      <button class="btn small primary" data-act="review-payments">${count ? 'Review' : 'Retry'}</button></div>`;
    const mine = r => r.residentId === api.session()?.residentId && r.cycleId === api.cycle().id;
    const waiting = list.filter(mine);
    const latest = (api.cycle().bkashReviews || []).filter(mine).at(-1);
    const show = !owner() && api.session() && (waiting.length || latest || failed);
    feed.hidden = !show;
    feed.innerHTML = '';
    if (!show) return;
    const notices = waiting.map(r => [r, 'Pending review', 'Your balance stays the same until approval.']);
    if (latest) {
      const approved = latest.status === 'approved';
      const removed = approved && !api.cycle().payments.some(p => p.reportId === latest.id);
      notices.push([latest, removed ? 'Payment removed' : approved ? 'Approved' : 'Rejected',
        removed ? 'Contact the owner for details.' : approved ? 'Your receipt has been updated.' : latest.reason || 'Check the details with the owner before resubmitting.']);
    }
    feed.innerHTML = notices.map(([r, status, note]) => `<div class="review-notice panel">
      <div><strong>bKash · ${money(r.amount)}</strong>
      <small>TrxID ${esc(r.trx)} · ${esc(r.sent)}</small><small>${esc(note)}</small></div>
      <span class="badge ${status === 'Approved' ? 'paid' : status === 'Pending review' ? 'partial' : 'unpaid'}">${status}</span>
    </div>`).join('') + (failed ? '<p>Could not check pending payments. Refresh to retry.</p>' : '');
  }

  function sheet(title, body) {
    dialog.innerHTML = `<section class="bill-inner review-sheet">
      <div class="dialog-head"><h2 id="bill-heading">${title}</h2>
      <button class="mini" type="button" data-act="dismiss" aria-label="Close">×</button></div>
      ${body}<p role="alert"></p></section>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  async function run(task) {
    if (busy) return;
    busy = true;
    generation++;
    const sheet = dialog.firstElementChild;
    const buttons = sheet.querySelectorAll('button:not(:disabled)');
    const error = sheet.querySelector('[role=alert]');
    error.textContent = '';
    buttons.forEach(b => b.disabled = true);
    sheet.setAttribute('aria-busy','true');
    try {
      await task();
    } catch (e) {
      error.textContent = e.message;
    } finally {
      busy = false;
      buttons.forEach(b => b.disabled = false);
      sheet.removeAttribute('aria-busy');
    }
  }
  dialog.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  dialog.addEventListener('click', e => { if (busy) e.stopImmediatePropagation(); }, true);

  function report() {
    const session = api.session(), cycle = api.cycle();
    if (session?.role !== 'resident' || !api.bkashNumber()) return;
    const target = { residentId: session.residentId, cycleId: cycle.id };
    const remaining = due(target);
    if (!(remaining > 0)) return;
    sheet('Submit bKash payment', `<p>${esc(cycle.rentMonth)} rent + ${esc(cycle.expenseMonth)} expenses</p>
      <form id="report-form">
        <label>Transaction ID (TrxID)
          <input name="trx" required minlength="8" maxlength="20" placeholder="From your bKash receipt" autocomplete="off" autocapitalize="characters" spellcheck="false">
        </label>
        <label>Amount sent (৳)
          <input name="amount" type="number" required min="0.01" step="0.01" inputmode="decimal" max="${remaining}" value="${remaining}">
        </label>
        <small>Only submit after sending money. Never enter a PIN or OTP. The owner will verify the transfer in bKash.</small>
        <button type="submit" class="btn primary">Submit for review</button>
      </form>`);
    const form = $('#report-form');
    form.elements.trx.focus();
    form.onsubmit = e => {
      e.preventDefault();
      run(async () => {
        const trx = form.elements.trx.value.trim().toUpperCase();
        const amount = form.elements.amount.valueAsNumber;
        if (!txnPattern.test(trx)) throw Error('Use 8–20 letters or digits from your bKash transaction ID.');
        if (!validAmount(amount) || amount > remaining) throw Error('Check the amount against the balance due.');
        const item = { ...target, id: crypto.randomUUID(), amount, trx, sent: api.todayISO() };
        for (let i = 0; i < 3; i++) {
          const { items, version } = await load();
          if (api.session() !== session || api.cycle() !== cycle) throw Error('Reopen your bill and try again.');
          const list = pending(items);
          if (recorded(trx) || list.some(r => r.trx === trx)) throw Error('This transaction ID was already submitted or recorded.');
          const reserved = list.filter(r => r.residentId === item.residentId && r.cycleId === item.cycleId)
            .reduce((sum, r) => sum + Math.round(r.amount * 100), 0);
          if (Math.round(amount * 100) + reserved > Math.round(remaining * 100))
            throw Error('Your pending submissions already cover part or all of this balance.');
          const reports = [...items, item];
          if (api.inbox()) {
            if (!await api.writeRow(api.inbox(), { reports }, version)) continue;
          } else {
            api.saveLocalInbox(reports);
          }
          inbox = reports;
          failed = false;
          dialog.close();
          render();
          api.showToast('Payment submitted for review');
          return;
        }
        throw Error('The inbox changed. Please retry.');
      });
    };
  }

  async function open() {
    if (!owner() || busy) return;
    sheet('bKash submissions', '<p>Checking payments…</p>');
    const current = dialog.firstElementChild;
    await refresh();
    if (!dialog.open || dialog.firstElementChild !== current || !owner()) return;
    const list = pending();
    const recent = decisions().sort((a,b) => b.reviewedAt.localeCompare(a.reviewedAt)).slice(0,6);
    const row = (r, index, review) => `<${review ? 'button type="button"' : 'div'} class="report-row" ${review ? `data-review="${index}"` : ''}>
      <span><strong>${esc(residentOf(r)?.name || 'Former resident')}</strong>
      <small>${esc(cycleOf(r)?.expenseMonth)} · ${esc(r.trx)}</small></span>
      <span><strong>${money(r.amount)}</strong><small>${review ? 'Review ›' : r.status === 'approved' ? 'Approved' : 'Rejected'}</small></span>
    </${review ? 'button' : 'div'}>`;
    sheet('bKash submissions', `${failed ? '<p>Unable to load payments. Close and retry.</p>' :
      list.length ? `<p>${list.length} pending · All billing months</p>${list.map((r,i) => row(r,i,true)).join('')}` :
      '<p>No payments waiting for review.</p>'}
      ${recent.length ? '<h3>Recently reviewed</h3>' + recent.map((r,i) => row(r,i,false)).join('') : ''}`);
    dialog.querySelectorAll('[data-review]').forEach(button => button.onclick = () => review(list[button.dataset.review]));
  }

  function review(item) {
    if (!owner() || busy) return;
    const cycle = cycleOf(item);
    const remaining = due(item);
    const block = recorded(item.trx) ? 'This transaction is already recorded.' :
      api.state().settings.currencyCode !== 'BDT' ? 'Review payments in BDT.' :
      item.amount > remaining ? 'This amount exceeds the current balance. Check for another payment.' : '';
    sheet('Review payment', `<p>${esc(residentOf(item).name)} · ${esc(cycle.rentMonth)} rent + ${esc(cycle.expenseMonth)} expenses</p>
      <div class="review-facts">
        <div>Amount sent<strong>${money(item.amount)}</strong></div>
        <div>TrxID<strong>${esc(item.trx)}</strong></div>
        <div>Submitted<strong>${esc(item.sent)}</strong></div>
        <div>Balance due<strong>${money(remaining)}</strong></div>
      </div>
      <p>${block || 'Match the transaction ID and amount in your bKash history. Approving records the payment on this bill.'}</p>
      <label>Reason if rejected (optional)<input id="reject-note" maxlength="140" placeholder="Visible to the resident"></label>
      <div class="review-buttons">
        <button class="btn" id="reject-payment">Reject</button>
        <button class="btn primary" id="approve-payment" ${block ? 'disabled' : ''}>Approve</button>
      </div>`);
    const decide = approved => run(async () => {
      if (!owner() || (approved && block)) throw Error('Refresh and check the bill.');
      const {items} = await load();
      const found = pending(items).find(r => r.id === item.id);
      if (!found || ['trx','amount','residentId','cycleId','sent'].some(k => found[k] !== item[k]) ||
          cycleOf(item) !== cycle || !owner() || (approved && (recorded(item.trx) || item.amount > due(item))))
        throw Error('This submission changed. Refresh and check the bill.');
      const next = structuredClone(api.state());
      const bill = next.cycles.find(c => c.id === item.cycleId);
      const {id, trx, amount, residentId, cycleId, sent} = item;
      (bill.bkashReviews ||= []).push({ id, trx, amount, residentId, cycleId, sent,
        reviewedAt: new Date().toISOString(), status: approved ? 'approved' : 'rejected',
        reason: approved ? '' : $('#reject-note').value.trim().slice(0,140) });
      if (approved) bill.payments.push({
        id: 'pay_' + id, reportId: id, residentId, amount, date: sent, method: 'bKash', trx, note: 'TrxID ' + trx
      });
      await api.commit(next);
      inbox = items;
      dialog.close();
      api.render();
      api.showToast(approved ? 'Payment approved and recorded' : 'Payment rejected');
    });
    $('#reject-payment').onclick = () => decide(false);
    $('#approve-payment').onclick = () => decide(true);
  }

  setInterval(async () => {
    if (document.hidden || !api.session() || !api.inbox() || busy || document.querySelector('dialog[open], .modal-backdrop:not(.hidden)')) return;
    if (owner() || failed) await refresh();
    if (!owner() && pending().some(r => r.residentId === api.session()?.residentId)) await api.pull();
  }, 20000);
  return { menu, refresh, report, render, open, busy: () => busy,
    reset() { generation++; inbox = []; failed = false; } };
}
