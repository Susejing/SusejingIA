// SusejingIA 0.1.4 — asistente de chat con IA para Kino
// Motores: Kilo (IA de Kino) o tu propia llave de Mistral, Groq u OpenRouter.
// La llave la guarda cada usuario en su aparato; nunca va incluida en el plugin.

var VERSION = '0.1.3';

// ── Proveedores (API estilo OpenAI) ──────────────────────────────────────────
var PROVIDERS = {
  mistral: {
    label: 'Mistral',
    labelEn: 'Mistral',
    url: 'https://api.mistral.ai/v1/chat/completions',
    model: 'mistral-small-latest',
    keyHint: 'Pega tu llave de Mistral (consíguela en console.mistral.ai) y toca la palomita.'
  },
  groq: {
    label: 'Groq',
    labelEn: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'llama-3.3-70b-versatile',
    keyHint: 'Pega tu llave de Groq (consíguela en console.groq.com) y toca la palomita.'
  },
  openrouter: {
    label: 'OpenRouter',
    labelEn: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    keyHint: 'Pega tu llave de OpenRouter (openrouter.ai) y toca la palomita.'
  }
};
var PROV_KEYS = ['mistral', 'groq', 'openrouter'];
var KILO = 'kilo';

// ── Guardado ─────────────────────────────────────────────────────────────────
var K_MOTOR = 'sia:motor';
var K_CONV = 'sia:conv';
var keyOf = (p) => 'sia:key:' + p;
var modelKeyOf = (p) => 'sia:model:' + p;

var getStr = (k) => {
  try { const v = kino.storage.get(k); return typeof v === 'string' ? v : ''; } catch (e) { return ''; }
};
var setStr = (k, v) => { try { kino.storage.set(k, v); } catch (e) {} };

function loadConv() {
  try {
    const raw = kino.storage.get(K_CONV);
    const o = raw ? JSON.parse(raw) : null;
    if (o && Array.isArray(o.messages)) return o;
  } catch (e) {}
  return { messages: [] };
}
function saveConv(c) { setStr(K_CONV, JSON.stringify(c)); }

// ── Motor Kilo (IA de Kino) ──────────────────────────────────────────────────
var PAUSE_KEY = 'sia:kiloPause';
function kiloReady() {
  if (!kino.ai || typeof kino.ai.ask !== 'function' || kino.ai.tools !== true) return false;
  const until = +kino.storage.get(PAUSE_KEY) || 0;
  return Date.now() >= until;
}
function within(p, ms) {
  // v0.1.4 — setTimeout NO corre en el sandbox de Kino (regla de oficio:
  // solo kino.sleep). La carrera vieja quedaba colgada para siempre si
  // Kilo no respondía, y quien la llamaba (MangaTrack) se quedaba en
  // «Pidiendo recomendaciones…» eterno.
  return Promise.race([
    Promise.resolve(p),
    kino.sleep(ms).then(function () { return null; })
  ]);
}
async function kiloAsk(req, ms) {
  if (!kiloReady()) return null;
  let r = null;
  try { r = await within(kino.ai.ask(req), ms || 30000); } catch (e) { return null; }
  if (r && r.ok === true) return r;
  if (r && r.error === 'rate_limited') {
    try { kino.storage.set(PAUSE_KEY, String(Date.now() + 11 * 60 * 1000)); } catch (e) {}
  }
  return null;
}

// ── Llamada a proveedores ────────────────────────────────────────────────────
var fail = (code, msg) => typeof kino.error === 'function'
  ? kino.error(code, msg)
  : Object.assign(new Error(msg), { code });

