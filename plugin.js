// SusejingIA 0.2.2 — «El manga de MangaTrack»
// La recomendación de mangas sale de MangaTrack de verdad (su puerta «mangas»,
// publicada en la 0.8.3: el riel Populares de su Inicio o MangaDex por
// seguidores); la IA solo entra si la puerta no contesta. Además: hub con
// estado Instalado ✓, sugerencias que llevan a MangaTrack/AniJing por la
// búsqueda global de Kino, catálogos de otros autores e instalación de lo
// que falte del ecosistema. Motores: Kilo (IA de Kino) o tu propia llave de
// Mistral, Groq u OpenRouter. La llave la guarda cada usuario en su aparato;
// nunca va incluida en el plugin.

var VERSION = '0.2.4';
// 0.2.4 «EL CANDADO VIVO»: la verificación vale ~24 h y se re-chequea con la bóveda de Kino (vault). Quien sale del grupo de Telegram queda fuera en máximo un día.
// ── El candado de Telegram (capacidades «identity» y «vault», Kino 0.9.90+) ───────────────
// SusejingIA solo funciona para quien está en el grupo de Kino en Telegram
// (t.me/Kinoapptv). Kino mismo lo exige al instalar o actualizar este plugin,
// y aquí se comprueba con la bóveda de Kino (kino.vault): la verificación
// vale ~24 h, se re-chequea sola y quien sale del grupo queda fuera en
// máximo un día; sin ella, el contenido queda cerrado con un mensaje que
// dice cómo activarlo.
var SJTG_GRUPO = 'https://t.me/Kinoapptv';
var SJTG_KEY = 'sjTg:susejingia:v1';
var SJTG_NOMBRE = 'SusejingIA';
var SJTG_TTL = 24 * 60 * 60 * 1000; // el candado vivo: la verificación vale ~1 día y se re-chequea con la bóveda
function sjTgOk() {
  try {
    var v = JSON.parse(kino.storage.get(SJTG_KEY) || 'null');
    return !!(v && typeof v.id === 'string' && v.id && typeof v.at === 'number' && (Date.now() - v.at) < SJTG_TTL);
  } catch (e) { return false; }
}
function sjTgGuardar(id) {
  try { kino.storage.set(SJTG_KEY, JSON.stringify({ at: Date.now(), id: String(id) })); } catch (e) { /* almacen lleno: se vuelve a verificar */ }
}
function sjTgVaultHay() {
  return typeof kino.vault === 'object' && !!kino.vault && typeof kino.vault.get === 'function';
}
async function sjTgVerificar() {
  // La verificación de verdad: la bóveda de Kino solo sirve el secreto a quien
  // está en el grupo de Telegram (membresía viva; una copia sin grupo da not_member).
  if (!sjTgVaultHay()) return { ok: false, razon: 'antigua' };
  try {
    await kino.vault.get();
    sjTgGuardar('miembro');
    return { ok: true };
  } catch (e) {
    var c = e && e.code ? String(e.code) : '';
    if (c === 'not_found') { sjTgGuardar('sinsecreto'); return { ok: true }; } // el autor aún no registró el secreto: paso en tránsito
    if (c === 'not_member') return { ok: false, razon: 'salio' };
    if (c === 'permission_denied') return { ok: false, razon: 'permiso' };
    if (c === 'not_available') return { ok: false, razon: 'vincular' };
    if (c === 'rate_limited' || c === 'unavailable') return { ok: false, razon: 'calma' };
    return { ok: false, razon: 'otro' };
  }
}
async function sjTgVivo() {
  // Para lo que Kino llama sin la persona (Inicio, puertas, widgets): si la
  // verificación venció, prueba la bóveda (Kino sirve la copia validada de 24 h
  // del aparato, que se renueva sola y se borra si la membresía viva falla).
  if (sjTgOk()) return true;
  if (!sjTgVaultHay()) return false;
  try {
    await kino.vault.get();
    sjTgGuardar('miembro');
    return true;
  } catch (e) {
    var c = e && e.code ? String(e.code) : '';
    if (c === 'not_found') { sjTgGuardar('sinsecreto'); return true; }
    return false;
  }
}
function sjTgPorton() {
  return kino.error('auth_required', SJTG_NOMBRE + ': sin verificar en Telegram', { userMessage: SJTG_NOMBRE + ' solo funciona estando en el grupo de Kino en Telegram. Abre ' + SJTG_NOMBRE + ' desde el menú y toca «Verificar ahora» para activarlo.' });
}
function sjTgVista(razon) {
  var t = {
    antigua: ['Este Kino es muy viejo para verificar Telegram: actualiza Kino y vuelve a abrir ' + SJTG_NOMBRE + '.', 'This Kino is too old to verify Telegram: update Kino and reopen ' + SJTG_NOMBRE + '.'],
    vincular: ['Vincula tu Telegram en Kino para usar ' + SJTG_NOMBRE + ': se abre la hoja de Kino, el bot te invita al grupo y, al volver, toca «Verificar ahora».', 'Link your Telegram in Kino to use ' + SJTG_NOMBRE + ": Kino's sheet opens, the bot invites you to the group, then tap \"Verify now\"."],
    permiso: ['Activa «Dejar que sepa mi usuario de Telegram» en Ajustes ▸ ' + SJTG_NOMBRE + ' y toca «Verificar ahora».', 'Turn on "Let it know my Telegram user" in Settings ▸ ' + SJTG_NOMBRE + ' and tap "Verify now".'],
    salio: ['Ya no estás en el grupo de Kino: vuelve a unirte en t.me/Kinoapptv y toca «Verificar ahora».', "You are no longer in Kino's group: join again at t.me/Kinoapptv and tap \"Verify now\"."],
    calma: ['Kino pide un momento de calma: espera un poco y vuelve a tocar «Verificar ahora».', 'Kino asks for a moment: wait a bit and tap "Verify now" again.'],
    otro: ['No se pudo verificar ahora: revisa tu internet y vuelve a tocar «Verificar ahora».', 'Could not verify now: check your internet and tap "Verify now" again.'],
    rara: ['Kino no entregó la identidad completa: vuelve a tocar «Verificar ahora».', 'Kino did not return a full identity: tap "Verify now" again.']
  }[razon] || ['Este plugin solo funciona estando en el grupo de Kino en Telegram.', "This plugin only works for members of Kino's Telegram group."];
  var botones = [
    { type: 'ElevatedButton', key: 'sjTgVerificarBtn', icon: 'check_circle', labelText: 'Verificar ahora', labelTextEn: 'Verify now', onPressed: { event: 'sjTgVerificar' } },
    { type: 'Button', key: 'sjTgUnirmeBtn', variant: 'secondary', labelText: 'Unirme al grupo de Kino', labelTextEn: "Join Kino's group", onPressed: { go: { url: { href: SJTG_GRUPO, title: 'Vas a salir al grupo de Telegram de Kino' } } } }
  ];
  try {
    if (typeof kino.pluginApiVersion === 'number' && kino.pluginApiVersion >= 29) {
      botones.push({ type: 'Button', key: 'sjTgRelinkBtn', variant: 'secondary', labelText: 'Pantalla de Telegram de Kino', labelTextEn: 'Kino Telegram screen', onPressed: { go: { relinkTelegram: true } } });
    }
  } catch (e) { /* sin pluginApiVersion: los otros dos botones bastan */ }
  return {
    type: 'Scaffold', key: 'sjTgCandado',
    body: { type: 'SingleChildScrollView', key: 'sjTgScroll', children: [{ type: 'Column', key: 'sjTgCol', mainAxisAlignment: 'center', crossAxisAlignment: 'center', padding: 24, gap: 14, children: [
      { type: 'Icon', key: 'sjTgIcono', name: 'send', color: 'primary' },
      { type: 'Text', key: 'sjTgTitulo', style: 'h3', text: 'Verificación de Telegram', textEn: 'Telegram verification' },
      { type: 'Text', key: 'sjTgMsj', style: 'p', text: t[0], textEn: t[1] },
      { type: 'Text', key: 'sjTgNota', style: 'caption', color: 'muted', text: 'El plugin comprueba con Kino, más o menos una vez al día, que sigues en el grupo de Telegram de Kino (t.me/Kinoapptv).', textEn: "The plugin checks with Kino, about once a day, that you are still in Kino's Telegram group (t.me/Kinoapptv)." },
      { type: 'Column', key: 'sjTgBotones', gap: 10, crossAxisAlignment: 'center', children: botones }
    ] }] }
  };
}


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
var K_HOMEASKED = 'sia:homeAsked';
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
    // v0.2.0 — el 402 ya no grita en inglés: la cuota agotada se explica sola.
    if (status === 402) {
      throw fail('quota', p.label + ' rechazó la llamada: tu cuenta se quedó sin saldo ni cuota (HTTP 402). Prueba otra llave, usa Groq u OpenRouter (tienen planes gratis) o cambia el motor a Kilo en Ajustes.');
    }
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

