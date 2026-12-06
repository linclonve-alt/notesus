(function () {
"use strict";
var MIN = window.MIN_WORDS, CATS = window.CATS, SHORT = window.SHORT, REFS = window.REFS,
    CLOSE = window.CLOSE, WORDS = window.WORDS, SOP = window.SOP, B = window.BUILTIN;

var $ = function (id) { return document.getElementById(id); };
var wc = function (s) { return (s.trim().match(/\S+/g) || []).length; };
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
function toast(m) { var t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove("on"); }, 1600); }
function refById(id) { for (var i = 0; i < REFS.length; i++) if (REFS[i].id === id) return REFS[i]; return null; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch (e) {}
  try { var a = document.createElement("textarea"); a.value = s; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); var ok = document.execCommand("copy"); a.remove(); return ok; } catch (e) { return false; }
}

var cat = null, sub = null, ref = 0, filter = "ALL", subF = "ALL", refF = "ALL",
    notes = [], custom = [], store = null, meName = ls("np_name") || "", pgN = 0, pgS = 0, room = ls("np_room") || "";
$("me").value = meName;
$("me").addEventListener("input", function (e) { meName = e.target.value.trim(); ls("np_name", meName); });

/* fixed-height paging so nothing ever scrolls */
function paged(host, items, itemH, gap, page, setPage, pgEl, draw) {
  var per = Math.max(1, Math.floor((host.clientHeight + gap) / (itemH + gap)));
  var pages = Math.max(1, Math.ceil(items.length / per));
  if (page >= pages) { page = pages - 1; setPage(page); }
  host.textContent = "";
  items.slice(page * per, page * per + per).forEach(function (i) { host.appendChild(draw(i)); });
  pgEl.textContent = "";
  if (pages > 1) {
    var p = mk("button", null, "‹"), n = mk("button", null, "›"); p.type = n.type = "button";
    p.disabled = page === 0; n.disabled = page >= pages - 1;
    p.onclick = function () { setPage(page - 1); }; n.onclick = function () { setPage(page + 1); };
    pgEl.append(p, mk("span", null, (page + 1) + "/" + pages), n);
  }
}

