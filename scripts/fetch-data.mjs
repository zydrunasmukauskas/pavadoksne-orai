// Surenka Pavadokšnės orų duomenis iš api.meteo.lt ir įrašo į data/*.json.
// Paleidžiama GitHub Actions kas valandą (Node 20+, be priklausomybių).
//
// Logika kiekvienai vietos laiko valandai:
//  - jei Molėtų AMS turi matavimą -> temperatūra ir krituliai iš Molėtų AMS,
//    jutiminė temperatūra, debesuotumas ir vėjas iš Utenos AMS (Molėtų stotis jų nematuoja);
//  - kitaip -> LHMT prognozė artimiausiai vietovei (Sidabrinės).
//
// Testavimui: FIXTURES=katalogas (skaito failus vietoj API), DATE=YYYY-MM-DD, NOW=ISO laikas.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const TZ = 'Europe/Vilnius';
const API = 'https://api.meteo.lt/v1';
const CFG = {
  place: { name: 'Pavadokšnė', area: 'Suginčių sen., Molėtų r.', lat: 55.3094, lon: 25.6348 },
  tempStation: { code: 'moletu-ams', name: 'Molėtų AMS', km: 16 },
  extraStation: { code: 'utenos-ams', name: 'Utenos AMS', km: 23 },
  forecastPlace: { code: 'sidabrines', name: 'Sidabrinės', km: 4 },
};
const DATA_DIR = path.resolve(process.argv[2] || 'data');
const KEEP_DAYS = 90;

