// Djangolino im Browser: Anzeige und Bedienung. Die Verbindung (iroh) steckt in pkg/.
import init, { connect } from "./pkg/djangolino_web.js";

const WEB_VERSION = "2026-12-08 aura";

const K_CONTROL = 1, K_VIDEO = 2, K_PING = 11, K_SNAPSHOT = 12, K_VIDEO_ACK = 15, K_CLOSED = 255;
const de = !(navigator.language || "de").toLowerCase().startsWith("en");
const tr = (d, e) => (de ? d : e);
const $ = (id) => document.getElementById(id);
const STORE = "djangolino.stations";
const OLD_STORE = "djangolino.station";

// ---------- Zugänge: jeder Link fügt eine Kamera hinzu (gleiche Kamera: Zugang erneuern) ----------
function loadAll() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(STORE) || "[]"); } catch { list = []; }
  if (!Array.isArray(list)) list = [];
  // Ältere Seite hat nur eine Kamera gespeichert
  try {
    const old = JSON.parse(localStorage.getItem(OLD_STORE) || "null");
    if (old && old.id && !list.some((x) => x.id === old.id)) list.push(old);
  } catch { /* egal */ }
  localStorage.removeItem(OLD_STORE);
  return list.filter((x) => x && x.id && x.t);
}
const saveAll = (list) => localStorage.setItem(STORE, JSON.stringify(list));

function readAccess() {
  const list = loadAll();
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("id") && h.get("t")) {
    const a = { id: h.get("id"), t: h.get("t"), n: h.get("n") || "", r: h.get("r") || "" };
    const i = list.findIndex((x) => x.id === a.id);
    if (i >= 0) list[i] = a;
    else list.push(a);
    history.replaceState(null, "", location.pathname + location.search);
  }
  saveAll(list);
  return list;
}

const all = readAccess();
if (!all.length) {
  $("empty").hidden = false;
  $("emptyText").textContent = tr(
    "Öffne den Link aus der App: Startseite → „Im Browser ansehen“. Danach merkt sich dieser Browser den Zugang. Für weitere Kameras einfach deren Link im selben Browser öffnen.",
    "Open the link from the app: home screen → “Watch in browser”. This browser then remembers the access. For more cameras, open their link in the same browser."
  );
} else {
  document.body.classList.toggle("multi", all.length > 1);
  $("foot").hidden = false;
  $("ver").textContent = "Web " + WEB_VERSION;
  $("back").textContent = tr("← Alle Kameras", "← All cameras");
  $("back").onclick = () => focusOn(null);
  $("footText").textContent = tr("Ende-zu-Ende verschlüsselt", "End-to-end encrypted");
  $("forget").textContent = all.length > 1 ? tr("Alle Zugänge auf diesem Gerät vergessen", "Forget all access on this device") : tr("Zugang auf diesem Gerät vergessen", "Forget access on this device");
  $("forget").onclick = () => {
    if (confirm(tr("Zugang vergessen? Du brauchst danach einen neuen Link aus der App.", "Forget access? You will need a new link from the app."))) {
      localStorage.removeItem(STORE);
      location.reload();
    }
  };
  init().then(
    () => all.forEach((a) => start(a)),
    (e) => { $("footText").textContent = tr("Seite konnte nicht geladen werden: ", "Page failed to load: ") + e; }
  );
}

