"use strict";
/* Sauti Yetu: collect phrases + voice recordings for Kenyan languages, fully in the browser.
   Data lives in IndexedDB on the contributor's device until they export a zip themselves. */

const CFG = { repo: "https://github.com/Derrickipruto7/sautiyetu", maxSec: 20, dailyGoal: 5 };
const LANGUAGES = ["Kikuyu", "Kalenjin", "Luo (Dholuo)", "Luhya", "Kamba", "Kisii (Ekegusii)", "Meru", "Mijikenda", "Maasai (Maa)", "Somali", "Turkana", "Embu", "Taita", "Teso", "Samburu", "Borana", "Kiswahili", "Sheng", "Other (type below)"];
const CATS = { all: "All topics", greetings: "Greetings", numbers: "Numbers", time: "Time & days", family: "Family", market: "Market & food", travel: "Travel", health: "Health", farm: "Farm & nature", school: "School & work", feelings: "Feelings", home: "Home", phone: "Phone & money", community: "Community" };

const $ = (s) => document.querySelector(s);
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
const toast = (m) => { const t = el("div", "toast", m); $("#toasts").appendChild(t); setTimeout(() => t.remove(), 2600); };
const ls = {
  get(k, d) { try { const v = localStorage.getItem("sauti:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("sauti:" + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// ───────────────────────── storage (IndexedDB)
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("sautiyetu", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("entries", { keyPath: "id" }); };
      r.onsuccess = () => { DB.db = r.result; res(); }; r.onerror = () => rej(r.error);
    });
  },
  tx(mode, fn) { return new Promise((res, rej) => { const t = DB.db.transaction("entries", mode), s = t.objectStore("entries"), out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); }); },
  all() { return new Promise((res, rej) => { const q = DB.db.transaction("entries").objectStore("entries").getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  put(e) { return DB.tx("readwrite", (s) => s.put(e)); },
  del(id) { return DB.tx("readwrite", (s) => s.delete(id)); },
  clear() { return DB.tx("readwrite", (s) => s.clear()); },
};

// ───────────────────────── state
const profile = Object.assign({ cid: null, consent: false, license: "CC0-1.0", lang: "Kikuyu", dialect: "", age: "", gender: "", county: "" }, ls.get("profile", {}));
const S = { entries: [], queue: [], pos: 0, cat: "all", forced: null, rec: null };
const save = () => ls.set("profile", profile);
const eid = (lang, pid) => lang + "__" + pid;
const langName = () => (profile.lang.startsWith("Other") ? ($("#dialect").value.trim() || "Other") : profile.lang);

// ───────────────────────── tabs
document.querySelector(".tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  document.querySelectorAll(".pane").forEach((p) => { p.hidden = p.id !== "tab-" + b.dataset.tab; });
  if (b.dataset.tab === "mine") { $("#mine-lang").value = profile.lang; paintMine(); } if (b.dataset.tab === "export") paintExport();
});

// ───────────────────────── consent
function setupConsent() {
  const dlg = $("#consent"), a = $("#c-age"), o = $("#c-ok"), go = $("#c-go");
  const upd = () => { go.disabled = !(a.checked && o.checked); }; a.onchange = o.onchange = upd;
  $("#consent-form").addEventListener("submit", (e) => {
    if (go.disabled) { e.preventDefault(); return; }
    profile.consent = true; profile.license = $("#license").value; profile.cid = profile.cid || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); save();
  });
  dlg.addEventListener("cancel", (e) => e.preventDefault());
  if (!profile.consent) dlg.showModal();
  if (!profile.cid) { profile.cid = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); save(); }
}