async function providerAsk(prov, messages, temperature) {
  const p = PROVIDERS[prov];
  const key = getStr(keyOf(prov));
  if (!p || !key) return null;
  const body = {
    model: getStr(modelKeyOf(prov)) || p.model,
    messages,
    temperature: typeof temperature === 'number' ? temperature : 0.7
  };
  let res = null;
  try {
    res = await kino.fetch(p.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + key
      },
      body: JSON.stringify(body)
    });
  } catch (e) {
    throw fail('network', 'No pude conectar con ' + p.label + ': ' + String(e && e.message || e));
  }
  if (!res) throw fail('network', p.label + ' no respondió.');
  const status = res.status || res.code || 0;
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (!res.ok || (status && status >= 400) || !data) {
    const msg = data && data.error && (data.error.message || data.error) || ('HTTP ' + status);
    throw fail(status === 401 || status === 403 ? 'badKey' : 'provider', p.label + ': ' + msg);
  }
  const txt = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (typeof txt !== 'string' || !txt.trim()) throw fail('empty', p.label + ' devolvió una respuesta vacía.');
  return { text: txt.trim(), model: body.model };
}

// ── Responder (con respaldo automático) ──────────────────────────────────────
var SYS = 'Eres SusejingIA, el asistente de Susejing dentro de la app Kino. Responde claro, breve y en el idioma del usuario.';

function historyOf(conv, n) {
  return (conv.messages || []).slice(-(n || 10)).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', text: m.text }));
}

function motorOf() {
  const m = getStr(K_MOTOR);
  return m || 'auto';
}

async function responder(pregunta) {
  const motor = motorOf();
  const hist = loadConv();
  const history = historyOf(hist).slice(0, -1);

  async function viaKilo() {
    const r = await kiloAsk({ prompt: pregunta, system: SYS, history });
    return r && r.text ? { text: r.text, model: 'Kilo (IA de Kino)' } : null;
  }
  async function viaProv(p) {
    const msgs = [{ role: 'system', content: SYS }].concat(history.map((h) => ({ role: h.role, content: h.text })), [{ role: 'user', content: pregunta }]);
    const r = await providerAsk(p, msgs);
    return r ? { text: r.text, model: PROVIDERS[p].label + ' · ' + r.model } : null;
  }

  if (motor === KILO) {
    const r = await viaKilo();
    if (r) return r;
    throw fail('unavailable', 'La IA de Kino (Kilo) no está disponible ahora. Prueba en unos minutos o configura una llave en Ajustes.');
  }
  if (motor === 'auto') {
    for (let i = 0; i < PROV_KEYS.length; i++) {
      const p = PROV_KEYS[i];
      if (getStr(keyOf(p))) {
        try {
          const r = await viaProv(p);
          if (r) return r;
        } catch (e) {}
      }
    }
    const k = await viaKilo();
    if (k) return k;
    throw fail('unavailable', 'Sin motor disponible: pega una llave (Mistral, Groq u OpenRouter) en Ajustes ▸ SusejingIA, o espera si Kilo está saturado.');
  }
  // motor = proveedor concreto
  try {
    const r = await viaProv(motor);
    if (r) return r;
  } catch (e) {
    const k = await viaKilo();
    if (k) return { text: k.text + '\n\n(Respuesto con Kilo: ' + PROVIDERS[motor].label + ' falló)', model: k.model };
    throw e;
  }
  const k2 = await viaKilo();
  if (k2) return k2;
  throw fail('unavailable', 'No hay llave configurada para ' + PROVIDERS[motor].label + '. Ve a Ajustes ▸ SusejingIA.');
}

// ── UI ───────────────────────────────────────────────────────────────────────
var twin = (es, en) => ({ text: es, textEn: en });
var SEND = { event: 'send', ui: [{ show: 'typing' }], timeoutMs: 60000 };

function group(key, es, en, children) {
  return {
    type: 'Column', key: key, children: [
      { type: 'Text', key: key + '-h', style: 'h3', bold: true, padding: { x: 4, y: 8 }, ...twin(es, en) }
    ].concat(children)
  };
}

function bubble(m, i) {
  const mine = m.role === 'user';
  return {
    type: 'Row', key: 'row-' + i, justify: mine ? 'end' : 'start', padding: { x: 12, y: 4 },
    children: [{
      type: 'Card', key: 'bub-' + i,
      children: [{
        type: 'Column', key: 'bubc-' + i, padding: { x: 12, y: 8 }, children: [
          { type: 'Text', key: 'bt-' + i, ...twin(m.text, m.text) },
          m.model ? { type: 'Text', key: 'bm-' + i, style: 'caption', color: 'muted', ...twin(m.model, m.model) } : null
        ].filter(Boolean)
      }]
    }]
  };
}

