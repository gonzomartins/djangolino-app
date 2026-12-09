// Djangolino im Browser: Anzeige und Bedienung. Die Verbindung (iroh) steckt in pkg/.
import init, { connect } from "./pkg/djangolino_web.js";

const WEB_VERSION = "2026.12.09d";

const K_CONTROL = 1, K_VIDEO = 2, K_AUDIO = 3, K_EVENT_CLIP = 7, K_DOG_PHOTO = 8, K_EVENT_SNAP = 9;
const K_PING = 11, K_SNAPSHOT = 12, K_REWIND = 13, K_VIDEO_ACK = 15, K_CLOSED = 255;
const RATE = 16000;
const de = !(navigator.language || "de").toLowerCase().startsWith("en");
const tr = (d, e) => (de ? d : e);
const $ = (id) => document.getElementById(id);
const STORE = "djangolino.stations";
const OLD_STORE = "djangolino.station";
const SEL = "djangolino.sel";
const enc = new TextEncoder(), dec = new TextDecoder();
const nowS = () => Math.floor(Date.now() / 1000);
const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); };
const clock = (sec) => new Date(sec * 1000).toLocaleTimeString(de ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit" });
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll */ } } };

function span(secs) {
  secs = Math.max(0, Math.round(secs));
  if (secs < 60) return tr(`${secs} s`, `${secs} s`);
  const m = Math.floor(secs / 60);
  if (m < 60) return tr(`${m} Min.`, `${m} min`);
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}

// ---------- Zugänge: jeder Link fügt eine Kamera hinzu (gleiche Kamera: Zugang erneuern) ----------
function loadAll() {
  let list = ls.get(STORE, []);
  if (!Array.isArray(list)) list = [];
  const old = ls.get(OLD_STORE, null);
  if (old && old.id && !list.some((x) => x.id === old.id)) list.push(old);
  try { localStorage.removeItem(OLD_STORE); } catch { /* egal */ }
  return list.filter((x) => x && x.id && x.t);
}
const saveAll = (list) => ls.set(STORE, list);

function readAccess() {
  const list = loadAll();
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("id") && h.get("t")) {
    // Ein Link kann mehrere Kameras enthalten: id/t/n/r, dann id2/t2/n2/r2 usw.
    for (let k = 1; k <= 8; k++) {
      const x = k === 1 ? "" : String(k);
      if (!h.get("id" + x) || !h.get("t" + x)) continue;
      const a = { id: h.get("id" + x), t: h.get("t" + x), n: h.get("n" + x) || "", r: h.get("r" + x) || "" };
      const i = list.findIndex((y) => y.id === a.id);
      if (i >= 0) list[i] = a; else list.push(a);
    }
    ls.set(SEL, h.get("id"));
    history.replaceState(null, "", location.pathname + location.search);
  }
  saveAll(list);
  return list;
}

// Weiterer Link im selben Tab geöffnet: neu laden, damit die Kamera dazukommt
window.addEventListener("hashchange", () => { if (location.hash.includes("id=")) location.reload(); });

// ---------- Hell / dunkel ----------
$("theme").onclick = () => {
  const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("djangolino.theme", t); } catch { /* egal */ }
  themeLabel();
};
function themeLabel() {
  const light = document.documentElement.dataset.theme === "light";
  $("theme").setAttribute("aria-label", light ? tr("Dunkles Design", "Dark design") : tr("Helles Design", "Light design"));
  $("theme").querySelector(".sun").style.display = light ? "none" : "";
  $("theme").querySelector(".moonicon").style.display = light ? "" : "none";
  document.querySelector('meta[name="theme-color"]').content = light ? "#F3F5F9" : "#04060B";
}
themeLabel();

// ---------- Start ----------
const all = readAccess();
if (!all.length) {
  $("welcome").hidden = false;
  $("wKicker").textContent = tr("Djangolino im Browser", "Djangolino in the browser");
  $("wTitle").textContent = tr("Schau zu Hause vorbei – auf jedem Bildschirm.", "Check in at home – on any screen.");
  $("wText").textContent = tr("Live-Bild, Verlauf und Sprechen direkt im Browser. Ende-zu-Ende verschlüsselt, ohne Konto und ohne Server dazwischen.", "Live view, history and talk-back right in the browser. End-to-end encrypted, no account and no server in between.");
  $("wS1").textContent = tr("Öffne Djangolino auf deinem Handy", "Open Djangolino on your phone");
  $("wS2").textContent = tr("Startseite → „Im Browser ansehen“", "Home screen → “Watch in browser”");
  $("wS3").textContent = tr("Link hier öffnen – dieser Browser merkt sich den Zugang", "Open the link here – this browser remembers the access");
} else {
  $("app").hidden = false;
  staticTexts();
  init().then(
    () => { all.forEach((a) => stations.push(new Station(a))); select(ls.get(SEL, all[0].id)); stations.forEach((s) => s.go()); },
    (e) => { showBanner(tr("Seite konnte nicht geladen werden: ", "Page failed to load: ") + e); }
  );
}

