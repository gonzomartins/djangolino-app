// Djangolino im Browser: Anzeige und Bedienung. Die Verbindung (iroh) steckt in pkg/.
import init, { connect } from "./pkg/djangolino_web.js";

const K_CONTROL = 1, K_VIDEO = 2, K_PING = 11, K_SNAPSHOT = 12, K_VIDEO_ACK = 15, K_CLOSED = 255;
const de = !(navigator.language || "de").toLowerCase().startsWith("en");
const tr = (d, e) => (de ? d : e);
const $ = (id) => document.getElementById(id);
const STORE = "djangolino.station";

// ---------- Zugang: aus dem Link (#…) übernehmen und aus der Adresszeile entfernen ----------
function readAccess() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("id") && h.get("t")) {
    const a = { id: h.get("id"), t: h.get("t"), n: h.get("n") || "", r: h.get("r") || "" };
    localStorage.setItem(STORE, JSON.stringify(a));
    history.replaceState(null, "", location.pathname + location.search);
    return a;
  }
  try {
    return JSON.parse(localStorage.getItem(STORE) || "null");
  } catch {
    return null;
  }
}

const access = readAccess();
if (!access) {
  $("empty").hidden = false;
  $("emptyText").textContent = tr(
    "Öffne den Link aus der App: Startseite → „Im Browser ansehen“. Danach merkt sich dieser Browser den Zugang.",
    "Open the link from the app: home screen → “Watch in browser”. This browser then remembers the access."
  );
} else {
  start(access);
}

function start(a) {
  $("station").hidden = false;
  // Video startet gleich beim Öffnen; bis das erste Live-Bild da ist, steht das Standbild klar als solches da
  const st = { viewer: null, live: false, video: true, light: false, dog: "", name: a.n, status: null, events: [], path: "", lastVideo: 0, stillAt: 0, videoAsked: 0, lastRx: 0, gen: 0 };
  let lastUrl = null;

  $("title").textContent = a.n || "Djangolino";
  $("footText").textContent = tr("Ende-zu-Ende verschlüsselt", "End-to-end encrypted");
  $("forget").textContent = tr("Zugang auf diesem Gerät vergessen", "Forget access on this device");
  $("forget").onclick = () => {
    if (confirm(tr("Zugang vergessen? Du brauchst danach einen neuen Link aus der App.", "Forget access? You will need a new link from the app."))) {
      localStorage.removeItem(STORE);
      location.reload();
    }
  };
  $("eventsTitle").textContent = tr("Letzte Ereignisse", "Recent events");

  const send = (m) => st.viewer && st.viewer.send(K_CONTROL, new TextEncoder().encode(JSON.stringify(m)));

  $("btnVideo").onclick = () => {
    st.video = !st.video;
    send({ t: "SetVideo", on: st.video });
    if (st.video) st.videoAsked = Date.now();
    else send({ t: "TakeSnapshot" });
    render();
  };
  $("btnLight").onclick = () => {
    st.light = !st.light;
    send({ t: "SetLight", on: st.light, level: 1.0 });
    render();
  };

  function setConn(text, cls) {
    $("connText").textContent = text;
    $("dot").className = "dot " + (cls || "");
  }

  // Rahmen an das Bild anpassen (hochkant oder quer), damit nichts abgeschnitten wird
  $("img").addEventListener("load", () => {
    const i = $("img");
    if (!i.naturalWidth || !i.naturalHeight) return;
    const r = i.naturalWidth / i.naturalHeight;
    const box = i.parentElement;
    box.style.aspectRatio = r.toFixed(4);
    box.style.width = "min(100%, calc(72vh * " + r.toFixed(4) + "))";
  });

  function showImage(bytes) {
    const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
    $("img").src = url;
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
    $("btnVideo").disabled = $("btnLight").disabled = !st.live;
    $("btnVideo").textContent = st.video ? tr("Video aus", "Video off") : tr("Video an", "Video on");
    $("btnVideo").className = st.video ? "on" : "";
    $("btnLight").textContent = st.light ? tr("Licht aus", "Light off") : tr("Licht an", "Light on");
    $("btnLight").className = st.light ? "on" : "";
    const now = Date.now();
    const liveNow = st.video && now - st.lastVideo < 4000;
    const waiting = st.live && st.video && !liveNow;
    const slow = waiting && st.videoAsked && now - st.videoAsked > 8000;
    let msg = "";
    if (!st.live) msg = "";
    else if (!st.video) msg = lastUrl ? "" : tr("Video ist aus", "Video is off");
    else if (slow) msg = tr("Das Live-Video kommt gerade nicht durch (langsame Verbindung). Das Bild wird alle paar Sekunden erneuert.", "Live video is not getting through right now (slow connection). The picture refreshes every few seconds.");
    else if (waiting) msg = tr("Live-Video startet …", "Live video starting …");
    $("videoOff").hidden = !msg;
    $("videoOff").textContent = msg;
    $("img").style.opacity = liveNow ? "1" : "0.6";
    const b = $("badge");
    b.hidden = !st.live || !lastUrl;
    if (liveNow) {
      b.className = "badge live";
      $("badgeText").textContent = "LIVE";
    } else if (st.stillAt) {
      b.className = "badge still";
      $("badgeText").textContent = tr("Standbild ", "Still image ") + new Date(st.stillAt).toLocaleTimeString(de ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
    const s = st.status;
    if (s) {
      const [t, cls] = stateText(s);
      $("state").textContent = t;
      $("stateDot").className = "dot " + cls;
      const f = [];
      if (s.battery != null) f.push(tr("Akku ", "Battery ") + s.battery + " %" + (s.charging ? tr(" · lädt", " · charging") : ""));
      if (s.last_noise) f.push(tr("Letztes Geräusch ", "Last noise ") + clock(s.last_noise));
      if (s.last_motion) f.push(tr("Letzte Bewegung ", "Last motion ") + clock(s.last_motion));
      if (s.camera_ok === false) f.push(tr("Kamera aus", "Camera off"));
      $("facts").textContent = "";
      f.forEach((x) => { const e = document.createElement("span"); e.textContent = x; $("facts").append(e); });
    } else {
      $("state").textContent = st.live ? "" : tr("Noch keine Daten", "No data yet");
    }
    const ul = $("events");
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
    const b = $("banner");
    b.textContent = text;
    b.style.display = text ? "block" : "none";
  }

  function onControl(m) {
    switch (m.t) {
      case "Welcome":
        st.live = true;
        st.dog = m.dog_name || "";
        if (!a.n) $("title").textContent = m.name;
        banner("");
        send({ t: "TakeSnapshot" });
        if (st.video) {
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
    if (!st.viewer || !st.video) return;
    send({ t: "SetVideo", on: !document.hidden });
  });

  render();
  init().then(go, (e) => setConn(tr("Seite konnte nicht geladen werden: ", "Page failed to load: ") + e, "bad"));
}