function chatView(state, ctx) {
  const conv = loadConv();
  const msgs = conv.messages || [];
  const children = [];
  if (!msgs.length) {
    children.push({
      type: 'Column', key: 'empty', padding: { x: 24, y: 40 }, children: [
        { type: 'Text', key: 'empty-h', style: 'h3', bold: true, ...twin('SusejingIA', 'SusejingIA') },
        { type: 'Text', key: 'empty-t', color: 'muted', padding: { y: 8 }, ...twin(
          'Tu asistente de IA. Motor actual: ' + (motorOf() === 'auto' ? 'Automático' : motorOf()) + '. Toca el botón de abajo para configurar tus llaves y tu motor.',
          'Your AI assistant. Current engine: ' + (motorOf() === 'auto' ? 'Automatic' : motorOf()) + '. Tap the button below to set your keys and engine.'
        ) },
        { type: 'ElevatedButton', key: 'empty-go', labelText: 'Configurar llaves y motor', labelTextEn: 'Set keys and engine', onPressed: { event: 'tab', arg: 'ajustes' } }
      ]
    });
  } else {
    children.push({
      type: 'Card', key: 'cfg-go', flush: true,
      onTap: { event: 'tab', arg: 'ajustes' },
      children: [{
        type: 'Row', key: 'cfg-go-r', padding: { x: 12, y: 10 }, gap: 8,
        children: [
          { type: 'Icon', name: 'settings', color: 'muted' },
          { type: 'Text', text: 'Configurar llaves y motor', textEn: 'Set keys and engine', style: 'caption', color: 'muted' }
        ]
      }]
    });
  }
  msgs.forEach((m, i) => children.push(bubble(m, i)));
  return {
    type: 'Column', key: 'chat-col', children: [
      { type: 'ListView', key: 'msgs', flex: 1, stickToBottom: true, items: children },
      {
        type: 'Form', key: 'input-form', onSubmitted: 'send', padding: { x: 8, y: 8 }, children: [
          { type: 'Row', key: 'input-row', gap: 8, crossAxisAlignment: 'center', children: [
            { type: 'TextField', key: 'msg', flex: 1, maxLength: 2000, value: String((state.inputs && state.inputs.msg) || ''), hintText: 'Escribe un mensaje', hintEn: 'Type a message', onChanged: 'msgTxt' },
            { type: 'ElevatedButton', key: 'send-btn', icon: 'send', submit: true, labelText: 'Enviar', labelTextEn: 'Send' }
          ] }
        ]
      }
    ]
  };
}

function settingsView(state, ctx) {
  const motor = motorOf();
  const motorOpts = [{ value: 'auto', label: 'Automático (prueba llaves y usa Kilo de respaldo)' }, { value: KILO, label: 'Solo Kilo (IA de Kino)' }]
    .concat(PROV_KEYS.map((p) => ({ value: p, label: 'Solo ' + PROVIDERS[p].label })));
  const children = [];
  children.push(group('g-motor', 'Motor de IA', 'AI engine', [
    { type: 'RadioGroup', key: 'setMotor', value: motor, onChanged: 'setMotor', options: motorOpts }
  ]));
  PROV_KEYS.forEach((p) => {
    const tiene = !!getStr(keyOf(p));
    children.push(group('g-' + p, PROVIDERS[p].label + (tiene ? ' ✓ llave guardada' : ' · sin llave'), PROVIDERS[p].labelEn + (tiene ? ' ✓ key saved' : ' · no key'), [
      { type: 'TextField', key: 'key-' + p, maxLength: 300, hintText: 'API key de ' + PROVIDERS[p].label, hintEn: PROVIDERS[p].label + ' API key', onChanged: 'kt-' + p },
      { type: 'ElevatedButton', key: 'save-' + p, labelText: 'Guardar llave', labelTextEn: 'Save key', onPressed: { event: 'saveKey', arg: p } },
      { type: 'TextField', key: 'model-' + p, maxLength: 120, hintText: 'Modelo (por defecto: ' + (getStr(modelKeyOf(p)) || PROVIDERS[p].model) + ')', hintEn: 'Model (default: ' + (getStr(modelKeyOf(p)) || PROVIDERS[p].model) + ')', onChanged: 'mt-' + p },
      { type: 'ElevatedButton', key: 'savem-' + p, labelText: 'Guardar modelo', labelTextEn: 'Save model', onPressed: { event: 'saveModel', arg: p } },
      { type: 'Text', key: 'hint-' + p, style: 'caption', color: 'muted', padding: { x: 4 }, ...twin(PROVIDERS[p].keyHint, PROVIDERS[p].keyHint) }
    ]));
  });
  children.push({
    type: 'ElevatedButton', key: 'borrar',
    labelText: 'Borrar la conversación', labelTextEn: 'Clear conversation', onPressed: { event: 'borrar' }
  });
  children.push({
    type: 'Text', key: 'ver', style: 'caption', color: 'muted', padding: { x: 12, y: 8 },
    ...twin('SusejingIA v' + VERSION + ' por Susejing · Tus llaves se quedan en tu aparato.', 'SusejingIA v' + VERSION + ' by Susejing · Your keys stay on your device.')
  });
  return { type: 'SingleChildScrollView', key: 'settings-scroll', children: [{ type: 'Column', key: 'settings-col', children }] };
}