/* ---------- composer ---------- */
function buildCats() {
  var box = $("cats"); box.textContent = "";
  Object.keys(CATS).forEach(function (c) {
    var b = mk("button", "chip c-" + CATS[c].key, c); b.type = "button"; b.setAttribute("aria-pressed", cat === c);
    b.onclick = function () { cat = c; sub = null; if (c !== "CLOTHING") ref = 0; pgS = 0; buildCats(); buildSubs(); buildRefs(); buildWords(); renderSug(); update(); };
    box.appendChild(b);
  });
}
function buildSubs() {
  var box = $("subs"); box.textContent = "";
  if (!cat) { box.appendChild(mk("span", "empty", "Pick a category first.")); return; }
  CATS[cat].subs.forEach(function (s) {
    var b = mk("button", "chip", SHORT[s] || s); b.type = "button"; b.title = s; b.setAttribute("aria-pressed", sub === s);
    b.onclick = function () { sub = sub === s ? null : s; pgS = 0; buildSubs(); buildWords(); renderSug(); update(); };
    box.appendChild(b);
  });
}
function buildRefs() {
  $("refWrap").hidden = cat !== "CLOTHING";
  var box = $("refs"); box.textContent = "";
  var cur = refById(ref);
  $("refSel").textContent = cur ? "· Ref " + cur.id + " " + cur.name : "";
  $("refZoom").hidden = !cur;
  REFS.forEach(function (r) {
    var b = mk("button", "rf"); b.type = "button"; b.title = "Ref " + r.id + " · " + r.name; b.setAttribute("aria-pressed", ref === r.id);
    var im = mk("img"); im.src = r.img; im.alt = r.name; b.append(im, mk("span", null, "Ref " + r.id));
    b.onclick = function () { ref = ref === r.id ? 0 : r.id; buildRefs(); };
    box.appendChild(b);
  });
}
$("refZoom").onclick = function () { var r = refById(ref); if (r) showRef(r); };
function showRef(r) { $("lbImg").src = r.img; $("lbImg").alt = r.name; $("lbCap").textContent = "Ref " + r.id + " · " + r.name; $("lb").classList.add("on"); }
function buildWords() {
  var box = $("words"); box.textContent = "";
  if (!cat) { box.appendChild(mk("span", "empty", "Choose a category to see words like “warped”.")); return; }
  if (sub && CLOSE[cat + "|" + sub]) {
    var g = mk("button", "chip w go", "＋ conclusion"); g.type = "button"; g.title = CLOSE[cat + "|" + sub];
    g.onclick = function () { addText(CLOSE[cat + "|" + sub]); }; box.appendChild(g);
  }
  WORDS[cat].forEach(function (w) { var b = mk("button", "chip w", w); b.type = "button"; b.onclick = function () { addWord(w); }; box.appendChild(b); });
}
function addWord(w) {
  var ta = $("txt"), v = ta.value, m = v.match(/\[[^\]]*\]/);
  if (m) { ta.value = v.slice(0, m.index) + w + v.slice(m.index + m[0].length); }
  else {
    var s = ta.selectionStart == null ? v.length : ta.selectionStart, pre = v.slice(0, s), post = v.slice(s);
    ta.value = pre + (pre && !/\s$/.test(pre) ? " " : "") + w + (post && !/^[\s.,;]/.test(post) ? " " : "") + post;
  }
  ta.focus(); update();
}
function addText(t) { var ta = $("txt"), v = ta.value.trim(); ta.value = v ? v + (/[.!?]$/.test(v) ? " " : ". ") + t : t; ta.focus(); update(); }
function update() {
  var v = $("txt").value, n = wc(v), ok = n >= MIN;
  var c = $("count"); c.textContent = n + " / " + MIN + " words"; c.className = "count" + (ok ? "" : " near");
  var m = $("meter"); m.style.width = Math.min(100, n / MIN * 100) + "%"; m.style.background = ok ? "var(--ok)" : "var(--warn)";
  $("hint").textContent = ok ? "" : (n ? "Need " + (MIN - n) + " more word" + (MIN - n > 1 ? "s" : "") + " to post." : "Tap a suggestion below to start.");
  $("post").disabled = !ok;
}
$("txt").addEventListener("input", update);
$("txt").addEventListener("keydown", function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !$("post").disabled) { $("post").click(); return; }
  if (e.key === "Tab" && !e.shiftKey) {
    var ta = e.target, v = ta.value, re = /\[[^\]]*\]/g, m;
    while ((m = re.exec(v))) { if (m.index > ta.selectionStart) { e.preventDefault(); ta.setSelectionRange(m.index, m.index + m[0].length); return; } }
  }
});
$("clear").onclick = function () { $("txt").value = ""; update(); $("txt").focus(); };
$("post").onclick = function () {
  var text = $("txt").value.trim().replace(/\s+/g, " ");
  if (wc(text) < MIN) return;
  var n = { id: uid(), cat: cat || "", sub: sub || "", ref: cat === "CLOTHING" ? ref : 0, text: text, by: meName || "Anonymous", ts: Date.now() };
  $("txt").value = ""; update(); toast("Posted");
  Promise.resolve().then(function () { return store.addNote(n); }).catch(function () { toast("Could not post — check the room / rules"); });
};