function motorLabel() {
  const m = motorOf();
  if (m === 'auto') return 'Automático';
  if (m === KILO) return 'Kilo';
  return PROVIDERS[m] ? PROVIDERS[m].label : m;
}

async function responder(pregunta, contexto) {
  const motor = motorOf();
  const hist = loadConv();
  const history = historyOf(hist).slice(0, -1);
  const sys = contexto
    ? SYS + '\n\nDatos del ecosistema de Susejing para esta respuesta (puedes citarlos; si faltan, dilo sin inventar):\n' + contexto
    : SYS;

  async function viaKilo() {
    const r = await kiloAsk({ prompt: pregunta, system: sys, history }, 20000);
    return r && r.text ? { text: r.text, model: 'Kilo (IA de Kino)' } : null;
  }
  async function viaProv(p) {
    const msgs = [{ role: 'system', content: sys }].concat(history.map((h) => ({ role: h.role, content: h.text })), [{ role: 'user', content: pregunta }]);
    const r = await providerAsk(p, msgs);
    return r ? { text: r.text, model: PROVIDERS[p].label + ' · ' + r.model } : null;
  }

  if (motor === KILO) {
    const r = await viaKilo();
    if (r) return r;
    throw fail('unavailable', 'La IA de Kino (Kilo) no está disponible ahora. Prueba en unos minutos o configura una llave en Ajustes.');
  }
  if (motor === 'auto') {
    let ultimo = null;
    for (let i = 0; i < PROV_KEYS.length; i++) {
      const p = PROV_KEYS[i];
      if (getStr(keyOf(p))) {
        try {
          const r = await viaProv(p);
          if (r) return r;
        } catch (e) { ultimo = e; }
      }
    }
    const k = await viaKilo();
    if (k) return k;
    if (ultimo && ultimo.code === 'quota') throw ultimo;
    if (ultimo && ultimo.code === 'badKey') throw ultimo;
    throw fail('unavailable', 'Sin motor disponible: pega una llave (Mistral, Groq u OpenRouter) en Ajustes ▸ SusejingIA, o espera si Kilo está saturado.');
  }
  // motor = proveedor concreto
  try {
    const r = await viaProv(motor);
    if (r) return r;
  } catch (e) {
    const k = await viaKilo();
    if (k) return { text: k.text + '\n\n(Respaldado con Kilo: ' + PROVIDERS[motor].label + ' falló)', model: k.model };
    throw e;
  }
  const k2 = await viaKilo();
  if (k2) return k2;
  throw fail('unavailable', 'No hay llave configurada para ' + PROVIDERS[motor].label + '. Ve a Ajustes ▸ SusejingIA.');
}

