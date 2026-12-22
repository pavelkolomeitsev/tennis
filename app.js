'use strict';
const ROUND = { R128: '1/64 фіналу', R64: '1/32 фіналу', R32: '1/16 фіналу', R16: '1/8 фіналу', QF: 'Чвертьфінал', SF: 'Півфінал', F: 'Фінал', RR: 'Груповий етап' };
const SURFACE = { Hard: 'хард', 'Hard (indoor)': 'хард, зал', Clay: 'ґрунт', Grass: 'трава' };
const OUTCOME = { retired: 'відмова під час матчу', walkover: 'без гри', default: 'дискваліфікація', abandoned: 'матч не дограно' };
const TZ = 'Europe/Kyiv';
const time = new Intl.DateTimeFormat('uk', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const fmt = o => new Intl.DateTimeFormat('uk', { timeZone: 'UTC', ...o });
const longDay = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), shortDay = fmt({ day: 'numeric', month: 'short' });
const stamp = new Intl.DateTimeFormat('uk', { timeZone: TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const D = s => new Date(s + 'T12:00:00Z');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const main = document.getElementById('main');
const DIR = location.search === '?demo' ? 'demo-data' : 'data';
let index = null, tour = '', renderNo = 0;
try { tour = localStorage.getItem('tour') || ''; } catch {}

const cache = new Map(), waiting = new Map();
window.TM = {
  index(d) { index = d; document.getElementById('demo').hidden = !d.demo;
    document.getElementById('footer').textContent = `Оновлено ${stamp.format(new Date(d.updated))}. Час київський. Рейтинг і коефіцієнт станом до початку матчу.`; },
  tournament(id, d) { cache.set(id, d); waiting.get(id)?.(d); },
};
function load(id) {
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  return new Promise((ok, fail) => {
    waiting.set(id, ok);
    const s = document.createElement('script');
    s.src = `${DIR}/t${id}.js?v=${Date.parse(index.updated)}`; s.onerror = () => fail(new Error('load'));
    document.head.append(s);
  });
}

const shown = () => index.tournaments.filter(t => !tour || t.tour === tour);
const dates = t => !t.start ? '' : !t.end ? `з ${shortDay.format(D(t.start))}` : `${shortDay.format(D(t.start))} – ${shortDay.format(D(t.end))}`;
const info = t => [t.city, SURFACE[t.surface] ?? t.surface, dates(t)].filter(Boolean).map(esc).join(' · ');
const tag = t => `<span class="tag">${t.tour} ${esc(t.category)}</span>`;

function row(m, i, short) {
  const p = m.p[i], o = m.odds[i];
  const name = short && p.f ? `${p.l} ${p.f[0]}.` : `${p.l} ${p.f}`;
  const sets = m.sets.map(s => {
    const tb = s[i] < s[1 - i] && s[2 + i] != null ? `<sup>${s[2 + i]}</sup>` : '';
    return `<i class="${s[i] > s[1 - i] ? 'w' : ''}">${s[i]}${tb}</i>`;
  }).join('');
  return `<div class="row ${m.winner === i + 1 ? 'win' : ''}"><span class="name" title="${esc(p.l)} ${esc(p.f)}">${esc(name)}<span class="rank" title="Рейтинг">(${p.r ?? '–'})</span><span class="cc">${esc(p.c)}</span></span>
    <span class="sets">${sets}</span><span class="total">${m.score ? m.score[i] : ''}</span><span class="odds ${o ? '' : 'none'}">${o ? o.toFixed(2) : '–'}</span></div>`;
}
const note = m => m.status === 'live' ? '<span class="live">наживо</span>' : esc(OUTCOME[m.outcome] ?? '');
const match = (m, withDate) => `<article class="match"><div class="when"><b>${withDate ? shortDay.format(D(m.day)) + ', ' : ''}${time.format(new Date(m.start))}</b>
  <span class="sub">${ROUND[m.round]}</span>${note(m) ? `<span class="sub">${note(m)}</span>` : ''}</div><div>${row(m, 0)}${row(m, 1)}</div></article>`;
const mini = m => `<div class="mini"><div class="sub">${shortDay.format(D(m.day))}, ${time.format(new Date(m.start))}${note(m) ? ' · ' + note(m) : ''}</div>${row(m, 0, 1)}${row(m, 1, 1)}</div>`;
const COLS = '<div class="cols"><span>Початок</span><div class="row"><span>Гравець (рейтинг)</span><span>Сети</span><span>Рах.</span><span>Коеф.</span></div></div>';

async function dayView(day) {
  const days = [...new Set(shown().flatMap(t => Object.keys(t.days)))].sort();
  if (!days.length) return '<p class="empty">Матчів ще немає</p>';
  const today = dayKey.format(new Date());
  if (!day) day = days.includes(today) ? today : days.find(d => d > today) ?? days.at(-1);
  const prev = days.filter(d => d < day).at(-1), next = days.find(d => d > day);
  const list = shown().filter(t => t.days[day]);
  const data = await Promise.all(list.map(t => load(t.id)));
  const link = (d, label, text) => `<a class="${d ? '' : 'off'}" ${d ? `href="#/day/${d}"` : 'aria-disabled="true"'} aria-label="${label}">${text}</a>`;
  return `<div class="daynav">${link(prev, 'Попередній день', '←')}<h1>${longDay.format(D(day))}</h1>${days.includes(today) && day !== today ? `<a class="today" href="#/day/${today}">Сьогодні</a>` : ''}${link(next, 'Наступний день', '→')}</div>`
    + (list.map((t, i) => `<section class="group"><div class="head">${tag(t)}<a href="#/t/${t.id}"><h2>${esc(t.name)}</h2></a><span class="sub">${info(t)}</span></div>${COLS}${data[i].matches.filter(m => m.day === day).map(m => match(m)).join('')}</section>`).join('')
      || '<p class="empty">Цього дня матчів немає</p>');
}

function tournamentsView() {
  const part = (title, list) => list.length ? `<h1>${title}</h1><div class="cards">${list.map(t => `<a class="card" href="#/t/${t.id}">${tag(t)}<h2>${esc(t.name)}</h2><span class="sub">${info(t)}</span></a>`).join('')}</div>` : '';
  return part('Тривають', shown().filter(t => t.status === 'active')) + part('Завершені', shown().filter(t => t.status === 'finished')) || '<p class="empty">Турнірів ще немає</p>';
}

async function tournamentView(id) {
  const t = index.tournaments.find(x => x.id === id);
  if (!t) return '<p class="empty">Турнір не знайдено</p>';
  const { matches, bracket } = await load(id);
  const byId = new Map(matches.map(m => [m.id, m]));
  const group = (title, list) => `<section class="group"><div class="head"><h2>${title}</h2></div>${COLS}${list.map(m => match(m, true)).join('')}</section>`;
  let champ = '', body = '';
  if (bracket) {
    const f = matches.find(m => m.round === 'F'), w = f.p[f.winner - 1];
    if (w) champ = `<div class="champ">Переможець: <b>${esc(w.l)} ${esc(w.f)}</b></div>`;
    const slot = s => s?.m ? `<div class="slot full">${mini(byId.get(s.m))}</div>`
      : s?.bye ? `<div class="slot full"><div class="bye">${esc(s.bye.l)} ${esc(s.bye.f)} (${s.bye.r ?? '–'}): без гри в цьому колі</div></div>` : '<div class="slot"></div>';
    const last = bracket.length - 1;
    body = `<div class="chips" role="group" aria-label="Раунд">${bracket.map((c, i) => `<button data-round="${i}" class="${i === last ? 'on' : ''}">${ROUND[c.round]}</button>`).join('')}</div>
      <div class="wide"><div class="bracket">${bracket.map((c, i) => `<section class="round ${i === last ? 'on' : ''}"><h2>${ROUND[c.round]}</h2><div class="slots">${c.slots.map(slot).join('')}</div></section>`).join('')}</div></div>`;
    const rr = matches.filter(m => m.round === 'RR');
    if (rr.length) body += group(ROUND.RR, rr);
  } else {
    for (const r of Object.keys(ROUND).toReversed()) { const l = matches.filter(m => m.round === r); if (l.length) body += group(ROUND[r], l); }
  }
  return `<div class="title">${tag(t)}<h1>${esc(t.name)}</h1><span class="sub">${info(t)}</span>${champ}</div>${body}`;
}

async function render() {
  const no = ++renderNo;
  const [, view = 'day', arg] = location.hash.split('/');
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (view === 'day' ? 'day' : 'tournaments')));
  document.querySelectorAll('[data-tour]').forEach(b => { b.classList.toggle('on', b.dataset.tour === tour); b.setAttribute('aria-pressed', b.dataset.tour === tour); });
  let html;
  try {
    if (!index) html = '<p class="empty">Даних ще немає</p>';
    else html = view === 't' ? await tournamentView(+arg) : view === 'tournaments' ? tournamentsView() : await dayView(/^\d{4}-\d\d-\d\d$/.test(arg) ? arg : null);
  } catch (e) { console.error(e); html = '<p class="empty">Не вдалося завантажити дані. Оновіть сторінку.</p>'; }
  if (no !== renderNo) return;
  main.innerHTML = html;
  const chips = main.querySelector('.chips');
  if (chips) chips.scrollLeft = chips.scrollWidth; // спершу показується фінал, він у кінці списку
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tour != null) { tour = b.dataset.tour; try { localStorage.setItem('tour', tour); } catch {} render(); }
  if (b.dataset.round != null) {
    main.querySelectorAll('.chips button').forEach(x => x.classList.toggle('on', x === b));
    main.querySelectorAll('.round').forEach((x, i) => x.classList.toggle('on', i === +b.dataset.round));
  }
});
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
const first = document.createElement('script');
first.src = `${DIR}/index.js?v=${Math.floor(Date.now() / 3e5)}`; // не показувати стару копію з кешу довше 5 хвилин
first.onload = first.onerror = render;
document.head.append(first);
