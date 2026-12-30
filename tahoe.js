// Minutes from Berkeley without traffic, from OpenStreetMap roads (Valhalla, December 30, 2026).
// grid: National Weather Service forecast cell. road: the part of each highway where snow matters,
// as [route, 'lon' or 'lat', from, to].
const DONNER = {name: 'Donner Summit', grid: 'STO/87,93'}, ECHO = {name: 'Echo Summit', grid: 'STO/93,69'}, SPUR = {name: 'Carson Spur', grid: 'STO/90,64'}
// Places along each road: name, feet, minutes from Berkeley, forecast cell. Names and heights are Caltrans chain control points.
const I80 = [['Gold Run', 3188, 134, 'STO/68,90'], ['Alta', 3480, 137, 'STO/70,91'], ['Baxter', 3897, 139, 'STO/71,91'], ['Drum', 4333, 142, 'STO/72,92'], ['Nyack', 5393, 147, 'STO/75,94'], ['Cisco Grove', 5649, 155, 'STO/80,94'], ['Kingvale', 6076, 161, 'STO/83,94'], ['Donner Summit', 7239, 168, 'STO/88,94']]
const TRUCKEE = ['Truckee', 5905, 177, 'REV/29,100']
const US50 = [['Pollock Pines', 3982, 134, 'STO/74,70'], ['Riverton', 3231, 142, 'STO/78,70'], ['Sand Flat', 3953, 151, 'STO/83,69'], ['Fred’s Place', 4957, 156, 'STO/86,69'], ['Strawberry', 5728, 162, 'STO/89,69'], ['Twin Bridges', 6158, 163, 'STO/90,69'], ['Echo Summit', 7382, 171, 'STO/93,69']]
const SR88 = [['Dew Drop', 4242, 175, 'STO/75,59'], ['Cook’s Station', 5026, 179, 'STO/77,59'], ['Ham’s Station', 5413, 184, 'STO/80,59'], ['Lumber Yard', 6545, 191, 'STO/82,59'], ['Iron Mountain', 7595, 202, 'STO/86,62'], ['Silver Lake', 7319, 210, 'STO/89,63'], ['Carson Spur', 7990, 214, 'STO/90,65'], ['Kirkwood', 7780, 221, 'STO/91,64']]
const RESORTS = [
  {name: 'Palisades Tahoe', path: [...I80, TRUCKEE, ['Olympic Valley', 6130, 188, 'REV/29,94']], short: 'Palisades', grid: 'STO/89,87', pass: DONNER, toPass: 168, drive: 191, road: [['I-80', 'lon', -121.3, -120.2], ['SR-89', 'lat', 39.19, 39.33]], lifts: 'https://www.palisadestahoe.com/mountain-information/mountain-report'},
  {name: 'Northstar', path: [...I80, TRUCKEE, ['Northstar', 6330, 187, 'REV/32,97']], grid: 'REV/32,96', pass: DONNER, toPass: 168, drive: 189, road: [['I-80', 'lon', -121.3, -120.2], ['SR-267', 'lat', 39.26, 39.36]], lifts: 'https://www.northstarcalifornia.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'},
  {name: 'Sugar Bowl', path: I80, grid: 'STO/87,92', pass: DONNER, toPass: 166, drive: 175, road: [['I-80', 'lon', -121.3, -120.33]], lifts: 'https://www.sugarbowl.com/conditions'},
  {name: 'Boreal', path: I80, grid: 'STO/87,94', pass: DONNER, toPass: 168, drive: 169, road: [['I-80', 'lon', -121.3, -120.33]], lifts: 'https://www.rideboreal.com/explore/status-conditions/lift-trail-status/'},
  {name: 'Sierra-at-Tahoe', path: US50, short: 'Sierra', grid: 'STO/92,68', pass: ECHO, toPass: 170, drive: 171, road: [['US-50', 'lon', -120.9, -120.02]], lifts: 'https://www.sierraattahoe.com/weather-snow-report/'},
  {name: 'Heavenly', path: [...US50, ['Meyers', 6341, 176, 'REV/32,77'], ['South Lake Tahoe', 6260, 189, 'REV/36,81']], grid: 'REV/36,80', pass: ECHO, toPass: 170, drive: 190, road: [['US-50', 'lon', -120.9, -119.93]], lifts: 'https://www.skiheavenly.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'},
  {name: 'Kirkwood', path: SR88, grid: 'STO/91,63', pass: SPUR, toPass: 214, drive: 220, road: [['SR-88', 'lon', -120.9, -120.07]], lifts: 'https://www.kirkwood.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'}
]
const WARNINGS = {BZ: 'Blizzard Warning', WS: 'Winter Storm Warning', IS: 'Ice Storm Warning', LE: 'Lake Effect Snow Warning'}
const FIRST = 4, LAST = 24, LATEST = 20, HOUR = 36e5 // the chart runs from 4 AM to midnight, and the last departure is at 8 PM
const $ = id => document.getElementById(id)
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e }
const link = (text, url) => { const a = el('a', text); a.href = url; return a }
const part = (t, o) => new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', ...o}).format(t)
const date = t => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(t)
const nineAM = d => { const t = Date.parse(d + 'T17:00Z'); return hourOf(t) === 9 ? t : t - HOUR }
const hourOf = t => +part(t, {hour: '2-digit', hourCycle: 'h23'})
const clock = t => part(t, {hour: 'numeric', minute: '2-digit'}).replace(':00', '')
const about = t => clock(Math.round(t / 3e5) * 3e5)
const json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json() })