function start(a) {
  const root = $("tpl").content.firstElementChild.cloneNode(true);
  $("stations").append(root);
  const q = (c) => root.querySelector("." + c);
  // Video startet gleich beim Öffnen; bis das erste Live-Bild da ist, steht das Standbild klar als solches da
  const st = { shown: true, viewer: null, live: false, video: true, light: false, dog: "", name: a.n, status: null, events: [], path: "", lastVideo: 0, stillAt: 0, videoAsked: 0, lastRx: 0, gen: 0 };
  let lastUrl = null;

  q("title").textContent = a.n || "Djangolino";
  if (all.length > 1) {
    q("remove").hidden = false;
    q("remove").textContent = tr("Entfernen", "Remove");
    q("remove").onclick = () => {
      if (confirm(tr(`„${q("title").textContent}“ aus dieser Ansicht entfernen? Du brauchst danach einen neuen Link aus der App.`, `Remove “${q("title").textContent}” from this view? You will need a new link from the app.`))) {
        saveAll(loadAll().filter((x) => x.id !== a.id));
        location.reload();
      }
    };
  }
  q("eventsTitle").textContent = tr("Letzte Ereignisse", "Recent events");

  const send = (m) => st.viewer && st.viewer.send(K_CONTROL, new TextEncoder().encode(JSON.stringify(m)));

  q("btnVideo").onclick = () => {
    st.video = !st.video;
    send({ t: "SetVideo", on: st.video && st.shown });
    if (st.video) st.videoAsked = Date.now();
    else send({ t: "TakeSnapshot" });
    render();
  };
  q("btnLight").onclick = () => {
    st.light = !st.light;
    send({ t: "SetLight", on: st.light, level: 1.0 });
    render();
  };

  function setConn(text, cls) {
    q("connText").textContent = text;
    q("cdot").className = "dot cdot " + (cls || "");
  }

  // Rahmen an das Bild anpassen (hochkant oder quer), damit nichts abgeschnitten wird
  q("img").addEventListener("load", () => {
    const i = q("img");
    if (!i.naturalWidth || !i.naturalHeight) return;
    const r = i.naturalWidth / i.naturalHeight;
    const box = i.parentElement;
    box.style.aspectRatio = r.toFixed(4);
    box.style.width = "min(100%, calc(72vh * " + r.toFixed(4) + "))";
  });

  function showImage(bytes) {
    const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    q("img").src = url;
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = url;
  }

  function stateText(s) {
    const d = st.dog || tr("Der Hund", "The dog");
    switch (s.sound) {
      case 1: return [tr(`${d} bellt`, `${d} is barking`), "warn"];
      case 2: return [tr(`${d} winselt`, `${d} is whining`), "warn"];
      case 3: return [tr(`${d} heult`, `${d} is howling`), "warn"];
    }
    if (s.noisy) return [tr(`${d} macht Geräusche`, `${d} is making noise`), "bad"];
    if (s.motion) return [tr(`${d} bewegt sich`, `${d} is moving`), ""];
    return [tr(`${d} ruht`, `${d} is resting`), "ok"];
  }

  const kindLabel = (k) => ({
    Noise: tr("Geräusch", "Noise"), Barking: tr("Bellen", "Barking"), Motion: tr("Bewegung", "Motion"),
    Whining: tr("Winseln", "Whining"), Howling: tr("Heulen", "Howling"), Calmed: tr("Beruhigt", "Calmed"),
  })[k] || k;

  const clock = (sec) => new Date(sec * 1000).toLocaleTimeString(de ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit" });

  function render() {
    q("btnVideo").disabled = q("btnLight").disabled = !st.live;
    q("btnVideo").textContent = st.video ? tr("Video aus", "Video off") : tr("Video an", "Video on");
    q("btnVideo").classList.toggle("on", st.video);
    q("btnLight").textContent = st.light ? tr("Licht aus", "Light off") : tr("Licht an", "Light on");
    q("btnLight").classList.toggle("on", st.light);
    const now = Date.now();
    const liveNow = st.video && now - st.lastVideo < 4000;
    const waiting = st.live && st.video && !liveNow;
    const slow = waiting && st.videoAsked && now - st.videoAsked > 8000;
    let msg = "";
    if (!st.live) msg = "";
    else if (!st.video) msg = lastUrl ? "" : tr("Video ist aus", "Video is off");
    else if (slow) msg = tr("Das Live-Video kommt gerade nicht durch (langsame Verbindung). Das Bild wird alle paar Sekunden erneuert.", "Live video is not getting through right now (slow connection). The picture refreshes every few seconds.");
    else if (waiting) msg = tr("Live-Video startet …", "Live video starting …");
    q("videoOff").hidden = !msg;
    q("videoOff").textContent = msg;
    q("img").style.opacity = liveNow ? "1" : "0.6";
    q("video").classList.toggle("noimg", !lastUrl);
    q("video").classList.toggle("state-bark", !!(st.status && (st.status.sound >= 1 || st.status.noisy)));
    const b = q("badge");
    b.hidden = !st.live || !lastUrl;
    if (liveNow) {
      b.className = "badge live";
      q("badgeText").textContent = "LIVE";
    } else if (st.stillAt) {
      b.className = "badge still";
      q("badgeText").textContent = tr("Standbild ", "Still image ") + new Date(st.stillAt).toLocaleTimeString(de ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    const s = st.status;
    if (s) {
      const [t, cls] = stateText(s);
      q("stateText").textContent = t;
      q("stateDot").className = "dot stateDot " + cls;
      const f = [];
      if (s.battery != null) f.push(tr("Akku ", "Battery ") + s.battery + " %" + (s.charging ? tr(" · lädt", " · charging") : ""));
      if (s.last_noise) f.push(tr("Letztes Geräusch ", "Last noise ") + clock(s.last_noise));
      if (s.last_motion) f.push(tr("Letzte Bewegung ", "Last motion ") + clock(s.last_motion));
      if (s.camera_ok === false) f.push(tr("Kamera aus", "Camera off"));
      q("facts").textContent = "";
      f.forEach((x) => { const e = document.createElement("span"); e.textContent = x; q("facts").append(e); });
    } else {
      q("stateText").textContent = st.live ? "" : tr("Noch keine Daten", "No data yet");
    }
    const ul = q("events");
    ul.textContent = "";
    if (!st.events.length) {
      const li = document.createElement("li");
      li.textContent = tr("Seit dem Öffnen nichts", "Nothing since opening");
      li.style.color = "var(--sub)";
      ul.append(li);
    }
    st.events.slice(0, 8).forEach((ev) => {
      const li = document.createElement("li");
      const a = document.createElement("span");
      a.textContent = kindLabel(ev.kind);
      const t = document.createElement("time");
      t.textContent = clock(ev.start);
      li.append(a, t);
      ul.append(li);
    });
  }

  function banner(text) {
    const b = q("banner");
    b.textContent = text;
    b.style.display = text ? "block" : "none";
  }

  function onControl(m) {
    switch (m.t) {
      case "Welcome":
        st.live = true;
        st.dog = m.dog_name || "";
        // Aktueller Name vom Hunde-Handy (der Link enthält den Namen von damals)
        if (m.name && m.name !== a.n) {
          a.n = m.name;
          const list = loadAll();
          const i = list.findIndex((x) => x.id === a.id);
          if (i >= 0) { list[i].n = m.name; saveAll(list); }
        }
        q("title").textContent = a.n || m.name || "Djangolino";
        banner("");
        send({ t: "TakeSnapshot" });
        if (st.video && st.shown && !document.hidden) {
          send({ t: "SetVideo", on: true });
          st.videoAsked = Date.now();
        }
        break;
      case "Status":
        st.status = m;
        st.light = !!m.light_on;
        break;
      case "Rejected":
        st.live = false;
        banner(tr("Zugang abgelehnt: ", "Access declined: ") + m.reason + tr(" Bitte einen neuen Link aus der App öffnen.", " Please open a new link from the app."));
        st.rejected = true;
        break;
      case "EventStart":
        if (!["MonitoringStarted", "MonitoringStopped", "ConnectionLost", "Note"].includes(m.kind)) {
          st.events.unshift({ kind: m.kind, start: m.start });
          if (navigator.vibrate) navigator.vibrate(200);
        }
        break;
      case "Stopped":
        st.live = false;
        banner(tr("Die Überwachung wurde am Hunde-Handy beendet.", "Monitoring was stopped on the dog phone."));
        break;
    }
    render();
  }

  function onFrame(kind, data, gen) {
    if (gen !== st.gen) return;
    st.lastRx = Date.now();
    if (kind === K_CONTROL) {
      try { onControl(JSON.parse(new TextDecoder().decode(data))); } catch (e) { console.warn(e); }
    } else if (kind === K_VIDEO || kind === K_SNAPSHOT) {
      if (kind === K_VIDEO) {
        st.lastVideo = Date.now();
        // Ankunft bestätigen: so schickt das Hunde-Handy nur so schnell, wie es ankommt
        if (st.viewer) st.viewer.send(K_VIDEO_ACK, new Uint8Array(0));
      }
      else st.stillAt = Date.now();
      // Ein spätes Standbild soll ein laufendes Live-Bild nicht ersetzen
      if (kind === K_VIDEO || Date.now() - st.lastVideo > 4000) showImage(data);
      render();
    } else if (kind === K_CLOSED) {
      if (gen !== st.gen) return; // schon ersetzte Verbindung
      st.live = false;
      st.viewer = null;
      render();
      if (!st.rejected) retry();
    }
  }

  let pinger = null, pathTimer = null, retryIn = 2;
  function retry() {
    clearInterval(pinger);
    clearInterval(pathTimer);
    setConn(tr(`Getrennt – neuer Versuch in ${retryIn} s`, `Disconnected – retrying in ${retryIn} s`), "bad");
    setTimeout(go, retryIn * 1000);
    retryIn = Math.min(retryIn * 2, 30);
  }

  async function go() {
    setConn(tr("Verbinde mit dem Hunde-Handy…", "Connecting to the dog phone…"), "warn");
    try {
      const gen = ++st.gen;
      const v = await connect(a.id, a.r || null, (k, d) => onFrame(k, d, gen));
      st.viewer = v;
      retryIn = 2;
      v.send(K_CONTROL, new TextEncoder().encode(JSON.stringify({ t: "Resume", station: "", since: 0 })));
      v.send(K_CONTROL, new TextEncoder().encode(JSON.stringify({ t: "Hello", name: tr("Browser", "Browser"), token: a.t, code: null, pair_request: false })));
      st.lastRx = Date.now();
      pinger = setInterval(() => {
        // Kommt 20 s lang gar nichts an, ist die Verbindung still abgerissen: neu verbinden
        if (Date.now() - st.lastRx > 20000) {
          try { v.close(); } catch (e) { console.warn(e); }
          if (st.viewer === v) {
            st.gen++;
            st.viewer = null;
            st.live = false;
            render();
            retry();
          }
          return;
        }
        v.send(K_PING, new Uint8Array(0));
        // Kommt kein Live-Bild an, wenigstens das Standbild erneuern
        if (st.live && st.video && Date.now() - st.lastVideo > 8000 && st.videoAsked && Date.now() - st.videoAsked > 8000) send({ t: "TakeSnapshot" });
        render();
      }, 3000);
      const showPath = () => {
        const p = v.path();
        setConn(st.live ? (p === "direct" ? tr("Verbunden · direkt", "Connected · direct") : tr("Verbunden · über Relay", "Connected · via relay")) : tr("Anmelden…", "Signing in…"), st.live ? "ok" : "warn");
      };
      showPath();
      pathTimer = setInterval(showPath, 2000);
    } catch (e) {
      console.warn(e);
      retry();
    }
  }

  // Seite im Hintergrund: Video aus (spart Daten), beim Zurückkommen wieder an
  document.addEventListener("visibilitychange", () => {
    if (!st.viewer || !st.video || !st.shown) return;
    send({ t: "SetVideo", on: !document.hidden });
  });

  // Antippen des Bildes: nur diese Kamera groß, erneutes Antippen zeigt wieder alle
  const view = {
    root,
    show(on) {
      if (st.shown === on) return;
      st.shown = on;
      root.hidden = !on;
      // Ausgeblendete Kamera schickt kein Live-Bild (spart Daten und lässt der anderen den Relay)
      if (st.viewer && st.live && st.video && !document.hidden) {
        send({ t: "SetVideo", on });
        if (on) st.videoAsked = Date.now();
      }
      render();
    },
  };
  views.push(view);
  const toggle = () => focusOn(focused === view ? null : view);
  q("video").onclick = toggle;
  q("title").onclick = () => { if (views.length > 1) toggle(); };
  q("zoom").setAttribute("aria-label", tr("Groß anzeigen", "Show large"));

  render();
  go();
}

// ---------- Eine Kamera groß / alle nebeneinander ----------
const views = [];
let focused = null;
function focusOn(v) {
  if (views.length < 2) return;
  focused = v;
  document.body.classList.toggle("multi", !v);
  document.body.classList.toggle("focus", !!v);
  $("back").hidden = !v;
  views.forEach((x) => x.show(!v || x === v));
  window.scrollTo({ top: 0 });
}