function staticTexts() {
  $("secureText").textContent = tr("Ende-zu-Ende verschlüsselt", "End-to-end encrypted");
  $("footText").textContent = tr("Direkt verbunden, ohne Server dazwischen", "Connected directly, no server in between");
  $("ver").textContent = "Web " + WEB_VERSION;
  $("lgCalm").textContent = tr("Ruhe", "Calm");
  $("lgMove").textContent = tr("Bewegung", "Motion");
  $("lgActive").textContent = tr("Geräusche", "Noises");
  $("lgBark").textContent = tr("Bellen", "Barking");
  $("sCalmL").textContent = tr("Ruhig seit", "Calm for");
  $("sBarkL").textContent = tr("Bellen", "Barking");
  $("sMoveL").textContent = tr("Bewegung", "Motion");
  $("evTitle").textContent = tr("Heute", "Today");
  $("filmTitle").textContent = tr("Tagesfilm", "Day film");
  $("filmSub").textContent = tr("Die letzten 24 Stunden im Zeitraffer", "The last 24 hours in time-lapse");
  $("filmBtn").textContent = tr("Abspielen", "Play");
  $("btnCalmText").textContent = tr("Beruhigen", "Calm");
  $("btnTalk").setAttribute("aria-label", tr("Gedrückt halten zum Sprechen", "Hold to talk"));
  $("btnFull").setAttribute("aria-label", tr("Vollbild", "Full screen"));
  $("pClose").textContent = tr("Schließen", "Close");
  $("forget").textContent = all.length > 1 ? tr("Diese Kamera hier entfernen", "Remove this camera here") : tr("Zugang auf diesem Gerät vergessen", "Forget access on this device");
  $("forget").onclick = () => {
    const s = cur();
    const many = stations.length > 1;
    const q = many
      ? tr(`„${s.title()}“ aus dieser Ansicht entfernen? Du brauchst danach einen neuen Link aus der App.`, `Remove “${s.title()}” from this view? You will need a new link from the app.`)
      : tr("Zugang vergessen? Du brauchst danach einen neuen Link aus der App.", "Forget access? You will need a new link from the app.");
    if (!confirm(q)) return;
    saveAll(loadAll().filter((x) => many && x.id !== s.a.id));
    location.reload();
  };
}

// ---------- Kameras ----------
const stations = [];
let selected = null;
const cur = () => selected;

function select(id) {
  const next = stations.find((s) => s.a.id === id) || stations[0];
  if (selected === next) return;
  const prev = selected;
  selected = next;
  ls.set(SEL, next.a.id);
  if (prev) { prev.setListen(false); prev.wantVideo(false); }
  next.wantVideo(true);
  renderTabs();
  render();
}

let tabsSig = "";
function renderTabs() {
  const nav = $("cams");
  // Nur neu zeichnen, wenn sich etwas ändert (sonst gehen Klicks verloren)
  const sig = stations.map((s) => s.title() + s.dotClass() + (s === selected)).join("|");
  if (sig === tabsSig) return;
  tabsSig = sig;
  nav.hidden = stations.length < 2;
  nav.setAttribute("aria-label", tr("Kameras", "Cameras"));
  nav.textContent = "";
  stations.forEach((s) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cam" + (s === selected ? " sel" : "");
    b.setAttribute("aria-pressed", s === selected ? "true" : "false");
    const d = document.createElement("span");
    d.className = "dot " + s.dotClass();
    b.append(d, document.createTextNode(s.title()));
    b.onclick = () => select(s.a.id);
    nav.append(b);
  });
}

// ---------- Ton: ein gemeinsamer AudioContext (erst nach einer Berührung erlaubt) ----------
let ac = null;
function audioCtx() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === "suspended") ac.resume();
  return ac;
}

class Station {
  constructor(a) {
    this.a = a;
    this.viewer = null;
    this.live = false;
    this.video = true;          // Wunsch: Live-Bild an
    this.shown = false;         // gerade ausgewählt
    this.status = null;
    this.dog = "";
    this.since = 0;             // Überwachung läuft seit
    this.lastVideo = 0; this.stillAt = 0; this.videoAsked = 0; this.lastRx = 0;
    this.gen = 0; this.retryIn = 2; this.rejected = false; this.stopped = false;
    this.imgUrl = null; this.photoUrl = null;
    this.events = (ls.get("djangolino.ev." + a.id, []) || []).filter((e) => e.start >= midnight());
    this.snaps = new Map();     // Ereignis → Bild-URL
    this.runs = [];             // Rückblick: [von, bis, Bits]
    this.segs = [];             // Rückblick-Abschnitte [von, bis]
    this.rewindAsked = 0;
    this.listen = false;
    this.nextPlay = 0;
    this.lastSeen = ls.get("djangolino.seen." + a.id, 0);
  }

  title() { return this.a.n || tr("Hunde-Handy", "Dog phone"); }
  dotClass() {
    if (!this.live) return this.rejected ? "bad" : "";
    const s = this.status;
    if (s && (s.sound >= 1 || s.noisy)) return "bark";
    return "ok";
  }
  can() { return !!(this.status && this.status.web >= 1); }

  send(m) { if (this.viewer) this.viewer.send(K_CONTROL, enc.encode(JSON.stringify(m))); }

  wantVideo(on) {
    this.shown = on;
    if (this.viewer && this.live && this.video) {
      this.send({ t: "SetVideo", on: on && !document.hidden });
      if (on) { this.videoAsked = Date.now(); this.send({ t: "TakeSnapshot" }); }
    }
  }

  setListen(on) {
    if (this.listen === on) return;
    this.listen = on;
    if (on) { audioCtx(); this.nextPlay = 0; }
    this.send({ t: "SetListen", on });
    if (this === selected) render();
  }

  saveEvents() {
    ls.set("djangolino.ev." + this.a.id, this.events.filter((e) => e.start >= midnight()).slice(0, 80));
  }