/* ---------- suggestions (small, search-bar style) ---------- */
function sugItems() {
  if (!cat) return [];
  var out = [];
  CATS[cat].subs.forEach(function (s) {
    if (sub && s !== sub) return;
    custom.filter(function (t) { return t.cat === cat && t.sub === s; }).forEach(function (t) { out.push(t); });
    (B[cat + "|" + s] || []).forEach(function (t) { out.push(t); });
  });
  return out;
}
function renderSug() {
  var host = $("tpls");
  $("saveTpl").style.display = cat && sub ? "" : "none";
  if (!cat) { host.textContent = ""; $("pgS").textContent = ""; host.appendChild(mk("p", "empty", "Pick a category to see suggestions.")); return; }
  paged(host, sugItems(), 28, 4, pgS, function (p) { pgS = p; renderSug(); }, $("pgS"), function (t) {
    var d = mk("div", "tpl"); d.title = t.text;
    d.append(mk("span", "sb", SHORT[t.sub] || t.sub), mk("span", "tx", t.text));
    d.onclick = function () {
      sub = t.sub; buildSubs(); buildWords();
      var ta = $("txt"); ta.value = t.text; update(); ta.focus();
      var i = t.text.indexOf("["); if (i >= 0) { var j = t.text.indexOf("]", i); ta.setSelectionRange(i, j > 0 ? j + 1 : i); }
    };
    return d;
  });
}
$("saveTpl").onclick = function () {
  var text = $("txt").value.trim().replace(/\s+/g, " ");
  if (!text) { toast("Write a note first"); return; }
  Promise.resolve().then(function () { return store.addTpl({ id: uid(), cat: cat, sub: sub, text: text, by: meName || "Anonymous", ts: Date.now() }); })
    .then(function () { toast("Suggestion saved"); }).catch(function () { toast("Could not save"); });
};


