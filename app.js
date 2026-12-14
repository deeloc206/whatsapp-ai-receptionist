// UI for this demo page.
{
const $ = s => document.querySelector(s), esc = E.esc;
const now = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
// Static demo: replies come from the built-in rules + retrieval engine (engine.js). In production the same flow runs in n8n with Claude.
let sample = null, live = false; const ask = async () => null;
/* ================= 1. WhatsApp receptionist ================= */
const W = { st: {}, slots: E.slots(), hist: [], log: [], cal: [], staff: [], rem: [] };
const wMsgs = $('#w-msgs');
const bubble = (who, text, meta = '') => {
  const d = document.createElement('div'); d.className = 'b ' + who;
  d.innerHTML = esc(text).replace(/\n/g, '<br>') + `<small>${now()}${who === 'me' ? ' ✓✓' : ''}${meta ? ' · ' + esc(meta) : ''}</small>`;
  wMsgs.appendChild(d); wMsgs.scrollTop = wMsgs.scrollHeight; return d;
};
const typing = () => { const d = document.createElement('div'); d.className = 'b bot typing'; d.textContent = 'typing…'; wMsgs.appendChild(d); wMsgs.scrollTop = wMsgs.scrollHeight; return d; };
const wPanel = () => {
  $('#w-log').innerHTML = W.log.slice(-6).reverse().map(r => `<tr><td>${esc(r.t)}</td><td>${esc(r.lang)}</td><td>${esc(r.intent)}</td><td>${esc(r.msg)}</td></tr>`).join('') || '<tr><td colspan="4" class="mute">No enquiries yet</td></tr>';
  $('#w-cal').innerHTML = W.cal.map(b => `<li><b>${esc(b.when)}</b> ${esc(b.svc)} · ${esc(b.name)}${b.cancelled ? ' <em>cancelled</em>' : ''}</li>`).join('') || '<li class="mute">No bookings yet</li>';
  $('#w-staff').innerHTML = W.staff.map(s => `<li><b>${esc(s.t)}</b> ${esc(s.why)}: “${esc(s.msg)}”</li>`).join('') || '<li class="mute">Nothing handed over</li>';
  $('#w-rem').innerHTML = W.rem.map(r => `<li>${esc(r)}</li>`).join('') || '<li class="mute">None scheduled</li>';
};
const wSteps = steps => { $('#w-steps').innerHTML = steps.map((s, i) => `<li style="animation-delay:${i * 90}ms">${esc(s)}</li>`).join(''); };
const wApply = (r, text) => {
  W.log.push({ t: now(), lang: (W.st.lang || 'en').toUpperCase(), intent: r.intent, msg: text.slice(0, 60) });
  const ev = r.events || {};
  if (ev.booking) { const b = ev.booking; W.cal.push({ when: b.when, svc: b.svc.en, name: b.name }); W.rem.push(`${b.name}: WhatsApp reminder 24 h before ${b.when}`, `${b.name}: WhatsApp reminder 2 h before ${b.when}`); }
  if (ev.cancel) { const c = W.cal.find(x => x.name === ev.cancel.name && !x.cancelled); if (c) c.cancelled = true; W.rem = W.rem.filter(x => !x.startsWith(ev.cancel.name + ':')); }
  if (ev.handoff) W.staff.push({ t: now(), why: ev.handoff, msg: text.slice(0, 80) });
  wSteps(r.steps); wPanel();
};
const wLive = async text => {
  const free = W.slots.slice(0, 9).map((s, i) => ({ id: i, when: E.fmtSlot(s, 'en') }));
  const prompt = `You are the WhatsApp receptionist of a dental clinic. Rules: reply in the patient's language, at most 3 short sentences; answer only from the settings; never give medical advice (offer the first free slot or a handoff to staff instead); hand over to staff when unsure or when asked for a person; to book you need a service, one of the free slots and the patient's name.
Settings: ${JSON.stringify({ name: CLINIC.name, address: CLINIC.address, hours: CLINIC.hours.en, services: CLINIC.services.map(s => ({ id: s.id, name: s.en, price_eur: s.price, minutes: s.min })) })}
Free slots: ${JSON.stringify(free)}
Conversation so far: ${JSON.stringify(W.hist.slice(-12))}
New patient message: ${JSON.stringify(text)}
Return only JSON: {"reply": string, "language": "two-letter code", "intent": "greeting|price|hours|address|booking|booked|handoff|medical|cancel|off-topic|unclear", "action": {"type": "none|book|handoff|cancel", "service_id": string or null, "slot_id": number or null, "name": string or null}}`;
  const v = await ask(prompt);
  if (!v || typeof v.reply !== 'string') return null;
  const a = v.action || {}, steps = ['Message received', `Language: ${String(v.language || '?').toUpperCase()}`, `Intent: ${v.intent}`, 'Claude reply generated'], events = {};
  W.st.lang = ['en', 'ru', 'ro'].includes(v.language) ? v.language : W.st.lang;
  if (a.type === 'book' && Number.isInteger(a.slot_id) && W.slots[a.slot_id] && a.name) {
    const slot = W.slots[a.slot_id], svc = CLINIC.services.find(s => s.id === a.service_id) || CLINIC.services[0];
    events.booking = { name: String(a.name).slice(0, 40), svc, slot, when: E.fmtSlot(slot, 'en') }; W.slots.splice(a.slot_id, 1);
    steps.push('Calendar: event created', 'Sheet: booking logged', 'Reminders: −24h, −2h scheduled');
  }
  if (a.type === 'handoff' || v.intent === 'medical') { events.handoff = v.intent === 'medical' ? 'Patient reports a medical issue' : 'Handoff requested'; steps.push('Handoff to staff'); }
  if (a.type === 'cancel') { const c = W.cal.find(x => !x.cancelled); if (c) { events.cancel = { name: c.name }; steps.push('Calendar: event deleted'); } }
  return { reply: v.reply, intent: v.intent || 'unclear', steps, events };
};
const wSend = async text => {
  text = text.trim(); if (!text) return;
  bubble('me', text); W.hist.push({ role: 'patient', text });
  const tp = typing();
  let r = null, meta = '';
  if (live && sample) { r = await wLive(text); meta = r ? 'Claude' : 'offline fallback'; }
  if (!r) { await new Promise(ok => setTimeout(ok, 450)); r = E.reception(W.st, text, W.slots); }
  tp.remove(); bubble('bot', r.reply, meta); W.hist.push({ role: 'assistant', text: r.reply }); wApply(r, text);
};
$('#w-form').addEventListener('submit', e => { e.preventDefault(); const i = $('#w-in'); wSend(i.value); i.value = ''; });
$('#w-chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) wSend(b.textContent); });
$('#w-reset').addEventListener('click', () => { Object.assign(W, { st: {}, slots: E.slots(), hist: [], log: [], cal: [], staff: [], rem: [] }); wMsgs.innerHTML = ''; wSteps([]); wPanel(); });
wPanel();

}