  addEvent(e) {
    if (["MonitoringStopped", "ConnectionLost", "Note"].includes(e.kind)) return;
    const i = this.events.findIndex((x) => x.id === e.id);
    if (i >= 0) this.events[i] = { ...this.events[i], ...e };
    else this.events.push(e);
    this.events.sort((x, y) => y.start - x.start);
    this.saveEvents();
  }

  onControl(m) {
    this.lastSeen = nowS();
    switch (m.t) {
      case "Welcome":
        this.live = true; this.stopped = false; this.rejected = false;
        this.dog = m.dog_name || "";
        this.since = m.since || 0;
        if (m.name && m.name !== this.a.n) {
          this.a.n = m.name;
          const list = loadAll();
          const i = list.findIndex((x) => x.id === this.a.id);
          if (i >= 0) { list[i].n = m.name; saveAll(list); }
        }
        if (this === selected) showBanner("");
        this.send({ t: "TakeSnapshot" });
        if (this.video && this.shown && !document.hidden) { this.send({ t: "SetVideo", on: true }); this.videoAsked = Date.now(); }
        if (this.listen) this.send({ t: "SetListen", on: true });
        renderTabs();
        break;
      case "Status":
        this.status = m;
        if (m.web >= 1 && !this.backlogAsked) {
          this.backlogAsked = true;
          this.send({ t: "Backlog", since: Math.max(midnight(), this.seenBefore - 60) });
        }
        if (m.rewind > 0 && Date.now() - this.rewindAsked > 5 * 60000) { this.rewindAsked = Date.now(); this.send({ t: "RewindList" }); }
        break;
      case "Rejected":
        this.live = false; this.rejected = true;
        if (this === selected) showBanner(tr("Zugang abgelehnt: ", "Access declined: ") + m.reason + tr(" Bitte einen neuen Link aus der App öffnen.", " Please open a new link from the app."));
        break;
      case "EventStart":
        this.addEvent({ id: m.id, kind: m.kind, start: m.start });
        if (m.kind !== "MonitoringStarted" && m.start > nowS() - 60 && this.shown && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(160);
        break;
      case "EventEnd":
        this.addEvent({ id: m.id, kind: m.kind, start: m.start, dur: m.duration_s });
        break;
      case "Calmed":
        this.addEvent({ id: "c" + nowS(), kind: "Calmed", start: nowS(), ok: m.ok });
        break;
      case "RewindIndex": {
        const t0 = midnight();
        this.segs = (m.segs || []).filter((s) => s.start + s.secs > t0).map((s) => [s.start, s.start + s.secs]);
        this.runs = (m.segs || []).flatMap((s) => s.runs || []).filter((r) => r[1] > t0);
        break;
      }
      case "Stopped":
        this.live = false; this.stopped = true;
        if (this === selected) showBanner(tr("Die Überwachung wurde am Hunde-Handy beendet.", "Monitoring was stopped on the dog phone."));
        break;
    }
    if (m.t !== "Status" || this === selected) schedule();
    if (m.t === "Status") renderTabs();
  }

  onFrame(kind, data, gen) {
    if (gen !== this.gen) return;
    this.lastRx = Date.now();
    switch (kind) {
      case K_CONTROL:
        try { this.onControl(JSON.parse(dec.decode(data))); } catch (e) { console.warn(e); }
        return;
      case K_VIDEO:
      case K_SNAPSHOT:
        if (kind === K_VIDEO) {
          this.lastVideo = Date.now();
          // Ankunft bestätigen: so schickt das Hunde-Handy nur so schnell, wie es ankommt
          if (this.viewer) this.viewer.send(K_VIDEO_ACK, new Uint8Array(0));
        } else this.stillAt = Date.now();
        // Ein spätes Standbild soll ein laufendes Live-Bild nicht ersetzen
        if (kind === K_VIDEO || Date.now() - this.lastVideo > 4000) {
          const url = URL.createObjectURL(new Blob([data], { type: "image/jpeg" }));
          const old = this.imgUrl;
          this.imgUrl = url;
          if (this === selected) { $("img").src = url; $("backdrop").src = url; }
          if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
        }
        if (this === selected) schedule();
        return;
      case K_AUDIO:
        if (this.listen && !talk.on) this.play(data);
        return;
      case K_DOG_PHOTO:
        if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
        this.photoUrl = URL.createObjectURL(new Blob([data], { type: "image/jpeg" }));
        if (this === selected) schedule();
        return;
      case K_EVENT_SNAP:
        if (data.length > 8) {
          const id = Number(new DataView(data.buffer, data.byteOffset).getBigUint64(0, true));
          if (!this.snaps.has(id)) this.snaps.set(id, URL.createObjectURL(new Blob([data.slice(8)], { type: "image/jpeg" })));
          if (this === selected) schedule();
        }
        return;
      case K_EVENT_CLIP:
        if (data.length > 8 && player.waiting === this) {
          const id = Number(new DataView(data.buffer, data.byteOffset).getBigUint64(0, true));
          if (player.want === id) player.open(data.slice(8), player.label);
        }
        return;
      case K_REWIND:
        if (data.length > 8 && player.waiting === this && player.want === "film") {
          player.open(data.slice(8), tr("Tagesfilm", "Day film"));
        }
        return;
      case K_CLOSED:
        this.live = false; this.viewer = null;
        renderTabs(); schedule();
        if (!this.rejected) this.retry();
        return;
    }
  }

  // Raumton (PCM 16 kHz) lückenlos hintereinander abspielen
  play(bytes) {
    const ctx = audioCtx();
    const n = bytes.length >> 1;
    if (!n) return;
    const dv = new DataView(bytes.buffer, bytes.byteOffset, n * 2);
    const buf = ctx.createBuffer(1, n, RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const t = ctx.currentTime;
    if (this.nextPlay < t + 0.04 || this.nextPlay > t + 0.8) this.nextPlay = t + 0.12;
    src.start(this.nextPlay);
    this.nextPlay += buf.duration;
  }

  retry() {
    clearInterval(this.pinger);
    clearInterval(this.pathTimer);
    this.connText = tr(`Getrennt – neuer Versuch in ${this.retryIn} s`, `Disconnected – retrying in ${this.retryIn} s`);
    this.connClass = "bad";
    if (this === selected) schedule();
    setTimeout(() => this.go(), this.retryIn * 1000);
    this.retryIn = Math.min(this.retryIn * 2, 30);
  }

  async go() {
    this.connText = tr("Verbinde …", "Connecting …");
    this.connClass = "warn";
    if (this === selected) schedule();
    try {
      const gen = ++this.gen;
      const v = await connect(this.a.id, this.a.r || null, (k, d) => this.onFrame(k, d, gen));
      this.viewer = v;
      this.retryIn = 2;
      // Kein Nachholen über „Resume“: ältere Hunde-Handys schicken dabei alle Clips mit und
      // verstopfen das Relay. Neuere fragen wir nach dem ersten Status gezielt („Backlog“).
      this.backlogAsked = false;
      this.seenBefore = this.lastSeen || 0;
      v.send(K_CONTROL, enc.encode(JSON.stringify({ t: "Resume", station: "", since: 0 })));
      v.send(K_CONTROL, enc.encode(JSON.stringify({ t: "Hello", name: tr("Browser", "Browser"), token: this.a.t, code: null, pair_request: false })));
      this.lastRx = Date.now();
      this.helloAt = Date.now();
      this.pinger = setInterval(() => {
        // Kommt 20 s lang gar nichts an, ist die Verbindung still abgerissen: neu verbinden
        // (länger, solange eine Aufnahme unterwegs ist: große Rahmen kommen am Stück)
        if (Date.now() - this.lastRx > (player.waiting === this ? 60000 : 20000)) {
          try { v.close(); } catch (e) { console.warn(e); }
          if (this.viewer === v) { this.gen++; this.viewer = null; this.live = false; renderTabs(); this.retry(); }
          return;
        }
        v.send(K_PING, new Uint8Array(0));
        ls.set("djangolino.seen." + this.a.id, this.lastSeen);
        // Kommt kein Live-Bild an, wenigstens das Standbild erneuern
        if (this.shown && this.live && this.video && Date.now() - this.lastVideo > 8000 && this.videoAsked && Date.now() - this.videoAsked > 8000) this.send({ t: "TakeSnapshot" });
        if (this === selected) schedule();
      }, 3000);
      const showPath = () => {
        const p = v.path();
        this.connText = this.live ? (p === "direct" ? tr("Direkt", "Direct") : tr("Über Relay", "Via relay")) : tr("Anmelden …", "Signing in …");
        this.connClass = this.live ? "ok" : "warn";
        if (this === selected) schedule();
      };
      showPath();
      this.pathTimer = setInterval(showPath, 2000);
    } catch (e) {
      console.warn(e);
      this.retry();
    }
  }
}

// Seite im Hintergrund: Video aus (spart Daten), beim Zurückkommen wieder an
document.addEventListener("visibilitychange", () => {
  const s = cur();
  if (!s || !s.viewer || !s.video || !s.live) return;
  s.send({ t: "SetVideo", on: !document.hidden });
  if (!document.hidden) s.videoAsked = Date.now();
});

// ---------- Bedienung ----------
$("btnLight").onclick = () => {
  const s = cur();
  const on = !(s.status && s.status.light_on);
  s.send({ t: "SetLight", on, level: 1.0 });
  if (s.status) s.status.light_on = on;
  toast(on ? tr("Licht am Hunde-Handy ist an", "Light on the dog phone is on") : tr("Licht aus", "Light off"));
  render();
};
$("btnVideo").onclick = () => {
  const s = cur();
  s.video = !s.video;
  s.send({ t: "SetVideo", on: s.video && !document.hidden });
  if (s.video) s.videoAsked = Date.now(); else s.send({ t: "TakeSnapshot" });
  render();
};
$("btnCalm").onclick = () => {
  cur().send({ t: "PlayCalm" });
  toast(tr("Beruhigungsgeräusch läuft auf dem Hunde-Handy", "Calming sound is playing on the dog phone"));
};
$("btnListen").onclick = () => { const s = cur(); s.setListen(!s.listen); };
$("btnFull").onclick = () => {
  const el = $("stage");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
};
$("stage").ondblclick = (e) => { if (!e.target.closest(".dock")) $("btnFull").onclick(); };

// Sprechen: gedrückt halten, Mikrofon als PCM 16 kHz an das Hunde-Handy
const talk = { on: false, pressed: false, stream: null, src: null, proc: null, st: null };
async function talkStart(e) {
  e.preventDefault();
  const s = cur();
  if (!s.can() || !s.live || talk.on) return;
  talk.pressed = true;
  try {
    const ctx = audioCtx();
    if (!talk.stream) {
      talk.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      // Freigabe-Dialog: wer losgelassen hat, spricht beim nächsten Druck
      if (!talk.pressed) { toast(tr("Mikrofon bereit – jetzt gedrückt halten und sprechen", "Microphone ready – now hold and talk")); return; }
    }
    talk.on = true; talk.st = s;
    s.send({ t: "TalkStart" });
    talk.src = ctx.createMediaStreamSource(talk.stream);
    talk.proc = ctx.createScriptProcessor(2048, 1, 1);
    const ratio = ctx.sampleRate / RATE;
    talk.proc.onaudioprocess = (ev) => {
      if (!talk.on) return;
      const inp = ev.inputBuffer.getChannelData(0);
      const n = Math.floor(inp.length / ratio);
      const out = new Int16Array(n);
      for (let i = 0; i < n; i++) {
        // Mittelwert über das Fenster (einfacher Tiefpass beim Verkleinern)
        const a = Math.floor(i * ratio), b = Math.min(inp.length, Math.floor((i + 1) * ratio));
        let sum = 0;
        for (let j = a; j < b; j++) sum += inp[j];
        const v = Math.max(-1, Math.min(1, sum / Math.max(1, b - a)));
        out[i] = v * 32767;
      }
      if (talk.st && talk.st.viewer) talk.st.viewer.send(K_AUDIO, new Uint8Array(out.buffer));
    };
    talk.src.connect(talk.proc);
    talk.proc.connect(ctx.destination);
    render();
  } catch (err) {
    console.warn(err);
    talk.pressed = false;
    toast(tr("Kein Zugriff auf das Mikrofon. Bitte im Browser erlauben.", "No access to the microphone. Please allow it in the browser."), true);
  }
}
function talkEnd() {
  talk.pressed = false;
  if (!talk.on) return;
  talk.on = false;
  try { talk.src.disconnect(); talk.proc.disconnect(); } catch { /* egal */ }
  if (talk.st) talk.st.send({ t: "TalkEnd" });
  // Mikrofon freigeben (Anzeige im Browser geht aus)
  if (talk.stream) { talk.stream.getTracks().forEach((t) => t.stop()); talk.stream = null; }
  talk.st = null;
  render();
}
$("btnTalk").addEventListener("pointerdown", talkStart);
["pointerup", "pointercancel", "pointerleave"].forEach((ev) => $("btnTalk").addEventListener(ev, talkEnd));
$("btnTalk").addEventListener("contextmenu", (e) => e.preventDefault());
$("btnTalk").addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) talkStart(e); });
$("btnTalk").addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") talkEnd(); });