const grids = {}, points = []
let now, hours, days, resort, leave

// ---------------------------------------------------------------- forecast
const spans = layer => layer.values.map(v => {
  const [start, length] = v.validTime.split('/'), [, d, h] = length.match(/P(?:(\d+)D)?(?:T(\d+)H)?/), a = Date.parse(start)
  return {a, b: a + ((d || 0) * 24 + +(h || 0)) * HOUR, value: v.value}
})
const at = (layer, t) => layer.find(s => s.a <= t && t < s.b)
const inches = (layer, a, b) => layer.reduce((sum, s) => sum + s.value / 25.4 * Math.max(0, Math.min(b, s.b) - Math.max(a, s.a)) / (s.b - s.a), 0)
// No one forecasts chain control. Here it is likely wherever half an inch of snow or more is forecast in the six hours before you get there.
function crossing(r, t) {
  const g = grids[r.pass.grid], when = t + r.toPass * 6e4, snow = at(g.snow, when)
  if (!snow || !at(grids[r.path.at(-1)[3]].snow, t + r.drive * 6e4)) return null
  const warning = (at(g.hazards, when)?.value || []).find(h => h.significance === 'W' && WARNINGS[h.phenomenon])
  const rate = snow.value / 25.4 / ((snow.b - snow.a) / HOUR)
  const chains = r.path.filter(([, , min, cell]) => inches(grids[cell].snow, t + min * 6e4 - 6 * HOUR, t + min * 6e4) >= .5)
  return {when, rate, chains, gust: at(g.gust, when)?.value / 1.609, warning: warning && WARNINGS[warning.phenomenon], state: warning ? 'warn' : chains.length ? 'snow' : 'clear'}
}
function mountain(r, t) { // the road over the pass at one moment, whoever is on it
  const g = grids[r.pass.grid], warning = (at(g.hazards, t)?.value || []).find(h => h.significance === 'W' && WARNINGS[h.phenomenon])
  if (!at(g.snow, t)) return null
  return warning ? WARNINGS[warning.phenomenon] : r.path.some(([, , , cell]) => inches(grids[cell].snow, t - 6 * HOUR, t) >= .5) ? 'snow' : 'clear'
}
const gear = level => $('car').value === '4' && level !== 'R-3' ? 'Carry chains' : level === 'R-1' ? 'Snow tires or chains' : 'Put chains on' // Caltrans R-1, R-2 and R-3