// ───────────────────────── contribute
function fillSelects() {
  LANGUAGES.forEach((l) => { $("#lang").appendChild(Object.assign(el("option", "", l), { value: l })); $("#mine-lang").appendChild(Object.assign(el("option", "", l), { value: l })); });
  Object.entries(CATS).forEach(([k, v]) => $("#cat").appendChild(Object.assign(el("option", "", v), { value: k })));
  $("#lang").value = profile.lang; $("#dialect").value = profile.dialect; $("#mine-lang").value = profile.lang;
  ["age", "gender", "county"].forEach((k) => { $("#" + k).value = profile[k] || ""; $("#" + k).addEventListener("change", () => { profile[k] = $("#" + k).value.trim(); save(); }); });
  $("#county").addEventListener("input", () => { profile.county = $("#county").value.trim(); save(); });
  $("#lang").addEventListener("change", () => { profile.lang = $("#lang").value; save(); S.forced = null; buildQueue(); });
  $("#dialect").addEventListener("input", () => { profile.dialect = $("#dialect").value.trim(); save(); $("#lang-name").textContent = langName(); });
  $("#cat").addEventListener("change", () => { S.cat = $("#cat").value; S.forced = null; buildQueue(); });
}
function buildQueue() {
  const lang = profile.lang, done = new Set(S.entries.filter((e) => e.language === lang).map((e) => e.prompt_id));
  S.queue = window.PROMPTS.filter((p) => (S.cat === "all" || p.cat === S.cat) && !done.has(p.id)); S.pos = 0;
  const total = window.PROMPTS.length, mine = S.entries.filter((e) => e.language === lang).length;
  $("#lang-bar").style.width = (mine / total) * 100 + "%"; $("#lang-progress").textContent = `${mine} of ${total} phrases done in ${lang.replace(/ \(.*/, "")}`;
  $("#lang-name").textContent = langName(); showPrompt(); paintStats();
}
function current() { return S.forced || S.queue[S.pos % Math.max(1, S.queue.length)] || null; }
function showPrompt() {
  const p = current(); clearRecording();
  $("#card").hidden = !p; $("#all-done").hidden = !!p; if (!p) return;
  $("#p-cat").textContent = CATS[p.cat]; $("#p-text").textContent = p.text;
  const ex = S.entries.find((e) => e.id === eid(profile.lang, p.id)); $("#trans").value = ex ? ex.translation : ""; $("#err").hidden = true;
  if (ex && ex.audio) { S.rec = { blob: ex.audio, mime: ex.audio_mime, dur: ex.duration }; showPreview(); }
}

// recording
let stream = null, mr = null, chunks = [], timer = null, t0 = 0, raf = 0, audioCtx = null;
function pickMime() { return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || ""; }
function showPreview() { const a = $("#preview"); if (a.dataset.url) URL.revokeObjectURL(a.dataset.url); const u = URL.createObjectURL(S.rec.blob); a.dataset.url = u; a.src = u; a.hidden = false; $("#rec-label").textContent = "Record again"; }
function clearRecording() { S.rec = null; const a = $("#preview"); a.hidden = true; a.removeAttribute("src"); $("#rec-label").textContent = "Record my voice"; $("#rec-time").textContent = ""; }
function drawMeter(an) {
  const c = $("#meter"), g = c.getContext("2d"), buf = new Uint8Array(an.fftSize);
  const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); g.clearRect(0, 0, c.width, c.height); g.fillStyle = "#c8553d"; g.fillRect(0, 6, Math.min(c.width, (m / 64) * c.width), 12); raf = requestAnimationFrame(loop); };
  loop();
}
async function startRec() {
  const err = $("#err"); err.hidden = true;
  if (!navigator.mediaDevices || !window.MediaRecorder) { err.textContent = "This browser can't record audio. You can still type the translation."; err.hidden = false; return; }
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch { err.textContent = "No microphone access. Allow the microphone for this site, or just type the translation."; err.hidden = false; return; }
  chunks = []; const mime = pickMime(); mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.onstop = () => {
    cancelAnimationFrame(raf); clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); if (audioCtx) audioCtx.close().catch(() => {}); audioCtx = null;
    $("#rec").classList.remove("live"); $("#meter").getContext("2d").clearRect(0, 0, 200, 40);
    const dur = Math.round((performance.now() - t0) / 100) / 10, blob = new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" });
    if (dur < 0.6 || blob.size < 500) { $("#err").textContent = "That recording was too short. Try again."; $("#err").hidden = false; clearRecording(); return; }
    S.rec = { blob, mime: blob.type, dur }; showPreview(); $("#rec-time").textContent = dur.toFixed(1) + " s";
  };
  audioCtx = new (window.AudioContext || window.webkitAudioContext)(); const an = audioCtx.createAnalyser(); an.fftSize = 512; audioCtx.createMediaStreamSource(stream).connect(an); drawMeter(an);
  t0 = performance.now(); mr.start(); $("#rec").classList.add("live"); $("#rec-label").textContent = "Stop";
  timer = setInterval(() => { const s = (performance.now() - t0) / 1000; $("#rec-time").textContent = s.toFixed(1) + " s"; if (s >= CFG.maxSec) stopRec(); }, 100);
}
function stopRec() { if (mr && mr.state === "recording") mr.stop(); }
$("#rec").addEventListener("click", () => { if (mr && mr.state === "recording") stopRec(); else startRec(); });