function screen({ state = {}, route, ...ctx } = {}) {
  const name = route && route.name || 'main';
  const tab = state.tab === 'ajustes' ? 'ajustes' : 'chat';
  const body = name === 'ajustes' || tab === 'ajustes' ? settingsView(state, ctx) : chatView(state, ctx);
  return {
    type: 'Scaffold', key: 'root',
    appBar: {
      type: 'AppBar', key: 'bar-sia', title: 'SusejingIA',
      actions: [{ type: 'IconButton', key: 'tab', icon: tab === 'chat' ? 'settings' : 'chat', labelText: tab === 'chat' ? 'Ajustes' : 'Chat', labelTextEn: tab === 'chat' ? 'Settings' : 'Chat', onPressed: { event: 'tab', arg: tab === 'chat' ? 'ajustes' : 'chat' } }]
    },
    body
  };
}

function screenEvent({ name, value, arg, state = {}, ...ctx } = {}) {
  const v = arg !== undefined ? arg : value;
  if (String(name).indexOf('kt-') === 0) {
    const p = String(name).slice(3);
    if (PROV_KEYS.indexOf(p) >= 0) state.inputs = Object.assign({}, state.inputs || {}, { ['k_' + p]: String(v == null ? '' : v) });
    return { state };
  }
  if (String(name).indexOf('mt-') === 0) {
    const p = String(name).slice(3);
    if (PROV_KEYS.indexOf(p) >= 0) state.inputs = Object.assign({}, state.inputs || {}, { ['m_' + p]: String(v == null ? '' : v) });
    return { state };
  }
  switch (name) {
    case 'tab':
      state.tab = v === 'ajustes' ? 'ajustes' : 'chat';
      return { state };
    case 'msgTxt':
      state.inputs = Object.assign({}, state.inputs || {}, { msg: String(v == null ? '' : v) });
      return { state };
    case 'setMotor': {
      const m = String(v || 'auto');
      setStr(K_MOTOR, ['auto', KILO].concat(PROV_KEYS).indexOf(m) >= 0 ? m : 'auto');
      return { state };
    }
    case 'setKey': {
      const p = String(arg || '');
      if (PROV_KEYS.indexOf(p) >= 0) setStr(keyOf(p), String(v == null ? '' : v).trim());
      state.tab = 'ajustes';
      return { state };
    }
    case 'setModel': {
      const p = String(arg || '');
      if (PROV_KEYS.indexOf(p) >= 0) setStr(modelKeyOf(p), String(v == null ? '' : v).trim());
      state.tab = 'ajustes';
      return { state };
    }
    case 'saveKey': {
      const p = String(arg || '');
      const val = String((state.inputs || {})['k_' + p] || '').trim();
      if (PROV_KEYS.indexOf(p) >= 0 && val) setStr(keyOf(p), val);
      return { state };
    }
    case 'saveModel': {
      const p = String(arg || '');
      const val = String((state.inputs || {})['m_' + p] || '').trim();
      if (PROV_KEYS.indexOf(p) >= 0) setStr(modelKeyOf(p), val);
      state.tab = 'ajustes';
      return { state };
    }
    case 'borrar':
      saveConv({ messages: [] });
      state.tab = 'chat';
      return { state };
    case 'send': {
      const texto = String(v != null && typeof v === 'string' && v ? v : (state.inputs && state.inputs.msg) || '').trim();
      if (!texto) return { state };
      if (state.inputs) state.inputs = { ...state.inputs, msg: '' };
      return doSend(state, texto);
    }
    case 'back':
      return { state, route: { pop: true } };
    default:
      return null;
  }
}