// ── Hub federado (puertas de protocolo de otros plugins) ──────────────────────
// v0.2.0 — SusejingIA habla con las puertas públicas de los plugins de la casa:
//   AniFeed  · puerta «emision»,   llamada «dia»   → qué se emite hoy (y a qué hora)
//   AniFeed  · puerta «noticias»,  llamada «list»  → noticias de anime traducidas
//   AniTrack · puerta «manga»,     llamada «whoami»→ qué cuenta tiene sesión
// y con catálogos de OTROS autores (p. ej. ClaudIA) por la puerta «catalog».
// Todas las llamadas viven detrás de guardas y topes: si un plugin no está
// instalado o no contesta, el hub lo dice sin romperse.
function puedeFederar() {
  return !!(kino.plugins && typeof kino.plugins.callAll === 'function');
}
async function askAll(ns, llamada, args, ms) {
  if (!puedeFederar()) return null;
  try {
    const r = await within(kino.plugins.callAll(ns, llamada, args || {}), ms || 7000);
    return Array.isArray(r) ? r : null;
  } catch (e) { return null; }
}
function entradaBuena(entries) {
  for (let i = 0; i < (entries || []).length; i++) {
    const e = entries[i];
    if (e && e.ok && e.value !== undefined && e.value !== null) return e;
  }
  return null;
}
async function emisionDeHoy(dia) {
  const e = entradaBuena(await askAll('anifeed', 'dia', { dia: typeof dia === 'number' ? dia : 0 }, 8000));
  return e && Array.isArray(e.value) ? e.value : null;
}
async function noticiasDePuerta() {
  const e = entradaBuena(await askAll('anifeedNoticias', 'list', {}, 9000));
  return e && Array.isArray(e.value) ? e.value : null;
}
async function cuentaDeManga() {
  const e = entradaBuena(await askAll('anitrack', 'whoami', {}, 5000));
  return e ? e.value : null;
}
async function catalogoDeOtros(q) {
  const e = entradaBuena(await askAll('otros', 'search', { q: q || 'one piece', type: 'series' }, 8000));
  return e && Array.isArray(e.value) ? e.value : null;
}
function listaEmision(items) {
  return (items || []).slice(0, 24).map((x) => {
    return '• ' + String(x && x.title || '?') + (x && x.hora ? ' — ' + x.hora : '') + (x && x.episodio ? ' (' + x.episodio + ')' : '');
  }).join('\n');
}
function listaNoticias(items) {
  return (items || []).slice(0, 8).map((x, i) => {
    const t = String(x && x.title || '?');
    const cuerpo = x && x.texto ? ' — ' + String(x.texto).replace(/\s+/g, ' ').slice(0, 200) : '';
    return (i + 1) + '. ' + t + cuerpo;
  }).join('\n');
}

// ── UI ───────────────────────────────────────────────────────────────────────
var twin = (es, en) => ({ text: es, textEn: en });
var SEND = { event: 'send', ui: [{ show: 'typing' }], timeoutMs: 30000 };

var TABS = [
  { key: 'inicio', icon: 'home', es: 'Inicio', en: 'Home' },
  { key: 'chat', icon: 'magic', es: 'Chat', en: 'Chat' },
  { key: 'hub', icon: 'tv', es: 'Mis plugins', en: 'My plugins' },
  { key: 'ajustes', icon: 'settings', es: 'Ajustes', en: 'Settings' }
];
var TAB_KEYS = TABS.map((t) => t.key);

// Ideas de una sola tarjeta; «hub» dice qué puerta alimentar antes de preguntar.
var TIPS = {
  hoy: {
    icon: 'schedule', es: '¿Qué anime se estrena hoy?', en: 'What anime airs today?',
    prompt: 'Según el calendario de emisión que te paso en los datos, resume en 4-6 líneas qué animes se emiten hoy y a qué horas, y destaca 1 o 2 que valgan la pena.',
    hub: 'emision'
  },
  noche: {
    icon: 'movie', es: 'Qué ver esta noche', en: 'What to watch tonight',
    prompt: 'Sugiéreme 3 animes o series para ver esta noche. Para cada uno: título y una línea de por qué. Sin relleno.'
  },
  manga: {
    icon: 'bookmark', es: 'Recomiéndame un manga', en: 'Recommend me a manga',
    prompt: 'Recomiéndame 3 mangas que valgan la pena leer hoy.',
    reco: 'manga'
  },
  anime: {
    icon: 'tv', es: 'Recomiéndame un anime', en: 'Recommend me an anime',
    prompt: 'Recomiéndame 3 animes que valgan la pena ver hoy.',
    reco: 'anime'
  },
  final: {
    icon: 'help', es: 'Explícame un final', en: 'Explain an ending',
    prompt: 'Explícame el final de «escribe aquí la serie o película»: qué pasó de verdad, qué pistas lo confirmaban y si dejó cabos sueltos.'
  },
  noticias: {
    icon: 'notifications', es: 'Noticias de anime', en: 'Anime news',
    prompt: 'Resume en 3 o 4 puntos, con una línea cada una, las noticias de anime que te paso en los datos. Si no hay datos, dilo sin inventar.',
    hub: 'noticias'
  }
};
var TIP_KEYS = ['hoy', 'noche', 'manga', 'anime', 'final', 'noticias'];

