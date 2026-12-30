// Minutes from Berkeley without traffic, from OpenStreetMap roads (Valhalla, December 30, 2026).
// grid: National Weather Service forecast cell. road: the part of each highway where snow matters,
// as [route, 'lon' or 'lat', from, to].
const DONNER = {name: 'Donner Summit', grid: 'STO/87,93'}, ECHO = {name: 'Echo Summit', grid: 'STO/93,69'}, SPUR = {name: 'Carson Spur', grid: 'STO/90,64'}
const RESORTS = [
  {name: 'Palisades Tahoe', short: 'Palisades', grid: 'STO/89,87', pass: DONNER, toPass: 168, drive: 191, road: [['I-80', 'lon', -121.3, -120.2], ['SR-89', 'lat', 39.19, 39.33]], lifts: 'https://www.palisadestahoe.com/mountain-information/mountain-report'},
  {name: 'Northstar', grid: 'REV/32,96', pass: DONNER, toPass: 168, drive: 189, road: [['I-80', 'lon', -121.3, -120.2], ['SR-267', 'lat', 39.26, 39.36]], lifts: 'https://www.northstarcalifornia.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'},
  {name: 'Sugar Bowl', grid: 'STO/87,92', pass: DONNER, toPass: 166, drive: 175, road: [['I-80', 'lon', -121.3, -120.33]], lifts: 'https://www.sugarbowl.com/conditions'},
  {name: 'Boreal', grid: 'STO/87,94', pass: DONNER, toPass: 168, drive: 169, road: [['I-80', 'lon', -121.3, -120.33]], lifts: 'https://www.rideboreal.com/explore/status-conditions/lift-trail-status/'},
  {name: 'Sierra-at-Tahoe', short: 'Sierra', grid: 'STO/92,68', pass: ECHO, toPass: 170, drive: 171, road: [['US-50', 'lon', -120.9, -120.02]], lifts: 'https://www.sierraattahoe.com/weather-snow-report/'},
  {name: 'Heavenly', grid: 'REV/36,80', pass: ECHO, toPass: 170, drive: 190, road: [['US-50', 'lon', -120.9, -119.93]], lifts: 'https://www.skiheavenly.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'},
  {name: 'Kirkwood', grid: 'STO/91,63', pass: SPUR, toPass: 214, drive: 220, road: [['SR-88', 'lon', -120.9, -120.07]], lifts: 'https://www.kirkwood.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx'}
]
const WARNINGS = {BZ: 'Blizzard Warning', WS: 'Winter Storm Warning', IS: 'Ice Storm Warning', LE: 'Lake Effect Snow Warning'}
const FIRST = 4, LAST = 22, HOUR = 36e5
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
function crossing(r, t) { // the pass at the moment you would reach it
  const g = grids[r.pass.grid], when = t + r.toPass * 6e4, snow = at(g.snow, when)
  if (!snow) return null
  const warning = (at(g.hazards, when)?.value || []).find(h => h.significance === 'W' && WARNINGS[h.phenomenon])
  const rate = snow.value / 25.4 / ((snow.b - snow.a) / HOUR)
  return {when, rate, gust: at(g.gust, when)?.value / 1.609, warning: warning && WARNINGS[warning.phenomenon], state: warning ? 'warn' : rate > 0 ? 'snow' : 'clear'}
}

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

function answer() {
  const box = $('answer'), run = clearRun(resort), c = crossing(resort, leave), shut = roads(resort).filter(x => x.closed.length || x.held.length)
  const lead = el('p'), bold = el('b')
  const closedNow = shut.map(x => `${x.route} is ${x.closed.length ? 'closed' : 'holding traffic'} right now ${span(x.closed.length ? x.closed : x.held)}.`).join(' ')
  const best = !run ? 'No departure in the next week meets a clear pass.'
    : `The first clear drive is ${dayName(date(run[0]))}, leaving ${run[0] === run[1] ? 'at ' + clock(run[0]) : `between ${clock(run[0])} and ${clock(run[1])}`}.`
  bold.textContent = `${closedNow} ${best}`.trim(); lead.append(bold)
  const arrive = leave + resort.drive * 6e4, nine = nineAM(date(hourOf(arrive) < 12 ? arrive : arrive + 24 * HOUR)) // an afternoon arrival skis the next morning
  const fresh = Math.round(inches(grids[resort.grid].snow, nine - 24 * HOUR, nine))
  const snowing = c.warning || (c.rate >= .05 ? `${c.rate.toFixed(1)} in of snow an hour` : c.rate > 0 ? 'a trace of snow' : 'no snow')
  const trip = el('ol'); trip.id = 'trip'; trip.className = c.state
  const stop = (time, place, ...notes) => { const li = el('li'); li.append(el('b', time), el('b', place), ...notes); trip.append(li) }
  stop(clock(leave), 'Leave Berkeley', el('span', cap(dayName(date(leave)))))
  stop(about(c.when), resort.pass.name, el('span', cap(snowing)), el('span', `Gusts of ${Math.round(c.gust)} mph`))
  stop(about(arrive), resort.name, link('Lifts and trails', resort.lifts))
  if (date(nine) !== date(now)) stop('By 9 AM', `${fresh} in of new snow`, el('span', `${cap(dayName(date(nine)))}, over 24 hours`))
  if (c.warning) bold.append(' Better to wait.')
  box.replaceChildren(lead, trip)
}