async function doSend(state, texto) {
  const conv = loadConv();
  conv.messages = (conv.messages || []).concat([{ role: 'user', text: texto, at: Date.now() }]);
  saveConv(conv);
  let resp;
  try {
    resp = await responder(texto);
    conv.messages.push({ role: 'bot', text: resp.text, model: resp.model, at: Date.now() });
  } catch (e) {
    conv.messages.push({ role: 'bot', text: '⚠️ ' + String(e && e.message || e), at: Date.now() });
  }
  saveConv(conv);
  return { state };
}

function home() { return []; }

// ── Protocolo de IA para otros plugins ───────────────────────────────────────
function proto_ai_models() {
  const models = [];
  if (kiloReady()) models.push({ name: 'Kilo (IA de Kino)', id: KILO, engine: KILO, default: true });
  PROV_KEYS.forEach((p) => {
    if (getStr(keyOf(p))) {
      models.push({ name: PROVIDERS[p].label + ' · ' + (getStr(modelKeyOf(p)) || PROVIDERS[p].model), id: p, engine: p, default: models.length === 0 });
    }
  });
  if (!models.length) models.push({ name: 'Kilo (IA de Kino)', id: KILO, engine: KILO, default: true });
  return { models, default: models[0].id };
}

async function proto_ai_ask(arg) {
  await null;
  const a = arg || {};
  const pregunta = String(a.prompt || '').trim();
  if (!pregunta) throw fail('badRequest', 'Falta prompt.');
  let motor = null;
  if (a.engine && (a.engine === KILO || PROV_KEYS.indexOf(a.engine) >= 0)) motor = a.engine;
  else if (a.model && (a.model === KILO || PROV_KEYS.indexOf(a.model) >= 0)) motor = a.model;
  else motor = motorOf();
  const hist = (a.history || []).map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', text: h.text }));

  async function intento(m) {
    if (m === KILO) {
      const r = await kiloAsk({ prompt: pregunta, system: a.system || SYS, history: hist }, 9000);
      return r && r.text ? { text: r.text, model: 'Kilo (IA de Kino)' } : null;
    }
    const msgs = [{ role: 'system', content: a.system || SYS }]
      .concat(hist.map((h) => ({ role: h.role, content: h.text })), [{ role: 'user', content: pregunta }]);
    const r = await providerAsk(m, msgs, a.temperature);
    return r ? { text: r.text, model: PROVIDERS[m].label + ' · ' + r.model } : null;
  }

  const orden = motor === 'auto' ? PROV_KEYS.concat([KILO]) : [motor].concat(PROV_KEYS.filter((p) => p !== motor)).concat(motor === KILO ? [] : [KILO]);
  let ultimo = null;
  for (let i = 0; i < orden.length; i++) {
    const m = orden[i];
    if (m !== KILO && !getStr(keyOf(m))) continue;
    try {
      const r = await intento(m);
      if (r) return r;
    } catch (e) { ultimo = e; }
  }
  throw ultimo || fail('unavailable', 'Ningún motor de IA está disponible ahora.');
}

async function proto_ai_askJson(arg) {
  await null;
  const r = await proto_ai_ask(arg);
  const s = String(r.text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  JSON.parse(s);
  return { json: s, model: r.model };
}

export { home, proto_ai_ask, proto_ai_askJson, proto_ai_models, screen, screenEvent };