// El ecosistema de la casa: qué puerta publica cada uno y en qué repo vive
// (los 8 del manifiesto «recommends» muestran estado Instalado ✓ en el hub;
// un Kino de 0.9.81 para acá pasa «installed» en el contexto de la pantalla).
var ECOSISTEMA = [
  { nom: 'AniFeed', des: 'Noticias de anime y calendario de emisión.', puerta: 'puerta pública: emisión del día y noticias', repo: 'Susejing/kino-anifeed' },
  { nom: 'AniTrack', des: 'Tus listas de AniList y MyAnimeList al día.', puerta: 'puerta pública: cuenta y progreso de manga', repo: 'Susejing/kino-anitrack' },
  { nom: 'AniJing', des: 'Anime y donghua en 13 fuentes, con dique anti-tope.', puerta: 'consume la IA de SusejingIA · Inicio ▸ «Recomiéndame un anime» te lleva aquí', repo: 'Susejing/AniJing' },
  { nom: 'MangaTrack', des: 'Mangas en español, con vinculación a AniList.', puerta: 'puerta «mangas»: sus populares alimentan «Recomiéndame un manga»', repo: 'Susejing/kino-mangatrack' },
  { nom: 'FlixTrack', des: 'Películas y series.', puerta: 'aún sin puerta pública', repo: 'Susejing/kino-flixtrack' },
  { nom: 'TubeKino', des: 'Videos de YouTube como canales.', puerta: 'aún sin puerta pública', repo: 'Susejing/Tubekino' },
  { nom: 'Bilibili', des: 'Videos y bangumi de Bilibili.', puerta: 'aún sin puerta pública', repo: 'Susejing/Bilibili' },
  { nom: 'Loop', des: 'Videos cortos de TikTok.', puerta: 'aún sin puerta pública', repo: 'Susejing/Loop' },
  { nom: 'FaceTrack', des: 'Reels y videos de Facebook.', puerta: 'aún sin puerta pública' },
  { nom: 'Kaleido', des: 'Temas para la app.', puerta: 'aún sin puerta pública' },
  { nom: 'SusejingCloud', des: 'Tu nube casera dentro de Kino.', puerta: 'aún sin puerta pública' }
];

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
          'Tu asistente de IA. Escribe desde Inicio, o toca una sugerencia. Motor actual: ' + motorLabel() + '.',
          'Your AI assistant. Write from Home, or tap a suggestion. Current engine: ' + motorLabel() + '.'
        ) },
        { type: 'ElevatedButton', key: 'empty-go', labelText: 'Ir a Inicio', labelTextEn: 'Go to Home', onPressed: { event: 'tab', arg: 'inicio' } }
      ]
    });
  }
  msgs.forEach((m, i) => children.push(bubble(m, i)));
  // La tarjeta de recomendaciones: cada título abre la búsqueda GLOBAL de Kino
  // (go.search con scope «all»), donde MangaTrack, AniJing y todos los plugins
  // instalados del ecosistema sirven el resultado. Es el puente SIA → plugins.
  const reco = state && state.reco;
  if (reco && Array.isArray(reco.titulos) && reco.titulos.length) {
    const destino = reco.tipo === 'manga' ? 'MangaTrack' : 'AniJing';
    children.push({ type: 'Card', key: 'reco-card', variant: 'outlined', padding: 12, children: [{ type: 'Column', key: 'reco-c', gap: 8, children: [
      { type: 'Text', key: 'reco-h', style: 'p', bold: true, ...twin('Llévame a «' + destino + '»', 'Take me to «' + destino + '»') },
      { type: 'Text', key: 'reco-t', style: 'caption', color: 'muted', ...twin(
        'Toca un título: Kino lo busca entre tus plugins y abre el resultado quien lo tenga (para mangas, MangaTrack).',
        'Tap a title: Kino searches it across your plugins and whoever has it opens the result (for manga, MangaTrack).'
      ) }
    ].concat(reco.titulos.map((t, i) => ({ type: 'Button', variant: 'secondary', key: 'reco-b-' + i, icon: 'search', labelText: String(t).slice(0, 60), labelTextEn: String(t).slice(0, 60), onPressed: { event: 'buscar', arg: String(t).slice(0, 120) } }))) }] });
  }
  return {
    type: 'Column', key: 'chat-col', children: [
      { type: 'ListView', key: 'msgs', flex: 1, stickToBottom: true, items: children },
      {
        type: 'Form', key: 'input-form', onSubmitted: 'send', padding: { x: 8, y: 8 }, children: [
          { type: 'Row', key: 'input-row', gap: 8, crossAxisAlignment: 'center', children: [
            { type: 'TextField', key: 'msg', flex: 1, maxLength: 2000, value: String((state.inputs && state.inputs.msg) || ''), hintText: 'Escribe un mensaje', hintTextEn: 'Type a message', onChanged: 'msgTxt' },
            { type: 'ElevatedButton', key: 'send-btn', icon: 'send', submit: true, labelText: 'Enviar', labelTextEn: 'Send' }
          ] }
        ]
      }
    ]
  };
}

function pedirHomeCard(ctx) {
  // El banner «Agrega a la pantalla de inicio» solo en teléfonos (go.addShortcut
  // es apiVersion 35, aditivo: un Kino viejo lo ignora sin romper nada) y solo
  // hasta que la persona contesta una vez.
  if (ctx && ctx.device === 'tv') return false;
  return !getStr(K_HOMEASKED);
}