// ---------------------------------------------------------------- roads
const place = s => s.replace(/\s*[(,].*$/, '').replace(/ - .*$/, '').trim().toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase())
function roads(r) {
  return r.road.map(([route, axis, from, to]) => {
    const here = points.filter(p => p.route === route && p[axis] >= from && p[axis] <= to).sort((a, b) => axis === 'lon' ? a.lon - b.lon : b.lat - a.lat)
    const names = list => [...new Set(list.map(p => p.name))]
    const closed = here.filter(p => p.status === 'closed'), held = here.filter(p => p.status === 'HT'), chains = here.filter(p => /^R-[123]$/.test(p.status))
    const worst = chains.map(p => p.status).sort().at(-1)
    return {route, closed: names(closed), held: names(held), chains: names(chains), worst, rule: chains.find(p => p.status === worst)?.rule}
  })
}

// ---------------------------------------------------------------- page
const dayName = d => d === date(now) ? 'today' : d === date(now + 24 * HOUR) ? 'tomorrow' : part(Date.parse(d + 'T20:00Z'), {weekday: 'long'})
const cap = s => s[0].toUpperCase() + s.slice(1)
const list = a => a.length < 3 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)
const span = a => a.length > 1 ? `between ${a[0]} and ${a.at(-1)}` : `at ${a[0]}`

function clearRun(r) { // the first stretch of departures that meets a clear pass
  const i = hours.findIndex(t => crossing(r, t)?.state === 'clear')
  if (i < 0) return null
  let j = i
  while (hours[j + 1] === hours[j] + HOUR && date(hours[j + 1]) === date(hours[i]) && crossing(r, hours[j + 1])?.state === 'clear') j++
  return [hours[i], hours[j]]
}
function suggest(r) {
  const run = clearRun(r)
  if (run) return hours.find(t => t >= run[0] && t <= run[1] && hourOf(t) >= 5) ?? run[0]
  return hours.filter(t => crossing(r, t)).sort((a, b) => crossing(r, a).rate - crossing(r, b).rate)[0]
}

const chainsEnd = c => c.chains.at(-1) === resort.path.at(-1) ? resort.drive : Math.max(c.chains.at(-1)[2], c.chains[0][2] + 5) // minutes from Berkeley

const BUSY = [12, 20] // Friday hours that ski guides tell people not to leave in
const friday = d => part(Date.parse(d + 'T20:00Z'), {weekday: 'short'}) === 'Fri'

