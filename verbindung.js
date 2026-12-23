// Verbindung der Sport-App zum Google-Script und Ersatz für alles, was im Dashboard über Claude lief:
// Daten (db), Drive-Dateien und Wetter (Open-Meteo statt AccuWeather). Persönliches kommt nur vom Script (PROFIL), nie aus diesem Code.
(function () {
  'use strict';
  const API = window.SPORT_API, K = 'sport.schluessel', PK = 'sport.profil', DBK = 'sport.db', FC = 'fahrten';
  const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const schreib = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* voll oder gesperrt */ } };

  // ───────── Ladebildschirm: bleibt beim Start, bis alle Anfragen fertig sind (auch die, die erst aus den ersten Antworten folgen) ─────────
  let laden = document.getElementById('laden'), offen = 0, bereit = false, ruhe = 0;
  function fertig() {
    if (!laden) return;
    const l = laden; laden = null;
    document.querySelector('.wrap').inert = false;
    l.classList.add('weg'); setTimeout(() => l.remove(), 350);
  }
  function pruefe() { clearTimeout(ruhe); if (bereit && !offen) ruhe = setTimeout(fertig, 200); }
  function zaehle(p) { offen++; clearTimeout(ruhe); const z = () => { offen--; pruefe(); }; p.then(z, z); return p; }
  // ───────── Laufente: zeigt beim Laden den letzten gespeicherten Stand und wechselt, sobald neue Werte da sind ─────────
  const ente = document.querySelector('.ente'), EK = 'sport.ente', RK = 'sport.regen';
  const json = k => { try { return JSON.parse(lies(k)); } catch (e) { return null; } };
  const zwei = n => String(n).padStart(2, '0'), datum = d => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
  // ───────── Festtage: welches Kostüm die Laufente an einem Datum trägt; private Tage kommen nur aus dem Profil des Scripts ─────────
  // jahr, monat (1–12), tag; profil.tage = { 'MM-TT': Motiv }, profil.rennen.datum = 'JJJJ-MM-TT'. Ergebnis: Motiv ('' = keins) und Nikolausmütze
  function festtag(jahr, monat, tag, profil) {
    const nr = (m, t) => Date.UTC(jahr, m - 1, t) / 864e5, h = nr(monat, tag), md = (monat < 10 ? '0' : '') + monat + '-' + (tag < 10 ? '0' : '') + tag, wt = n => (n + 4) % 7; // 0 = Sonntag
    const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100, d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - c % 4) % 7, f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114, o = nr(Math.floor(f / 31), f % 31 + 1); // Ostersonntag (gregorianisch)
    const advent = nr(12, 3) - wt(nr(12, 3)), mutter = nr(5, 14) - wt(nr(5, 14)), p = profil || {};
    const fest = { '12-31': 'feuerwerk', '01-01': 'konfetti', '01-06': 'krone', '02-14': 'rose', '10-03': 'schal', '10-31': 'hexe', '11-11': 'laterne', '12-06': 'sack', '12-24': 'schlitten', '12-25': 'schlitten', '12-26': 'schlitten' };
    const motiv = (p.rennen || {}).datum === jahr + '-' + md ? 'nummer' : (p.tage || {})[md] || fest[md]
      || (h >= o - 2 && h <= o + 1 ? 'hase' : h >= o - 52 && h <= o - 47 ? 'clown' : h === o + 39 ? 'bollerwagen' : h === o + 49 || h === o + 50 ? 'kranz' : h === o + 60 ? 'blueten' : h === mutter ? 'strauss' : md === '04-01' ? 'verkehrt' : md === '05-01' ? 'bauhelm' : '');
    return { motiv, muetze: h >= Math.min(advent, nr(12, 1)) && h <= nr(12, 26) };
  }
  window.__fest = t => { const d = new Date(t); return festtag(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), window.PROFIL || json(PK)); };
  function zeigeEnte() {
    const s = json(EK) || {}, jetzt = new Date(), heute = datum(jetzt), gang = (s.tage || {})[heute];
    const frisch = s.nacht && s.nacht >= datum(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - 1)), form = frisch ? s.form : null;
    const bis = new Date(+jetzt + 4 * 36e5), std = d => datum(d) + 'T' + zwei(d.getHours()), regen = (json(RK) || []).some(h => h.slice(0, 13) >= std(jetzt) && h.slice(0, 13) <= std(bis));
    const f = festtag(jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate(), json(PK));
    ente.dataset.fest = f.motiv; ente.toggleAttribute('data-muetze', f.muetze);
    ente.dataset.gang = f.motiv === 'nummer' ? 'rennen' : gang || 'gehen'; ente.dataset.form = form || 'normal'; ente.toggleAttribute('data-regen', regen);
  }
  zeigeEnte();
  window.__enteStand = o => { const t = JSON.stringify(o); if (t !== lies(EK)) { schreib(EK, t); if (laden) zeigeEnte(); } };
  // Nach dem Absenden der Trainingsinfos: einmal quer durchs Bild
  window.__enteLos = () => {
    if (laden || document.querySelector('.botin')) return;
    const b = document.createElement('div'); b.className = 'botin'; b.setAttribute('role', 'status'); b.innerHTML = '<span class="blase">Ist bei Chad</span>';
    zeigeEnte(); ente.dataset.gang = 'rennen'; b.appendChild(ente); document.body.appendChild(b);
    const weg = () => b.remove();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { b.classList.add('ruhig'); setTimeout(weg, 4000); return; }
    // Tempo passend zu den Füßen: 512 Einheiten der Zeichnung (740 breit) je Laufzyklus
    const breit = ente.getBoundingClientRect().width || 110, dauer = parseFloat(getComputedStyle(ente.querySelector('.t')).animationDuration) || .5, von = -breit * 1.8, bis = innerWidth + breit;
    b.animate([{ transform: 'translateX(' + von + 'px)' }, { transform: 'translateX(' + bis + 'px)' }], { duration: (bis - von) / (512 * breit / 740 / dauer) * 1000, fill: 'both' }).onfinish = weg;
  };
  setTimeout(fertig, 25000); // hängt eine Anfrage, öffnet die App mit dem letzten Stand

  const sende = body => zaehle(anfrage(body));
  async function anfrage(body, ab = new AbortController()) {
    const t = setTimeout(() => ab.abort(), 45000);
    let text;
    try {
      // text/plain, damit der Browser keine Vorabfrage schickt (die beantwortet Apps Script nicht)
      const r = await fetch(API, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        credentials: 'omit', redirect: 'follow', cache: 'no-store', signal: ab.signal });
      text = await r.text();
    } catch (e) { throw { code: 'server_unavailable', message: 'Keine Verbindung.' }; }
    finally { clearTimeout(t); }
    let j;
    try { j = JSON.parse(text); } catch (e) { throw { code: 'server_unavailable', message: 'Google antwortet gerade nicht richtig.' }; }
    if (!j.ok) {
      if (j.code === 'zugang') { schreib(K, null); if (window.caches) await caches.delete(FC).catch(() => {}); location.reload(); }
      throw { code: 'tool_error', message: j.error || 'Unbekannter Fehler.' };
    }
    return j.data;
  }
  const api = (fn, ...args) => sende({ fn, args, schluessel: lies(K) });

  // ───────── Datenbank wie im Dashboard: hier im Gerät, Angaben zum Training zusätzlich im Google-Script ─────────
  let store = {};
  try { store = JSON.parse(lies(DBK) || '{}'); } catch (e) { store = {}; }
  const hoerer = {};
  const kopie = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const snap = p => ({ exists: store[p] != null, data: () => kopie(store[p]) });
  function merke() { // Sekundenverläufe nur im Speicher, sonst wird der Gerätespeicher voll
    const o = {}; Object.keys(store).forEach(p => { if (!p.startsWith('done/')) o[p] = store[p]; });
    schreib(DBK, JSON.stringify(o));
  }
  function melde(p) {
    (hoerer[p] || []).forEach(f => f(snap(p)));
    const c = p.split('/')[0];
    (hoerer[c + '/*'] || []).forEach(f => f(liste(c)));
  }
  const liste = c => ({ docs: Object.keys(store).filter(p => p.startsWith(c + '/')).map(p => ({ id: p.slice(c.length + 1), data: () => kopie(store[p]) })) });
  function hoere(k, f, erst) { (hoerer[k] = hoerer[k] || []).push(f); setTimeout(() => f(erst()), 0); return () => { hoerer[k] = hoerer[k].filter(x => x !== f); }; }
  function doc(p) {
    return {
      get: () => Promise.resolve(snap(p)),
      set: v => {
        store[p] = kopie(v); merke(); melde(p);
        return p.startsWith('feedback/') ? api('feedbackSpeichern', p.slice(9), v).then(() => { if (!v.reply) fbWecken(); }) : Promise.resolve();
      },
      onSnapshot: (f, err) => hoere(p, f, () => snap(p)),
    };
  }
  const db = { doc, collection: c => ({ doc: id => doc(c + '/' + id), onSnapshot: f => hoere(c + '/*', f, () => liste(c)) }) };
  function abgleich() {
    api('feedback').then(fb => { nimmFb(fb); fbWarte(); }).catch(() => {});
    api('woche').then(w => { store['week/current'] = w; merke(); melde('week/current'); }).catch(() => {});
  }

  // ───────── Rückmeldung zum Training: nach dem Speichern Chad wecken und die Antwort abholen, sobald sie da ist ─────────
  let chatHolen = () => {}; // setzt der Chat: jede Rückmeldung zum Training steht auch dort
  let fbLauf = false, fbOhne = false; // fbOhne: Chad wurde nicht geweckt (Fahrt fehlt noch), dann lohnt das Warten nicht
  function nimmFb(fb) {
    const neu = Object.keys(fb || {}).filter(id => JSON.stringify(fb[id]) !== JSON.stringify(store['feedback/' + id]));
    if (!neu.length) return;
    neu.forEach(id => { store['feedback/' + id] = fb[id]; }); merke(); melde('feedback/x');
    if (neu.some(id => fb[id] && fb[id].reply)) chatHolen();
  }
  function fbWecken() {
    fbOhne = false;
    anfrage({ fn: 'feedbackWecken', args: [], schluessel: lies(K) }).then(ja => { fbOhne = !ja; fbWarte(); }, () => {});
  }
  function fbWarte() {
    const offen = Object.keys(store).some(p => p.startsWith('feedback/') && store[p] && !store[p].reply && Date.now() - store[p].at < 6e5);
    if (fbLauf || fbOhne || document.hidden || !offen) return;
    fbLauf = true;
    anfrage({ fn: 'feedbackWarten', args: [], schluessel: lies(K) }).then(fb => { nimmFb(fb); return 300; }, () => 5000).then(ms => { fbLauf = false; setTimeout(fbWarte, ms); });
  }

  // ───────── Fahrten: die Sekundenwerte bleiben im Gerät und werden nur neu geladen, wenn sich die Prüfsumme geändert hat ─────────
  let staende = {};
  const fahrtUrl = id => new URL('fahrt?' + id + '-' + encodeURIComponent(staende[id]), location.href).href;
  const fahrtFach = () => window.caches ? caches.open(FC).catch(() => null) : Promise.resolve(null);
  async function daten() {
    const d = await api('daten');
    staende = (d && d.staende) || {};
    const c = await fahrtFach(), da = Object.keys(staende).map(fahrtUrl);
    if (c) c.keys().then(ks => ks.forEach(k => { if (!da.includes(k.url)) c.delete(k); })).catch(() => {});
    return d;
  }
  async function fahrt(id) {
    const c = staende[id] ? await fahrtFach() : null, u = c && fahrtUrl(id), da = c && await c.match(u).catch(() => null);
    if (da) return da.json();
    const d = await api('fahrt', id);
    if (c && d) c.put(u, new Response(JSON.stringify(d))).catch(() => {});
    return d;
  }

  // ───────── Wetter: Open-Meteo im Format, das die Seite von AccuWeather kennt ─────────
  const ORTE = {}, WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const ACCU = c => c === 0 ? [1, 33] : c === 1 ? [2, 34] : c === 2 ? [3, 35] : c === 3 ? [7, 7] : c === 45 || c === 48 ? [11, 11]
    : c >= 51 && c <= 57 ? [12, 12] : c >= 61 && c <= 67 ? [18, 18] : (c >= 71 && c <= 77) || c === 85 || c === 86 ? [22, 22]
    : c >= 80 && c <= 82 ? [14, 39] : c >= 95 ? [15, 15] : [7, 7];
  const TEXT = c => c === 0 ? 'Klar' : c === 1 ? 'Überwiegend klar' : c === 2 ? 'Teilweise bewölkt' : c === 3 ? 'Bedeckt' : c === 45 || c === 48 ? 'Nebel'
    : c >= 51 && c <= 57 ? 'Nieselregen' : c >= 61 && c <= 67 ? 'Regen' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'Schnee'
    : c >= 80 && c <= 82 ? 'Regenschauer' : c >= 95 ? 'Gewitter' : 'Bewölkt';
  const icon = (c, tag) => ACCU(c)[tag ? 0 : 1];
  const grad = v => v == null ? '–' : Math.round(v) + '°';
  const mm = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' mm';
  const richtung = g => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(g / 45) % 8];
  const cache = {};
  function vorhersage(key) {
    const o = ORTE[key];
    if (!o) return Promise.reject({ code: 'tool_error', message: 'Unbekannter Ort.' });
    const c = cache[key];
    if (c && Date.now() - c.at < 60000) return c.p;
    const q = 'latitude=' + o.lat + '&longitude=' + o.lon + '&timezone=auto&forecast_days=10&wind_speed_unit=kmh'
      + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day'
      + '&hourly=temperature_2m,weather_code,precipitation,wind_direction_10m,wind_speed_10m,is_day'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max';
    const p = zaehle(fetch('https://api.open-meteo.com/v1/forecast?' + q, { credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(r => { if (!r.ok) throw 0; return r.json(); })
      .then(w => { if (key === '1') { window.__wetter = w; if (window.__fenster) window.__fenster(); schreib(RK, JSON.stringify(w.hourly.time.slice(0, 48).filter((t, i) => w.hourly.precipitation[i] >= .2))); if (laden) zeigeEnte(); } return w; })).catch(() => { delete cache[key]; throw { code: 'server_unavailable' }; });
    cache[key] = { at: Date.now(), p };
    return p;
  }
  function wetter(tool, qp) {
    if (tool === 'widgets-search-claude') {
      return fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=de&name=' + encodeURIComponent(qp.query), { credentials: 'omit', referrerPolicy: 'no-referrer' })
        .then(r => r.json()).then(j => {
          const r = (j.results || [])[0];
          if (!r) return { results: [] };
          const key = String(100 + Object.keys(ORTE).length); ORTE[key] = { name: r.name, lat: r.latitude, lon: r.longitude };
          return { results: [{ locationKey: key }] };
        }, () => { throw { code: 'server_unavailable' }; });
    }
    if (!/^widgets-(current|hourly|daily)-claude$/.test(tool)) return Promise.reject({ code: 'tool_error' });
    return vorhersage(String(qp.locationKey)).then(w => {
      const o = ORTE[qp.locationKey], cu = w.current, jetzt = cu.time, tag = jetzt.slice(0, 10);
      if (tool === 'widgets-current-claude') return {
        location: { localTime: jetzt.slice(11, 16), localIsoDate: jetzt, timeZoneName: w.timezone, info: { name: o.name, latitude: o.lat, longitude: o.lon } },
        currentConditions: { temperature: grad(cu.temperature_2m), realFeel: grad(cu.apparent_temperature), iconCode: icon(cu.weather_code, cu.is_day), phrase: TEXT(cu.weather_code),
          extended: { wind: richtung(cu.wind_direction_10m) + ' ' + Math.round(cu.wind_speed_10m) + ' km/h', gusts: Math.round(cu.wind_gusts_10m) + ' km/h' } },
      };
      if (tool === 'widgets-hourly-claude') {
        const h = w.hourly, i0 = Math.max(0, h.time.findIndex(t => t >= jetzt.slice(0, 13)));
        return { hourlyForecast: h.time.slice(i0 + 1, i0 + 13).map((t, k) => {
          const i = i0 + 1 + k, d = new Date(t);
          return { date: t, dayOfWeek: WD[d.getDay()], temperature: grad(h.temperature_2m[i]), icon: icon(h.weather_code[i], h.is_day[i]), phrase: TEXT(h.weather_code[i]),
            extended: { windDegrees: h.wind_direction_10m[i], windDirection: richtung(h.wind_direction_10m[i]), rainValue: h.precipitation[i], rain: mm(h.precipitation[i]) } };
        }) };
      }
      const d = w.daily;
      return { dailyForecast: d.time.map((t, i) => ({ date: t, dayOfWeek: WD[new Date(t + 'T12:00:00').getDay()], displayDate: t.slice(8, 10) + '.' + t.slice(5, 7) + '.',
        day: { icon: icon(d.weather_code[i], 1), phrase: TEXT(d.weather_code[i]), displayTemperature: grad(d.temperature_2m_max[i]),
          precip: (d.precipitation_probability_max[i] == null ? '–' : d.precipitation_probability_max[i] + ' %'), extended: { rainValue: d.precipitation_sum[i] || 0 } },
        night: { displayTemperature: grad(d.temperature_2m_min[i]), extended: { rainValue: 0 } } })).filter(x => x.date >= tag) };
    });
  }

  // ───────── Drive-Dateien des Sport-Scripts ─────────
  const b64 = o => { const u = new TextEncoder().encode(JSON.stringify(o)); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
  const mcp = {
    listTools: () => Promise.resolve({ servers: [{ server: 'AccuWeather', kind: 'connector', tools: [{}], authStatus: 'authenticated' }] }),
    callTool(server, tool, args) {
      if (/^AccuWeather/.test(server)) return wetter(tool, (args && args.queryParams) || {}).then(p => ({ payload: p }));
      if (server === 'Google Drive' && tool === 'search_files') return Promise.resolve({ payload: { files: [{ id: 'sport-daten', title: 'sport-daten.json' }] } });
      if (server === 'Google Drive' && tool === 'download_file_content') {
        const id = String((args || {}).fileId || '');
        return zaehle(id === 'sport-daten' ? daten() : fahrt(id)).then(d => { if (!d) throw { code: 'tool_error' }; return { payload: { content: b64(d) } }; });
      }
      return Promise.reject({ code: 'not_in_manifest' }); // Laptop-Server, Kalender und Mail gibt es in der Sport-App nicht
    },
  };
  window.claude = { use: name => new Promise(r => setTimeout(() => r(name === 'db' ? db : name === 'mcp' ? mcp : null), 0)) };

  // ───────── Coach Chad: Chat über das Google-Script; Chad antwortet als Cloud-Task, die App holt die Antwort ab ─────────
  function chatStart() {
    const $ = id => document.getElementById(id), box = $('chat'), liste = $('chatListe'), feld = $('chatFeld'), tab1 = $('tab1'), tab2 = $('tab2'), CK = 'sport.chat';
    const alt = json(CK) || {}, sprung = $('chatRunter');
    let nachr = alt.nachr || [], merk = alt.merk || [], offen = alt.offen || [], gelesen = alt.gelesen || 0, auf = false, uhr = 0, laeuft = false, bild = '', fehler = {}, zug = 0, ab = null, gleich = false, bereitAt = 0; // zug zählt eigene Änderungen: eine ältere Abfrage darf sie nicht überschreiben
    offen.forEach(n => { n.fehlt = true; }); // beim Schließen der App nicht mehr bestätigt: erneut senden ist gefahrlos, das Script erkennt die id
    const merkeChat = () => schreib(CK, JSON.stringify({ nachr: nachr.slice(-100), merk, offen, gelesen }));
    const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    const tagT = d => { const [j, m, t] = d.split('-').map(Number); return new Date(j, m - 1, t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }); };
    const beantwortet = () => new Set(nachr.flatMap(n => n.von !== 'chad' ? [] : n.fuer || nachr.slice(0, nachr.findIndex(x => x.id === n.auf) + 1).map(x => x.id)));
    // Chad arbeitet gerade: geweckt, noch ohne Antwort, und noch keine 10 Minuten her
    const wartet = () => { const b = beantwortet(); return nachr.some(n => n.von === 'ich' && !b.has(n.id) && n.geweckt && Date.now() - (n.geweckt === true ? n.at : n.geweckt) < 6e5); };
    const HAKEN = { uhr: ['wird gesendet', '<circle cx="8" cy="6" r="4.6"/><path d="M8 3.400V6l1.700 1"/>'], eins: ['gespeichert', '<path d="M4 6.500l2.800 2.800L12.500 3"/>'],
      zwei: ['bei Chad', '<path d="M1 6.500l2.800 2.800L9.500 3M7.200 8.700l.6.600L13.500 3"/>'], blau: ['von Chad beantwortet', '<path d="M1 6.500l2.800 2.800L9.500 3M7.200 8.700l.6.600L13.500 3"/>'] };
    const haken = a => '<svg class="haken ' + a + '" viewBox="0 0 15 12" role="img" aria-label="' + HAKEN[a][0] + '">' + HAKEN[a][1] + '</svg>';

    function vorschlag(n) {
      const v = n.vorschlag, zeile = a => a.typ === 'verschieben' ? ['Verschieben', a.alt, tagT(a.von) + ' → ' + tagT(a.datum)] : a.typ === 'neu' ? ['Neu', a.name, tagT(a.datum), a.beschreibung] : ['Ändern', a.name, tagT(a.von) + (a.alt !== a.name ? ', bisher: ' + a.alt : ''), a.beschreibung];
      return '<div class="vor"><p class="vort">Vorschlag für deinen Plan</p>' + v.aktionen.map(a => { const z = zeile(a);
        return '<div class="vorz"><span>' + z[0] + '</span><b>' + esc(z[1]) + '</b><em>' + esc(z[2]) + '</em>' + (z[3] ? '<details><summary>Ablauf</summary><pre>' + esc(z[3]) + '</pre></details>' : '') + '</div>'; }).join('')
        + (v.status ? '<p class="vors">' + (v.status === 'ja' ? 'Eingetragen in intervals.icu' : 'Nicht eingetragen') + '</p>'
          : '<div class="vork"><button type="button" data-v="nein" data-id="' + esc(n.id) + '">Nein</button><button type="button" class="ja" data-v="ja" data-id="' + esc(n.id) + '">Eintragen</button></div>' + (fehler[n.id] ? '<p class="vorf" role="alert">' + esc(fehler[n.id]) + '</p>' : '')) + '</div>';
    }
    // Zahl und Einheit nie durch einen Umbruch trennen
    const fest = s => esc(s).replace(/([\d×@≥≤<>]) (?=(?:[\d×%]|(?:W|min|h|s|g|km|l|bpm)(?![a-zäöüß])))/gi, '$1\u00a0');
    // Analyse-Karte zu einem Training. Runden zählen erst ab vier als Intervalle, sonst steht dort nur die Zeit in Zonen
    const nb = s => esc(s).replace(/ /g, '\u00a0'), runden = k => k.teile.length > 3;
    // Leistung als Balken in Zonenfarben, Puls als rote Linie darüber (eigene Skala, darum stehen seine Werte daran)
    function verlauf(k, B, H) {
      const viele = runden(k), breite = B - 48, u = H - 20, X = s => Math.min(s, k.sek) / k.sek * breite;
      const mitten = k.teile.map(x => X((x[0] + x[1]) / 2)), werte = viele && Math.min(99, ...mitten.slice(1).map((x, i) => x - mitten[i])) >= 28;
      const o = werte ? 38 : 20, ziel = k.ziel || k.grenze, top = Math.max(...k.w, ziel || 0, k.hi || 0) * 1.02 || 1, Y = v => u - v / top * (u - o);
      const text = (x, y, s, c, a) => '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="' + (c || '') + '" text-anchor="' + (a || 'middle') + '">' + nb(s) + '</text>';
      const linie = (y, c) => '<line class="' + c + '" x1="0" x2="' + breite + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>';
      let g = '';
      for (let v = 100; v < top; v += 100) if (!ziel || Math.abs(Y(v) - Y(ziel)) >= 15) g += linie(Y(v), 'kgl') + text(breite + 7, Y(v) + 4, String(v), '', 'start');
      if (k.lo && k.hi) g += '<rect class="kband" x="0" y="' + Y(k.hi).toFixed(1) + '" width="' + breite + '" height="' + (Y(k.lo) - Y(k.hi)).toFixed(1) + '"/>';
      k.w.forEach((v, i) => { if (!v) return; const a = X(i * k.breit), e = X((i + 1) * k.breit), l = Math.min(2, (e - a) * .18), b = Math.max(.6, e - a - l), r = Math.min(3, b / 2, u - Y(v)).toFixed(1);
        g += '<path class="kz' + k.zonen.filter(z => v >= z).length + '" d="M' + (a + l / 2).toFixed(1) + ' ' + u + 'V' + (Y(v) + +r).toFixed(1) + 'q0-' + r + ' ' + r + '-' + r + 'h' + Math.max(0, b - 2 * r).toFixed(1) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + u + 'z"/>'; });
      g += linie(u, 'kgl') + (ziel ? linie(Y(ziel), 'kzl') + text(breite + 7, Y(ziel) + 4, ziel + ' W', 'kw', 'start') : '');
      const puls = k.h.filter(Boolean), p0 = Math.min(...puls) - 10, p1 = Math.max(...puls) + 2, P = v => u - (v - p0) / (p1 - p0) * (u - o);
      const pkt = k.h.map((v, i) => v && [X((i + .5) * k.breit), P(v), v]).filter(Boolean);
      if (pkt.length > 1) {
        const weg = ' d="M' + pkt.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + '"/>', m = pkt.reduce((a, b) => b[2] > a[2] ? b : a);
        g += '<path class="kr0"' + weg + '<path class="kr"' + weg;
        if (!werte && k.pulsMax) g += '<circle cx="' + m[0].toFixed(1) + '" cy="' + m[1].toFixed(1) + '" r="3.5"/>' + text(Math.max(26, Math.min(breite - 26, m[0])), m[1] - 8, 'max ' + k.pulsMax, 'kpl');
      }
      if (werte) k.teile.forEach((x, i) => { g += text(mitten[i], 12, String(x[2]), 'kw') + (x[4] ? text(mitten[i], 28, String(x[4]), 'kpl') : ''); });
      const minuten = k.sek / 60, takt = [5, 10, 15, 20, 30, 60, 120].find(x => minuten / x <= breite / 48) || 240;
      for (let x = 0; x <= minuten; x += takt) g += text(X(x * 60), H - 4, x + (x ? '' : ' min'), '', x ? X(x * 60) > breite - 10 ? 'end' : 'middle' : 'start');
      return '<svg viewBox="0 0 ' + B + ' ' + H + '" role="img" aria-label="Leistung und Puls im Verlauf">' + g + '</svg>';
    }
    const tabelle = (kopf, zeilen, c) => '<table class="' + (c || '') + '"><thead><tr>' + kopf.map(x => '<th scope="col">' + x + '</th>').join('') + '</tr></thead><tbody>' + zeilen.map(z => '<tr>' + z.map(x => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    // Unter der Grafik: Intervalle und Zeit in Zonen, zum Wischen nebeneinander; ohne Intervalle nur die Zonen
    function werteblock(k) {
      const z = k.zonen, max = Math.max(1, ...k.zeit), namen = ['< ' + z[0], z[0] + '–' + (z[1] - 1), z[1] + '–' + (z[2] - 1), '≥ ' + z[2]];
      const zonen = '<div class="gz"><p>Zeit in Zonen</p>' + k.zeit.map((m, i) => '<div><span>' + nb(namen[i] + ' W') + '</span><i class="kz' + i + '" style="--p:' + Math.round(m / max * 100) + '%"></i><b>' + nb(m + ' min') + '</b></div>').join('') + '</div>';
      if (!runden(k)) return '<div class="gt ein"><div class="gp">' + zonen + '</div></div>';
      return '<div class="gt"><div class="gs" role="group" aria-label="Werte unter der Grafik"><button type="button" data-seite="0" aria-pressed="true">Intervalle</button><button type="button" data-seite="1" aria-pressed="false">Zeit in Zonen</button></div>'
        + '<div class="gp" tabindex="0" role="group" aria-label="Seitlich wischen">' + '<div class="gi">' + tabelle(['Nr.', 'Leistung', 'Ø Puls', 'max'], k.teile.map((x, i) => [i + 1, x[2] == null ? '–' : nb(x[2] + ' W'), x[3] ?? '–', x[4] ?? '–'])) + '</div>' + zonen + '</div></div>';
    }
    const wann = k => { const [j, m, t] = k.datum.split('-').map(Number); return esc(new Date(j, m - 1, t).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.,', '')); };
    function karte(k, id) {
      const dauer = s => s < 3570 ? Math.round(s / 60) + ' min' : Math.floor(Math.round(s / 60) / 60) + ':' + zwei(Math.round(s / 60) % 60) + ' h', komma = v => String(v).replace('.', ',');
      const paar = (a, b) => [a, b].filter(x => x != null).join(' / '), iv = k.art === 'intervalle', mw = k.morgen || [], r = k.regel;
      const kachel = [[dauer(k.dauer), 'Dauer' + (k.km ? ' · ' + komma(Math.round(k.km * 10) / 10) + ' km' : '')], [k.watt && paar(k.watt, k.np) + ' W', 'Ø / NP'], [k.puls && paar(k.puls, k.pulsMax), 'Puls Ø / max'], [k.kcal && k.kcal + ' kcal', 'Verbrannt'], [k.entkopplung != null && !iv && komma(k.entkopplung) + ' %', 'Entkopplung'], [k.last, 'Last'],
        [(k.kh || k.ml) && [k.kh && k.kh + ' g', k.ml && komma(Math.round(k.ml / 100) / 10) + ' l'].filter(Boolean).join(' · '), [k.kh && 'KH', k.ml && 'Trinken'].filter(Boolean).join(' · ')], [k.rpe && 'RPE ' + k.rpe, k.gefuehl ? 'Gefühl ' + k.gefuehl : 'Anstrengung']].filter(x => x[0]);
      return '<div class="ka"><p class="kat">' + wann(k) + ' · ' + fest(k.titel) + '</p>'
        + '<div class="kk">' + kachel.map(x => '<div><b>' + nb(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>').join('') + '</div>'
        + '<button type="button" class="kgr" data-gross="' + esc(id) + '" aria-label="Grafik im Vollbild ansehen">' + verlauf(k, 340, 200) + '</button>'
        + '<p class="kl">Balken: Leistung in Zonenfarben · Rote Linie: Puls' + (k.lo && k.hi ? ' · Band: ' + nb(k.lo + '–' + k.hi + ' W') : '') + '</p>' + werteblock(k)
        + (r ? tabelle([esc(r.name || 'Kriterium'), 'Grenze', 'Wert'], r.zeilen.map(x => [fest(x.was), fest(x.grenze), '<span class="' + (x.ok ? 'kja' : 'knein') + '">' + fest(x.wert) + ' <span aria-hidden="true">' + (x.ok ? '✓' : '✗') + '</span><span class="vh">' + (x.ok ? ' erfüllt' : ' nicht erfüllt') + '</span></span>']), 'kre') + (r.fazit ? '<p class="kf">→ ' + fest(r.fazit) + '</p>' : '') : '')
        + (mw[0] || mw[3] ? '<p class="kl">Morgenwerte: ' + [mw[0] && 'Ruhepuls ' + mw[0], mw[3] && 'HRV ' + mw[3], mw[1] && 'Schlaf ' + komma(Math.round(mw[1] * 10) / 10) + ' h'].filter(Boolean).map(nb).join(' · ') + '</p>' : '') + '</div>';
    }
    // Stichworte am Zeilenanfang der Kommentare hervorheben
    const kommentar = n => n.karte ? fest(n.text).replace(/^([^\s:&][^:\n]{1,28}:)(?= )/gm, '<b>$1</b>') : esc(n.text);
    function zeichne() {
      const b = beantwortet(), alle = nachr.concat(offen), heute = datum(new Date()), gestern = datum(new Date(Date.now() - 864e5)), w = wartet();
      let h = '', tagV = '', vonV = '';
      alle.forEach((n, i) => {
        const d = new Date(n.at), k = datum(d), ich = n.von !== 'chad', p = i >= nachr.length;
        if (k !== tagV) { h += '<p class="cht"><span>' + (k === heute ? 'Heute' : k === gestern ? 'Gestern' : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })) + '</span></p>'; tagV = k; vonV = ''; }
        h += '<div class="bl ' + (ich ? 'ich' : 'er') + (vonV === n.von ? '' : ' erst') + (n.karte ? ' mit' : '') + '"><span class="vh">' + (ich ? 'Du: ' : 'Chad: ') + '</span>' + (n.karte ? karte(n.karte, n.id) : '') + '<span class="tx">' + kommentar(n) + '</span>' + (n.vorschlag ? vorschlag(n) : '')
          + '<span class="zt">' + zwei(d.getHours()) + ':' + zwei(d.getMinutes()) + (ich ? haken(p ? 'uhr' : b.has(n.id) ? 'blau' : n.geweckt ? 'zwei' : 'eins') : '') + '</span></div>';
        if (p && n.fehlt) h += '<button type="button" class="nochmal" data-nochmal="' + esc(n.id) + '">Nicht gesendet. Nochmal versuchen</button>';
        vonV = n.von;
      });
      const letzte = nachr[nachr.length - 1];
      if (!alle.length) h = '<p class="chleer">Schreib Chad, was dich beschäftigt: dein Training, deine Woche, deine Beine.</p>';
      else if (w) h += '<div class="bl er erst punkte"><span class="vh">Chad schreibt</span><i></i><i></i><i></i></div>';
      else if (!offen.length && letzte && letzte.von === 'ich') h += '<p class="cht hin"><span>Chad antwortet spätestens in einer Stunde (7 bis 23 Uhr).</span></p>';
      $('chatStatus').textContent = w ? 'schreibt …' : 'Radsport-Coach';
      if (h !== bild) { // nur bei Änderung, damit aufgeklappte Abläufe offen bleiben
        const unten = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 90; bild = h; liste.innerHTML = h; if (unten) runter();
      }
      const neu = nachr.filter(n => n.von === 'chad' && n.at > gelesen).length;
      if (auf && neu && !document.hidden) { gelesen = Math.max(...nachr.map(n => n.von === 'chad' ? n.at : 0)); merkeChat(); }
      $('chatNeu').textContent = auf || !neu ? '' : neu; $('chatNeu').hidden = auf || !neu;
      tab2.setAttribute('aria-label', 'Coach Chad' + (auf || !neu ? '' : ', ' + neu + (neu === 1 ? ' neue Nachricht' : ' neue Nachrichten')));
    }
    const runter = () => { liste.scrollTop = liste.scrollHeight; };
    function zeichneMerk() {
      $('merkListe').innerHTML = merk.length ? '<ul>' + merk.map(m => '<li>' + esc(m.text) + '<em>seit ' + m.seit.split('-').reverse().join('.') + '</em></li>').join('') + '</ul>' : '<p>Noch leer. Chad notiert sich hier, was länger gilt.</p>';
    }
    function nimm(d) { nachr = d.nachrichten || []; merk = d.merk || []; zeichneMerk(); offen = offen.filter(o => !nachr.some(n => n.id === o.id)); gelesen = Math.max(gelesen, d.gelesen || 0); merkeChat(); zeichne();
      if (gelesen > (d.gelesen || 0)) anfrage({ fn: 'chatGelesen', args: [gelesen], schluessel: lies(K) }).catch(() => {}); } // gilt für alle Geräte; klappt es nicht, holt es der nächste Abruf nach
    // Abholen: solange Chad schreibt, hält das Script die Anfrage offen, bis die Antwort da ist; sonst jede Minute im offenen Chat; im Hintergrund gar nicht
    function plane(ms) { clearTimeout(uhr); if (document.hidden) return; const w = wartet(); if (w || auf) uhr = setTimeout(hole, w ? ms || 300 : 60000, w); }
    function hole(warte) {
      if (laeuft) return Promise.resolve(); laeuft = true;
      const z = zug, b = { fn: warte === true ? 'chatWarten' : 'chat', args: [], schluessel: lies(K) }; let ms = 0, sichern = false; ab = new AbortController();
      return (warte === true ? anfrage(b, ab) : zaehle(anfrage(b, ab))) // das lange Warten zählt nicht für den Ladebildschirm
        .then(d => { if (z === zug) { nimm(d); sichern = !!d.vorlaeufig; } }, () => { ms = 5000; })
        .then(() => { laeuft = false; if (sichern || gleich) { gleich = false; return hole(); } zeichne(); plane(ms); });
    }
    chatHolen = () => { if (laeuft) gleich = true; else hole(); };
    // Plan und Wissen bereitlegen lassen, solange noch getippt wird
    function vorbereiten() { if (!auf || document.hidden || Date.now() - bereitAt < 60000) return; bereitAt = Date.now(); anfrage({ fn: 'chatVorbereiten', args: [], schluessel: lies(K) }).catch(() => {}); }
    // Nicht Gesendetes geht von selbst raus, sobald wieder Netz da ist; Älteres nur auf Tippen, es könnte überholt sein
    function nachsenden() { offen.filter(n => n.fehlt && Date.now() - n.at < 432e5).reduce((p, n) => p.then(() => sendeNachricht(n)), Promise.resolve()); }
    function sendeNachricht(n) {
      n.fehlt = false; zug++; zeichne(); runter();
      return api('chatSenden', n.id, n.text).then(d => { zug++; nimm(d); }, e => { n.fehlt = true; merkeChat(); zeichne(); runter(); }).then(() => plane());
    }
    function absenden() {
      const text = feld.value.trim(); if (!text) return;
      const n = { id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), von: 'ich', text, at: Date.now() };
      offen.push(n); merkeChat(); feld.value = ''; hoehe(); sendeNachricht(n);
    }
    function hoehe() { feld.style.height = 'auto'; feld.style.height = Math.min(feld.scrollHeight, 132) + 'px'; $('chatSenden').disabled = !feld.value.trim(); }
    function zeige(an) {
      auf = an; box.hidden = !an; document.documentElement.classList.toggle('imchat', an);
      document.querySelectorAll('.kopf,#pg1').forEach(x => { x.inert = an; });
      tab1.setAttribute('aria-pressed', !an); tab2.setAttribute('aria-pressed', an);
      if (an) { hoehe(); zeichne(); runter(); hole(); vorbereiten(); } else { feld.blur(); plane(); }
    }
    tab1.addEventListener('click', () => { if (auf) zeige(false); });
    tab2.addEventListener('click', () => { if (auf) runter(); else zeige(true); });
    $('chatForm').addEventListener('submit', e => { e.preventDefault(); absenden(); feld.focus(); });
    // Der Tipp darf dem Textfeld den Fokus nicht nehmen: sonst klappt die Tastatur zu, der Knopf rutscht weg und das Senden geht ins Leere
    $('chatSenden').addEventListener('mousedown', e => e.preventDefault());
    feld.addEventListener('input', hoehe);
    feld.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer:coarse)').matches) { e.preventDefault(); absenden(); } });
    liste.addEventListener('scroll', () => { sprung.hidden = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 240; }, { passive: true });
    sprung.addEventListener('click', runter);
    liste.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.nochmal) { const n = offen.find(x => x.id === b.dataset.nochmal); if (n) sendeNachricht(n); return; }
      if (b.dataset.gross) { const n = nachr.find(x => x.id === b.dataset.gross); if (n) grossZeigen(n.karte); return; }
      if (!b.dataset.v) return;
      const id = b.dataset.id, ja = b.dataset.v === 'ja'; delete fehler[id];
      b.parentNode.querySelectorAll('button').forEach(x => { x.disabled = true; }); if (ja) b.textContent = 'Trage ein …';
      zug++;
      api('vorschlag', id, ja).then(l => { zug++; nimm(l); if (ja && window.__planNeu) window.__planNeu(); }, x => { fehler[id] = x.message || 'Das hat nicht geklappt.'; bild = ''; zeichne(); });
    });
    // Tastatur am Handy: der Chat füllt genau den sichtbaren Bereich, die Reiter machen solange Platz
    const vv = window.visualViewport, mass = () => { const u = liste.scrollHeight - liste.scrollTop - liste.clientHeight < 90; box.style.setProperty('--vh', vv.height + 'px'); box.style.setProperty('--vt', vv.offsetTop + 'px'); if (u) runter(); };
    if (vv) { vv.addEventListener('resize', mass); vv.addEventListener('scroll', mass); mass(); }
    const tippt = an => { if (matchMedia('(pointer:coarse)').matches) { document.documentElement.classList.toggle('tippt', an); runter(); } };
    feld.addEventListener('focus', () => { tippt(true); vorbereiten(); }); feld.addEventListener('blur', () => tippt(false));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(uhr); return; } bereitAt = 0; vorbereiten(); nachsenden();
      if (laeuft) { gleich = true; ab.abort(); } else hole(); }); // eine Anfrage von vor der Pause hängt oft: abbrechen und sofort neu fragen
    window.addEventListener('online', nachsenden);
    $('rf').addEventListener('click', hole);
    // Grafik im Vollbild: in echter Bildschirmgröße gezeichnet, beim Drehen des Handys noch einmal
    let gk = null; const voll = $('grafik'), flaeche = voll.querySelector('.gv');
    function grafik() {
      if (!voll.open) return;
      flaeche.innerHTML = verlauf(gk, flaeche.clientWidth, Math.max(120, flaeche.clientHeight));
      const b = voll.querySelector('[data-seite][aria-pressed="true"]'), p = voll.querySelector('.gp'); if (b) p.scrollLeft = b.dataset.seite * p.clientWidth; // gewählte Seite übersteht das Drehen
    }
    function grossZeigen(k) {
      gk = k; feld.blur(); voll.querySelector('h2').innerHTML = fest(k.titel) + '<small>' + wann(k) + '</small>';
      voll.querySelector('.gk').innerHTML = [[k.watt, 'W', 'Ø'], [k.np, 'W', 'NP'], [k.puls, '', 'Ø Puls'], [k.pulsMax, '', 'max'], [k.kcal, 'kcal', 'Verbrannt']].filter(x => x[0]).map(x => '<div><b>' + x[0] + (x[1] ? '<small>\u00a0' + x[1] + '</small>' : '') + '</b>' + x[2] + '</div>').join('');
      voll.querySelector('.gu').innerHTML = werteblock(k); voll.showModal(); grafik();
    }
    // Wischen und Tippen zwischen Intervallen und Zonen, in der Sprechblase wie im Vollbild
    document.addEventListener('scroll', e => { const p = e.target; if (!p.classList || !p.classList.contains('gp') || p.scrollWidth <= p.clientWidth + 1) return; const n = Math.round(p.scrollLeft / p.clientWidth); p.parentNode.classList.toggle('zwei', n === 1);
      p.parentNode.querySelectorAll('[data-seite]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.seite === n)); }, true);
    document.addEventListener('click', e => { const b = e.target.closest('[data-seite]'); if (!b) return; const p = b.closest('.gt').querySelector('.gp');
      p.scrollTo({ left: b.dataset.seite * p.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
    window.addEventListener('resize', grafik);
    voll.querySelector('.gx').addEventListener('click', () => voll.close());
    const zettel = $('merk');
    $('merkKnopf').addEventListener('click', () => { feld.blur(); zeichneMerk(); zettel.showModal(); });
    zettel.addEventListener('click', e => { if (e.target === zettel || e.target.closest('button')) zettel.close(); });
    zeichne(); hole(); nachsenden();
  }

  // ───────── Start: verbunden → Profil → Seite ─────────
  function starte(profil) {
    window.PROFIL = profil;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&display=swap'; document.head.appendChild(l); // erst hier: bei schlechtem Netz soll die Schrift den Start nicht aufhalten
    const o = profil.ort || {}; ORTE['1'] = { name: o.name || '', lat: o.lat, lon: o.lon };
    const s = document.createElement('script'); s.src = 'app.js?v=df755aa5ba'; s.onload = s.onerror = () => { bereit = true; pruefe(); }; document.body.appendChild(s);
    abgleich(); chatStart();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) abgleich(); }); // neue Antworten von Chad beim Zurückkehren in die App
  }
  function verbinden(hinweis) {
    fertig();
    const v = document.createElement('div');
    v.className = 'verbinden';
    v.innerHTML = '<form><h2>Sport verbinden</h2><p>Im Sport-Script die Funktion <b>neuesGeraet</b> ausführen und den Code hier eingeben.</p>'
      + '<input id="vbCode" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX" aria-label="Code">'
      + '<button type="submit" id="vbKnopf">Verbinden</button><p class="fehler" id="vbFehler" role="alert"></p></form>';
    document.body.appendChild(v);
    const feld = v.querySelector('#vbCode'), knopf = v.querySelector('#vbKnopf'), fehler = v.querySelector('#vbFehler');
    fehler.textContent = hinweis || '';
    feld.addEventListener('input', () => { const c = feld.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10); feld.value = c.length > 5 ? c.slice(0, 5) + '-' + c.slice(5) : c; });
    v.querySelector('form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const code = feld.value.replace(/[^A-Z0-9]/g, '');
      if (code.length !== 10) { fehler.textContent = 'Der Code hat 10 Zeichen.'; return; }
      knopf.disabled = true; knopf.textContent = 'Verbinde …'; fehler.textContent = '';
      try {
        const d = await sende({ fn: 'verbinden', code });
        schreib(K, d.schluessel);
        if (lies(K) !== d.schluessel) throw { message: 'Das Gerät kann den Zugang nicht speichern. Bitte nicht im privaten Modus öffnen.' };
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
        location.reload();
      } catch (e) { fehler.textContent = e.message || 'Das hat nicht geklappt.'; knopf.disabled = false; knopf.textContent = 'Verbinden'; }
    });
  }
  if (!lies(K)) verbinden();
  else {
    let alt = null; try { alt = JSON.parse(lies(PK)); } catch (e) { alt = null; }
    const neu = api('profil').then(p => { schreib(PK, JSON.stringify(p)); return p; });
    if (alt) { starte(alt); neu.catch(() => {}); } else neu.then(starte, e => verbinden(e.message || 'Keine Verbindung.'));
  }
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js');
})();