function inicioView(state, ctx) {
  const conv = loadConv();
  const nUser = (conv.messages || []).filter((m) => m.role === 'user').length;
  const children = [];
  children.push({ type: 'Row', key: 'in-head', crossAxisAlignment: 'center', gap: 8, padding: { x: 12, y: 4 }, children: [
    { type: 'Button', variant: 'secondary', key: 'in-motor', labelText: motorLabel() + ' ▾', labelTextEn: motorLabel() + ' ▾', onPressed: { ui: [{ open: 'in-motor-menu' }] } },
    { type: 'PopupMenuButton', key: 'in-motor-menu', anchor: 'in-motor', items: [
      { label: 'Automático', labelEn: 'Automatic', icon: 'bolt', onTap: { event: 'setMotor', arg: 'auto' } },
      { label: 'Solo Kilo (IA de Kino)', labelEn: 'Kilo only (Kino AI)', icon: 'magic', onTap: { event: 'setMotor', arg: 'kilo' } }
    ].concat(PROV_KEYS.map((p) => ({ label: 'Solo ' + PROVIDERS[p].label, labelEn: 'Only ' + PROVIDERS[p].label, icon: 'settings', onTap: { event: 'setMotor', arg: p } }))) },
    { type: 'Spacer', key: 'in-sp', flex: 1 },
    nUser ? { type: 'IconButton', key: 'in-chat', icon: 'magic', labelText: 'Conversación', labelTextEn: 'Conversation', onPressed: { event: 'tab', arg: 'chat' } } : null
  ].filter(Boolean) });
  if (pedirHomeCard(ctx)) {
    children.push({ type: 'Card', key: 'home-pin', variant: 'outlined', padding: 12, children: [{ type: 'Column', key: 'home-pin-c', gap: 8, children: [
      { type: 'Text', key: 'home-pin-h', style: 'p', bold: true, ...twin('Agrega SusejingIA a tu pantalla de inicio', 'Add SusejingIA to your home screen') },
      { type: 'Text', key: 'home-pin-s', style: 'caption', color: 'muted', ...twin('Ábrela de un toque, sin buscarla en Kino.', 'Open it with one tap, without looking for it in Kino.') },
      { type: 'Row', key: 'home-pin-b', fill: true, mainAxisAlignment: 'end', gap: 8, children: [
        { type: 'TextButton', key: 'home-pin-no', labelText: 'Ahora no', labelTextEn: 'Not now', onPressed: { event: 'homeNo' } },
        { type: 'Button', variant: 'primary', key: 'home-pin-yes', icon: 'add', labelText: 'Agregar', labelTextEn: 'Add', onPressed: { event: 'homeYes' } }
      ] }
    ] }] });
  }
  children.push({ type: 'Text', key: 'in-h', style: 'h3', bold: true, padding: { x: 16, y: 8 }, ...twin('¿En qué te ayudo hoy?', 'How can I help you today?') });
  children.push({
    type: 'Form', key: 'home-form', onSubmitted: 'homeSend', padding: { x: 8, y: 4 }, children: [
      { type: 'Row', key: 'home-in-row', gap: 8, crossAxisAlignment: 'center', children: [
        { type: 'TextField', key: 'homeMsg', flex: 1, maxLength: 2000, kind: 'search', value: String((state.inputs && state.inputs.homeMsg) || ''), hintText: 'Escribe tu pregunta', hintTextEn: 'Ask anything', onChanged: 'homeTxt' },
        { type: 'ElevatedButton', key: 'home-send', icon: 'send', submit: true, labelText: 'Enviar', labelTextEn: 'Send' }
      ] }
    ]
  });
  children.push({ type: 'Row', key: 'in-chips-t', padding: { x: 16, y: 4 }, children: [
    { type: 'Text', key: 'in-chips-l', style: 'h5', bold: true, ...twin('Sugerencias para ti', 'Suggested for you') }
  ] });
  children.push({ type: 'GridView', key: 'in-tips', columns: 2, gap: 8, padding: { x: 12, y: 4 }, children: TIP_KEYS.map((id) => {
    const t = TIPS[id];
    return { type: 'Card', key: 'tip-' + id, variant: 'filled', radius: 'large', padding: 12, onTap: { event: 'tip', arg: id, ui: [{ show: 'typing' }], timeoutMs: 30000 }, children: [
      { type: 'Column', key: 'tip-c-' + id, gap: 8, children: [
        { type: 'Icon', key: 'tip-i-' + id, name: t.icon },
        { type: 'Text', key: 'tip-t-' + id, style: 'p', bold: true, maxLines: 2, ...twin(t.es, t.en) }
      ] }
    ] };
  }) });
  if (nUser) {
    children.push({ type: 'Card', key: 'in-continuar', variant: 'outlined', padding: 12, onTap: { event: 'tab', arg: 'chat' }, children: [
      { type: 'Row', key: 'in-cont-r', gap: 8, crossAxisAlignment: 'center', children: [
        { type: 'Icon', key: 'in-cont-i', name: 'arrow_forward', color: 'muted' },
        { type: 'Text', key: 'in-cont-t', style: 'caption', color: 'muted', ...twin('Continuar la conversación (' + nUser + ' mensajes tuyos)', 'Continue the conversation (' + nUser + ' of your messages)') }
      ] }
    ] });
  }
  return { type: 'SingleChildScrollView', key: 'inicio-scroll', children: [{ type: 'Column', key: 'inicio-col', children }] };
}

function conectorCard(key, nom, des, botonEs, botonEn, evento, estado) {
  const kids = [
    { type: 'Text', key: key + '-n', style: 'p', bold: true, ...twin(nom, nom) },
    { type: 'Text', key: key + '-d', style: 'caption', color: 'muted', ...twin(des, des) }
  ];
  if (estado) {
    kids.push({ type: 'Text', key: key + '-e', style: 'caption', padding: { y: 4 }, ...twin(estado, estado) });
  }
  kids.push({ type: 'Button', variant: 'secondary', key: key + '-b', labelText: botonEs, labelTextEn: botonEn, onPressed: { event: evento, ui: [{ show: 'typing' }], timeoutMs: 30000 } });
  return { type: 'Card', key: key, variant: 'outlined', padding: 12, children: [{ type: 'Column', key: key + '-c', gap: 8, children: kids }] };
}

