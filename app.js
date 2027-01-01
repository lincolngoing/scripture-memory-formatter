(() => {
  "use strict";

  const PAGE_SIZES_IN = {
    letter: [8.5, 11.0], a4: [8.2677, 11.6929], half_letter: [5.5, 8.5],
    trade_6x9: [6.0, 9.0], a5: [5.8268, 8.2677], legal: [8.5, 14.0],
  };

  const DEFAULT_SETTINGS = {
    fontFamily: "Cambria", fontSize: 10.5, textColor: "#111111", lineSpacing: 1.12,
    paragraphSpacing: 0, firstLineIndent: 0.22, pageSize: "letter",
    marginTop: 0.55, marginBottom: 0.55, marginLeft: 0.65, marginRight: 0.65,
    columns: 1, columnGap: 0.3, align: "left", layoutMode: "paragraphs",
    chapterStyle: "inline_bold", chapterSizePct: 132, chapterColor: "#000000",
    verseNumbers: "superscript", hideVerseOne: true, spaceAfterVerse: false,
    verseSizePct: 65, verseBold: false, verseColor: "#111111",
    showHeadings: false, showTitle: false, redLetters: false, redLetterColor: "#9b1c1c",
    preservePoetry: true, chapterPageBreak: false, showPageNumbers: false,
    flPunctuation: true, flQuotes: true, flApostrophes: true,
    flSpacesBetweenLetters: false, flSpaceAfterPunct: false,
    flKeepHyphens: true, flKeepDigits: true, flCasing: "preserve",
    flKeepFirstWord: false, flShowEveryNthWord: 0,
    fillPage: false, cutoutMode: false, cutoutBack: "answer",
  };

  const DEFAULT_RECENT = ["John 14-17", "Psalm 23", "Matthew 5-7", "Romans 8", "1 Corinthians 13"];

  let state = {
    translations: [], selectedKey: "helloao::BSB",
    apiKeys: { esv: "", apibible: "" },
    recentSearches: [...DEFAULT_RECENT],
    settings: { ...DEFAULT_SETTINGS }, doc: null, zoom: 1.0, autoFit: true,
  };

  try {
    const saved = JSON.parse(localStorage.getItem("scriptureMemoryWebV1") || "null");
    if (saved) {
      if (saved.settings) state.settings = { ...DEFAULT_SETTINGS, ...saved.settings };
      if (saved.apiKeys) state.apiKeys = { ...state.apiKeys, ...saved.apiKeys };
      if (saved.selectedKey) state.selectedKey = saved.selectedKey;
      if (Array.isArray(saved.recentSearches) && saved.recentSearches.length) state.recentSearches = saved.recentSearches.slice(0, 6);
    }
  } catch {}

  const $ = (id) => document.getElementById(id);
  const saveState = () => {
    try { localStorage.setItem("scriptureMemoryWebV1", JSON.stringify({ settings: state.settings, apiKeys: state.apiKeys, selectedKey: state.selectedKey, recentSearches: state.recentSearches })); } catch {}
  };

  function renderRecentChips() {
    const box = $("recentChips");
    if (!box) return;
    box.innerHTML = "";
    for (const ref of state.recentSearches) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = ref;
      btn.addEventListener("click", () => { $("refInput").value = ref; fetchCurrent(false); });
      box.appendChild(btn);
    }
  }

  function recordRecentSearch(ref) {
    const clean = String(ref || "").trim();
    if (!clean) return;
    const low = clean.toLowerCase();
    state.recentSearches = [clean, ...state.recentSearches.filter((r) => r.toLowerCase() !== low)].slice(0, 6);
    saveState();
    renderRecentChips();
  }

  let toastTimer = null;
  function toast(msg, type = "") {
    const el = $("toast"); el.textContent = msg; el.className = "toast show" + (type ? " " + type : "");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
  }
  function showLoading(show, text = "Loading…") { $("loadingText").textContent = text; $("loadingOverlay").classList.toggle("show", show); }
  function showError(msg) { const el = $("errorBanner"); el.textContent = msg || ""; el.classList.toggle("show", Boolean(msg)); }
  function escHtml(str) { return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  const FL_QUOTES = new Set(['"', "'", "\u201c", "\u201d", "\u2018", "\u2019", "\u2039", "\u203a", "\u00ab", "\u00bb"]);
  const FL_OPEN = new Set(['"', "\u201c", "\u2018", "\u2039", "\u00ab", "(", "[", "{"]);
  const FL_CLOSE = new Set([...".,;:!?)]}\u201d\u2019\u203a\u00bb"]);
  const FL_RE = /(\s+)|(\p{L}+(?:['\u2019]\p{L}+)*)|(\d+(?:[.,:]\d+)*)|(.)/gu;

  function applyCase(str, c) { return c === "upper" ? str.toUpperCase() : (c === "lower" ? str.toLowerCase() : str); }

  function transformFirstLetters(text, wc, vw) {
    const s = state.settings;
    if (!text) return text;
    const everyNth = parseInt(s.flShowEveryNthWord, 10) || 0;
    const out = [];
    let prev = "";
    const maybeSpace = (next, ch = "") => {
      if (!out.length || prev === "qo" || next === "qc" || (next === "p" && FL_CLOSE.has(ch)) || next === "h" || prev === "h") return;
      if (prev === "p" && (s.flSpaceAfterPunct || s.flSpacesBetweenLetters)) { out.push(" "); return; }
      if (s.flSpacesBetweenLetters && (prev === "w" || prev === "qc")) out.push(" ");
    };
    FL_RE.lastIndex = 0;
    let m;
    while ((m = FL_RE.exec(text)) !== null) {
      if (m[1]) continue;
      if (m[2]) {
        const w = m[2]; wc.n += 1; vw.n += 1;
        const full = (s.flKeepFirstWord && vw.n === 1) || (everyNth > 0 && wc.n % everyNth === 0);
        maybeSpace("w");
        if (full) out.push(applyCase(w, s.flCasing));
        else {
          const ch = applyCase([...w][0], s.flCasing);
          out.push(s.flApostrophes && (w.includes("'") || w.includes("\u2019")) ? ch + (w.includes("\u2019") ? "\u2019" : "'") : ch);
        }
        prev = "w";
      } else if (m[3] && s.flKeepDigits) { maybeSpace("w"); out.push(m[3]); prev = "w"; }
      else if (m[4]) {
        const c = m[4];
        if (FL_QUOTES.has(c)) {
          if (s.flQuotes) { const o = FL_OPEN.has(c); maybeSpace(o ? "qo" : "qc", c); out.push(c); prev = o ? "qo" : "qc"; }
        } else if (c === "-" || c === "\u2010" || c === "\u2011") {
          if (s.flKeepHyphens) { out.push(c); prev = "h"; }
        } else if (s.flPunctuation) { maybeSpace("p", c); out.push(c); prev = "p"; }
      }
    }
    return out.join("");
  }

  async function refreshTranslations() {
    try {
      state.translations = await BibleClient.loadTranslations(state.apiKeys);
      const eng = state.translations.filter((t) => t.language === "eng").length;
      $("langFilter").options[0].textContent = `English (${eng})`;
      $("langFilter").options[1].textContent = `All (${state.translations.length})`;
      const kCount = (state.apiKeys.esv ? 1 : 0) + (state.apiKeys.apibible ? 1 : 0);
      $("apiKeyStatusBadge").innerHTML = kCount ? `<span class="badge-saved">${kCount} saved</span>` : "";
      renderTranslations();
    } catch (e) { showError("Could not load translations: " + e.message); }
  }

  function renderTranslations() {
    const sel = $("translationSelect");
    const q = $("translationSearch").value.trim().toLowerCase();
    const lang = $("langFilter").value;
    const list = state.translations.filter((t) => {
      if (lang === "eng" && t.language !== "eng") return false;
      if (!q) return true;
      return `${t.shortName} ${t.name} ${t.id} ${t.languageName}`.toLowerCase().includes(q);
    }).slice(0, 300);
    sel.innerHTML = "";
    for (const t of list) {
      const k = `${t.source}::${t.id}`;
      const o = document.createElement("option");
      o.value = k;
      o.textContent = `${t.shortName} — ${t.name}${t.source === "esv" ? " ★" : ""}${lang === "all" && t.languageName ? ` [${t.languageName}]` : ""}`;
      if (k === state.selectedKey) o.selected = true;
      sel.appendChild(o);
    }
  }

  async function fetchCurrent(silent = false) {
    showError("");
    const key = $("translationSelect").value || state.selectedKey || "helloao::BSB";
    const [source, id] = key.split("::");
    const ref = $("refInput").value.trim();
    if (!ref) return showError("Enter a passage reference.");
    state.selectedKey = key; saveState();
    if (!silent) showLoading(true, `Getting ${ref}…`);
    try {
      state.doc = await BibleClient.fetchPassage(source, id, ref, state.apiKeys);
      if (!silent) recordRecentSearch(state.doc.reference || ref);
      renderPreview();
      if (!silent) toast(`Loaded ${state.doc.reference} (${state.doc.translation.shortName})`, "success");
    } catch (e) { showError(e.message); if (!silent) toast(e.message, "error"); }
    finally { showLoading(false); }
  }

  function splitCards(doc, n = 8) {
    const vs = [];
    for (const ch of doc.chapters || []) {
      let cur = null;
      for (const b of ch.blocks || []) if (b.type === "paragraph") for (const r of b.runs) {
        if (r.verse !== null && r.verse !== undefined) { cur = { bookName: ch.bookName || "", chapter: ch.number, verse: r.verse, runs: [] }; vs.push(cur); }
        if (cur) cur.runs.push(r);
      }
    }
    if (!vs.length) return Array.from({ length: n }, (_, i) => ({ index: i + 1, label: "", verses: [] }));
    const k = Math.min(n, vs.length);
    const w = vs.map((v) => v.runs.reduce((a, r) => a + (r.text || "").length, 0) + 10);
    const target = w.reduce((a, b) => a + b, 0) / k;
    const chunks = []; let cur = [], acc = 0;
    vs.forEach((v, i) => {
      cur.push(v); acc += w[i];
      if (k - chunks.length - 1 > 0 && (acc >= target || vs.length - i - 1 === k - chunks.length - 1)) { chunks.push(cur); cur = []; acc = 0; }
    });
    if (cur.length) chunks.push(cur);
    while (chunks.length < n) chunks.push([]);
    const lbl = (arr) => {
      if (!arr.length) return "";
      const f = arr[0], l = arr[arr.length - 1];
      const b1 = f.bookName === "Psalms" ? "Psalm" : f.bookName, b2 = l.bookName === "Psalms" ? "Psalm" : l.bookName;
      if (b1 === b2 && f.chapter === l.chapter) return f.verse === l.verse ? `${b1} ${f.chapter}:${f.verse}` : `${b1} ${f.chapter}:${f.verse}\u2013${l.verse}`;
      return b1 === b2 ? `${b1} ${f.chapter}:${f.verse}\u2013${l.chapter}:${l.verse}` : `${b1} ${f.chapter}:${f.verse} \u2013 ${b2} ${l.chapter}:${l.verse}`;
    };
    return chunks.slice(0, n).map((arr, i) => ({ index: i + 1, label: lbl(arr), verses: arr }));
  }

  function cardFontPt(len, cw, ch, isFl, maxPt) {
    if (len <= 0) return maxPt;
    const est = Math.sqrt((Math.max(60, (cw - 0.3) * 72) * Math.max(50, (ch - 0.44) * 72)) / (len * (isFl ? 0.6 : 0.56)));
    return Math.max(5.2, Math.min(maxPt, Math.round(est * 2) / 2));
  }

  function buildFragmentHtml(inline = false) {
    const doc = state.doc, s = state.settings;
    if (!doc) return "";
    const fontStack = `"${s.fontFamily}", Cambria, Georgia, "Times New Roman", serif`;
    const flTight = !s.flSpacesBetweenLetters && !s.flSpaceAfterPunct;
    const wc = { n: 0 }, vw = { n: 0 };
    const vW = s.verseBold ? "700" : "400";
    const pBase = `font-family:${escHtml(fontStack)};font-size:${s.fontSize}pt;line-height:${s.lineSpacing};color:${s.textColor};text-align:${s.align};margin:0 0 ${s.paragraphSpacing}pt 0;padding:0;`;

    const runHtml = (r, chNum, isFirst, chPend) => {
      let out = "";
      if (r.verse !== null && r.verse !== undefined) vw.n = 0;
      if (r.lineBreakBefore && s.preservePoetry && s.layoutMode === "paragraphs" && !isFirst) out += "<br>";
      else if (r.needsSpaceBefore && !isFirst && !chPend && !flTight) out += " ";
      if (chPend && (s.chapterStyle === "inline_bold" || s.chapterStyle === "drop_cap")) {
        const st = s.chapterStyle === "drop_cap" ? `font-size:${(s.fontSize * 2.55).toFixed(2)}pt;font-weight:700;color:${s.chapterColor};line-height:0.82;padding-right:0.06in;` : `font-size:${s.chapterSizePct}%;font-weight:700;color:${s.chapterColor};line-height:0.9;margin-right:0.1em;`;
        out += `<span class="${s.chapterStyle === "drop_cap" ? "ch-num drop-cap" : "ch-num"}" style="${st}">${chNum}</span>`;
        if (s.spaceAfterVerse && s.verseNumbers !== "hidden") out += " ";
        chPend = false;
      }
      if (r.verse !== null && r.verse !== undefined && s.verseNumbers !== "hidden" && !(s.hideVerseOne && r.verse === 1 && s.chapterStyle !== "hidden")) {
        if (s.verseNumbers === "superscript") { out += `<sup class="vnum" style="font-size:${s.verseSizePct}%;font-weight:${vW};color:${s.verseColor};vertical-align:super;line-height:0;">${r.verse}</sup>`; if (s.spaceAfterVerse) out += " "; }
        else out += `<span style="font-size:${s.verseSizePct}%;font-weight:${vW};color:${s.verseColor};">${s.spaceAfterVerse ? r.verse : `[${r.verse}]`}</span> `;
      }
      if (r.text) { const t = escHtml(transformFirstLetters(r.text, wc, vw)); out += s.redLetters && r.wordsOfJesus ? `<span style="color:${s.redLetterColor}">${t}</span>` : t; }
      return [out, chPend];
    };

    const parts = [];
    if (s.showTitle) parts.push(`<div class="doc-title" style="font-size:${(s.fontSize * 1.35).toFixed(2)}pt;font-weight:700;color:${s.chapterColor};margin:0 0 ${(s.fontSize * 0.9).toFixed(2)}pt 0;">${escHtml(doc.reference)} (${escHtml(doc.translation?.shortName || "")})</div>`);
    (doc.chapters || []).forEach((ch, ci) => {
      const chNum = ch.number ?? ci + 1;
      let chPend = s.chapterStyle === "inline_bold" || s.chapterStyle === "drop_cap";
      if (s.chapterPageBreak && ci > 0 && !inline) parts.push('<div class="chapter-divider"></div>');
      if (s.chapterStyle === "heading") parts.push(`<div class="ch-heading" style="font-size:${s.chapterSizePct}%;color:${s.chapterColor};margin:${ci > 0 ? s.fontSize : 0}pt 0 ${s.fontSize * 0.35}pt 0;">Chapter ${chNum}</div>`);
      for (const blk of ch.blocks || []) {
        if (blk.type === "heading") { if (s.showHeadings) parts.push(`<div class="sec-heading" style="color:${s.chapterColor};margin:${s.fontSize * 0.75}pt 0 ${s.fontSize * 0.2}pt 0;">${escHtml(blk.text)}</div>`); continue; }
        let p = "";
        blk.runs.forEach((r, ri) => { const [h, np] = runHtml(r, chNum, ri === 0, chPend); p += h; chPend = np; });
        if (p) parts.push(`<p style="${pBase}text-indent:${(blk.isChapterStart || (blk.isPoetry && s.preservePoetry) || s.layoutMode !== "paragraphs") ? 0 : s.firstLineIndent}in;">${p}</p>`);
      }
    });
    return inline ? `<div style="font-family:${escHtml(fontStack)};font-size:${s.fontSize}pt;line-height:${s.lineSpacing};">${parts.join("")}</div>` : parts.join("");
  }

  function buildPlainText() {
    if (!state.doc) return "";
    const s = state.settings, flTight = !s.flSpacesBetweenLetters && !s.flSpaceAfterPunct, wc = { n: 0 }, vw = { n: 0 }, out = [];
    (state.doc.chapters || []).forEach((ch) => {
      let chPend = s.chapterStyle === "inline_bold" || s.chapterStyle === "drop_cap";
      for (const blk of ch.blocks || []) {
        if (blk.type === "heading") { if (s.showHeadings) out.push(blk.text); continue; }
        let p = "";
        for (const r of blk.runs) {
          if (r.verse !== null && r.verse !== undefined) vw.n = 0;
          if (r.needsSpaceBefore && p && !flTight) p += " ";
          if (chPend) { p += flTight ? `${ch.number}` : `${ch.number} `; chPend = false; }
          if (r.verse !== null && r.verse !== undefined && s.verseNumbers !== "hidden" && !(s.hideVerseOne && r.verse === 1 && s.chapterStyle !== "hidden")) p += `${r.verse}${s.spaceAfterVerse ? " " : ""}`;
          if (r.text) p += transformFirstLetters(r.text, wc, vw);
        }
        if (p.trim()) out.push(p.trim());
      }
      out.push("");
    });
    return out.join("\n").trim();
  }

  function renderCutoutSheet(cards, isBack, cwIn, chIn) {
    const s = state.settings, trShort = state.doc.translation?.shortName || "";
    const mode = isBack ? s.cutoutBack : "first_letter";
    const flTight = !s.flSpacesBetweenLetters && !s.flSpaceAfterPunct;
    const vW = s.verseBold ? "700" : "400";
    const cells = [];
    for (let row = 0; row < 4; row++) {
      for (const ci of (isBack ? [row * 2 + 1, row * 2] : [row * 2, row * 2 + 1])) {
        const card = cards[ci];
        const hdr = card.label ? `<div class="cutout-hdr" style="color:${s.chapterColor}">${escHtml(card.label)}${trShort ? ` (${escHtml(trShort)})` : ""}</div>` : "";
        if (mode === "blank" || !card.verses.length) { cells.push(`<div class="cutout-card">${hdr}<div class="cutout-body"></div></div>`); continue; }
        const useFl = mode === "first_letter", wc = { n: 0 }, vw = { n: 0 };
        let tLen = 0;
        for (const v of card.verses) { vw.n = 0; for (const r of v.runs) tLen += (useFl ? transformFirstLetters(r.text || "", wc, vw) : (r.text || "")).length + 1; }
        const szPt = cardFontPt(tLen, cwIn, chIn, useFl, useFl ? 10.5 : 9.0);
        const wc2 = { n: 0 }, vw2 = { n: 0 };
        let parts = [], prevCh = null;
        card.verses.forEach((v, vi) => {
          vw2.n = 0;
          if (vi > 0 && !(flTight && useFl)) parts.push(" ");
          if (prevCh !== v.chapter && s.chapterStyle !== "hidden") { parts.push(`<span class="ch-num" style="font-size:120%;color:${s.chapterColor}">${v.chapter}</span>`); if (s.spaceAfterVerse || !useFl) parts.push(" "); prevCh = v.chapter; }
          if (s.verseNumbers !== "hidden" && !(s.hideVerseOne && v.verse === 1 && s.chapterStyle !== "hidden")) {
            if (s.verseNumbers === "superscript") { parts.push(`<sup class="vnum" style="font-size:${s.verseSizePct}%;font-weight:${vW};color:${s.verseColor}">${v.verse}</sup>`); if (s.spaceAfterVerse || !useFl) parts.push(" "); }
            else parts.push(`<span style="font-size:${s.verseSizePct}%;font-weight:${vW};color:${s.verseColor}">[${v.verse}]</span> `);
          }
          v.runs.forEach((r, ri) => {
            if (!r.text) return;
            if (ri > 0) { if (r.lineBreakBefore) parts.push(useFl ? " " : "<br>"); else if (r.needsSpaceBefore && !(flTight && useFl)) parts.push(" "); }
            const t = escHtml(useFl ? transformFirstLetters(r.text, wc2, vw2) : r.text);
            parts.push(s.redLetters && r.wordsOfJesus ? `<span style="color:${s.redLetterColor}">${t}</span>` : t);
          });
        });
        cells.push(`<div class="cutout-card">${hdr}<div class="cutout-body" style="font-size:${szPt}pt;line-height:${s.lineSpacing};text-align:${s.align};color:${s.textColor}">${parts.join("")}</div></div>`);
      }
    }
    return `<div class="cutout-grid">${cells.join("")}</div>`;
  }

  function runFillPage() {
    if (!state.doc || state.settings.cutoutMode) return;
    const s = state.settings, [, ph] = PAGE_SIZES_IN[s.pageSize] || [8.5, 11.0];
    const paper = $("paper"), inner = $("paperInner"), targetH = Math.floor(ph * 96);
    let lo = 5, hi = 40, best = 5;
    paper.style.minHeight = "0";
    for (let i = 0; i < 14; i++) {
      const mid = Math.round(((lo + hi) / 2) * 4) / 4;
      s.fontSize = mid; paper.style.fontSize = `${mid}pt`; inner.innerHTML = buildFragmentHtml(false);
      if (paper.scrollHeight <= targetH - 4) { best = mid; lo = mid + 0.25; } else hi = mid - 0.25;
      if (hi < lo) break;
    }
    s.fontSize = best; paper.style.fontSize = `${best}pt`; paper.style.minHeight = `${ph}in`; inner.innerHTML = buildFragmentHtml(false);
    $("fontSize").value = Math.min(30, Math.max(5, best)); $("fontSizeNum").value = best; $("fontSizeLbl").textContent = `${best} pt`;
  }

  function renderPreview() {
    const s = state.settings, paper = $("paper"), inner = $("paperInner"), back = $("paperBack"), tag = $("backSheetTag");
    const [pw, ph] = PAGE_SIZES_IN[s.pageSize] || [8.5, 11.0];
    $("makeCutoutsBtn").classList.toggle("active", Boolean(s.cutoutMode));
    $("fillPageBtn").classList.toggle("active", Boolean(s.fillPage) && !s.cutoutMode);
    $("fillSizeTag").classList.toggle("hidden", !s.fillPage || s.cutoutMode);
    $("cutoutBar").classList.toggle("show", Boolean(s.cutoutMode));
    if (!state.doc) return;

    if (s.cutoutMode) {
      const m = 0.25, cw = (pw - 2 * m) / 2, ch = (ph - 2 * m) / 4, cards = splitCards(state.doc, 8);
      [paper, back].forEach((el) => { el.style.width = `${pw}in`; el.style.height = `${ph}in`; el.style.minHeight = `${ph}in`; el.style.padding = `${m}in`; el.style.fontFamily = `"${s.fontFamily}", Cambria, Georgia, serif`; });
      inner.style.columnCount = ""; inner.innerHTML = renderCutoutSheet(cards, false, cw, ch);
      $("paperBackInner").innerHTML = renderCutoutSheet(cards, true, cw, ch);
      back.classList.remove("hidden"); tag.classList.remove("hidden");
      $("statsPill").innerHTML = `<strong>${escHtml(state.doc.reference)}</strong> · 8 Cutout Cards`;
      $("pageGuideNote").textContent = `Double-sided 8-card cutout (${cw.toFixed(2)}" × ${ch.toFixed(2)}")`;
      if (state.autoFit) fitZoom(); else applyZoom();
      return;
    }

    back.classList.add("hidden"); tag.classList.add("hidden");
    paper.style.width = `${pw}in`; paper.style.height = "auto"; paper.style.minHeight = `${ph}in`;
    paper.style.padding = `${s.marginTop}in ${s.marginRight}in ${s.marginBottom}in ${s.marginLeft}in`;
    paper.style.fontFamily = `"${s.fontFamily}", Cambria, Georgia, serif`;
    paper.style.fontSize = `${s.fontSize}pt`; paper.style.lineHeight = String(s.lineSpacing);
    paper.style.color = s.textColor; paper.style.textAlign = s.align;
    inner.style.columnCount = s.columns > 1 ? String(s.columns) : ""; inner.style.columnGap = s.columns > 1 ? `${s.columnGap}in` : "";
    inner.innerHTML = buildFragmentHtml(false);
    if (s.fillPage) runFillPage();
    requestAnimationFrame(() => {
      const pgs = Math.max(1, Math.ceil((paper.scrollHeight - 4) / (ph * 96)));
      $("statsPill").innerHTML = `<strong>${escHtml(state.doc.reference)}</strong> (${escHtml(state.doc.translation?.shortName || "")}) · ${s.fontSize}pt · ~${pgs} pg`;
      $("pageGuideNote").textContent = `${s.pageSize.toUpperCase()} · ${s.fontFamily} ${s.fontSize}pt · ~${pgs} ${pgs === 1 ? "page" : "pages"}`;
      if (state.autoFit) fitZoom(); else applyZoom();
    });
  }

  function applyZoom() { $("pageScaler").style.transform = `scale(${state.zoom})`; $("zoomVal").textContent = `${Math.round(state.zoom * 100)}%`; }
  function fitZoom() { const [pw] = PAGE_SIZES_IN[state.settings.pageSize] || [8.5, 11]; state.zoom = Math.min(1.2, Math.max(0.42, (Math.max(300, $("canvas").clientWidth - 64)) / (pw * 96))); applyZoom(); }

  function syncControls() {
    const s = state.settings;
    ["flPunctuation","flQuotes","flApostrophes","flKeepHyphens","flKeepDigits","flSpacesBetweenLetters","flSpaceAfterPunct","flKeepFirstWord","fillPage","verseBold","hideVerseOne","spaceAfterVerse","showHeadings","showTitle","redLetters","preservePoetry","chapterPageBreak","showPageNumbers"].forEach((id) => { if ($(id)) $(id).checked = Boolean(s[id]); });
    $("flShowEveryNthWord").value = parseInt(s.flShowEveryNthWord, 10) || 0;
    $("fontSelect").value = [...$("fontSelect").options].some((o) => o.value === s.fontFamily) ? s.fontFamily : "__custom__";
    $("fontSize").value = Math.min(30, Math.max(5, s.fontSize)); $("fontSizeNum").value = s.fontSize; $("fontSizeLbl").textContent = `${s.fontSize} pt`;
    $("lineSpacing").value = s.lineSpacing; $("lineSpacingLbl").textContent = Number(s.lineSpacing).toFixed(2);
    $("textColor").value = s.textColor; $("verseSizePct").value = s.verseSizePct; $("verseSizeLbl").textContent = `${s.verseSizePct}%`;
    $("verseColor").value = s.verseColor; $("chapterStyle").value = s.chapterStyle; $("chapterSizePct").value = s.chapterSizePct;
    $("chapterSizeLbl").textContent = `${s.chapterSizePct}%`; $("chapterColor").value = s.chapterColor;
    $("pageSize").value = s.pageSize; $("marginTop").value = s.marginTop; $("marginBottom").value = s.marginBottom;
    $("marginLeft").value = s.marginLeft; $("marginRight").value = s.marginRight; $("firstLineIndent").value = s.firstLineIndent;
    $("paragraphSpacing").value = s.paragraphSpacing; $("columnGap").value = s.columnGap; $("cutoutBackSelect").value = s.cutoutBack;
    document.querySelectorAll("#flCasingSeg button").forEach((b) => b.classList.toggle("active", b.dataset.case === s.flCasing));
    document.querySelectorAll("#alignSeg button").forEach((b) => b.classList.toggle("active", b.dataset.align === s.align));
    document.querySelectorAll("#layoutSeg button").forEach((b) => b.classList.toggle("active", b.dataset.layout === s.layoutMode));
    document.querySelectorAll("#verseSeg button").forEach((b) => b.classList.toggle("active", b.dataset.verse === s.verseNumbers));
    document.querySelectorAll("#colSeg button").forEach((b) => b.classList.toggle("active", Number(b.dataset.col) === Number(s.columns)));
  }

  function updateSetting(patch) { Object.assign(state.settings, patch); saveState(); syncControls(); renderPreview(); }

  // Bindings
  $("langFilter").addEventListener("change", renderTranslations);
  $("translationSearch").addEventListener("input", renderTranslations);
  $("translationSelect").addEventListener("change", () => { state.selectedKey = $("translationSelect").value; saveState(); fetchCurrent(false); });
  $("refInput").addEventListener("keydown", (e) => { if (e.key === "Enter") fetchCurrent(false); });
  $("fetchBtn").addEventListener("click", () => fetchCurrent(false));
  $("saveKeysBtn").addEventListener("click", async () => {
    const e = $("esvKeyInput").value.trim(), a = $("apibibleKeyInput").value.trim();
    if (e) state.apiKeys.esv = e; if (a) state.apiKeys.apibible = a;
    $("esvKeyInput").value = ""; $("apibibleKeyInput").value = "";
    saveState(); await refreshTranslations();
    if (e) { state.selectedKey = "esv::ESV"; renderTranslations(); saveState(); }
    toast("API keys saved in browser!", "success");
  });
  $("openEsvBtn").addEventListener("click", () => window.open(`https://www.esv.org/${encodeURIComponent(($("refInput").value || "").trim().replace(/\s+/g, "+")).replace(/%2B/gi, "+")}/`, "_blank", "noopener"));
  $("pasteClipboardBtn").addEventListener("click", async () => {
    try { const clip = await navigator.clipboard.readText(); if (clip.trim()) { $("customText").value = clip; state.doc = BibleClient.parseCustomText(clip, $("refInput").value.trim() || "Passage", $("customTransLabel").value.trim() || "ESV"); recordRecentSearch(state.doc.reference); renderPreview(); toast("Formatted pasted text!", "success"); } }
    catch { $("customText").focus(); toast("Press Ctrl+V inside the box."); }
  });
  $("customText").addEventListener("paste", () => setTimeout(() => { if ($("customText").value.trim()) { try { state.doc = BibleClient.parseCustomText($("customText").value, $("refInput").value.trim() || "Passage", $("customTransLabel").value.trim() || "ESV"); recordRecentSearch(state.doc.reference); renderPreview(); toast("Formatted pasted text!", "success"); } catch (err) { showError(err.message); } } }, 30));

  ["flPunctuation","flQuotes","flApostrophes","flKeepHyphens","flKeepDigits","flSpacesBetweenLetters","flSpaceAfterPunct","flKeepFirstWord","fillPage","verseBold","hideVerseOne","spaceAfterVerse","showHeadings","showTitle","redLetters","preservePoetry","chapterPageBreak","showPageNumbers"].forEach((id) => $(id).addEventListener("change", () => updateSetting({ [id]: $(id).checked })));
  $("flShowEveryNthWord").addEventListener("input", () => updateSetting({ flShowEveryNthWord: Math.max(0, parseInt($("flShowEveryNthWord").value, 10) || 0) }));
  document.querySelectorAll("#flCasingSeg button").forEach((b) => b.addEventListener("click", () => updateSetting({ flCasing: b.dataset.case })));
  document.querySelectorAll("#alignSeg button").forEach((b) => b.addEventListener("click", () => updateSetting({ align: b.dataset.align })));
  document.querySelectorAll("#layoutSeg button").forEach((b) => b.addEventListener("click", () => updateSetting({ layoutMode: b.dataset.layout })));
  document.querySelectorAll("#verseSeg button").forEach((b) => b.addEventListener("click", () => updateSetting({ verseNumbers: b.dataset.verse })));
  document.querySelectorAll("#colSeg button").forEach((b) => b.addEventListener("click", () => updateSetting({ columns: parseInt(b.dataset.col, 10) })));
  $("fillPageBtn").addEventListener("click", () => updateSetting({ cutoutMode: false, fillPage: !state.settings.fillPage }));
  $("makeCutoutsBtn").addEventListener("click", () => updateSetting({ cutoutMode: !state.settings.cutoutMode }));
  $("exitCutoutsBtn").addEventListener("click", () => updateSetting({ cutoutMode: false }));
  $("cutoutBackSelect").addEventListener("change", () => updateSetting({ cutoutBack: $("cutoutBackSelect").value }));
  $("fontSelect").addEventListener("change", () => { if ($("fontSelect").value === "__custom__") { $("customFontInput").classList.remove("hidden"); $("customFontInput").focus(); } else { $("customFontInput").classList.add("hidden"); updateSetting({ fontFamily: $("fontSelect").value }); } });
  $("customFontInput").addEventListener("input", () => { if ($("customFontInput").value.trim()) updateSetting({ fontFamily: $("customFontInput").value.trim() }); });
  $("fontSize").addEventListener("input", () => updateSetting({ fillPage: false, fontSize: parseFloat($("fontSize").value) }));
  $("fontSizeNum").addEventListener("change", () => updateSetting({ fillPage: false, fontSize: Math.min(40, Math.max(5, parseFloat($("fontSizeNum").value) || 10.5)) }));
  $("lineSpacing").addEventListener("input", () => updateSetting({ lineSpacing: parseFloat($("lineSpacing").value) }));
  $("textColor").addEventListener("input", () => updateSetting({ textColor: $("textColor").value }));
  $("verseSizePct").addEventListener("input", () => updateSetting({ verseSizePct: parseInt($("verseSizePct").value, 10) }));
  $("verseColor").addEventListener("input", () => updateSetting({ verseColor: $("verseColor").value }));
  $("chapterStyle").addEventListener("change", () => updateSetting({ chapterStyle: $("chapterStyle").value }));
  $("chapterSizePct").addEventListener("input", () => updateSetting({ chapterSizePct: parseInt($("chapterSizePct").value, 10) }));
  $("chapterColor").addEventListener("input", () => updateSetting({ chapterColor: $("chapterColor").value }));
  $("pageSize").addEventListener("change", () => updateSetting({ pageSize: $("pageSize").value }));
  ["marginTop","marginBottom","marginLeft","marginRight","firstLineIndent","paragraphSpacing","columnGap"].forEach((id) => $(id).addEventListener("input", () => { const v = parseFloat($(id).value); if (!Number.isNaN(v)) updateSetting({ [id]: Math.max(0, v) }); }));
  document.querySelectorAll(".chip[data-margin]").forEach((c) => c.addEventListener("click", () => { const [t, b, l, r] = c.dataset.margin.split(",").map(Number); updateSetting({ marginTop: t, marginBottom: b, marginLeft: l, marginRight: r }); }));

  $("zoomOutBtn").addEventListener("click", () => { state.autoFit = false; state.zoom = Math.max(0.4, state.zoom - 0.1); applyZoom(); });
  $("zoomInBtn").addEventListener("click", () => { state.autoFit = false; state.zoom = Math.min(2, state.zoom + 0.1); applyZoom(); });
  $("zoomVal").addEventListener("click", () => { state.autoFit = true; fitZoom(); });
  window.addEventListener("resize", () => { if (state.autoFit) fitZoom(); });

  $("copyRichBtn").addEventListener("click", async () => {
    if (!state.doc) return toast("Load a passage first.", "error");
    try { await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([buildFragmentHtml(true)], { type: "text/html" }), "text/plain": new Blob([buildPlainText()], { type: "text/plain" }) })]); toast("Copied formatted text!", "success"); }
    catch { toast("Copy failed.", "error"); }
  });
  $("copyPlainBtn").addEventListener("click", async () => {
    if (!state.doc) return toast("Load a passage first.", "error");
    await navigator.clipboard.writeText(buildPlainText()); toast("Copied plain text!", "success");
  });
  $("downloadDocxBtn").addEventListener("click", () => {
    if (!state.doc) return toast("Load a passage first.", "error");
    const blob = DocxBuilder.buildDocx(state.doc, state.settings, PAGE_SIZES_IN, transformFirstLetters, splitCards, cardFontPt);
    const fname = `${state.doc.reference} (${state.doc.translation?.shortName || ""})${state.settings.cutoutMode ? " - Cutouts" : ""}.docx`.replace(/[<>:"/\\|?*]+/g, "");
    const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
    toast(`Downloaded ${fname}`, "success");
  });
  $("printBtn").addEventListener("click", () => window.print());

  syncControls();
  renderRecentChips();
  (async () => { await refreshTranslations(); await fetchCurrent(true); })();
})();
