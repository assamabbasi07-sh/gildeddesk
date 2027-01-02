// Zoya, text and voice support. Answers come from /api/chat (RAG over this site); keyword matching is the offline fallback.
(() => {
  const WHATSAPP = 'https://wa.me/923250001276';

  // Keep in step with the plans and FAQ sections of the page.
  const TOPICS = [
    { chip: 'Prices', keys: ['price', 'pricing', 'cost', 'rate', 'rates', 'fee', 'plan', 'plans', 'package', 'membership', 'how much', 'kitna', 'kitne', 'qeemat'],
      answer: 'Starting rates (indicative, excluding taxes):\n• Day Pass: PKR 2,000 per person per day\n• Meeting Room: PKR 3,000 per hour\n• Hot Desk: PKR 22,000 per month\n• Dedicated Desk: PKR 32,000 per month\n• Private Office: PKR 45,000 per seat per month\nPlease confirm the final rate when you book.' },
    { keys: ['private office', 'private', 'suite', 'team'],
      answer: 'Private offices are lockable, quiet suites for solo executives and teams of about 2 to 12+. They start at PKR 45,000 per seat per month. Ask us about current sizes and availability.' },
    { keys: ['hot desk', 'dedicated', 'difference'],
      answer: 'Hot Desk (from PKR 22,000 a month): take any open seat each visit.\nDedicated Desk (from PKR 32,000 a month): the same desk is reserved for you.' },
    { chip: 'Day pass', keys: ['day pass', 'daypass', 'one day', 'single day'],
      answer: 'A Day Pass starts at PKR 2,000 per person per day, with no membership needed.' },
    { chip: 'Meeting room', keys: ['meeting', 'boardroom', 'conference'],
      answer: 'Meeting rooms seat about 6 to 14, start at PKR 3,000 per hour and can be booked by the hour or half day. Non-members are welcome.' },
    { chip: 'Amenities', keys: ['amenity', 'amenities', 'facility', 'facilities', 'wifi', 'wi-fi', 'internet', 'coffee', 'parking', 'power', 'backup', 'storage'],
      answer: 'Memberships include high-speed Wi-Fi, ergonomic workstations, lounges, coffee and refreshments, onsite support and parking. Ask us to confirm power backup and storage for your plan.' },
    { chip: 'Location', keys: ['where', 'location', 'address', 'map', 'directions', 'kahan', 'dha', 'raya'],
      answer: 'We are in Sector M, DHA Raya Phase 6, Lahore.', link: { text: 'See the map', href: '#location' } },
    { chip: 'Timings', keys: ['time', 'timing', 'timings', 'hours', 'open', 'close', 'saturday', 'sunday', '24/7'],
      answer: 'Please confirm current office hours and member access times with our team before you visit.' },
    { chip: 'Book a tour', keys: ['tour', 'visit', 'book', 'booking', 'trial', 'reserve'],
      answer: 'We would be glad to show you around. You can also ask for a 1-day trial, subject to availability. Message us to fix a time.' },
    { keys: ['contact', 'phone', 'number', 'call', 'email', 'human', 'agent', 'whatsapp'],
      answer: 'Call or WhatsApp +92 325 000 1276, or email info@glideddesk.com.' },
    { keys: ['hi', 'hello', 'hey', 'salam', 'assalam', 'aoa'],
      answer: 'Hello! Ask me about plans, meeting rooms, amenities, location or tours.' },
    { keys: ['thanks', 'thank you', 'shukriya'], answer: 'You are welcome!' }
  ];

  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const has = (text, key) => new RegExp('(^|[^a-z0-9])' + escape(key) + '($|[^a-z0-9])').test(text);
  const match = (question) => {
    const q = question.toLowerCase();
    let best = null, top = 0;
    for (const topic of TOPICS) {
      // longer, more specific phrases outweigh single words
      const score = topic.keys.reduce((n, k) => n + (has(q, k) ? k.split(' ').length ** 2 : 0), 0);
      if (score > top) { best = topic; top = score; }
    }
    return best;
  };

  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };

  const log = el('div', { className: 'gd-chat__log' });
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  // ---- Voice (Web Speech API). Recognition is missing in some browsers; text chat still works there. ----
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  let voiceOn = false, listener = null, turn = 0;
  const status = el('p', { className: 'gd-chat__status' });
  status.setAttribute('role', 'status');

  const spoken = (text) => text.replace(/PKR ([\d,]+)/g, '$1 rupees').replace(/24\/7/g, '24 7')
    .replace(/(\d)\s*to\s*(\d+)\+/g, '$1 to $2 or more').replace(/•\s*/g, '');

  const setVoice = (on, message = '') => {
    voiceOn = on;
    turn++;
    listener?.abort();
    listener = null;
    synth?.cancel();
    mic.setAttribute('aria-pressed', String(on));
    mic.textContent = on ? 'Stop voice' : 'Talk to Zoya';
    status.textContent = message;
  };

  const listen = () => {
    if (!voiceOn) return;
    const rec = new Recognition();
    const mine = ++turn;
    let heard = '', failed = '';
    rec.lang = 'en-IN';
    rec.onresult = (e) => { heard = e.results[0][0].transcript.trim(); };
    rec.onerror = (e) => { failed = e.error; };
    rec.onend = () => {
      if (mine !== turn) return;
      if (heard) return ask(heard);
      setVoice(false, failed === 'not-allowed' || failed === 'service-not-allowed'
        ? 'Microphone access is blocked. Allow it in your browser, or type your question.'
        : 'I did not catch that. Tap “Talk to Zoya” to try again.');
    };
    listener = rec;
    status.textContent = 'Listening…';
    rec.start();
  };

  // Speaks line by line (long utterances can stall in Chrome), then hands the turn back to the visitor.
  const speak = (text) => {
    if (!voiceOn) return;
    if (!synth) return listen();
    const mine = ++turn;
    synth.cancel();
    status.textContent = 'Zoya is speaking…';
    const voices = synth.getVoices().filter((v) => v.lang.startsWith('en'));
    const voice = voices.find((v) => /female|zira|samantha|heera|neerja/i.test(v.name)) || voices[0];
    const lines = spoken(text).split('\n').filter(Boolean);
    lines.forEach((line, i) => {
      const u = new SpeechSynthesisUtterance(line);
      u.lang = voice?.lang || 'en-US';
      if (voice) u.voice = voice;
      if (i === lines.length - 1) u.onend = u.onerror = () => { if (mine === turn) listen(); };
      synth.speak(u);
    });
  };

  const say = (text, who, link) => {
    const msg = el('div', { className: 'gd-chat__msg gd-chat__msg--' + who, textContent: text });
    if (link) msg.append(el('br'), link);
    log.append(msg);
    log.scrollTop = log.scrollHeight;
    if (who === 'bot') speak(text);
  };
  const whatsapp = (question) => el('a', {
    href: WHATSAPP + '?text=' + encodeURIComponent('Hi Glided Desk, ' + question),
    target: '_blank', rel: 'noopener', textContent: 'Continue on WhatsApp →'
  });

  const history = [];
  let latest = 0;
  const remote = async (question) => {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, history }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error('chat ' + res.status);
    return (await res.json()).answer;
  };

  const ask = async (question) => {
    turn++;
    listener?.abort();
    synth?.cancel();
    say(question, 'user');
    const mine = ++latest;
    status.textContent = 'Thinking…';
    let answer = '';
    try { answer = await remote(question); } catch { /* API unavailable: use the keyword answers below */ }
    if (mine !== latest) return; // a newer question replaced this one
    status.textContent = '';
    if (answer) {
      history.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
      history.splice(0, history.length - 6);
      return say(answer, 'bot', whatsapp(question));
    }
    const topic = match(question);
    if (!topic) return say('I do not have an answer for that. Our team can help you on WhatsApp.', 'bot', whatsapp(question));
    const link = topic.link ? el('a', { href: topic.link.href, textContent: topic.link.text + ' →' }) : whatsapp(question);
    say(topic.answer, 'bot', link);
  };

  const close = el('button', { type: 'button', className: 'gd-chat__close', textContent: '×' });
  close.setAttribute('aria-label', 'Close chat');
  const chips = el('div', { className: 'gd-chat__chips' },
    ...TOPICS.filter((t) => t.chip).map((t) => el('button', { type: 'button', textContent: t.chip, onclick: () => ask(t.chip) })));
  const input = el('input', { type: 'text', placeholder: 'Type your question', maxLength: 300, autocomplete: 'off' });
  input.setAttribute('aria-label', 'Your question');
  const form = el('form', { className: 'gd-chat__form' }, input, el('button', { type: 'submit', textContent: 'Send' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    ask(question);
  });

  const mic = el('button', { type: 'button', className: 'gd-chat__mic', textContent: 'Talk to Zoya' });
  mic.setAttribute('aria-pressed', 'false');
  mic.addEventListener('click', () => {
    if (voiceOn) return setVoice(false);
    setVoice(true);
    speak('Hi, I am Zoya. What would you like to know about Glided Desk?');
  });
  const voiceBar = el('div', { className: 'gd-chat__voice' }, mic, status);
  if (!Recognition) {
    mic.hidden = true;
    status.textContent = 'Voice is not supported in this browser. Please type your question.';
  }

  const panel = el('section', { className: 'gd-chat', id: 'gdChat', hidden: true },
    el('header', { className: 'gd-chat__head' },
      el('div', {}, el('strong', { textContent: 'Zoya' }), el('span', { textContent: 'Glided Desk automated assistant' })), close),
    log, voiceBar, chips, form);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Zoya, Glided Desk assistant');

  const launch = el('button', { type: 'button', className: 'gd-chat-launch', textContent: 'Talk to Zoya' });
  launch.setAttribute('aria-controls', 'gdChat');
  launch.setAttribute('aria-expanded', 'false');

  const toggle = (open) => {
    panel.hidden = !open;
    launch.setAttribute('aria-expanded', String(open));
    if (open && !log.childElementCount) say('Hi, I am Zoya. Ask me about plans, meeting rooms, amenities, location or tours.', 'bot');
    if (!open) setVoice(false);
    (open ? input : launch).focus();
  };
  launch.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });

  document.body.append(panel, launch);
})();
