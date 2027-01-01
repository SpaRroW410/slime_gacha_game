/* Slime Gacha - browser UI. Talks to the game only through backend.call(cmd, args) (see backend.js / webapi.py). */
'use strict';

const LS_KEY = 'slimegacha.save.v1';
const CLASS_COLORS = { barbarian: '#e5604d', mage: '#8a7cff', medic: '#4cc38a', rogue: '#aab2c0', ranger: '#e0b341', necromancer: '#a56bd1', bard: '#f08fc0', paladin: '#f2d36b', alchemist: '#5ec8d8', druid: '#7bb661' };
const RES = { white_gel: ['⚪', 'White gel'], purple_gel: ['🟣', 'Purple gel'], food: ['🍖', 'Food'], essence: ['✨', 'Essence'], herb_green: ['🟢🌿', 'Green herb (health)'], herb_red: ['🔴🌿', 'Red herb (strength)'], herb_blue: ['🔵🌿', 'Blue herb (armor)'], herb_yellow: ['🟡🌿', 'Yellow herb (stamina)'], scrap: ['🔩', 'Scrap'], alloy: ['🪙', 'Alloy'], crystal: ['💠', 'Crystal'], stardust: ['🌟', 'Stardust'], voidglass: ['🕳️', 'Voidglass'],
  stone_common: ['⚪💎', 'Common stone'], stone_uncommon: ['🟢💎', 'Uncommon stone'], stone_rare: ['🔵💎', 'Rare stone'], stone_epic: ['🟣💎', 'Epic stone'], stone_legendary: ['🟡💎', 'Legendary stone'] };
const CORE_RES = ['white_gel', 'purple_gel', 'food', 'essence'];
const NEED_NAME = { energy: 'Energy', food: 'Food', safety: 'Safety', belonging: 'Belonging', esteem: 'Esteem' };
const WISH = { energy: 'needs sleep', food: 'is hungry', safety: 'feels unsafe (hurt)', belonging: 'feels lonely', esteem: 'wants to prove itself' };
const TABS = [['colony', '🟢 Colony'], ['gacha', '🎰 Gacha'], ['parties', '👥 Parties'], ['dungeons', '🕳 Dungeons'],
  ['academy', '📚 Academy'], ['town', '🏠 Town'], ['people', '💞 Community'], ['guide', '📖 Guide'], ['about', 'ℹ️ About']];
const SUBS = {
  dungeons: [['descent', 'Hollow Descent'], ['scouting', 'Scouting'], ['pit', 'Gloop Pit (XP)'], ['rift', "Wayfarer's Rift (relics)"], ['quarry', 'Starfall Quarry (stones)'], ['places', 'More places'], ['hunts', 'Hunts & foraging'], ['wave', 'Wave simulation']],
  town: [['buildings', 'Buildings'], ['armory', 'Armory (gear)'], ['relics', 'Relics'], ['alchemy', 'Alchemy'], ['kitchen', 'Kitchen'], ['hospital', 'Hospital'], ['sacrifice', 'Merge & destroy']],
  academy: [['training', '🥋 Facilities & trainers'], ['library', '📚 Library & spells']],
  people: [['bonds', 'Couples & family'], ['keeper', 'Keeper'], ['council', 'Council'], ['records', 'Records']],
};
const DUNGEON_KINDS = ['main', 'grind', 'scout', 'adventure', 'quarry', 'mossy_burrows', 'stranded', 'rescue'];

let backend = null;
const S = { moreN: 100, state: null, tab: 'colony', sel: null, sort: 'power', filter: 'all', feed: [], modal: null, pull: null,
  council: null, pv: null, busy: false, ui: {}, backendName: '', sub: {}, dtab: 'overview', guide: null, about: null, stockOpen: false };

/* ---------------------------------------------------------------- helpers */
const sub = (t) => (S.sub && S.sub[t]) || SUBS[t][0][0];
const info = (tip) => `<button class="info" data-act="info" data-tip="${esc(tip)}" aria-label="More information">i</button>`;
const subnav = (t) => `<div class="seg">${SUBS[t].map(([k, n]) => `<button class="${sub(t) === k ? 'on' : ''}" data-act="sub" data-t="${t}" data-s="${k}">${n}</button>`).join('')}</div>`;
const onCouncil = () => S.tab === 'people' && sub('people') === 'council';

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = (k, d) => (S.ui[k] === undefined ? d : S.ui[k]);
const kindTitle = () => ({ pit: 'The Gloop Pit', delve: 'The Hollow Descent', skirmish: 'Wave simulation' })[S.state?.battle?.kind];
/* The slime icon is the menu button: a slime body with three large dots in a triangle. */
const SLIME_MENU = '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><defs><radialGradient id="sg" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#b9ffd9"/><stop offset="1" stop-color="#2fb878"/></radialGradient></defs><path d="M24 4C13 4 5 14 5 27c0 9 5 17 19 17s19-8 19-17C43 14 35 4 24 4z" fill="url(#sg)" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/><circle cx="24" cy="17" r="4.6" fill="#0d1f17"/><circle cx="16" cy="31" r="4.6" fill="#0d1f17"/><circle cx="32" cy="31" r="4.6" fill="#0d1f17"/></svg>';
const manualOn = () => !!S.ui.manual;
const cmdToggle = () => `<button class="btn small ${manualOn() ? 'primary' : ''}" data-act="toggle_manual" title="Fight turn by turn: every slime acts on its own turn. You can hand the fight back to the slimes at any time.">🎮 Take command: ${manualOn() ? 'ON' : 'off'}</button>`;
const num = (x, d = 0) => { const n = parseInt(x, 10); return Number.isFinite(n) ? n : d; };
const slimeById = (id) => S.state.slimes.find((s) => s.id === id);
/* The state carries a slim view of every slime; the open one's full view (the drawer's fields) is fetched when it is opened and the
   server then keeps it in every reply (the client tells it which card is open). */
async function needDetail(id) {
  const s = slimeById(id);
  if (!s || s.detail !== false || !backend || needDetail.busy === id) return;
  needDetail.busy = id;                                  // one fetch at a time per card
  let r; try { r = await backend.call('slime_detail', { id }); } catch (e) { r = null; } finally { needDetail.busy = null; }
  if (!r || !r.ok || S.sel !== id) return;
  const i = S.state.slimes.findIndex((x) => x.id === id);
  if (i >= 0) { S.state.slimes[i] = { ...r.result.slime, detail: true }; render(); }
}
const partyById = (id) => S.state.parties.find((p) => p.id === id);
const pct = (v, m) => Math.max(0, Math.min(100, m ? (100 * v) / m : 0));
const hashColor = (k) => { let h = 0; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 60% 62%)`; };
const cost = (c) => Object.entries(c || {}).map(([k, v]) => `${v} ${RES[k]?.[0] || k}`).join(' ');
const affordable = (c) => Object.entries(c || {}).every(([k, v]) => (S.state.wallet[k] || 0) >= v);
const stars = (n) => `<span class="stars" role="img" aria-label="${n} of 5 stars"><span aria-hidden="true">${'★'.repeat(n)}<span class="off">${'★'.repeat(5 - n)}</span></span></span>`;
const bar = (v, m, cls = '', label = '', right = '') => {
  const p = pct(v, m);
  const level = (cls === 'hp' || cls === 'need') ? (p < 25 ? 'lvl-low' : p < 55 ? 'lvl-mid' : 'lvl-ok') : '';
  return `${label ? `<div class="lab"><span>${label}</span><span>${right || `${Math.round(v)}/${Math.round(m)}`}</span></div>` : ''}<div class="bar ${cls} ${level}"><i style="width:${p}%"></i></div>`;
};
const elName = (k) => { const e = S.state.elements.list.find((x) => x.key === k); return e ? `${e.emoji} ${e.name}` : k; };
const chip = (t, c = '') => `<span class="chip ${c}">${t}</span>`;
const badge = (t, c = '') => `<span class="badge ${c}">${t}</span>`;

/* The face: asleep, else a strong feeling (>= 50) if there is one, else the mood label. */
function faceClass(s) {
  if (s.state === 'sleeping' || s.state === 'resting') return 'm-sleeping';
  const f = (s.feelings || [])[0];
  if (f && f.value >= 50) return 'f-' + f.key;
  return s.mood ? 'm-' + s.mood : 'm-okay';
}
/* What a slime is doing, in words: the Hospital ward and the Rest Area both use the 'resting' state inside the game. */
function stateLabel(s) {
  if (s.state === 'resting') return s.ward ? `🏥 hospital (${S.state.jobs.hospital.on_duty ? '+30%' : '+5%'} healing)` : '🛏️ resting';
  if (s.state === 'sleeping') return '😴 sleeping';
  return esc(s.state);
}
/* "Call back" for a slime that is resting, hunting, studying, foraging or at a post. Inside a dungeon it cannot be reached. */
function callBtn(s, label = true) {
  if (s.in_dungeon || DUNGEON_KINDS.includes(s.in_dungeon)) return '';
  const t = label ? ' Call back' : '';
  if (s.state === 'working' && s.job) return `<button class="btn small" data-act="stop_job" data-id="${s.id}" data-confirm="1" data-jn="${esc(s.job.name)}" title="Call ${esc(s.name)} off the ${esc(s.job.name)} post (the shift in progress is lost)">📞${t}</button>`;
  if (['resting', 'hunting', 'studying'].includes(s.state)) return `<button class="btn small" data-act="do" data-c="recall" data-id="${s.id}" title="${s.state === 'hunting' && s.job ? 'Call back from foraging: it goes straight back to its post' : s.state === 'resting' ? 'Take it out of the rest area' : 'Call it home'}">📞${t}</button>`;
  return '';
}
/* What an away slime is doing, in a few words (foraging, on a post, resting, hunting, drilling). */
function doing(s) {
  if (s.state === 'hunting') return s.job ? '🧺 foraging' : '🏞 hunting';
  if (s.state === 'working') return `👷 on post${s.job ? ': ' + esc(s.job.name) + ' L' + (s.job_levels?.[s.job.key] || 1) : ''}`;
  if (s.state === 'studying') return '📚 studying';
  if (s.state === 'resting' || s.state === 'sleeping') return stateLabel(s);
  return '';
}
/* A small badge on a slime's head saying what it is doing: its post (a chef's hat for the chef), the dungeon it is in, hunting,
   studying, resting or asleep. Nothing when it is simply at home. */
const PLACE_IC = { main: ['🕳️', 'in the Hollow Descent'], grind: ['🫧', 'in the Gloop Pit'], adventure: ['🧭', "in the Wayfarer's Rift"], quarry: ['⛏️', 'in Starfall Quarry'],
  mossy_burrows: ['🍄', 'in Mossy Burrows'], scout: ['🔭', 'scouting'], rescue: ['🛟', 'on a rescue'], wave: ['🌊', 'in the wave simulation'], stranded: ['🆘', 'stranded in the Descent'],
  train: ['🥋', 'training'], lab: ['🧪', 'in the lab'] };
const CHEF_HAT = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4.2 9.6C2.5 9.6 1.5 8.4 1.5 7c0-1.7 1.5-2.8 3-2.4C5 3 6.4 2 8 2s3 1 3.5 2.6c1.5-.4 3 .7 3 2.4 0 1.4-1 2.6-2.7 2.6V13.5H4.2z" fill="#fff" stroke="#6b6b6b" stroke-width=".9" stroke-linejoin="round"/><path d="M4.2 11.6h7.6" stroke="#9a9a9a" stroke-width=".9"/></svg>';
/* Two signs in one badge: the main one, with a small second one tucked at its corner (book + sword, chef's hat + basket). */
const duo = (main, small) => `<span class="ab-main">${main}</span><span class="ab-sub">${small}</span>`;
const discOf = (k) => (S.state?.disciplines || []).find((d) => d.key === k);
const elemOf = (k) => (S.state?.elements?.list || []).find((e) => e.key === k);
function actBadge(s) {
  let ic = '', tip = '', two = false;
  const jobIc = s.job ? (s.job.key === 'chef' ? CHEF_HAT : esc(s.job.emoji)) : '';
  const t = s.task || {};
  if (s.in_dungeon === 'train') {                                   // sparring or a party drill: the book and the style
    const d = discOf(s.train_style || s.discipline);
    [ic, tip, two] = d ? [duo('📖', d.emoji), `training ${d.style}`, true] : ['🥋', 'training', false];
  } else if (s.in_dungeon) [ic, tip] = PLACE_IC[s.in_dungeon] || ['🕳️', 'away in a dungeon'];
  else if (s.state === 'hunting') [ic, tip, two] = s.job ? [duo(jobIc, '🧺'), `${s.job.name}, out foraging`, true] : ['🏞️', 'hunting', false];
  else if (s.state === 'studying') {                                 // a drill shows its discipline; element study its element
    const d = t.discipline && discOf(t.discipline), e = t.element && elemOf(t.element);
    [ic, tip, two] = d ? [duo('📖', d.emoji), `drilling ${d.style}`, true] : e ? [duo('📖', e.emoji), `studying ${e.name}`, true] : ['📚', 'studying', false];
  } else if (s.state === 'resting') [ic, tip] = s.ward ? ['🏥', 'in the hospital'] : ['🛏️', 'in the Rest Area'];
  else if (s.state === 'sleeping') [ic, tip] = ['💤', 'asleep'];
  else if (s.job) [ic, tip] = [jobIc, `${s.job.name}${s.state === 'working' ? ' (on shift)' : ''}`];
  return ic ? `<span class="actb${two ? ' duo' : ''}" title="${esc(s.name)}: ${esc(tip)}">${ic}</span>` : '';
}
function avatar(s, cls = '') {
  const small = /(^|\s)(sm|xs|list)(\s|$)/.test(cls);             // 'list' = a colony card: the 64 px size, drawn light
  if (small) {               // lists and small faces: the light SVG (roadmap 113)
    const st = s.state === 'sleeping' || s.state === 'resting' ? s.state : '';
    return `<div class="blob svgav ${st} ${cls}">${SVG_AV.renderLight(svgCfg(s))}${cls.includes('nobadge') ? '' : actBadge(s)}</div>`;
  }
  const c = s.color || CLASS_COLORS[s.archetype] || hashColor(s.archetype);
  const st = s.state === 'sleeping' || s.state === 'resting' ? s.state : '';
  const g = AV.gear(s.archetype, s.rarity, { stage: s.stage, disc: s.spec && s.spec.disc, cm: !!(s.prof && s.prof.value >= 100), hm: !!(s.prof && s.prof.hybrid && s.prof.hybrid.value >= 100) });                     // class gear that grows with rarity (avatars.js); a mod class keeps its emoji
  return `<div class="blob ${s.rarity} ${st} ${cls} ${faceClass(s)} ${g.front ? 'geared' : ''}" style="--c:${c}">${g.back || ''}<div class="body"><i></i><i></i></div><div class="mouth"></div>${g.front || `<span class="em">${s.emoji}</span>`}${cls.includes('nobadge') ? '' : actBadge(s)}</div>`;
}
/* The big avatar (slime card): the layered SVG from avatar-svg.js, with the face chosen from the slime's state and feelings. A class the
   SVG does not know (a mod) is drawn in its own colour with its emoji in place of the hat. */
function svgEmotion(s) {
  if (s.state === 'sleeping' || s.state === 'resting') return 'sleeping';
  const f = (s.feelings || [])[0];
  if (f && f.value >= 50) {
    const face = { anger: 'angry', determination: 'determined', fear: 'scared', dread: 'scared', anxiety: 'scared', pride: 'proud',
      joy: 'joyful', affection: 'joyful', wonder: 'joyful', sadness: 'sad', loneliness: 'sad', guilt: 'sad' }[f.key];
    if (face) return face;
  }
  return s.mood === 'miserable' ? 'miserable' : s.mood === 'grumpy' ? 'sad' : 'happy';
}
function svgCfg(s) {
  const p = s.prof || {}, h = p.hybrid || {};
  return { cls: s.archetype, rarity: s.rarity, stars: s.stars || 1, stage: Math.min(2, s.stage || 0), emotion: svgEmotion(s),
    hybrid: s.spec && s.spec.disc ? s.spec.disc : null, capstone: !!((p.earned && p.value >= 70) || (h.capstone && h.capstone.usable)),
    mastery: (p.value || 0) >= 100, hybridMastery: (h.value || 0) >= 100,
    color: CLASS_COLORS[s.archetype] || hashColor(s.archetype), emoji: s.emoji, tint: s.color || '' };   // colour and emoji: a mod class; tint: the player's colour
}
function bigAvatar(s) {
  return `<span class="figwrap bigsvg">${SVG_AV.render(svgCfg(s))}${ptag(s)}</span>`;
}
/* The pull reveal: the full SVG at 96 px. */
const pullAvatar = (s) => `<span class="pullsvg">${SVG_AV.render(svgCfg(s))}</span>`;
/* The three-digit power tag (001-999) shown beside a slime's figure; the full number and parts are on its card. */
const ptag = (s) => `<span class="ptag t${Math.min(4, Math.floor(s.power_tag / 250) + 1)}" title="Total power ${s.power}">⚡${String(s.power_tag).padStart(3, '0')}</span>`;
const figure = (s, cls = '') => `<span class="figwrap">${avatar(s, cls)}${ptag(s)}</span>`;
function ghost(g) { // graveyard entry: the full SVG, asleep and faded
  return `<span class="ghostsvg">${SVG_AV.render({ cls: g.archetype, rarity: g.rarity, stars: g.stars || 1, stage: 0, emotion: 'sleeping', color: CLASS_COLORS[g.archetype] || hashColor(g.archetype) })}</span>`;
}

/* ---------------------------------------------------------------- sound: tiny synthesized effects (no audio files), off with the speaker chip */
const SFX = {
  on: (() => { try { return localStorage.getItem('slimegacha.sound') !== 'off'; } catch (e) { return true; } })(),
  ctx: null,
  hush: false,                                             // true while an ad plays (ads.js)
  tone(freq, dur = 0.12, type = 'sine', at = 0, vol = 0.08, slide = 0) {
    if (!this.on || this.hush) return;
    try {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = this.ctx || new C();
      const t0 = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
      g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(this.ctx.destination); o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* audio may be blocked */ }
  },
  play(name) {
    const n = { pull: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.14, 'triangle', i * 0.07)),
      rare: () => [523, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', i * 0.08, 0.07)),
      epic: () => [392, 587, 784, 1175].forEach((f, i) => this.tone(f, 0.18, 'sine', i * 0.09, 0.07)),
      legendary: () => [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 'triangle', i * 0.1, 0.08)),
      win: () => [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'square', i * 0.09, 0.05)),
      lose: () => [330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', i * 0.12, 0.05)),
      hit: () => this.tone(180, 0.12, 'square', 0, 0.07, 0.4),
      ok: () => this.tone(660, 0.07, 'sine', 0, 0.05), err: () => this.tone(150, 0.15, 'sawtooth', 0, 0.05) }[name];
    if (n) n();
  },
  toggle() { this.on = !this.on; try { localStorage.setItem('slimegacha.sound', this.on ? 'on' : 'off'); } catch (e) { /* ignore */ } if (this.on) this.play('ok'); },
  after(cmd, res) {
    if (!this.on || !res) return;
    if (!res.ok) return this.play('err');
    const bs = (res.result && res.result.battle) || [];
    if (cmd === 'pull' || (cmd === 'ad_reward' && res.result?.pulled)) {
      const pulled = res.result?.pulled || [];
      const best = ['legendary', 'epic', 'rare'].find((r) => pulled.some((s) => s.rarity === r));
      this.play(best || 'pull');
    }
    else if (bs.length) this.play(bs[bs.length - 1].victory ? 'win' : 'lose');
    else if (cmd.startsWith('battle_')) this.play('hit');
    else if (cmd !== 'state') this.play('ok');
  },
};

const MOTION = {
  on: (() => { try { return localStorage.getItem('slimegacha.motion') !== 'off'; } catch (e) { return true; } })(),
  reduced() { return !this.on || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); },
  toggle() { this.on = !this.on; try { localStorage.setItem('slimegacha.motion', this.on ? 'on' : 'off'); } catch (e) { /* ignore */ } document.documentElement.classList.toggle('motion-off', !this.on); if (this.on) SFX.play('ok'); },
  apply() { document.documentElement.classList.toggle('motion-off', !this.on); },
};

/* ---------------------------------------------------------------- persistence + api */
const LS_BAK = 'slimegacha.save.bak', LS_PREV = 'slimegacha.save.prev', LS_DAMAGED = 'slimegacha.save.damaged';
const LS_LEGACY = 'slimegacha.legacy';
/* The save is written after every action; every five minutes the save it replaces is kept as a backup, so a damaged save can be rolled back. */
/* The save is large (about 1 MB at 200 slimes), so it is written to storage at most every 3 seconds, and at once when the page is hidden or closed;
   S.lastSave always holds the newest one in memory. */
function saveLocal(save) {
  S.lastSave = save;
  S.dirty = true;
  if (S.saveTimer) return;
  S.saveTimer = setTimeout(flushSave, 3000);
}
function flushSave() {
  clearTimeout(S.saveTimer); S.saveTimer = null;
  if (!S.dirty || !S.lastSave) return;
  S.dirty = false;
  const save = S.lastSave;
  try {
    if (Date.now() - (S.bakAt || 0) > 300000) { const prev = localStorage.getItem(LS_KEY); if (prev) { localStorage.setItem(LS_BAK, prev); S.bakAt = Date.now(); } }
    const at = Date.now();
    const text = JSON.stringify({ save, at, tab: S.tabId });
    localStorage.setItem(LS_KEY, text);
    if (localStorage.getItem(LS_KEY) !== text) throw new Error('write did not stick');
    S.myAt = at;
    S.saveFailed = false;
  } catch (e) {                                   // storage blocked, full or private: say so, the colony is only in memory
    if (!S.saveFailed) toast('Could not save in this browser. Export your colony now.', true);
    S.saveFailed = true;
  }
}
/* Two tabs on one colony would overwrite each other's progress: every write is stamped with this tab's id, and a tab that sees a newer
   write from another tab stops acting (a banner offers to take over with the latest save). */
S.tabId = Math.random().toString(36).slice(2);
function otherTabWrote() {
  try { const r = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); return !!(r && r.tab && r.tab !== S.tabId && r.at > (S.myAt || 0)); } catch (e) { return false; }
}
try { S.myAt = (JSON.parse(localStorage.getItem(LS_KEY) || 'null') || {}).at || 0; } catch (e) { S.myAt = 0; }       // whatever is stored when this tab opens counts as seen
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSave(); });
window.addEventListener('pagehide', flushSave);
window.addEventListener('storage', (e) => { if (e.key === LS_KEY && otherTabWrote()) { S.otherTab = true; if (S.state) render(); } });
const rawLocal = (key = LS_KEY) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
function loadLocal(key = LS_KEY) { try { const r = rawLocal(key); return r ? JSON.parse(r).save : null; } catch (e) { return null; } }

function toast(msg, err = false) {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.textContent = I18N.tr(msg);
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.remove(), err ? 5200 : 3600);
}
function pushLog(lines) {
  const stamp = S.state ? `D${S.state.day + 1} ${String(S.state.tick % 24).padStart(2, '0')}h` : '';
  for (const l of lines) S.feed.unshift(`${stamp} · ${I18N.tr(l)}`);
  S.feed = S.feed.slice(0, 120);
}

/* The save as it is right now: what the last response carried, else the browser copy, else ask the game for it. */
async function currentSave() {
  let save = S.lastSave || loadLocal();
  if (!save) { try { const r = await backend.call('state', {}); save = r && r.save; } catch (e) { /* no game yet */ } }
  return save || null;
}
/* The playtest recorder (off by default): a switch that warns about the save growing, its size, export and clear. */
function playlogPanel() {
  const pl = S.state.playlog;
  if (!pl) return '';
  const big = pl.kb > pl.max_kb * 0.66;
  return `<h4 style="margin:6px 0 0">Playtest recorder ${info('For playtesting: writes every fight (where, the party and its gear, by hand or auto, the result, rounds, deaths, HP and pools left) and Descent entries, exits, retreats and camps into the save, so you can export the log and share it. Off by default because it makes the save bigger.')}</h4>
      <div class="row"><button class="btn small ${pl.on ? 'primary' : ''}" data-act="playlog_toggle" data-on="${pl.on ? 0 : 1}">🧪 Recorder ${pl.on ? 'on' : 'off'}</button>
        <small class="${big ? 'bad' : 'mute'}">${pl.n} entr${pl.n === 1 ? 'y' : 'ies'} · ~${pl.kb} KB${big ? ' — getting big: export and clear it' : ''}</small></div>
      ${pl.n ? `<div class="row"><button class="btn small" data-act="playlog_export">⬇ Export playtest log</button><button class="btn small danger" data-act="playlog_clear">🗑 Clear the log</button></div>` : ''}`;
}
/* Hand a JSON file to the player: the share sheet where there is one, else a download. */
async function shareJson(obj, name, title) {
  const text = JSON.stringify(obj);
  let file = null;
  try { file = new File([text], name, { type: 'application/json' }); } catch (e) { /* old browser */ }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(() => a.remove(), 1000); setTimeout(() => URL.revokeObjectURL(url), 120000);
    return true;
  } catch (e) { toast('Export failed.', true); return false; }
}
/* Export: the share sheet where there is one (iPhone: "Save to Files"), else a download link added to the page (Safari needs
   it attached) and kept alive long enough; the text can also be copied. */
async function exportSave() {
  /* iPhone Safari only opens the share sheet inside the tap itself: take the save without waiting (the last response, else the
     browser copy) and call share() before any await. Only a game with no save yet has to ask the backend first. */
  let save = S.lastSave || loadLocal();
  if (!save) save = await currentSave();
  if (!save) return toast('Nothing to export yet: play a little first.', true);
  const text = JSON.stringify(save), name = `slime-gacha-save-day${S.state?.day ?? ''}.json`;
  let file = null;
  try { file = new File([text], name, { type: 'application/json' }); } catch (e) { /* old browser */ }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Slime Gacha save' }); lsSet(LS_EXPORT, Date.now()); return toast('Save shared.'); }
    catch (e) { if (e && e.name === 'AbortError') return; /* otherwise fall through to a download */ }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios) { window.open(url, '_blank'); toast('The save opened in a new tab: use Share > Save to Files. Or use “Copy save text”.'); }
    else {
      const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click();
      setTimeout(() => a.remove(), 1000);
      toast('Save exported. If nothing downloaded, use “Copy save text”.');
    }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    lsSet(LS_EXPORT, Date.now());
  } catch (e) { toast('Export failed: use “Copy save text” instead.', true); }
}
async function act(cmd, args = {}, opt = {}) {
  if (S.busy) return null;
  if (S.state && cmd !== 'state' && (S.otherTab || otherTabWrote())) { S.otherTab = true; render(); return null; }
  S.busy = true;
  if (opt.slow) { const v = document.createElement('div'); v.className = 'busy-veil'; v.id = 'veil'; v.innerHTML = '<div class="spin"></div>'; document.body.appendChild(v); }
  let res;
  try { res = await backend.call(cmd, { ...args, _sel: S.sel }); } catch (e) { toast('Connection problem: ' + e.message, true); res = null; }
  S.busy = false;
  document.getElementById('veil')?.remove();
  if (!res) { render(); return null; }
  if (res.state) S.state = res.state;
  SFX.after(cmd, res);
  if (res.ok) {
    if (res.save) saveLocal(res.save);
    pushLog(res.log || []);
    const b = res.result?.battle;
    if (!(b && b.length && !opt.noBattle)) (res.log || []).slice(0, 3).forEach((l) => toast(l.length > 140 ? l.slice(0, 137) + '…' : l));
    if (b && b.length && !opt.noBattle) S.modal = { type: 'battle', battles: b, title: opt.title || 'Battle report', summary: res.log };
    if (res.result?.pulled) { S.pull = res.result.pulled; S.pullAt = Date.now(); }
  } else toast(res.error || 'Something went wrong.', true);
  if (onCouncil()) await loadCouncil(false);
  render();
  return res;
}
async function loadAbout() {
  if (S.about) { render(); return; }
  const r = await backend.call('about', {});
  if (r.ok) S.about = r.result;
  render();
}
async function loadGuide() {
  if (S.guide) { render(); return; }
  const r = await backend.call('guide', {});
  if (r.ok) { S.guide = r.result.sections; }
  render();
}
/* (i) tooltips: hover or focus to read, click to pin */
let tipEl = null, tipPin = null;
function showTip(el) {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'tip'; document.body.appendChild(tipEl); }
  tipEl.textContent = el.dataset.tip; tipEl.style.display = 'block';
  const r = el.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 24);
  tipEl.style.width = w + 'px';
  tipEl.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px';
  const below = r.bottom + 8 + tipEl.offsetHeight < window.innerHeight;
  tipEl.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - 8 - tipEl.offsetHeight)) + 'px';
}
function hideTip() { if (tipEl) tipEl.style.display = 'none'; tipPin = null; }
function toggleTip(el) { if (tipPin === el.dataset.tip && tipEl && tipEl.style.display === 'block') hideTip(); else { showTip(el); tipPin = el.dataset.tip; } }
document.addEventListener('mouseover', (e) => { const i = e.target.closest && e.target.closest('button.info'); if (i && !tipPin) showTip(i); });
document.addEventListener('mouseout', (e) => { const i = e.target.closest && e.target.closest('button.info'); if (i && !tipPin) hideTip(); });
document.addEventListener('focusin', (e) => { const i = e.target.closest && e.target.closest('button.info'); if (i) showTip(i); });
document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.plan) { S.planOpen = S.planOpen || {}; S.planOpen[d.dataset.plan] = d.open; } }, true);   // keep a plan editor open across re-renders
document.addEventListener('click', (e) => { if (!(e.target.closest && e.target.closest('button.info'))) hideTip(); }, true);
async function loadCouncil(rerender = true) {
  if (!S.state?.slimes.length) { S.council = null; if (rerender) render(); return; }     // an empty colony still shows the Council tab
  const r = await backend.call('council', {});
  if (r.ok) S.council = r.result;
  if (rerender) render();
}

function loadLegacy() { try { return JSON.parse(localStorage.getItem(LS_LEGACY) || '[]'); } catch (e) { return []; } }
function pushLegacy(entry) { try { const a = loadLegacy(); a.unshift(entry); localStorage.setItem(LS_LEGACY, JSON.stringify(a.slice(0, 20))); } catch (e) { /* ignore */ } }
function runSummary() {
  const st = S.state; if (!st) return null;
  const slimes = st.slimes || [];                     // the living colony; the dead are in the graveyard
  const top = [...slimes].sort((a,b)=> (b.power||0)-(a.power||0) || b.level-a.level)[0];
  const byRarity = {};
  for (const s of slimes) byRarity[s.rarity] = (byRarity[s.rarity]||0)+1;
  const ach = (st.keeper?.achievements || []).filter((a) => a.done).length;
  return {
    at: Date.now(), day: (st.day||0)+1, tick: st.tick||0,
    best_floor: st.dungeon?.best_floor || 0, slimes: slimes.length, alive: slimes.length, dead: st.fallen ?? (st.graveyard || []).length,
    merged: st.keeper?.gentle?.sacrifices || 0, keeper_level: st.keeper?.level || 1,
    achievements: ach, top: top ? { name: top.name, level: top.level, rarity: top.rarity, class_name: top.class_name } : null,
    byRarity,
  };
}
function retireModal() {
  const sum = runSummary(); if (!sum) return '';
  const legacy = loadLegacy();
  const rar = ['legendary','epic','rare','uncommon','common'].filter((r)=>sum.byRarity[r]).map((r)=>`${r} ${sum.byRarity[r]}`).join(', ');
  return `<div class="scrim" style="z-index:55" data-act="closemodal"></div><div class="modal" style="width:min(560px,94vw)"><header><h3 style="margin:0">📜 Colony Chronicle</h3><button class="btn small" data-act="closemodal">✕</button></header>
    <div class="body stack">
      <p class="mute">A snapshot of this playthrough. Retiring starts a fresh colony (your current save is backed up first).</p>
      <div class="kv">
        <div><b>${sum.day}</b><span>Day</span></div>
        <div><b>${sum.best_floor}</b><span>Best floor</span></div>
        <div><b>${sum.slimes}</b><span>Slimes</span></div>
        <div><b>${sum.dead}</b><span>Fallen</span></div>
        <div><b>${sum.merged}</b><span>Merged</span></div>
        <div><b>${sum.keeper_level}</b><span>Keeper Lv</span></div>
        <div><b>${sum.achievements}</b><span>Achievements</span></div>
      </div>
      ${sum.top ? `<div class="panel flat"><b>Champion:</b> ${esc(sum.top.name)} <span class="mute">Lv ${sum.top.level} ${esc(sum.top.class_name)} (${esc(sum.top.rarity)})</span></div>` : ''}
      ${rar ? `<div class="mute">Roster by rarity: ${esc(rar)}</div>` : ''}
      ${legacy.length ? `<details><summary class="mute">Past colonies (${legacy.length})</summary><div class="stack" style="margin-top:8px">${legacy.slice(0,5).map((r)=>`<div class="panel flat"><b>Day ${r.day}</b> · floor ${r.best_floor} · ${r.slimes} slimes · ${r.dead} fallen${r.top?` · champion ${esc(r.top.name)}`:''}</div>`).join('')}</div></details>` : ''}
      <div class="row" style="margin-top:8px">
        <button class="btn" data-act="export">⬇ Export save</button>
        <button class="btn danger" data-act="retire_confirm">🗑 Retire & start new colony</button>
      </div>
      <small class="mute">Retiring keeps a local run history on this device and backs up your save before clearing it. Legacy bonuses/carryover can be layered on top of this later.</small>
    </div></div>`;
}
const confirmThen = (msg, fn) => { if (window.confirm(msg)) fn(); };

/* ---------------------------------------------------------------- top-level render */
/* Every render rebuilds the page, so anything the user was in the middle of is carried across: the scroll position of every scrolled
   box (the top bar, the tab bar, lists, dialogs) and the text box being typed in, with its cursor. Boxes are matched by their path in
   the page, so the same box in the new page gets the same position. */
function pathOf(el, root) {
  const p = [];
  for (let n = el; n && n !== root; n = n.parentElement) p.push([...n.parentElement.children].indexOf(n));
  return p.join('.') + ':' + el.tagName + '.' + el.className;
}
function captureView(root) {
  const scrolls = [], focused = document.activeElement;
  root.querySelectorAll('*').forEach((el) => { if ((el.scrollLeft || el.scrollTop) && el !== document.documentElement) scrolls.push([pathOf(el, root), el.scrollLeft, el.scrollTop]); });
  let focus = null;
  if (focused && focused.dataset && focused.dataset.ui && root.contains(focused)) {
    let s = null, e = null;
    try { s = focused.selectionStart; e = focused.selectionEnd; } catch (err) { /* number and select boxes have no selection */ }
    focus = { ui: focused.dataset.ui, tag: focused.tagName, s, e };
  }
  return { scrolls, focus };
}
function restoreView(root, v) {
  if (v.scrolls.length) {
    const want = new Map(v.scrolls.map((x) => [x[0], x]));
    root.querySelectorAll('*').forEach((el) => {
      if (!el.scrollWidth && !el.scrollHeight) return;
      const w = want.get(pathOf(el, root));
      if (w) { el.scrollLeft = w[1]; el.scrollTop = w[2]; }
    });
  }
  if (v.focus) {
    const el = [...root.querySelectorAll(`[data-ui="${v.focus.ui}"]`)].find((x) => x.tagName === v.focus.tag);
    if (el) {
      el.focus({ preventScroll: true });
      if (v.focus.s != null) { try { el.setSelectionRange(v.focus.s, v.focus.e); } catch (err) { /* not a text box */ } }
    }
  }
}
function render() {
  const app = document.getElementById('app');
  const view = captureView(app);
  renderNow();
  restoreView(app, view);
  TOUR.paint();
  ADS.banners(!!S.state && !S.state.battle && !S.finale && !S.modal && !S.sel && TOUR.i < 0);   // never over a fight, a window or the tutorial
  if (S.state && (S.state.battle || S.finale)) requestAnimationFrame(() => {
    ARENA.play(S.state.battle || S.finale);
    const t = S.ui.pick && document.querySelector('.arena .unit.targetable');      // a big party: bring the first target into view
    if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}
function renderNow() {
  const app = document.getElementById('app');
  if (!S.state) { app.innerHTML = welcome(); return; }
  if (S.state !== S._seen) { S._seen = S.state; S.stateAt = Date.now(); }   // the moment the timers were measured
  const fin = S.state.battle_end;                     // a fight led by hand just ended: show its last blows before the report
  if (fin && fin !== S._endSeen && !S.state.battle && fin.kind === 'delve' && S.ui.campAfter && fin.victory) {
    const pid = S.ui.campPid || fin.pid; S.ui.campAfter = false;              // the party asked to camp after this floor
    setTimeout(() => act('delve_camp', { pid, hours: num(ui('camp_h', 6), 6) }), 50);
  }
  if (fin && fin !== S._endSeen && !S.state.battle) {
    S._endSeen = fin; S.finale = fin; clearTimeout(S.finaleT);
    const steps = (fin.fx || []).filter((e) => e.n > ARENA.lastFx).length;
    S.finaleT = setTimeout(() => { S.finale = null; render(); }, Math.max(1500, Math.min(3600, 900 + steps * 260)));
  }
  if (S.state.reports && S.state.reports.length && !S.modal && !S.state.battle) {          // a party is back: its report opens by itself
    const r = S.state.reports[0];
    S.modal = { type: 'battle', battles: r.battles, title: `📜 ${r.title} — report`, summary: r.summary, report_id: r.id };
  }
  const keep = S.nextScroll != null ? S.nextScroll : window.scrollY;
  S.nextScroll = null;
  const st = S.state;
  const fp = st.free_pull;
  const clk = st.clock;
  const stock = Object.entries(st.wallet).filter(([k, v]) => !CORE_RES.includes(k) && v > 0);
  const tabChanged = S._renderedTab !== S.tab;
  S._renderedTab = S.tab;
  app.innerHTML = `
  <header class="top">
    <button class="menubtn" data-act="menu" aria-label="Menu and settings" title="Menu and settings">${SLIME_MENU}</button>
    <div class="logo">Slime Gacha</div>
    <div class="topscroll">
      ${Object.entries(st.wallet).filter(([k]) => CORE_RES.includes(k)).map(([k, v]) => chip(`${RES[k]?.[0] || ''} <b>${v}</b>`, k === 'white_gel' ? 'white' : k === 'purple_gel' ? 'purple' : '')).join('')}
      ${stock.length ? `<button class="chip chipbtn" data-act="stock" title="Materials, stones and herbs">🎒 ${stock.length}</button>` : ''}
      ${chip(`Day <b>${st.day + 1}</b> · ${String(st.tick % 24).padStart(2, '0')}:00`)}
      ${clk.mode === 'live' ? chip(`⏱ live ×${clk.rate_now}`, 'info') : ''}
      ${fp.available ? chip('🎁 free pull', 'ok') : ''}
      <button class="chip chipbtn" data-act="sound" aria-label="Sound effects" title="Sound effects on/off">${SFX.on ? '🔊' : '🔇'}</button>
      <button class="chip chipbtn" data-act="motion" aria-label="Animations" title="Animations on/off">${MOTION.on ? '🎞️' : '⏸️'}</button>
      ${st.stress >= 0.1 ? chip(`😖 ${st.stress}`, 'bad') : ''}
    </div>
  </header>
  ${S.stockOpen ? `<div class="popover" id="stockpop"><div class="row" style="gap:6px">${stock.map(([k, v]) => chip(`${RES[k]?.[0] || ''} ${RES[k]?.[1] || k}: <b>${v}</b>`)).join('')}</div></div>` : ''}
  <nav class="tabs">${TABS.map(([k, n]) => `<button class="${S.tab === k ? 'on' : ''}" data-act="tab" data-t="${k}">${n}${tabBadge(k)}</button>`).join('')}</nav>
  ${liveBar()}
  ${awayBar()}
  ${notices()}
  <main class="${tabChanged && !MOTION.reduced() ? 'tab-enter' : ''}">${tabContent()}</main>
  ${clk.mode === 'turn' ? `<div class="timebar" role="group" aria-label="Pass time"><button data-act="wait" data-h="1">+1h</button><button data-act="wait" data-h="4">+4h</button><button data-act="wait" data-h="24">+1 day</button></div>` : ''}
  <section style="padding:0 16px 20px;max-width:1280px;margin:0 auto;width:100%"><details><summary class="mute">Event log</summary><div class="feed">${S.feed.map((l) => `<div>${esc(l)}</div>`).join('') || '<small>Nothing yet.</small>'}</div></details></section>
  ${S.sel && slimeById(S.sel) ? `<div class="scrim" data-act="closesel"></div>${drawer(slimeById(S.sel))}` : ''}
  ${S.state.battle ? ARENA.render(S.state.battle) : S.finale ? ARENA.render(S.finale, true) : ''}
  ${S.modal && !S.finale ? modalHtml() : ''}`;
  applyScene();
  declutter();
  a11y(app);
  backTrap();
  I18N.apply(app);
  window.scrollTo(0, keep);
}
/* Opt-in reward ads (portal builds only, ads.js): small buttons under the pulls, never in the way, gone when no ad can play. */
function adRow(st) {
  if (!ADS.canReward() && !ADS.busy()) return '';
  const a = st.ads || { pull: 0, gel: 0, gel_amount: 25 }, wait = ADS.busy() ? 'disabled' : '';
  const left = (n) => n ? `${n} left today` : 'back tomorrow';
  return `<div class="adrow"><span class="mute">📺 Optional:</span>
    <button class="btn small" data-act="ad" data-k="pull" ${a.pull && !wait ? '' : 'disabled'}>Watch an ad for an extra free pull <small>(${left(a.pull)})</small></button>
    <button class="btn small" data-act="ad" data-k="gel" ${a.gel && !wait ? '' : 'disabled'}>Watch an ad for +${a.gel_amount} ⚪ <small>(${left(a.gel)})</small></button>
    ${info('Ads are always optional. Everything they give can be earned without them, and an ad that fails or is blocked changes nothing.')}</div>`;
}
/* The drawing behind the page (Cozy look): one per screen; the Descent shows the layer of the deepest floor reached; fights stay plain. */
const DESCENT_LAYERS = [10, 20, 35, 50, 65, 85];       // last floor of layers 1-6; anything deeper is layer 7, Mother's Hollow
function sceneName() {
  const st = S.state;
  if (!st || st.battle || S.finale) return 'plain';
  if (S.tab === 'gacha') return 'gacha';
  if (S.tab === 'parties') return 'parties';
  if (S.tab === 'academy') return sub('academy') === 'library' ? 'library' : 'training';
  if (S.tab === 'people') { const s = sub('people'); return `people-${SUBS.people.some(([k]) => k === s) ? s : 'bonds'}`; }
  if (S.tab === 'guide' || S.tab === 'about') return S.tab;
  if (S.tab === 'town') { const s = sub('town'); return `town-${SUBS.town.some(([k]) => k === s) ? s : 'armory'}`; }   // town() shows the Armory for an unknown sub-tab
  if (S.tab === 'dungeons') {
    const s = sub('dungeons');
    if (s === 'scouting') return 'scout';
    if (s === 'wave') return 'arena';
    if (['pit', 'rift', 'quarry', 'places', 'hunts'].includes(s)) return s;
    if (s === 'descent') {
      const d = st.dungeon || {};
      const deep = Math.max(d.best_floor || 0, ...Object.values(d.delves || {}).map((v) => v.floor || 0));
      const i = DESCENT_LAYERS.findIndex((f) => deep <= f);
      return `descent-${i < 0 ? 7 : i + 1}`;
    }
  }
  return 'colony';
}
function applyScene() {
  const root = document.documentElement;
  if (!root.dataset.look) return;
  const sc = sceneName();
  if (root.dataset.scene === sc) return;
  const fade = root.dataset.scene && sc !== 'plain' && root.dataset.scene !== 'plain' && !MOTION.reduced();
  root.dataset.scene = sc;
  if (fade) { root.classList.remove('scene-in'); void root.offsetWidth; root.classList.add('scene-in'); }
}
function tabBadge(k) {
  const st = S.state;
  if (k === 'people' && (st.conflicts.length || st.vice_challenge)) return `<span class="n">${st.conflicts.length + (st.vice_challenge ? 1 : 0)}</span>`;
  if (k === 'gacha' && st.free_pull.available) return '<span class="n">1</span>';
  if (k === 'dungeons' && Object.keys(st.dungeon.delves).length) return '<span class="n">!</span>';
  return '';
}
function tabContent() {
  return { colony, gacha, parties, dungeons, academy, town, people, guide, about }[S.tab]();
}

/* Live time: countdowns for parties that are away (wall clock, dilated). */
function liveBar() {
  const st = S.state, clk = st.clock;
  if (clk.mode !== 'live') return '';
  const rate = clk.rate_now || clk.lobby_rate;
  const mins = (h) => { const m = Math.round(h / rate * 60); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`; };
  return `<div class="livebar"><span>⏱ Live time — lobby ×${clk.lobby_rate}; inside the Descent time runs ×${clk.dilation?.main ?? 1} faster${rate ? ` · now ×${rate}` : ''}</span></div>`;
}

/* ---- timers for everything that keeps slimes away (hunts, study, dungeon trips, scouting, the Descent) ----
   Live mode: a real-time countdown that ticks every second; turn mode: the game hours left (advance time to finish). */
const fmtSec = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`; };
const awayItems = () => (S.state && S.state.away) || [];
const awayOf = (id) => awayItems().find((a) => a.ids.includes(id));
function etaHtml(a) {
  if (a.kind === 'delve' && a.ready) return '<span class="eta">ready for the next floor</span>';
  if (a.real_sec != null) {
    const left = a.real_sec - (Date.now() - (S.stateAt || Date.now())) / 1000;
    return `<span class="eta" data-sec="${a.real_sec}">${fmtSec(left)}</span>`;
  }
  if (a.hours != null) return `<span class="eta">${Math.ceil(a.hours)}h left</span>`;
  return `<span class="eta">${a.kind === 'job' ? 'at work' : 'inside'}</span>`;
}
/* The Away bar is a row of small icons (one per kind of absence, with how many slimes); tap it for the full list with timers. */
function awayBar() {
  const items = awayItems();
  if (!items.length) return '';
  const icon = (a) => (a.label.match(/^\S+/) || ['⏳'])[0];
  const groups = new Map();
  items.forEach((a) => { const k = icon(a); const g = groups.get(k) || { n: 0, tips: [] }; g.n += a.names.length; g.tips.push(`${a.label.replace(/^\S+\s*/, '')}: ${a.names.join(', ')}${a.hours != null ? ` (${Math.ceil(a.hours)}h left)` : ''}`); groups.set(k, g); });
  const soon = items.filter((a) => a.hours != null && a.hours > 0).sort((x, y) => x.hours - y.hours)[0];
  const open = S.awayOpen;
  return `<div class="awaybar"><button class="chip chipbtn" data-act="away_toggle" title="Show or hide the details">⏳ Away ${items.reduce((n, a) => n + a.names.length, 0)} ${open ? '▴' : '▾'}</button>
    ${[...groups.entries()].map(([k, g]) => `<button class="chip chipbtn" data-act="away_toggle" title="${esc(g.tips.join('\n'))}">${k} ${g.n}</button>`).join('')}
    ${soon ? `<small class="mute">next back in ~${Math.ceil(soon.hours)}h</small>` : ''}</div>
    ${open ? `<div class="awaybar awaydetail">${items.map((a) => `<span class="chip" title="${esc(a.names.join(', '))}">${esc(a.label)} · ${esc(a.names.slice(0, 3).join(', '))}${a.names.length > 3 ? ` +${a.names.length - 3}` : ''} · ${etaHtml(a)}</span>`).join('')}</div>` : ''}`;
}
let syncSoon = 0;
function tickEtas() {
  if (!S.state) return;
  let expired = false;
  document.querySelectorAll('.eta[data-sec]').forEach((el) => {
    const left = Number(el.dataset.sec) - (Date.now() - (S.stateAt || Date.now())) / 1000;
    el.textContent = left > 0 ? fmtSec(left) : 'any moment…';
    if (left <= 0) expired = true;
  });
  if (expired && Date.now() - syncSoon > 8000) { syncSoon = Date.now(); syncLive(true); }
}
setInterval(tickEtas, 1000);

/* Calm the page: long explanatory paragraphs under headings become (i) tooltips; dungeons say only whether death is possible. */
const DEATH = [[/Hollow Descent/, true, 'Death is permanent'], [/Scouting/, true, 'The whole party is lost if scouting fails'],
  [/Skirmish/, true, 'Death is permanent'], [/Gloop Pit/, false, ''], [/Wayfarer/, false, '']];
/* Keyboard and screen-reader access: clickable divs (slime cards, rows) become focusable buttons that Enter / Space open, and the
   dialogs (drawer, modal, battle arena) get roles and keep Tab inside while they are open. */
/* Android / browser Back closes the open card or dialog instead of leaving the game. */
let backPushed = false;
function backTrap() {
  const open = !!(S.modal || S.sel);
  if (open && !backPushed) { try { history.pushState({ sg: 1 }, ''); backPushed = true; } catch (e) { /* ignore */ } }
  else if (!open && backPushed) { backPushed = false; try { if (history.state && history.state.sg) history.back(); } catch (e) { /* ignore */ } }
}
window.addEventListener('popstate', () => { if (backPushed) { backPushed = false; if (S.modal) A.closemodal(); else if (S.sel) A.closesel(); } });
let dialogKey = '';
function a11y(root) {
  root.querySelectorAll('[data-act]:not(button):not(a):not(input):not(select):not(label):not(summary)').forEach((el) => {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
  });
  const dlg = root.querySelector('.modal, .drawer, .arena-wrap .arena');
  root.querySelectorAll('.modal, .drawer, .arena').forEach((d) => { d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); if (!d.getAttribute('aria-label')) d.setAttribute('aria-label', (d.querySelector('h2,h3') || {}).textContent || 'Dialog'); });
  const key = dlg ? (dlg.className + (dlg.querySelector('h2,h3') || {}).textContent) : '';
  if (dlg && key !== dialogKey) { const f = dlg.querySelector('button, [tabindex="0"], input, select'); if (f) f.focus({ preventScroll: true }); }
  dialogKey = key;
}
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('[role="button"][data-act]:not(button)')) { e.preventDefault(); t.click(); return; }
  if (e.key !== 'Tab') return;
  const dlg = document.querySelector('.modal, .drawer, .arena');
  if (!dlg) return;
  const f = [...dlg.querySelectorAll('button:not([disabled]), [tabindex="0"], input:not([disabled]), select, a[href]')].filter((x) => x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (!dlg.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
function declutter() {
  document.querySelectorAll('main .panel > h2, main .panel > h3').forEach((h) => {
    if (h.querySelector('.info')) return;
    const panel = h.parentElement;
    const p = [...panel.children].find((c) => c.tagName === 'P' && c.classList.contains('mute') && c.textContent.length > 80);
    if (p) {
      const idx = [...panel.children].indexOf(p), firstCtl = [...panel.children].findIndex((c) => c.querySelector && c.querySelector('input,select,button') && c !== h);
      if (firstCtl < 0 || idx < firstCtl + 3) {
        const b = document.createElement('button');
        b.className = 'info'; b.dataset.act = 'info'; b.dataset.tip = p.textContent.replace(/\s+/g, ' ').trim(); b.setAttribute('aria-label', 'More information'); b.textContent = 'i';
        h.appendChild(b); p.remove();
      }
    }
    const d = DEATH.find(([re]) => re.test(h.textContent));
    if (d && !panel.querySelector('.deathline')) {
      const el = document.createElement('div');
      el.className = 'deathline ' + (d[1] ? 'bad' : 'ok');
      el.textContent = d[1] ? '☠ ' + d[2] : '✓ Nobody dies here';
      h.insertAdjacentElement('afterend', el);
    }
  });
}

function welcome() {
  const saved = loadLocal();
  if (S.damaged) {
    const bak = loadLocal(LS_BAK);
    return `<div class="welcome panel stack">
      <h1>Your save could not be loaded</h1>
      <p class="mute">${esc(S.damaged.error || 'The saved colony is damaged.')}</p>
      <p>Nothing has been deleted: the damaged save is still in this browser. You can go back to the last backup, copy the damaged save to keep or repair it, or start a new colony (the damaged save is kept as a copy).</p>
      <div class="stack">
        ${bak ? '<button class="btn primary" data-act="restore_backup">↩ Restore the last backup</button>' : '<small class="mute">There is no backup yet (one is made every few minutes of play).</small>'}
        <button class="btn" data-act="copy_damaged">📋 Copy the damaged save text</button>
        <label class="btn" style="display:block">⬆ Import a save file<input type="file" accept=".json,application/json" data-import hidden></label>
        <button class="btn danger" data-act="start_over">🗑 Start a new colony</button>
      </div></div>`;
  }
  return `<div class="welcome panel">
    <div class="blob big"><div class="body"><i></i><i></i></div><span class="em">🟢</span></div>
    <h1>Slime Gacha</h1>
    <p class="mute">Pick me up, little goo! Collect slimes, keep them fed and happy, send them hunting, and dare the Hollow Descent.<br>Slimes can die. Choose wisely.</p>
    <div class="stack">
      ${saved ? '<button class="btn primary" data-act="continue">▶ Continue your colony</button>' : ''}
      <div class="row" style="justify-content:center">
        <label class="f">Party size <select data-ui="psize"><option>5</option><option>10</option><option>15</option></select></label>
        <label class="f">Seed <input type="text" data-ui="seed" placeholder="random" size="8"></label>
      </div>
      <button class="btn ${saved ? '' : 'primary'}" data-act="newgame">✨ New game</button>
      ${(() => { const leg = loadLegacy(); if (!leg.length) return ''; const r = leg[0]; return `<div class="panel flat" style="margin-top:10px;text-align:left"><b>Last colony</b><div class="mute">Day ${r.day} · best floor ${r.best_floor} · ${r.slimes} slimes · ${r.dead} fallen${r.top ? ` · champion ${esc(r.top.name)}` : ''}</div>${leg.length>1?`<small class="mute">${leg.length} runs on record</small>`:''}</div>`; })()}
      <small class="mute">Backend: ${esc(S.backendName)} · saves live in this browser (and Export/Import in the ☰ menu).</small></div></div>`;
}

/* ---------------------------------------------------------------- colony */
function colony() {
  const st = S.state;
  if (!st.slimes.length) return `<div class="panel well"><h2>The colony is empty</h2><p>Visit the Gacha tab and claim your free pull.</p><button class="btn primary" data-act="tab" data-t="gacha">🎰 Go to the Well</button></div>`;
  const rar = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  const sorters = { power: (a, b) => b.power - a.power, level: (a, b) => b.level - a.level || b.power - a.power,
    stars: (a, b) => b.stars - a.stars || rar[b.rarity] - rar[a.rarity], rarity: (a, b) => rar[b.rarity] - rar[a.rarity] || b.stars - a.stars,
    hp: (a, b) => a.hp / a.max_hp - b.hp / b.max_hp, name: (a, b) => a.name.localeCompare(b.name), morale: (a, b) => a.morale - b.morale };
  const filters = { all: () => true, free: (s) => !s.party, idle: (s) => s.state === 'idle' && !s.in_dungeon, wounded: (s) => s.hp < s.max_hp * 0.6,
    away: (s) => s.busy || s.state === 'hunting', needy: (s) => !!s.dominant };
  const q = String(ui('roster_q', '')).trim().toLowerCase();
  const list = st.slimes.filter(filters[S.filter]).filter((s) => !S.cls || s.class_name === S.cls).filter((s) => !q || `${s.name} ${s.class_name} ${s.rarity} ${s.title}`.toLowerCase().includes(q)).sort(sorters[S.sort]);
  const TOP = LOOK() ? 30 : 10;
  const big = st.slimes.length > TOP;          // a big colony: ten cards, the rest as a compact list
  const opt = (obj, cur) => Object.entries(obj).map(([k, n]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${n}</option>`).join('');
  const head = `<div class="row between colhead" style="margin-bottom:10px">
    <h2>${st.slimes.length} slimes · ${st.rest.used}/${st.rest.cap} resting · ${st.jobs.hospital.used}/${st.jobs.hospital.beds} in hospital</h2>
    <div class="row colfilters">
      <label class="f">Sort <select data-sel="sort">${opt({ power: 'Power', level: 'Level', stars: 'Stars', rarity: 'Rarity', hp: 'Lowest HP', morale: 'Lowest morale', name: 'Name' }, S.sort)}</select></label>
      <label class="f">Class <select data-sel="cls"><option value="">All classes</option>${[...new Set(st.slimes.map((s) => s.class_name))].sort().map((c) => `<option value="${esc(c)}" ${S.cls === c ? 'selected' : ''}>${esc(c)} (${st.slimes.filter((s) => s.class_name === c).length})</option>`).join('')}</select></label>
      <label class="f">Show <select data-sel="filter">${opt({ all: 'All', free: 'Not in a party', idle: 'Available', wounded: 'Wounded', away: 'Away', needy: 'Needs something' }, S.filter)}</select></label>
    </div></div>
  ${big ? `<div class="row colsearch" style="margin-bottom:8px"><input type="search" data-ui="roster_q" data-rerender="1" value="${esc(ui('roster_q', ''))}" placeholder="Find a slime (name, class, rarity)" style="max-width:300px"><small class="mute">Showing the top ${Math.min(TOP, list.length)} by ${esc(S.sort)}; the rest are in the list below.</small></div>` : ''}
  ${moodPanel(st.colony_mood)}`;
  const grid = `<div class="grid roster">${list.slice(0, big ? TOP : list.length).map(card).join('') || '<p class="mute">No slimes match.</p>'}</div>
  ${big && list.length > TOP ? `<details class="rosmore" data-keep="moreOpen" ${ui('moreOpen', false) ? 'open' : ''}><summary><b>${list.length - TOP} more slimes</b> <small class="mute">(compact list)</small></summary>
    <div class="slist">${ui('moreOpen', false) ? list.slice(TOP, TOP + S.moreN).map(srow).join('') : ''}</div>
    ${ui('moreOpen', false) && list.length > TOP + S.moreN ? `<button class="btn small" data-act="more_slimes">Show ${Math.min(100, list.length - TOP - S.moreN)} more</button>` : ''}</details>` : ''}`;
  return head + grid;
}
/* Colony mood: slimes by contentment, and who is struggling and why (tap a name to open its card). */
function moodPanel(m) {
  if (!m) return '';
  const icon = { thriving: '🌞', content: '🌤', 'getting by': '⛅', struggling: '🌧', 'worn down': '⛈' };
  const counts = Object.entries(m.labels).map(([k, n]) => `${icon[k] || ''} ${n} ${esc(k)}`).join(' · ');
  const rows = m.struggling.map((r) => `<div class="row" style="gap:6px"><button class="btn small" data-act="sel" data-id="${r.id}">${esc(r.name)}</button><small class="mute">${r.why.map(esc).join(' · ')}</small></div>`).join('');
  return `<details class="panel flat" data-keep="moodOpen" ${ui('moodOpen', m.struggling.length > 0) ? 'open' : ''} style="margin-bottom:10px"><summary><b>Colony mood</b> <small class="mute">${counts}</small></summary>
    <div class="stack" style="margin-top:6px">${rows || '<small class="mute">Nobody is struggling right now.</small>'}${m.more ? `<small class="mute">and ${m.more} more</small>` : ''}</div></details>`;
}
function srow(s) {
  const a = awayOf(s.id);
  const tag = s.in_dungeon ? `🕳 ${esc(s.in_dungeon)}` : s.state !== 'idle' ? (doing(s) || stateLabel(s)) : '';
  return `<div class="srow ${S.sel === s.id ? 'sel' : ''}" data-act="sel" data-id="${s.id}">${figure(s, 'sm')}
    <span class="sname">${s.is_vice ? '🎖 ' : ''}${esc(s.name)}</span><span class="smeta">${esc(s.class_name)} · ${s.stars}★ ${esc(s.rarity)} · Lv${s.level}</span>
    <span class="shp">${bar(s.hp, s.max_hp, 'hp')}</span>
    <span class="stag">${a ? `⏳ ${etaHtml(a)}` : tag}${s.party ? ` 👥 ${esc(partyById(s.party)?.name || '')}` : ''}${s.hp < s.max_hp * 0.4 ? ' 🩹' : ''}${s.dominant && !s.busy ? ' ❗' : ''}</span>${callBtn(s, false)}</div>`;
}
function card(s) {
  const b = [];
  if (s.in_dungeon) b.push(badge('🕳 ' + s.in_dungeon, 'bad'));
  else if (s.state !== 'idle') b.push(badge(doing(s) || s.state, s.state === 'hunting' ? 'info' : ''));
  if (s.is_vice) b.push(badge('🎖 Vice Keeper', 'ok'));
  { const a = awayOf(s.id); if (a) b.push(badge(`⏳ ${etaHtml(a)}`, 'warn')); }
  if (s.party) b.push(badge('👥 ' + esc(partyById(s.party)?.name || s.party)));
  if (s.hp < s.max_hp * 0.4) b.push(badge('wounded', 'warn'));
  if (s.grounded) b.push(badge('grounded', 'bad'));
  if (s.job && s.state !== 'working') b.push(badge(`${s.job.emoji} ${esc(s.job.name)} L${s.job_levels?.[s.job.key] || 1}`, 'ok'));
  if (s.dominant && !s.busy) b.push(badge(WISH[s.dominant], 'warn'));
  if (s.feelings.length && s.feelings[0].value >= 40) b.push(badge(`${s.feelings[0].emoji} ${esc(s.feelings[0].name)}`, s.feelings[0].kind === 'bad' ? 'warn' : 'ok'));
  if (s.morale_label === 'broken') b.push(badge('broken morale', 'bad'));
  if (s.sanity_label === 'breaking' || s.sanity_label === 'frayed') b.push(badge(`🧠 ${s.sanity_label}`, s.sanity_label === 'breaking' ? 'bad' : 'warn'));
  if (s.outlook) b.push(badge(`${s.outlook.emoji} ${s.outlook.name}`, 'info'));
  return `<div class="scard r-${s.rarity} ${S.sel === s.id ? 'sel' : ''}" data-act="sel" data-id="${s.id}">
    ${figure(s, 'list')}
    <div class="nm">${esc(s.name)}</div><div class="sub">${esc(s.title)} · Lv${s.level}</div>
    <div>${stars(s.stars)}</div>
    ${bar(s.hp, s.max_hp, 'hp')}
    <div class="badges">${b.join('')}</div>${callBtn(s) ? `<div style="margin-top:4px">${callBtn(s)}</div>` : ''}</div>`;
}

/* Why a slime is a troublemaker (or one brawl away): the numbers behind the rule, in plain words. */
function troubleNote(s) {
  const t = s.trouble;
  if (!t) return '';
  const size = t.colony === t.now ? `a colony of ${t.colony}` : `a colony of ${t.colony} (its average over the last ${t.days} days; ${t.now} today)`;
  const rule = `In ${size}, a slime that brawls with more than ${t.limit} different slimes within ${t.days} game days is a troublemaker (the limit is 10% of the colony's 30-day average size, counted as at least 20; older fights are forgiven).`;
  if (t.close) return `<div class="panel flat"><small>⚠ <b>One brawl from being a troublemaker:</b> it has come to blows with ${t.fights} different slime${t.fights === 1 ? '' : 's'} in the last ${t.days} days. ${rule}</small></div>`;
  const why = [t.brawler ? `it has come to blows with <b>${t.fights} different slimes</b> in the last ${t.days} days` : '',
    t.disliked ? `<b>${t.dislikers} of ${t.colony}</b> slimes dislike it (a sour bond, a grudge or a rivalry), more than half the colony` : ''].filter(Boolean).join(', and ');
  return `<div class="panel flat"><small>⚠ <b>A troublemaker:</b> ${why}. ${t.brawler ? rule + ' ' : ''}Merging or destroying it costs no morale, and only its partner and best friend grieve.</small></div>`;
}
function drawer(s) {
  if (s.detail === false) {                              // only the short view is here: fetch the full one (again if a reply replaced it)
    setTimeout(() => needDetail(s.id), 0);
    return `<aside class="drawer"><div class="row between"><h2 style="margin:0">${esc(s.name)}</h2><button class="btn small" data-act="closesel">✕</button></div><p class="mute" style="padding:16px">Loading…</p></aside>`;
  }
  const st = S.state;
  const free = !s.busy;
  const inDun = DUNGEON_KINDS.includes(s.in_dungeon);
  const ctx = { st, free, inDun };
  const tabs = [['overview', 'Overview'], ['fight', 'Fight'], ['train', 'Train'], ['mind', 'Mind'], ['ties', 'Relationships'], ['gear', 'Gear']];
  const dt = tabs.some(([k]) => k === S.dtab) ? S.dtab : 'overview';
  const body = { overview: dOverview, fight: dFight, train: dTrain, mind: dMind, ties: dTies, gear: dGear }[dt](s, ctx);
  return `<aside class="drawer">
    <div class="row between"><h2 style="margin:0">${esc(s.name)} ${s.is_vice ? '<span title="Vice Keeper">🎖</span>' : ''} <button class="btn small" data-act="rename_slime" data-id="${s.id}" data-n="${esc(s.name)}" title="Rename">✏</button> <input type="color" class="colpick" data-colorid="${s.id}" value="${s.color || CLASS_COLORS[s.archetype] || '#5be0a0'}" title="Slime colour (ring colour stays with rarity)"> ${s.color ? `<button class="btn small" data-act="set_color" data-id="${s.id}" data-reset="1" title="Back to class colour">↺</button>` : ''}</h2><button class="btn small" data-act="closesel">✕</button></div>
    ${troubleNote(s)}
    ${s.grounded ? `<div class="row panel flat"><small>🚫 Grounded after a brawl: no hunts, drills or parties until the quarrel is mediated.</small><button class="btn small" data-act="unground" data-id="${s.id}">Let out</button></div>` : ''}
    <div class="row" style="margin:8px 0">${bigAvatar(s)}<div><div><b>${esc(s.title)}</b> ${chip(s.rarity, s.rarity)}</div><div>${stars(s.stars)} · Lv${s.level}/${s.level_cap} · stage ${s.stage}</div>
      <div class="mute">${s.state}${s.in_dungeon ? ' · inside ' + s.in_dungeon : ''} · mood ${s.mood}${s.party ? ' · 👥 ' + esc(partyById(s.party)?.name) : ''}</div></div></div>
    <div class="seg dtabs">${tabs.map(([k, n]) => `<button class="${dt === k ? 'on' : ''}" data-act="dtab" data-t="${k}">${n}</button>`).join('')}</div>
    ${body}
  </aside>`;
}
const sect = (title, tip, inner) => `<section class="dsec"><h4>${title}${tip ? info(tip) : ''}</h4>${inner}</section>`;

/* A slime's passive skills: the earned ones first, then every locked one grouped under what earns it (collapsed). */
/* Gentle Keeper: each milestone floor of the Descent, first cleared with few slimes merged or destroyed, earns a medal. */
function gentleBadges(gk) {
  if (!gk) return '';
  const cell = (b) => b.sacrifices == null ? chip(`Floor ${b.floor}: 🥇 ≤${b.limits.gold} · 🥈 ≤${b.limits.silver} · 🥉 ≤${b.limits.bronze}`)
    : b.sacrifices < 0 ? chip(`Floor ${b.floor}: cleared before the count`) : chip(`Floor ${b.floor}: ${b.grade ? b.emoji + ' ' + b.grade : 'no badge'} (${b.sacrifices})`, b.grade === 'gold' ? 'ok' : b.grade ? 'info' : '');
  return `<div class="panel flat stack" style="margin-top:8px"><b>🏅 Gentle Keeper badges</b>
    <small class="mute">The Descent is meant to need sacrifices. Clear a milestone floor having merged or destroyed few slimes (counted over the colony's whole life) for a medal. So far: <b>${gk.sacrifices}</b>${gk.tracked ? '' : '. This colony was started before the count, so it earns no badges'}.</small>
    <div class="row" style="gap:6px;flex-wrap:wrap">${gk.badges.map(cell).join('')}</div></div>`;
}
function gentleNote(gk) {
  if (!gk || !gk.tracked) return '';
  const next = gk.badges.find((b) => b.sacrifices == null);
  if (!next) return '';
  const left = (lim) => Math.max(0, lim - gk.sacrifices);
  return `<small class="mute" style="display:block">🏅 ${gk.sacrifices} slime${gk.sacrifices === 1 ? '' : 's'} merged or destroyed so far. Gentle Keeper badge for floor ${next.floor}: ${gk.sacrifices <= next.limits.bronze ? `${['gold', 'silver', 'bronze'].filter((g) => gk.sacrifices <= next.limits[g]).map((g) => `${g} still possible (${left(next.limits[g])} more allowed)`)[0]}` : 'out of reach for that floor'}.</small>`;
}
function passivesHtml(s, st) {
  const row = (p) => `<div class="${p.earned ? '' : 'mute'}" title="${esc(p.desc)}">${p.earned ? '✅' : '🔒'} ${p.emoji} <b>${esc(p.name)}</b> — ${esc(p.earned ? p.desc : p.need)}</div>`;
  const mine = new Set(s.passives || []), all = (st.passive_defs || []).map((p) => ({ ...p, earned: mine.has(p.key) }));
  const done = all.filter((p) => p.earned), todo = all.filter((p) => !p.earned);
  const groups = (st.passive_groups || []).map(([k, name]) => [name, todo.filter((p) => p.group === k)]).filter(([, l]) => l.length);
  return `<div class="stack" style="gap:4px">${done.map(row).join('') || '<small class="mute">None earned yet.</small>'}</div>
    ${todo.length ? `<details data-keep="passivesLocked"><summary class="mute">🔒 ${todo.length} locked: what earns them</summary>${groups.map(([name, l]) => `<h5 style="margin:6px 0 2px">${esc(name)}</h5><div class="stack" style="gap:3px">${l.map(row).join('')}</div>`).join('')}</details>` : ''}`;
}
function dOverview(s, { st, free, inDun }) {
  const care = (c, label, extra = '') => `<button class="btn small" data-act="do" data-c="${c}" ${inDun || extra ? 'disabled' : ''} ${inDun ? 'title="Inside a dungeon - you cannot tend to them"' : ''}>${label}</button>`;
  const zone = ui('zone', st.zones[0].key);
  return `<div class="kv">${[['ATK', s.stats.atk], ['DEF', s.stats.defense], ['MAG', s.stats.mag], ['SPD', s.stats.spd]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>
    <small class="mute" style="display:block">⚡ Total power <b>${s.power}</b> = (${Object.entries(s.power_parts).map(([k, v]) => `${k} ${v}`).join(' + ')}) × mood &amp; morale ${s.power_mult} ${info('Total power sums what the slime is (stats: class, level, rarity, stars, stage, gear, relics, potions) and what it can do (skills scaled by the stat they use, capstones and spell forms counting extra, star attributes, elemental mastery, fighting styles, class proficiency), then multiplies by its current mood and morale. The ⚡ tag on its portrait is the same power on a 001-999 scale.')}</small>
    ${sect('Condition', '', `${bar(s.hp, s.max_hp, 'hp', '❤️ HP', `${s.hp}/${s.max_hp}`)}${bar(s.xp, s.xp_next, 'xp', '✨ XP', s.level >= s.level_cap ? 'level cap' : `${s.xp}/${s.xp_next}`)}
      ${bar(s.morale, 100, 'morale', `🎖️ Morale — ${s.morale_label}`, `power ×${s.morale_factor}`)}
      ${bar(s.stamina, s.max_stamina, 'know', '⚡ Stamina', `${Math.round(s.stamina)}/${Math.round(s.max_stamina)}`)}${bar(s.mana, s.max_mana, 'mana', '🔷 Mana', `${Math.round(s.mana)}/${Math.round(s.max_mana)}`)}
      ${s.buffs.length ? `<div class="row"><small class="mute">Potions ${s.buffs.length}/${s.potion_slots}</small>${s.buffs.map((b) => chip(`${(st.potions.kinds.find((k) => k.key === b.kind) || {}).emoji || ''} ${b.kind} G${b.grade} · ${b.hours}h`, 'ok')).join('')}</div>` : ''}`)}
    ${sect(`Needs ${s.dominant ? badge(WISH[s.dominant], 'warn') : badge('content', 'ok')}`, 'Needs fall over time. Unmet needs lower mood and morale, stir bad feelings and, at zero, hurt the slime. See the Guide tab for details.', Object.entries(s.needs).map(([k, v]) => bar(v, 100, 'need', NEED_NAME[k], v)).join(''))}
    ${sect('Care', inDun ? 'This slime is inside a dungeon: feeding, petting, sleeping and potions are not possible until it is back.' : 'Feeding, petting and rest. Not possible while a slime is inside a dungeon.', `<div class="row">
      ${care('feed', st.jobs.kitchen.total > 0 ? '🍽 Feed (kitchen)' : '🍖 Feed', st.wallet.food > 0 || st.jobs.kitchen.total > 0 ? '' : 'x')}${care('serve', '🍽 Serve a dish', st.jobs.kitchen.total > 0 ? '' : 'x')}${care('pet', '🤗 Pet')}
      ${s.state === 'sleeping' || s.state === 'resting' ? care('wake', s.state === 'sleeping' ? '⏰ Wake (mood −)' : '⏰ Wake') : care('sleep', '😴 Sleep', free ? '' : 'x')}
      ${(() => {
        const restFull = st.rest.used >= st.rest.cap, hosp = st.jobs.hospital, hospFull = hosp.used >= hosp.beds;
        const inRest = s.state === 'resting' && !s.ward, inWard = s.state === 'resting' && s.ward;
        const canMove = !inDun && (free || s.state === 'resting');
        const callable = ['hunting', 'studying', 'resting'].includes(s.state) && !inDun;
        const callWhy = inDun ? 'Away in the Descent, a scouting trip or a monster wave: it cannot be called back' : !callable ? 'Nothing to call back from' : '';
        return `<button class="btn small" data-act="do" data-c="rest" ${canMove && !inRest && !restFull ? '' : 'disabled'} title="${inRest ? 'Already in the Rest Area' : restFull ? 'The Rest Area is full' : ''}">🛏️ Rest Area (${st.rest.used}/${st.rest.cap})</button>
        <button class="btn small" data-act="do" data-c="hospital" ${canMove && !inWard && !hospFull && s.hp < s.max_hp ? '' : 'disabled'} title="${inWard ? 'Already in the Hospital' : hospFull ? 'The Hospital is full' : s.hp >= s.max_hp ? 'Not hurt' : hosp.on_duty ? 'A doctor is on duty: patients heal 30% faster than in the Rest Area' : 'No doctor: patients heal about 5% faster than in the Rest Area'}">🏥 Hospital (${hosp.used}/${hosp.beds})</button>
        <button class="btn small" data-act="do" data-c="recall" ${callable ? '' : 'disabled'} title="${esc(callWhy)}">📞 Call back</button>
        ${s.job ? `<button class="btn small danger" data-act="stop_job" data-id="${s.id}" data-confirm="1" data-jn="${esc(s.job.name)}" title="Take ${esc(s.name)} off the ${esc(s.job.name)} post. The shift in progress is lost: no work is done for it.">🧰 Dismiss from work (${esc(s.job.name)})</button>` : ''}`;
      })()}
      </div>
      ${st.potions.stock.length ? `<div class="row"><select data-ui="pot_sel">${st.potions.stock.map((p) => `<option value="${p.kind}:${p.grade}">${(st.potions.kinds.find((k) => k.key === p.kind) || {}).emoji} ${p.kind} G${p.grade} ×${p.n}</option>`).join('')}</select><button class="btn small" data-act="use_potion" ${inDun ? 'disabled' : ''}>Drink</button></div>` : ''}`)}
    ${sect('Orders', 'Stance decides what the slime does in a fight. Hunting sends it out for gel, food and essence.', `<div class="row"><label class="f">Row <select data-act-change="row" title="Where it stands in a fight: melee blows only reach the front row while someone stands there; the back row is sheltered but cannot swing melee well"><option value="auto" ${s.row_set ? '' : 'selected'}>auto (${s.row})</option><option value="front" ${s.row_set === 'front' ? 'selected' : ''}>front</option><option value="back" ${s.row_set === 'back' ? 'selected' : ''}>back</option></select></label>
      <label class="f">Stance <select data-act-change="stance">${st.stances.map((x) => `<option ${x === s.behavior ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <div class="row"><select data-ui="zone">${st.zones.map((z) => `<option value="${z.key}" ${z.key === zone ? 'selected' : ''}>${esc(z.name)} (${z.duration}h)</option>`).join('')}</select>
        <button class="btn small" data-act="hunt" ${free && s.state === 'idle' ? '' : 'disabled'}>🏞 Hunt</button>${s.state === 'hunting' ? '<button class="btn small" data-act="do" data-c="recall">Recall</button>' : ''}</div>`)}
`;
}

function dFight(s, { st, free }) {
  const kit = s.abilities.filter((a) => !a.spell);
  const nSpells = s.abilities.length - kit.length;
  const icon = { stamina: '⚡', mana: '🔷', nature: '🍃' };
  const skill = (a) => `<span class="skc" title="${esc(`${a.desc ? a.desc + ' · ' : ''}power ${a.power} · ${a.ap} action points${a.pool ? ` · ${a.cost} ${a.pool}` : ' · free'}${a.rarity ? ' · a rarity skill' : ''}`)}">${a.rarity ? '✨ ' : ''}${a.element ? elName(a.element) + ' ' : ''}<b>${esc(a.name)}</b> <small class="mute">${a.ap}●${a.pool ? ' ' + icon[a.pool] + a.cost : ''}</small></span>`;
  const groups = SKILL_GROUPS.map(([g, label]) => [label, kit.filter((a) => skillGroup(a) === g)]).filter(([, l]) => l.length);
  return `${sect('Class', 'Specialization turns cross-training into a hybrid class (it takes a fighting style trained in the Train tab).', `<p>${s.spec ? `${s.spec.emoji} <b>${esc(s.spec.name)}</b> <small class="mute">(${esc(s.class_name)} + ${esc(s.spec.disc)})</small>` : `<b>${esc(s.class_name)}</b>`} · Descent: <b>floor ${s.progress}</b></p>
      ${s.spec_options.length ? `<div class="stack">${s.spec_options.map((o) => `<div class="row between panel flat"><span>${o.emoji} <b>${esc(o.name)}</b> <small class="mute">via ${esc(o.style)} (lvl ${o.level})</small><br><small class="mute">${o.ok ? esc(o.desc) : esc(o.reason)}</small></span>
        <button class="btn small ${o.ok ? 'primary' : ''}" data-act="specialize" data-id="${s.id}" data-disc="${o.discipline}" data-n="${esc(s.name)}" data-spec="${esc(o.name)}" data-cost="${esc(cost(st.spec.cost))}" ${o.ok && free && st.wallet.white_gel >= (st.spec.cost.white_gel || 0) && st.wallet.essence >= (st.spec.cost.essence || 0) ? '' : 'disabled'}>Specialize</button></div>`).join('')}</div>` : ''}`)}
    ${sect('Skills', 'Its combat kit, grouped as in a fight you lead, with each skill\'s cost: action points (●, 3 come every turn) and the pool it burns (⚡ stamina, 🔷 mana, 🍃 nature). ✨ marks a rarity skill. Spells are listed in the Train tab.', `<div class="stack" style="gap:2px">${groups.map(([label, l]) => `<div class="tierow"><span class="tiel">${label}</span><span class="tiev">${l.map(skill).join('')}</span></div>`).join('')}
      ${nSpells ? `<small class="mute">+ ${nSpells} learned spell${nSpells === 1 ? '' : 's'} (Train tab)</small>` : ''}
      ${s.next_rarity_skill ? `<small class="mute">Next rarity unlocks: ✨ ${esc(s.next_rarity_skill)}</small>` : ''}</div>`)}
    ${sect('Star attributes', 'Each extra star adds a class attribute.', `<div class="stack" style="gap:3px">
      ${s.star_attrs.map((a) => `<div>${stars(a.star)} <b>${esc(a.label)}</b> +${Math.round(a.value * 100)}%</div>`).join('') || '<small class="mute">No star attributes yet.</small>'}
      ${s.next_star_attr ? `<small class="mute">Next at ${s.next_star_attr.star}★: ${esc(s.next_star_attr.label)} +${Math.round(s.next_star_attr.value * 100)}%</small>` : ''}</div>`)}
    ${sect('Passive skills', 'Perks a slime earns by mastering something: an element, a trade, its class or a fighting style, or ties with other slimes. They are always on: nothing to cast. Locked ones say what it takes.', passivesHtml(s, st))}
    ${sect('Growth', 'Evolution raises the stage (and the level cap). Rarity costs white gel; stars cost ascension stones. Both are permanent. The chamber destroys a slime for gel and stones.', `<div class="row">
      ${s.can_evolve ? `<button class="btn small primary" data-act="do" data-c="evolve" ${free ? '' : 'disabled'}>🌟 Evolve (${s.evolve_cost} ✨)</button>` : ''}
      <button class="btn small ${s.ascend.next_rarity && s.ascend.rarity_ready && st.wallet.white_gel >= s.ascend.rarity_cost ? 'primary' : ''}" data-act="slime_rarity" ${free && s.ascend.next_rarity && s.ascend.rarity_ready && st.wallet.white_gel >= s.ascend.rarity_cost ? '' : 'disabled'} title="Needs level ${s.ascend.rarity_level} and 5 stars">✨ ${s.ascend.next_rarity ? `to ${s.ascend.next_rarity} · ${s.ascend.rarity_cost} ⚪${s.ascend.rarity_ready ? '' : ` · Lv${s.ascend.rarity_level} & 5★`}` : 'Legendary'}</button>
      <button class="btn small ${s.ascend.star_cost && s.level >= s.ascend.star_level && st.ascension.total >= s.ascend.star_cost ? 'primary' : ''}" data-act="slime_star" ${free && s.ascend.star_cost && s.level >= s.ascend.star_level && st.ascension.total >= s.ascend.star_cost ? '' : 'disabled'} title="${s.ascend.star_cost ? `Needs level ${s.ascend.star_level} and ${s.ascend.star_cost} stones` : ''}">🌟 ${s.ascend.star_cost ? `to ${s.stars + 1}★ · Lv${s.ascend.star_level} · ${s.ascend.star_cost} 💎` : 'Max stars'}</button>
      <button class="btn small danger" data-act="destroy_slime" data-id="${s.id}" data-n="${esc(s.name)}" data-y="${esc(cost(s.ascend.chamber))}" ${free ? '' : 'disabled'}>🔥 Destroy</button></div>
      ${s.rarity === 'legendary' && s.stage >= 2 ? (() => { const egos = Object.values(s.items).filter((it) => it.ego).length;
        return `<small class="${s.level_cap > 100 ? '' : 'mute'}" style="display:block">${s.level_cap > 100 ? `👁️ Ego-ascended: wearing an ego relic in every slot lets ${esc(s.name)} grow to level ${s.level_cap}.` : `🔒 Level 150: wear an ego relic in all three slots (${egos}/3). Ego relics are fused in Town › Relics.`}</small>`; })() : ''}
      ${Object.keys(s.merge_bonus).length ? `<small class="mute">Merged-in stats: ${Object.entries(s.merge_bonus).filter(([, v]) => v).map(([k, v]) => `+${v} ${k}`).join(' ')}</small>` : ''}`)}`;
}

/* The Train tab: everything one slime can practise, in one place (drills, sparring, elements, spells). The Academy keeps the
   facilities, their trainers and whole-party training. */
const canTrain = (s) => !s.in_dungeon && s.state !== 'hunting' && s.state !== 'studying' && !s.grounded;
const trainWhy = (s) => s.in_dungeon ? 'away in a dungeon' : s.state === 'hunting' ? 'out hunting or foraging' : s.state === 'studying' ? 'already training or studying' : s.grounded ? 'grounded after a brawl' : '';
function dTrain(s, { st }) {
  const ok = canTrain(s), why = trainWhy(s), tags = trainTags(s);
  const fac = (k) => st.facilities[k];
  const room = (k, n = 1) => fac(k).capacity - fac(k).users.length >= n;
  const discs = st.disciplines;
  const tiers = st.drill.tiers;
  const tier = Math.min(num(ui('dtier', 1), 1), tiers.filter((t) => t.unlocked).length) || 1;
  S.ui.dtier = tier;
  const tr = tiers[tier - 1];
  const dkey = `my_disc_${s.id}`, skey = `my_style_${s.id}`;          // each slime its own picks (its own discipline first)
  let dk = ui(dkey, s.discipline);
  if (!discs.some((d) => d.key === dk)) dk = discs[0].key;
  S.ui[dkey] = dk;
  const yard = st.facility_yards[dk], gain = s.prof?.drill?.[dk]?.[tier - 1] || 0;
  const discOpts = (key, cur) => discs.map((d) => `<option value="${d.key}" ${d.key === cur ? 'selected' : ''}>${d.emoji} ${esc(key === 'yard' ? fac(st.facility_yards[d.key]).name : d.style)}${d.key === s.discipline ? ' (its class)' : ''}</option>`).join('');
  const drill = `<div class="row"><select data-ui="${dkey}" data-rerender="1">${discOpts('yard', dk)}</select>
      <select data-ui="dtier" data-rerender="1">${tiers.map((t) => `<option value="${t.tier}" ${t.tier === tier ? 'selected' : ''} ${t.unlocked ? '' : 'disabled'}>${esc(t.name)}${t.unlocked ? '' : ` (Training Grounds ${t.needs})`}</option>`).join('')}</select>
      <button class="btn small primary" data-act="drill_me" ${ok && room(yard) ? '' : 'disabled'}>🥋 Drill · ${tr.ticks}h · ${esc(cost(tr.cost))}</button></div>
    <small class="mute">${gain > 0 ? `Worth about <b>+${gain}</b> proficiency` : 'Not its discipline: only a little general practice'} and <b>+${tr.style_xp}</b> ${esc(discs.find((d) => d.key === dk).style.toLowerCase())} XP · ${fac(yard).users.length}/${fac(yard).capacity} places taken · trainer ${st.jobs.trainer[dk] ? `+${st.jobs.trainer[dk]}% gains` : 'none appointed'}${!room(yard) ? ' · <b>the yard is full</b>' : ''}</small>`;
  let sk = ui(skey, s.discipline);
  if (!discs.some((d) => d.key === sk)) sk = discs[0].key;
  S.ui[skey] = sk;
  const arena = st.facility_arenas[sk];
  const opps = st.slimes.filter((o) => o.id !== s.id && canTrain(o)).sort((a, b) => (b.discipline === sk) - (a.discipline === sk) || Math.abs(a.level - s.level) - Math.abs(b.level - s.level));
  let opp = num(ui('my_opp', opps[0]?.id));
  if (!opps.some((o) => o.id === opp)) opp = opps[0]?.id;
  S.ui.my_opp = opp;
  const spar = `<div class="row"><select data-ui="${skey}" data-rerender="1">${discOpts('style', sk)}</select>
      ${opps.length ? `<label class="f">vs <select data-ui="my_opp">${opps.map((o) => `<option value="${o.id}" ${o.id === opp ? 'selected' : ''}>${esc(o.name)} (${esc(o.class_name)} Lv${o.level})${trainTags(o)}</option>`).join('')}</select></label>` : '<small class="mute">nobody else is free to spar</small>'}
      <button class="btn small primary" data-act="spar_me" ${ok && opps.length && room(arena, 2) ? '' : 'disabled'}>⚔ Spar · ${esc(cost(st.mercy.spar_cost))} · ${st.mercy.train_ticks}h</button></div>
    <small class="mute">${esc(discs.find((d) => d.key === sk).perk)} · ${fac(arena).name}: ${fac(arena).users.length}/${fac(arena).capacity} places${!room(arena, 2) ? ' · <b>no room for a duel</b>' : ''}. Non-lethal: the loser is left at 1 HP.</small>
    ${discs.map((d) => { const p = (s.style_xp || {})[d.key] || {}, lv = s.style[d.key], capped = lv >= s.style_cap && p.next != null;
      return bar(p.next ? p.xp : 1, p.next || 1, '', `${d.emoji} ${d.style}${s.discipline === d.key ? ' (class)' : ''} · L${lv}`, p.next == null ? 'top level' : capped ? `L${lv} is the Training Grounds' ceiling` : `${Math.round(p.xp)}/${p.next} XP to L${lv + 1}`); }).join('')}
    <small class="mute">Sparring gives the most style XP; real fights give a little in its own style (up to +${st.drill.battle_style} a fight); drills give a little too (${st.drill.tiers.map((t) => `${esc(t.name.toLowerCase())} +${t.style_xp}`).join(', ')} before bonuses).</small>`;
  const el = (b) => {
    const e = st.elements.list.find((x) => x.key === b), lv = s.mastery[b];
    return `<div class="row between"><span>${e.emoji} ${e.name} ${lv !== undefined ? `<b>L${lv}/${Math.max(s.mastery_cap, lv)}</b>` : '<span class="mute">not attuned</span>'}</span>
      <button class="btn small" data-act="study" data-el="${b}" ${ok && s.can_master && (lv === undefined ? s.attuned.length < s.element_slots : lv < s.mastery_cap) ? '' : 'disabled'}>Study · ${cost(st.library.study_cost)} · 4h</button></div>`;
  };
  const lib = st.library, nameOf = (k) => (s.spell_names || {})[k] || st.spell_defs[k]?.name || k;   // its own class's name for the spell
  const ownName = (a) => (lib.style_names?.[s.spell_style] || {})[a.key] || a.name;
  /* What stops it learning a spell (the same checks the Library makes), so the list can grey those out and say why. */
  const blocker = (a) => {
    const comps = st.elements.list.find((e) => e.key === a.element)?.components || [a.element];
    const missing = comps.filter((c) => !s.attuned.includes(c));
    if (a.tier >= 3 && !lib.tier3) return 'Library L3';
    if (missing.length) return `study ${missing.map(elName).join(' ')} first`;
    const have = Math.min(...comps.map((c) => s.mastery[c] || 0)), need = lib.tier_mastery[a.tier];
    return have < need ? `needs mastery ${need}` : '';
  };
  const learnable = lib.catalog.filter((a) => !s.spells.includes(a.key)).map((a) => ({ ...a, why: blocker(a) })).sort((x, y) => !!x.why - !!y.why || x.tier - y.tier);
  if (!learnable.some((a) => a.key === ui('my_learn') && !a.why)) S.ui.my_learn = learnable.find((a) => !a.why)?.key;
  const elems = s.can_master || s.attuned.length ? `<p class="mute">Attuned ${s.attuned.length}/${s.element_slots} · cap L${s.mastery_cap}${s.mastery_paused ? ` · ⏸ mastery cannot grow until it has ${s.mastery_paused}★ again (what it earned still works)` : ''}</p>
      <div class="stack">${st.elements.basics.map(el).join('')}</div>
      <p>Spells (${s.spells.length}/${lib.slots}): ${s.spells.map((k) => `${badge(esc(nameOf(k)) + ((s.spell_stage || {})[k] ? ' ' + '✦'.repeat(s.spell_stage[k]) : ''), 'info')} <button class="btn small" data-act="forget" data-id="${s.id}" data-spell="${k}" title="Forget it to free a slot">✕</button>`).join(' ') || '<span class="mute">none</span>'}</p>
      ${learnable.length ? `<div class="row"><select data-ui="my_learn">${learnable.map((a) => `<option value="${a.key}" ${a.key === S.ui.my_learn ? 'selected' : ''} ${a.why ? 'disabled' : ''}>${elName(a.element)} ${esc(ownName(a))} · T${a.tier} · ${a.why ? `(${esc(a.why)})` : esc(cost(lib.learn_cost[a.tier]))}</option>`).join('')}</select>
        <button class="btn small" data-act="learn_me" ${ok && S.ui.my_learn && s.spells.length < lib.slots ? '' : 'disabled'}>📚 Learn</button></div>
        ${S.ui.my_learn ? '' : '<small class="mute">No spell is ready yet: study an element first (each spell needs its elements attuned and some mastery).</small>'}` : ''}
      ${mutationNotes(s)}`
    : `<p class="mute">Elements unlock at 3★ for any class: this slime is ${s.stars}★.</p>`;
  return `${!ok ? `<div class="panel flat"><small>⏳ It cannot train right now: ${esc(why)}.</small></div>` : tags ? `<small class="mute">Note${tags}</small>` : ''}
    ${s.prof ? sect('Class proficiency', `Practice (fighting, sparring, studying magic) keeps it high; it fades after ${3} idle days. A legendary 5★ that never specialized earns two capstones: the first needs ${s.prof.one}, the second ${s.prof.both}.`, `<div class="stack" style="gap:4px">
      ${bar(s.prof.value, 100, s.prof.value >= s.prof.both ? 'lvl-ok' : s.prof.value >= s.prof.one ? 'lvl-mid' : 'lvl-low', 'Proficiency', String(s.prof.value))}
      ${s.prof.earned ? s.prof.capstones.map((c) => `<div>${c.usable ? '👑' : '🔒'} <b>${esc(c.name)}</b> <small class="mute">${esc(c.desc)}${c.usable ? '' : ` (needs proficiency ${c.need})`}</small></div>`).join('') : `<small class="mute">Capstones: ${s.prof.capstones.map((c) => esc(c.name)).join(', ')} — earned at legendary 5★ without ever specializing.</small>`}
      ${s.prof.idle > 3 ? `<small class="mute">Idle for ${s.prof.idle} days: fading.</small>` : ''}
      ${s.prof.hybrid ? `<hr style="border:0;border-top:1px solid var(--line);margin:6px 0">${bar(s.prof.hybrid.value, 100, 'know', esc(s.prof.hybrid.name) + ' proficiency', String(s.prof.hybrid.value))}
        ${s.prof.hybrid.capstone ? `<div>👑 <b>${esc(s.prof.hybrid.capstone.name)}</b> <small class="mute">at ${s.prof.hybrid.scale}% strength (max 60%, a pure capstone is 100%). ${esc(s.prof.hybrid.capstone.desc)}</small></div>` : '<small class="mute">A hybrid capstone unlocks at legendary 5★.</small>'}
        ${s.prof.hybrid.idle > 3 ? `<small class="mute">Second discipline idle for ${s.prof.hybrid.idle} days: fading.</small>` : ''}` : ''}</div>`) : ''}
    ${sect('Proficiency drill', 'Solo drills in the Blade Yard, Archery Range or Mana Pool raise class proficiency (what keeps capstone skills usable). Its own discipline gives the most. Upgrade the yards in Town > Buildings; appoint trainers in the Academy.', drill)}
    ${sect('Sparring — fighting styles', 'Duels with another slime build a fighting style with permanent combat perks. Sparring outside its class leads to specialization.', spar)}
    ${sect('Elements &amp; spells', 'Study raises mastery of a basic element (mages have an extra slot and study faster). Spells come from the Library catalogue; fuse new ones in the Academy Spell lab.', elems)}
    ${sect('Trades', 'What this slime has learned at the posts in town. Each shift worked earns a little experience in that trade; the level (up to 10) raises the post\'s output by 12% per level, and a natural talent adds 25%. A trade\'s level is kept when the slime moves to another post.', s.trades.length ? s.trades.map((t) => bar(t.next ? t.xp - t.floor : 1, t.next ? t.next - t.floor : 1, 'xp', `${t.emoji} ${esc(t.name)} · level ${t.level}${t.level >= t.max ? ' (max)' : ''}${t.current ? ' · at this post now' : ''}${t.talent ? ' · ⭐ talent' : ''}`, t.next ? `${t.xp - t.floor}/${t.next - t.floor} shifts` : 'max level')).join('') : '<small class="mute">No trade yet: appoint it to a post in Town.</small>')}`;
}

function dMind(s, { st, free, inDun }) {
  const mem = (s.memories || []).slice().sort((x, y) => y.day - x.day);
  const memRow = (m) => `<div><small class="${m.sign < 0 ? 'bad' : m.sign > 0 ? '' : 'mute'}">${m.sign < 0 ? '😠' : m.sign > 0 ? '💚' : '🕯'} ${esc(m.text)} <span class="mute">· day ${m.day + 1}</span></small></div>`;
  return `${sect('Personality', 'Traits come with the slime and shape its needs, quarrels and how it copes.', `<div class="stack" style="gap:3px">
      <div>${s.traits.map((t) => badge(t)).join(' ')}</div>
      <small class="mute" style="display:block">In the evenings it ${esc(s.hobby)}. <span title="How this slime handles a bad feeling (from its personality). Venting and dwelling make things worse.">When upset it ${esc(s.coping)}${s.coping_healthy ? '' : ' (it does not help)'}.</span> ${s.hatch_in === 0 ? '🎂 <b>Today is its hatch day!</b> A word from you will be noticed.' : `Hatch day in ${s.hatch_in} day${s.hatch_in === 1 ? '' : 's'}.`}</small></div>`)}
    ${sect('Sanity and feelings', 'Sanity is how much a slime can take: deaths of friends, knock-outs, lost battles, brawls and long miserable stretches wear it down; sleep, rest, the Hospital, a calm happy home, a won fight, the Keeper\'s Soothe and one talk a day build it back. Low sanity caps the mood; below 20% it refuses dungeons, below 10% work. Passing feelings shift stats in battle (the Guide lists what raises and lowers each).', `<div class="stack" style="gap:4px">
      ${bar(s.sanity, s.sanity_max, 'sanity', `🧠 Sanity — ${s.sanity_label}`, `${s.sanity}/${s.sanity_max}${s.mood_cap < 1 ? ` · mood capped at ${Math.round(s.mood_cap * 100)}%` : ''}`)}
      ${s.feelings.length ? s.feelings.map((f) => bar(f.value, 100, f.kind === 'bad' ? 'bad' : 'know', `${f.emoji} ${esc(f.name)}`, String(f.value)) + ((f.why || []).length ? `<small class="mute why">${f.why.map(esc).join(' · ')}</small>` : '')).join('') : '<small class="mute">Calm and unremarkable.</small>'}
      <div title="How life has felt over the last few days. Feelings settle back to a slime's usual mood, and a good life lifts it.">🌤 Contentment: <b>${esc(s.content_label)}</b> <small class="mute">${s.content}/100</small></div>
      ${Object.keys(s.feeling_effects).length ? `<small class="mute" style="display:block">In battle: ${Object.entries(s.feeling_effects).map(([k, v]) => `${k.toUpperCase().slice(0, 3)} ${v > 0 ? '+' : ''}${v}%`).join(' · ')}</small>` : ''}
      ${(s.grief || []).length ? `<div>🕯 Grieving ${s.grief.map((x) => `<b>${esc(x.name)}</b> <small class="mute">(${x.days} day${x.days === 1 ? '' : 's'} ago)</small>`).join(', ')}</div>` : ''}
      ${s.burnt ? '<div class="warn">😶 Going through the motions: the same days, nothing chosen, nobody noticing. Praise, a change of routine or a choice of its own brings the spark back.</div>' : ''}
      <div class="row"><button class="btn small" data-act="talk" ${inDun ? 'disabled' : ''} title="${s.talked ? 'Already talked today: another talk helps less' : 'A daily talk restores some sanity'}">💬 Talk${s.talked ? ' ✓' : ''}</button>
        <button class="btn small" data-act="praise" ${inDun ? 'disabled' : ''} title="${s.praised ? 'Already praised today: more helps less' : 'Recognition: esteem and pride, and it gives the day meaning'}">👏 Praise${s.praised ? ' ✓' : ''}</button></div></div>`)}
    ${sect(`On its mind ${s.request ? badge('request', 'warn') : ''}`, 'Slimes pick goals from what they remember, act on them when idle, and sometimes ask you for something. Granting requests builds trust; slimes who trust you put up with more, and refusals are remembered.', `<div class="stack" style="gap:3px"><div><small>🎯 ${s.goal ? esc(s.goal) : 'no particular goal'}</small></div><div><small class="mute">🤝 Trust in you: ${s.trust}/100</small></div>${s.request ? requestRow(s) : ''}</div>`)}
    ${sect('Memories', 'What this slime remembers about the others, newest first. Grudges make quarrels likelier (and are their stated reason); thanks make them rarer. Memories fade over a few weeks.', mem.length ? `<div class="stack" style="gap:2px">${mem.slice(0, 4).map(memRow).join('')}</div>${mem.length > 4 ? `<details data-keep="memMore"><summary class="mute">${mem.length - 4} older</summary><div class="stack" style="gap:2px">${mem.slice(4).map(memRow).join('')}</div></details>` : ''}` : '<small class="mute">Nothing on its mind yet.</small>')}
    ${s.awareness || (s.meaning && !s.awareness?.outcome) ? sect('Its life', 'How its days have felt lately (and, for a legendary 5★, what it makes of being code).', `${s.awareness ? awarenessHtml(s.awareness) : ''}
      ${s.meaning && !s.awareness?.outcome ? `<small class="mute" style="display:block">Last week: care ${Math.round(s.meaning.care * 100)}% · connection ${Math.round(s.meaning.connection * 100)}% · purpose ${Math.round(s.meaning.purpose * 100)}% · hardship ${Math.round(s.meaning.hardship * 100)}%</small>` : ''}`) : ''}
    ${sect('Outlook', 'What this slime has done most shapes its outlook, which gives a small perk.', `<div class="stack" style="gap:3px"><div>${s.outlook ? `${s.outlook.emoji} <b>${esc(s.outlook.name)}</b> <small class="mute">${esc(s.outlook.perk)}</small>` : '<span class="mute">Outlook undecided.</span>'}</div>
      <small class="mute" style="display:block">${Object.entries(s.exp).map(([k, v]) => `${k} ${v}`).join(' · ') || 'no experience yet'} · wins ${s.wins} · merged ${s.merged}</small></div>`)}`;
}

/* A slime's relationships, compact: its ties (partner, best friends, friends, mentor / mentees, rivals) with the bond,
   whom it is growing close to or clashing with, and its family. Names open that slime's card. */
function dTies(s) {
  const who = (id, extra = '') => { const o = slimeById(id); return o ? `<button class="linkish tie" data-act="sel" data-id="${id}">${avatar(o, 'xs nobadge')}<b>${esc(o.name)}</b></button>${extra}` : ''; };
  const bondTag = (v) => `<small class="mute">bond ${v}</small>`;
  const groups = [
    ['couple', '💘 Partner', (r) => r.kind === 'couple'],
    ['best_friend', '💞 Best friends', (r) => r.kind === 'best_friend'],
    ['friend', '🤝 Friends', (r) => r.kind === 'friend'],
    ['mentor', '🎓 Mentor', (r) => r.kind === 'mentor' && r.mentor !== s.id],
    ['mentee', '🌱 Mentees', (r) => r.kind === 'mentor' && r.mentor === s.id],
    ['rival', '⚔️ Rivals', (r) => r.kind === 'rival'],
  ];
  const line = (label, items) => items.length ? `<div class="tierow"><span class="tiel">${label}</span><span class="tiev">${items.join('')}</span></div>` : '';
  const ties = groups.map(([, label, f]) => line(label, s.relations.filter(f).map((r) => `<span class="tiep">${who(r.other)} ${bondTag(r.bond)}</span>`))).join('');
  const near = line('✨ Growing close', (s.near || []).map((r) => `<span class="tiep">${who(r.other)} ${bondTag(r.bond)}</span>`));
  const fric = line('💢 Friction', (s.friction || []).map((r) => `<span class="tiep">${who(r.other)} ${bondTag(r.bond)}</span>`));
  const parents = s.parents.length ? line('🥚 Parents', s.parents.map((id, i) => `<span class="tiep">${slimeById(id) ? who(id) : `<b class="mute">${esc(s.parent_names[i] || '?')}</b> <small class="mute">(gone)</small>`}</span>`)) : '';
  const kids = line('🍼 Children', (s.children || []).map((id) => `<span class="tiep">${who(id)}</span>`));
  return `${sect('Ties', 'Bonds grow from time spent together: friends, then best friends; long quarrels make rivals; a veteran takes a younger slime under its wing; two who truly love each other become a couple (Community › Couples & family is where a couple can have a child).',
      `<div class="stack" style="gap:2px">${ties || '<small class="mute">No ties yet.</small>'}</div>`)}
    ${near || fric ? sect('Between', 'Slimes it is getting along with, or clashing with, that are not a tie yet.', `<div class="stack" style="gap:2px">${near}${fric}</div>`) : ''}
    ${sect('Family', s.generation ? `Generation ${s.generation}.` : 'Pulled from the Well (first generation).', `<div class="stack" style="gap:2px">${parents}${kids}${parents || kids ? '' : '<small class="mute">No parents or children in the colony.</small>'}</div>`)}`;
}

function dGear(s, { st, free }) {
  const inv = Object.keys(st.gear.inventory).filter((k) => st.gear.inventory[k] > 0);
  const slotOf = (k) => st.gear.all.find((g) => g.key === k);
  const slots = ['weapon', 'armor', 'charm'].map((sl) => {
    const cur = s.gear[sl] ? slotOf(s.gear[sl]) : null;
    const opts = inv.map((k) => slotOf(k)).filter((g) => g && g.slot === sl);
    return `<div class="row between"><span>${sl}: ${cur ? `<b>${cur.emoji} ${esc(cur.name)}</b> <small class="mute">${relicStat(cur)}</small>` : '<span class="mute">empty</span>'}</span>
      <span class="row">${opts.length ? `<select data-ui="eq_${sl}">${opts.map((g) => `<option value="${g.key}">${g.emoji} ${esc(g.name)} ×${st.gear.inventory[g.key]}</option>`).join('')}</select><button class="btn small" data-act="equip" data-slot="${sl}" ${free ? '' : 'disabled'}>Equip</button>` : '<small class="mute">no spare</small>'}
      ${cur ? `<button class="btn small" data-act="unequip" data-slot="${sl}" ${free ? '' : 'disabled'}>Remove</button>` : ''}</span></div>`;
  }).join('');
  const bt = (b) => Object.entries(b || {}).map(([k, v]) => `+${v} ${k}`).join(' ');
  const sets = (s.gear_sets || []).filter((x) => x.count > 0).map((x) => `<small class="${x.bonus && Object.keys(x.bonus).length ? '' : 'mute'}">${x.emoji} <b>${esc(x.name)}</b> ${x.count}/3 · ${Object.keys(x.bonus).length ? bt(x.bonus) : 'wear 2 pieces for a bonus'}${x.next ? ` <span class="mute">(next: ${bt(x.next)})</span>` : ''}</small>`).join('');
  const relicSlot = (sl) => {
    const it = s.items[sl];
    const spare = st.gear.vault.filter((x) => x.slot === sl && !x.ego).sort((a, b) => b.fits.includes(s.archetype) - a.fits.includes(s.archetype) || RAR_N[b.rarity] - RAR_N[a.rarity] || b.stars - a.stars || b.level - a.level);
    const pick = spare.length ? `<select data-ui="dr_${sl}">${spare.map((x) => `<option value="${x.uid}">${x.fits.includes(s.archetype) ? '✓ ' : ''}${x.emoji} ${esc(x.name)} · ${x.rarity} ${x.stars}★ Lv${x.level}</option>`).join('')}</select><button class="btn small" data-act="drawer_relic" data-slot="${sl}" ${free ? '' : 'disabled'}>${it ? 'Swap' : 'Equip'}</button>` : '';
    return `<div class="stack" style="gap:2px"><div class="row between"><span>${sl}: ${it ? `<b>${it.emoji} ${esc(it.name)}</b> ${chip(it.rarity, RARITY_CLS[it.rarity])} ${stars(it.stars)} Lv${it.level}` : '<span class="mute">empty</span>'}</span>
        ${it ? `<button class="btn small" data-act="item_unequip" data-id="${s.id}" data-slot="${sl}" ${free ? '' : 'disabled'}>Remove</button>` : ''}</div>
      ${it ? `<small class="mute">${relicStat(it)} · 💞 ${it.compat}% compatible${it.durability === null ? ' · unbreakable' : ` · durability ${it.durability}/${it.max_durability}`}</small>` : ''}
      ${pick ? `<div class="row">${pick}</div>` : ''}</div>`;
  };
  return `${sect('Gear', 'Plain armory gear: buy, sell back and merge it in Town → Armory. Matching set pieces give a bonus.', `<div class="stack">${slots}${sets}</div>`)}
    ${sect('Relics', 'Unique equipment from the Wayfarer\'s Rift, with rarity, stars, mods and a compatibility with this slime (✓ = made for its class). Level, repair and break relics down in Town → Relics.', `<div class="stack">${['weapon', 'armor', 'charm'].map(relicSlot).join('')}
      <div class="row"><button class="btn small" data-act="goto" data-t="town" data-s="relics">🗡️ All relics</button><button class="btn small" data-act="slime_repair" ${free && Object.keys(s.items).length ? '' : 'disabled'}>🔧 Repair own relics</button></div></div>`)}
    ${sect('Weapons', 'A slime remembers up to three weapon families; practice sharpens them.', `<small class="mute">Favourite: ${s.weapons.favourite} · remembers ${s.weapons.memory.length}/${s.weapons.slots}</small>
      ${Object.entries(s.weapons.proficiency).map(([f, p]) => `<div>${f}${s.weapons.memory.includes(f) ? '' : ' <small class="mute">(forgotten)</small>'} <b>Lv${p.level}</b> <small class="mute">${p.uses} uses</small></div>`).join('')}`)}`;
}

/* ---------------------------------------------------------------- gacha */
function gacha() {
  const st = S.state, r = st.rates, c = r.pull_cost;
  const pc = (x) => (x * 100 >= 10 ? (x * 100).toFixed(1) : x * 100 >= 1 ? (x * 100).toFixed(2) : (x * 100).toFixed(3)) + '%';
  const od = r.odds, col = od.favor ? ['white_favor', 'purple_favor'] : ['white', 'purple'];
  const oddsTable = `<details><summary>Exact odds ${od.favor ? '(Fortune\'s Favor is active)' : ''}</summary><table class="odds"><thead><tr><th>Rarity</th><th>⚪ white / free</th><th>🟣 purple</th><th>★1 ★2 ★3 ★4 ★5 (given that rarity)</th></tr></thead><tbody>${Object.keys(od.white).map((k) => `<tr><td>${chip(k, k)}</td><td>${pc(od[col[0]][k])}</td><td>${pc(od[col[1]][k])}</td><td>${r.stars[k].map((x) => pc(x)).join(' · ')}</td></tr>`).join('')}</tbody></table>
    <small class="mute">These are the chances used for every pull, for one pull or ten. Purple gel multiplies the rare-or-better weights ×${r.purple_boost}, which is about ×${(((1 - od.purple.common) / (1 - od.white.common))).toFixed(1)} on the chance of anything above common. ${od.luck > 1 ? `Your Lucky Charm (×${od.luck.toFixed(1)}) is included. ` : ''}Fortune's Favor doubles the rare-or-better weights for your whole next pull, a ten-pull included. ${r.scholar.join(', ')} are never pulled below ${r.scholar_min}★. No pity timers; no hidden rates.</small></details>`;
  const rates = Object.entries(od[col[0]]).map(([k, v]) => `${chip(`${k} ${pc(v)}`, k)}`).join(' ');
  const w = st.wallet;
  const price = (n) => n >= r.bulk_n ? Math.round(c * n * (1 - r.bulk_discount)) : c * n;
  const b = (n, pay, label, cls) => `<button class="btn ${cls}" data-act="pull" data-n="${n}" data-pay="${pay}" ${w[pay] >= price(n) ? '' : 'disabled'}>${label}<br><small>${price(n)} ${RES[pay][0]}${n >= r.bulk_n ? ` (−${Math.round(r.bulk_discount * 100)}%)` : ''}</small></button>`;
  return `<div class="panel well">
    <div class="blob big"><div class="body"><i></i><i></i></div><span class="em">🎰</span></div>
    <h2>The Last Gacha Well</h2>
    <p class="mute">Each pull wakes a slime. Odds (white / free pull): ${rates}.<br>⚪ White gel and 🟣 purple gel cost ${c} per pull (pull ${r.bulk_n} or more at once for ${Math.round(r.bulk_discount * 100)}% off) — purple gel multiplies rare+ odds ×${r.purple_boost}.</p>
    ${oddsTable}
    <div class="row" style="justify-content:center;gap:12px">
      <button class="btn primary" data-act="pull" data-n="1" data-pay="free" ${st.free_pull.available ? '' : 'disabled'}>🎁 Free daily pull<br><small>${st.free_pull.available ? 'ready!' : `in ${st.free_pull.hours}h`}</small></button>
      ${b(1, 'white_gel', '⚪ Pull ×1', '')}${b(10, 'white_gel', '⚪ Pull ×10', '')}
      ${b(1, 'purple_gel', '🟣 Pull ×1', 'purple')}${b(10, 'purple_gel', '🟣 Pull ×10', 'purple')}
    </div>${adRow(st)}</div>
  <div class="panel flat stack" style="margin:10px 0"><b>🟣 Fuse purple gel ${info('White gel can be fused into purple gel at ' + r.gel_merge + ' white per purple. Purple gel pays for rare-odds pulls, lures, retreats and the mage call.')}</b>
    <div class="row"><button class="btn small ${w.white_gel >= r.gel_merge ? 'primary' : ''}" data-act="merge_gel" data-n="1" ${w.white_gel >= r.gel_merge ? '' : 'disabled'}>${r.gel_merge} ⚪ → 1 🟣</button>
      <button class="btn small" data-act="merge_gel" data-n="10" ${w.white_gel >= r.gel_merge * 10 ? '' : 'disabled'}>${r.gel_merge * 10} ⚪ → 10 🟣</button>
      <button class="btn small" data-act="merge_gel" data-n="max" ${w.white_gel >= r.gel_merge ? '' : 'disabled'}>Fuse all possible</button></div></div>
  ${S.pull ? (() => { const fresh = S.pullAt && (Date.now() - S.pullAt) < 8000 && !MOTION.reduced(); const best = ['legendary','epic','rare','uncommon','common'].find((r) => S.pull.some((s) => s.rarity === r)) || 'common';
    return `<div class="pull-reveal ${fresh ? 'fresh' : ''} rarity-${best}">
      <div class="row" style="justify-content:space-between;align-items:center;margin:8px 0 4px"><div><b>${fresh ? '✨ Summoned!' : 'Last summon'}</b> <span class="mute">${S.pull.length} slime${S.pull.length===1?'':'s'}</span>${best !== 'common' && best !== 'uncommon' ? ` ${chip(best, best)}` : ''}</div><button class="btn small" data-act="dismiss_pull">Dismiss</button></div>
      ${fresh && (best === 'legendary' || best === 'epic') ? `<div class="pull-flash ${best}"></div>` : ''}
      <div class="pull-grid">${S.pull.map((s, i) => `<div class="pull-card ${s.rarity} ${fresh ? 'reveal' : ''}" style="animation-delay:${fresh ? i * 110 : 0}ms">${fresh && (s.rarity === 'legendary' || s.rarity === 'epic') ? '<div class="pull-aura"></div>' : ''}${pullAvatar(s)}<div class="nm"><b>${esc(s.name)}</b></div>
      <div class="sub mute">${esc(s.class_name)}</div><div>${stars(s.stars)}</div>${chip(s.rarity, s.rarity)}
      <div class="sub mute">${s.traits.join(', ')}</div></div>`).join('')}</div></div>`; })() : ''}`;
}

/* ---------------------------------------------------------------- parties */
function mini(id, removeBtn = false) {
  const s = slimeById(id);
  if (!s) return '';
  const d = doing(s);
  return `<div class="mini" data-act="sel" data-id="${s.id}">${avatar(s, 'sm')}<span>${esc(s.name)}</span>${d ? `<small class="mute">${d}</small>` : ''}${bar(s.hp, s.max_hp, 'hp')}
    ${callBtn(s, false)}<button class="btn small" data-act="toggle_row" data-id="${s.id}" title="${s.row === 'back' ? 'Back row (tap to move to the front)' : 'Front row (tap to move to the back)'}">${s.row === 'back' ? '⬅ back' : '▶ front'}</button>
    ${removeBtn ? `<button class="btn small" data-act="party_remove" data-id="${s.id}" title="Remove from party">✕</button>` : ''}</div>`;
}
function parties() {
  const st = S.state;
  const freeSlimes = st.slimes.filter((s) => !s.party && !s.busy);
  return `<div class="panel flat row"><input type="text" data-ui="pname" placeholder="Party name" maxlength="24" value="${esc(ui('pname', ''))}">
      <button class="btn primary" data-act="party_create">➕ New party</button>
      <small class="mute">Parties are fixed at <b>${st.party_size}</b> slimes. Only full parties can battle, hunt together or scout. A slime belongs to one party.</small></div>
    ${st.parties.length > 1 ? `<div class="row" style="margin-top:10px"><button class="btn small" data-act="party_fold" data-open="1">▾ Open all</button><button class="btn small" data-act="party_fold" data-open="0">▸ Fold all</button><small class="mute">Tap a party to open it.</small></div>` : ''}
    <div class="grid cols2" style="margin-top:12px">${st.parties.map((p) => `<details class="panel party" data-keep="pty_${p.id}" ${ui('pty_' + p.id, st.parties.length === 1) ? 'open' : ''}>${partySummary(p)}
      <div class="row" style="margin-top:6px"><button class="btn small" data-act="rename_party" data-pid="${p.id}" data-n="${esc(p.name)}" title="Rename">✏ Rename</button></div>
      ${[...new Set(p.members.map(awayOf).filter(Boolean))].map((a) => `<div class="chip warn" style="margin-bottom:4px">${esc(a.label)} · ${etaHtml(a)}</div>`).join('')}
      ${p.members.length ? `<div class="row" style="gap:6px">👑 <b>${esc(slimeById(p.leader)?.name || '—')}</b> <small class="mute">${p.leader_set ? 'leader (your choice)' : 'leader (highest level)'}</small>
        ${!(p.in_delve || p.away) && p.members.length > 1 ? `<select data-ui="lead_${p.id}">${p.members.map((id) => `<option value="${id}" ${id === p.leader ? 'selected' : ''}>${esc(slimeById(id)?.name)}</option>`).join('')}</select><button class="btn small" data-act="set_leader" data-pid="${p.id}">Set leader</button>` : ''}
        ${p.temp ? badge('hunt party', 'info') : ''}</div>` : ''}
      ${p.members.length ? `<div class="stack mrows">${p.members.map((id) => memberRow(id, !p.activity && !slimeById(id)?.in_dungeon)).join('')}</div>` : ''}
      <div class="row">
        ${!p.full && !(p.in_delve || p.away) ? `<button class="btn small" data-act="party_fill" data-pid="${p.id}">⚡ Fill with best free</button>` : ''}
        ${!(p.in_delve || p.away) ? `<select data-ui="add_${p.id}"><option value="">Add slime…</option>${freeSlimes.map((s) => `<option value="${s.id}">${esc(s.name)} (${esc(s.class_name)} Lv${s.level})</option>`).join('')}</select><button class="btn small" data-act="party_add" data-pid="${p.id}">Add</button>` : ''}
      </div>
      ${!(p.in_delve || p.away) ? `<div class="row" style="margin-top:8px">
        <button class="btn small" data-act="party_rest" data-pid="${p.id}" ${p.members.length ? '' : 'disabled'}>🛏️ Rest</button>
        <select data-ui="pzone_${p.id}">${st.zones.map((z) => `<option value="${z.key}" ${z.key === ui('pzone_' + p.id, st.zones[0].key) ? 'selected' : ''}>${esc(z.name)} (${z.duration}h)</option>`).join('')}</select>
        <button class="btn small" data-act="party_hunt" data-pid="${p.id}" ${p.full ? '' : 'disabled'}>🏞 Hunt together</button>
        </div>` : ''}
      <div class="row" style="margin-top:8px"><button class="btn small danger" data-act="party_disband" data-pid="${p.id}" ${p.activity ? 'disabled' : ''} title="${p.activity ? esc(`Away ${p.activity}: disband it when it is back`) : 'Break the party up (the slimes stay)'}">Disband${p.activity ? ` (away ${esc(p.activity)})` : ''}</button></div>
    </details>`).join('') || '<p class="mute">No parties yet.</p>'}</div>`;
}
/* One member inside an opened party card: no face (the summary above shows it), just its state and the controls. */
function memberRow(id, removeBtn) {
  const m = slimeById(id);
  if (!m) return '';
  const d = doing(m);
  return `<div class="mrow"><div class="mtop"><button class="linkish" data-act="sel" data-id="${m.id}"><b>${esc(m.name)}</b></button>
    <small class="mute">${esc(m.class_name)} Lv${m.level}${d ? ' · ' + d : m.in_dungeon ? ' · ' + esc((PLACE_IC[m.in_dungeon] || ['', 'away'])[1]) : ''}</small></div>
    <div class="mbot"><span class="mhp" title="HP ${m.hp}/${m.max_hp}">${bar(m.hp, m.max_hp, 'hp')}</span>
    <span class="row" style="gap:4px">${callBtn(m, false)}<button class="btn small" data-act="toggle_row" data-id="${m.id}" title="${m.row === 'back' ? 'Back row (tap to move to the front)' : 'Front row (tap to move to the back)'}">${m.row === 'back' ? '⬅ back' : '▶ front'}</button>
    ${removeBtn ? `<button class="btn small" data-act="party_remove" data-id="${m.id}" title="Remove from party">✕</button>` : ''}</span></div></div>`;
}
/* The folded party: where it is, who is in it, and how it is doing, in three short lines. */
function partySummary(p) {
  const st = S.state, ms = p.members.map(slimeById).filter(Boolean);
  const delve = st.dungeon.delves[p.id];
  const trips = [...new Set(ms.filter((m) => m.in_dungeon).map((m) => awayOf(m.id)).filter(Boolean))];   // the party away somewhere together
  const home = (f) => ms.filter((m) => !m.in_dungeon && f(m)).length;
  const at = [['👷', 'at work', home((m) => m.state === 'working')], ['🏞', 'out', home((m) => m.state === 'hunting')], ['📚', 'studying', home((m) => m.state === 'studying')],
    ['🛏', 'resting', home((m) => m.state === 'resting' || m.state === 'sleeping')]].filter((x) => x[2]);
  const status = p.in_delve ? chip(`🕳 Descent${delve ? ' · floor ' + delve.floor : ''}`, 'bad')
    : trips.length ? chip(`${esc(trips[0].label)} · ${etaHtml(trips[0])}`, 'warn')
    : at.length ? at.map(([e, w, n]) => chip(`${e} ${n} ${w}`, w === 'resting' ? 'info' : 'warn')).join('')
    : p.full ? chip('🏠 ready', 'ok') : chip('not full yet');
  const power = Math.round(ms.reduce((a, m) => a + (m.power || 0), 0) * (1 + p.synergy));
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
  const hp = pct(ms.reduce((a, m) => a + m.hp, 0), ms.reduce((a, m) => a + m.max_hp, 0));
  const morale = ms.length ? Math.round(ms.reduce((a, m) => a + m.morale, 0) / ms.length) : 0;
  const hurt = ms.filter((m) => m.hp < m.max_hp * 0.6).length, needy = ms.filter((m) => m.dominant).length;
  const flags = [hurt ? `🤕 ${hurt} hurt` : '', needy ? `🫧 ${needy} need care` : '', ms.filter((m) => m.refuse_dungeon).map((m) => `🚫 ${esc(m.name)} refuses`).slice(0, 2).join(' · ')].filter(Boolean);
  return `<summary class="psum"><div class="row between"><span class="row" style="gap:6px"><span class="caret">▸</span><b>${esc(p.name)}</b>${status}${p.temp ? badge('hunt party', 'info') : ''}</span>${chip(`${p.members.length}/${st.party_size}`, p.full ? 'ok' : 'warn')}</div>
    ${ms.length ? `<div class="pavs">${ms.map((m) => `<button class="pface" data-act="sel" data-id="${m.id}" title="${esc(m.name)} · ${esc(m.class_name)} Lv${m.level}${doing(m) ? ' · ' + doing(m).replace(/<[^>]+>/g, '') : ''} (tap for its card)">${avatar(m, 'sm')}<small>${esc(m.name)}</small></button>`).join('')}</div>
    <small class="mute" title="Leader · party power (the members' power added up, times synergy) · synergy (from how well they get on) · health · average morale">👑 ${esc(slimeById(p.leader)?.name || '—')} · ⚡ ${power} · 🤝 ${(p.synergy * 100).toFixed(1)}% · ❤️ ${hp}% · 💪 ${morale}${flags.length ? ' · <b>' + flags.join(' · ') + '</b>' : ''}</small>` : '<small class="mute">Empty: add slimes to it.</small>'}</summary>`;
}

/* ---------------------------------------------------------------- dungeons */
/* Members of a party that are busy at home (resting, foraging, on a post ...): they can be called back for a trip, at a cost. */
const busyMembers = (pid) => (partyById(pid)?.members || []).map(slimeById).filter((m) => m && m.busy && !m.in_dungeon);
const pullNote = (list) => `${list.length} member(s) are busy at home (${list.slice(0, 5).map((x) => x.name).join(', ')}).\n\nCalling them away costs each −${S.state.gear.adventure.pull_morale} morale and makes them angry (a sleeper is simply woken).\n\n`;
function partyOptions(key, fullOnly = true, includeDelve = false, exclude = null) {
  const st = S.state;
  const home = (p) => p.members.every((id) => { const m = slimeById(id); return m && !m.busy; });
  const parties = st.parties.filter((p) => p.id != exclude);
  const refuser = (p) => p.members.map(slimeById).find((m) => m && m.refuse_dungeon);
  const busyHome = (p) => p.members.map(slimeById).filter((m) => m && m.busy);
  const pullable = (p) => busyHome(p).every((m) => m.can_pull);
  const why = (p) => (!includeDelve && p.in_delve ? 'in the Descent' : !includeDelve && !home(p) && !pullable(p) ? 'away' : fullOnly && !p.full ? `${p.members.length}/${st.party_size} members` : refuser(p) && fullOnly ? `${refuser(p).name} ${refuser(p).refuse_dungeon.replace(/^is /, '')}` : '');
  const okList = parties.filter((p) => !why(p));
  let cur = ui(key, okList[0]?.id);
  if (!okList.some((p) => p.id == cur)) cur = okList[0]?.id;
  S.ui[key] = cur;
  if (!parties.length) return '<small class="mute">No parties yet: make one in the Parties tab.</small>';
  return `<select data-ui="${key}" data-rerender="1">${parties.map((p) => `<option value="${p.id}" ${p.id == cur ? 'selected' : ''} ${why(p) ? 'disabled' : ''}>${esc(p.name)} (${p.members.length}/${st.party_size})${why(p) ? ' — ' + why(p) : !includeDelve && !home(p) ? ` — 📞 ${busyHome(p).length} busy at home (called back)` : ''}</option>`).join('')}</select>${okList.length ? '' : `<small class="mute"> No party is ready (needs a ${fullOnly ? 'full party ' : ''}at home).</small>`}`;
}
function stopPanel(pid, v) {
  const st = S.state, s = v.stop;
  return `<div class="panel flat stack"><b>🏕 Wayside stop</b> <small class="mute">A safe nook between floors: rest once without ambush, and buy supplies for white gel (one of each).</small>
    <div class="row"><button class="btn small" data-act="stop_rest" data-pid="${pid}" ${s.rested || v.ready_in > 0 ? 'disabled' : ''}>🏕 Rest (3h, +50% HP)</button>
    ${s.items.map((i) => `<button class="btn small" data-act="stop_buy" data-pid="${pid}" data-item="${i.key}" ${i.bought || st.wallet.white_gel < i.cost ? 'disabled' : ''} title="${esc(i.desc)}">${esc(i.name)} · ${i.cost} ⚪</button>`).join('')}</div></div>`;
}
function reinforcePanel(pid, v) {
  const st = S.state;
  const home = st.parties.filter((p) => p.full && !p.in_delve && p.members.every((id) => { const m = slimeById(id); return m && !m.busy; }));
  const key = 'rf_' + pid;
  let cur = ui(key, home[0]?.id);
  if (!home.some((p) => p.id == cur)) cur = home[0]?.id;
  S.ui[key] = cur;
  const mage = slimeById(v.callers[0]);
  return `<div class="row"><small class="mute">📯 ${esc(mage?.name)} can call a party to floor ${v.floor}:</small>
    ${home.length ? `<select data-ui="${key}">${home.map((p) => `<option value="${p.id}" ${p.id == cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
    <button class="btn small" data-act="call_reinforcements" data-pid="${pid}" ${st.wallet.purple_gel >= v.call_cost ? '' : 'disabled'}>Call · ${v.call_cost} 🟣</button>` : '<small class="mute">no party is free</small>'}</div>`;
}
/* The strike force: the parties on the same floor that fight it together. A floor takes 1-5 parties by its place in the segment
   (1, 6, 11 one; 2, 7, 12 two; ... 5, 10, 15 five), plus one more when a mage's call brought a party. */
function forceState(pid, v) {
  const dl = S.state.dungeon.delves;
  const power = (p) => p.members.reduce((a, id) => a + (slimeById(id)?.power || 0), 0);
  const cands = v.joinable.map(partyById).filter(Boolean).sort((a, b) => power(b) - power(a));
  const limitFor = (ids) => v.force_cap + (v.called || ids.some((q) => dl[q]?.called) ? 1 : 0);
  let sel = S.ui['force_' + pid];
  if (!Array.isArray(sel)) { sel = []; for (const p of cands) if (2 + sel.length <= limitFor([...sel, p.id])) sel.push(p.id); }
  sel = sel.filter((id) => v.joinable.includes(id));
  while (sel.length && 1 + sel.length > limitFor(sel)) sel.pop();
  S.ui['force_' + pid] = sel;
  return { cands, sel, power, limit: limitFor(sel), canAdd: (q) => 2 + sel.length <= limitFor([...sel, q]) };
}
function forceBox(pid, v) {
  const f = forceState(pid, v), total = 1 + f.sel.length;
  const key = 'forceOpen_' + pid;
  const mine = partyById(+pid);
  return `<details class="panel flat" data-keep="${key}" ${ui(key, true) ? 'open' : ''}><summary><b>⚔ Strike force</b> ${chip(`${total}/${f.limit} part${f.limit === 1 ? 'y' : 'ies'}`, total >= f.limit ? 'warn' : 'ok')}
      <small class="mute">floor ${v.floor} takes ${v.force_cap} part${v.force_cap === 1 ? 'y' : 'ies'}${v.called ? ' + the one a mage called' : ''}</small></summary>
    <div class="row" style="gap:6px;flex-wrap:wrap"><span class="chip ok">✔ ${esc(mine?.name || '')} · ⚡ ${mine ? Math.round(f.power(mine)) : 0}</span>
      ${f.cands.map((p) => { const on = f.sel.includes(p.id); return `<button class="btn small ${on ? 'primary' : ''}" data-act="force_toggle" data-pid="${pid}" data-q="${p.id}" ${on || f.canAdd(p.id) ? '' : 'disabled title="The floor has no room for another party"'}>${on ? '✔' : '＋'} ${esc(p.name)} · ⚡ ${Math.round(f.power(p))}</button>`; }).join('') || '<small class="mute">No other party is on this floor yet.</small>'}</div>
    <small class="mute">Together they fight as one force: ⚡ ${Math.round(f.power(mine || { members: [] }) + f.sel.reduce((a, q) => a + f.power(partyById(q) || { members: [] }), 0))} combined power. The fight is the usual turn-by-turn battle, so more power wins more often.</small></details>`;
}
function dungeonsAll() {
  const st = S.state, d = st.dungeon;
  const delves = Object.entries(d.delves);
  const nowFloors = Object.fromEntries(delves.map(([pid, v]) => [v.floor, pid]));
  const depth = ui('depth', 3), runs = ui('runs', 5), camp = ui('camp_h', 6), tier = ui('tier', 1);
  const floorHtml = (f) => `<div class="floor ${f.boss ? 'boss' : ''} ${nowFloors[f.floor] ? 'now' : ''}"><div class="row between"><b>Floor ${f.floor}${f.boss ? ' · BOSS' : ''}${f.terrain ? ` · ${esc(f.title || f.terrain.name || '')}` : ''}</b><small class="mute">${f.knowledge.toFixed(0)}% known</small></div>
    ${bar(f.knowledge, 100, 'know')}${f.knowledge > 0 ? f.lines.map((l) => `<div class="mute">• ${esc(l)}</div>`).join('') : ''}</div>`;
  const segs = [];
  for (let i = 0; i < d.floors.length; i += d.boss_every) segs.push(d.floors.slice(i, i + d.boss_every));
  const entryParty = partyById(num(ui('dpid', st.parties.find((p) => p.full && !p.in_delve)?.id)));
  const entry = entryParty?.entry || [1];
  const dstart = entry.includes(num(ui('dstart'))) ? num(ui('dstart')) : entry[entry.length - 1];
  const sfirst = num(ui('sfirst', 1), 1), slast = num(ui('slast', sfirst), sfirst);
  const plan = S.plan && S.plan.first === sfirst && S.plan.last === slast ? S.plan : null;
  const descent = `  <div class="panel stack"><h2>🕳 The Hollow Descent</h2>
    ${st.stranded.length ? `<div class="chip bad">🆘 ${st.stranded.length} group(s) of scouts are overdue — open the Scouting tab to send rescuers</div>` : ''}
    <p class="mute">Rough, permanent death. Walk the floors <b>in order</b>. You may only <b>leave for free after a boss floor</b> (every ${d.boss_every}) — go home, train, study, come back stronger. Mid-segment there is one costed escape: a risky <b>Retreat</b> (purple gel). <b>Each slime must have cleared the floors above</b> to enter a floor, so nobody can be carried; other parties may walk the same floors again. Best floor ever: <b>${d.best_floor}</b> of ${d.max_floor}.</p>
    ${d.cleared ? '<div class="panel flat">👑 <b>The Parched King has fallen.</b> The Descent is conquered — but the floors remain for training and scouting.</div>' : ''}
    ${delves.map(([pid, v]) => { const p = partyById(+pid); return `<div class="panel flat"><div class="row between"><b>${esc(p?.name)}</b>${chip(`floor ${v.floor} · exit after boss ${v.boss_floor}`, v.can_leave ? 'ok' : 'bad')}</div>
      <p class="mute">${v.hours}h inside · this floor ${v.knowledge.toFixed(0)}% known · clearing it takes ~${v.next_hours}h inside (≈ ${v.next_lobby}h here)${S.state.clock.mode === 'live' ? ` (~${Math.max(1, Math.round(v.next_lobby / (S.state.clock.rate_now || S.state.clock.lobby_rate) * 60))} real min)` : ''}</p>
      ${v.ready_in > 0 ? `<div class="chip bad">⏱ busy — ${S.state.clock.mode === 'live' ? `back in ~${Math.max(1, Math.round(v.ready_in / (S.state.clock.rate_now || 1) * 60))} real min` : `${v.ready_in}h to go (press +1h / +4h)`}</div>` : ''}
      <div class="row">${v.members.map((id) => mini(id)).join('')}</div>
      ${v.joinable.length || v.force_cap > 1 ? forceBox(pid, v) : `<small class="mute">Floor ${v.floor} is a narrow passage: one party at a time${v.callers.length ? ' (a mage can still call one more)' : ''}.</small>`}
      <div class="row" style="margin-top:6px"><button class="btn primary" data-act="delve_next" data-pid="${pid}" ${v.ready_in > 0 ? 'disabled' : ''}>⚔ Fight floor ${v.floor}</button>${cmdToggle()}
        ${forceState(pid, v).sel.length ? `<button class="btn primary" data-act="delve_next" data-pid="${pid}" data-join="${forceState(pid, v).sel.join(',')}" ${v.ready_in > 0 ? 'disabled' : ''}>⚔ Fight together (${1 + forceState(pid, v).sel.length} parties)</button>` : ''}
        <input type="number" min="1" max="24" value="${camp}" data-ui="camp_h" style="width:70px"><button class="btn" data-act="delve_camp" data-pid="${pid}" ${v.ready_in > 0 || v.camp_left <= 0 ? 'disabled' : ''}>⛺ Camp (h)</button>
        <button class="btn ${v.can_leave ? 'primary' : ''}" data-act="leave_dungeon" data-pid="${pid}" ${v.can_leave ? '' : 'disabled'} title="${v.can_leave ? 'Climb out' : 'Only possible at a checkpoint'}">🚪 Leave</button></div>
      ${v.can_leave ? '' : `<div class="row"><small class="mute">No free way out until the boss of floor ${v.boss_floor} falls.</small>
        <button class="btn small danger" data-act="retreat" data-pid="${pid}" data-cost="${v.retreat.cost}" data-amb="${Math.round(v.retreat.ambush * 100)}" ${v.ready_in > 0 || S.state.wallet.purple_gel < v.retreat.cost ? 'disabled' : ''} title="Costs purple gel, morale, and the flight may be ambushed">🏃 Retreat · ${v.retreat.cost} 🟣</button></div>`}
      ${v.modifier ? `<div class="chip bad wrap">${esc(S.state.modifiers[v.modifier].emoji)} ${esc(S.state.modifiers[v.modifier].name)}: ${esc(S.state.modifiers[v.modifier].desc)}</div>` : ''}
      ${v.stop ? stopPanel(+pid, v) : ''}
      <small class="mute" style="display:block">🎒 Pack: ${(v.pack || []).map((x) => `${esc(x.label)} ×${x.n}`).join(' · ') || '<b>empty</b> (nothing comes from the colony inside)'}</small>
      <small class="mute" style="display:block">⛺ Camp time left on this floor: <b>${v.camp_left}h</b> of ${v.camp_limit}h (the floor number, stretched by how well it is scouted).${v.relief > 0 ? ` Ambushes are ${Math.round(v.relief * 50)}% less likely: another party is closing in from below.` : ''}</small>
      ${v.callers.length ? reinforcePanel(+pid, v) : ''}
      ${giftPanel(+pid)}</div>`; }).join('')}
    <div class="row">${partyOptions('dpid')}
      ${entryParty ? `<label class="f">Start at floor <select data-ui="dstart">${entry.map((f) => `<option value="${f}" ${f === dstart ? 'selected' : ''}>${f}</option>`).join('')}</select></label>` : ''}
      <button class="btn danger" data-act="enter_dungeon">Enter</button></div>
    ${packPanel('descent', S.state.party_size)}
    ${entryParty ? `<small class="mute">${esc(entryParty.name)}: least-travelled member has cleared floor ${entryParty.min_progress}.${entry.length === 1 ? ' They must start from floor 1.' : ''}</small>` : ''}
    <h4>What the colony knows</h4>
    ${segs.map((seg, i) => `<details ${i === 0 || nowFloors[seg[0].floor] ? 'open' : ''}><summary><b>Floors ${seg[0].floor}–${seg[seg.length - 1].floor}</b> <small class="mute">${Math.round(seg.reduce((a, f) => a + f.knowledge, 0) / seg.length)}% known</small></summary>${seg.map(floorHtml).join('')}</details>`).join('')}
  </div>`;
  const scoutIds = (ui('scout_ids', []) || []).map(num);
  const rescueIds = (ui('rescue_ids', []) || []).map(num);
  const walkers = st.slimes.filter((s) => s.state === 'idle' && !s.in_dungeon && !s.grounded && s.hp > 0 && !s.is_vice);
  const chips = (key, ids) => `<div class="row">${walkers.map((s) => `<button class="btn small ${ids.includes(s.id) ? 'primary' : ''}" data-act="pick_walker" data-k="${key}" data-id="${s.id}" title="has cleared floor ${s.progress}" ${s.refuse_dungeon ? 'disabled' : ''}>${ids.includes(s.id) ? '✔ ' : ''}${s.refuse_dungeon ? '🚫 ' : ''}${esc(s.name)} · Lv${s.level} · floor ${s.progress}</button>`).join('') || '<small class="mute">Nobody is free.</small>'}</div>`;
  const stranded = st.stranded.length ? `<div class="panel stack warnbox"><h2>🆘 Overdue scouts</h2>
      <p class="mute">These scouts ran out of supplies. <b>One slime is enough</b> to go and bring them home, and <b>several parties can go together</b> (tap a party to add all its free members; a bigger force breaks through more easily). Floors that are already scouted are a known road: rescuers only have to have walked the <i>unscouted</i> floors on the way, and the trip is shorter. It takes hours and food, can be ambushed, and must arrive before the deadline.</p>
      ${st.stranded.map((e) => `<div class="panel flat"><b>${e.names.map(esc).join(', ')}</b><br><small class="mute">stuck on floor ${e.stuck} (scouting ${e.first}–${e.last}) · ${e.hours_left}h left · rescue takes ${e.rescue_hours}h inside (≈ ${e.rescue_lobby}h here) and ${e.food} 🍖 · must have walked ${e.need ? 'floors up to ' + e.need : 'no floors (the way is scouted)'}</small>
        <div class="row">${st.parties.map((q) => `<button class="btn small" data-act="pick_party" data-k="rescue_ids" data-pid="${q.id}">👥 ${esc(q.name)}</button>`).join('')}</div>
        ${chips('rescue_ids', rescueIds)}
        <button class="btn danger" data-act="rescue" data-sid="${e.id}" ${e.rescue_lobby >= e.hours_left || !rescueIds.length ? 'disabled' : ''}>🛟 Send rescue (${rescueIds.length})</button>
        <small class="mute">${rescueNote(e, rescueIds)}</small></div>`).join('')}</div>` : '';
  const scouting = `<div class="panel stack"><h2>🔭 Scouting ${info('Scouts learn specific floors (any run of floors up to the limit, not only multiples of 5). They must reach 100% of every floor they were sent to within the hour budget; floors they finish stay known even if they run out of time. Leave the budget empty to use the safe budget from the estimate. One slime is enough; more only helps if they are good scouts.')}</h2>
      <p class="mute">Send <b>one to ${st.party_size}</b> slimes (no party needed) to learn floors (1 to ${d.scout_max_floors} at a time). Scouts must reach <b>100% of every targeted floor</b> within the budget, or they are stranded until rescued. The floor above the first one scouted must be <b>scouted already or cleared in the Descent</b> (by anyone in the colony), so even a level-1 slime can go on over known floors.</p>
      ${partyPickRow('scout_ids', st.party_size)}
      ${chips('scout_ids', scoutIds)}
      <div class="row"><label class="f">Floors <input type="number" min="1" max="${d.max_floor}" value="${sfirst}" data-ui="sfirst" style="width:64px"> to <input type="number" min="1" max="${d.max_floor}" value="${slast}" data-ui="slast" style="width:64px"></label>
        <button class="btn small" data-act="scout_plan" ${scoutIds.length ? '' : 'disabled'}>📏 Estimate</button></div>
      ${plan ? `<div class="panel flat"><b>Estimate:</b> ~${plan.nominal}h (between ${plan.low}h and ${plan.high}h) · skill ×${plan.skill}<br>Safe budget: <b>${plan.safe}h</b> costs ${plan.food} 🍖 <button class="btn small" data-act="use_safe" data-h="${plan.safe}">use it</button></div>` : '<small class="mute">Pick the scouts and press Estimate to see how long it should take.</small>'}
      <div class="row"><label class="f">Hour budget <input type="number" min="${d.scout_hours[0]}" max="${d.scout_hours[1]}" value="${ui('shours', '')}" placeholder="auto" data-ui="shours" style="width:80px"></label>
        <button class="btn danger" data-act="scout" ${scoutIds.length ? '' : 'disabled'}>Send scouts (${scoutIds.length})</button></div></div>`;
  const pit = `    <div class="panel stack"><h2>🫧 The Gloop Pit</h2>
      ${d.pit ? `<div class="panel flat"><b>Today (day ${d.pit.day}): ${esc(d.pit.title)}</b><br><span class="mute">${d.pit.terrain.emoji} ${esc(d.pit.terrain.name)} — ${esc(d.pit.terrain.effects)}</span></div>` : ''}
      <p class="mute">A <b>committed</b> XP-farming session. The party fights all the runs (camping when hurt) unless everyone goes down. Nobody dies here, but a downed slime <b>loses morale (never XP) and drops its gear</b> — survivors may carry it back (more likely with high party synergy); else it stays in the Pit's lost-and-found${st.gear.pit_lost.length ? ` (${st.gear.pit_lost.length} item(s) lost there now)` : ''}.</p>
      <div class="row">${partyOptions('gpid')}
        <label class="f">Depth <input type="range" min="1" max="${d.grind_depths}" value="${depth}" data-ui="depth" data-rerender="1"> <b>${depth}</b></label>
        <label class="f">Runs <input type="number" min="1" max="${d.session.grind_runs}" value="${runs}" data-ui="runs" data-rerender="1" style="width:70px"></label>
        <button class="btn small ${ui('pit_lure', false) ? 'primary' : ''}" data-act="pit_lure" title="Richer prey: x${d.pit.lure_xp} XP and x${d.pit.lure_gear} gear drops">${ui('pit_lure', false) ? '✔ ' : ''}Lure (${d.pit.lure_cost} 🟣/run)</button>
        <button class="btn primary" data-act="grind">Commit</button></div>
      ${sessionNote(runs, d.session.grind_ticks, d.session.grind_runs, 'run', 'grind')}
      <small class="mute">Depth 3 = enemies at your party's average level; 1 is easier, 5 is harder and pays more XP. A <b>lure</b> (${d.pit.lure_cost} 🟣 per run) draws richer prey: <b>×${d.pit.lure_xp} XP</b> and <b>×${d.pit.lure_gear} chance of gear</b>; it stops when the purple gel runs out.</small></div>`;
  const ws = st.dungeon.session, wl = ws.wave_level, stopHp = num(ui('wstop', ws.wave_stop), ws.wave_stop);
  const wave = `<div class="panel stack"><h2>🧪 Wave simulation ${info(`A training drill, not a real fight: a full party at home fights waves of monsters whose level lies between the minimum and maximum you set (1-${wl}, past the slimes' own cap), and nobody can die. Each wave takes ${ws.wave_ticks} dungeon hours; waves you lead yourself (Take command) cost no time at all. Send them for up to ${ws.wave_max} waves - days of grinding - and they come home early once someone ends a wave below the health line you choose, or when a wave is lost. The XP is fixed by the monsters and their level (deeper monsters pay more, no luck or rarity involved, split between the members); there is no loot. It also trains battle (class) proficiency and builds teamwork.`)}</h2>
      <p class="mute">A full party fights <b>waves of monsters</b> as a simulation: <b>nobody dies</b>, no loot. Pick the <b>monster level range</b> (up to ${wl}) and up to <b>${ws.wave_max} waves</b> for a long grind; they come home early below the <b>health line</b>.</p>
      <div class="row">${partyOptions('kpid')}<label>Min lvl <input type="number" data-ui="wlo" min="1" max="${wl}" value="${num(ui('wlo', 1), 1)}" style="width:4.5em"></label><label>Max lvl <input type="number" data-ui="whi" min="1" max="${wl}" value="${num(ui('whi', 5), 5)}" style="width:4.5em"></label><label>Waves <input type="number" data-ui="waves" data-rerender="1" min="1" max="${ws.wave_max}" value="${num(ui('waves', 1), 1)}" style="width:4.5em"></label>
        <label title="The party comes home once a member ends a wave below this share of its health">Home below <select data-ui="wstop">${[0, 10, 20, 30, 40, 50, 60].map((x) => `<option value="${x}" ${x === stopHp ? 'selected' : ''}>${x ? x + '% HP' : 'never (fight on)'}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="skirmish">Run the simulation</button>${cmdToggle()}</div>
      ${packPanel('wave', st.party_size)}
      ${sessionNote(ui('waves', 1), ws.wave_ticks, ws.wave_max, 'wave', 'wave')}</div>`;
  return { descent, stranded, scouting, pit, wave };
}


/* ---------------------------------------------------------------- grouped views (sub-tabs) */
function cut(html, from, to) {
  const a = from ? html.indexOf(from) : 0, b = to ? html.indexOf(to) : html.length;
  return html.slice(Math.max(0, a), b < 0 ? html.length : b);
}
/* How long a session will take, said before it starts (a farming session never lasts more than a day, camping included). */
/* A rescue party's mages hasten the trip (dungeon hours), and the lobby clock pays a third of what is left. */
function rescueNote(e, ids) {
  const m = S.state.dungeon.rescue_tailwind, bearers = ids.map(slimeById).filter((x) => x && (x.passives || []).includes('tailwind'));
  const speed = Math.min(m.max, bearers.length * m.each);
  const hours = Math.max(1, Math.ceil(e.rescue_hours * (1 - speed) - 1e-9)), lobby = Math.max(1, Math.ceil(hours / (S.state.clock.dilation?.rescue || 1) - 1e-9));
  return bearers.length ? `🌪️ Tailwind (${bearers.map((x) => esc(x.name)).join(', ')}) shortens the way by ${Math.round(speed * 100)}%: ~${hours}h inside (≈ ${lobby}h here).` : `A slime that has mastered the wind element (the Tailwind passive) shortens the way by ${Math.round(m.each * 100)}% (up to ${Math.round(m.max * 100)}% together). A mage alone does not.`;
}
function sessionNote(runs, ticks, maxRuns, what = 'run', kind = 'adventure') {
  const ss = S.state.dungeon.session, n = Math.max(1, Math.min(num(runs, 1), maxRuns)), hours = n * ticks;
  const lobby = Math.max(1, Math.ceil(hours / (S.state.clock.dilation?.[kind] || 1) - 1e-9));
  const live = S.state.clock.mode === 'live' ? ` (about ${Math.max(1, Math.round(lobby / (S.state.clock.rate_now || S.state.clock.lobby_rate) * 60))} real minutes at the current speed)` : '';
  const cut = num(runs, 1) > maxRuns ? ` <b>Limited to ${maxRuns} ${what}s: a session is ${kind === 'grind' ? 'about one day at home' : 'one day inside'} at most.</b>` : '';
  if (kind === 'wave') return `<small class="mute" style="display:block">⏱ ${n} wave${n > 1 ? 's' : ''} × ${ticks}h = <b>${hours}h inside</b> (≈ <b>${lobby}h</b> here${lobby >= 24 ? `, ${(lobby / 24).toFixed(1)} days` : ''})${live}, at most, plus camping: they come home early when a wave is lost, someone drops below the health line, or the rations run out. They pack up to 66% of the food (🍖 ${Math.floor(S.state.wallet.food * 0.66)} now) and camp when tired. Waves you lead yourself cost no time. The report arrives when they are back.</small>`;
  return `<small class="mute" style="display:block">⏱ ${n} ${what}${n > 1 ? 's' : ''} × ${ticks}h = <b>${hours}h inside</b> (≈ <b>${lobby}h</b> here)${live}. Camping to heal counts too: the party always comes home within ${kind === 'grind' ? ss.pit_hours : ss.max_hours}h inside (earlier if the whole party is knocked out). The report and the haul arrive when it is back.${cut}</small>`;
}
/* Which party (or group of slimes) is away and how long it has left. */
const partyNameOf = (ids) => { const p = (S.state.parties || []).find((q) => ids.every((i) => q.members.includes(i))) || (S.state.parties || []).find((q) => ids.some((i) => q.members.includes(i))); return p ? p.name : null; };
function insideList(items, empty = 'Nobody is inside right now.') {
  if (!items.length) return `<small class="mute">${empty}</small>`;
  return items.map((a) => `<div class="row between"><span>${esc(a.label)} · <b>${esc(partyNameOf(a.ids) || a.names.slice(0, 3).join(', '))}</b>${partyNameOf(a.ids) ? ` <small class="mute">(${esc(a.names.join(', '))})</small>` : ''}</span>${etaHtml(a)}</div>`).join('');
}
/* The Descent: every party inside with its floor and timer. Parties on the same floor fight together, so the one that arrived last sets the timer. */
function descentInside() {
  const st = S.state, delves = Object.entries(st.dungeon.delves);
  if (!delves.length) return '<small class="mute">No party is inside the Descent.</small>';
  const away = awayItems().filter((a) => a.kind === 'delve');
  const byPid = (pid) => away.find((a) => a.pid === +pid);
  const rows = delves.map(([pid, v]) => { const a = byPid(pid); return `<div class="row between"><span>🕳 <b>${esc(partyById(+pid)?.name || 'Party')}</b> · floor ${v.floor}</span>${a ? etaHtml(a) : ''}</div>`; }).join('');
  const floors = {};
  delves.forEach(([pid, v]) => { (floors[v.floor] = floors[v.floor] || []).push(pid); });
  const groups = Object.entries(floors).filter(([, ps]) => ps.length > 1).map(([floor, ps]) => {
    const last = ps.map((pid) => byPid(pid)).filter(Boolean).sort((x, y) => (y.hours || 0) - (x.hours || 0))[0];
    return `<small class="mute" style="display:block">👥 ${ps.map((pid) => esc(partyById(+pid)?.name || '')).join(' + ')} are together on floor ${floor}: they can fight when the last party to arrive is ready ${last ? etaHtml(last) : ''}</small>`;
  }).join('');
  return rows + groups;
}
function dungeons() {
  const v = sub('dungeons');
  const p = dungeonsAll();
  let body;
  if (v === 'descent') body = `<div class="grid cols2">${p.descent}</div>`;
  else if (v === 'scouting') body = `<div class="grid cols2">${p.stranded}${p.scouting}</div>`;
  else if (v === 'pit') body = `<div class="grid cols2">${p.pit}</div>`;
  else if (v === 'quarry') body = quarryView();
  else if (v === 'places') body = placesView();
  else if (v === 'hunts') body = huntsView();
  else if (v === 'wave') body = `<div class="grid cols2">${p.wave}</div>`;
  else body = riftView();
  const here = { pit: ['Gloop Pit'], quarry: ['Starfall'], scouting: ['Scouting', 'Stranded', 'Rescue'], wave: ['Wave simulation'], rift: ["Wayfarer"] }[v];
  const strip = v === 'descent' ? `<div class="panel stack" style="margin-top:12px"><h4>Parties inside</h4>${descentInside()}</div>`
    : here ? `<div class="panel stack" style="margin-top:12px"><h4>Inside now</h4>${insideList(awayItems().filter((a) => (a.kind === 'expedition' || a.kind === 'stranded') && here.some((h) => a.label.includes(h))))}</div>` : '';
  return subnav('dungeons') + body + strip;
}
/* "Send a party": one button per party that has free members; a tap adds (or removes) all of them, up to `cap`. */
function partyPickRow(key, cap) {
  const cur = (S.ui[key] || []).map(num);
  const rows = S.state.parties.map((p) => { const free = pickable(key, p.members); return { p, free, on: free.length && free.every((id) => cur.includes(id)) }; })
    .filter((r) => r.free.length);
  return rows.length ? `<div class="row"><small class="mute">Send a party:</small>${rows.map(({ p, free, on }) => `<button class="btn small ${on ? 'primary' : ''}" data-act="pick_party" data-k="${key}" data-pid="${p.id}" data-cap="${cap}" title="${esc(free.map((id) => slimeById(id)?.name).join(', '))}">${on ? '✔ ' : ''}👥 ${esc(p.name)} (${free.length})</button>`).join('')}</div>` : '';
}
/* Which of these slimes can be picked for this kind of trip right now. */
function pickable(key, ids) {
  return ids.filter((id) => { const s = S.state.slimes.find((x) => x.id === id);
    return s && (key === 'adv_ids' ? !s.busy : s.state === 'idle' && !s.in_dungeon && !s.grounded && s.hp > 0 && !s.refuse_dungeon); });
}
/* ---- sending groups on a trip (Rift, Quarry, other places) ---------------------------------------------------------
   Parties are chosen as whole groups (each goes as its own expedition and fights separately); slimes picked one by one are
   grouped in fives. Slimes with under REFUSE_ENERGY energy are not listed at all; those that refuse are listed greyed out; those
   busy at home (resting, foraging, on a post ...) can be picked and are called back, at a cost in morale and temper. */
function sendInfo(s) {
  const a = S.state.gear.adventure;
  if (s.in_dungeon || s.hp <= 0 || s.needs.energy < a.refuse_energy) return { kind: 'hide' };
  if (s.grounded) return { kind: 'grey', why: 'grounded after a brawl' };
  if (s.refuse_dungeon) return { kind: 'grey', why: s.refuse_dungeon.replace(/^is /, '') };
  if (s.state !== 'idle') return s.can_pull ? { kind: 'away', why: doing(s) } : { kind: 'hide' };
  return { kind: 'ok' };
}
function sendPlan() {
  const st = S.state, cap = st.gear.adventure.max_party;
  const chunk = (ids) => { const out = []; for (let i = 0; i < ids.length; i += cap) out.push(ids.slice(i, i + cap)); return out; };
  const usable = (id) => { const s = slimeById(id); return !!s && ['ok', 'away'].includes(sendInfo(s).kind); };
  const taken = new Set(), groups = [], labels = [];
  for (const pid of (ui('send_parties', []) || [])) {
    const p = partyById(num(pid));
    if (!p) continue;
    const ids = p.members.filter((id) => usable(id) && !taken.has(id));
    ids.forEach((id) => taken.add(id));
    chunk(ids).forEach((c) => { groups.push(c); labels.push(p.name); });
  }
  const solo = (ui('adv_ids', []) || []).map(num).filter((id) => usable(id) && !taken.has(id));
  chunk(solo).forEach((c) => { groups.push(c); labels.push('Slimes'); });
  const all = groups.flat().map(slimeById);
  return { groups, labels, n: all.length, away: all.filter((x) => x.state !== 'idle') };
}
function sendPicker() {
  const st = S.state, a = st.gear.adventure, plan = sendPlan();
  const selP = new Set((ui('send_parties', []) || []).map(num)), selS = new Set((ui('adv_ids', []) || []).map(num));
  const prow = st.parties.map((p) => {
    const info = p.members.map(slimeById).filter(Boolean).map((m) => [m, sendInfo(m)]);
    const go = info.filter(([, i]) => i.kind === 'ok' || i.kind === 'away').length;
    const away = info.filter(([, i]) => i.kind === 'away').length, grey = info.filter(([, i]) => i.kind === 'grey');
    const hidden = info.filter(([, i]) => i.kind === 'hide').length;
    if (!info.length || hidden === info.length) return '';
    const on = selP.has(p.id);
    const note = [away ? `📞 ${away} busy at home` : '', grey.length ? `${grey.length} refusing` : '', hidden ? `${hidden} out of reach` : ''].filter(Boolean).join(' · ');
    const tip = grey.map(([m, i]) => `${m.name} ${i.why}`).join('; ');
    return `<button class="btn small ${on ? 'primary' : ''}" data-act="send_party" data-pid="${p.id}" ${go ? '' : 'disabled'} title="${esc(tip)}">${on ? '✔ ' : ''}👥 ${esc(p.name)} · ${go}/${info.length} can go${note ? ' · ' + esc(note) : ''}</button>`;
  }).filter(Boolean);
  const q = (ui('send_q', '') || '').toLowerCase().trim(), cls = ui('send_cls', '');
  const everyone = st.slimes.filter((x) => sendInfo(x).kind !== 'hide');
  const shown = everyone.filter((x) => (!cls || x.class_name === cls) && (!q || `${x.name} ${x.class_name} ${x.rarity}`.toLowerCase().includes(q)));
  const LIMIT = 60;
  const chip1 = (x) => { const i = sendInfo(x), on = selS.has(x.id);
    return `<button class="btn small ${on ? 'primary' : ''}" data-act="adv_toggle" data-id="${x.id}" ${i.kind === 'grey' ? `disabled title="${esc(x.name + ' ' + i.why)}"` : ''}>${on ? '✔ ' : ''}${esc(x.name)} · Lv${x.level}${i.kind === 'away' ? ' · 📞 ' + i.why : ''}${i.kind === 'grey' ? ' · 🚫 ' + esc(i.why) : ''}</button>`; };
  const html = `<details class="panel flat" data-keep="send_parties_open" ${ui('send_parties_open', true) ? 'open' : ''}><summary><b>👥 Parties</b> ${chip(String(prow.length), 'info')} <small class="mute">${selP.size ? selP.size + ' ticked: each goes as its own group' : 'tick several to send them all at once; each fights separately'}</small></summary>
      <div class="row" style="gap:6px;flex-wrap:wrap">${prow.join('') || '<small class="mute">No party is within reach.</small>'}</div></details>
    <details class="panel flat" data-keep="send_slimes_open" ${ui('send_slimes_open', false) ? 'open' : ''}><summary><b>🧍 Individual slimes</b> ${chip(String(everyone.length), 'info')} <small class="mute">${selS.size ? selS.size + ' picked (sent in groups of ' + a.max_party + ')' : 'pick any slimes, in fives'}</small></summary>
      <div class="row" style="margin-bottom:6px"><input type="search" data-ui="send_q" data-rerender="1" value="${esc(ui('send_q', ''))}" placeholder="Find a slime (name, class, rarity)" style="max-width:260px">
        <select data-ui="send_cls" data-rerender="1"><option value="">All classes</option>${[...new Set(everyone.map((x) => x.class_name))].sort().map((c) => `<option value="${esc(c)}" ${cls === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        ${selS.size ? '<button class="btn small" data-act="send_clear">Clear picks</button>' : ''}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${shown.slice(0, LIMIT).map(chip1).join('') || '<small class="mute">Nobody matches.</small>'}</div>
      ${shown.length > LIMIT ? `<small class="mute">Showing ${LIMIT} of ${shown.length}: search or pick a class to narrow the list.</small>` : ''}
      <small class="mute">Slimes with under ${a.refuse_energy}% energy are not listed; refusing ones are greyed out with the reason.</small></details>`;
  return { plan, html };
}
function sendButton(kind, label, title) {
  const plan = sendPlan(), a = S.state.gear.adventure;
  return `<button class="btn primary" data-act="send_groups" data-kind="${kind}" data-title="${esc(title)}" ${plan.groups.length ? '' : 'disabled'}>${label} · ${plan.groups.length} group${plan.groups.length === 1 ? '' : 's'} (${plan.n} slime${plan.n === 1 ? '' : 's'})</button>${plan.away.length ? `<small class="mute">📞 ${plan.away.length} busy at home will be called back: −${a.pull_morale} morale each and they are angry about it.</small>` : ''}`;
}
function placesView() {
  const st = S.state, a = st.gear.adventure;
  const pick = sendPicker();
  return `<div class="panel stack"><h2>🗺 Send a trip</h2><p class="mute">Any <b>1–${a.max_party}</b> slimes make a group; monsters are one level above the group; nobody dies. Tick several parties and send them all at once: each fights separately.</p>${pick.html}
      <div class="row"><label class="f">Runs <input type="number" min="1" max="${a.max_runs}" value="${ui('adv_runs', 5)}" data-ui="adv_runs" data-rerender="1" style="width:70px"></label></div></div>
    <div class="grid cols2" style="margin-top:12px">${st.places.map((p) => `<div class="panel stack"><h2>${p.emoji} ${esc(p.name)}</h2><p class="mute">${esc(p.blurb)} Finds: ${Object.keys(p.loot).map((k) => esc(k.replace('_', ' '))).join(', ')}.</p>
    <div class="row">${sendButton(p.key, p.emoji + ' Explore', p.name)}</div></div>`).join('')}</div>`;
}
function quarryView() {
  const st = S.state, a = st.gear.adventure;
  const pick = sendPicker();
  return `<div class="grid cols2"><div class="panel stack"><h2>💎 The Starfall Quarry <small class="mute">(ascension stones)</small></h2>
    <p class="mute">Same rules as the Rift: any <b>1–${a.max_party}</b> slimes may go, monsters are <b>one level above</b> the party average, nobody dies (a knocked-out slime loses morale and its relics are battered). The prize is <b>ascension stones</b> (and a little XP) instead of relics. There is no lure here.</p>
    ${pick.html}
    <div class="row"><label class="f">Runs <input type="number" min="1" max="${a.max_runs}" value="${ui('adv_runs', 5)}" data-ui="adv_runs" data-rerender="1" style="width:70px"></label>
      ${sendButton('quarry', '💎 Quarry', 'The Starfall Quarry')}</div>
    ${sessionNote(ui('adv_runs', 5), st.dungeon.session.adv_ticks, a.max_runs)}</div>
  <div class="panel stack"><h2>💎 Ascension stones</h2>
    <div class="row">${Object.entries(st.ascension.stones).map(([r, n]) => `<span class="chip ${r}">${RES['stone_' + r][0]} ${n}${n >= st.ascension.merge && r !== 'legendary' ? ` <button class="btn small" data-act="merge_stones" data-r="${r}">merge ${st.ascension.merge} → 1</button>` : ''}</span>`).join('')}</div>
    <small class="mute">Total worth ${st.ascension.total} common stones. Stars cost ${Object.entries(st.ascension.star_stones).map(([k, v]) => `${k - 1}→${k}★: ${v}`).join(' · ')}. 100 stones of a rarity merge into 1 of the next. The 💎 <b>Starfall Quarry</b> drops stones (${Object.entries(st.ascension.rates).map(([k, v]) => `${k} ${v}%`).join(', ')}); other dungeons hide the odd common stone and boss hoards hold more. Destroying slimes in the 🔥 Chamber also yields stones.</small>
  </div></div>`;
}
function riftView() {
  return riftAll();
}
function town() {
  const v = sub('town');
  const all = townAll();
  const alch = '<div class="panel stack" style="margin-top:12px"><h2>⚗️';
  let body;
  if (v === 'sacrifice') return subnav('town') + sacrificeView();
  if (v === 'kitchen') return subnav('town') + kitchenView();
  if (v === 'hospital') return subnav('town') + hospitalView();
  if (v === 'buildings') body = wakePanel() + cut(all, null, alch);
  else if (v === 'alchemy') body = cut(all, alch, null).replace('margin-top:12px', 'margin-top:0') + `<div class="panel stack" style="margin-top:12px"><h2>⚗️ Brewer</h2><p class="mute">An appointed brewer brews the basic potions the colony is shortest of from the herbs in the stores (never using more than 66% of a stock), one try per ${S.state.jobs.shift}-hour shift.</p>${postPanel('brewer')}</div>`;
  else if (v === 'relics') body = relicsView();
  else body = armoryView();
  return subnav('town') + body;
}
/* ---------------------------------------------------------------- appointments: posts live in their own buildings */
/* Everyone who is in town (not away in a dungeon, hunt, scouting ...), whatever they are doing. */
const inTown = (s) => !s.in_dungeon && (['idle', 'working', 'sleeping', 'resting'].includes(s.state) || (s.state === 'hunting' && !!s.job));
/* Why this slime cannot take the post ('' = it can). */
function holdWhy(s, j) {
  if (s.job && s.job.key === j.key) return 'already holds it';
  if (s.grounded) return 'grounded';
  if (s.stars < j.min_stars) return `needs ${j.min_stars}★`;
  if (j.classes.length && !j.classes.includes(s.archetype)) return 'wrong class';
  if (j.discipline && s.discipline !== j.discipline && s.spec?.disc !== j.discipline && !j.talents.includes(s.archetype)) return `not a ${j.discipline} fighter`;
  if (s.refuse_job) return s.refuse_job.replace(/^is /, '');
  if (s.needs.energy < 25) return 'too tired';
  return '';
}
/* Status tags shown next to a slime in pickers: asleep, at work, hurt, tired, refusing. */
function statusTags(s) {
  const t = [];
  if (s.state === 'sleeping') t.push(`😴 asleep ${Math.round(s.needs.energy)}%`);
  else if (s.state === 'resting') t.push(s.ward ? '🏥 hospital' : '🛏️ resting');
  else if (s.state === 'working') t.push(`👷 ${esc(s.job?.name || 'at work')}`);
  else if (s.state === 'hunting') t.push(s.job ? '🧺 foraging' : '🏞 hunting');
  else t.push('🏠 at home');
  if (s.hp < s.max_hp * 0.5) t.push(s.hp <= 1 ? '🤕 downed' : '🤕 hurt');
  if (s.needs.energy < 25 && s.state !== 'sleeping') t.push('⚡ tired');
  if (s.grounded) t.push('🥊 grounded');
  return t.join(' · ');
}
function wakePanel() {
  const st = S.state;
  const sleepers = st.slimes.filter((s) => s.state === 'sleeping' && !s.in_dungeon);
  const ok = sleepers.filter((s) => s.needs.energy >= 10), tired = ok.filter((s) => s.needs.energy < 50);
  const hurt = st.slimes.filter((s) => ['idle', 'sleeping'].includes(s.state) && !s.in_dungeon && s.hp < s.max_hp && !s.ward);
  const beds = st.jobs.hospital.beds - st.jobs.hospital.used;
  const below = num(ui('tired_below', 25), 25);
  const wearyN = (x) => st.slimes.filter((s) => s.state === 'idle' && !s.in_dungeon && s.needs.energy < x).length;
  const weary = { length: wearyN(below) };
  return `<div class="panel flat stack"><div class="row between"><span>😴 <b>${sleepers.length}</b> asleep in town${sleepers.length - ok.length ? ` · ${sleepers.length - ok.length} under 10% energy are left to sleep` : ''}${tired.length ? ` · ⚠ ${tired.length} would wake grumpy (under 50% energy)` : ''}</span>
    <button class="btn" data-act="wake_all" ${ok.length ? '' : 'disabled'}>☀️ Wake everybody</button></div>
    <div class="row"><button class="btn" data-act="admit_hurt" ${hurt.length && beds > 0 ? '' : 'disabled'} title="Most hurt first, while the ward has beds">🏥 Send all hurt to the Hospital (${hurt.length} hurt · ${Math.max(0, beds)} free beds)</button>
      <span class="row"><select data-ui="tired_below" data-rerender="1"><option value="25" ${below === 25 ? 'selected' : ''}>energy under 25% (${wearyN(25)})</option><option value="50" ${below === 50 ? 'selected' : ''}>energy under 50% (${wearyN(50)})</option></select>
        <button class="btn" data-act="sleep_tired" ${weary.length ? '' : 'disabled'} title="Idle slimes with energy under ${below}%">💤 Send them to sleep (${weary.length})</button></span></div></div>`;
}
/* Notices under the tabs: what changed in the last update, and a reminder to back the colony up to a file (the browser copy is the only copy). */
const LS_NEWS = 'sg_seen_news', LS_EXPORT = 'sg_last_export', LS_SNOOZE = 'sg_backup_snooze';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* blocked */ } };
const BACKUP_DAYS = 3;
function backupAge() { const t = Number(lsGet(LS_EXPORT)); return t ? (Date.now() - t) / 86400000 : null; }
function backupDue() { const a = backupAge(); return (a === null || a >= BACKUP_DAYS) && Date.now() - Number(lsGet(LS_SNOOZE) || 0) > 86400000; }
/* A 5-star legendary's awakening: how it takes being code (settled / at peace / a cog / in despair), why, and its life record. */
function awarenessHtml(a) {
  const stageNote = ['', ' · withdrawn', ' · stops eating on its own: feed it by hand', ' · breaking down'][a.despair_stage] || '';
  const life = a.life ? `<small class="mute">Last two weeks: care ${Math.round(a.life.care * 100)}% · connection ${Math.round(a.life.connection * 100)}% · purpose ${Math.round(a.life.purpose * 100)}% · hardship ${Math.round(a.life.hardship * 100)}%</small>` : '';
  return `<div>🧩 <b>Awareness: ${esc(a.name)}</b> <small class="mute">${a.points}/100</small>${a.outcome ? `<br><span class="${a.temperament === 'despair' ? 'bad' : a.temperament === 'cog' ? 'warn' : 'ok'}">Feels ${esc(a.outcome)}${esc(stageNote)}</span> <small class="mute">(${esc(a.why)})</small>` : ''}${life ? '<br>' + life : ''}</div>`;
}
function requestRow(s) {
  return `<div class="row between panel flat"><span>💬 <b>${esc(s.name)}</b> ${esc(s.request.text)}.</span><span class="row"><button class="btn small primary" data-act="answer_request" data-id="${s.id}" data-yes="1">Grant</button><button class="btn small" data-act="answer_request" data-id="${s.id}" data-yes="0">Decline</button></span></div>`;
}
function notices() {
  const n = S.state?.whats_new, out = [];
  const asks = (S.state?.slimes || []).filter((x) => x.request).slice(0, 3);
  if (asks.length) out.push(`<div class="panel flat stack"><b>💬 Requests</b>${asks.map(requestRow).join('')}</div>`);
  if (S.saveFailed) out.push(`<div class="panel flat row between warnbox" role="alert"><span>⚠️ <b>This browser is not keeping your colony</b> (storage is full or blocked, for example in a private window). Progress will be lost when you close the page. Export a save file now.</span><span class="row"><button class="btn small primary" data-act="export">⬇ Export</button></span></div>`);
  if (S.otherTab) out.push(`<div class="panel flat row between warnbox" role="alert"><span>⚠️ <b>Slime Gacha is open in another tab.</b> This tab is paused so the two cannot overwrite each other's progress.</span><span class="row"><button class="btn small primary" data-act="take_over">Load the latest save here</button></span></div>`);
  if (n && lsGet(LS_NEWS) !== n.id) out.push(`<div class="panel flat row between notice-news"><span>🆕 <b>What's new:</b> ${esc(n.text)}</span><button class="btn small" data-act="dismiss_news">Got it</button></div>`);
  if (backupDue()) { const a = backupAge(); out.push(`<div class="panel flat row between warnbox notice-backup"><span>💾 ${a === null ? 'You have never exported your colony.' : `Your last backup was ${Math.floor(a)} days ago.`} The only copy lives in this browser: export a save file now and then.</span><span class="row"><button class="btn small primary" data-act="export">⬇ Export</button><button class="btn small" data-act="snooze_backup">Later</button></span></div>`); }
  return out.length ? `<div style="padding:0 16px;max-width:1280px;margin:8px auto 0;width:100%">${out.join('')}</div>` : '';
}
/* A post's day plan: eight 3-hour shifts (work / forage / sleep) and up to three "if" rules that win over the slot. */
function planEditor(key) {
  const st = S.state, jb = st.jobs, plan = jb.plans[key];
  const slots = plan ? plan.slots : Array(jb.plan_slots).fill('work'), rules = plan ? plan.rules : [];
  const acts = { work: '🔨 work', forage: '🧺 forage', sleep: '😴 sleep' };
  const optA = (cur) => Object.entries(acts).map(([k, n]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${n}</option>`).join('');
  const hh = (i) => `${String(i * jb.shift).padStart(2, '0')}–${String((i + 1) * jb.shift % 24).padStart(2, '0')}`;
  const needsN = (c) => c !== '' && c !== 'always' && c !== 'no_patients';
  const ruleRow = (i) => { const r = rules[i] || {}, c = ui(`plan_${key}_rc${i}`, r.if || ''); return `<div class="row"><small class="mute">If</small>
      <select data-ui="plan_${key}_rc${i}" data-rerender="1"><option value="">— no rule —</option>${Object.entries(jb.plan_conditions).map(([k, n]) => `<option value="${k}" ${k === c ? 'selected' : ''}>${esc(n.replace('N', needsN(k) ? '…' : 'N'))}</option>`).join('')}</select>
      ${needsN(c) ? `<input type="number" min="0" max="999" data-ui="plan_${key}_rn${i}" value="${num(ui(`plan_${key}_rn${i}`, r.n ?? 10), 10)}" style="width:70px">` : ''}
      <small class="mute">then</small><select data-ui="plan_${key}_ra${i}">${optA(ui(`plan_${key}_ra${i}`, r.do || 'forage'))}</select></div>`; };
  return `<details class="rosmore" data-plan="${key}" ${(S.planOpen || {})[key] ? 'open' : ''}><summary><b>📅 Day plan</b> <small class="mute">${plan ? 'custom' : 'works every shift'} · pantry holds ${jb.pantry_days} days of food</small></summary>
    <small class="mute" style="display:block">What the post does in each 3-hour shift of the day, and rules checked at the start of every shift (the first that fits wins): e.g. “if nobody is hurt: forage”, or “if the pantry holds 10 days or more: sleep”.</small>
    <div class="grid cols2" style="gap:6px;margin:6px 0">${slots.map((a, i) => `<label class="f">${hh(i)} <select data-ui="plan_${key}_s${i}">${optA(ui(`plan_${key}_s${i}`, a))}</select></label>`).join('')}</div>
    ${[0, 1, 2].map(ruleRow).join('')}
    <div class="row" style="margin-top:6px"><button class="btn small primary" data-act="save_plan" data-key="${key}">Save the plan</button><button class="btn small" data-act="reset_plan" data-key="${key}">Work every shift</button></div></details>`;
}
function postPanel(key, extra = '') {
  const st = S.state, j = st.jobs.posts.find((p) => p.key === key);
  const pick = 'post_' + key;
  const town = st.slimes.filter(inTown).filter((s) => !(s.job && s.job.key === j.key));
  const cands = town.filter((s) => !holdWhy(s, j));
  let cur = ui(pick, cands[0]?.id);
  if (!cands.some((s) => s.id == cur)) cur = cands[0]?.id;
  S.ui[pick] = cur;
  const full = j.used >= j.slots;
  return `<div class="panel flat stack"><div class="row between"><b>${j.emoji} ${esc(j.name)}</b><small class="mute">${j.bemoji} ${esc(j.bname)} L${j.blevel} · ${j.used}/${j.slots} place${j.slots > 1 ? 's' : ''} · x${j.mult}</small></div>
    <small>${esc(j.desc)} <span class="mute">${j.min_stars > 1 ? `${j.min_stars}★ or more · ` : ''}${j.classes.length ? 'only ' + j.classes.map(esc).join('/') + ' · ' : ''}natural talent: ${j.talents.map(esc).join(', ')} · a ${st.jobs.shift}-hour shift earns a small bonus.${j.forages ? ' With nothing to do it forages for a shift (call it back any time).' : ''}</span></small>
    ${j.holders.map((h) => { const s = slimeById(h.id); return `<div class="row between panel flat"><span>${s ? avatar(s, 'sm') : ''} <b>${esc(h.name)}</b> <small class="mute">level ${h.level}${h.foraging ? ' · 🧺 foraging' : ' · at work'}</small></span>
      <span class="row">${h.foraging ? `<button class="btn small" data-act="do" data-c="recall" data-id="${h.id}">📞 Call back</button>` : ''}<button class="btn small danger" data-act="stop_job" data-id="${h.id}">Dismiss</button></span></div>`; }).join('') || '<small class="mute">Nobody appointed.</small>'}
    ${full ? '<small class="mute">All places are taken: dismiss someone or upgrade the building.</small>'
      : town.length ? `<div class="row"><select data-ui="${pick}">${town.map((s) => { const w = holdWhy(s, j); return `<option value="${s.id}" ${s.id == cur ? 'selected' : ''} ${w ? 'disabled' : ''}>${esc(s.name)} (${esc(s.class_name)} ${s.stars}★) · ${statusTags(s)}${w ? ' · 🚫 ' + esc(w) : ''}</option>`; }).join('')}</select>
        <button class="btn primary" data-act="assign_job" data-job="${key}" ${cands.length ? '' : 'disabled'}>Appoint</button></div>${cands.length ? '' : '<small class="mute">Nobody in town can take this post right now (see the tags).</small>'}` : `<small class="mute">Nobody free qualifies${j.min_stars > 1 ? ` (${j.min_stars}★+)` : ''}${j.classes.length ? ' (' + j.classes.map(esc).join('/') + ' only)' : ''}.</small>`}
    ${planEditor(key)}
    ${extra}</div>`;
}
function kitchenView() {
  const st = S.state, k = st.jobs.kitchen, b = st.buildings.find((x) => x.key === 'kitchen');
  return `<div class="grid cols2">
  <div class="panel stack"><h2>🍳 Kitchen <small class="mute">L${b.level}/${b.max} · ${esc(b.now)}</small></h2>
    <p class="mute">The chef cooks the recipe you choose into the pantry; hungry slimes eat the most nourishing dish from it by themselves (with auto-care on) before touching the food stores. You can also <b>serve</b> a dish by hand: 'Serve all hungry' below, a Serve button per hungry slime, or 'Serve a dish' on a slime's card. Better chefs unlock better recipes and cook bigger batches.</p>
    <div class="row">${chip(`🍽 Hungry now: ${k.hungry}`, k.hungry ? 'bad' : 'ok')}${chip(`🥘 Pantry ${k.total}/${k.cap}`, 'info')}</div>
    <div class="row"><button class="btn primary" data-act="serve_hungry" ${k.hungry && k.total ? '' : 'disabled'}>🍽 Serve all hungry</button><small class="mute">${k.total ? 'Hand out the best dishes in the pantry' : 'The pantry is empty'}${k.hungry ? '' : ' · nobody is hungry'}.</small></div>
    ${k.hungry_list.map((h) => `<div class="row between panel flat"><span><b>${esc(h.name)}</b> <small class="mute">food ${h.food}%</small></span><button class="btn small" data-act="do" data-c="serve" data-id="${h.id}" ${k.total ? '' : 'disabled'}>🍽 Serve</button></div>`).join('')}
    ${postPanel('chef')}
    ${b.cost ? `<button class="btn ${affordable(b.cost) ? 'primary' : ''}" data-act="upgrade" data-key="kitchen" ${affordable(b.cost) ? '' : 'disabled'}>⬆ Upgrade the Kitchen · ${cost(b.cost)}</button>` : ''}</div>
  <div class="panel stack"><h2>📖 Recipes</h2>
    <div class="row"><label class="f">The chef cooks <select data-act-change="recipe"><option value="auto" ${k.pref === 'auto' ? 'selected' : ''}>the best available</option>${k.recipes.map((r) => `<option value="${r.key}" ${k.pref === r.key ? 'selected' : ''}>${r.emoji} ${esc(r.name)}</option>`).join('')}</select></label></div>
    <table><thead><tr><th>Dish</th><th>Needs</th><th>Gives</th><th>Chef lvl</th><th>Stock</th></tr></thead><tbody>${k.recipes.map((r) => `<tr class="${k.chef_level >= r.level ? '' : 'mute'}"><td>${r.emoji} <b>${esc(r.name)}</b></td><td>${esc(cost(r.cost))}</td><td>${r.servings}× +${r.nutrition} food${r.morale ? `, +${r.morale} morale` : ''}</td><td>${r.level}${r.cold ? ` <small title="Needs Cold Storage level ${r.cold}">❄️${r.cold}</small>` : ''}</td><td>${r.stock}</td></tr>`).join('')}</tbody></table>
    <small class="mute">A dish restores that much of a slime's food need per serving. Chef level ${k.chef_level || '—'}. ❄️ dishes keep only in the Cold Storage (Town › Buildings), which also enlarges the pantry and lets parties carry dishes on trips instead of raw rations.</small></div></div>`;
}
function hospitalView() {
  const st = S.state, h = st.jobs.hospital, b = st.buildings.find((x) => x.key === 'hospital');
  return `<div class="grid cols2">
  <div class="panel stack"><h2>🏥 Hospital <small class="mute">L${b.level}/${b.max} · ${esc(b.now)}</small></h2>
    <p class="mute">With a doctor on duty (a medic), every injured slime at home heals ${h.rate}% of its max HP every hour — far faster than sleeping. The Rest Area now restores energy; this is where health comes back. A doctor with no patients on a shift goes foraging.</p>
    <div class="row">${chip(`🤕 Injured: ${h.injured}`, h.injured ? 'warn' : 'ok')}${chip(`🚑 Wounded (under half): ${h.wounded}`, h.wounded ? 'bad' : 'ok')}${chip(h.on_duty ? '🩺 Doctor on duty' : '🩺 No doctor', h.on_duty ? 'ok' : 'bad')}</div>
    ${h.names.length ? `<small class="mute">Most hurt: ${h.names.map(esc).join(', ')}</small>` : '<small class="mute">Nobody is hurt.</small>'}
    ${postPanel('doctor')}
    ${b.cost ? `<button class="btn ${affordable(b.cost) ? 'primary' : ''}" data-act="upgrade" data-key="hospital" ${affordable(b.cost) ? '' : 'disabled'}>⬆ Upgrade the Hospital · ${cost(b.cost)}</button>` : ''}</div></div>`;
}
function pickSlime(key, filter, idx = 0, expedition = false) {
  const list = S.state.slimes.filter(filter);
  let cur = ui(key, list[Math.min(idx, list.length - 1)]?.id);
  if (!list.some((s) => s.id == cur)) cur = list[Math.min(idx, list.length - 1)]?.id;
  S.ui[key] = cur;
  if (!list.length) return '<small class="mute">nobody is free</small>';
  return `<select data-ui="${key}">${list.map((s) => `<option value="${s.id}" ${s.id == cur ? 'selected' : ''} ${expedition && s.refuse_dungeon ? 'disabled' : ''}>${esc(s.name)} (${esc(s.class_name)} Lv${s.level} ${s.stars}★)${trainTags(s)}${expedition && s.refuse_dungeon ? ' · 🚫 ' + esc(s.refuse_dungeon.replace(/^is /, '')) : ''}</option>`).join('')}</select>`;
}
function huntsView() {
  const st = S.state, j = st.jobs;
  const out = st.slimes.filter((s) => s.state === 'hunting');
  return `<div class="grid cols2">
  <div class="panel stack"><h2>🏞 Hunts & foraging ${info('Hunting sends slimes outside for white gel, food and essence (and a rare purple gel, plus now and then a herb, scrap or a common stone). A hunt also sharpens class proficiency. It costs no resources, only time and risk: a hurt or weak slime can be injured, and one that is too weak may come home with little. Foraging is the same thing done automatically.')}</h2>
    <p class="mute">Slimes can hunt in four zones (from a one-hour dip to the Crust Road). A hunt costs nothing but time and a little health; the better a slime's power against the zone's danger, the safer and richer the haul. Send slimes from their card (Colony tab), a whole party from the Parties tab, or let the Vice Keeper organise big hunts.</p>
    <div class="row"><label class="f">Zone <select data-ui="hz" data-rerender="1">${st.zones.map((z) => `<option value="${z.key}" ${z.key === ui('hz', st.zones[0].key) ? 'selected' : ''}>${esc(z.name)} (${z.duration}h)</option>`).join('')}</select></label>
      ${pickSlime('hs', (s) => !s.in_dungeon && s.state !== 'hunting' && s.state !== 'studying' && !s.grounded, 0, true)}<button class="btn primary" data-act="hunt_pick">🏞 Send hunting</button></div>
    <div class="row">${partyOptions('hpid')}<button class="btn" data-act="hunt_party_pick">🏞 Hunt together</button><small class="mute">A party that hunts together grows closer (synergy).</small></div>
    <small class="mute">Tags show who is asleep, hurt or at work: a sleeper wakes free if over half rested (else it costs mood); a worker leaves their post; a slime under 30% health cannot go.</small>
    <table><thead><tr><th>Zone</th><th>Time</th><th>Danger</th><th>Brings</th></tr></thead><tbody>${st.zones.map((z) => `<tr><td><b>${esc(z.name)}</b><br><small class="mute">${esc(z.desc)}</small></td><td>${z.duration}h</td><td>${z.danger}</td><td>${esc(Object.entries(z.rewards || {}).map(([k, v]) => `${(RES[k] || [k])[0]} ${Array.isArray(v) ? v.join('–') : v}`).join(' · '))}</td></tr>`).join('')}</tbody></table>
    <div class="row"><button class="btn small ${j.forage ? 'primary' : ''}" data-act="forage">🧺 Foraging: ${j.forage ? 'on' : 'off'}</button>
      <small class="mute">With foraging on, slimes that belong to no party, hold no post and have nothing to do hunt by themselves in the best zone they can clear safely (rested, fed and healthy only). Appointed chefs, blacksmiths, brewers and doctors forage on their own for one ${j.shift}-hour shift when their post has nothing to do — and can be called back at once.</small></div></div>
  <div class="panel stack"><h2>🧺 Out now <small class="mute">(${out.length})</small></h2>
    ${out.length ? out.map((s) => `<div class="row between panel flat"><span>${avatar(s, 'sm')} <b>${esc(s.name)}</b> <small class="mute">${s.job ? esc(s.job.emoji + ' ' + s.job.name) + ' · foraging a shift' : 'hunting'}</small></span>
      <span class="row">${etaFor(s.id)}<button class="btn small" data-act="do" data-c="recall" data-id="${s.id}">📞 Call back</button></span></div>`).join('') : '<p class="mute">Nobody is out.</p>'}
    <small class="mute">Calling a slime back is immediate; a hunt cut short brings home only a part of its haul. A worker called back returns to their post.</small></div></div>`;
}
function etaFor(id) { const a = (S.state.away || []).find((x) => x.ids.includes(id)); return a ? `<small class="mute">${etaHtml(a)}</small>` : ''; }
function people() {
  const v = sub('people');
  return subnav('people') + { bonds, keeper, council, records }[v]();
}
function about() {
  const a = S.about;
  if (!a) return '<div class="panel"><p class="mute">Opening the notice board…</p></div>';
  const groups = [...new Set(a.roadmap.map((r) => r.group))];
  const chipFor = (s) => chip(s, s === 'in progress' ? 'warn' : s === 'later' ? 'info' : '');
  return `<div class="panel stack"><div class="row between"><h2>ℹ️ ${esc(a.name)}</h2><span class="chip ok">version ${esc(a.version)}</span></div>
    <p>${esc(a.summary)}</p>
    <small class="mute">Saves are format ${a.save_version}. The Guide tab has the numbers behind every mechanic.</small>
    <div class="panel flat row between ${backupDue() || backupAge() === null ? 'warnbox' : ''}"><span>💾 <b>Back up your colony.</b> ${backupAge() === null ? 'You have never exported it.' : `Last backup: ${Math.floor(backupAge())} day(s) ago.`} The browser copy is the only copy: export a file every few days (the game reminds you after ${BACKUP_DAYS}).</span><span class="row"><button class="btn small primary" data-act="export">⬇ Export</button><button class="btn small" data-act="copy_save">📋 Copy</button></span></div>
    <div class="panel flat"><b>🆕 What's new:</b> ${esc(S.state.whats_new?.text || '')}</div></div>
  ${a.sections.map((s) => `<details class="panel guide" open><summary><b>${s.icon} ${esc(s.title)}</b></summary><ul>${s.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></details>`).join('')}
  <div class="panel stack"><h2>🗺 Still to come</h2><small class="mute">The remaining roadmap, in the order the work is planned.</small>
    ${groups.map((g) => `<h4>${esc(g)}</h4>${a.roadmap.filter((r) => r.group === g).map((r) => `<div class="panel flat"><div class="row between"><b>${esc(r.title)}</b>${chipFor(r.status)}</div><small class="mute">${esc(r.text)}</small></div>`).join('')}`).join('')}</div>`;
}
function guide() {
  const g = S.guide;
  if (!g) return '<div class="panel"><p class="mute">Opening the booklet…</p></div>';
  const q = (ui('guide_q', '') || '').toLowerCase();
  const sections = g.map((sec) => ({ ...sec, items: sec.items.filter((i) => !q || (i.name + ' ' + i.text).toLowerCase().includes(q)) })).filter((sec) => sec.items.length);
  return `<div class="panel stack"><div class="row between"><h2>📖 The Keeper's booklet</h2><input type="search" data-ui="guide_q" data-rerender="1" value="${esc(ui('guide_q', ''))}" placeholder="Search (e.g. morale, anger, stamina)" style="max-width:280px"></div>
    <small class="mute">What every attribute means and what raises or lowers it. The numbers come straight from the game.</small></div>
  ${sections.map((sec) => `<details class="panel guide" ${q || sec.title.startsWith('Needs') ? 'open' : ''}><summary><b>${sec.icon} ${esc(sec.title)}</b> <small class="mute">${esc(sec.blurb)}</small></summary>
    <dl>${sec.items.map((i) => `<dt>${esc(i.name)}</dt><dd>${esc(i.text)}</dd>`).join('')}</dl></details>`).join('') || '<div class="panel"><p class="mute">Nothing matches.</p></div>'}`;
}

/* ---------------------------------------------------------------- academy */
function academy() {
  const all = academyAll();
  const lib = '<div class="panel stack"><h2>📚 Library', spec = '<div class="panel stack"><h2>🧬 Specialization';
  if (sub('academy') === 'library') return subnav('academy') + `<div class="grid acad">${cut(all, lib, spec)}</div>`;
  return subnav('academy') + cut(all, null, lib) + cut(all, spec, null);
}
function mutationNotes(s) {
  const defs = S.state.spell_defs;
  const rows = s.spells.map((k) => defs[k]).filter((d) => d && d.forms && d.forms.length).map((d) => {
    const cur = (s.spell_stage || {})[d.key] || 0;
    return `<div><b>${esc(d.name)}</b>: ${d.forms.map((f) => `<span class="${f.stage <= cur ? '' : 'mute'}">${'✦'.repeat(f.stage)} at mastery ${f.mastery}: ${esc(f.desc)}</span>`).join(' · ')}</div>`;
  });
  return rows.length ? `<details class="rosmore"><summary><b>Spell forms</b> <small class="mute">(fused spells change as mastery grows)</small></summary><small>${rows.join('')}</small></details>` : '';
}
/* What state a slime is in when picked for training: it changes what the training costs or gives. */
function trainTags(s) {
  const tags = [];
  if (s.state === 'sleeping') tags.push(s.needs.energy > 50 ? `😴 asleep (rested ${s.needs.energy}%): wakes free` : `😴 asleep (energy ${s.needs.energy}%): ⚠ waking costs mood`);
  if (s.state === 'working') tags.push('👷 at work: leaves the job');
  if (s.hp < s.max_hp * 0.5) tags.push(s.hp <= 1 ? '🤕 downed' : '🤕 hurt: drills worth less');
  return tags.length ? ' · ' + tags.join(' · ') : '';
}
function academyAll() {
  const st = S.state;
  const slimeSel = (key, filter = () => true, extra = '', idx = 0, prefer = '') => {
    const list = st.slimes.filter(filter).sort((a, b) => (b.discipline === prefer) - (a.discipline === prefer));   // the facility's own classes first
    let cur = ui(key, list[Math.min(idx, list.length - 1)]?.id);
    if (!list.some((s) => s.id == cur)) cur = list[Math.min(idx, list.length - 1)]?.id;   // a slime that left is no longer chosen
    S.ui[key] = cur;   // what the dropdown shows is what the action uses
    if (!list.length) return '<small class="mute">nobody is free</small>';
    return `<select data-ui="${key}" ${extra}>${list.map((s) => `<option value="${s.id}" ${s.id == cur ? 'selected' : ''}>${esc(s.name)} (${esc(s.class_name)} Lv${s.level} ${s.stars}★)${trainTags(s)}</option>`).join('')}</select>`;
  };
  const avail = (s) => !s.in_dungeon && s.state !== 'hunting' && s.state !== 'studying' && !s.grounded;
  const freeN = st.slimes.filter(avail).length;
  const lvl = (k) => st.facilities[k];
  /* A facility's header: level, how full it is; and below it who is in it with the time left. */
  const facHead = (k) => { const f = lvl(k); return `<div class="row between"><b>${f.emoji} ${esc(f.name)}</b><span class="row">${chip(`L${f.level}`, 'info')}${chip(`${f.users.length}/${f.capacity} places`, f.users.length >= f.capacity ? 'bad' : 'ok')}</span></div>`; };
  const facUsers = (k, what) => {
    const f = lvl(k), byParty = {};
    f.users.forEach((u) => { (byParty[u.party || ''] = byParty[u.party || ''] || []).push(u); });
    const parts = Object.entries(byParty).map(([party, us]) => `${party ? `<b>${esc(party)}</b> (${us.map((u) => esc(u.name)).join(', ')})` : us.map((u) => `<b>${esc(u.name)}</b>`).join(', ')} ${etaFor(us[0].id)}`);
    return `<small class="mute" style="display:block">${what}: ${parts.length ? parts.join(' · ') : 'nobody'}. <i>Upgrade it in Town &gt; Buildings for more places.</i></small>`;
  };
  const full = (k) => lvl(k).users.length >= lvl(k).capacity;
  const partyA = partyOptions('sppid');
  const partyB = partyOptions('sppid2', true, false, S.ui.sppid);
  const partyOk = !!S.ui.sppid && !!S.ui.sppid2 && S.ui.sppid != S.ui.sppid2;
  const lib = st.library;
  const scholars = st.slimes.filter((s) => s.can_master && avail(s));
  let lsid = num(ui('lib_s', scholars[0]?.id));
  if (!scholars.some((s) => s.id === lsid)) lsid = scholars[0]?.id;
  S.ui.lib_s = lsid;
  const ls = slimeById(lsid);
  const away = st.slimes.filter((s) => !avail(s)).length;
  const known = ls ? ls.spells : [];
  const ra = ui('res_a', known[0]), rb = ui('res_b', known[1]);
  const nameOf = (k) => (ls?.spell_names || {})[k] || st.spell_defs[k]?.name || k;
  const tg = st.buildings.find((b) => b.key === 'training_grounds');
  const tiers = st.drill.tiers;
  const tier = Math.min(num(ui('dtier', 1), 1), tiers.filter((t) => t.unlocked).length) || 1;
  S.ui.dtier = tier;
  const tr = tiers[tier - 1];
  const discPanel = (d) => {
    const y = st.facility_yards[d.key], ar = st.facility_arenas[d.key];
    return `<div class="panel stack"><h3 style="margin:0">${d.emoji} ${esc(d.style)} <small class="mute">${esc(d.feeds.join(', '))}</small></h3>
      <small class="mute">${esc(d.perk)} · trainer: ${st.jobs.trainer[d.key] ? `<b>+${st.jobs.trainer[d.key]}%</b> gains` : 'none appointed'}</small>
      <div class="panel flat stack">${facHead(y)}${facUsers(y, 'Drilling')}</div>
      <div class="panel flat stack">${facHead(ar)}${facUsers(ar, 'Sparring')}</div>
      ${postPanel('trainer_' + d.key)}</div>`;
  };
  const partyK = st.party_arena, pstyle = ui('pstyle', 'sword');
  const partyFree = lvl(partyK).capacity - lvl(partyK).users.length >= 2 * st.party_size;
  const trainHub = `<div class="panel stack" style="grid-column:1/-1"><h2>🥋 Facilities &amp; trainers</h2>
    <p class="mute">To train <b>one slime</b> — a drill, a spar, an element or a spell — open its card and use the <b>🥋 Train</b> tab. Here are the yards and arenas (who is in them, and their places), the <b>trainers</b> who make them better, and training for <b>whole parties</b>. The Training Grounds (L${tg.level}) unlock stronger drills and set the style ceiling: ${esc(tg.now)}. Upgrade every yard and arena in Town &gt; Buildings.</p>
    <div class="row"><button class="btn small" data-act="goto" data-t="colony">🟢 Pick a slime to train</button></div></div>
  ${st.disciplines.map(discPanel).join('')}
  <div class="panel stack">${facHead(st.party_yard)}
    <small class="mute">A whole party drills, each member in its own field: proficiency for everyone and the party grows closer (synergy). One flat cost for the party.</small>
    <div class="row">${partyOptions('ptpid')}<select data-ui="dtier" data-rerender="1">${tiers.map((t) => `<option value="${t.tier}" ${t.tier === tier ? 'selected' : ''} ${t.unlocked ? '' : 'disabled'}>${esc(t.name)} · ${t.ticks}h · ${esc(cost(t.cost))}${t.unlocked ? '' : ` (Training Grounds ${t.needs})`}</option>`).join('')}</select>
      <button class="btn primary" data-act="party_train" ${lvl(st.party_yard).capacity - lvl(st.party_yard).users.length >= st.party_size && S.ui.ptpid ? '' : 'disabled'}>🥋 Drill the party</button></div>
    ${facUsers(st.party_yard, 'In training')}</div>
  <div class="panel stack">${facHead(partyK)}
    <small class="mute">Two full parties at home fight as teams (non-lethal): a flat 3 ⚪ and 3 hours. Every member gains style XP and proficiency, and each party grows closer.</small>
    <div class="row">${partyA} vs ${partyB}<select data-ui="pstyle">${st.disciplines.map((d) => `<option value="${d.key}" ${d.key === pstyle ? 'selected' : ''}>${esc(d.emoji)} ${esc(d.style)}</option>`).join('')}</select>
      <button class="btn" data-act="spar_parties" ${partyOk && partyFree ? '' : 'disabled'}>Parties spar · 3 ⚪</button></div>
    <small class="mute">${partyOk ? (partyFree ? '' : 'The Party Arena has no room for two more parties: wait or upgrade it.') : 'You need two full parties at home. Make them in the Parties tab.'}</small>
    ${facUsers(partyK, 'In the arena')}</div>`;
  return `<div class="grid acad">
  ${trainHub}
  <div class="panel stack"><h2>📚 Library</h2>
    <p class="mute">Elemental mastery unlocks at <b>3★ for any class</b> (mages get an extra element slot and study faster). Library spell slots: <b>${lib.slots}</b>${lib.tier3 ? '' : ' · Restricted Section (tier-3) needs Library L3'}.</p>
    ${postPanel('librarian')}
    <div class="row"><label class="f">Scholar ${slimeSel('lib_s', (s) => s.can_master && avail(s), 'data-rerender="1"') || ''}</label></div>
    ${ls ? `<div class="stack">${st.elements.basics.map((b) => {
      const e = st.elements.list.find((x) => x.key === b), lv = ls.mastery[b];
      return `<div class="row between"><span>${e.emoji} ${e.name} ${lv !== undefined ? `<b>L${lv}/${ls.mastery_cap}</b>` : '<span class="mute">not attuned</span>'}</span>
        <button class="btn small" data-act="study_lib" data-id="${ls.id}" data-el="${b}" ${avail(ls) ? '' : 'disabled'}>Study (${cost(lib.study_cost)}, 4h)</button></div>`; }).join('')}
      <p>Spells (${ls.spells.length}/${lib.slots}): ${ls.spells.map((k) => `${badge(esc(nameOf(k)) + ((ls.spell_stage || {})[k] ? ' ' + '✦'.repeat(ls.spell_stage[k]) : ''), 'info')} <button class="btn small" data-act="forget" data-id="${ls.id}" data-spell="${k}">forget</button>`).join(' ') || '<span class="mute">none</span>'}</p>
      ${mutationNotes(ls)}</div>` : '<p class="mute">Pull a 3★+ slime to use the Library.</p>'}
    <h4>Spell catalogue</h4>
    <table><thead><tr><th>Spell</th><th>Tier</th><th>Effect</th><th>Cost</th><th></th></tr></thead><tbody>${lib.catalog.map((a) => `<tr><td>${elName(a.element)} <b>${esc(a.name)}</b>${a.creator ? `<br><small class="mute">by ${esc(a.creator)}</small>` : ''}</td><td>T${a.tier}</td>
      <td>${a.kind} ×${a.power}<br><small class="mute">${a.target.replace('_', ' ')} · cd ${a.cooldown}</small></td><td>${cost(lib.learn_cost[a.tier])}</td>
      <td><button class="btn small" data-act="learn" data-spell="${a.key}" ${ls && !ls.spells.includes(a.key) ? '' : 'disabled'}>Learn</button></td></tr>`).join('')}</tbody></table></div>

  <div class="panel stack"><h2>🧪 Spell lab</h2>
    <p class="mute">Fuse two learned spells of <b>different elements</b> into a brand-new spell: Fire + Wind = ⚡ Lightning, Lightning + Fire = 🔆 Plasma… Costs essence, takes hours, can fizzle and backfire (never fatal). Discovered spells join the Library for everyone.</p>
    ${known.length >= 2 ? `<div class="row"><select data-ui="res_a">${known.map((k) => `<option value="${k}" ${k === ra ? 'selected' : ''}>${esc(nameOf(k))}</option>`).join('')}</select> + <select data-ui="res_b">${known.map((k) => `<option value="${k}" ${k === rb ? 'selected' : ''}>${esc(nameOf(k))}</option>`).join('')}</select>
      <button class="btn" data-act="res_preview" data-id="${ls.id}">Preview</button></div>
      <input type="text" data-ui="res_name" placeholder="Name your spell (optional)" maxlength="28" value="${esc(ui('res_name', ''))}">
      ${S.pv ? `<div class="panel flat">→ ${S.pv.element.emoji} <b>${esc(S.pv.element.name)}</b> (tier ${S.pv.element.tier}) · ${Math.round(S.pv.chance * 100)}% success · ${S.pv.hours}h · cost ${cost(S.pv.cost)}<br>
        <button class="btn primary" data-act="research" data-id="${ls.id}">Start the experiment</button></div>` : ''}`
      : '<p class="mute">The scholar needs at least two learned spells of different elements.</p>'}</div>

  <div class="panel stack"><h2>🧬 Specialization</h2>
    <p class="mute">Cross-training builds hybrid classes; the full list of hybrids and what each needs is in the <b>Guide</b> tab (Specialization). Reach style level <b>${st.spec.style}</b> in a discipline outside your class and level <b>${st.spec.level}</b>, then specialize for ${cost(st.spec.cost)}.</p>
        <h4>Ready to specialize</h4>
    ${st.slimes.flatMap((s) => s.spec_options.filter((o) => o.ok && !s.busy).map((o) => `<div class="row between panel flat"><span>${avatar(s, 'sm')} <b>${esc(s.name)}</b> → ${o.emoji} ${esc(o.name)}</span>
      <button class="btn small primary" data-act="specialize" data-id="${s.id}" data-disc="${o.discipline}" data-n="${esc(s.name)}" data-spec="${esc(o.name)}" data-cost="${esc(cost(st.spec.cost))}" ${affordable(st.spec.cost) ? '' : 'disabled'}>Specialize</button></div>`)).join('') || '<small class="mute">Nobody qualifies yet. Spar in an arena that is not your class\'s own.</small>'}</div>
  </div>`;
}

/* ---------------------------------------------------------------- rift (adventure dungeon & relics) */
const RARITY_CLS = { common: '', uncommon: 'uncommon', rare: 'rare', epic: 'epic', legendary: 'legendary' };
const RAR_N = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
const relicStat = (it) => Object.entries(it.stats || {}).map(([k, v]) => `+${v} ${k}`).join(' ');
/* Where a relic is: in the vault or worn (and by whom). */
const findRelic = (uid) => { const st = S.state; const v = st.gear.vault.find((x) => x.uid === uid); if (v) return { it: v, holder: null };
  for (const x of st.slimes) for (const it of Object.values(x.items)) if (it.uid === uid) return { it, holder: x };
  return null; };
const reliquaryLevel = () => (S.state.buildings.find((b) => b.key === 'reliquary') || {}).level || 0;
/* One relic as a tile: its icon framed in its rarity, stars, level, wear and who holds it. Tap for its window. */
function relicTile(it, holder = null) {
  const dur = it.durability === null ? null : Math.round(it.durability / it.max_durability * 100);
  return `<button class="rtile r-${it.rarity}${it.ego ? ' ego' : ''}" data-act="relic_open" data-uid="${it.uid}" title="${esc(it.name)} · ${it.rarity} ${it.stars}★ Lv${it.level} · ${esc(relicStat(it))}">
    <span class="ricon">${it.emoji}${it.ego ? '<i class="egob">👁️</i>' : ''}</span>
    <b class="rname">${esc(it.name)}</b>
    <span class="rstars">${'★'.repeat(it.stars)}<span class="mute">${'★'.repeat(5 - it.stars)}</span> · Lv${it.level}</span>
    <small class="rmeta">${it.slot} · ${holder ? `on ${esc(holder.name)}` : 'vault'}</small>
    ${dur === null ? '' : `<span class="rdur ${dur < 30 ? 'bad' : dur < 70 ? 'warn' : ''}"><i style="width:${dur}%"></i></span>`}</button>`;
}
/* The road a relic travels: level 1-10, then a star (back to level 1), up to 5 stars, then a rarity, up to legendary,
   and at legendary 5★ it can take a soul (an ego relic). Each step says what it needs and what is missing. */
function relicPath(it, free) {
  const rel = reliquaryLevel(), up = { common: 'uncommon', uncommon: 'rare', rare: 'epic', epic: 'legendary' }[it.rarity];
  const needR = (S.state.jobs.forge.rarity_levels || {})[up] || 10;
  const short = (cs) => Object.entries(cs || {}).filter(([k, v]) => (S.state.wallet[k] || 0) < v).map(([k, v]) => `${v - (S.state.wallet[k] || 0)} ${RES[k]?.[0] || k}`).join(' ');
  const btn = (c, label, cs, why) => { const lack = short(cs);
    return `<button class="btn small ${why || lack ? '' : 'primary'}" data-act="item_cmd" data-c="${c}" data-uid="${it.uid}" ${why || lack || !free ? 'disabled' : ''} title="${esc(why || '')}">${label}${cs ? ' · ' + cost(cs) : ''}</button>${lack && !why ? ` <small class="bad">short of ${lack}</small>` : ''}${!free ? ' <small class="mute">(its wearer is away)</small>' : ''}`; };
  const step = (n, label, done, now, body) => `<div class="pstep ${done ? 'done' : now ? 'now' : ''}"><span class="pnum">${done ? '✓' : n}</span><div><b>${label}</b>${body ? `<div>${body}</div>` : ''}</div></div>`;
  const lvlDone = it.level >= 10, starDone = it.stars >= 5, rarDone = !up;
  const starWhy = rel < it.stars ? `The Reliquary must be level ${it.stars} (it is ${rel}): upgrade it in Town › Buildings.` : '';
  const rarWhy = up && rel < needR ? `The Reliquary must be level ${needR} to make it ${up} (it is ${rel}).` : '';
  return `<div class="ppath">
    ${step(1, `Level ${it.level}/10`, lvlDone && starDone, !lvlDone, !lvlDone ? `${btn('level_item', '⬆ Level up', it.level_cost)} <small class="mute">materials of its own tier</small>` : '')}
    ${step(2, `Stars ${it.stars}/5`, starDone, lvlDone && !starDone, lvlDone && !starDone ? `${btn('ascend_star', '🌟 Ascend a star', it.star_cost, starWhy)} <small class="mute">${starWhy ? '<b>' + esc(starWhy) + '</b>' : 'back to level 1, stronger'}</small>` : !starDone ? '<small class="mute">at level 10 (needs Reliquary level ≥ its stars)</small>' : '')}
    ${step(3, up ? `Rarity: ${it.rarity} → ${up}` : 'Rarity: legendary', rarDone, starDone && lvlDone && !rarDone, starDone && lvlDone && up ? `${btn('ascend_rarity', '💎 Raise rarity', it.rarity_cost, rarWhy)} <small class="mute">${rarWhy ? '<b>' + esc(rarWhy) + '</b>' : 'adds a mod; keeps its stars and level'}</small>` : up ? `<small class="mute">at 5★ and level 10, with Reliquary level ${needR} for ${up}</small>` : '')}
    ${step(4, it.ego ? `Ego: soul of ${esc(it.ego.name)}` : 'Ego relic', !!it.ego, !it.ego && rarDone && starDone, !it.ego ? (rarDone && starDone ? `<button class="btn small danger" data-act="item_fuse" data-uid="${it.uid}">👁 Fuse a 5★ legendary slime into it…</button>` : '<small class="mute">a legendary 5★ relic can take the soul of a legendary 5★ slime. A legendary wearing three ego relics grows to level 150.</small>') : '<small class="mute">only 5★ legendary slimes may wield it</small>')}
  </div>`;
}
function relicWindow(m) {
  const st = S.state, f = findRelic(m.uid);
  if (!f) { S.modal = null; return ''; }
  const { it, holder } = f, free = holder ? !holder.busy : true;
  const dur = it.durability === null ? null : Math.round(it.durability / it.max_durability * 100);
  let equip = '';
  if (!holder) {
    const fit = (x) => it.fits.includes(x.archetype);
    const cands = st.slimes.filter((x) => !x.busy).sort((a, b) => fit(b) - fit(a) || b.power - a.power);
    let cur = num(ui('ie_' + it.uid, cands[0]?.id));
    if (!cands.some((x) => x.id === cur)) cur = cands[0]?.id;
    S.ui['ie_' + it.uid] = cur;
    equip = cands.length ? `<div class="row"><select data-ui="ie_${it.uid}">${cands.map((x) => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${fit(x) ? '✓ ' : ''}${esc(x.name)} (${esc(x.class_name)})${x.items[it.slot] ? ' · swaps ' + esc(x.items[it.slot].name) : ''}</option>`).join('')}</select><button class="btn small primary" data-act="item_equip" data-uid="${it.uid}">Equip</button></div>` : '<small class="mute">Nobody is free to wear it.</small>';
  }
  const donors = holder || it.ego ? [] : st.gear.vault.filter((x) => x.uid !== it.uid && x.slot === it.slot && !x.ego);
  return `<div class="scrim" style="z-index:55" data-act="closemodal"></div><div class="modal relicwin" style="width:min(560px,96vw)">
    <header><div class="row" style="gap:10px"><span class="ricon big r-${it.rarity}">${it.emoji}</span><div><h3 style="margin:0">${esc(it.name)}</h3>
      <div class="row" style="gap:4px">${chip(it.rarity, RARITY_CLS[it.rarity])}${stars(it.stars)} <small class="mute">Lv${it.level} · ${it.slot}${it.family ? ' · ' + it.family : ''}</small></div></div></div><button class="btn small" data-act="closemodal">✕</button></header>
    <div class="body stack">
      <div class="row" style="gap:6px">${Object.entries(it.stats).map(([k, v]) => chip(`+${v} ${k}`)).join('')}${it.mods.map((md) => chip(esc(md), 'info')).join('')}</div>
      <small class="mute">${it.ego ? `👁️ Soul of ${esc(it.ego.name)} (Lv${it.ego.level}).` : `Made for: ${it.fits.join(', ')}.`} ${holder ? `Worn by <b>${esc(holder.name)}</b>${it.compat !== null ? ` (💞 ${it.compat}% compatible)` : ''}.` : 'In the vault.'}</small>
      ${dur === null ? '<small class="mute">Unbreakable.</small>' : `<div class="row" style="gap:8px"><span style="flex:1">${bar(it.durability, it.max_durability, dur < 30 ? 'bad' : '', 'Durability', `${it.durability}/${it.max_durability}`)}</span>${it.repair_cost ? `<button class="btn small" data-act="item_cmd" data-c="repair_item" data-uid="${it.uid}" ${free && affordable({ white_gel: it.repair_cost }) ? '' : 'disabled'}>🛠 Repair · ${cost({ white_gel: it.repair_cost })}</button>` : ''}</div>`}
      <h4 style="margin:6px 0 0">Upgrade path</h4>${relicPath(it, free)}
      <h4 style="margin:6px 0 0">${holder ? 'Worn' : 'Equip'}</h4>${holder ? `<div class="row"><button class="btn small" data-act="item_unequip" data-id="${holder.id}" data-slot="${it.slot}" ${free ? '' : 'disabled'}>Take it off ${esc(holder.name)}</button></div>` : equip}
      ${donors.length ? `<h4 style="margin:6px 0 0">Merge another into it</h4><div class="row"><select data-ui="rd_${it.uid}">${donors.map((x) => `<option value="${x.uid}">${x.emoji} ${esc(x.name)} · ${x.rarity} ${x.stars}★ Lv${x.level}</option>`).join('')}</select><button class="btn small danger" data-act="relic_feed" data-uid="${it.uid}">🫧 Merge in</button></div><small class="mute">The relic merged in is used up; this one gains levels, is mended and may take a mod.</small>` : ''}
    </div>
    <footer>${it.salvage && !holder ? `<button class="btn small danger" data-act="item_cmd" data-c="salvage_item" data-uid="${it.uid}" data-ask="Break this relic down for ${esc(cost(it.salvage))}? It is gone for good.">🔨 Break down → ${cost(it.salvage)}</button>` : ''}<button class="btn" data-act="closemodal">Close</button></footer></div>`;
}
/* Town > Relics: every relic, in the vault and worn, as one filterable list. */
function relicsView() {
  const st = S.state, a = st.gear.adventure;
  const worn = st.slimes.flatMap((x) => Object.values(x.items).map((it) => ({ it, s: x })));
  const all = [...st.gear.vault.map((it) => ({ it, s: null })), ...worn];
  const where = ui('rl_where', 'all'), slot = ui('rl_slot', 'all'), sort = ui('rl_sort', 'rarity');
  const sorters = { rarity: (x, y) => RAR_N[y.it.rarity] - RAR_N[x.it.rarity] || y.it.stars - x.it.stars || y.it.level - x.it.level,
    level: (x, y) => y.it.level - x.it.level || y.it.stars - x.it.stars,
    worn_out: (x, y) => (x.it.durability === null ? 2 : x.it.durability / x.it.max_durability) - (y.it.durability === null ? 2 : y.it.durability / y.it.max_durability),
    name: (x, y) => x.it.name.localeCompare(y.it.name) };
  const list = all.filter(({ it, s: h }) => (where === 'all' || (where === 'vault') === !h) && (slot === 'all' || it.slot === slot)).sort(sorters[sort] || sorters.rarity);
  const opt = (o, cur) => Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${n}</option>`).join('');
  const worn_out = all.filter(({ it }) => it.durability !== null && it.durability < it.max_durability * 0.3).length;
  return `<div class="panel stack"><div class="row between"><h2>🗡️ Relics &nbsp;<small class="mute">${st.gear.vault.length} in the vault · ${worn.length} worn</small></h2>
      <div class="row"><label class="f">Show <select data-ui="rl_where" data-rerender="1">${opt({ all: 'All', vault: 'In the vault', worn: 'Worn' }, where)}</select></label>
        <label class="f">Slot <select data-ui="rl_slot" data-rerender="1">${opt({ all: 'Any', weapon: 'Weapon', armor: 'Armor', charm: 'Charm' }, slot)}</select></label>
        <label class="f">Sort <select data-ui="rl_sort" data-rerender="1">${opt({ rarity: 'Rarity', level: 'Level', worn_out: 'Most worn', name: 'Name' }, sort)}</select></label></div></div>
    <p class="mute">Relics come from the Wayfarer's Rift (and the blacksmith's forge). <b>Tap a relic</b> for its upgrade path (level → stars → rarity → ego), to equip it, merge another into it or break it down.${worn_out ? ` <b>${worn_out} relic${worn_out > 1 ? 's are' : ' is'} badly worn.</b>` : ''}</p>
    <div class="row">${Object.entries(a.materials || st.gear.materials).map(([k, v]) => chip(`${RES[k][0]} ${RES[k][1]}: ${v}`)).join('')}
      ${info("Breaking a relic down gives materials of its tier (more, and a better tier, for higher level and stars). Levelling needs materials of the relic's own tier. Star ascension (at level 10) also needs a Reliquary level at least the current star count; raising rarity needs 5 stars, level 10 and Reliquary level 3 (uncommon), 5 (rare), 8 (epic) or 10 (legendary).")}</div>
    ${list.length ? `<div class="rgrid">${list.map(({ it, s: h }) => relicTile(it, h)).join('')}</div>` : `<p class="mute">${all.length ? 'No relic matches.' : "No relics yet. Venture into the Wayfarer's Rift."}</p>`}
    <div class="row"><button class="btn small" data-act="goto" data-t="dungeons" data-s="rift">🧭 To the Wayfarer's Rift</button></div></div>
  <details class="panel" style="margin-top:12px" data-keep="relicsmithOpen" ${ui('relicsmithOpen', false) ? 'open' : ''}><summary><b>🗝️ Reliquary & Relicsmith</b> <small class="mute">${chip(`level ${st.jobs.forge.reliquary}`, 'info')} ${chip(`rarity up to ${st.jobs.forge.rarity_max || '—'}`)} ${chip(`⚒️ relic ${st.jobs.forge.relic_progress}/${st.jobs.forge.shifts}`)}</small></summary>
    <p class="mute">The Reliquary governs relic upgrades: a relic's next star needs it at least as high as the relic's stars; raising rarity needs level 3 (uncommon), 5 (rare), 8 (epic) or 10 (legendary). Upgrade it in Town › Buildings. An appointed <b>relicsmith</b> mends worn relics carried by slimes at home for free and slowly forges a new <b>common</b> relic every ${st.jobs.forge.shifts} shifts' work (${esc(cost(st.jobs.forge.relic_cost))}).</p>
    ${postPanel('relicsmith')}</details>`;
}
/* One spare gear piece: equip it, sell one back, merge identical pieces into the next tier. */
function gearWindow(m) {
  const st = S.state, gf = st.gift, k = m.key, n = st.gear.inventory[k] || 0;
  const defs = Object.fromEntries(st.gear.all.map((x) => [x.key, x])), x = defs[k];
  if (!x || !n) { S.modal = null; return ''; }
  const free = st.slimes.filter((y) => !y.busy);
  let to = num(ui('gg_' + k, free[0]?.id));
  if (!free.some((y) => y.id === to)) to = free[0]?.id;
  S.ui['gg_' + k] = to;
  const ups = st.gear.all.filter((y) => y.slot === x.slot && y.tier === x.tier + 1);
  const back = cost(Object.fromEntries(Object.entries(x.cost).map(([c, v]) => [c, Math.max(1, Math.floor(v * gf.scrap))])));
  const sets = st.gear.sets.filter((z) => z.pieces.includes(k));
  return `<div class="scrim" style="z-index:55" data-act="closemodal"></div><div class="modal" style="width:min(480px,96vw)">
    <header><div class="row" style="gap:10px"><span class="ricon big t${x.tier}">${x.emoji}</span><div><h3 style="margin:0">${esc(x.name)} <small class="mute">×${n}</small></h3><small class="mute">tier ${x.tier} ${x.slot} · ${esc(relicStat(x))}</small></div></div><button class="btn small" data-act="closemodal">✕</button></header>
    <div class="body stack">
      ${sets.length ? `<small class="mute">Part of ${sets.map((z) => `${z.emoji} <b>${esc(z.name)}</b>`).join(', ')}: wear two or three pieces of a set for a bonus.</small>` : ''}
      <h4 style="margin:0">Equip</h4>${free.length ? `<div class="row"><select data-ui="gg_${k}">${free.map((y) => `<option value="${y.id}" ${y.id === to ? 'selected' : ''}>${esc(y.name)} (${esc(y.class_name)})${y.gear[x.slot] ? ' · swaps ' + esc(defs[y.gear[x.slot]]?.name || '') : ''}</option>`).join('')}</select><button class="btn small primary" data-act="gear_give" data-key="${k}">Equip</button></div>` : '<small class="mute">Nobody is free to wear it.</small>'}
      <h4 style="margin:0">Merge up</h4>${ups.length ? `<div class="row">${ups.map((u) => `<button class="btn small" data-act="merge_gear" data-key="${k}" data-into="${u.key}" data-c="${gf.merge_gear}" data-n="${esc(x.name)}" data-in_n="${esc(u.name)}" ${n >= gf.merge_gear ? '' : 'disabled'}>🫧 ${gf.merge_gear} → ${u.emoji} ${esc(u.name)}</button>`).join('')}</div><small class="mute">${n >= gf.merge_gear ? '' : `You need ${gf.merge_gear} of them (you have ${n}).`}</small>` : '<small class="mute">Top tier: nothing to merge into.</small>'}
    </div>
    <footer><button class="btn small danger" data-act="scrap_gear" data-key="${k}" data-n="${esc(x.name)}" data-y="${esc(back)}">💰 Sell back one · ${esc(back)}</button><button class="btn" data-act="closemodal">Close</button></footer></div>`;
}
/* Town > Armory: the gear shop, the spare gear (give, sell back, merge) and the blacksmith. */
function armoryView() {
  const st = S.state, gf = st.gift, fg = st.jobs.forge;
  const defs = Object.fromEntries(st.gear.all.map((x) => [x.key, x]));
  const inv = Object.entries(st.gear.inventory).filter(([k, n]) => n > 0 && defs[k]);
  const free = st.slimes.filter((x) => !x.busy);
  const spare = inv.map(([k, n]) => { const x = defs[k];
    return `<button class="rtile gtile t${x.tier}" data-act="gear_open" data-key="${k}" title="${esc(x.name)} · tier ${x.tier} ${x.slot} · ${esc(relicStat(x))}">
      <span class="ricon">${x.emoji}<i class="gcount">×${n}</i></span><b class="rname">${esc(x.name)}</b><span class="rstars">tier ${x.tier} · ${x.slot}</span><small class="rmeta">${esc(relicStat(x))}</small></button>`; }).join('');
  return `<div class="grid cols2">
    <div class="panel stack"><h2>🛠️ Armory shop ${info('Gear is usable by any class. The Armory level limits which tier it sells. Gear also drops in dungeons — but a fallen slime\'s gear can be lost.')}</h2>
      ${['weapon', 'armor', 'charm'].map((sl) => { const rows = st.gear.shop.filter((g) => g.slot === sl); return rows.length ? `<h4 style="margin:4px 0 0">${{ weapon: '⚔️ Weapons', armor: '🛡️ Armor', charm: '✨ Charms' }[sl]}</h4>
        <div class="shoplist">${rows.map((g) => `<div class="shoprow"><span class="ricon sm t${g.tier}">${g.emoji}</span><span><b>${esc(g.name)}</b> <small class="tierb t${g.tier}">T${g.tier}</small><br><small class="mute">${relicStat(g)}${st.gear.inventory[g.key] ? ` · you have ${st.gear.inventory[g.key]}` : ''}</small></span><button class="btn small" data-act="buy_gear" data-key="${g.key}" ${affordable(g.cost) ? '' : 'disabled'}>Buy · ${cost(g.cost)}</button></div>`).join('')}</div>` : ''; }).join('')}
      <details><summary>🧩 Gear sets</summary><div class="stack">${st.gear.sets.map((x) => `<small>${x.emoji} <b>${esc(x.name)}</b>: ${x.pieces.map((k) => esc(defs[k]?.name || k)).join(', ')}<br><span class="mute">2 pieces: ${relicStat(x.bonus[2])} · 3 pieces: ${relicStat(x.bonus[3])}</span></small>`).join('')}</div></details></div>
    <div class="panel stack"><h2>🎒 Spare gear <small class="mute">(not worn)</small></h2>
      <p class="mute"><b>Tap a piece</b> to equip it on a slime, <b>sell one back</b> for ${Math.round(gf.scrap * 100)}% of its price, or <b>merge</b> ${gf.merge_gear} identical pieces into one of the next tier.</p>
      ${spare ? `<div class="rgrid">${spare}</div>` : '<p class="mute">No spare gear. Buy some in the shop or find it in dungeons.</p>'}
      ${st.gear.pit_lost.length ? `<div class="warnbox">Left behind in the Pit: ${st.gear.pit_lost.map((k) => esc(defs[k]?.name || k)).join(', ')}. A later Pit victory may dig it up.</div>` : ''}</div></div>
  <details class="panel" style="margin-top:12px" data-keep="smithOpen" ${ui('smithOpen', false) ? 'open' : ''}><summary><b>🔨 Blacksmith</b> <small class="mute">${chip(`⚒️ forge ${fg.progress}/${fg.shifts}`, 'info')}</small></summary>
    <p class="mute">An appointed blacksmith slowly forges gear: every ${fg.shifts} shifts' work a piece of <b>the best tier the Armory sells</b>, at ${Math.round(fg.share * 100)}% of the shop price, if the materials are there (a skilled smith gets there sooner). Relics are the Relicsmith's work, in Town › Relics. With no materials the shift goes foraging.</p>
    ${postPanel('blacksmith')}</details>`;
}
function riftAll() {
  const st = S.state, a = st.gear.adventure;
  const pick = sendPicker();
  const rates = Object.entries(a.rates).map(([k, v]) => `${k} ${v}%`).join(' · ');
  return `<div class="grid cols2">
  <div class="panel stack"><h2>🧭 The Wayfarer's Rift <small class="mute">(relics)</small></h2>
    <p class="mute">An adventure dungeon for <b>relics</b>. Any <b>1–${a.max_party}</b> slimes may go; monsters are <b>one level above</b> the party average (a smaller party meets fewer). Nobody dies, but a knocked-out slime loses morale and its relics are battered. Every win may drop a relic — odds are far harsher than the gacha: ${rates}. A <b>lure</b> (${a.lure_cost} 🟣 per run) multiplies the rare odds.</p>
    ${pick.html}
    <div class="row"><label class="f">Runs <input type="number" min="1" max="${a.max_runs}" value="${ui('adv_runs', 5)}" data-ui="adv_runs" data-rerender="1" style="width:70px"></label>
      <button class="btn small ${ui('adv_lure', false) ? 'primary' : ''}" data-act="adv_lure">${ui('adv_lure', false) ? '✔ ' : ''}Lure (🟣)</button>
      ${sendButton('adventure', '🧭 Rift', "The Wayfarer's Rift")}</div>
    ${sessionNote(ui('adv_runs', 5), st.dungeon.session.adv_ticks, a.max_runs)}
    <h4>Materials</h4><div class="row">${Object.entries(a.materials || st.gear.materials).map(([k, v]) => chip(`${RES[k][0]} ${RES[k][1]}: ${v}`)).join('')}</div>
    <div class="row"><button class="btn small" data-act="goto" data-t="town" data-s="relics">🗡️ Your relics (${st.gear.vault.length} in the vault)</button></div></div>
</div>`;
}

/* ---------------------------------------------------------------- bonds (relationship tree) */
function famUnit(u, depth = 0) {
  const pad = depth * 20;
  return `<div style="margin-left:${pad}px">👪 ${u.names.map((n, i) => `${u.alive[i] ? '' : '🪦 '}<b>${esc(n)}</b>`).join(' & ')}</div>
    ${u.children.map((c) => `<div style="margin-left:${pad + 20}px">└ ${c.alive ? '' : '🪦 '}${esc(c.name)}</div>${c.families.map((f) => famUnit(f, depth + 2)).join('')}`).join('')}`;
}
function bonds() {
  const st = S.state, f = st.family;
  const couples = f.ties.couple.map((t) => {
    const aS = slimeById(t.a), bS = slimeById(t.b);
    const bud = `<button class="btn small ${t.bud_in === 0 ? 'primary' : ''}" data-act="bud" data-a="${t.a}" data-b="${t.b}" ${t.bud_in === 0 && aS && bS && !aS.busy && !bS.busy && affordable(f.bud_cost) ? '' : 'disabled'}>🥚 Have a child · ${cost(f.bud_cost)}</button>${t.bud_in ? `<small class="mute"> in ${t.bud_in}d</small>` : ''}`;
    const nm = (id, n) => slimeById(id) ? `<button class="linkish" data-act="sel" data-id="${id}"><b>${esc(n)}</b></button>` : esc(n);
    return `<div class="row between panel flat" style="margin:4px 0"><span>${nm(t.a, t.a_name)} ${f.kinds.couple.emoji} ${nm(t.b, t.b_name)} <small class="mute">bond ${t.bond}</small></span>${bud}</div>`;
  }).join('') || '<small class="mute">No couples yet.</small>';
  const counts = ['best_friend', 'friend', 'mentor', 'rival'].map((k) => chip(`${f.kinds[k].emoji} ${f.ties[k].length} ${esc(f.kinds[k].label.toLowerCase())}`, '')).join(' ');
  return `<div class="grid cols2">
  <div class="stack"><div class="panel stack"><h3>${f.kinds.couple.emoji} ${esc(f.kinds.couple.label)} <small class="mute">(${f.ties.couple.length})</small></h3>${couples}</div>
    <div class="panel stack"><h3>Other ties</h3><div class="row">${counts}</div>
      <small class="mute">Friends, best friends, mentors and rivals are on each slime's card, under <b>Relationships</b>: open a slime to see whom it is close to, clashing with and related to.</small></div></div>
  <div class="stack"><div class="panel stack"><h2>🌳 Family trees</h2>
    <p class="mute">Two slimes who truly love each other can have a child — a new slime with traits, class and rarity drawn from both parents. Ties help parties (synergy, feelings) and hurt when someone is lost.</p>
    ${f.families.length ? f.families.map((r) => `<div class="panel flat">${famUnit(r)}</div>`).join('') : '<p class="mute">No children yet.</p>'}</div></div></div>`;
}

/* ---------------------------------------------------------------- keeper (the player's skills) */
function viceExtras(v) {
  const st = S.state;
  const zone = ui('vh_zone', st.zones[0]?.key), n = num(ui('vh_n', 1), 1);
  S.ui.vh_zone = zone; S.ui.vh_n = n;
  const rivals = st.slimes.filter((s) => s.stars >= st.vice_min_stars && !s.busy && s.id !== v.id);
  let cur = ui('ch_pick', rivals[0]?.id);
  if (!rivals.some((s) => s.id == cur)) cur = rivals[0]?.id;
  S.ui.ch_pick = cur;
  const vs = slimeById(v.id), hunting = vs && vs.busy;
  const ch = st.vice_challenge;
  return `<div class="panel flat stack"><b>🏹 Organise a hunt</b>
      <small class="mute">${esc(v.name)} forms up to ${st.vice_hunt_max} full parties from the free, rested slimes and leads them all (joining the first). The parties disband when the hunt is over.</small>
      <div class="row"><select data-ui="vh_zone">${st.zones.map((z) => `<option value="${z.key}" ${z.key === zone ? 'selected' : ''}>${esc(z.name)} (${z.duration}h)</option>`).join('')}</select>
        <label class="f">Parties <select data-ui="vh_n">${[1, 2, 3].slice(0, st.vice_hunt_max).map((k) => `<option ${k === n ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="vice_hunt" ${hunting ? 'disabled' : ''}>Send the hunt</button></div></div>
    <div class="panel flat stack"><b>⚔ Challenge for the post</b>
      ${ch ? `<div class="row between"><span>${esc(ch.name)} challenges ${esc(v.name)}. A friendly duel decides it if you approve.</span>
          <span class="row"><button class="btn small primary" data-act="resolve_challenge" data-ok="1">Approve</button><button class="btn small" data-act="resolve_challenge" data-ok="0">Reject</button></span></div>`
        : `<small class="mute">Any ${st.vice_min_stars}★+ slime can ask for the post. You must approve; then a non-lethal duel decides. Proud, stronger slimes may ask by themselves.</small>
          <div class="row">${rivals.length ? `<select data-ui="ch_pick" data-rerender="1">${rivals.map((s) => `<option value="${s.id}" ${s.id == cur ? 'selected' : ''}>${esc(s.name)} (${esc(s.class_name)} ${s.stars}★ Lv${s.level})</option>`).join('')}</select><button class="btn" data-act="challenge_vice">Challenge</button>` : '<small class="mute">No free challengers.</small>'}</div>`}</div>`;
}
function viceKeeperPanel() {
  const st = S.state, v = st.vice;
  const elig = st.slimes.filter((s) => s.stars >= st.vice_min_stars && (!s.busy || s.state === 'working') && !s.is_vice);
  let cur = ui('vice_pick', elig[0]?.id);
  if (!elig.some((s) => s.id == cur)) cur = elig[0]?.id;
  S.ui.vice_pick = cur;
  return `<div class="panel stack" style="margin-bottom:12px"><h2>🎖 Vice Keeper</h2>
    <p class="mute">A trusted slime (${st.vice_min_stars}★ or more) who stands in for you. In its own group it can <b>mediate, feed and tend</b> slimes even inside a dungeon where you cannot, and it settles quarrels by itself (serious ones at home are left to you). It holds most Keeper permissions, but <b>never merges or destroys</b>, and cannot itself be merged or destroyed while in office.</p>
    ${v ? `<div class="row between panel flat"><span>🎖 <b>${esc(v.name)}</b> is your Vice Keeper</span><button class="btn small" data-act="dismiss_vice">Step down</button></div>` : '<small class="mute">No Vice Keeper appointed.</small>'}
    ${v ? viceExtras(v) : ''}
    <div class="row">${elig.length ? `<select data-ui="vice_pick" data-rerender="1">${elig.map((s) => `<option value="${s.id}" ${s.id == cur ? 'selected' : ''}>${esc(s.name)} (${esc(s.class_name)} ${s.stars}★ Lv${s.level})</option>`).join('')}</select><button class="btn primary" data-act="appoint_vice">${v ? 'Replace' : 'Appoint'}</button>` : `<small class="mute">Nobody free with ${st.vice_min_stars}★ or more.</small>`}</div></div>`;
}
function keeper() {
  const k = S.state.keeper;
  const pips = (r, m) => '●'.repeat(r) + '○'.repeat(m - r);
  return viceKeeperPanel() + `<div class="panel stack"><div class="row between"><h2>🧙 ${esc(k.title)} <small class="mute">level ${k.level}/${k.max_level}</small></h2>${chip(`${k.points} skill point${k.points === 1 ? '' : 's'}`, k.points ? 'ok' : '')}</div>
    ${bar(k.xp, k.xp_next, 'know', `XP ${k.xp}/${k.xp_next}`)}
    <p class="mute">You earn Keeper XP by tending slimes, pulling, winning fights, clearing floors, scouting, mediating, forging, brewing and by seeing families grow. Each level gives a skill point (a bonus one every 5 levels).</p></div>
  <div class="panel stack" style="margin-top:12px"><div class="row between"><h3>🏆 Achievements <small class="mute">${k.achievements.filter((x) => x.done).length}/${k.achievements.length}</small></h3>
    <button class="btn small" data-act="keeper_respec" title="Forget every learned skill and get the points back" ${affordable(k.respec.cost) ? '' : 'disabled'}>🔄 Respec · ${cost(k.respec.cost)}</button></div>
    <div class="grid cols2">${k.achievements.map((x) => `<div class="row between ${x.done ? '' : 'mute'}"><span>${x.done ? x.emoji : '🔒'} <b>${esc(x.name)}</b><br><small>${esc(x.desc)}${x.title ? ` · title “${esc(x.title)}”` : ''}</small></span>${x.done && x.title ? `<button class="btn small ${k.title_pick === x.key ? 'primary' : ''}" data-act="keeper_title" data-key="${k.title_pick === x.key ? '' : x.key}">${k.title_pick === x.key ? 'Worn' : 'Wear'}</button>` : ''}</div>`).join('')}</div>
    ${gentleBadges(k.gentle)}</div>
  <div class="grid cols2" style="margin-top:12px">${Object.entries(k.branches).map(([b, br]) => `<div class="panel stack"><h3>${br.emoji} ${esc(br.name)}</h3>
    ${k.skills.filter((s) => s.branch === b).map((s) => `<div class="panel flat"><div class="row between"><b>${s.emoji} ${esc(s.name)}${info(s.per_rank + ' (per rank). Needs Keeper level ' + s.level + '+, +2 for each further rank.')}</b><span>${pips(s.rank, s.max_rank)}</span></div>
      <div class="row" style="margin-top:4px"><button class="btn small ${!s.why_not ? 'primary' : ''}" data-act="keeper_learn" data-key="${s.key}" ${s.why_not ? 'disabled' : ''} title="${esc(s.why_not || '')}">${s.rank >= s.max_rank ? 'Mastered' : 'Learn'}</button>${s.why_not && s.rank < s.max_rank ? `<small class="mute">${esc(s.why_not)}</small>` : ''}</div></div>`).join('')}
    ${k.actives.filter((a) => a.branch === b).map((a) => `<div class="panel flat" style="border-left:3px solid var(--accent)"><div class="row between"><b>${a.emoji} ${esc(a.name)}${info(a.desc + (a.unlocked ? '' : ` Unlocked by ${a.needs}.`))}</b><small class="mute">every ${a.cooldown_days} day${a.cooldown_days > 1 ? 's' : ''}</small></div>
      <div class="row" style="margin-top:4px"><button class="btn small ${a.ready ? 'primary' : ''}" data-act="keeper_use" data-key="${a.key}" ${a.ready ? '' : 'disabled'}>${a.unlocked ? (a.ready ? 'Use' : 'Recovering') : 'Locked'}</button></div></div>`).join('')}</div>`).join('')}</div>`;
}

/* ---------------------------------------------------------------- merge & destroy */
function sacrificeView() {
  const st = S.state;
  const free = st.slimes.filter((s) => !s.busy);
  const pick = (key, idx) => {
    const list = key === 'mt' ? free : free.filter((s) => !s.is_vice);        // the Vice Keeper is never a donor or destroyed
    let cur = ui(key, list[Math.min(idx, list.length - 1)]?.id);
    if (!list.some((s) => s.id == cur)) cur = list[Math.min(idx, list.length - 1)]?.id;
    S.ui[key] = cur;
    return list.length ? `<select data-ui="${key}" data-rerender="1">${list.map((s) => `<option value="${s.id}" ${s.id == cur ? 'selected' : ''}>${esc(s.name)} (${esc(s.class_name)} ${esc(s.rarity)} Lv${s.level} ${s.stars}★)</option>`).join('')}</select>` : '<small class="mute">nobody is free</small>';
  };
  const away = st.slimes.length - free.length;
  const t = pick('mt', 0), d = pick('md', 1), ds = pick('ds', 0);
  const tid = num(S.ui.mt), did = num(S.ui.md), sid = num(S.ui.ds);
  const tsl = slimeById(tid), dsl = slimeById(did), ssl = slimeById(sid);
  const pv = S.mprev && S.mprev.t === tid && S.mprev.d === did ? S.mprev : null;
  const ok = free.length >= 2 && tid !== did;
  return `<div class="grid cols2">
    <div class="panel stack"><h2>🫧 Merge two slimes</h2>${gentleNote(st.keeper.gentle)}
      <p class="mute">The <b>donor</b> is consumed: its collected XP and a share of its stats go to the <b>target</b>. It lowers the whole colony's morale, and <b>sacrifices compound</b> (stress now <b>${st.stress}</b>; it fades by 1 per day). Slimes away from the colony cannot be chosen${away ? ` (${away} away now)` : ''}. The Council tab still suggests good pairs.</p>
      ${bar(Math.min(st.stress, 5), 5, 'morale', 'Sacrifice stress', st.stress)}
      <div class="row"><label class="f">Target (keeps living) ${t}</label><label class="f">Donor (consumed) ${d}</label></div>
      ${tid === did && free.length >= 2 ? '<small class="mute">Choose two different slimes.</small>' : ''}
      ${pv ? `<div class="panel flat"><b>${esc(dsl?.name)} → ${esc(tsl?.name)}</b>: +${pv.xp} XP · compatibility ${pv.compat >= 0 ? '+' : ''}${pv.compat} (${esc(pv.label)}) · ${pv.relief ? 'the colony would be relieved: <b>no morale change</b>' : `colony morale cost about ${pv.grief}`}</div>` : '<small class="mute">Press Preview to see the XP, compatibility and morale cost.</small>'}
      <div class="row"><button class="btn" data-act="merge_preview" ${ok ? '' : 'disabled'}>🔍 Preview</button>
        <button class="btn danger" data-act="merge" data-t="${tid}" data-d="${did}" data-tn="${esc(tsl?.name)}" data-dn="${esc(dsl?.name)}" data-xp="${pv ? pv.xp : '?'}" data-g="${pv ? pv.grief : '?'}" ${ok ? '' : 'disabled'}>Merge</button></div></div>
    <div class="panel stack"><h2>🔥 Destroy a slime</h2>
      <p class="mute">The Destruction Chamber breaks a slime into white gel and ascension stones (more for higher rarity, stars and chamber level). It is gone forever and the colony mourns (sacrifice stress).</p>
      <div class="row">${ds}</div>
      ${ssl ? `<div class="panel flat">${esc(ssl.name)} (${esc(ssl.rarity)} ${ssl.stars}★ Lv${ssl.level}) would give: <b>${esc(cost(ssl.ascend.chamber))}</b></div>` : ''}
      <button class="btn danger" data-act="destroy_slime" data-id="${sid}" data-n="${esc(ssl?.name)}" data-y="${esc(ssl ? cost(ssl.ascend.chamber) : '')}" ${ssl ? '' : 'disabled'}>🔥 Destroy</button></div></div>
  <p class="mute" style="margin-top:12px">Relics and gear are merged, sold back and broken down where they live: <button class="btn small" data-act="goto" data-t="town" data-s="relics">🗡️ Relics</button> <button class="btn small" data-act="goto" data-t="town" data-s="armory">🛠️ Armory</button></p>`;
}

/* ---------------------------------------------------------------- town */
function townAll() {
  const st = S.state;
  return `<div class="grid cols3">${st.buildings.map((b) => `<div class="panel stack"><h3>${b.emoji} ${esc(b.name)} <small class="mute">L${b.level}/${b.max}</small></h3>
      ${bar(b.level, b.max)}<p>${esc(b.now)}</p>
      ${b.building ? '<p class="chip warn">🚧 Under construction</p>' : b.cost ? `<p class="mute">Next: ${esc(b.nxt)}</p><button class="btn ${affordable(b.cost) ? 'primary' : ''}" data-act="upgrade" data-key="${b.key}" ${affordable(b.cost) ? '' : 'disabled'}>⬆ Upgrade · ${cost(b.cost)}</button>` : '<p class="chip ok">Max level</p>'}</div>`).join('')}</div>
  <div class="panel stack" style="margin-top:12px"><h2>⚗️ Alchemy Lab <small class="mute">(level ${st.potions.lab}: brews up to grade ${st.potions.lab})</small></h2>
    <p class="mute">A slime brews potions from coloured herbs: 🟢 <b>green</b> = health, 🔴 <b>red</b> = strength, 🔵 <b>blue</b> = armor, 🟡 <b>yellow</b> = stamina. Each makes its basic potion; <b>two different herbs combine</b> into a further attribute (lifesteal, guard, regeneration, magic, crit, speed & evasion). The daily Pit's terrain decides which herb is plentiful; other dungeons drop a few. A magical brewer (medics and necromancers have a knack) and a roomy lab improve the odds; failures lose the gel and half the herbs.</p>
    <div class="row">${Object.entries(st.potions.herbs).map(([c, n]) => chip(`${RES['herb_' + c][0]} ${n}`)).join('')}</div>
    <div class="row"><span>🪶 Phoenix Feathers: <b>${st.feathers.have}</b> <small class="mute">a slime that would die in battle rises with ${Math.round(st.feathers.hp * 100)}% HP instead; one is used each time</small></span>
      <button class="btn small ${affordable(st.feathers.cost) ? 'primary' : ''}" data-act="craft_feather" ${affordable(st.feathers.cost) ? '' : 'disabled'}>Craft · ${cost(st.feathers.cost)}</button></div>
    <div class="row"><label class="f">Brewer <select data-ui="brewer">${st.slimes.filter((x) => !x.busy).map((x) => `<option value="${x.id}">${esc(x.name)} (${esc(x.class_name)})</option>`).join('')}</select></label>
      <label class="f">Potion <select data-ui="brew_kind" data-rerender="1">${st.potions.kinds.map((k) => `<option value="${k.key}" ${k.key === ui('brew_kind', 'stamina') ? 'selected' : ''}>${k.emoji} ${esc(k.name)} — ${esc(k.effect)}</option>`).join('')}</select></label>
      <label class="f">Grade <select data-ui="brew_grade" data-rerender="1">${st.potions.grades.map((g) => `<option value="${g.grade}" ${g.grade == ui('brew_grade', 1) ? 'selected' : ''} ${g.grade > st.potions.lab ? 'disabled' : ''}>${g.grade}</option>`).join('')}</select></label>
      ${(() => { const k = st.potions.kinds.find((x) => x.key === ui('brew_kind', 'stamina')) || st.potions.kinds[0]; const gr = num(ui('brew_grade', 1), 1); const c = k.costs[gr - 1];
        return `<button class="btn primary" data-act="brew" ${affordable(c) && gr <= st.potions.lab ? '' : 'disabled'}>Brew · ${cost(c)} · ${st.potions.grades[gr - 1].brew_hours}h</button>`; })()}</div>
    <small class="mute">Grades: ${st.potions.grades.map((g) => `${g.grade}: +${Math.round(g.bonus * 100)}% for ${g.hours}h`).join(' · ')}</small>
    <div class="row">${st.potions.stock.map((p) => chip(`${(st.potions.kinds.find((k) => k.key === p.kind) || {}).emoji} ${p.kind} G${p.grade} ×${p.n}`, 'info')).join('') || '<small class="mute">No potions yet.</small>'}</div>
    <div class="row"><button class="btn small ${st.potions.autonomy ? 'primary' : ''}" data-act="autonomy">🤖 Slime autonomy: ${st.potions.autonomy ? 'on' : 'off'}</button>
      <small class="mute">When on, slimes help themselves to up to ${Math.round(st.potions.autonomy_share * 100)}% of your stocks without asking: they drink potions (tired ones stamina, hurt ones vigor, class-suited ones before a trip), mend worn gear, dress themselves from the relic vault and armory (taking clearly better gear too), level the relics they wear, merge spare gear up a tier, brew potions the colony is short of, and go to train or study when that is what they want — at least 34% of the most you ever held is always left for you. Gel for the training they start comes only from an allowance of ${st.potions.auto_gel_hour} white gel per real hour (left now: ${st.potions.auto_gel}).</small></div></div>`;
}

/* ---------------------------------------------------------------- council */
function council() {
  const st = S.state, c = S.council;
  const sel = (key, idx = 0) => `<select data-ui="${key}">${st.slimes.map((s) => `<option value="${s.id}" ${s.id == ui(key, st.slimes[Math.min(idx, st.slimes.length - 1)]?.id) ? 'selected' : ''}>${esc(s.name)} (${esc(s.class_name)})</option>`).join('')}</select>`;
  const comp = S.compat;
  const shadow = st.shadow && st.shadow.hours > 0 ? `<small class="mute">🌑 The Keeper's shadow: after a troublemaker was removed, quarrels are rarer for ${st.shadow.hours >= 24 ? Math.ceil(st.shadow.hours / 24) + ' more day(s)' : st.shadow.hours + 'h more'}.</small>` : '';
  const quarrels = `<div class="panel stack"><h3>Quarrels</h3>${shadow}${st.conflicts.length ? st.conflicts.map((q) => `<div class="row between panel flat"><span>${esc(slimeById(q.a)?.name)} vs ${esc(slimeById(q.b)?.name)}<br><small class="mute">${esc(q.reason)} · severity ${q.severity}</small></span>
        ${q.away.length ? `<small class="mute">${esc(q.away.join(' & '))} away — out of your hands</small>` : `<span class="row"><button class="btn small" data-act="mediate" data-cid="${q.id}" data-m="talk" ${q.retry ? `disabled title="Not ready to talk yet: try again in ${q.retry}h (a snack works now)"` : ''}>${q.retry ? `Talk in ${q.retry}h` : 'Talk'}</button><button class="btn small" data-act="mediate" data-cid="${q.id}" data-m="snack" ${st.wallet.food >= 2 ? '' : 'disabled'}>Snack (2🍖)</button></span>`}</div>`).join('') : '<p class="mute">The colony is peaceful.</p>'}</div>
    </div>`;
  const verdicts = [['KEEP', '🛡 Keep', 'worth keeping: strong, liked or close to someone'], ['FLEX', '🔄 Flexible', 'could go either way'],
    ['SACRIFICE?', '🔥 Merge', 'the best candidates to merge away']];
  const table = (rows) => `<table><thead><tr><th>Slime</th><th>Score</th><th>Compat</th><th>Why</th></tr></thead><tbody>${rows.map((r) => `<tr><td><a href="#" data-act="sel" data-id="${r.id}">${esc(r.name)}</a></td><td>${r.score}</td><td>${r.avg_compat >= 0 ? '+' : ''}${r.avg_compat}</td><td class="mute">${esc(r.reasons.join(', ') || '-')}</td></tr>`).join('')}</tbody></table>`;
  const groups = c && c.rows.length ? verdicts.map(([v, title, hint]) => {
    const rows = c.rows.filter((r) => r.verdict === v);
    const key = 'council_' + v.replace('?', '');
    return `<details class="panel flat" data-keep="${key}" ${ui(key, false) ? 'open' : ''}><summary><b class="verdict-${v}">${title}</b> ${chip(String(rows.length), v === 'KEEP' ? 'ok' : v === 'FLEX' ? 'warn' : 'bad')} <small class="mute">${hint}</small></summary>
      ${rows.length ? table(rows) : '<p class="mute">Nobody here.</p>'}</details>`;
  }).join('') : '<p class="mute">No slimes yet.</p>';
  return `<div class="stack" style="margin-bottom:12px">${quarrels.replace('<h3>Quarrels</h3>', `<h3>⚔️ Quarrels to mediate ${st.conflicts.length ? chip(String(st.conflicts.length), 'bad') : ''}</h3>`)}
    <div class="panel stack"><h3>⚖️ Best merge suggestions</h3>
      ${gentleNote(S.state.keeper.gentle)}
      <p class="mute">Merging consumes the donor to feed the target. It lowers everyone's morale (not for a troublemaker), and <b>sacrifices compound</b>: stress now <b>${st.stress}</b> (each recent merge makes the next cost +${Math.round(st.max_stress_amp * 100)}% more and lowers the whole colony's morale target; it fades by 1 per day).</p>
      ${bar(Math.min(st.stress, 5), 5, 'morale', 'Sacrifice stress', st.stress)}
      ${c && c.merges.length ? c.merges.map((m) => `<div class="row between panel flat"><span><b>${esc(m.donor_name)}</b> → <b>${esc(m.target_name)}</b><br><small class="mute">+${m.xp} XP · compat ${m.compat >= 0 ? '+' : ''}${m.compat} · ${m.relief ? 'a troublemaker: no morale cost' : `colony morale cost ${m.grief}`}</small></span>
        <button class="btn small danger" data-act="merge" data-t="${m.target}" data-d="${m.donor}" data-tn="${esc(m.target_name)}" data-dn="${esc(m.donor_name)}" data-xp="${m.xp}" data-g="${m.grief}">Merge</button></div>`).join('') : '<p class="mute">Not enough slimes.</p>'}</div>
    <div class="stack"><h3 style="margin:4px 0 0">Who to keep, who to merge?</h3>${groups}</div>
    <div class="panel stack"><h3>Compatibility</h3><div class="row">${sel('ca')} & ${sel('cb', 1)}<button class="btn" data-act="compat">Check</button></div>
      ${comp ? `<p><b>${comp.total >= 0 ? '+' : ''}${comp.total}</b> (${comp.label}) — ${Object.entries(comp.parts).filter(([, v]) => v).map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v}`).join(', ')}</p>` : ''}</div>
  </div>`;
}

/* ---------------------------------------------------------------- records */
function records() {
  const st = S.state;
  const tale = `<div class="panel stack" style="margin-bottom:12px"><h2>📖 The Great Gloop <small class="mute">${st.story.filter((c) => c.done).length}/${st.story.length}</small></h2>${st.story.map((c) => c.done ? `<details><summary><b>${esc(c.title)}</b></summary><p>${esc(c.text)}</p></details>` : `<div class="mute">🔒 <b>${esc(c.title.replace(/^\d+\. /, '???  '))}</b> — ${esc(c.hint)}</div>`).join('')}</div>`;
  return tale + `<div class="grid cols2"><div class="panel"><h2>🪦 Memorial Pond</h2>${st.graveyard.length ? st.graveyard.slice().reverse().map((g) => `<div class="row panel flat" style="margin:6px 0">${ghost(g)}<div><b>${esc(g.name)}</b> the ${esc(g.archetype)} <small class="mute">${esc(g.rarity)} ${'★'.repeat(g.stars)} · Lv${g.level}</small><br><small class="mute">hour ${g.tick}: ${esc(g.cause)}</small>${g.gather ? `<br><button class="btn small" data-act="memorial" data-gid="${g.id}" title="Everyone at home who is grieving gathers to remember: it eases their grief and brings them closer.">🕯 Gather at the pond</button>` : ''}</div></div>`).join('') : '<p class="mute">Nobody has fallen yet.</p>'}</div>
    ${(st.departed || []).length ? `<div class="panel"><h2>👋 Left the colony</h2>${st.departed.slice().reverse().map((g) => `<div class="row panel flat" style="margin:6px 0"><div><b>${esc(g.name)}</b> the ${esc(g.archetype)} <small class="mute">${esc(g.rarity)} ${'★'.repeat(g.stars)} · Lv${g.level}</small><br><small class="mute">day ${g.day + 1}: you let them go</small></div></div>`).join('')}</div>` : ''}
    <div class="panel"><h2>📜 Journal</h2><div class="feed" style="max-height:60vh">${st.journal.slice().reverse().map((l) => `<div>${esc(l)}</div>`).join('') || '<small>Quiet so far.</small>'}</div></div></div>`;
}

/* The commander's gifts: purple gel is the one way to reach a party inside the Descent (or fighting a skirmish). */
function giftPanel(pid) {
  const st = S.state, p = partyById(pid);
  if (!p) return '';
  const gf = st.gift, purple = st.wallet.purple_gel || 0;
  const mem = p.members.map(slimeById).filter(Boolean);
  const kinds = st.potions.kinds;
  const gs = ui('gift_s_' + pid, mem[0]?.id), gk = ui('gift_k', kinds[0]?.key), gg = num(ui('gift_g', 1), 1);
  S.ui['gift_s_' + pid] = mem.some((s) => s.id == gs) ? gs : mem[0]?.id; S.ui.gift_k = gk; S.ui.gift_g = gg;
  const price = gf.potion[gg - 1];
  const quarrel = st.conflicts.some((c) => p.members.includes(c.a) && p.members.includes(c.b));
  return `<details class="gifts" data-keep="giftOpen" ${S.ui.giftOpen ? 'open' : ''}><summary><b>🎁 Commander's gifts</b> <small class="mute">(purple gel ${purple} — the only way to reach them in here)</small></summary>
    <div class="row" style="margin:6px 0"><button class="btn small" data-act="gift" data-pid="${pid}" data-k="morale" ${purple >= gf.morale ? '' : 'disabled'} title="Raise the whole party's morale">💜 Morale +${gf.morale_gain} (${gf.morale})</button>
      <button class="btn small" data-act="gift" data-pid="${pid}" data-k="peace" ${purple >= gf.peace && quarrel ? '' : 'disabled'} title="Settle quarrels inside the party">🤝 Settle quarrels (${gf.peace})</button></div>
    <div class="row"><select data-ui="gift_s_${pid}">${mem.map((s) => `<option value="${s.id}" ${s.id == S.ui['gift_s_' + pid] ? 'selected' : ''}>${esc(s.name)} (${s.buffs.length}/${s.potion_slots})</option>`).join('')}</select>
      <select data-ui="gift_k">${kinds.map((k) => `<option value="${k.key}" ${k.key === gk ? 'selected' : ''}>${k.emoji} ${esc(k.name)}</option>`).join('')}</select>
      <select data-ui="gift_g" data-rerender="1">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === gg ? 'selected' : ''}>grade ${n}</option>`).join('')}</select>
      <button class="btn small" data-act="gift" data-pid="${pid}" data-k="potion" ${purple >= price ? '' : 'disabled'}>🧪 Buy &amp; give (${price} 💜)</button></div>
    <small class="mute">Each slime holds 2 (1★) to 6 (5★) potions at once.</small></details>`;
}

/* ---------------------------------------------------------------- battle arena
   ARENA.render(view) turns the server's battle view into markup. It is the ONLY place that knows how a fight looks, so
   an animated arena (sprites, tweens) can replace it later without touching the rules or the commands.
   Every unit has data-unit="<index>" and classes (.alive/.dead/.acting/.targetable) a stylesheet or canvas can hook. */
const EL_EMOJI = { fire: '🔥', water: '💧', earth: '🪨', air: '🌪', light: '✨', dark: '🌑', lightning: '⚡', ice: '❄', steam: '♨', mud: '🟤', lava: '🌋', storm: '⛈' };
/* The pack a party carries: chosen before it leaves (raw rations, cooked dishes up to the Cold Storage allowance, potions).
   Untouched, the game packs for you (the best dishes first, rations for the trip, a stamina potion each). Inside, nothing
   comes from the colony: automatic fights eat and drink from the pack, best first; in a fight you lead you hand it out. */
const packKey = (trip, k) => `pk_${trip}_${k.replace(/[^a-z0-9]/gi, '_')}`;
function packChoice(trip) {
  if (!S.ui['pk_' + trip + '_set']) return null;                       // never touched: the automatic pack
  const ps = S.state.pack_stock, out = {};
  [{ key: 'food' }, ...ps.dishes, ...ps.potions].forEach((x) => { const n = num(ui(packKey(trip, x.key), 0), 0); if (n > 0) out[x.key] = n; });
  return out;
}
function packPanel(trip, members) {
  const ps = S.state.pack_stock;
  if (!ps) return '';
  const set = !!S.ui['pk_' + trip + '_set'];
  const field = (x, max, hint = '') => `<label class="f packf"><span>${esc(x.label)}${hint}</span><input type="number" min="0" max="${max}" value="${num(ui(packKey(trip, x.key), 0), 0)}" data-ui="${packKey(trip, x.key)}" data-pack="${trip}" style="width:4.2em"><small class="mute">/ ${max}</small></label>`;
  const dishes = ps.dishes.map((d) => field(d, Math.min(d.n, ps.allowance), ` <small class="mute">+${d.nutrition}</small>`)).join('');
  const pots = ps.potions.map((x) => field(x, x.n)).join('');
  return `<details class="packbox" data-keep="pack_${trip}" ${ui('pack_' + trip, false) ? 'open' : ''}><summary><b>🎒 Pack for the trip</b> <small class="mute">${set ? 'chosen by you' : 'automatic: the best food first, rations for the trip, a stamina potion each'}</small></summary>
    <small class="mute">The party carries only what is packed: inside, nothing comes from the colony. Cooked dishes travel thanks to the Cold Storage (at most ${ps.allowance} a trip).</small>
    <div class="packgrid">${field({ key: 'food', label: '🍖 Ration (raw food)' }, ps.food)}${dishes || '<small class="mute">No cooked dishes in the pantry.</small>'}</div>
    ${pots ? `<div class="packgrid">${pots}</div>` : '<small class="mute">No potions in stock.</small>'}
    <div class="row"><button class="btn small" data-act="pack_auto" data-trip="${trip}" data-m="${members}">✨ Fill automatically</button><button class="btn small" data-act="pack_clear" data-trip="${trip}">Empty</button>${set ? `<button class="btn small" data-act="pack_reset" data-trip="${trip}">Let the game pack</button>` : ''}</div></details>`;
}
/* Supplies in a fight you lead: feed the hungry (a packed dish, else a ration), a stamina potion for the tired (it also
   wakes them up), and a camp before the next wave (wave simulation) or after this floor (Descent). None of it costs a turn. */
function supplyRow(b) {
  const party = b.units.filter((u) => u.side === 'party' && u.alive && !u.minion && u.sid != null);
  const warn = party.filter((u) => u.hungry || u.tired).length;
  const pack = b.pack || [];
  const camp = b.kind === 'skirmish' || b.kind === 'delve', campOn = b.kind === 'skirmish' ? !!b.camp_next : !!S.ui.campAfter;
  if (!camp && !pack.length && !warn) return '';
  let item = ui('give_item', pack[0]?.key);
  if (!pack.some((x) => x.key === item)) item = pack[0]?.key;
  S.ui.give_item = item;
  const who = ui('give_who', 'all');
  return `<div class="row supplies">${warn ? `<small class="bad">⚠ ${warn} need${warn === 1 ? 's' : ''} looking after</small>` : ''}
    ${pack.length ? `<small class="mute">🎒 From the pack:</small><select data-ui="give_item">${pack.map((x) => `<option value="${esc(x.key)}" ${x.key === item ? 'selected' : ''}>${esc(x.label)} ×${x.n}</option>`).join('')}</select>
      <select data-ui="give_who"><option value="all" ${who === 'all' ? 'selected' : ''}>to everyone who needs it</option>${party.map((u) => `<option value="${u.sid}" ${String(u.sid) === String(who) ? 'selected' : ''}>${esc(u.name)}${u.hungry ? ' 🍖' : ''}${u.tired ? ' 😴' : ''} (food ${u.food}, energy ${u.energy})</option>`).join('')}</select>
      <button class="btn small primary" data-act="battle_give" title="Hand it out (costs no turn). Food goes to the hungry, stamina potions to the tired, vigor to the hurt.">Give</button>`
      : '<small class="mute">🎒 The pack is empty.</small>'}
    ${camp ? `<button class="btn small ${campOn ? 'primary' : ''}" data-act="battle_camp" title="${b.kind === 'delve' ? 'Once this floor is won, the party camps to sleep and heal (it takes time, and ambushes can strike)' : 'Before the next wave the party camps until the hurt are mended and the tired have slept (it takes time)'}">⛺ ${campOn ? '✓ ' : ''}Camp ${b.kind === 'delve' ? 'after this floor' : 'before the next wave'}</button>` : ''}</div>`;
}
/* Manual fights group a slime's skills by what they do: one foe, every foe, weaken foes, help friends, heal. */
const SKILL_GROUPS = [['single', '🎯 Single'], ['area', '💥 Area'], ['debuff', '🌀 Debuff'], ['buff', '✨ Buff'], ['heal', '💚 Heal']];
function skillGroup(a) {
  const fx = a.fx || [], foe = a.target === 'enemy' || a.target === 'all_enemies';
  if (a.kind === 'heal' || (!foe && (fx.includes('heal_lowest') || fx.includes('cleanse')))) return 'heal';
  if (a.kind === 'poison' || (a.kind === 'utility' && foe)) return 'debuff';
  if (a.kind === 'guard' || a.kind === 'summon' || a.kind === 'utility') return 'buff';
  return a.target === 'all_enemies' ? 'area' : 'single';
}
const ARENA = {
  prev: {}, prevKey: '',
  /* Animation lives here too: a unit that lost HP since the last render flashes and floats a damage number, a healed one
     glows green, the acting one lunges, the fallen squash flat. All CSS (see .arena in style.css); nothing touches the rules. */
  track(b) {
    const key = b.units.map((u) => u.name).join('|');
    if (key !== this.prevKey) { this.prev = {}; this.prevKey = key; }
    const next = {}, delta = {};
    b.units.forEach((u) => {
      const old = this.prev[u.i];
      if (old != null && old.alive && u.hp !== old.hp) delta[u.i] = { d: u.hp - old.hp, prevHp: old.hp, prevMax: old.max_hp || u.max_hp };
      if (old != null && old.alive && !u.alive && !delta[u.i]) delta[u.i] = { d: -old.hp, prevHp: old.hp, prevMax: old.max_hp || u.max_hp };
      next[u.i] = { hp: u.hp, max_hp: u.max_hp, alive: u.alive };
    });
    this.prev = next;
    return delta;
  },
  /* A compact card: the slime's own figure (a foe's emoji), name, row, HP bar and numbers, statuses. */
  unit(u, b, targetable, delta) {
    const acting = b.waiting === u.i, pct = u.max_hp ? Math.max(0, Math.min(100, 100 * u.hp / u.max_hp)) : 0;
    const info = delta[u.i];
    const d = info ? info.d : 0;
    const prevPct = info ? Math.max(0, Math.min(100, 100 * info.prevHp / (info.prevMax || u.max_hp || 1))) : null;
    const sl = u.sid != null ? slimeById(u.sid) : null;
    const cls = ['unit', u.alive ? 'alive' : 'dead', acting ? 'acting' : '', targetable ? 'targetable' : '', u.side, d < 0 ? 'hit' : d > 0 ? 'healed' : ''].join(' ');
    const fig = sl ? avatar(sl, 'xs nobadge') : `<span class="foefig">${esc(u.emoji)}</span>`;
    const ghost = (prevPct != null && Math.abs(prevPct - pct) > 0.5)
      ? `<i class="ghost ${d < 0 ? 'dmg' : 'heal'}" style="width:${prevPct}%"></i>`
      : '';
    return `<div class="${cls}" data-unit="${u.i}" ${targetable ? `data-act="battle_target" data-i="${u.i}"` : ''} title="${esc(u.name)} · ${u.row === 'back' ? 'back row' : 'front row'}">
      ${d ? `<span class="float ${d < 0 ? 'dmg' : 'heal'}">${d > 0 ? '+' : ''}${d}</span>` : ''}
      <div class="uhead">${fig}<span class="uname">${esc(u.name)}</span>${u.element ? `<small class="uel">${EL_EMOJI[u.element] || esc(u.element)}</small>` : ''}<small class="urow">${u.row === 'back' ? '⬇' : '⬆'}</small></div>
      <div class="bar ${pct < 30 ? 'lvl-low' : pct < 60 ? 'lvl-mid' : 'lvl-ok'}">${ghost}<i class="fill" style="width:${pct}%"></i></div>
      ${this.pools(u)}
      <div class="unum"><span>${u.hp}/${u.max_hp}</span><span class="ustat">${(u.status || []).map((x) => `<span>${esc(x)}</span>`).join('')}${u.guard ? '<span>🛡</span>' : ''}${u.poison ? `<span>☠${u.poison}</span>` : ''}${!u.alive ? '<span>💀</span>' : ''}${u.minion ? '<span>👾</span>' : ''}${u.alive && u.hungry ? `<span class="warnb" title="Hungry: food ${u.food}%">🍖</span>` : ''}${u.alive && u.tired ? `<span class="warnb" title="Tired: energy ${u.energy}%">💤</span>` : ''}</span></div></div>`;
  },
  /* Three thin bars (stamina, mana, nature) and the action-point dots: what the fighter can still afford. */
  pools(u) {
    if (!u.alive || u.ap_max == null) return '';
    const pb = (v, m, cls, label) => m ? `<span class="pool ${cls}" title="${label} ${v}/${m}"><i style="width:${Math.max(0, Math.min(100, 100 * v / m))}%"></i></span>` : '';
    const dots = Array.from({ length: u.ap_max }, (_, k) => `<i class="${k < u.ap ? 'on' : ''}"></i>`).join('');
    return `<div class="upools">${pb(u.stamina, u.stamina_max, 'sta', '⚡ Stamina')}${pb(u.mana, u.mana_max, 'mana', '🔷 Mana')}${pb(u.nature, u.nature_max, 'nat', '🍃 Nature')}<span class="apdots" title="Action points ${u.ap}/${u.ap_max}: +3 every turn, unspent ones are saved">${dots}</span></div>`;
  },
  render(b, finale = false) {
    const delta = this.track(b);
    const pick = S.ui.pick ? b.abilities.find((a) => a.key === S.ui.pick) : null;
    const tside = pick ? (pick.target === 'enemy' ? 'foes' : 'party') : null;
    const can = (u, side) => !!pick && u.alive && u.side === tside && (side === 'foes' || !u.minion) && (!pick.reach || side !== 'foes' || pick.reach.includes(u.i));
    const half = (side, row) => `<div class="rowcol ${row}">${b.units.filter((u) => u.side === side && (u.row || 'front') === row).map((u) => this.unit(u, b, can(u, side), delta)).join('')}</div>`;
    const col = (side) => `<div class="rows ${side}">${side === 'party' ? half(side, 'back') + half(side, 'front') : half(side, 'front') + half(side, 'back')}</div>`;
    const order = b.order.map((i) => { const u = b.units[i]; return `<span class="ord ${u.side} ${i === b.current ? 'now' : ''}" title="${esc(u.name)}">${esc(u.emoji)}</span>`; }).join('');
    const w = b.waiting != null ? b.units[b.waiting] : null;
    const btn = (a) => {
      const pool = { stamina: '⚡', mana: '🔷', nature: '🍃' }[a.pool] || '';
      const tip = `${a.short ? '⛔ ' + a.short + ' · ' : ''}${a.desc ? a.desc + ' · ' : ''}${a.kind}${a.element ? ' · ' + a.element : ''} · power ${a.power} · ${a.ap} AP${a.pool ? ` · ${Math.round(a.cost)} ${a.pool}` : ' · free'}${a.cooldown ? ` · cooldown ${a.cooldown}` : ''}`;
      const eff = Object.values(a.eff || {});
      const hint = eff.length ? (eff.some((v) => v > 1) ? ' ▲' : eff.every((v) => v < 1) ? ' ▼' : '') : '';
      return `<button class="btn small sk-${skillGroup(a)} ${S.ui.pick === a.key ? 'primary' : ''}" data-act="battle_pick" data-key="${esc(a.key)}" ${a.ready ? '' : 'disabled'} title="${esc(tip)}">${a.element ? (EL_EMOJI[a.element] || '') + ' ' : ''}${esc(a.name)}${hint}<small class="skcost">${a.ap}●${pool ? ' ' + pool + Math.round(a.cost) : ''}</small>${a.cooldown ? ` (${a.cooldown})` : ''}</button>`;
    };
    const abil = w ? SKILL_GROUPS.map(([g, label]) => { const list = b.abilities.filter((a) => skillGroup(a) === g);
      return list.length ? `<div class="skgroup"><span class="sklabel sk-${g}">${label}</span>${list.map(btn).join('')}</div>` : ''; }).join('') : '';
    const logOpen = !!S.ui.alog;
    const title = b.kind === 'pit' ? 'The Gloop Pit' : b.kind === 'delve' ? 'The Hollow Descent' : 'Wave simulation';
    return `<div class="scrim" style="z-index:70"></div><div class="arena-wrap"><div class="arena panel">
      <div class="ahead"><b>⚔ ${title} — round ${b.round}</b>${b.terrain ? `<span title="${esc(b.terrain.text)}">${chip(`${b.terrain.emoji} ${esc(b.terrain.name)}`, 'info')}</span>` : ''}</div>
      <div class="turns" title="Turn order this round">${order}</div>
      <div class="field"><div class="side party">${col('party')}</div><div class="vs">VS</div><div class="side foes">${col('foes')}</div></div>
      ${finale ? `<button class="finale ${b.victory ? 'won' : 'lost'}" data-act="finale_skip" title="Continue to the report">${b.victory ? '🏆 Victory!' : '💀 Defeat'}<small>tap to continue</small></button>` : ''}
      <div class="cmd" ${finale ? 'style="display:none"' : ''}>${w ? `<div class="cmdline"><b>${esc(w.emoji)} ${esc(w.name)}</b> <span class="apnow" title="Action points: every turn brings 3, unspent ones are saved (up to ${w.ap_max})">${w.ap}/${w.ap_max} AP</span> ${pick ? `→ tap a <b>${tside === 'foes' ? 'foe' : 'friend'}</b> for <b>${esc(pick.name)}</b> <button class="btn small" data-act="battle_cancel">cancel</button>` : '— choose an action'}</div>
        <div class="abil">${abil}</div>` : '<div class="cmdline mute">The slimes are fighting on their own…</div>'}
        <div class="row cmdmore">${w ? `<button class="btn small" data-act="battle_end_turn" title="Stop here and save the points left for a bigger skill next turn">⏭ End turn${w.ap ? ` (save ${w.ap} AP)` : ''}</button><button class="btn small" data-act="battle_auto_turn" title="Let the slime decide the rest of this turn">⏩ Auto this turn</button>` : ''}
          <button class="btn small" data-act="battle_manual" data-on="0" title="Let the slimes finish this fight (and later Pit runs) on their own">🤖 Hand over to auto</button>
          <button class="btn small" data-act="arena_log" title="Show more or less of the fight log">📜 ${logOpen ? 'Less' : 'More'} log</button></div>
        ${supplyRow(b)}
        ${b.pid && (b.kind === 'skirmish' || b.kind === 'delve') ? `<details class="agift" data-keep="agift" ${ui('agift', false) ? 'open' : ''}><summary class="mute">🎁 Help from home</summary>${giftPanel(b.pid)}</details>` : ''}
        <div class="log arena-log ${logOpen ? 'open' : ''}">${logHtml(b.log.slice(logOpen ? -40 : -4))}</div></div>
      <div class="fxlayer" aria-hidden="true"></div></div></div>`;
  },
  /* Play the actions that happened since the last render, one after another: a spell flies from caster to target as its
     element, a weapon blow lands with a burst, a drain flows back, heals sparkle, guards pop a shield, a dodge slips aside,
     and a critical hit shakes the arena. Display only. */
  lastFx: 0, lastKey: '',
  play(b) {
    if (!b || !b.fx) return;
    const key = b.units.map((u) => u.name).join('|');
    if (key !== this.lastKey) { this.lastKey = key; this.lastFx = Math.min(this.lastFx, (b.fx[0]?.n || 1) - 1); }
    const fresh = b.fx.filter((e) => e.n > this.lastFx);
    if (!fresh.length) return;
    this.lastFx = fresh[fresh.length - 1].n;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const arena = document.querySelector('.arena'), layer = arena && arena.querySelector('.fxlayer');
    if (!layer) return;
    const at = (i) => { const el = arena.querySelector(`.unit[data-unit="${i}"]`); if (!el) return null; const r = el.getBoundingClientRect(), o = arena.getBoundingClientRect();
      return { el, x: r.left - o.left + r.width / 2, y: r.top - o.top + arena.scrollTop + r.height / 2 }; };
    const glyph = (txt, cls, x, y) => { const g = document.createElement('span'); g.className = 'fxg ' + cls; g.textContent = txt; g.style.left = x + 'px'; g.style.top = y + 'px'; layer.appendChild(g); return g; };
    const pulse = (el, cls, ms) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); };
    /* one step per action: an area attack (same actor, same kind, all at once) plays as a single sweep */
    const steps = [];
    fresh.slice(-16).forEach((e) => { const last = steps[steps.length - 1];
      if (e.ar && last && last[0].ar && last[0].a === e.a && last[0].k === e.k) last.push(e); else steps.push([e]); });
    steps.slice(-8).forEach((group, k) => setTimeout(() => {
      const e = group[0], A = at(e.a);
      if (!A) return;
      const elem = EL_EMOJI[e.el] || '', targets = group.map((g) => ({ g, T: at(g.t) })).filter((x) => x.T);
      if (!targets.length) return;
      const T0 = targets[0].T, dir = A.x < T0.x ? 'r' : 'l';
      const fly = (txt, from, to, then) => { const g = glyph(txt, 'proj', from.x, from.y);
        const anim = g.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: .9 }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(1.25)`, opacity: 1 }], { duration: 260, easing: 'ease-in' });
        anim.onfinish = () => { g.remove(); then && then(); }; };
      const burst = (T, txt, cls = 'burst') => { const g = glyph(txt, cls, T.x, T.y); setTimeout(() => g.remove(), 700); };
      const sweep = (txt) => {                                    // an area attack rolls across the whole enemy side
        const ys = targets.map((x) => x.T.y), xs = targets.map((x) => x.T.x);
        const g = glyph(txt, 'sweep', Math.min(...xs), (Math.min(...ys) + Math.max(...ys)) / 2);
        g.style.height = (Math.max(...ys) - Math.min(...ys) + 60) + 'px';
        g.animate([{ transform: 'translate(-50%,-50%) scaleX(.3)', opacity: 0 }, { opacity: .9, offset: .3 }, { transform: `translate(calc(-50% + ${Math.max(...xs) - Math.min(...xs) + 40}px), -50%) scaleX(1)`, opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => g.remove();
      };
      if (e.k !== 'summon') pulse(A.el, 'lunge-' + dir, 320);
      if (group.length > 1 && (e.k === 'spell' || e.k === 'hit' || e.k === 'poison')) {
        sweep(e.k === 'poison' ? '☁️' : elem || '💨');
        targets.forEach(({ g, T }, i) => setTimeout(() => { burst(T, e.k === 'poison' ? '☠️' : elem || (g.c ? '💥' : '💢'), e.k === 'poison' ? 'burst small' : 'burst'); pulse(T.el, e.k === 'poison' ? 'hexed' : 'shake', 400); }, 120 + i * 45));
      } else targets.forEach(({ g, T }) => {
        if (g.k === 'spell') fly(elem || '✨', A, T, () => { burst(T, elem || '💥'); pulse(T.el, 'shake', 400); });
        else if (g.k === 'hit') setTimeout(() => { burst(T, g.c ? '💥' : '💢'); pulse(T.el, 'shake', 400); }, 140);
        else if (g.k === 'drain') { burst(T, '🩸'); fly('🩸', T, A); }
        else if (g.k === 'poison') fly('🧪', A, T, () => { burst(T, '☠️', 'burst small'); pulse(T.el, 'hexed', 700); });
        else if (g.k === 'heal') { burst(T, '✨', 'sparkle'); burst(T, '💚', 'sparkle late'); pulse(T.el, 'glow', 600); }
        else if (g.k === 'guard') { burst(T, '🛡️', 'pop'); pulse(T.el, 'warded', 700); }
        else if (g.k === 'buff') { burst(T, '⬆️', 'rise'); pulse(T.el, 'empowered', 700); }
        else if (g.k === 'debuff') { fly('🌀', A, T, () => { burst(T, '🌀', 'swirl'); pulse(T.el, 'hexed', 700); }); }
        else if (g.k === 'summon') { burst(T, '💨', 'pop'); pulse(T.el, 'arrive', 600); }
        else if (g.k === 'dodge') { pulse(T.el, 'dodge', 400); burst(T, 'miss', 'missword'); }
      });
      if (group.some((g) => g.c)) { pulse(arena, 'quake', 380); setTimeout(() => burst(T0, 'CRIT!', 'critword'), 150); }
    }, k * 260));
  },
};

/* ---------------------------------------------------------------- modal */
function logHtml(lines) {
  return lines.map((l) => {
    const t = esc(l);
    if (l.startsWith('---')) return `<div class="rd">${t}</div>`;
    if (/Victory|wins the spar|cleared|defeated -/.test(l)) return `<div class="win">${t}</div>`;
    if (/Defeat|fallen|died|☠|lost/.test(l)) return `<div class="lose">${t}</div>`;
    if (/CRIT|WEAK/.test(l)) return `<div class="crit">${t}</div>`;
    if (/💚|heals|Mend/.test(l)) return `<div class="heal">${t}</div>`;
    return `<div>${t}</div>`;
  }).join('');
}
function modalHtml() {
  const m = S.modal;
  if (m.type === 'battle') {
    const i = m.i ?? m.battles.length - 1;
    const b = m.battles[i];
    return `<div class="scrim" style="z-index:55" data-act="closemodal"></div><div class="modal"><header><h3 style="margin:0">${esc(m.title)}${m.battles.length > 1 ? ` — fight ${i + 1}/${m.battles.length}` : ''}</h3><button class="btn small" data-act="closemodal">✕</button></header>
      <div class="body">${m.summary?.length ? `<div class="panel flat" style="margin-bottom:8px">${m.summary.slice(0, 12).map((l) => `<div>${esc(l)}</div>`).join('')}</div>` : ''}
      <div class="row" style="margin-bottom:6px">${b.victory ? chip('Victory', 'ok') : b.winner === 'foes' ? chip('Defeat', 'bad') : chip('Draw / duel')}${chip(`${b.rounds} rounds`)}${b.xp ? chip(`+${b.xp} XP`) : ''}${Object.entries(b.loot).map(([k, v]) => chip(`${RES[k]?.[0] || k} ${v}`)).join('')}${b.deaths.map((d) => chip('☠ ' + esc(d), 'bad')).join('')}</div>
      <div class="log">${logHtml(b.log)}</div></div>
      <footer>${m.battles.length > 1 ? `<button class="btn" data-act="battle_nav" data-d="-1">◀</button><button class="btn" data-act="battle_nav" data-d="1">▶</button>` : ''}<button class="btn primary" data-act="closemodal">Close</button></footer></div>`;
  }
  if (m.type === 'retire') return retireModal();
  if (m.type === 'relic') return relicWindow(m);
  if (m.type === 'gear') return gearWindow(m);
  if (m.type === 'menu') {
    return `<div class="scrim" style="z-index:55" data-act="closemodal"></div><div class="modal" style="width:min(420px,94vw)"><header><h3 style="margin:0">Menu</h3><button class="btn small" data-act="closemodal">✕</button></header>
      <div class="body stack">
      <h4 style="margin:0">Time ${info('Turn-based: time passes when you press the wait buttons or act. Live: time passes by itself with the wall clock — study, hunts and brewing take real time (1 game hour = 1 real hour; the clock never speeds up). Time INSIDE a dungeon runs faster, place by place (3x for now): a 3-hour floor takes 1 lobby hour, and the party inside eats, tires and bonds 3x as fast. The speed presets multiply the clock. Offline progress is capped at 48 game hours.')}</h4>
      <div class="seg"><button class="${S.state.clock.mode === 'turn' ? 'on' : ''}" data-act="set_time" data-mode="turn">Turn-based</button><button class="${S.state.clock.mode === 'live' ? 'on' : ''}" data-act="set_time" data-mode="live" data-scale="${S.state.clock.scale}">Live (wall clock)</button></div>
      ${S.state.clock.mode === 'live' || true ? `<div class="row"><small class="mute">Speed</small><div class="seg small">${S.state.clock.scales.map((x) => `<button class="${S.state.clock.scale === x ? 'on' : ''}" data-act="set_time" data-mode="${S.state.clock.mode}" data-scale="${x}">×${x}</button>`).join('')}</div></div>` : ''}
      ${Object.keys(I18N.langs).length > 1 ? `<h4 style="margin:6px 0 0">Language</h4>
      <div class="seg">${Object.entries(I18N.langs).map(([c, n]) => `<button class="${I18N.lang === c ? 'on' : ''}" data-act="lang" data-c="${c}">${n}</button>`).join('')}</div>` : ''}
      <h4 style="margin:6px 0 0">Helpers</h4>
      <div class="row"><button class="btn small ${S.state.auto_care ? 'primary' : ''}" data-act="autocare" title="Auto-care feeds, sleeps and rests slimes by itself">🤖 Auto-care ${S.state.auto_care ? 'on' : 'off'}</button>
        <button class="btn small ${S.state.potions.autonomy ? 'primary' : ''}" data-act="autonomy" title="Slimes use up to 66% of your stocks by themselves, and go to train or study when they want to (gel: at most ${S.state.potions.auto_gel_hour} a real hour)">🤖 Autonomy ${S.state.potions.autonomy ? 'on' : 'off'}</button></div>
      ${(() => { const p = S.state.potions, cur = p.auto_gel_hour, custom = !p.auto_gel_choices.includes(cur);
        return `<div class="row"><small class="mute">Gel for self-started training ${info('With autonomy on, slimes that want to get stronger or learn go to drill or study by themselves. This is the most white gel they may spend on it per real hour (one hour\'s worth at most is saved up). Raise it for a big colony, or 0 for none. Other materials always follow the 66% rule.')}</small>
          <div class="seg small">${p.auto_gel_choices.map((x) => `<button class="${cur === x ? 'on' : ''}" data-act="auto_gel" data-rate="${x}">${x === 0 ? 'none' : x}</button>`).join('')}</div>
          <input type="number" min="0" max="${p.auto_gel_max}" step="5" value="${cur}" data-ui="auto_gel_custom" style="width:5em" title="Any amount up to ${p.auto_gel_max}"><button class="btn small ${custom ? 'primary' : ''}" data-act="auto_gel" data-custom="1">Set</button>
          <small class="mute">⚪ / real hour · ${p.auto_gel} left now</small></div>`; })()}
      <h4 style="margin:6px 0 0">Tutorial</h4>
      <button class="btn" data-act="tour">🎓 Replay the tutorial</button>
      <h4 style="margin:6px 0 0">Save</h4>
      <button class="btn" data-act="export">⬇ Export save (.json)</button>
      <button class="btn" data-act="copy_save">📋 Copy save text</button>
      <label class="btn" style="display:block">⬆ Import save<input type="file" accept=".json,application/json" data-import hidden></label>
      ${playlogPanel()}
      <h4 style="margin:6px 0 0">Playthrough</h4>
      <button class="btn" data-act="retire_preview">📜 Retire colony (run summary)</button>
      <button class="btn danger" data-act="newgame2">🗑 Start a new colony</button>
      <small class="mute">Backend: ${esc(S.backendName)}. Your colony is saved automatically in this browser.</small></div></div>`;
  }
  return '';
}

/* ---------------------------------------------------------------- actions */
const A = {
  tab: (d) => { S.scrollOf = S.scrollOf || {}; S.scrollOf[S.tab] = window.scrollY; S.nextScroll = S.scrollOf[d.t] || 0; S.tab = d.t; S.pull = d.t === 'gacha' ? S.pull : null; S.stockOpen = false;
    if (d.t === 'guide') loadGuide(); if (d.t === 'about') loadAbout(); if (onCouncil()) loadCouncil(); else render(); },
  sub: (d) => { S.sub[d.t] = d.s; if (onCouncil()) loadCouncil(); else render(); },
  stock: () => { S.stockOpen = !S.stockOpen; render(); },
  info: (d, el) => toggleTip(el),
  dtab: (d) => { S.dtab = d.t; render(); },
  sel: (d) => { S.sel = num(d.id); render(); needDetail(S.sel); },
  more_slimes: () => { S.moreN += 100; render(); },
  closesel: () => { S.sel = null; render(); },
  closemodal: () => { const m = S.modal; S.modal = null; if (m && m.report_id) return act('ack_report', { id: m.report_id }); render(); },
  battle_nav: (d) => { const m = S.modal; m.i = Math.max(0, Math.min(m.battles.length - 1, (m.i ?? m.battles.length - 1) + num(d.d))); render(); },
  menu: () => { S.modal = { type: 'menu' }; render(); },
  tour: () => { S.modal = null; S.sel = null; S.tab = 'colony'; render(); TOUR.start(true); },
  set_time: (d) => act('set_time', { mode: d.mode, scale: d.scale ? Number(d.scale) : undefined }).then(() => { S.modal = { type: 'menu' }; render(); }),
  wait: (d) => act('wait', { hours: num(d.h) }, { slow: num(d.h) >= 24 }),
  autocare: () => act('auto_care', { on: !S.state.auto_care }),
  do: (d) => { const sl = slimeById(d.id ? num(d.id) : S.sel);
    if (d.c === 'wake' && sl && sl.state === 'sleeping' && sl.needs.energy <= 50) return confirmThen(`${sl.name} is still tired (energy ${sl.needs.energy}%).\n\nWaking a slime that has slept less than half its energy costs mood: morale drops and it gets angry. Wake it anyway?`, () => act('wake', { id: sl.id }));
    return act(d.c, { id: d.id ? num(d.id) : S.sel }); },
  hunt: () => act('hunt', { id: S.sel, zone: ui('zone', S.state.zones[0].key) }),
  hunt_pick: () => { const id = num(S.ui.hs); if (id) act('hunt', { id, zone: ui('hz', S.state.zones[0].key) }); },
  hunt_party_pick: () => { const pid = num(S.ui.hpid); if (!pid) return toast('You need a full party at home.', true); act('party_hunt', { pid, zone: ui('hz', S.state.zones[0].key) }); },
  equip: (d) => act('equip', { id: S.sel, key: ui('eq_' + d.slot, Object.keys(S.state.gear.inventory).find((k) => S.state.gear.all.find((g) => g.key === k).slot === d.slot)) }),
  unequip: (d) => act('unequip', { id: S.sel, slot: d.slot }),
  slime_rarity: () => act('slime_rarity', { id: S.sel }),
  slime_star: () => act('slime_star', { id: S.sel }),
  merge_stones: (d) => act('merge_stones', { rarity: d.r }),
  destroy_slime: (d) => confirmThen(`Destroy ${d.n} in the Destruction Chamber?\n\nYou receive ${d.y}. ${d.n} is gone forever and the colony will mourn (sacrifice stress).`, () => act('destroy_slime', { id: num(d.id) }).then(() => { S.sel = null; render(); })),
  send_groups: (d) => {
    const plan = sendPlan(), a = S.state.gear.adventure;
    if (!plan.groups.length) return toast('Pick a party or a slime first.', true);
    const go = (recall) => act('send_groups', { kind: d.kind, groups: plan.groups, runs: num(ui('adv_runs', 5), 5), lure: d.kind === 'adventure' && !!ui('adv_lure', false), recall },
      { title: d.title || 'Expeditions', slow: true }).then(() => { S.ui.adv_ids = []; S.ui.send_parties = []; render(); });
    if (plan.away.length) return confirmThen(`${plan.away.length} slime(s) are busy at home (${plan.away.slice(0, 6).map((x) => x.name).join(', ')}${plan.away.length > 6 ? '…' : ''}).\n\nCalling them away from their post, foraging, hunt or rest costs each −${a.pull_morale} morale and makes them angry (a sleeper is simply woken). Send them anyway?`, () => go(true));
    return go(false); },
  brew: () => act('brew', { id: num(ui('brewer', S.state.slimes.find((x) => !x.busy)?.id)), kind: ui('brew_kind', 'stamina'), grade: num(ui('brew_grade', 1), 1) }, { slow: true }),
  use_potion: () => { const [kind, grade] = String(ui('pot_sel', S.state.potions.stock[0] ? S.state.potions.stock[0].kind + ':' + S.state.potions.stock[0].grade : ':')).split(':'); act('use_potion', { id: S.sel, kind, grade: num(grade) }); },
  slime_repair: () => act('slime_repair', { id: S.sel }),
  talk: () => act('talk', { id: S.sel }),
  praise: () => act('praise', { id: S.sel }),
  memorial: (d) => act('memorial', { gid: num(d.gid) }),
  keeper_learn: (d) => act('keeper_learn', { key: d.key }),
  keeper_use: (d) => act('keeper_use', { key: d.key }),
  answer_request: (d) => { const s = slimeById(num(d.id));
    if (d.yes === '1' && s && s.request && s.request.kind === 'leave')
      return confirmThen(`Let ${s.name} leave the colony for good?\n\nThey walk away with nothing; their gear stays. Their friends will miss them. This cannot be undone.`, () => act('answer_request', { id: s.id, accept: true }));
    return act('answer_request', { id: num(d.id), accept: d.yes === '1' }); },
  craft_feather: () => act('craft_feather', { n: 1 }),
  keeper_respec: () => confirm('Forget all learned skills? It costs gel and the price rises each time.') && act('keeper_respec', {}),
  keeper_title: (d) => act('keeper_title', { key: d.key || '' }),
  bud: (d) => confirmThen('Have a child? It costs ' + cost(S.state.family.bud_cost) + '.', () => act('bud', { a: num(d.a), b: num(d.b) })),
  autonomy: () => act('autonomy', { on: !S.state.potions.autonomy }),
  auto_gel: (d) => act('auto_gel', { rate: d.custom ? num(ui('auto_gel_custom', S.state.potions.auto_gel_hour), 10) : num(d.rate, 10) }),
  merge_gel: (d) => act('merge_gel', { n: d.n === 'max' ? Math.floor(S.state.wallet.white_gel / S.state.rates.gel_merge) : num(d.n) }),
  pit_lure: () => { S.ui.pit_lure = !ui('pit_lure', false); render(); },
  adv_lure: () => { S.ui.adv_lure = !ui('adv_lure', false); render(); },
  send_party: (d) => { const id = num(d.pid), cur = (ui('send_parties', []) || []).map(num); S.ui.send_parties = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]; render(); },
  send_clear: () => { S.ui.adv_ids = []; render(); },
  adv_toggle: (d) => { const ids = new Set((ui('adv_ids', []) || []).map(num)); const id = num(d.id); ids.has(id) ? ids.delete(id) : ids.add(id); S.ui.adv_ids = [...ids].slice(0, S.state.gear.adventure.max_party * S.state.gear.adventure.max_groups); render(); },
  item_equip: (d) => act('equip_item', { id: num(ui('ie_' + d.uid, S.state.slimes[0]?.id)), uid: num(d.uid) }),
  item_unequip: (d) => act('unequip_item', { id: num(d.id), slot: d.slot }),
  item_cmd: (d) => d.ask ? confirmThen(d.ask, () => act(d.c, { uid: num(d.uid) })) : act(d.c, { uid: num(d.uid) }),
  item_fuse: (d) => { const souls = S.state.slimes.filter((s) => !s.busy && s.rarity === 'legendary' && s.stars === 5);
    if (!souls.length) return toast('You need a free 5★ legendary slime to be the soul.', true);
    const best = souls.reduce((a, b) => (b.level > a.level ? b : a));
    confirmThen(`Sacrifice ${best.name} (Lv${best.level} ${best.class_name}) into this relic?\n\nIt becomes an EGO relic (stronger with the soul's level). ${best.name} is gone forever and the colony will mourn.`, () => act('fuse_ego', { uid: num(d.uid), id: best.id })); },
  study: (d) => act('study', { id: S.sel, element: d.el }),
  study_lib: (d) => act('study', { id: num(d.id), element: d.el }),
  lang: (d) => { I18N.set(d.c); document.documentElement.lang = I18N.lang; render(); },
  sound: () => { SFX.toggle(); render(); },
  motion: () => { MOTION.toggle(); render(); },
  ad: async (d) => {                                       // a reward ad the player asked for; only a finished ad gives the reward
    if (!ADS.canReward()) return;
    const run = ADS.reward(); render();
    if (await run) return act('ad_reward', { kind: d.k });
    toast('The ad did not finish, so nothing changed. You can try again later.'); render();
  },
  dismiss_pull: () => { S.pull = null; S.pullAt = 0; render(); },
  pull: (d) => { if (d.pay === 'purple_gel' && num(d.n) >= 10 && !window.confirm(`Spend ${S.state.rates.pull_cost * num(d.n) * (1 - S.state.rates.bulk_discount)} purple gel on ${d.n} pulls?`)) return; S.pull = null; S.pullAt = 0; return act('pull', { n: num(d.n), pay: d.pay }); },
  party_fold: (d) => { S.state.parties.forEach((p) => { S.ui['pty_' + p.id] = d.open === '1'; }); render(); },
  party_create: () => act('party_create', { name: ui('pname', '') }).then(() => { S.ui.pname = ''; render(); }),
  party_add: (d) => { const id = num(ui('add_' + d.pid)); return id ? act('party_add', { pid: num(d.pid), id }) : toast('Choose a slime first.', true); },
  party_remove: (d) => act('party_remove', { id: num(d.id) }),
  party_fill: (d) => act('party_fill', { pid: num(d.pid) }),
  party_rest: (d) => act('party_rest', { pid: num(d.pid) }),
  party_hunt: (d) => act('party_hunt', { pid: num(d.pid), zone: ui('pzone_' + d.pid, S.state.zones[0].key) }),   // each party its own zone pick
  party_disband: (d) => confirmThen('Disband this party?', () => act('party_disband', { pid: num(d.pid) })),
  enter_dungeon: () => { const pid = num(ui('dpid', S.state.parties.find((p) => p.full && !p.in_delve)?.id)); if (!pid) return toast('You need a full party.', true);
    const p = partyById(pid); const start = num(ui('dstart'), p.entry[p.entry.length - 1]);
    const busy = busyMembers(pid);
    confirmThen(`${busy.length ? pullNote(busy) : ''}Enter the Hollow Descent at floor ${start}?\n\nYou can only leave after a boss floor (every 5). Deaths are permanent.`, () => act('enter_dungeon', { pid, start: p.entry.includes(start) ? start : p.entry[p.entry.length - 1], recall: busy.length > 0, pack: packChoice('descent') })); },
  retreat: (d) => confirmThen(`Break off and flee?\n\nIt costs ${d.cost} purple gel and morale, drains the party's stamina, and the flight can be ambushed (${d.amb}% chance of a hit that may be fatal). Cleared floors stay cleared, but you re-enter from a checkpoint.`, () => act('retreat', { pid: num(d.pid) })),
  leave_dungeon: (d) => act('leave_dungeon', { pid: num(d.pid) }),
  scout_plan: async () => { const ids = (S.ui.scout_ids || []).map(num); const first = num(ui('sfirst', 1), 1), last = num(ui('slast', first), first);
    if (!ids.length) return toast('Pick at least one scout.', true);
    const r = await backend.call('scout_plan', { ids, first, last });
    if (r.ok) { S.plan = { ...r.result, first, last }; render(); } else toast(r.error, true); },
  pick_walker: (d) => { const k = d.k, id = num(d.id), cur = (S.ui[k] || []).map(num); S.ui[k] = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(0, k === 'rescue_ids' ? 999 : S.state.party_size); render(); },
  pick_party: (d) => { const k = d.k, p = partyById(num(d.pid)); const ok = pickable(k, p?.members || []); const cur = (S.ui[k] || []).map(num);
    let next = ok.every((id) => cur.includes(id)) ? cur.filter((id) => !ok.includes(id)) : [...new Set([...cur, ...ok])];
    const cap = num(d.cap, 0);
    if (cap && next.length > cap) { toast(`Only ${cap} can go: the first ${cap} picked are kept.`, true); next = next.slice(0, cap); }
    S.ui[k] = next; render(); },
  use_safe: (d) => { S.ui.shours = num(d.h); render(); },
  gift: (d) => { const pid = num(d.pid), k = d.k; const args = { pid, kind: k };
    if (k === 'potion') Object.assign(args, { id: num(S.ui['gift_s_' + pid]), potion: S.ui.gift_k, grade: num(S.ui.gift_g, 1) });
    return act('commander_gift', args); },
  scrap_gear: (d) => confirmThen(`Sell back one ${d.n} for ${d.y}?`, () => act('destroy_gear', { key: d.key, n: 1 })),
  merge_gear: (d) => confirmThen(`Fuse ${d.c} x ${d.n} into ${d.in_n}?`, () => act('merge_gear', { key: d.key, into: d.into })),
  rename_slime: (d) => { const n = window.prompt('New name for ' + d.n + ':', d.n); if (n && n.trim() && n.trim() !== d.n) act('rename_slime', { id: num(d.id), name: n }); },
  set_color: (d) => act('set_color', { id: num(d.id), color: '' }),
  assign_job: (d) => { const id = num(S.ui['post_' + d.job]); if (id) act('assign_job', { id, job: d.job }); },
  forage: () => act('set_forage', { on: !S.state.jobs.forage }),
  save_plan: (d) => { const key = d.key, jb = S.state.jobs, cur = jb.plans[key];
    const slots = Array.from({ length: jb.plan_slots }, (_, i) => ui(`plan_${key}_s${i}`, cur ? cur.slots[i] : 'work'));
    const rules = [0, 1, 2].map((i) => ({ if: ui(`plan_${key}_rc${i}`, (cur?.rules[i] || {}).if || ''), n: num(ui(`plan_${key}_rn${i}`, (cur?.rules[i] || {}).n ?? 10), 10), do: ui(`plan_${key}_ra${i}`, (cur?.rules[i] || {}).do || 'forage') })).filter((r) => r.if);
    act('set_plan', { key, slots, rules }); },
  reset_plan: (d) => { const key = d.key; for (let i = 0; i < 8; i++) delete S.ui[`plan_${key}_s${i}`]; for (let i = 0; i < 3; i++) { delete S.ui[`plan_${key}_rc${i}`]; } act('set_plan', { key, slots: Array(8).fill('work'), rules: [] }); },
  toggle_row: (d) => { const s = slimeById(num(d.id)); if (s) act('set_row', { id: s.id, row: s.row === 'back' ? 'front' : 'back' }); },
  away_toggle: () => { S.awayOpen = !S.awayOpen; render(); },
  force_toggle: (d) => { const k = 'force_' + d.pid, q = num(d.q), sel = Array.isArray(S.ui[k]) ? S.ui[k] : []; S.ui[k] = sel.includes(q) ? sel.filter((x) => x !== q) : [...sel, q]; render(); },
  serve_hungry: () => act('serve_hungry'),
  wake_all: () => confirmThen('Wake everybody asleep in town?\n\nSlimes under 10% energy are left to sleep. Those under 50% energy wake grumpy (a mood cost).', () => act('wake_all')),
  stop_job: (d) => d.confirm ? confirmThen(`Dismiss this slime from the ${d.jn} post?\n\nThe shift in progress is not finished: no work is done for it (nothing is cooked, forged or brewed, no herbs are found).`, () => act('stop_job', { id: num(d.id) })) : act('stop_job', { id: num(d.id) }),
  unground: (d) => act('unground', { id: num(d.id) }),
  rename_party: (d) => { const n = window.prompt('New name for the party ' + d.n + ':', d.n); if (n && n.trim() && n.trim() !== d.n) act('rename_party', { pid: num(d.pid), name: n }); },
  set_leader: (d) => act('set_leader', { pid: num(d.pid), id: num(S.ui['lead_' + d.pid]) }),
  vice_hunt: () => act('vice_hunt', { zone: S.ui.vh_zone, parties: num(S.ui.vh_n, 1) }),
  challenge_vice: () => { const id = num(S.ui.ch_pick); if (id) act('challenge_vice', { id }); },
  resolve_challenge: (d) => act('resolve_challenge', { approve: d.ok === '1' }),
  appoint_vice: () => { const id = num(S.ui.vice_pick); if (id) confirmThen('Appoint this slime as Vice Keeper?\n\nIt can mediate, feed and tend slimes in its own group even inside a dungeon, and settles quarrels by itself. It cannot merge or destroy, and cannot itself be merged or destroyed while in office.', () => act('appoint_vice', { id })); },
  dismiss_vice: () => act('dismiss_vice', {}),
  toggle_manual: () => { S.ui.manual = !manualOn(); render(); },
  delve_next: (d) => act('delve_next', { pid: num(d.pid), manual: manualOn(), join: d.join ? String(d.join).split(',').map(num) : [] }, { title: 'The Hollow Descent' }),
  stop_rest: (d) => act('delve_stop_rest', { pid: num(d.pid) }),
  stop_buy: (d) => act('delve_stop_buy', { pid: num(d.pid), item: d.item }),
  rescue: (d) => { const ids = (S.ui.rescue_ids || []).map(num); if (!ids.length) return toast('Pick at least one rescuer.', true);
    confirmThen('Send them to rescue the stranded scouts?\n\nIt takes hours and food, can be ambushed (deaths are permanent), and may fail.', () => act('rescue', { ids, sid: num(d.sid) }, { slow: true }).then(() => { S.ui.rescue_ids = []; render(); })); },
  call_reinforcements: (d) => { const rid = num(S.ui['rf_' + d.pid]); if (rid) act('call_reinforcements', { pid: num(d.pid), rid }); },
  battle_pick: (d) => { const b = S.state.battle; const ab = b?.abilities.find((a) => a.key === d.key); if (!ab) return;
    if (ab.target === 'enemy' || ab.target === 'ally') {
      const side = ab.target === 'enemy' ? 'foes' : 'party';
      const pool = b.units.filter((u) => u.alive && u.side === side && (side === 'foes' || !u.minion) && (!ab.reach || side !== 'foes' || ab.reach.includes(u.i)));
      if (pool.length === 1) return act('battle_act', { ability: ab.key, target: pool[0].i }, { title: kindTitle() });
      S.ui.pick = ab.key; render();
    } else act('battle_act', { ability: ab.key }, { title: kindTitle() }); },
  battle_target: (d) => { const key = S.ui.pick; S.ui.pick = null; if (key) act('battle_act', { ability: key, target: num(d.i) }, { title: kindTitle() }); },
  battle_cancel: () => { S.ui.pick = null; render(); },
  battle_auto_turn: () => { S.ui.pick = null; act('battle_auto_turn', {}, { title: kindTitle() }); },
  battle_end_turn: () => { S.ui.pick = null; act('battle_end_turn', {}, { title: kindTitle() }); },
  battle_manual: (d) => { S.ui.pick = null; S.ui.manual = d.on === '1'; act('battle_manual', { manual: d.on === '1' }, { slow: d.on !== '1', title: kindTitle() }); },
  delve_camp: (d) => act('delve_camp', { pid: num(d.pid), hours: num(ui('camp_h', 6), 6) }),
  scout: () => { const ids = (S.ui.scout_ids || []).map(num); const h = num(ui('shours', ''), 0);
    const first = num(ui('sfirst', 1), 1), last = num(ui('slast', first), first);
    if (!ids.length) return toast('Pick at least one scout.', true);
    confirmThen(`Scout floors ${first}-${last} with ${ids.length} slime(s)${h ? ` and a ${h}-hour budget` : ' and the safe budget'}?\n\nIf they cannot finish ALL of it within the budget they are stranded until rescued (a day). Floors they do finish stay known. Ambushes can kill scouts.`, () => act('scout', { ids, first, last, hours: h }, { slow: true }).then(() => { S.ui.scout_ids = []; render(); })); },
  specialize: (d) => confirmThen(`Specialize ${d.n} as a ${d.spec}? This is permanent and costs ${d.cost}.`, () => act('specialize', { id: num(d.id), discipline: d.disc })),
  grind: () => { const pid = num(ui('gpid', S.state.parties.find((p) => p.full && !p.in_delve)?.id)); const depth = num(ui('depth', 3), 3), runs = num(ui('runs', 5), 5);
    if (!pid) return toast('You need a full party.', true);
    const busy = busyMembers(pid);
    confirmThen(`${busy.length ? pullNote(busy) : ''}Commit the party to ${runs} Pit run(s) at depth ${depth}?\n\nThey only leave when finished or if everyone is knocked out. Downed slimes lose morale and drop their gear (no XP is lost).`, () => act('grind', { pid, depth, runs, recall: busyMembers(pid).length > 0, lure: !!ui('pit_lure', false) }, { slow: true, title: 'The Gloop Pit' })); },
  skirmish: () => { const pid = num(ui('kpid', S.state.parties.find((p) => p.full && !p.in_delve)?.id)); if (!pid) return toast('You need a full party.', true);
    const ws = S.state.dungeon.session, lo = Math.max(1, Math.min(ws.wave_level, num(ui('wlo', 1), 1))), hi = Math.max(lo, Math.min(ws.wave_level, num(ui('whi', 5), 5)));
    const busy = busyMembers(pid), go = () => act('skirmish', { pid, lo, hi, waves: Math.max(1, Math.min(ws.wave_max, num(ui('waves', 1), 1))), stop_hp: num(ui('wstop', ws.wave_stop), ws.wave_stop), manual: manualOn(), recall: busy.length > 0, pack: packChoice('wave') }, { title: 'Wave simulation' });
    return busy.length ? confirmThen(`${pullNote(busy)}Run the wave simulation?`, go) : go(); },
  party_train: () => { const pid = num(S.ui.ptpid); if (!pid) return toast('You need a full party at home.', true); act('party_train', { pid, tier: num(ui('dtier', 1), 1) }, { slow: true }); },
  drill_me: () => act('drill', { id: S.sel, discipline: ui(`my_disc_${S.sel}`), tier: num(ui('dtier', 1), 1) }),
  spar_me: () => { const b = num(ui('my_opp')); if (!b) return toast('Choose a sparring partner.', true); act('spar', { a: S.sel, b, discipline: ui(`my_style_${S.sel}`) }, { title: 'Sparring match' }); },
  learn_me: () => { const spell = ui('my_learn'); return spell ? act('learn', { id: S.sel, spell }) : toast('No spell is ready to learn yet.', true); },
  drawer_relic: (d) => { const uid = num(ui('dr_' + d.slot, S.state.gear.vault.find((x) => x.slot === d.slot && !x.ego)?.uid)); return uid ? act('equip_item', { id: S.sel, uid }) : toast('No relic for that slot in the vault.', true); },
  relic_feed: (d) => { const donor = num(ui('rd_' + d.uid, S.state.gear.vault.find((x) => x.uid != d.uid && x.slot === S.state.gear.vault.find((y) => y.uid == d.uid)?.slot)?.uid));
    if (!donor) return toast('Choose a relic to merge in.', true);
    confirmThen('Merge the chosen relic into this one? The relic you merge in is consumed for good.', () => act('merge_items', { target: num(d.uid), donor })); },
  gear_give: (d) => { const id = num(ui('gg_' + d.key)); return id ? act('equip', { id, key: d.key }) : toast('Nobody is free to wear it.', true); },
  battle_give: () => { const who = ui('give_who', 'all'); return act('battle_give', { key: ui('give_item'), id: who === 'all' ? null : num(who) }, { noBattle: true }); },
  pack_auto: (d) => { const ps = S.state.pack_stock, m = num(d.m, 5), trip = d.trip;
    let room = ps.allowance, meals = m * (trip === 'wave' ? Math.max(1, Math.ceil(num(ui('waves', 1), 1) * 2 * 2 / 50)) : 2);
    [{ key: 'food' }, ...ps.dishes, ...ps.potions].forEach((x) => { S.ui[packKey(trip, x.key)] = 0; });
    [...ps.dishes].sort((a, b) => b.nutrition - a.nutrition).forEach((x) => { const n = Math.max(0, Math.min(x.n, room, meals)); S.ui[packKey(trip, x.key)] = n; room -= n; meals -= n; });
    S.ui[packKey(trip, 'food')] = Math.max(0, Math.min(meals, Math.floor(ps.food * 0.66)));
    let left = m;
    ps.potions.filter((x) => x.key.startsWith('potion:stamina:')).sort((a, b) => num(b.key.split(':')[2]) - num(a.key.split(':')[2])).forEach((x) => { const n = Math.min(left, Math.floor(x.n * 0.66)); S.ui[packKey(trip, x.key)] = n; left -= n; });
    S.ui['pk_' + trip + '_set'] = true; render(); },
  pack_clear: (d) => { const ps = S.state.pack_stock; [{ key: 'food' }, ...ps.dishes, ...ps.potions].forEach((x) => { S.ui[packKey(d.trip, x.key)] = 0; }); S.ui['pk_' + d.trip + '_set'] = true; render(); },
  pack_reset: (d) => { S.ui['pk_' + d.trip + '_set'] = false; render(); },
  battle_camp: () => { const b = S.state.battle;
    if (b && b.kind === 'skirmish') return act('battle_camp_next', { on: !b.camp_next }, { noBattle: true });
    S.ui.campAfter = !S.ui.campAfter; S.ui.campPid = b?.pid; render(); },
  finale_skip: () => { clearTimeout(S.finaleT); S.finale = null; render(); },
  arena_log: () => { S.ui.alog = !S.ui.alog; render(); },
  relic_open: (d) => { S.modal = { type: 'relic', uid: num(d.uid) }; render(); },
  gear_open: (d) => { S.modal = { type: 'gear', key: d.key }; render(); },
  goto: (d) => { S.tab = d.t; if (d.s) S.sub[d.t] = d.s; S.sel = null; S.modal = null; S.nextScroll = 0; render(); },
  spar_parties: () => { const pid = num(S.ui.sppid), other = num(S.ui.sppid2); if (!pid || !other) return toast('You need two full parties at home.', true);
    act('spar_parties', { pid, other, discipline: ui('pstyle', 'sword') }, { title: 'Party spar', slow: true }); },
  learn: (d) => { const id = num(ui('lib_s', S.state.slimes.find((s) => s.can_master)?.id)); act('learn', { id, spell: d.spell }); },
  forget: (d) => act('forget', { id: num(d.id), spell: d.spell }),
  res_preview: async (d) => { const r = await backend.call('research_preview', { id: num(d.id), a: ui('res_a'), b: ui('res_b') });
    if (r.ok) { S.pv = r.result; render(); } else toast(r.error, true); },
  research: (d) => act('research', { id: num(d.id), a: ui('res_a'), b: ui('res_b'), name: ui('res_name', '') }).then(() => { S.pv = null; render(); }),
  upgrade: (d) => act('upgrade', { key: d.key }),
  buy_gear: (d) => act('buy_gear', { key: d.key }),
  mediate: (d) => act('mediate', { cid: num(d.cid), method: d.m }),
  compat: async () => { const r = await backend.call('compat', { a: num(ui('ca', S.state.slimes[0]?.id)), b: num(ui('cb', S.state.slimes[1]?.id)) });
    if (r.ok) { S.compat = r.result; render(); } else toast(r.error, true); },
  merge_preview: async () => { const t = num(S.ui.mt), d = num(S.ui.md); const r = await backend.call('merge_preview', { target: t, donor: d });
    if (r.ok) { S.mprev = { t, d, ...r.result }; render(); } else toast(r.error, true); },
  merge: async (d) => { if (d.xp === '?') { const r = await backend.call('merge_preview', { target: num(d.t), donor: num(d.d) });   // no preview yet: fetch it so the confirmation is exact
      if (!r.ok) return toast(r.error, true); d = { ...d, xp: r.result.xp, g: r.result.grief }; }
    return A.merge_go(d); },
  merge_go: (d) => confirmThen(`Sacrifice ${d.dn} to feed ${d.tn}?\n\n${d.dn} is consumed for good (+${d.xp} XP for ${d.tn}).\nThe colony's morale will fall (about ${d.g} points in total), and repeated sacrifices compound.`,
    () => act('merge', { target: num(d.t), donor: num(d.d) })),
  newgame: () => { const prev = rawLocal(); if (prev) { try { localStorage.setItem(LS_PREV, prev); } catch (e) { /* full */ } } return act('new_game', { seed: ui('seed') ? num(ui('seed')) : null, party_size: num(ui('psize', 5), 5) }).then(() => { S.tab = 'colony'; S.sel = null; S.pull = null; render(); TOUR.start(); }); },
  retire_preview: () => { S.modal = { type: 'retire' }; render(); },
  retire_confirm: () => confirmThen('Retire this colony and start a new run?\n\nA run summary will be saved locally and your current save will be backed up before reset.', () => {
    const sum = runSummary(); if (sum) pushLegacy(sum);
    S.modal = null;
    A.newgame();
  }),
  newgame2: () => confirmThen('Abandon this colony and start over? The current save will be overwritten.', () => { S.modal = null; S.state = null; S.feed = []; render(); }),
  take_over: async () => { const save = loadLocal(); if (!save) return; let r; try { r = await backend.call('load', { save }); } catch (e) { r = { ok: false, error: e.message }; }
    if (r.ok) { S.otherTab = false; S.myAt = Date.now(); S.state = r.state; S.sel = null; render(); } else toast('Could not load the latest save: ' + r.error, true); },
  continue: async () => { const save = loadLocal(); let r; try { r = await backend.call('load', { save }); } catch (e) { r = { ok: false, error: e.message }; }
    if (r.ok) { S.state = r.state; render(); } else { S.damaged = { error: r.error }; render(); } },
  restore_backup: async () => { const save = loadLocal(LS_BAK); if (!save) return toast('No backup found.', true);
    let r; try { r = await backend.call('load', { save }); } catch (e) { r = { ok: false, error: e.message }; }
    if (!r.ok) return toast('The backup is damaged too: ' + r.error, true);
    const bad = rawLocal(); if (bad) { try { localStorage.setItem(LS_DAMAGED, bad); } catch (e) { /* full */ } }
    S.damaged = null; S.state = r.state; saveLocal(r.save || save); toast('Backup restored.'); render(); },
  copy_damaged: async () => { const raw = rawLocal(); if (!raw) return toast('Nothing to copy.', true);
    try { await navigator.clipboard.writeText(raw); toast('Damaged save copied.'); } catch (e) { toast('Copying is blocked here.', true); } },
  start_over: () => confirmThen('Start a new colony?\n\nThe damaged save is kept as a copy in this browser, but the new colony will replace it as your current save.', () => {
    const bad = rawLocal(); if (bad) { try { localStorage.setItem(LS_DAMAGED, bad); } catch (e) { /* full */ } }
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* blocked */ }
    S.damaged = null; S.lastSave = null; render(); }),
  export: async () => { await exportSave(); render(); },
  playlog_toggle: (d) => d.on === '1'
    ? confirmThen(`Turn on the playtest recorder?\n\nEvery fight will be written into your save: about 0.5-2 KB each (more for a bigger party), up to ${(S.state.playlog.max_kb / 1000).toFixed(1)} MB in all; past that the oldest entries drop off. A bigger save is slower to save and to export, and a browser only has a few MB for it.\n\nExport the log from this menu to share it, then turn the recorder off and clear it.`, () => act('playlog_set', { on: true }))
    : act('playlog_set', { on: false }),
  playlog_clear: () => confirmThen('Clear the playtest log? Export it first if you want to keep it.', () => act('playlog_clear')),
  playlog_export: async () => { const r = await backend.call('playlog_export', {});
    if (!r.ok) return toast(r.error || 'Export failed.', true);
    if (await shareJson(r.result, `slime-gacha-playtest-day${S.state?.day ?? ''}.json`, 'Slime Gacha playtest log')) toast(`Playtest log exported (${r.result.entries.length} entries).`); },
  dismiss_news: () => { lsSet(LS_NEWS, S.state.whats_new.id); render(); },
  snooze_backup: () => { lsSet(LS_SNOOZE, Date.now()); render(); },
  admit_hurt: () => act('admit_hurt'),
  sleep_tired: () => act('sleep_tired', { below: num(ui('tired_below', 25), 25) }),
  copy_save: async () => { const save = await currentSave(); if (!save) return toast('Nothing to copy yet.', true);
    try { await navigator.clipboard.writeText(JSON.stringify(save)); lsSet(LS_EXPORT, Date.now()); toast('Save copied: paste it into a text file or a note.'); } catch (e) { toast('Copying is blocked here: use Export.', true); } },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
  const fn = A[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A' || el.closest('summary')) e.preventDefault();
  if (el.disabled) return;
  e.stopPropagation();
  document.querySelectorAll('select[data-ui], input[data-ui]').forEach((x) => { if (x.type !== 'checkbox') S.ui[x.dataset.ui] = x.value; });   // what every dropdown shows is what the action uses
  fn(el.dataset, el);
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset.sel) { S[t.dataset.sel] = t.value; render(); return; }
  if (t.dataset.colorid) { act('set_color', { id: num(t.dataset.colorid), color: t.value }); return; }
  if (t.dataset.ui) { S.ui[t.dataset.ui] = t.value; if (t.dataset.pack) { S.ui['pk_' + t.dataset.pack + '_set'] = true; render(); return; } if (t.dataset.rerender) render(); return; }
  if (t.dataset.actChange === 'recipe') { act('set_recipe', { recipe: t.value }); return; }
  if (t.dataset.actChange === 'row' && S.sel) { act('set_row', { id: S.sel, row: t.value }); return; }
  if (t.dataset.actChange === 'stance' && S.sel) { act('stance', { id: S.sel, stance: t.value }); return; }
  if (t.hasAttribute('data-import') && t.files[0]) {
    let save;
    try { save = JSON.parse(await t.files[0].text()); } catch (err) { t.value = ''; return toast('That file is not a valid save.', true); }
    t.value = '';
    let p;
    try { p = await backend.call('peek_save', { save }); } catch (err) { p = { ok: false, error: err.message }; }
    if (!p.ok) return toast(p.error || 'That file is not a valid save.', true);
    const i = p.result, mine = S.state ? `${S.state.slimes.length} slimes, day ${S.state.day + 1}` : 'no colony';
    const go = async () => {
      const prev = rawLocal(); if (prev) { try { localStorage.setItem(LS_PREV, prev); } catch (e) { /* full */ } }       // the colony being replaced is kept
      const r = await backend.call('load', { save });
      if (r.ok) { S.state = r.state; S.damaged = null; S.otherTab = false; saveLocal(save); S.modal = null; S.sel = null; toast('Save imported. The colony it replaced is kept as a backup.'); render(); } else toast(r.error, true);
    };
    if (S.state && S.state.slimes) confirmThen(`Replace your colony (${mine}) with this save: ${i.slimes} slimes, day ${i.day}, Keeper level ${i.keeper}, best floor ${i.best_floor}? Your current colony is kept as a backup you can restore from the start screen.`, go);
    else go();
  }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset.ui) return;
  S.ui[t.dataset.ui] = t.value;
  if (!t.dataset.rerender) return;
  render();                           // (render() keeps the focus, the cursor and every scroll position, so typing is not interrupted)
});
document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.keep; if (k) { const was = S.ui[k]; S.ui[k] = e.target.open; if (k === 'moreOpen' && was !== e.target.open) render(); } }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (S.modal) A.closemodal(); else if (S.sel) A.closesel(); } });

/* ---------------------------------------------------------------- boot */
/* Live time: let the wall clock move the colony while the page is open (every 30 s, when nothing is being edited). */
async function syncLive(force = false) {
  if (!backend || !S.state || S.busy || S.syncing || S.otherTab || S.modal || S.state.battle || S.state.clock.mode !== 'live') return;
  const el = document.activeElement;
  if (!force && el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
  S.syncing = true;
  let r;
  try { r = await backend.call('sync', { _sel: S.sel }); } catch (e) { return; } finally { S.syncing = false; }
  if (!r || !r.ok || S.busy) return;
  const moved = r.state.tick !== S.state.tick;
  S.state = r.state;
  if (r.log && r.log.length) pushLog(r.log);
  if (r.save) saveLocal(r.save);
  if (moved || force || r.state.away.length || Object.keys(r.state.dungeon.delves).length) render();
}
setInterval(() => syncLive(), 30000);

/* ---------------------------------------------------------------- first-game tutorial
   A clickable walkthrough shown when a colony is first started (and on demand from the menu). Each step lights up one real control;
   a step with done() moves on by itself once the player has done it, so the tour is played rather than read. Skip ends it for good.
   It lives outside #app so a re-render never wipes it, and it hides while a modal or a fight is open. */
const TOUR = {
  key: 'slimegacha.tour',
  i: -1, shown: -1,
  steps: [
    { title: 'Welcome, Keeper 🟢', text: 'Your colony is empty. This short tour shows the basics: wake slimes, form a party, send it into the Descent and keep everyone alive. Click the glowing control at each step — or skip the tour; you can replay it from the slime menu at the top left.', start: true },
    { target: 'nav.tabs [data-t="gacha"]', title: 'The Gacha Well', text: 'Slimes come from the Last Gacha Well. Click the 🎰 Gacha tab.', done: () => S.tab === 'gacha' },
    { target: '[data-act="pull"][data-pay="free"]', tab: 'gacha', title: 'Your free pull', text: 'The Well gives one free pull every day. Claim it.', done: () => S.state.slimes.length > 0 || !S.state.free_pull.available },
    { target: '[data-act="pull"][data-n="10"][data-pay="white_gel"]', tab: 'gacha', title: 'Ten more', text: 'Spend your ⚪ white gel on ten slimes at once (ten together are 10% cheaper). 🟣 Purple gel makes rare slimes far likelier — keep it for later.',
      when: () => S.state.wallet.white_gel >= 90, done: () => S.state.slimes.length >= 6 },
    { target: 'nav.tabs [data-t="colony"]', title: 'Meet your colony', text: 'Click the 🟢 Colony tab to see who woke up.', done: () => S.tab === 'colony' },
    { target: '.grid.roster [data-act="sel"]', tab: 'colony', title: 'A slime up close', text: 'Click a slime to open its card.', when: () => S.state.slimes.length > 0, done: () => !!S.sel },
    { target: '.drawer', title: 'Needs, moods and friends', text: 'Every slime needs food, energy, safety, belonging and esteem. Hungry, tired or unhappy slimes fight badly, refuse orders and quarrel — and slimes can die. Auto-care in the menu feeds and rests them for you.',
      when: () => !!S.sel, leave: () => { S.sel = null; } },
    { target: 'nav.tabs [data-t="parties"]', title: 'Parties', text: 'Slimes fight in parties. Click the 👥 Parties tab.', done: () => S.tab === 'parties' },
    { target: '[data-act="party_create"]', tab: 'parties', title: 'Form a party', text: 'Create your first party (the name is optional).', done: () => S.state.parties.length > 0 },
    { target: '[data-act="party_fill"]', tab: 'parties', title: 'Fill it', text: 'Fill it with your best free slimes. A good mix of classes and slimes who like each other give the party synergy.',
      when: () => S.state.parties.some((p) => !p.full) && !S.state.parties.some((p) => p.full), done: () => S.state.parties.some((p) => p.full) },
    { target: 'nav.tabs [data-t="dungeons"]', title: 'The dungeons', text: 'Click the 🕳 Dungeons tab.', done: () => S.tab === 'dungeons' },
    { target: '[data-act="enter_dungeon"]', tab: 'dungeons', sub: ['dungeons', 'descent'], title: 'The Hollow Descent', text: 'A hundred floors, a boss every five; past floor 50 it gets much harder. Choose your party and click Enter — or press Next to look around first. The other dungeons (above) give XP, relics, stones and more.',
      done: () => Object.keys(S.state.dungeon.delves).length > 0 },
    { target: '[data-act="delve_next"]', tab: 'dungeons', sub: ['dungeons', 'descent'], title: 'One floor at a time', text: 'Each floor is a fight; the report opens when it is over. Time inside runs faster than at home, so the party eats and tires faster too: camp to rest, and bring a hurt party home before it breaks.',
      when: () => Object.keys(S.state.dungeon.delves).length > 0 },
    { target: '.timebar', title: 'Time', text: 'In turn-based time nothing happens until you act or wait. Waiting lets slimes heal, eat and come home. Live time (in the menu) runs on the clock instead.', when: () => S.state.clock.mode === 'turn' },
    { target: 'nav.tabs [data-t="town"]', title: 'Town', text: 'Click the 🏠 Town tab: buildings, gear, the kitchen and the hospital.', done: () => S.tab === 'town' },
    { target: '[data-act="sub"][data-s="sacrifice"]', tab: 'town', title: 'Merge & destroy', text: 'Open Merge & destroy.', done: () => S.tab === 'town' && sub('town') === 'sacrifice' },
    { title: 'Hard choices', text: 'The colony cannot feed everyone. Merge slimes to raise their stars, or destroy them for essence. Keepers who clear floor 10, 20, 30… with few sacrifices earn the Gentle Keeper badges.' },
    { target: 'nav.tabs [data-t="guide"]', title: 'That is the tour', text: 'The 📖 Guide explains every system in detail. Good luck, Keeper — and choose wisely.', last: true },
  ],
  read() { try { return JSON.parse(localStorage.getItem(this.key) || 'null') || {}; } catch (e) { return {}; } },
  write(status) { try { localStorage.setItem(this.key, JSON.stringify({ status, i: this.i })); } catch (e) { /* storage blocked: the tour simply starts over next time */ } },
  /* Start on a brand-new colony unless this browser has already finished or skipped it; force replays it. */
  start(force = false) {
    const r = this.read();
    if (!force && (r.status === 'done' || r.status === 'skipped')) return;
    if (!force && S.state && S.state.whats_new) lsSet(LS_NEWS, S.state.whats_new.id);      // a first-time Keeper has no 'what changed' to read
    this.i = 0; this.shown = -1; this.write('on'); render();
  },
  resume() { const r = this.read(); if (r.status === 'on' && Number.isInteger(r.i)) { this.i = Math.min(r.i, this.steps.length - 1); } },
  end(status) { const st = this.steps[this.i]; if (st && st.leave) st.leave(); this.i = -1; this.write(status); this.paint(); if (status === 'skipped') toast('Tutorial skipped — replay it any time from the menu.'); render(); },
  next() {
    const st = this.steps[this.i];
    if (st && st.leave) st.leave();
    if (st && st.last) return this.end('done');
    this.i += 1; this.write('on'); render();
  },
  go() {                                   // "Take me there": open the tab the step points into
    const st = this.steps[this.i];
    if (!st) return;
    if (st.tab) S.tab = st.tab;
    if (st.sub) S.sub[st.sub[0]] = st.sub[1];
    S.sel = null; S.modal = null; render();
  },
  el() {
    let t = document.getElementById('tour');
    if (!t) { t = document.createElement('div'); t.id = 'tour'; document.body.appendChild(t); }
    return t;
  },
  /* Called after every render: skip steps that do not apply or are already done, then light up the current target. */
  paint() {
    const box = this.el();
    if (this.i < 0 || !S.state || S.modal || S.state.battle) { box.innerHTML = ''; return; }
    while (this.i < this.steps.length) {
      const st = this.steps[this.i];
      if ((st.when && !st.when()) || (st.done && st.done())) { if (st.last) break; this.i += 1; continue; }
      break;
    }
    if (this.i >= this.steps.length) { this.i = this.steps.length - 1; }
    this.write('on');
    const st = this.steps[this.i], n = this.steps.length;
    const target = st.target ? [...document.querySelectorAll(st.target)].find((x) => x.getClientRects().length) : null;
    const lost = st.target && !target;
    const btns = st.start
      ? '<button class="btn" data-tour="skip">Skip tutorial</button><button class="btn primary" data-tour="next">Start the tour ›</button>'
      : `<button class="btn small" data-tour="skip">Skip tutorial</button>${lost && st.tab ? '<button class="btn small primary" data-tour="go">Take me there</button>' : ''}<button class="btn small ${st.done && !lost ? '' : 'primary'}" data-tour="next">${st.last ? 'Finish ✓' : 'Next ›'}</button>`;
    box.innerHTML = `${target ? '<div class="tour-spot"></div>' : '<div class="tour-dim"></div>'}
      <div class="tour-card" role="dialog" aria-live="polite" aria-label="Tutorial"><div class="row between"><b>${esc(st.title)}</b><small class="mute">${this.i + 1} / ${n}</small></div>
      <p>${esc(st.text)}${lost ? ' <i class="mute">(It is on another screen.)</i>' : ''}</p><div class="row" style="justify-content:flex-end;gap:6px">${btns}</div></div>`;
    I18N.apply(box);
    if (target && this.shown !== this.i) {
      const r = target.getBoundingClientRect();
      if (r.top < 110 || r.bottom > innerHeight - 160) target.scrollIntoView({ block: 'center' });
    }
    this.shown = this.i;
    this.place(target);
  },
  place(target) {
    const box = document.getElementById('tour');
    if (!box) return;
    const spot = box.querySelector('.tour-spot'), card = box.querySelector('.tour-card');
    if (!card) return;
    const W = innerWidth, H = innerHeight, pad = 6, cw = Math.min(360, W - 32);
    card.style.width = cw + 'px';
    if (!target || !spot) { card.style.left = (W - cw) / 2 + 'px'; card.style.top = Math.max(16, (H - card.offsetHeight) / 2) + 'px'; return; }
    const r = target.getBoundingClientRect();
    Object.assign(spot.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const ch = card.offsetHeight;
    let top;
    if (r.height > H * 0.5) top = H - ch - 16;                         // a tall target (the slime card): keep the text at the bottom
    else if (r.bottom + pad + 12 + ch < H - 70) top = r.bottom + pad + 12;   // below it, clear of the time bar
    else top = Math.max(16, r.top - pad - 12 - ch);                   // otherwise above it
    const left = Math.min(Math.max(16, r.left + r.width / 2 - cw / 2), W - cw - 16);
    card.style.left = left + 'px'; card.style.top = top + 'px';
  },
};
TOUR.resume();
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-tour]');
  if (!b) return;
  e.stopPropagation();
  const k = b.dataset.tour;
  if (k === 'skip') TOUR.end('skipped');
  else if (k === 'go') TOUR.go();
  else TOUR.next();
});
addEventListener('resize', () => { if (TOUR.i >= 0) TOUR.paint(); });
addEventListener('scroll', () => { if (TOUR.i >= 0) { const st = TOUR.steps[TOUR.i]; const t = st && st.target ? [...document.querySelectorAll(st.target)].find((x) => x.getClientRects().length) : null; TOUR.place(t); } }, { passive: true });

/* If the game cannot start: try again, repair the offline copy (service worker and its cache - never the saved colony),
   or run Python in safe mode (on the page itself). Offered on the error screen, and on the loading screen if it seems stuck. */
function bootHelp() {
  return `<div class="stack" style="margin-top:12px"><small class="mute">Your saved colony stays on this device whichever you choose.</small>
    <div class="row" style="justify-content:center"><button class="btn primary" data-boot="retry">↻ Try again</button>
    <button class="btn" data-boot="repair">🧹 Repair and reload</button>
    <button class="btn" data-boot="safe">🛟 Safe mode</button></div></div>`;
}
async function repairOffline() {
  try { for (const r of (await navigator.serviceWorker?.getRegistrations?.()) || []) await r.unregister(); } catch (e) { /* none */ }
  try { for (const k of await caches.keys()) if (k.startsWith('slimegacha-')) await caches.delete(k); } catch (e) { /* none */ }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest && e.target.closest('[data-boot]');
  if (!b) return;
  const k = b.dataset.boot;
  if (k === 'repair') { b.textContent = 'Repairing…'; await repairOffline(); location.replace(location.pathname); }
  else if (k === 'safe') location.replace(location.pathname + '?noworker');
  else location.reload();
});

/* The look: Cozy rows with a drawing per screen is the standard; ?look=off goes back to the classic look (remembered), ?look=on returns. */
(() => { let off = false; try { const m = /[?&]look=([a-z]+)/.exec(location.search);
  if (m) { if (m[1] === 'off') localStorage.setItem('slimegacha.look', 'off'); else localStorage.removeItem('slimegacha.look'); }
  off = localStorage.getItem('slimegacha.look') === 'off'; } catch (e) { /* no storage */ }
  if (!off) document.documentElement.dataset.look = 'c'; })();
const LOOK = () => document.documentElement.dataset.look || '';
(async function boot() {
  MOTION.apply();
  let lastMsg = Date.now(), started = Date.now();
  const msg = (t) => { lastMsg = Date.now(); const el = document.getElementById('boot-msg'); if (el) el.textContent = t; };
  const stuck = setInterval(() => {                       // nothing new for a while: say so, and offer the way out
    const el = document.getElementById('boot-msg');
    if (!el) return clearInterval(stuck);
    const quiet = Math.round((Date.now() - lastMsg) / 1000);
    if (quiet >= 20 && !document.getElementById('boot-help')) {
      el.insertAdjacentHTML('afterend', `<div id="boot-help"><p class="mute">Still working… (${Math.round((Date.now() - started) / 1000)} s). The first start downloads about 10 MB; if nothing moves, try one of these:</p>${bootHelp()}</div>`);
    }
  }, 2000);
  try {
    backend = await chooseBackend(msg);
    S.backendName = backend.name;
    const save = loadLocal();
    if (rawLocal() && !save) S.damaged = { error: 'The saved colony could not be read.' };            // present but not valid JSON
    if (save) {
      let r;
      try { r = await backend.call('load', { save }); } catch (e) { r = { ok: false, error: e.message }; }
      if (r.ok) { S.state = r.state; pushLog(['Welcome back, Keeper.']); } else S.damaged = { error: r.error };
    }
    clearInterval(stuck);
    render();
    ADS.init({ mute: () => { SFX.hush = true; if (SFX.ctx) SFX.ctx.suspend().catch(() => {}); },
      unmute: () => { SFX.hush = false; if (SFX.ctx) SFX.ctx.resume().catch(() => {}); } })
      .then(() => { ADS.loadingDone(); render(); });
  } catch (e) {
    clearInterval(stuck);
    document.getElementById('app').innerHTML = `<div class="welcome panel"><h2>Could not start the game</h2><p class="mute">${esc(e.message)}</p>
      ${bootHelp()}
      <p class="mute">Playing from your own computer? Run <code>python3 serve.py</code> in the project folder and open the printed address.</p></div>`;
  }
})();