// ---------- Wiedergabe von Clips und Tagesfilm ----------
const player = {
  waiting: null, want: null, label: "", urls: [], timer: 0,
  request(s, want, label) {
    this.waiting = s; this.want = want; this.label = label;
    clearTimeout(this.giveUp);
    this.giveUp = setTimeout(() => {
      if (this.waiting) { this.waiting = null; toast(want === "film" ? tr("Tagesfilm kam nicht an", "Day film did not arrive") : tr("Die Aufnahme ist auf dem Hunde-Handy nicht mehr da", "The recording is no longer on the dog phone"), true); }
    }, want === "film" ? 90000 : 15000);
  },
  open(bytes, label) {
    this.waiting = null;
    clearTimeout(this.giveUp);
    const frames = decodeClip(bytes);
    if (!frames.length) { toast(tr("Aufnahme lässt sich nicht abspielen", "Recording cannot be played"), true); return; }
    this.close(true);
    this.urls = frames.map((f) => [f[0], URL.createObjectURL(new Blob([f[1]], { type: "image/jpeg" }))]);
    $("pTitle").textContent = label;
    const d = $("player");
    if (!d.open) d.showModal();
    const total = Math.max(1, this.urls[this.urls.length - 1][0]);
    const t0 = performance.now();
    let i = -1;
    const step = () => {
      const t = performance.now() - t0;
      let k = i;
      while (k + 1 < this.urls.length && this.urls[k + 1][0] <= t) k++;
      if (k !== i && k >= 0) { i = k; $("pImg").src = this.urls[k][1]; }
      $("pProg").style.width = Math.min(100, (t / total) * 100) + "%";
      if (t < total + 400) this.timer = requestAnimationFrame(step);
    };
    this.timer = requestAnimationFrame(step);
  },
  close(keepOpen) {
    cancelAnimationFrame(this.timer);
    this.urls.forEach((u) => URL.revokeObjectURL(u[1]));
    this.urls = [];
    if (!keepOpen && $("player").open) $("player").close();
  },
};
$("pClose").onclick = () => player.close();
$("player").addEventListener("close", () => player.close(true));
$("player").addEventListener("click", (e) => { if (e.target === $("player")) player.close(); });