function answer() {
  const box = $('answer'), run = clearRun(resort), c = crossing(resort, leave), shut = leave - now < 24 * HOUR ? roads(resort).filter(x => x.closed.length || x.held.length) : []
  const first = c.chains[0], last = c.chains.at(-1), lead = el('p'), bold = el('b')
  bold.textContent = [...shut.map(x => `${x.route} is ${x.closed.length ? 'closed' : 'holding traffic'} right now ${span(x.closed.length ? x.closed : x.held)}.`),
    c.warning ? `${c.warning} on ${resort.pass.name}. Better to wait.` : !first ? 'No chains expected.' : `Chains likely ${first === last ? `at ${first[0]}` : `from ${first[0]} to ${last[0]}`}. ${gear('R-2')}${$('car').value === '4' ? ', and have snow tires on all four wheels' : ''}.`].join(' ')
  lead.append(bold)
  if (c.state !== 'clear') lead.append(run ? ` The first drive without chains is ${dayName(date(run[0]))}, leaving ${run[0] === run[1] ? 'at ' + clock(run[0]) : `between ${clock(run[0])} and ${clock(run[1])}`}.` : ' No drive in the next week looks free of chains.')
  if (friday(date(leave)) && hourOf(leave) >= BUSY[0] && hourOf(leave) < BUSY[1]) lead.append(' Friday afternoon is the busiest time to drive up.')

  const arrive = leave + resort.drive * 6e4, nine = nineAM(date(hourOf(arrive) < 12 ? arrive : arrive + 24 * HOUR)) // an afternoon arrival skis the next morning
  const fresh = Math.round(inches(grids[resort.grid].snow, nine - 24 * HOUR, nine))
  const trip = el('ol'); trip.id = 'trip'; trip.classList.toggle('stormy', !!c.warning); trip.classList.toggle('flat', resort.drive - resort.toPass < 10)
  // On a wide screen every stop stands at its true distance in time, with the pass above the line. On a phone the stops are a list.
  const at01 = min => min / resort.drive, near = resort.drive - resort.toPass < 10 // the resort is on the pass
  trip.append(el('i'))
  if (first && !c.warning) { const dots = el('i', undefined, 'dots'); dots.style.setProperty('--p', at01(first[2])); dots.style.setProperty('--w', at01(chainsEnd(c) - first[2])); trip.append(dots) }
  const stop = (min, time, place, ...notes) => {
    const end = min === resort.drive, li = el('li', undefined, end ? 'end' : c.warning ? 'warn' : first && min >= first[2] && min < last[2] ? 'snow' : 'clear'), text = el('div')
    if (min === resort.toPass && !end) li.classList.add('over')
    li.style.setProperty('--p', at01(min)); text.append(el('b', time), el('b', place), ...notes.filter(Boolean).map(x => typeof x === 'string' ? el('span', x) : x)); li.append(text); trip.append(li)
  }
  stop(0, clock(leave), 'Leave Berkeley', cap(dayName(date(leave))))
  const sky = `${c.warning || (c.rate >= .05 ? `${c.rate.toFixed(1)} in of snow an hour` : c.rate > 0 ? 'A trace of snow' : 'No snow')}, gusts of ${Math.round(c.gust)} mph`
  if (first && !c.warning && first[2] < resort.toPass) stop(first[2], about(leave + first[2] * 6e4), first[0], `${first[1].toLocaleString('en-US')} ft`, gear('R-2'))
  if (!near) stop(resort.toPass, about(c.when), resort.pass.name, sky)
  stop(resort.drive, about(arrive), resort.name, near && sky, date(nine) !== date(now) && `${fresh} in of new snow by 9 AM ${dayName(date(nine))}`, link('Lifts and trails', resort.lifts))
  box.replaceChildren(lead, trip)
}