function hubView(state, ctx) {
  const hub = (state && state.hub) || {};
  const children = [];
  children.push({ type: 'Text', key: 'hub-h', style: 'h3', bold: true, padding: { x: 16, y: 8 }, ...twin('Conectados con SusejingIA', 'Connected to SusejingIA') });
  if (!puedeFederar()) {
    children.push({ type: 'Text', key: 'hub-viejo', style: 'caption', color: 'muted', padding: { x: 16, y: 4 }, ...twin(
      'Este Kino aún no tiene federación de plugins (apiVersion 31): los conectores brillarán cuando actualices la app.',
      'This Kino has no plugin federation yet (apiVersion 31): the connectors light up once you update the app.'
    ) });
  }
  children.push(conectorCard('hub-emision', 'AniFeed · Anime de hoy',
    'El calendario de AniList por día, por la puerta «emisión».',
    'Resumen del anime de hoy', 'Today anime rundown', 'hubEmision', hub.emision));
  children.push(conectorCard('hub-noticias', 'AniFeed · Noticias',
    'Noticias de anime traducidas, por la puerta «noticias».',
    'Resumen de noticias', 'News rundown', 'hubNoticias', hub.noticias));
  children.push(conectorCard('hub-quien', 'AniTrack · Tu cuenta',
    'Qué cuenta de AniList/MAL tiene sesión, por la puerta «manga».',
    '¿Quién soy?', 'Who am I?', 'hubQuien', hub.quien));
  children.push(conectorCard('hub-otros', 'Otros autores',
    'Catálogos de plugins de otras casas (p. ej. ClaudIA), por la puerta «catálogo».',
    'Probar conexión', 'Test connection', 'hubOtros', hub.otros));
  children.push({ type: 'Text', key: 'eco-h', style: 'h3', bold: true, padding: { x: 16, y: 12 }, ...twin('El ecosistema de Susejing', "Susejing's ecosystem") });
  // «installed» llega en el contexto cuando el repo está en el manifiesto
  // «recommends» (Kino 0.9.81+): Instalado ✓ o el botón que abre la hoja de
  // instalación de Kino. Sin la información, la tarjeta queda informativa.
  const inst = (ctx && ctx.installed) || {};
  ECOSISTEMA.forEach((p) => {
    const cola = [];
    if (p.repo && inst[p.repo] === true) {
      cola.push({ type: 'Text', key: 'eco-ok-' + p.nom, style: 'caption', ...twin('Instalado ✓', 'Installed ✓') });
    } else if (p.repo && inst[p.repo] === false) {
      cola.push({ type: 'Button', variant: 'secondary', key: 'eco-inst-' + p.nom, icon: 'add', labelText: 'Instalar', labelTextEn: 'Install', onPressed: { event: 'instalar', arg: p.repo } });
    }
    children.push({ type: 'Card', key: 'eco-' + p.nom, variant: 'outlined', padding: 12, children: [
      { type: 'Column', key: 'eco-c-' + p.nom, gap: 4, children: [
        { type: 'Text', key: 'eco-n-' + p.nom, style: 'p', bold: true, ...twin(p.nom, p.nom) },
        { type: 'Text', key: 'eco-d-' + p.nom, style: 'caption', ...twin(p.des, p.des) },
        { type: 'Text', key: 'eco-p-' + p.nom, style: 'caption', color: 'muted', ...twin(p.puerta, p.puerta) }
      ].concat(cola) }
    ] });
  });
  return { type: 'SingleChildScrollView', key: 'hub-scroll', children: [{ type: 'Column', key: 'hub-col', children }] };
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
      { type: 'TextField', key: 'key-' + p, maxLength: 300, hintText: 'API key de ' + PROVIDERS[p].label, hintTextEn: PROVIDERS[p].label + ' API key', onChanged: 'kt-' + p },
      { type: 'ElevatedButton', key: 'save-' + p, labelText: 'Guardar llave', labelTextEn: 'Save key', onPressed: { event: 'saveKey', arg: p } },
      { type: 'TextField', key: 'model-' + p, maxLength: 120, hintText: 'Modelo (por defecto: ' + (getStr(modelKeyOf(p)) || PROVIDERS[p].model) + ')', hintTextEn: 'Model (default: ' + (getStr(modelKeyOf(p)) || PROVIDERS[p].model) + ')', onChanged: 'mt-' + p },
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

async function screen({ state = {}, route, ...ctx } = {}) {
  if (!sjTgOk()) {
    var sjTgR = await sjTgVerificar();
    if (!sjTgR.ok) return sjTgVista(sjTgR.razon);
  }
  const name = route && route.name || 'main';
  let tab = TAB_KEYS.indexOf(state.tab) >= 0 ? state.tab : 'inicio';
  if (name === 'ajustes') tab = 'ajustes';
  const body = tab === 'ajustes' ? settingsView(state, ctx) : tab === 'chat' ? chatView(state, ctx) : tab === 'hub' ? hubView(state, ctx) : inicioView(state, ctx);
  return {
    type: 'Scaffold', key: 'root',
    appBar: {
      type: 'AppBar', key: 'bar-sia', title: 'SusejingIA'
    },
    body,
    bottomNavigationBar: {
      type: 'NavigationBar', key: 'nav',
      items: TABS.map((t) => ({ key: t.key, icon: t.icon, label: t.es, labelEn: t.en })),
      value: tab,
      onChanged: 'tabNav'
    }
  };
}

async function screenEvent({ name, value, arg, state = {}, ...ctx } = {}) {
  const v = arg !== undefined ? arg : value;
  if (name === 'sjTgVerificar') {
    const rTg = await sjTgVerificar();
    return rTg.ok ? { go: { screen: {} } } : { state: { sjTgRazon: rTg.razon } };
  }
  if (!sjTgOk()) return { state: { sjTgRazon: state.sjTgRazon || 'candado' } };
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
    case 'tabNav':
      state.tab = TAB_KEYS.indexOf(String(v)) >= 0 ? String(v) : 'inicio';
      return { state };
    case 'homeTxt':
      state.inputs = Object.assign({}, state.inputs || {}, { homeMsg: String(v == null ? '' : v) });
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
    case 'homeNo':
      setStr(K_HOMEASKED, '1');
      return { state };
    case 'homeYes':
      // «Agregar a la pantalla de inicio»: Android pide su propia confirmación;
      // un Kino sin apiVersion 35 suelta el go sin romper nada.
      setStr(K_HOMEASKED, '1');
      if (typeof kino.log === 'function') kino.log('sia: pedido addShortcut a la pantalla de inicio');
      return { state, go: { addShortcut: true } };
    case 'buscar': {
      // Un título de la tarjeta de recomendaciones: búsqueda GLOBAL de Kino
      // (scope «all», apiVersion 17): la abren MangaTrack, AniJing y todos los
      // plugins instalados que sirvan ese título.
      const q = String(v || '').trim();
      if (!q) return { state };
      if (typeof kino.log === 'function') kino.log('sia: buscar titulo en Kino ->', q.slice(0, 80));
      return { state, go: { search: { q: q.slice(0, 200), scope: 'all' } } };
    }
    case 'instalar': {
      // La hoja de instalación de Kino para un plugin del ecosistema (solo
      // repos planos owner/name del manifiesto «recommends»).
      const repo = String(v || '').trim();
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) return { state };
      if (typeof kino.log === 'function') kino.log('sia: hoja de instalacion ->', repo);
      return { state, go: { installPlugin: { repo: repo } } };
    }
    case 'homeSend': {
      const texto = String(v != null && typeof v === 'string' && v ? v : (state.inputs && state.inputs.homeMsg) || '').trim();
      if (!texto) return { state };
      if (state.inputs) state.inputs = { ...state.inputs, homeMsg: '' };
      state.tab = 'chat';
      return doSend(state, texto, null);
    }
    case 'send': {
      const texto = String(v != null && typeof v === 'string' && v ? v : (state.inputs && state.inputs.msg) || '').trim();
      if (!texto) return { state };
      if (state.inputs) state.inputs = { ...state.inputs, msg: '' };
      return doSend(state, texto, null);
    }
    case 'tip': {
      const id = String(v || '');
      if (!TIPS[id]) return { state };
      return runTip(state, id);
    }
    case 'hubEmision':
      return runTip(state, 'hoy');
    case 'hubNoticias':
      return runTip(state, 'noticias');
    case 'hubQuien':
      return hubQuien(state, puedeFederar());
    case 'hubOtros':
      return hubOtros(state, puedeFederar());
    case 'back':
      return { state, route: { pop: true } };
    default:
      return null;
  }
}

