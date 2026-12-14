// Offline demo engine shared by the three portfolio demos: language detection, reception state machine,
// knowledge-base retrieval and lead scoring. Pure functions, no network calls.
/* ---------- shared helpers ---------- */
const E = {};
E.esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
E.lang = t => /[\u0400-\u04FF]/.test(t) ? 'ru' : (/[ăâîșşțţ]/i.test(t) || /\b(bun[ăa]|vreau|programare|c[aâ]t|pre[țt]|unde|mul[țt]umesc|salut|m[ăa] doare|aveți|ave[tț]i|sunte[tț]i)\b/i.test(t)) ? 'ro' : 'en';
E.has = (t, words) => words.some(w => t.includes(w));
E.norm = t => t.toLowerCase().normalize('NFKC');

/* ---------- 1. WhatsApp receptionist ---------- */
const CLINIC = {
  name: 'Brightsmile Dental',
  address: '12 Harbour Street, 2nd floor',
  hours: { en: 'Mon–Fri 9:00–18:00, Sat 10:00–14:00, closed on Sunday', ru: 'Пн–Пт 9:00–18:00, Сб 10:00–14:00, в воскресенье выходной', ro: 'Lun–Vin 9:00–18:00, Sâm 10:00–14:00, duminică închis' },
  services: [
    { id: 'checkup', en: 'Check-up and consultation', ru: 'Осмотр и консультация', ro: 'Control și consultație', price: 40, min: 30, kw: ['check', 'consult', 'exam', 'осмотр', 'консульт', 'control', 'consulta'] },
    { id: 'cleaning', en: 'Professional cleaning', ru: 'Профессиональная чистка', ro: 'Igienizare profesională', price: 70, min: 45, kw: ['clean', 'hygien', 'scal', 'чистк', 'гигиен', 'igieniz', 'curățare', 'curatare'] },
    { id: 'whitening', en: 'Teeth whitening', ru: 'Отбеливание зубов', ro: 'Albire dentară', price: 220, min: 60, kw: ['whiten', 'bleach', 'отбел', 'albir'] },
    { id: 'filling', en: 'Filling', ru: 'Пломба', ro: 'Plombă', price: 90, min: 45, kw: ['filling', 'cavity', 'пломб', 'кариес', 'plomb', 'carie'] },
    { id: 'implant', en: 'Implant consultation', ru: 'Консультация по имплантам', ro: 'Consultație implant', price: 0, min: 30, kw: ['implant', 'имплант'] }
  ]
};
E.slots = (from = new Date()) => {
  const out = [], times = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'], sat = ['10:00', '11:30', '13:00'];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let n = 0;
  while (out.length < 18 && n < 14) {
    d.setDate(d.getDate() + 1); n++;
    const wd = d.getDay(); if (wd === 0) continue;
    (wd === 6 ? sat : times).forEach((t, i) => { if ((d.getDate() + i) % 3 !== 0) out.push({ date: new Date(d), time: t }); });
  }
  return out;
};
E.fmtSlot = (s, lang) => {
  const loc = { en: 'en-GB', ru: 'ru-RU', ro: 'ro-RO' }[lang];
  return s.date.toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + s.time;
};
const RT = {
  en: {
    hi: `Hi! I'm the virtual assistant of ${CLINIC.name}. I can tell you about prices and opening hours, or book you in. How can I help?`,
    hours: h => `We're open ${h}.`, addr: a => `We're at ${a}. There's free parking behind the building.`,
    prices: l => `Our prices:\n${l}\nWould you like to book?`, price1: (s, p) => p ? `${s} costs €${p}. Shall I find you a time?` : `${s} is free of charge. Shall I find you a time?`,
    askSvc: l => `Sure. Which treatment do you need? Reply with a number:\n${l}`,
    askSlot: (s, l) => `Here are the nearest free times for ${s}:\n${l}\nReply with a number, or tell me another day.`,
    askName: 'Great. What name should I put the booking under?',
    booked: (n, s, t) => `Done, ${n}! You're booked for ${s} on ${t}. I'll send you a reminder 24 hours and 2 hours before. Reply CANCEL any time to cancel.`,
    medical: `I'm sorry you're in pain. I can't give medical advice, but I can book you the first free emergency slot, or pass you to our staff right now. Which would you prefer?`,
    human: `Of course. I've passed your conversation to our front desk, and a team member will reply here shortly (Mon–Fri 9–18).`,
    cancel: 'Your booking has been cancelled. Would you like a new time?', noBooking: "I can't find an active booking for this number. Would you like to book?",
    fallback: `I'm not sure I understood. I can help with prices, opening hours, our address or booking an appointment. Or type "human" to talk to our staff.`,
    offScope: `I can only help with questions about ${CLINIC.name}: treatments, prices, hours and bookings.`,
    pick: 'Please reply with one of the numbers above.'
  },
  ru: {
    hi: `Здравствуйте! Я виртуальный ассистент клиники ${CLINIC.name}. Подскажу цены и часы работы или запишу на приём. Чем помочь?`,
    hours: h => `Мы работаем: ${h}.`, addr: a => `Наш адрес: ${a}. За зданием есть бесплатная парковка.`,
    prices: l => `Наши цены:\n${l}\nЗаписать вас?`, price1: (s, p) => p ? `${s} стоит €${p}. Подобрать время?` : `${s} — бесплатно. Подобрать время?`,
    askSvc: l => `Конечно. Какая услуга вам нужна? Ответьте номером:\n${l}`,
    askSlot: (s, l) => `Ближайшее свободное время на «${s}»:\n${l}\nОтветьте номером или напишите другой день.`,
    askName: 'Отлично. На какое имя оформить запись?',
    booked: (n, s, t) => `Готово, ${n}! Вы записаны: ${s}, ${t}. Напомню за 24 часа и за 2 часа. Чтобы отменить, напишите ОТМЕНА.`,
    medical: 'Сочувствую, что болит. Я не могу давать медицинские советы, но могу записать вас на ближайшее срочное время или сразу передать администратору. Как удобнее?',
    human: 'Конечно. Я передал ваш диалог администратору, вам ответят здесь в ближайшее время (Пн–Пт 9–18).',
    cancel: 'Запись отменена. Подобрать новое время?', noBooking: 'Не вижу активной записи на этот номер. Записать вас?',
    fallback: 'Кажется, я не понял. Могу подсказать цены, часы работы, адрес или записать на приём. Или напишите «человек», и подключится администратор.',
    offScope: `Я помогаю только по вопросам клиники ${CLINIC.name}: услуги, цены, часы работы и запись.`,
    pick: 'Пожалуйста, ответьте одним из номеров выше.'
  },
  ro: {
    hi: `Bună ziua! Sunt asistentul virtual al clinicii ${CLINIC.name}. Vă pot spune prețurile și programul sau vă pot face o programare. Cu ce vă ajut?`,
    hours: h => `Programul nostru: ${h}.`, addr: a => `Ne găsiți la ${a}. În spatele clădirii este parcare gratuită.`,
    prices: l => `Prețurile noastre:\n${l}\nDoriți o programare?`, price1: (s, p) => p ? `${s} costă €${p}. Vă caut o oră liberă?` : `${s} este gratuită. Vă caut o oră liberă?`,
    askSvc: l => `Sigur. De ce serviciu aveți nevoie? Răspundeți cu un număr:\n${l}`,
    askSlot: (s, l) => `Cele mai apropiate ore libere pentru „${s}”:\n${l}\nRăspundeți cu un număr sau scrieți altă zi.`,
    askName: 'Perfect. Pe ce nume fac programarea?',
    booked: (n, s, t) => `Gata, ${n}! Sunteți programat(ă): ${s}, ${t}. Vă trimit un memento cu 24 de ore și cu 2 ore înainte. Scrieți ANULARE pentru a anula.`,
    medical: 'Îmi pare rău că vă doare. Nu pot oferi sfaturi medicale, dar vă pot programa la prima oră liberă de urgență sau vă pot transfera imediat la recepție. Ce preferați?',
    human: 'Desigur. Am transmis conversația recepției, un coleg vă va răspunde aici în curând (Lun–Vin 9–18).',
    cancel: 'Programarea a fost anulată. Doriți o altă oră?', noBooking: 'Nu găsesc o programare activă pe acest număr. Doriți să vă programez?',
    fallback: 'Nu sunt sigur că am înțeles. Vă pot ajuta cu prețuri, program, adresă sau o programare. Sau scrieți „operator” pentru a vorbi cu recepția.',
    offScope: `Vă pot ajuta doar cu întrebări despre ${CLINIC.name}: servicii, prețuri, program și programări.`,
    pick: 'Vă rog să răspundeți cu unul dintre numerele de mai sus.'
  }
};
const KW = {
  greet: ['hello', ' hi ', 'hey', 'good morning', 'здравств', 'привет', 'добрый', 'bună', 'buna', 'salut'],
  price: ['price', 'cost', 'how much', 'fee', 'цен', 'сколько', 'стоимост', 'стоит', 'preț', 'pret', 'cât cost', 'cat cost', 'tarif'],
  hours: ['hour', 'open', 'close', 'saturday', 'sunday', 'weekend', 'часы', 'работает', 'работаете', 'суббот', 'воскрес', 'program', 'orar', 'deschis', 'sâmbătă', 'sambata'],
  addr: ['where', 'address', 'location', 'parking', 'get there', 'адрес', 'где', 'находит', 'парков', 'adres', 'unde', 'parcare'],
  book: ['book', 'appointment', 'reserve', 'schedule', 'slot', 'записат', 'запись', 'записа', 'приём', 'прием', 'programar', 'programez', 'rezerv'],
  human: ['human', 'person', 'staff', 'operator', 'receptionist', 'someone real', 'someone', 'manager', 'человек', 'администратор', 'оператор', 'живой', ' om ', 'recepți', 'recepti'],
  medical: ['pain', 'hurt', ' ache', 'toothache', 'bleed', 'swollen', 'swelling', 'antibiotic', 'medicine', 'painkiller', 'болит', 'боль', 'кров', 'опух', 'таблет', 'антибиот', 'doare', 'durere', 'sânger', 'sanger', 'umfl', 'medicament'],
  cancel: ['cancel', 'отмен', 'anul'],
  off: ['python', 'code', 'weather', 'bitcoin', 'joke', 'homework', 'погод', 'анекдот', 'код ', 'vreme', 'glum']
};
E.findSvc = t => CLINIC.services.find(s => E.has(t, s.kw));
E.svcList = lang => CLINIC.services.map((s, i) => `${i + 1}. ${s[lang]}${s.price ? ' — €' + s.price : ''}`).join('\n');
E.priceList = lang => CLINIC.services.map(s => `• ${s[lang]}: ${s.price ? '€' + s.price : (lang === 'ru' ? 'бесплатно' : lang === 'ro' ? 'gratuit' : 'free')}`).join('\n');