function chart() {
  const box = $('chart'), x = h => (h - FIRST) / (LAST - FIRST) * 100
  const marks = el('div'), scale = el('div', undefined, 'scale small'), chosen = hourOf(leave)
  const narrow = innerWidth <= 700
  for (let h = FIRST; h <= LAST - (narrow ? 1 : 0); h += narrow ? 6 : 3) if (Math.abs(h - chosen) > (narrow ? 3.2 : 1.7)) { const s = el('span', `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`); s.style.left = x(h) + '%'; marks.append(s) }
  const pick = el('span', clock(leave), 'pick'); pick.style.left = x(chosen) + '%'; marks.append(pick)
  const head = el('div', undefined, 'say'); head.append(el('span', 'New snow', 'long'), el('span', 'Snow', 'short')); for (const s of head.children) { s.style.position = 'static'; s.style.transform = 'none' }
  scale.append(el('b'), marks, head)
  box.replaceChildren(scale)
  for (const d of days) {
    const row = el('div', undefined, 'row'), plot = el('div', undefined, 'plot'), label = el('span')
    label.append(el('span', cap(dayName(d)), 'long'), el('span', part(Date.parse(d + 'T20:00Z'), {weekday: 'short'}), 'short'))
    const mine = hours.filter(t => date(t) === d), runs = []
    for (const t of mine) {
      const c = crossing(resort, t); if (!c) continue
      const key = c.warning || c.state, last = runs.at(-1)
      if (last && last.key === key) last.to = hourOf(t) + 1; else runs.push({key, state: c.state, from: hourOf(t), to: hourOf(t) + 1})
    }
    for (const r of runs) {
      const to = Math.min(r.to, LAST)
      if (r.from >= to) continue
      const e = r.state === 'warn' ? el('em', r.key, 'small') : el('i', undefined, r.state)
      e.style.left = x(r.from) + '%'
      if (r.state !== 'warn') e.style.width = x(to) - x(r.from) + '%'
      plot.append(e)
    }
    plot.setAttribute('role', 'img'); plot.setAttribute('aria-label', runs.map(r => `${r.from}:00 to ${r.to}:00 ${r.key}`).join(', '))
    if (date(leave) === d) { row.classList.add('on'); plot.style.setProperty('--at', x(chosen) / 100) }
    plot.dataset.day = d
    const nine = nineAM(d), fresh = d === days[0] ? '' : `${Math.round(inches(grids[resort.grid].snow, nine - 24 * HOUR, nine))} in`
    row.append(label, plot, el('span', fresh, 'say')); box.append(row)
  }
}

let held // the day and the plot, while a finger or the mouse is down
const move = e => {
  const h = Math.min(Math.max(FIRST + Math.floor((e.clientX - held.left) / held.width * (LAST - FIRST)), FIRST), LAST - 1)
  const t = hours.find(t => date(t) === held.day && hourOf(t) === h)
  if (t && t !== leave && crossing(resort, t)) { leave = t; draw() }
}
$('chart').onpointerdown = e => { const p = e.target.closest('.plot'); if (p) { const r = p.getBoundingClientRect(); held = {left: r.left, width: r.width, day: p.dataset.day}; move(e) } }
addEventListener('pointermove', e => { if (held) move(e) })
addEventListener('pointerup', () => { held = null }); addEventListener('pointercancel', () => { held = null })

function road() {
  const box = $('road'), ul = el('ul'), all = roads(resort), rules = [...new Set(all.map(r => r.rule).filter(Boolean))]
  for (const r of all) {
    const li = el('li'), said = []
    if (r.closed.length) said.push(`closed ${span(r.closed)}`)
    if (r.held.length) said.push(`traffic held at ${list(r.held)}`)
    if (r.chains.length) said.push(`${r.worst} chain control ${span(r.chains)}`)
    li.append(el('b', r.route), ` ${said.join(', ') || 'open, no chain control'}`); ul.append(li)
  }
  box.replaceChildren(ul, ...rules.map(t => el('p', t.replace(/\s+/g, ' '), 'small')))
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
  answer(); chart(); road(); snow()
}

async function load() {
  const cells = [...new Set(RESORTS.flatMap(r => [r.grid, r.pass.grid]))], D = 'https://cwwp2.dot.ca.gov/data/'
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
  hours = Array.from({length: 7 * 24 + 1}, (_, i) => next + i * HOUR).filter(t => hourOf(t) >= FIRST && hourOf(t) < LAST)
  days = Array.from({length: 7}, (_, i) => date(now + i * 24 * HOUR))
  hours = hours.filter(t => days.includes(date(t)))
  $('resort').replaceChildren(...RESORTS.map(r => new Option(r.name)))
  $('resort').onchange = () => { resort = RESORTS.find(r => r.name === $('resort').value); leave = suggest(resort); draw() }
  $('day').onchange = () => { const same = hours.filter(t => date(t) === $('day').value && crossing(resort, t)); leave = same.find(t => hourOf(t) >= hourOf(leave)) ?? same.at(-1); draw() }
  $('hour').onchange = () => { leave = +$('hour').value; draw() }
  resort = RESORTS[0]; leave = suggest(resort)
  matchMedia('(max-width:700px)').onchange = draw // the scale has fewer hours on a phone
  $('checked').textContent = `Loaded at ${clock(now)} from the latest reports.`
  draw()
}
load().catch(e => { $('answer').textContent = 'The forecast or the road report did not load. Please reload the page, or use the links below.'; console.error(e) })