function decodeClip(b) {
  const magic = "DJCLIP1\n";
  if (b.length < 16 || dec.decode(b.slice(0, 8)) !== magic) return [];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = dv.getUint32(12, true);
  const out = [];
  let i = 16;
  for (let k = 0; k < n && i + 8 <= b.length; k++) {
    const t = dv.getUint32(i, true), len = dv.getUint32(i + 4, true);
    if (i + 8 + len > b.length) break;
    out.push([t, b.slice(i + 8, i + 8 + len)]);
    i += 8 + len;
  }
  return out;
}

$("filmBtn").onclick = $("filmThumb").onclick = () => {
  const s = cur();
  if (!s.live) return;
  s.send({ t: "DayFilm" });
  player.request(s, "film", tr("Tagesfilm", "Day film"));
  toast(tr("Tagesfilm wird auf dem Hunde-Handy erstellt …", "Day film is being made on the dog phone …"));
};

// ---------- Anzeige ----------
let toastTimer = 0;
function toast(text, bad) {
  const t = $("toast");
  t.textContent = text;
  t.className = "toast" + (bad ? " bad" : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
function showBanner(text) { $("banner").textContent = text; $("banner").hidden = !text; }

let queued = false;
function schedule() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } }

const KIND = {
  Barking: [() => tr("Bellen", "Barking"), "bark"],
  Whining: [() => tr("Winseln", "Whining"), "warn"],
  Howling: [() => tr("Heulen", "Howling"), "warn"],
  Noise: [() => tr("Geräusch", "Noise"), "warn"],
  Motion: [() => tr("Bewegung", "Motion"), ""],
  Calmed: [() => tr("Automatisch beruhigt", "Calmed automatically"), "ok"],
  MonitoringStarted: [() => tr("Überwachung gestartet", "Monitoring started"), "ok"],
};
const COLOR = { bark: "var(--bark)", warn: "var(--warn)", ok: "var(--ok)", "": "var(--acc)" };