async function hubQuien(state, federado) {
  let txt;
  if (!federado) {
    txt = 'Este Kino aún no tiene federación de plugins.';
  } else {
    const quien = await cuentaDeManga();
    if (!quien) txt = 'AniTrack no contestó la puerta «manga». ¿Lo tienes instalado y con sesión iniciada?';
    else if (quien.found) txt = 'Sesión activa: ' + (quien.anilist ? 'AniList ' + quien.anilist : '') + (quien.mal ? (quien.anilist ? ' · ' : '') + 'MyAnimeList ' + quien.mal : '') + (quien.anilist || quien.mal ? '' : 'cuenta sin nombre');
    else txt = 'AniTrack contestó: todavía sin sesión en AniList ni MyAnimeList.';
  }
  if (typeof kino.log === 'function') kino.log('sia: hub anitrack whoami ->', String(txt).slice(0, 80));
  state.tab = 'hub';
  state.hub = Object.assign({}, state.hub || {}, { quien: txt });
  return { state };
}

async function hubOtros(state, federado) {
  let txt;
  if (!federado) {
    txt = 'Este Kino aún no tiene federación de plugins.';
  } else {
    const lista = await catalogoDeOtros('one piece');
    if (lista && lista.length) {
      const primeros = lista.slice(0, 3).map((x) => String(x && x.title || '?')).join(', ');
      txt = 'Conexión lograda: el catálogo de otros autores devolvió ' + lista.length + ' títulos («' + primeros + '»…).';
    } else {
      txt = 'Ningún catálogo de otros autores contestó. ¿Tienes instalado algún plugin de catálogo (p. ej. ClaudIA)?';
    }
  }
  if (typeof kino.log === 'function') kino.log('sia: hub otros catalogo ->', String(txt).slice(0, 80));
  state.tab = 'hub';
  state.hub = Object.assign({}, state.hub || {}, { otros: txt });
  return { state };
}

// Una tarjeta de sugerencia: si lleva «hub», primero se alimenta de la puerta
// del plugin correspondiente y el dato viaja como contexto de la IA.
async function runTip(state, id) {
  const t = TIPS[id];
  state.tab = 'chat';
  state.inputs = Object.assign({}, state.inputs || {}, { msg: '', homeMsg: '' });
  if (t.reco) return askReco(state, t.reco);
  let contexto = null;
  if (t.hub === 'emision') {
    const items = await emisionDeHoy(0);
    contexto = items && items.length
      ? 'Calendario de emisión de HOY (AniFeed, horas locales del aparato):\n' + listaEmision(items)
      : 'El calendario de AniFeed no contestó esta vez (puede que el plugin no esté instalado, o esté saturado). Dilo con honestidad.';
    if (typeof kino.log === 'function') kino.log('sia: puerta emision ->', items && items.length ? items.length + ' titulos' : 'sin respuesta');
  } else if (t.hub === 'noticias') {
    const items = await noticiasDePuerta();
    contexto = items && items.length
      ? 'Noticias de anime recientes (AniFeed):\n' + listaNoticias(items)
      : 'La puerta de noticias de AniFeed no contestó esta vez. Dilo con honestidad.';
    if (typeof kino.log === 'function') kino.log('sia: puerta noticias ->', items && items.length ? items.length + ' noticias' : 'sin respuesta');
  }
  return doSend(state, t.prompt, contexto);
}

// Recomendaciones con destino: la IA nombra 3 títulos reales y la tarjeta del
// chat los convierte en botones que abren la búsqueda GLOBAL de Kino (todas las
// fuentes: MangaTrack, AniJing, etc.). Si el JSON no llega, relevo en texto plano.
// Populares de verdad desde MangaTrack (puerta «mangas», llamada «populares»,
// publicada en su 0.8.3): el riel «Populares» de su Inicio o, en su defecto,
// la lista de MangaDex por seguidores. Sin inventar nada.
async function popularesDeMangaTrack(max) {
  const entries = await askAll('mangatrack', 'populares', { max: max || 12 }, 6000);
  const e = entradaBuena(entries);
  return e && Array.isArray(e.value) ? e.value : null;
}