/* ---------- keyword highlighting (item / problem / position / body / label) ---------- */
var KEYS = [
  ["pos",  /\b(?:completely\s+|totally\s+|fully\s+)?(?:covered|covering|covers)\s+by\s+(?:the\s+)?[a-z-]+/gi],
  ["pos",  /\bshould(?:n['’]?t|\s+not)\s+(?:(?:be|sit)\s+)?(?:supposed\s+to\s+be\s+)?(?:this\s+)?(?:lower|low)\b/gi],
  ["pos",  /\b(?:floating(?:\s+away)?|floats?(?:\s+away)?|too\s+low|(?:this\s+)?lower|misaligned|not\s+aligned|wrong\s+(?:position|place|direction)|dragged(?:\s+to\s+the\s+\w+)?|overlaps?(?:\s+through)?|overlapping)\b/gi],
  ["prob", /\b(?:[a-z]+\s+)?suit\s+(?:appears?|looks?|seems?)\s+(?:to\s+be\s+)?empty\b/gi],
  ["prob", /\bextra\s+(?:whole\s+)?(?:arms?|hands?|legs?|fingers?|head|body\s+parts?)\b/gi],
  ["prob", /\bduplicat(?:ed|ion|e|es)(?:\s+of\s+(?:the\s+)?[a-z]+)?\b/gi],
  ["prob", /\b(?:pink\s+)?glitter(?:\s+thingy)?\b/gi],
  ["prob", /\bunnatural(?:ly)?(?:\s+connection)?\b/gi],
  ["prob", /\b(?:completely\s+)?missing\b|\bempty(?:\s+outfit)?\b|\bmannequin(?:-like)?\b|\bfake\s+person\b|\bhollow\b|\bno\s+person(?:\s+at\s+all)?\b/gi],
  ["prob", /\b(?:warped|distort\w*|deform\w*|stretch\w*|twisted|melted|fused|merge[sd]?|merging|damage[sd]?|torn|glitch\w*|replaced|incomplete|only\s+(?:three|four|six)\s+fingers)\b/gi],
  ["item", /\b(?:blue|pink|gold|yellow|red|white)\s+ear(?:\s*wear)?\b/gi],
  ["item", /\b(?:(?:blue|yellow|pink|red|gold(?:en)?|white|black|dark|silver|orange)\s+)?(?:hat\s+brim|ear\s*wear|eye\s*glass(?:es)?|glasses|sunglasses|goggles|helmet|headwear|hat|mask|vest|coat|jacket|sleeves?|shoulder\s+(?:pieces?|parts?)|costume|outfit|suit|fabric|brim|collar|gloves?|visor|belt)\b/gi],
  ["body", /\b(?:(?:left|right|both|whole)\s+)?(?:hands?|fingers?|arms?|legs?|feet|face|eyes?|eyebrows?|head|chest|shoulders?|elbows?|wrists?|neck|skin|body\s+parts?)\b/gi]
];
var LABEL = /\b(?:(?:this\s+)?falls\s+under|(?:this\s+)?prov(?:e|es|ing)(?:\s+that)?|hence,?|therefore,?|(?:this\s+)?qualif(?:y|ies)\s+as|concluded\s+that)\b[^.]*\.?/gi;

function kwSpans(text) {
  var hits = [];
  KEYS.forEach(function (k) {
    k[1].lastIndex = 0; var m;
    while ((m = k[1].exec(text))) { if (!m[0]) { k[1].lastIndex++; continue; } hits.push({ s: m.index, e: m.index + m[0].length, g: k[0] }); }
  });
  hits.sort(function (a, b) { return a.s - b.s || (b.e - b.s) - (a.e - a.s); });
  var out = [], last = 0;
  hits.forEach(function (h) { if (h.s >= last) { out.push(h); last = h.e; } });
  return out;
}
function addKeywords(parent, text) {
  var pos = 0;
  kwSpans(text).forEach(function (h) {
    if (h.s > pos) parent.appendChild(document.createTextNode(text.slice(pos, h.s)));
    parent.appendChild(mk("mark", "k-" + h.g, text.slice(h.s, h.e)));
    pos = h.e;
  });
  if (pos < text.length) parent.appendChild(document.createTextNode(text.slice(pos)));
}
function highlight(el, text) {
  el.textContent = "";
  var pos = 0, m; LABEL.lastIndex = 0;
  while ((m = LABEL.exec(text))) {
    if (m.index > pos) addKeywords(el, text.slice(pos, m.index));
    var span = mk("span", "k-label"); addKeywords(span, m[0]); el.appendChild(span);
    pos = m.index + m[0].length;
    if (!m[0]) LABEL.lastIndex++;
  }
  if (pos < text.length) addKeywords(el, text.slice(pos));
}

/* ---------- notes ---------- */
var catOrder = function (c) { var i = Object.keys(CATS).indexOf(c); return i < 0 ? 99 : i; };
var subOrder = function (c, s) { var i = CATS[c] ? CATS[c].subs.indexOf(s) : -1; return i < 0 ? 99 : i; };
var hue = function (n) { var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360; return "hsl(" + h + " 32% 52%)"; };
function shown() {
  return notes.filter(function (n) {
    return (filter === "ALL" || n.cat === filter) && (subF === "ALL" || n.sub === subF) && (refF === "ALL" || n.ref === refF);
  }).sort(function (a, b) { return catOrder(a.cat) - catOrder(b.cat) || subOrder(a.cat, a.sub) - subOrder(b.cat, b.sub) || b.ts - a.ts; });
}
function buildFilters() {
  var box = $("filters"); box.textContent = "";
  ["ALL"].concat(Object.keys(CATS)).forEach(function (f) {
    var cnt = f === "ALL" ? notes.length : notes.filter(function (n) { return n.cat === f; }).length;
    var b = mk("button", "chip" + (f === "ALL" ? "" : " c-" + CATS[f].key), f === "ALL" ? "All" : f); b.type = "button";
    b.appendChild(mk("span", "n", cnt)); b.setAttribute("aria-pressed", filter === f);
    b.onclick = function () { filter = f; subF = "ALL"; refF = "ALL"; pgN = 0; render(); };
    box.appendChild(b);
  });
  var sf = $("subf"); sf.textContent = "";
  if (filter !== "ALL") {
    var mkc = function (label, val, cnt) {
      var b = mk("button", "chip", label); b.type = "button"; b.appendChild(mk("span", "n", cnt)); b.setAttribute("aria-pressed", subF === val);
      b.onclick = function () { subF = val; pgN = 0; render(); }; sf.appendChild(b);
    };
    mkc("All " + filter.toLowerCase(), "ALL", notes.filter(function (n) { return n.cat === filter; }).length);
    CATS[filter].subs.forEach(function (sb) { mkc(SHORT[sb] || sb, sb, notes.filter(function (n) { return n.cat === filter && n.sub === sb; }).length); });
  }
  var rf = $("reff"); rf.textContent = "";
  if (filter === "CLOTHING") {
    var all = mk("button", "chip", "All refs"); all.type = "button"; all.setAttribute("aria-pressed", refF === "ALL");
    all.onclick = function () { refF = "ALL"; pgN = 0; render(); }; rf.appendChild(all);
    REFS.forEach(function (r) {
      var b = mk("button", "rf"); b.type = "button"; b.title = r.name; b.setAttribute("aria-pressed", refF === r.id);
      var im = mk("img"); im.src = r.img; im.alt = r.name;
      var cnt = notes.filter(function (n) { return n.cat === "CLOTHING" && n.ref === r.id; }).length;
      b.append(im, mk("span", null, "Ref " + r.id + " · " + cnt));
      b.onclick = function () { refF = r.id; pgN = 0; render(); }; rf.appendChild(b);
    });
  }
}
function render() {
  buildFilters();
  var s = shown();
  $("total").textContent = "(" + s.length + ")";
  $("copyAll").style.display = s.length ? "" : "none";
  $("copyAll").textContent = "Copy all " + s.length + " shown";
  var host = $("list");
  if (!s.length) { host.textContent = ""; $("pgN").textContent = ""; host.appendChild(mk("p", "empty", "No notes here yet.")); return; }
  paged(host, s, innerWidth < 860 ? 192 : 150, 8, pgN, function (p) { pgN = p; render(); }, $("pgN"), function (n) {
    var el = mk("article", "note " + (CATS[n.cat] ? CATS[n.cat].key : ""));
    var nb = mk("div", "nb");
    var tag = mk("div", "tag");
    if (n.cat) { tag.appendChild(mk("span", "cc", n.cat)); if (n.sub) tag.appendChild(mk("b", null, n.sub)); } else tag.appendChild(mk("span", "cc", "No category"));
    nb.appendChild(tag);
    var t = mk("p", "t"); highlight(t, n.text); t.title = "Tap to copy: " + n.text;
    var doCopy = async function (btn) {
      var ok = await copyText(n.text); toast(ok ? "Copied" : "Copy failed");
      if (btn) { btn.textContent = ok ? "Copied ✓" : "Failed"; btn.classList.toggle("done", ok); setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1200); }
    };
    nb.appendChild(t);
    var meta = mk("div", "meta"), who = mk("span", "who"), dot = mk("span", "dot"); dot.style.background = hue(n.by || "?");
    who.append(dot, document.createTextNode((n.by || "?") + " · " + new Date(n.ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " · " + wc(n.text) + " words"));
    var acts = mk("div", "acts"), cp = mk("button", "sm cp", "Copy"); cp.type = "button";
    cp.onclick = function () { doCopy(cp); }; t.onclick = function () { doCopy(null); };
    var del = mk("button", "sm del", "✕"); del.type = "button"; del.title = "Delete";
    del.onclick = function () {
      if (!del.classList.contains("armed")) { del.classList.add("armed"); del.textContent = "Sure?"; setTimeout(function () { del.classList.remove("armed"); del.textContent = "✕"; }, 2200); return; }
      Promise.resolve().then(function () { return store.delNote(n.id); }).catch(function () { toast("Could not delete"); });
    };
    acts.append(cp, del); meta.append(who, acts); nb.appendChild(meta);
    el.appendChild(nb);
    var r = n.ref ? refById(n.ref) : null;
    if (r) {
      var th = mk("button", "th"); th.type = "button"; th.title = "Reference " + r.id + ": " + r.name;
      var im = mk("img"); im.src = r.img; im.alt = r.name; th.append(im, mk("span", null, "Ref " + r.id));
      th.onclick = function () { showRef(r); };
      el.appendChild(th);
    }
    return el;
  });
}
$("copyAll").onclick = async function () { var ok = await copyText(shown().map(function (n) { return n.text; }).join("\n")); toast(ok ? "Copied " + shown().length + " notes" : "Copy failed"); };
$("lb").onclick = function () { $("lb").classList.remove("on"); };

/* ---------- SOP dialog + mobile tabs ---------- */
(function () { var box = $("sopBox"); Object.keys(SOP).forEach(function (k) { box.appendChild(mk("h3", null, k)); var u = mk("ul"); SOP[k].forEach(function (t) { u.appendChild(mk("li", null, t)); }); box.appendChild(u); }); })();
$("sopBtn").onclick = function () { $("ov").classList.add("on"); };
$("ovx").onclick = function () { $("ov").classList.remove("on"); };
$("ov").onclick = function (e) { if (e.target === $("ov")) $("ov").classList.remove("on"); };
function tab(t) { $("app").dataset.tab = t; $("tabW").setAttribute("aria-selected", t === "write"); $("tabN").setAttribute("aria-selected", t === "notes"); requestAnimationFrame(function () { render(); renderSug(); }); }
$("tabW").onclick = function () { tab("write"); }; $("tabN").onclick = function () { tab("notes"); };
if (window.ResizeObserver) { var ro = new ResizeObserver(function () { render(); renderSug(); }); ro.observe($("list")); ro.observe($("tpls")); }
else addEventListener("resize", function () { render(); renderSug(); });

/* ---------- room + storage ---------- */
function onData(d) { notes = d.notes; custom = d.tpls; render(); renderSug(); }
function onStatus(s) {
  var b = $("status");
  var map = {
    local: ["this device only", ""],
    live: ["● " + (room || "live"), "live"],
    denied: ["⚠ rules block access", "bad"],
    error: ["⚠ can’t reach Firebase", "bad"],
    connecting: ["connecting…", ""]
  };
  var m = map[s] || map.local; b.textContent = m[0]; b.className = "status" + (m[1] ? " " + m[1] : "");
  if (s === "denied") toast("Firestore rules are blocking this. See README step 3.");
}
async function connect() {
  if (store) store.close();
  if (!room) { store = window.makeLocalStore(onData, onStatus); return; }
  onStatus("connecting");
  try { store = await window.makeFirestoreStore(room, onData, onStatus); }
  catch (e) { store = window.makeLocalStore(onData, function () {}); onStatus("error"); }
}
function openRoom() { $("roomIn").value = room; $("roomErr").textContent = ""; $("roomOv").classList.add("on"); setTimeout(function () { $("roomIn").focus(); }, 30); }
$("status").onclick = openRoom;
$("roomX").onclick = function () { $("roomOv").classList.remove("on"); };
$("roomLocal").onclick = function () { room = ""; ls("np_room", null); ls("np_local", "1"); $("roomOv").classList.remove("on"); connect(); };
function joinRoom() {
  var v = $("roomIn").value.trim().toLowerCase().replace(/\s+/g, "-");
  if (!/^[a-z0-9_-]{8,40}$/.test(v)) { $("roomErr").textContent = "Use 8–40 letters, numbers, - or _ (no spaces)."; return; }
  room = v; ls("np_room", v); ls("np_local", null); $("roomOv").classList.remove("on"); connect();
}
$("roomGo").onclick = joinRoom;
$("roomIn").addEventListener("keydown", function (e) { if (e.key === "Enter") joinRoom(); });

buildCats(); buildSubs(); buildRefs(); buildWords(); update(); render(); renderSug();
connect();
if (!room && !ls("np_local")) openRoom();
})();