/* state: {stage, lang, svc, offered:[], booking} ; returns {reply, intent, steps:[...], events:{log, booking, handoff}} */
E.reception = (state, text, slots) => {
  const t = ' ' + E.norm(text) + ' ';
  const det = E.lang(text), sentence = (text.match(/[a-z]{2,}/gi) || []).length >= 3 && !['name', 'slot'].includes(state.stage);
  const lang = state.lang = det !== 'en' || !state.lang || sentence ? det : state.lang;
  const R = RT[lang], steps = ['Message received', `Language: ${lang.toUpperCase()}`];
  const out = (reply, intent, extra = {}) => ({ reply, intent, steps: steps.concat(extra.steps || []), events: extra.events || {} });
  const num = (t.match(/\b(\d{1,2})\b/) || [])[1];

  if (E.has(t, KW.medical)) { state.stage = 'idle'; return out(R.medical, 'medical', { steps: ['Guardrail: no medical advice', 'Flagged for staff'], events: { handoff: 'Patient reports pain' } }); }
  if (E.has(t, KW.human)) { state.stage = 'idle'; return out(R.human, 'handoff', { steps: ['Handoff to staff', 'Staff notified'], events: { handoff: 'Asked for a person' } }); }
  if (E.has(t, KW.cancel)) {
    if (state.booking) { const b = state.booking; state.booking = null; state.stage = 'idle'; return out(R.cancel, 'cancel', { steps: ['Calendar: event deleted', 'Log row updated'], events: { cancel: b } }); }
    return out(R.noBooking, 'cancel');
  }
  if (state.stage === 'svc') {
    const s = (num && CLINIC.services[num - 1]) || E.findSvc(t);
    if (!s) return out(R.pick + '\n' + E.svcList(lang), 'booking');
    state.svc = s; state.stage = 'slot'; state.offered = slots.slice(0, 3);
    return out(R.askSlot(s[lang], state.offered.map((x, i) => `${i + 1}. ${E.fmtSlot(x, lang)}`).join('\n')), 'booking', { steps: ['Settings sheet: service found', 'Calendar: free slots checked'] });
  }
  if (state.stage === 'slot') {
    let s = num && state.offered[num - 1];
    if (!s) { // another day requested
      const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].findIndex((d, i) => t.includes(d) || t.includes(['воскр', 'понед', 'вторн', 'сред', 'четв', 'пятн', 'суббот'][i]) || t.includes(['dumin', 'luni', 'marți', 'miercur', 'joi', 'vineri', 'sâmb'][i]));
      if (day >= 0) { state.offered = slots.filter(x => x.date.getDay() === day).slice(0, 3); if (state.offered.length) return out(R.askSlot(state.svc[lang], state.offered.map((x, i) => `${i + 1}. ${E.fmtSlot(x, lang)}`).join('\n')), 'booking', { steps: ['Calendar: free slots checked'] }); }
      return out(R.pick, 'booking');
    }
    state.slot = s; state.stage = 'name';
    return out(R.askName, 'booking', { steps: ['Slot held for 10 min'] });
  }
  if (state.stage === 'name') {
    const name = text.trim().replace(/^(my name is|i am|i'm|меня зовут|я|numele meu este|sunt)\s+/i, '').split(/\s+/).slice(0, 2).join(' ').replace(/[^\p{L} '-]/gu, '');
    if (!name) return out(R.askName, 'booking');
    const when = E.fmtSlot(state.slot, lang);
    state.booking = { name, svc: state.svc, slot: state.slot, when };
    slots.splice(slots.indexOf(state.slot), 1);
    state.stage = 'idle';
    return out(R.booked(name, state.svc[lang], when), 'booked', { steps: ['Calendar: event created', 'Sheet: booking logged', 'Reminders: −24h, −2h scheduled', 'Confirmation sent'], events: { booking: state.booking } });
  }
  if (E.has(t, KW.book)) {
    const s = E.findSvc(t);
    if (s) { state.svc = s; state.stage = 'slot'; state.offered = slots.slice(0, 3); return out(R.askSlot(s[lang], state.offered.map((x, i) => `${i + 1}. ${E.fmtSlot(x, lang)}`).join('\n')), 'booking', { steps: ['Settings sheet: service found', 'Calendar: free slots checked'] }); }
    state.stage = 'svc'; return out(R.askSvc(E.svcList(lang)), 'booking', { steps: ['Settings sheet: services loaded'] });
  }
  if (E.has(t, KW.price)) { const s = E.findSvc(t); return out(s ? R.price1(s[lang], s.price) : R.prices(E.priceList(lang)), 'price', { steps: ['Settings sheet: prices'] }); }
  if (E.has(t, KW.hours)) return out(R.hours(CLINIC.hours[lang]), 'hours', { steps: ['Settings sheet: hours'] });
  if (E.has(t, KW.addr)) return out(R.addr(CLINIC.address), 'address', { steps: ['Settings sheet: address'] });
  if (E.findSvc(t)) { const s = E.findSvc(t); return out(R.price1(s[lang], s.price), 'price', { steps: ['Settings sheet: prices'] }); }
  if (E.has(t, KW.off)) return out(R.offScope, 'off-topic', { steps: ['Guardrail: out of scope'] });
  if (E.has(t, KW.greet) || state.turns === undefined) { state.turns = 1; return out(R.hi, 'greeting'); }
  return out(R.fallback, 'unclear', { steps: ['Low confidence'] });
};