$("#skip").addEventListener("click", () => { S.forced = null; S.pos++; showPrompt(); });
$("#save").addEventListener("click", async () => {
  const p = current(), text = $("#trans").value.trim(), err = $("#err");
  if (mr && mr.state === "recording") { err.textContent = "Stop the recording first."; err.hidden = false; return; }
  if (!text && !S.rec) { err.textContent = "Type the translation or record your voice (or both) before saving."; err.hidden = false; return; }
  const entry = { id: eid(profile.lang, p.id), prompt_id: p.id, english: p.text, language: profile.lang, dialect: profile.dialect || "", language_other: profile.lang.startsWith("Other") ? profile.dialect : "",
    translation: text, audio: S.rec ? S.rec.blob : null, audio_mime: S.rec ? S.rec.mime : "", duration: S.rec ? S.rec.dur : 0, created_at: new Date().toISOString() };
  const before = badges(); await DB.put(entry); S.entries = await DB.all(); S.forced = null;
  const now = badges(); const won = now.filter((b) => !before.includes(b)); toast(won.length ? "🏅 New badge: " + won[0] : entry.audio ? "Saved +3" : "Saved +1");
  const idx = S.queue.findIndex((q) => q.id === p.id); buildQueue(); if (idx > 0) S.pos = 0;
});