async function get(p) {
  if (process.env.FIXTURES) {
    const f = path.join(process.env.FIXTURES, p.replace(/^\//, '').replaceAll('/', '_') + '.json');
    return existsSync(f) ? JSON.parse(await readFile(f, 'utf8')) : null;
  }
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(API + p, { headers: { 'User-Agent': 'pavadoksne-orai (GitHub Actions)' } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`${r.status} ${p}`);
      return await r.json();
    } catch (e) {
      if (i === 2) throw e;
      await new Promise(res => setTimeout(res, 3000 * (i + 1)));
    }
  }
}

// --- laiko juostos pagalbinės funkcijos ---
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const parts = ms => Object.fromEntries(fmt.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
const localDate = ms => { const p = parts(ms); return `${p.year}-${p.month}-${p.day}`; };
const localHM = ms => { const p = parts(ms); return `${p.hour}:${p.minute}`; };
const offsetMs = ms => { const p = parts(ms); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000; };
// UTC momentas, kai vietos laiku prasideda diena `ymd` (00:00)
function localMidnightUtc(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  let t = Date.UTC(y, m - 1, d);
  for (let i = 0; i < 3; i++) t = Date.UTC(y, m - 1, d) - offsetMs(t);
  return t;
}
const utcKey = ms => new Date(ms).toISOString().slice(0, 13).replace('T', ' ') + ':00:00';
const addDays = (ymd, n) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

async function observations(station, utcDates) {
  const map = {};
  for (const d of utcDates) {
    const j = await get(`/stations/${station}/observations/${d}`);
    for (const o of j?.observations || []) map[o.observationTimeUtc] = o;
  }
  return map;
}

const num = v => (v === undefined || v === null || Number.isNaN(v) ? null : v);

function buildDay(ymd, tObs, xObs, fcMap, fcMeta, nowMs) {
  const start = localMidnightUtc(ymd), end = localMidnightUtc(addDays(ymd, 1));
  const hours = [];
  for (let ms = start; ms < end; ms += 3600e3) {
    const k = utcKey(ms), t = tObs[k], x = xObs[k], f = fcMap[k];
    const measured = t && t.airTemperature != null;
    let h;
    if (measured) {
      h = {
        t: localHM(ms), utc: k, src: 'm',
        temp: num(t.airTemperature),
        precip: num(t.precipitation ?? x?.precipitation),
        feels: num(x?.feelsLikeTemperature ?? t.feelsLikeTemperature),
        cloud: num(x?.cloudCover ?? t.cloudCover),
        ws: num(x?.windSpeed ?? t.windSpeed), wg: num(x?.windGust ?? t.windGust), wd: num(x?.windDirection ?? t.windDirection),
        cond: x?.conditionCode ?? t.conditionCode ?? null,
      };
    } else if (f && ms >= nowMs - 2 * 3600e3) {
      h = {
        t: localHM(ms), utc: k, src: 'f',
        temp: num(f.airTemperature), precip: num(f.totalPrecipitation), feels: num(f.feelsLikeTemperature),
        cloud: num(f.cloudCover), ws: num(f.windSpeed), wg: num(f.windGust), wd: num(f.windDirection), cond: f.conditionCode ?? null,
      };
    } else {
      h = { t: localHM(ms), utc: k, src: null, temp: null, precip: null, feels: null, cloud: null, ws: null, wg: null, wd: null, cond: null };
    }
    hours.push(h);
  }
  return {
    date: ymd,
    timezone: TZ,
    generatedAt: new Date(nowMs).toISOString(),
    forecastCreatedUtc: fcMeta,
    place: CFG.place,
    sources: { temperature: CFG.tempStation, extra: CFG.extraStation, forecast: CFG.forecastPlace },
    license: 'Duomenų šaltinis: LHMT, api.meteo.lt (CC BY-SA 4.0)',
    hours,
  };
}

async function main() {
  const nowMs = process.env.NOW ? Date.parse(process.env.NOW) : Date.now();
  const today = process.env.DATE || localDate(nowMs);
  const days = [addDays(today, -1), today, addDays(today, 1)];

  const utcDates = new Set();
  for (const d of days) {
    const s = localMidnightUtc(d), e = localMidnightUtc(addDays(d, 1)) - 1;
    for (let ms = s; ms <= e; ms += 3600e3) utcDates.add(new Date(ms).toISOString().slice(0, 10));
  }
  const ud = [...utcDates].sort();
  const [tObs, xObs, fc] = await Promise.all([
    observations(CFG.tempStation.code, ud),
    observations(CFG.extraStation.code, ud),
    get(`/places/${CFG.forecastPlace.code}/forecasts/long-term`),
  ]);
  const fcMap = Object.fromEntries((fc?.forecastTimestamps || []).map(f => [f.forecastTimeUtc, f]));

  await mkdir(DATA_DIR, { recursive: true });
  for (const d of days) {
    const day = buildDay(d, tObs, xObs, fcMap, fc?.forecastCreationTimeUtc ?? null, nowMs);
    // Vakarykštės dienos neperrašome tuščia, jei API laikinai negrąžino duomenų
    if (d !== today && !day.hours.some(h => h.src)) continue;
    // Rytojaus dieną išsaugome tik jei prognozė apima bent pusę paros
    if (d > today && day.hours.filter(h => h.src === 'f').length < 12) continue;
    await writeFile(path.join(DATA_DIR, `${d}.json`), JSON.stringify(day, null, 1));
    if (d === today) await writeFile(path.join(DATA_DIR, 'latest.json'), JSON.stringify(day, null, 1));
  }

  const idxFile = path.join(DATA_DIR, 'index.json');
  let dates = existsSync(idxFile) ? JSON.parse(await readFile(idxFile, 'utf8')).dates || [] : [];
  dates = [...new Set([...dates, ...days.filter(d => existsSync(path.join(DATA_DIR, `${d}.json`)))])].filter(d => d <= addDays(today, 1)).sort().reverse().slice(0, KEEP_DAYS + 1);
  await writeFile(idxFile, JSON.stringify({ latest: today, dates }, null, 1));

  const t = JSON.parse(await readFile(path.join(DATA_DIR, 'latest.json'), 'utf8'));
  const m = t.hours.filter(h => h.src === 'm').length, f = t.hours.filter(h => h.src === 'f').length;
  console.log(`${today}: ${m} val. matavimų, ${f} val. prognozės, ${t.hours.length - m - f} be duomenų`);
}

main().catch(e => { console.error(e); process.exit(1); });