let showAll = false;
$("evMore").onclick = () => { showAll = !showAll; render(); };

function stateOf(s) {
  const st = s.status;
  const d = s.dog || tr("Dein Hund", "Your dog");
  if (!st) return [tr("Noch keine Daten", "No data yet"), "", ""];
  switch (st.sound) {
    case 1: return [tr(`${d} bellt`, `${d} is barking`), "bark", tr("Bellt gerade", "Barking now")];
    case 2: return [tr(`${d} winselt`, `${d} is whining`), "warn", tr("Unruhig", "Restless")];
    case 3: return [tr(`${d} heult`, `${d} is howling`), "warn", tr("Unruhig", "Restless")];
  }
  if (st.noisy) return [tr(`${d} macht Geräusche`, `${d} is making noise`), "warn", tr("Unruhig", "Restless")];
  if (st.motion) return [tr(`${d} bewegt sich`, `${d} is moving`), "ok", tr("Alles in Ordnung", "All good")];
  return [tr(`${d} ist ruhig`, `${d} is calm`), "ok", tr("Alles in Ordnung", "All good")];
}

function lastActivity(s) {
  const st = s.status || {};
  const ev = s.events.find((e) => !["MonitoringStarted", "Calmed"].includes(e.kind));
  const evEnd = ev ? ev.start + (ev.dur || 0) : 0;
  return Math.max(st.last_noise || 0, st.last_motion || 0, evEnd, 0);
}

// Ohne Foto vom Hunde-Handy: das gezeichnete Django-Gesicht wie in der App
const FACE = new URL("django_face.webp", location.href).href;
function setOrb(imgEl, url, face = true) {
  const src = url || (face ? FACE : "");
  imgEl.hidden = !src;
  imgEl.classList.toggle("face", !url);
  if (src && imgEl.src !== src) imgEl.src = src;
}