const NS = 'http://www.w3.org/2000/svg', svg = (tag, o, ...inside) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); e.append(...inside); return e }
function map() { // the drive, dotted where the line below it is dotted
  const m = $('map'), c = crossing(resort, leave), go = svg('path', {class: 'go', d: MAP.route[resort.name]})
  const trip = $('trip'), phone = innerWidth <= 700 // on a phone the map lies under the trip and scrolls away with it
  m.style.top = phone ? trip.offsetTop + 'px' : ''; m.style.height = phone ? trip.offsetHeight + 'px' : ''
  m.setAttribute('viewBox', `0 0 ${MAP.w} ${MAP.h}`)
  const u = 1 / (m.getScreenCTM()?.a || 1) // one pixel, in the units of the map
  m.setAttribute('class', c.warning ? 'stormy' : '')
  m.replaceChildren(svg('path', {class: 'shore', d: MAP.shore}), svg('path', {class: 'shore', d: MAP.lake}), go)
  const L = go.getTotalLength(), where = ([x, y]) => { let best = 0, d = 1e9; for (let i = 0; i <= 400; i++) { const p = go.getPointAtLength(L * i / 400), q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; best = L * i / 400 } } return best }
  if (c.chains.length && !c.warning) {
    const a = where(MAP.at[c.chains[0][0]]), b = c.chains.at(-1) === resort.path.at(-1) ? L : Math.max(where(MAP.at[c.chains.at(-1)[0]]), a + 24)
    const d = 'M' + Array.from({length: 41}, (_, i) => { const p = go.getPointAtLength(a + (b - a) * i / 40); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}` }).join('L')
    m.append(svg('path', {class: 'gap', d}), svg('path', {class: 'dot', d}))
  }
  const home = go.getPointAtLength(0); m.append(svg('circle', {cx: home.x, cy: home.y, r: 7 * u}))
  for (const r of [...RESORTS.filter(r => r !== resort), resort]) { // the other resorts are a click away
    const [x, y] = MAP.route[r.name].match(/[\d.]+ [\d.]+$/)[0].split(' ').map(Number), a = svg('a', {class: r === resort ? 'me' : '', 'aria-label': r.name}, svg('circle', {cx: x, cy: y, r: 7 * u}), svg('text', {x: x - 12 * u, y: y + 5 * u, 'font-size': 15 * u, 'stroke-width': 4 * u, 'text-anchor': 'end'}, r.name))
    a.resort = r; m.append(a)
  }
}
// The map lies under the page, so the mouse looks for a resort through the text. A finger does not, or it would hit one by accident.
const pointed = e => e.pointerType === 'mouse' && !held && !e.target.closest('a,button,select,summary,.plot') && [...document.querySelectorAll('#map a')].find(a => {
  const r = a.firstChild.getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY) < 11 })
onpointermove = e => { const on = pointed(e); for (const a of document.querySelectorAll('#map a')) a.classList.toggle('hi', a === on); document.body.style.cursor = on ? 'pointer' : '' }
onclick = e => { const a = pointed(e); if (a) { resort = a.resort; leave = suggest(resort); draw() } }

function chart() { // lines are the road at each hour of the day, and the box is the drive
  const box = $('chart'), x = h => (h - FIRST) / (LAST - FIRST) * 100, narrow = innerWidth <= 700
  const c = crossing(resort, leave), from = hourOf(leave), to = from + resort.drive / 60, arrive = leave + resort.drive * 6e4
  const marks = el('div'), scale = el('div', undefined, 'scale small'), head = el('div', undefined, 'say')
  for (let h = FIRST; h <= LAST - (narrow ? 1 : 0); h += 4) if (Math.abs(h - (from + to) / 2) > (narrow ? 7.5 : 2.9)) { const s = el('span', `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`); s.style.left = x(h) + '%'; marks.append(s) }
  const pick = el('span', `${clock(leave)}–${about(arrive)}`, 'pick'); pick.style.left = x((from + to) / 2) + '%'; marks.append(pick)
  if (!dragged) { const hint = el('span', undefined, 'pull'); hint.innerHTML = '<u>←</u> Drag the box ⛷️ <u>→</u>'; hint.setAttribute('aria-hidden', 'true'); hint.style.setProperty('--x', pick.style.left); marks.append(hint) }
  head.append(el('span', 'New snow', 'long'), el('span', 'Snow', 'short')); for (const s of head.children) { s.style.position = 'static'; s.style.transform = 'none' }
  scale.append(el('b'), marks, head); box.replaceChildren(scale)
  for (const d of days) {
    const row = el('div', undefined, 'row'), plot = el('div', undefined, 'plot'), label = el('span'), runs = [], midnight = nineAM(d) - 9 * HOUR
    label.append(el('span', cap(dayName(d)), 'long'), el('span', part(Date.parse(d + 'T20:00Z'), {weekday: 'short'}), 'short'))
    for (let h = FIRST; h < LAST; h++) {
      const t = midnight + h * HOUR, state = t + HOUR > now && mountain(resort, Math.max(t, now)), last = runs.at(-1)
      if (!state) continue
      if (last && last.state === state && last.to === h) last.to++; else runs.push({state, from: h, to: h + 1})
    }
    for (const r of runs) {
      const line = r.state === 'snow' || r.state === 'clear', e = line ? el('i', undefined, r.state) : el('em', r.state, 'small')
      if (line) { e.style.left = x(r.from) + '%'; e.style.width = x(r.to) - x(r.from) + '%' } else e.style.right = 100 - x(r.to) + '%'
      plot.append(e)
    }
    if (date(leave) === d) {
      const trip = el('b', undefined, 'trip'), first = c.chains[0]; row.classList.add('on')
      trip.style.left = x(from) + '%'; trip.style.width = x(to) - x(from) + '%'
      trip.append(el('span', `${resort.drive / 60 | 0}h ${Math.round(resort.drive % 60 / 5) * 5}m`))
      if (first && !c.warning) { const dots = el('i'); dots.style.left = first[2] / resort.drive * 100 + '%'; dots.style.width = (chainsEnd(c) - first[2]) / resort.drive * 100 + '%'; trip.append(dots) }
      plot.append(trip)
    }
    plot.setAttribute('role', 'img'); plot.setAttribute('aria-label', runs.map(r => `${r.from}:00 to ${r.to}:00 ${r.state === 'snow' ? 'chains likely' : r.state === 'clear' ? 'no chains' : r.state}`).join(', '))
    plot.dataset.day = d
    if (friday(d)) { plot.classList.add('busy'); plot.style.setProperty('--from', x(BUSY[0]) + '%'); plot.style.setProperty('--to', x(BUSY[1]) + '%') }
    const nine = nineAM(d), fresh = d === days[0] ? '' : `${Math.round(inches(grids[resort.grid].snow, nine - 24 * HOUR, nine))} in`
    row.append(label, plot, el('span', fresh, 'say')); box.append(row)
  }
}

var dragged // the hint has done its work
let held // the day and the row that the drag began in, and where in the box it was taken
const under = e => FIRST + (e.clientX - held.left) / held.width * (LAST - FIRST)
const move = e => { // sideways for another hour, up or down for another day
  const row = held.free ? Math.round((e.clientY - held.y) / held.height) : 0, d = days[Math.min(Math.max(held.row + row, 0), days.length - 1)]
  const h = Math.min(Math.max(Math.round(under(e) - held.grip), FIRST), LATEST), open = hours.filter(t => date(t) === d && crossing(resort, t))
  const t = open.sort((a, b) => Math.abs(hourOf(a) - h) - Math.abs(hourOf(b) - h))[0]
  if (!t || t === leave) return
  const chart = $('chart'), answer = $('answer'), top = chart.getBoundingClientRect().top
  dragged = true; leave = t; answer.style.minHeight = answer.offsetHeight + 'px'; draw(); scrollBy(0, chart.getBoundingClientRect().top - top) // the chart stays under the hand
}
$('chart').onpointerdown = e => {
  const p = e.target.closest('.plot'); if (!p || e.button) return
  const r = p.getBoundingClientRect(), box = e.target.closest('.trip')
  held = {left: r.left, width: r.width, row: days.indexOf(p.dataset.day), y: e.clientY, height: p.parentElement.getBoundingClientRect().height, grip: resort.drive / 120, free: box || e.pointerType === 'mouse'} // a finger beside the box scrolls the page
  if (box) held.grip = under(e) - hourOf(leave)
  $('chart').setPointerCapture(e.pointerId); move(e)
}
$('chart').onpointermove = e => { if (held) move(e) }
$('chart').onpointerup = $('chart').onpointercancel = () => { held = null; $('answer').style.minHeight = '' }

function road() {
  const box = $('road'), ul = el('ul'), all = roads(resort)
  for (const r of all) {
    const li = el('li'), said = []
    if (r.closed.length) said.push(`closed ${span(r.closed)}`)
    if (r.held.length) said.push(`traffic held at ${list(r.held)}`)
    if (r.chains.length) said.push(`${r.worst} chain control ${span(r.chains)}: ${gear(r.worst).toLowerCase()}`)
    li.append(el('b', r.route), ` ${said.join(', ') || 'open, no chain control'}`); ul.append(li)
  }
  box.replaceChildren(ul)
}

function snow() {
  const table = $('snow'), head = el('tr'), thead = el('thead'), body = el('tbody'), cols = days.slice(1)
  head.append(el('th', ''), ...cols.map(d => el('th', part(Date.parse(d + 'T20:00Z'), {weekday: 'short'})))); thead.append(head)
  for (const r of RESORTS) {
    const tr = el('tr', undefined, r === resort ? 'on' : ''), th = el('th'), b = el('button')
    b.append(el('span', r.name, 'long'), el('span', r.short || r.name, 'short'))
    b.onclick = () => { resort = r; leave = suggest(r); draw() }
    th.append(b); tr.append(th, ...cols.map(d => { const t = nineAM(d); return el('td', Math.round(inches(grids[r.grid].snow, t - 24 * HOUR, t))) }))
    body.append(tr)
  }
  table.replaceChildren(thead, body)
}

function draw() {
  $('resort').value = resort.name
  $('day').replaceChildren(...days.filter(d => hours.some(t => date(t) === d && crossing(resort, t))).map(d => new Option(dayName(d), d))); $('day').value = date(leave)
  $('hour').replaceChildren(...hours.filter(t => date(t) === date(leave) && crossing(resort, t)).map(t => new Option(clock(t), t))); $('hour').value = leave
  answer(); map(); chart(); road(); snow()
}

async function load() {
  const cells = [...new Set(RESORTS.flatMap(r => [r.grid, r.pass.grid, ...r.path.map(p => p[3])]))], D = 'https://cwwp2.dot.ca.gov/data/'
  const [g, chain, lanes] = await Promise.all([
    Promise.all(cells.map(c => json('https://api.weather.gov/gridpoints/' + c))),
    Promise.all([json(D + 'd3/cc/ccStatusD03.json'), json(D + 'd10/cc/ccStatusD10.json')]),
    Promise.all([json(D + 'd3/lcs/lcsStatusD03.json'), json(D + 'd10/lcs/lcsStatusD10.json')])
  ])
  cells.forEach((c, i) => { const p = g[i].properties; grids[c] = {snow: spans(p.snowfallAmount), gust: spans(p.windGust), hazards: spans(p.hazards)} })
  for (const {cc} of chain.flatMap(f => f.data)) {
    const l = cc.location, s = cc.statusData
    points.push({route: l.route, lon: +l.longitude, lat: +l.latitude, name: place(l.locationName), status: /^RC$|CLOSED/.test(s.status) ? 'closed' : s.status, rule: s.statusDescription})
  }
  for (const {lcs} of lanes.flatMap(f => f.data)) { // whole-road closures in force: begun (10-97), not ended (10-98) or canceled (10-22)
    const l = lcs.location.begin, c = lcs.closure
    if (c.typeOfClosure === 'Full' && /Mainline|Conventional/.test(c.facility) && c.code1097.isCode1097 === 'true' && c.code1098.isCode1098 === 'false' && c.code1022.isCode1022 === 'false')
      points.push({route: l.beginRoute, lon: +l.beginLongitude, lat: +l.beginLatitude, name: place(l.beginLocationName), status: 'closed'})
  }
  now = Date.now()
  const next = Math.ceil(now / HOUR) * HOUR
  hours = Array.from({length: 7 * 24 + 1}, (_, i) => next + i * HOUR).filter(t => hourOf(t) >= FIRST && hourOf(t) <= LATEST)
  days = Array.from({length: 7}, (_, i) => date(now + i * 24 * HOUR))
  hours = hours.filter(t => days.includes(date(t)))
  $('resort').replaceChildren(...RESORTS.map(r => new Option(r.name)))
  $('resort').onchange = () => { resort = RESORTS.find(r => r.name === $('resort').value); leave = suggest(resort); draw() }
  $('day').onchange = () => { const same = hours.filter(t => date(t) === $('day').value && crossing(resort, t)); leave = same.find(t => hourOf(t) >= hourOf(leave)) ?? same.at(-1); draw() }
  $('car').onchange = draw
  $('hour').onchange = () => { leave = +$('hour').value; draw() }
  resort = RESORTS[0]; leave = suggest(resort)
  onresize = draw // the scale has fewer hours on a phone, and the map fills the window
  $('checked').textContent = `Loaded at ${clock(now)} from the latest reports.`
  draw()
}
load().catch(e => { $('answer').textContent = 'The forecast or the road report did not load. Please reload the page, or use the links below.'; console.error(e) })