/* ---------- 2. Knowledge-base support bot ---------- */
const KB_DEFAULT = `## Shipping
We ship to the UK and all EU countries. Orders placed before 14:00 leave our warehouse the same working day. Delivery takes 1–2 working days in the UK and 3–5 working days to Germany, France and the rest of the EU. Shipping is free on orders over €100, otherwise it costs €9.90. Every parcel gets a tracking link by email.

## Returns
You can return any unused item within 30 days of delivery for a full refund. The item must be in its original packaging. For hygiene reasons, helmets, gloves and saddles that have been worn cannot be returned unless they are faulty. Start a return from the "My orders" page; return shipping is free in the UK and €6 from the EU. Refunds reach your card within 5 working days after we receive the item.

## Warranty
All bikes come with a 5-year warranty on the frame and 2 years on components such as brakes, gears and wheels. The warranty covers manufacturing defects, not wear and tear or crash damage. To make a claim, send photos of the problem and your order number to the support team.

## Frame size guide
Pick your frame by height. 155–165 cm: size S (frame 48–50 cm). 165–175 cm: size M (frame 52–54 cm). 175–185 cm: size L (frame 56–58 cm). Over 185 cm: size XL (frame 60 cm). If you are between two sizes, choose the smaller one for a sportier ride and the larger one for comfort.

## Payment
We accept Visa, Mastercard, PayPal, Apple Pay and Google Pay. You can also pay in 3 interest-free instalments with Klarna on orders over €300. Prices on the website include VAT.

## Servicing
Every new bike gets a free first service within 3 months of purchase. After that, a standard service costs €49 and a full service costs €99. Book a service in our Riverside workshop, open Tuesday to Saturday from 10:00 to 18:00.`;
const STOP = new Set('a an the and or of to in on for is are be can i you we my your our it this that do does with at from by how what when where which who will would should could me am has have was were there their they them if not no yes please hi hello about any get'.split(' '));
const SYN = { delivery: 'shipping', deliver: 'shipping', ship: 'shipping', post: 'shipping', parcel: 'shipping', refund: 'return', send: 'return', back: 'return', guarantee: 'warranty', broken: 'warranty', defect: 'warranty', size: 'frame', height: 'frame', tall: 'frame', cm: 'frame', pay: 'payment', card: 'payment', instalments: 'klarna', installments: 'klarna', repair: 'service', maintenance: 'service', tune: 'service', used: 'worn', germany: 'germany', helmet: 'helmets' };
E.tok = s => E.norm(s).replace(/[^a-z0-9\u00C0-\u024F ]/g, ' ').split(/\s+/).filter(w => w && !STOP.has(w)).map(w => SYN[w] || SYN[w.replace(/s$/, '')] || w.replace(/(ing|ed|es|s)$/, '') || w);
E.parseKB = kb => kb.split(/^##\s+/m).map(x => x.trim()).filter(Boolean).map(b => { const [title, ...rest] = b.split('\n'); const body = rest.join(' ').trim(); return { title: title.trim(), body, sents: body.split(/(?<=[.!?])\s+(?=[A-Z0-9"(])/).filter(Boolean) }; });
E.kbAnswer = (kb, q) => {
  const docs = E.parseKB(kb), qt = [...new Set(E.tok(q))];
  const OFF = ['python', 'script', 'code', 'weather', 'joke', 'poem', 'bitcoin', 'capital', 'president', 'essay', 'recipe', 'translate'];
  if (!qt.length) return { found: false, offTopic: false, answer: '', scored: [] };
  if (qt.some(w => OFF.some(o => w.startsWith(o)))) return { found: false, offTopic: true, answer: '', scored: [] };
  const N = docs.length, df = {};
  docs.forEach(d => new Set(E.tok(d.title + ' ' + d.body)).forEach(w => df[w] = (df[w] || 0) + 1));
  const scored = docs.map(d => {
    const tt = E.tok(d.title), bt = E.tok(d.body);
    let s = 0; qt.forEach(w => { const idf = Math.log(1 + N / (df[w] || N + 1)); if (tt.includes(w)) s += 2 * idf; if (bt.includes(w)) s += idf; });
    return { title: d.title, score: +s.toFixed(2), d };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0];
  if (!best || best.score < 1.2) return { found: false, offTopic: false, answer: '', scored };
  const nums = (q.match(/\d+/g) || []).map(Number);
  const inRange = s => [...s.matchAll(/(\d+)\s*[–-]\s*(\d+)/g)].some(m => nums.some(n => n >= +m[1] && n <= +m[2]));
  const sents = best.d.sents.map(s => { const st = E.tok(s); return { s: s.trim(), k: qt.filter(w => st.includes(w)).length + (inRange(s) ? 3 : 0) }; });
  const top = sents.filter(x => x.k > 0).sort((a, b) => b.k - a.k).slice(0, 2);
  const pick = (top.length ? top : sents.slice(0, 2)).map(x => x.s);
  const ordered = best.d.sents.map(s => s.trim()).filter(s => pick.includes(s));
  return { found: true, offTopic: false, answer: ordered.join(' '), source: best.title, scored };
};

/* ---------- 3. Lead triage ---------- */
const LEADS = [
  { ch: 'Web form', at: '08:12', from: 'web form', subj: 'Valuation request', body: 'Name: Priya Shah\nEmail: priya.shah@example.com\nPhone: +44 7700 900123\nMessage: We are relocating for work in February and need to sell our 3 bed semi in Northgate as soon as possible. Could someone come round for a valuation this week?' },
  { ch: 'Email', at: '09:40', from: 'tom.becker@example.net', subj: 'Flats in Riverside', body: 'Hi,\nI am looking to buy a 2 bed flat in Riverside, budget around £280k, mortgage in principle already agreed. Ideally I would like to move within the next 2 months. Could you send me what you have?\nThanks,\nTom Becker' },
  { ch: 'WhatsApp', at: '10:05', from: '+44 7700 900456', subj: 'WhatsApp message', body: 'hello, just browsing for now, maybe renting something next year. what areas do you cover?' },
  { ch: 'Email', at: '11:22', from: 'growth@seo-boost.example', subj: 'Rank #1 on Google guaranteed!!!', body: 'Dear Sir, we offer guaranteed SEO services and guest post backlinks for your website. Visit http://seo-boost.example for our crypto-friendly packages.' },
  { ch: 'Email', at: '12:47', from: 'l.moreau@example.org', subj: 'Rental for a family', body: 'Good afternoon, my name is Laura Moreau. We are a family of four looking to rent a house with a garden in Old Town from March, up to £1,600 a month. Viewings on Saturdays suit us best. Phone 07700 900789.\nKind regards, Laura' }
];
E.triage = (raw, meta = {}) => {
  const t = raw, low = E.norm(raw);
  const email = (t.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [meta.from && /@/.test(meta.from) ? meta.from : ''])[0] || '';
  const phone = ((t.match(/(\+?\d[\d ]{8,14}\d)/) || [meta.from && /^\+/.test(meta.from) ? meta.from : ''])[0] || '').trim();
  let name = (t.match(/(?:[Nn]ame is|I am|I'm|[Nn]ame:)\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?)/) || t.match(/(?:thanks|regards|cheers|best),?\s*\n?\s*([A-Z][a-z]+(?: [A-Z][a-z]+)?)/i) || [])[1] || '';
  const spam = /(seo services|backlink|guest post|crypto|guaranteed|rank #1|casino|loan offer)/i.test(t) || (/(http|www\.)/i.test(t) && /dear sir/i.test(t));
  const intent = spam ? 'spam' : /\b(sell|selling|valuation|value my)\b/.test(low) ? 'sell' : /\b(rent|renting|let|tenancy|lease)\b/.test(low) ? 'rent' : /\b(buy|buying|purchase|mortgage)\b/.test(low) ? 'buy' : 'enquiry';
  const beds = (low.match(/(\d)\s*-?\s*bed/) || [])[1];
  const ptype = (low.match(/\b(flat|apartment|house|semi|detached|terrace|bungalow|studio)\b/) || [])[1] || '';
  const area = (t.match(/\bin (Northgate|Riverside|Old Town|Harbourside|Westfield)\b/) || [])[1] || '';
  const bm = t.match(/(£|€|\$)\s?([\d,.]+)\s?(k|m)?(?:\s*(?:a|per)\s*month)?/i);
  const budget = bm ? bm[0].trim() : '';
  const urgent = /(asap|as soon as possible|urgent|this week|immediately|relocat)/i.test(t);
  const soon = /(within the next \d|next month|from (january|february|march|april|may|june)|in \d+ (weeks|months)|\d+ months)/i.test(t);
  const browsing = /(just browsing|just looking|next year|not sure yet|maybe)/i.test(t);
  const timeline = urgent ? 'Urgent' : soon ? '1–3 months' : browsing ? 'No rush' : 'Unknown';
  const why = []; let score = 0;
  if (!spam) {
    if (intent === 'sell') { score += 35; why.push('wants to sell (+35)'); }
    if (intent === 'buy') { score += 30; why.push('wants to buy (+30)'); }
    if (intent === 'rent') { score += 20; why.push('wants to rent (+20)'); }
    if (budget) { score += 15; why.push('budget given (+15)'); }
    if (/mortgage in principle|agreed|cash buyer|pre-approved/i.test(t)) { score += 10; why.push('finance ready (+10)'); }
    if (urgent) { score += 25; why.push('urgent (+25)'); } else if (soon) { score += 15; why.push('moving soon (+15)'); } else if (browsing) { score -= 10; why.push('just browsing (−10)'); }
    if (phone) { score += 10; why.push('phone given (+10)'); }
    if (beds || area) { score += 5; why.push('specific need (+5)'); }
  } else why.push('promotional / spam pattern');
  score = Math.max(0, Math.min(100, score));
  const label = spam ? 'Spam' : score >= 70 ? 'Hot' : score >= 40 ? 'Warm' : 'Cold';
  const first = name ? name.split(' ')[0] : '';
  const what = [beds && beds + '-bed', ptype, area && 'in ' + area].filter(Boolean).join(' ');
  const reply = spam ? '' : intent === 'sell'
    ? `Hi ${first || 'there'},\n\nThank you for getting in touch. We'd be glad to value your ${what || 'property'}. We have valuation slots on Wednesday at 10:00 and Thursday at 16:00 this week. Which suits you better?\n\nBest regards,\nHarbor & Hill Realty`
    : intent === 'buy'
    ? `Hi ${first || 'there'},\n\nThanks for your message. I've picked three homes that match what you described${what || budget ? ' (' + [what, budget && 'around ' + budget].filter(Boolean).join(', ') + ')' : ''} and attached the details. Would you like to view any of them this week?\n\nBest regards,\nHarbor & Hill Realty`
    : intent === 'rent'
    ? `Hi ${first || 'there'},\n\nThank you for your enquiry. We have a few rentals coming up that fit${what || budget ? ' (' + [what, budget && 'up to ' + budget].filter(Boolean).join(', ') + ')' : ' your search'}. Shall I book you a Saturday viewing?\n\nBest regards,\nHarbor & Hill Realty`
    : `Hi ${first || 'there'},\n\nThanks for reaching out. We cover Northgate, Riverside, Old Town and Harbourside. Whenever you're ready, tell me what you're looking for and I'll send matching homes.\n\nBest regards,\nHarbor & Hill Realty`;
  return { name: name || '—', email: email || '—', phone: phone || '—', intent, need: what || '—', budget: budget || '—', timeline, score, label, why, reply: reply.replace(/ {2,}/g, ' ') };
};