function render() {
  const s = cur();
  if (!s) return;
  const now = Date.now();
  const st = s.status || {};
  const can = s.can() && s.live;

  // Hund
  $("dogchip").hidden = !s.dog;
  $("dogchipName").textContent = s.dog;
  $("dogchipMoon").hidden = true;
  setOrb($("dogchipImg"), s.photoUrl);
  setOrb($("bigOrbImg"), s.photoUrl);
  setOrb($("smallOrbImg"), s.photoUrl);

  // Live-Bild
  const liveNow = s.video && now - s.lastVideo < 4000;
  const hasImg = !!s.imgUrl;
  if (hasImg && $("img").src !== s.imgUrl) { $("img").src = s.imgUrl; $("backdrop").src = s.imgUrl; }
  // Handy: Bühne im Seitenverhältnis des Kamerabilds, damit nichts abgeschnitten wird
  const im = $("img");
  if (im.naturalWidth && im.naturalHeight) {
    const ar = Math.min(16 / 9, Math.max(3 / 4, im.naturalWidth / im.naturalHeight)).toFixed(3);
    if ($("stage").style.getPropertyValue("--ar") !== ar) $("stage").style.setProperty("--ar", ar);
  }
  $("img").alt = tr(`Bild aus ${s.title()}`, `Picture from ${s.title()}`);
  $("img").style.opacity = liveNow || !s.video ? "1" : "0.7";
  $("img").style.filter = st.light_on ? "brightness(1.06)" : "";
  const stage = $("stage");
  stage.classList.toggle("noimg", !hasImg);
  stage.classList.toggle("bark", st.sound >= 1 || !!st.noisy);
  // Verbunden, aber nach 15 s noch keine Antwort: Djangolino läuft dort wohl nicht als Hunde-Handy
  const silent = !s.live && !s.stopped && s.viewer && s.helloAt && Date.now() - s.helloAt > 15000;
  if (silent) { $("orbTitle").textContent = tr("Hunde-Handy antwortet nicht", "Dog phone isn't answering"); $("orbSub").textContent = tr(`Ist Djangolino auf „${s.title()}“ geöffnet und passt auf?`, `Is Djangolino open and watching on “${s.title()}”?`); }
  else if (!s.live) { $("orbTitle").textContent = s.stopped ? tr("Überwachung beendet", "Monitoring stopped") : tr("Verbinde mit dem Hunde-Handy", "Connecting to the dog phone"); $("orbSub").textContent = s.stopped ? tr("Starte sie am Hunde-Handy neu", "Restart it on the dog phone") : tr("Ende-zu-Ende verschlüsselt", "End-to-end encrypted"); }
  else if (st.saver) { $("orbTitle").textContent = tr("Sparsamer Wächter", "Power saver"); $("orbSub").textContent = tr("Bild kommt, sobald sich etwas regt", "Picture comes as soon as something moves"); }
  else { $("orbTitle").textContent = tr("Bild kommt gleich …", "Picture coming …"); $("orbSub").textContent = s.title(); }
  const b = $("badge");
  b.hidden = !s.live || !hasImg;
  if (liveNow) { b.className = "pill badge live"; $("badgeText").textContent = "LIVE"; }
  else if (s.stillAt) { b.className = "pill badge"; $("badgeText").textContent = tr("STANDBILD ", "STILL ") + new Date(s.stillAt).toLocaleTimeString(de ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit" }); }
  $("when").textContent = s.title() + " · " + new Date().toLocaleString(de ? "de-DE" : "en-GB", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  $("connText").textContent = s.connText || "";
  $("connDot").className = "dot " + (s.connClass || "");
  const bat = $("battery");
  bat.hidden = st.battery == null || !s.live;
  if (st.battery != null) bat.textContent = tr("Akku ", "Battery ") + st.battery + " %" + (st.charging ? " ⚡" : "");
  let msg = "";
  if (s.live && s.video && hasImg && !liveNow && s.videoAsked && now - s.videoAsked > 8000) msg = tr("Das Live-Video kommt gerade nicht durch. Das Bild wird alle paar Sekunden erneuert.", "Live video is not getting through right now. The picture refreshes every few seconds.");
  $("msg").hidden = !msg;
  $("msg").textContent = msg;

  // Knöpfe
  $("btnLight").disabled = $("btnVideo").disabled = !s.live;
  $("btnLight").classList.toggle("on", !!st.light_on);
  $("btnLight").setAttribute("aria-pressed", st.light_on ? "true" : "false");
  $("btnLightText").textContent = tr("Licht", "Light");
  $("btnVideo").classList.toggle("on", s.video);
  $("btnVideo").classList.toggle("blue", s.video);
  $("btnVideo").setAttribute("aria-pressed", s.video ? "true" : "false");
  $("btnVideoText").textContent = tr("Video", "Video");
  ["btnCalm", "btnTalk", "btnListen"].forEach((id) => { $(id).hidden = !s.can(); $(id).disabled = !can; });
  $("btnListen").classList.toggle("on", s.listen);
  $("btnListen").classList.toggle("blue", s.listen);
  $("btnListen").setAttribute("aria-pressed", s.listen ? "true" : "false");
  $("btnListenText").textContent = tr("Zuhören", "Listen");
  $("btnTalk").classList.toggle("on", talk.on);
  $("talking").hidden = !talk.on;
  $("talkingText").textContent = tr(`${s.dog || "Dein Hund"} hört dich jetzt`, `${s.dog || "Your dog"} can hear you now`);

  // Zustand
  const [text, cls, kick] = stateOf(s);
  $("stateText").textContent = s.live ? text : tr("Nicht verbunden", "Not connected");
  $("kickerText").textContent = s.live ? kick : (s.connText || "");
  $("kickerDot").className = "dot " + (s.live ? cls : (s.connClass || ""));
  $("kicker").style.color = s.live ? COLOR[cls] || "var(--sub)" : "var(--sub)";
  $("stateCard").classList.toggle("bark", s.live && (st.sound >= 1 || !!st.noisy));
  const last = lastActivity(s);
  const calmFor = last ? nowS() - last : (s.since ? nowS() - s.since : 0);
  const facts = [];
  if (s.live && cls === "ok" && calmFor > 60) facts.push(tr(`seit ${span(calmFor)} am Stück ruhig`, `calm for ${span(calmFor)}`));
  if (st.door_since) facts.push(tr(`wartet seit ${clock(st.door_since)} an der Tür`, `waiting at the door since ${clock(st.door_since)}`));
  if (st.saver) facts.push(tr("Sparsamer Wächter aktiv", "Power saver on"));
  if (st.camera_ok === false) facts.push(tr("Kamera aus", "Camera off"));
  $("facts").textContent = facts.join(" · ");
  const today = s.events.filter((e) => e.start >= midnight());
  const barks = today.filter((e) => e.kind === "Barking").length;
  const whines = today.filter((e) => e.kind === "Whining" || e.kind === "Howling").length;
  const moves = today.filter((e) => e.kind === "Motion").length;
  $("sCalm").textContent = s.live && calmFor ? span(calmFor) : "–";
  $("sBark").textContent = s.live || today.length ? String(barks) : "–";
  $("sMove").textContent = s.live || today.length ? (moves < 3 ? tr("gering", "low") : moves < 10 ? tr("mittel", "medium") : tr("viel", "high")) : "–";

  // Tagesband
  $("dayTitle").textContent = barks === 0 && whines === 0 ? tr("Ein ruhiger Tag", "A calm day") : barks + whines <= 3 ? tr("Ein ziemlich ruhiger Tag", "A fairly calm day") : tr("Ein unruhiger Tag", "A restless day");
  const parts = [];
  if (barks) parts.push(tr(`${barks}× Bellen`, `${barks}× barking`));
  if (whines) parts.push(tr(`${whines}× Winseln`, `${whines}× whining`));
  if (moves) parts.push(moves === 1 ? tr("1 Bewegung", "1 movement") : tr(`${moves} Bewegungen`, `${moves} movements`));
  $("daySub").textContent = parts.length ? parts.join(" · ") : tr("Noch nichts los heute", "Nothing going on today");
  const bandSig = [s.a.id, Math.floor(nowS() / 300), today.map((e) => e.id + ":" + (e.dur || 0)).join(","), s.runs.length, s.segs.length, s.since].join("|");
  if (bandSig !== render.bandSig) { render.bandSig = bandSig; renderBand(s, today); }

  // Tagesfilm
  $("filmCard").hidden = !(st.rewind > 0);
  $("filmBtn").disabled = !s.live;
  setOrb($("filmImg"), s.imgUrl, false);

  // Ereignisse
  const ul = $("events");
  const list = today.filter((e) => KIND[e.kind]);
  const evSig = [s.a.id, s.can(), s.live, showAll, de, list.map((e) => e.id + ":" + (e.dur || 0) + ":" + s.snaps.has(e.id)).join(",")].join("|");
  if (evSig === render.evSig) return;
  render.evSig = evSig;
  ul.textContent = "";
  if (!list.length) {
    const li = document.createElement("li");
    li.className = "none";
    li.textContent = s.live ? tr("Heute noch nichts – alles ruhig.", "Nothing yet today – all calm.") : tr("Noch keine Ereignisse", "No events yet");
    ul.append(li);
  }
  list.slice(0, showAll ? 60 : 6).forEach((e) => ul.append(eventRow(s, e)));
  $("evMore").hidden = list.length <= 6;
  $("evMore").textContent = showAll ? tr("Weniger", "Less") : tr(`Alle ${list.length}`, `All ${list.length}`);
}

function eventRow(s, e) {
  const [label, cls] = KIND[e.kind];
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ev";
  const clipable = s.can() && typeof e.id === "number" && !["MonitoringStarted", "Calmed"].includes(e.kind);
  btn.disabled = !clipable;
  btn.style.opacity = "1";
  const t = document.createElement("time");
  t.textContent = clock(e.start);
  const d = document.createElement("span");
  d.className = "dot";
  d.style.background = COLOR[cls];
  d.style.color = COLOR[cls];
  const body = document.createElement("span");
  body.className = "t";
  const bb = document.createElement("b");
  bb.textContent = label();
  const sub = document.createElement("span");
  const subs = [];
  if (e.dur) subs.push(span(e.dur));
  if (e.kind === "Calmed") subs.push(e.ok ? tr("danach ruhig", "calm afterwards") : tr("ohne Erfolg", "without success"));
  sub.textContent = subs.join(" · ");
  body.append(bb, sub);
  btn.append(t, d, body);
  const snap = s.snaps.get(e.id);
  if (snap || clipable) {
    const pic = document.createElement("span");
    pic.className = "pic";
    if (snap) { const im = document.createElement("img"); im.src = snap; im.alt = ""; pic.append(im); }
    if (clipable) pic.insertAdjacentHTML("beforeend", '<svg width="12" height="12" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>');
    btn.append(pic);
  }
  if (clipable) {
    btn.setAttribute("aria-label", `${label()} ${clock(e.start)} – ${tr("Aufnahme abspielen", "play recording")}`);
    btn.onclick = () => {
      s.send({ t: "GetClip", id: e.id });
      player.request(s, e.id, `${label()} · ${clock(e.start)}`);
      toast(tr("Aufnahme wird geladen …", "Loading recording …"));
    };
  }
  li.append(btn);
  return li;
}

function renderBand(s, today) {
  const band = $("band");
  const line = $("nowLine");
  band.textContent = "";
  const t0 = midnight(), now = nowS();
  const covered = (a, b) => (s.since && b > s.since) || s.segs.some((g) => g[0] < b && g[1] > a);
  for (let i = 0; i < 48; i++) {
    const a = t0 + i * 1800, b = a + 1800;
    const cell = document.createElement("div");
    let col = "var(--future)", h = 16, tip = clock(a);
    if (a <= now) {
      const evs = today.filter((e) => e.start < b && e.start + (e.dur || 0) >= a);
      const runBits = s.runs.filter((r) => r[0] < b && r[1] > a).reduce((x, r) => x | r[2], 0);
      if (evs.some((e) => e.kind === "Barking")) { col = "var(--bark)"; h = 100; tip += " · " + tr("Bellen", "Barking"); }
      else if (evs.some((e) => ["Noise", "Whining", "Howling"].includes(e.kind)) || runBits & 2) { col = "var(--warn)"; h = 70; tip += " · " + tr("Geräusche", "Noises"); }
      else if (evs.some((e) => e.kind === "Motion") || runBits & 1) { col = "var(--move)"; h = 52; tip += " · " + tr("Bewegung", "Motion"); }
      else if (covered(a, b)) { col = "var(--ruhe)"; h = 30 + ((i * 37) % 22); tip += " · " + tr("Ruhe", "Calm"); }
      else { h = 12; tip += " · " + tr("keine Daten", "no data"); }
    }
    cell.style.background = col;
    cell.style.height = h + "%";
    cell.title = tip;
    band.append(cell);
  }
  line.style.left = Math.min(100, ((now - t0) / 86400) * 100) + "%";
  band.append(line);
  band.setAttribute("aria-label", tr("Heute in halben Stunden", "Today in half hours"));
}

// Uhrzeit und „ruhig seit“ laufen weiter
setInterval(() => schedule(), 30000);

// Neues Kamerabild geladen: Bühne an sein Seitenverhältnis anpassen
$("img").addEventListener("load", () => schedule());