async function askReco(state, tipo) {
  const esManga = tipo === 'manga';
  state.tab = 'chat';
  state.inputs = Object.assign({}, state.inputs || {}, { msg: '', homeMsg: '' });
  let titulos = null;
  let etiqueta = null;
  if (esManga) {
    // v0.2.2 — LA CURA DEL MANGA DE VERDAD: primero los populares REALES de
    // MangaTrack (la fuente que la persona tiene activa); solo si la puerta
    // no contesta, la IA sugiere con el criterio endurecido de lectura.
    try {
      const pops = await popularesDeMangaTrack(12);
      if (pops && pops.length) {
        const limpio = pops.map((x) => String(x && x.title || '').trim()).filter((t) => t && t.length <= 80);
        if (limpio.length) {
          const dia = Math.floor(Date.now() / 86400000);
          const offs = dia % limpio.length;
          const girados = [];
          for (let i = 0; i < limpio.length && girados.length < 3; i++) girados.push(limpio[(offs + i) % limpio.length]);
          titulos = girados;
          const fuente = String((pops[0] && pops[0].fuente) || '').trim();
          etiqueta = 'Populares de MangaTrack' + (fuente ? ' (' + fuente + ')' : '') + ': ';
          if (typeof kino.log === 'function') kino.log('sia: reco manga via MangaTrack (' + (fuente || 'sin fuente') + ') ->', girados.join(' | ').slice(0, 120));
        }
      }
    } catch (e) { /* la puerta no contestó: sigue la IA */ }
  }
  if (!titulos || !titulos.length) {
    try {
      const j = await proto_ai_askJson({
        prompt: esManga
          ? 'Recomiéndame 3 MANGAS DE LECTURA (mangas, manhwas o webtoons) que valgan la pena leer hoy, en español, variados. EVITA títulos conocidos sobre todo por su adaptación al anime: quiero lecturas, no series de TV.'
          : 'Recomiéndame 3 animes que valgan la pena ver hoy, variados (un clásico, uno en curso, una joya escondida).',
        system: 'Devuelve EXCLUSIVAMENTE JSON válido {"titulos": ["...", "...", "..."]} con 3 títulos reales de ' + (esManga ? 'MANGAS de lectura (nunca animes)' : 'animes') + '. Sin numeración, sin comillas dentro de cada título, sin explicaciones.'
      });
      const o = JSON.parse(j.json);
      if (o && Array.isArray(o.titulos)) {
        titulos = o.titulos.map((x) => String(x || '').replace(/^["'\s]+|["'\s]+$/g, '')).filter((x) => x && x.length <= 80).slice(0, 3);
        etiqueta = esManga ? 'Mangas sugeridos: ' : 'Animes sugeridos: ';
      }
    } catch (e) { titulos = null; }
  }
  if ((!titulos || !titulos.length) && !etiqueta) {
    try {
      const r = await responder(esManga
        ? 'Recomiéndame 3 MANGAS DE LECTURA (mangas, manhwas o webtoons) en español: SOLO los títulos, uno por línea, sin numeración ni explicaciones. Evita títulos famosos por su anime.'
        : 'Recomiéndame 3 animes: SOLO los títulos, uno por línea, sin numeración ni explicaciones.');
      titulos = String(r.text).split('\n').map((l) => l.replace(/^[-•*\d.)\s]+/, '').replace(/^["'\s]+|["'\s]+$/g, '').trim()).filter((l) => l && l.length >= 2 && l.length <= 80).slice(0, 3);
      etiqueta = esManga ? 'Mangas sugeridos: ' : 'Animes sugeridos: ';
    } catch (e) { titulos = []; }
  }
  const conv = loadConv();
  const pregunta = esManga ? 'Recomiéndame un manga' : 'Recomiéndame un anime';
  let textoBot;
  if (titulos && titulos.length) {
    textoBot = (etiqueta || (esManga ? 'Mangas sugeridos: ' : 'Animes sugeridos: ')) + titulos.join(' · ');
  } else {
    textoBot = 'No pude pedir recomendaciones ahora (el motor no contestó). Prueba de nuevo en un rato o cambia el motor en Ajustes.';
  }
  conv.messages = (conv.messages || []).concat([
    { role: 'user', text: pregunta, at: Date.now() },
    { role: 'bot', text: textoBot, at: Date.now() }
  ]);
  saveConv(conv);
  if (!etiqueta && typeof kino.log === 'function') kino.log('sia: reco ' + tipo + ' ->', titulos && titulos.length ? titulos.join(' | ').slice(0, 120) : 'sin respuesta');
  if (titulos && titulos.length) state.reco = { tipo: tipo, titulos: titulos };
  return { state };
}

async function doSend(state, texto, contexto) {
  const conv = loadConv();
  conv.messages = (conv.messages || []).concat([{ role: 'user', text: texto, at: Date.now() }]);
  saveConv(conv);
  let resp;
  try {
    resp = await responder(texto, contexto);
    conv.messages.push({ role: 'bot', text: resp.text, model: resp.model, at: Date.now() });
  } catch (e) {
    conv.messages.push({ role: 'bot', text: '⚠️ ' + String(e && e.message || e), at: Date.now() });
  }
  saveConv(conv);
  return { state };
}

function home() { if (!sjTgOk()) throw sjTgPorton(); return []; }

// ── Protocolo de IA para otros plugins ───────────────────────────────────────
async function proto_ai_models() {
  if (!await sjTgVivo()) throw sjTgPorton();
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
  if (!await sjTgVivo()) throw sjTgPorton();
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
  if (!await sjTgVivo()) throw sjTgPorton();
  const r = await proto_ai_ask(arg);
  const s = String(r.text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  JSON.parse(s);
  return { json: s, model: r.model };
}

export { home, proto_ai_ask, proto_ai_askJson, proto_ai_models, screen, screenEvent };