// ───────────────────────── points, streak, badges
function points() { return S.entries.reduce((n, e) => n + (e.translation ? 1 : 0) + (e.audio ? 2 : 0), 0); }
function days() { return [...new Set(S.entries.map((e) => e.created_at.slice(0, 10)))].sort(); }
function streak() {
  const set = new Set(days()), d = new Date(); let n = 0; const fmt = (x) => x.toISOString().slice(0, 10);
  if (!set.has(fmt(d))) d.setDate(d.getDate() - 1);
  while (set.has(fmt(d))) { n++; d.setDate(d.getDate() - 1); } return n;
}
function badges() {
  const n = S.entries.length, a = S.entries.filter((e) => e.audio).length, out = [];
  if (n >= 1) out.push("First phrase"); if (n >= 10) out.push("10 phrases"); if (n >= 50) out.push("50 phrases"); if (n >= window.PROMPTS.length) out.push("Complete set");
  if (a >= 10) out.push("Voice of the village"); if (streak() >= 3) out.push("3-day streak"); if (streak() >= 7) out.push("7-day streak");
  return out;
}
function paintStats() {
  const today = S.entries.filter((e) => e.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length, box = $("#stats"); box.innerHTML = "";
  box.append(el("span", "chip gold", "⭐ " + points()), el("span", "chip", "🔥 " + streak() + " day" + (streak() === 1 ? "" : "s")), el("span", "chip", `🎯 ${Math.min(today, CFG.dailyGoal)}/${CFG.dailyGoal} today`));
}

// ───────────────────────── my phrases
function paintMine() {
  const lang = $("#mine-lang").value, list = $("#mine-list"); list.innerHTML = "";
  const rows = S.entries.filter((e) => e.language === lang).sort((a, b) => b.created_at.localeCompare(a.created_at));
  $("#mine-empty").hidden = rows.length > 0;
  rows.forEach((e) => {
    const li = el("li"); li.append(el("div", "en", e.english), el("div", "tr", e.translation || "(voice only)"));
    if (e.audio) { const a = el("audio"); a.controls = true; a.src = URL.createObjectURL(e.audio); li.appendChild(a); }
    const b = el("div", "btns"), ed = el("button", "btn tiny", "Edit"), dl = el("button", "btn tiny danger", "Delete");
    ed.onclick = () => { profile.lang = lang; save(); $("#lang").value = lang; S.forced = window.PROMPTS.find((p) => p.id === e.prompt_id); buildQueue(); document.querySelector('[data-tab="contribute"]').click(); S.forced = window.PROMPTS.find((p) => p.id === e.prompt_id); showPrompt(); };
    dl.onclick = async () => { if (confirm("Delete this phrase from this device?")) { await DB.del(e.id); S.entries = await DB.all(); buildQueue(); paintMine(); } };
    b.append(ed, dl); li.appendChild(b); list.appendChild(li);
  });
}
$("#mine-lang").addEventListener("change", paintMine);

// ───────────────────────── export (zip written by hand, no library)
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
async function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [], d = new Date(); let offset = 0;
  const dt = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff, tm = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data instanceof Uint8Array ? f.data : new Uint8Array(await f.data.arrayBuffer()), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(c.buffer, name); offset += 30 + name.length + data.length;
  }
  const csize = central.reduce((n, p) => n + (p.byteLength !== undefined ? p.byteLength : p.length), 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, e.buffer], { type: "application/zip" });
}
const csvCell = (v) => { v = String(v == null ? "" : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const extFor = (m) => (m.includes("mp4") ? "m4a" : m.includes("ogg") ? "ogg" : "webm");

function paintExport() {
  $("#cid").textContent = profile.cid; $("#issue-link").href = CFG.repo + "/issues/new?title=" + encodeURIComponent("Contribution from " + profile.cid.slice(0, 8)) + "&labels=contribution";
  const box = $("#export-stats"); box.innerHTML = ""; const by = {};
  S.entries.forEach((e) => { by[e.language] = by[e.language] || [0, 0]; by[e.language][0]++; if (e.audio) by[e.language][1]++; });
  if (!S.entries.length) box.appendChild(el("span", "muted", "Nothing to export yet."));
  Object.entries(by).forEach(([l, [n, a]]) => box.appendChild(el("span", "chip", `${l}: ${n} phrases, ${a} recordings`)));
  $("#dl").disabled = !S.entries.length;
}
$("#dl").addEventListener("click", async () => {
  const ents = S.entries; if (!ents.length) return;
  const cols = ["id", "contributor_id", "language", "dialect", "prompt_id", "english", "translation", "audio_file", "duration_s", "age_group", "gender", "county", "license", "created_at"];
  const rows = [cols.join(",")], files = [];
  ents.forEach((e) => {
    let af = ""; if (e.audio) { af = `audio/${slug(e.language)}_${e.prompt_id}_${profile.cid.slice(0, 8)}.${extFor(e.audio_mime || "")}`; files.push({ name: af, data: e.audio }); }
    rows.push([e.id, profile.cid, e.language_other || e.language, e.dialect, e.prompt_id, e.english, e.translation, af, e.duration || "", profile.age, profile.gender, profile.county, profile.license, e.created_at].map(csvCell).join(","));
  });
  const readme = `Sauti Yetu contribution\nContributor ID: ${profile.cid}\nLicence: ${profile.license}\nExported: ${new Date().toISOString()}\nPhrases: ${ents.length}\n\nmetadata.csv lists every phrase. Audio files are in audio/.\nTo request removal of this contribution, quote the contributor ID above.\n`;
  const zip = await makeZip([{ name: "metadata.csv", data: new TextEncoder().encode("﻿" + rows.join("\r\n") + "\r\n") }, { name: "README.txt", data: new TextEncoder().encode(readme) }, ...files]);
  const a = el("a"); a.href = URL.createObjectURL(zip); a.download = `sautiyetu_${profile.cid.slice(0, 8)}_${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove(); toast("Zip downloaded");
});
$("#wipe").addEventListener("click", async () => { if (confirm("Delete ALL phrases and recordings saved on this device? This cannot be undone.")) { await DB.clear(); S.entries = []; buildQueue(); paintExport(); toast("Cleared"); } });

// ───────────────────────── boot
(async function boot() {
  fillSelects(); setupConsent();
  try { await DB.open(); S.entries = await DB.all(); } catch { toast("Saving isn't available in this browser (private mode?)."); }
  buildQueue();
})();
