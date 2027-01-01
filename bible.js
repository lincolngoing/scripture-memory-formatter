// Pure client-side Bible API client & passage parser for static website deployment.
window.BibleClient = (() => {
  "use strict";

  const HELLOAO_BASE = "https://bible.helloao.org/api";
  const PREFERRED = [
    "BSB", "eng_kjv", "eng_cpb", "ENGWEBP", "eng_asv", "eng_net", "eng_leb",
    "eng_lsv", "eng_ylt", "eng_msb", "eng_dby", "eng_dra", "eng_gnv",
    "eng_rv5", "eng_ulb", "eng_bbe", "eng_emtv", "eng_tnt", "eng_wyc2018",
  ];

  const BOOKS = [
    ["GEN","Genesis",50,["gen","ge","gn"]],["EXO","Exodus",40,["exo","exod","ex"]],
    ["LEV","Leviticus",27,["lev","le","lv"]],["NUM","Numbers",36,["num","nu","nm"]],
    ["DEU","Deuteronomy",34,["deu","deut","dt"]],["JOS","Joshua",24,["jos","josh"]],
    ["JDG","Judges",21,["jdg","judg","jg"]],["RUT","Ruth",4,["rut","ru"]],
    ["1SA","1 Samuel",31,["1sa","1sam","1 sam","1 samuel"]],["2SA","2 Samuel",24,["2sa","2sam","2 sam","2 samuel"]],
    ["1KI","1 Kings",22,["1ki","1kgs","1 kgs","1 kings"]],["2KI","2 Kings",25,["2ki","2kgs","2 kgs","2 kings"]],
    ["1CH","1 Chronicles",29,["1ch","1chr","1 chron","1 chronicles"]],["2CH","2 Chronicles",36,["2ch","2chr","2 chron","2 chronicles"]],
    ["EZR","Ezra",10,["ezr","ezra"]],["NEH","Nehemiah",13,["neh","ne"]],
    ["EST","Esther",10,["est","esth","es"]],["JOB","Job",42,["job","jb"]],
    ["PSA","Psalms",150,["psa","ps","psalm","psalms"]],["PRO","Proverbs",31,["pro","prov","pr"]],
    ["ECC","Ecclesiastes",12,["ecc","eccl","ec"]],["SNG","Song of Solomon",8,["sng","song","sos","song of songs","song of solomon"]],
    ["ISA","Isaiah",66,["isa","is"]],["JER","Jeremiah",52,["jer","je"]],
    ["LAM","Lamentations",5,["lam","la"]],["EZK","Ezekiel",48,["ezk","ezek","ez"]],
    ["DAN","Daniel",12,["dan","da"]],["HOS","Hosea",14,["hos","ho"]],
    ["JOL","Joel",3,["jol","joe"]],["AMO","Amos",9,["amo","am"]],
    ["OBA","Obadiah",1,["oba","obad","ob"]],["JON","Jonah",4,["jon","jnh"]],
    ["MIC","Micah",7,["mic","mc"]],["NAM","Nahum",3,["nam","nah"]],
    ["HAB","Habakkuk",3,["hab","hb"]],["ZEP","Zephaniah",3,["zep","zeph"]],
    ["HAG","Haggai",2,["hag","hg"]],["ZEC","Zechariah",14,["zec","zech"]],
    ["MAL","Malachi",4,["mal","ml"]],["MAT","Matthew",28,["mat","matt","mt"]],
    ["MRK","Mark",16,["mrk","mk","mr"]],["LUK","Luke",24,["luk","lk"]],
    ["JHN","John",21,["jhn","jn","joh","john"]],["ACT","Acts",28,["act","ac"]],
    ["ROM","Romans",16,["rom","ro","rm"]],["1CO","1 Corinthians",16,["1co","1cor","1 cor","1 corinthians"]],
    ["2CO","2 Corinthians",13,["2co","2cor","2 cor","2 corinthians"]],["GAL","Galatians",6,["gal","ga"]],
    ["EPH","Ephesians",6,["eph","ephes"]],["PHP","Philippians",4,["php","phil","pp"]],
    ["COL","Colossians",4,["col"]],["1TH","1 Thessalonians",5,["1th","1thess","1 thess","1 thessalonians"]],
    ["2TH","2 Thessalonians",3,["2th","2thess","2 thess","2 thessalonians"]],["1TI","1 Timothy",6,["1ti","1tim","1 tim","1 timothy"]],
    ["2TI","2 Timothy",4,["2ti","2tim","2 tim","2 timothy"]],["TIT","Titus",3,["tit","ti"]],
    ["PHM","Philemon",1,["phm","phlm","philem"]],["HEB","Hebrews",13,["heb","he"]],
    ["JAS","James",5,["jas","jam"]],["1PE","1 Peter",5,["1pe","1pet","1 pet","1 peter"]],
    ["2PE","2 Peter",3,["2pe","2pet","2 pet","2 peter"]],["1JN","1 John",5,["1jn","1jhn","1 jn","1 john"]],
    ["2JN","2 John",1,["2jn","2jhn","2 jn","2 john"]],["3JN","3 John",1,["3jn","3jhn","3 jn","3 john"]],
    ["JUD","Jude",1,["jud","jude"]],["REV","Revelation",22,["rev","re","revelations"]],
  ];

  const BY_CODE = Object.fromEntries(BOOKS.map(([c, n, ch]) => [c, { name: n, chs: ch }]));
  const SINGLE = new Set(BOOKS.filter((b) => b[2] === 1).map((b) => b[0]));
  const ALIAS = {};
  for (const [c, n, , list] of BOOKS) {
    ALIAS[c.toLowerCase()] = c;
    ALIAS[n.toLowerCase().replace(/[^a-z0-9]/g, "")] = c;
    for (const a of list) ALIAS[a.toLowerCase().replace(/[^a-z0-9]/g, "")] = c;
  }

  function resolveBook(raw) {
    const k = String(raw || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (ALIAS[k]) return ALIAS[k];
    if (k.length >= 3) {
      const hits = [...new Set(Object.entries(ALIAS).filter(([a]) => a.startsWith(k)).map(([, c]) => c))];
      if (hits.length === 1) return hits[0];
    }
    return null;
  }

  function parseReference(input) {
    let s = String(input || "").trim().replace(/[\u2013\u2014\u2212]/g, "-").replace(/\s+/g, " ");
    if (!s) throw new Error("Enter a passage reference (e.g., John 14-17).");
    const out = [];
    let lastBook = null;

    for (const seg of s.split(";").map((x) => x.trim()).filter(Boolean)) {
      let rest = "";
      const m = seg.match(/^((?:[1-3]|1st|2nd|3rd)?\s*[A-Za-z][A-Za-z.\s]*?)\s+(\d.*)$/);
      if (m && resolveBook(m[1])) {
        lastBook = resolveBook(m[1]);
        rest = m[2].trim();
      } else if (resolveBook(seg)) {
        lastBook = resolveBook(seg);
        const info = BY_CODE[lastBook];
        for (let c = 1; c <= info.chs; c++) out.push({ book: lastBook, bookName: info.name, chapter: c, verses: null });
        continue;
      } else if (lastBook && /^\d/.test(seg)) {
        rest = seg;
      } else {
        throw new Error(`Could not parse reference "${seg}".`);
      }

      const info = BY_CODE[lastBook];
      const cross = rest.match(/^(\d+)\s*:\s*(\d+)\s*-\s*(\d+)\s*:\s*(\d+)$/);
      if (cross) {
        const [c1, v1, c2, v2] = cross.slice(1).map(Number);
        for (let ch = c1; ch <= c2; ch++) {
          if (c1 === c2) out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: [[v1, v2]] });
          else if (ch === c1) out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: [[v1, 999]] });
          else if (ch === c2) out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: [[1, v2]] });
          else out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: null });
        }
        continue;
      }

      let curCh = null;
      for (const part of rest.split(",").map((x) => x.trim()).filter(Boolean)) {
        const mv = part.match(/^(\d+)\s*:\s*(\d+)(?:\s*-\s*(\d+))?$/);
        if (mv) {
          const ch = Number(mv[1]), v1 = Number(mv[2]), v2 = mv[3] ? Number(mv[3]) : v1;
          curCh = ch;
          if (out.length && out[out.length - 1].book === lastBook && out[out.length - 1].chapter === ch && out[out.length - 1].verses) {
            out[out.length - 1].verses.push([v1, v2]);
          } else {
            out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: [[v1, v2]] });
          }
          continue;
        }
        const mr = part.match(/^(\d+)\s*-\s*(\d+)$/);
        if (mr) {
          const a = Number(mr[1]), b = Number(mr[2]);
          if (curCh !== null && out.length && out[out.length - 1].verses) out[out.length - 1].verses.push([a, b]);
          else if (SINGLE.has(lastBook) && !rest.includes(":")) { out.push({ book: lastBook, bookName: info.name, chapter: 1, verses: [[a, b]] }); curCh = 1; }
          else { for (let ch = a; ch <= b; ch++) out.push({ book: lastBook, bookName: info.name, chapter: ch, verses: null }); curCh = null; }
          continue;
        }
        const ms = part.match(/^(\d+)$/);
        if (ms) {
          const n = Number(ms[1]);
          if (curCh !== null && out.length && out[out.length - 1].verses) out[out.length - 1].verses.push([n, n]);
          else if (SINGLE.has(lastBook) && n > 1) { out.push({ book: lastBook, bookName: info.name, chapter: 1, verses: [[n, n]] }); curCh = 1; }
          else { out.push({ book: lastBook, bookName: info.name, chapter: n, verses: null }); curCh = n; }
          continue;
        }
        throw new Error(`Could not parse "${part}".`);
      }
    }
    return out;
  }

  function formatRef(sels) {
    if (!sels.length) return "";
    const groups = [];
    for (const s of sels) {
      if (groups.length && groups[groups.length - 1][0].book === s.book) groups[groups.length - 1].push(s);
      else groups.push([s]);
    }
    return groups.map((g) => {
      const name = g[0].bookName === "Psalms" && g.length === 1 ? "Psalm" : g[0].bookName;
      if (g.every((x) => !x.verses)) {
        const chs = g.map((x) => x.chapter);
        if (chs.length === 1) return `${name} ${chs[0]}`;
        const seq = chs.every((c, i) => i === 0 || c === chs[i - 1] + 1);
        return seq ? `${name} ${chs[0]}\u2013${chs[chs.length - 1]}` : `${name} ${chs.join(", ")}`;
      }
      return `${name} ${g.map((x) => !x.verses ? String(x.chapter) : `${x.chapter}:${x.verses.map(([a, b]) => a === b ? a : (b >= 999 ? `${a}+` : `${a}\u2013${b}`)).join(", ")}`).join(", ")}`;
    }).join("; ");
  }

  const NO_SPACE_BEFORE = new Set([...".,;:!?)]}\u201d\u2019\u203a\u00bb\u2014\u2013"]);
  const NO_SPACE_AFTER = new Set([..."([{\u201c\u2018\u2039\u00ab\u2014\u2013"]);

  function smartAppend(prev, nxt) {
    if (!prev) return nxt;
    if (!nxt) return prev;
    if (/\s$/.test(prev) || /^\s/.test(nxt)) return prev + nxt;
    if (NO_SPACE_BEFORE.has(nxt[0]) || NO_SPACE_AFTER.has(prev[prev.length - 1])) return prev + nxt;
    return prev + " " + nxt;
  }

  async function loadTranslations(apiKeys) {
    const combined = [];
    if (apiKeys.esv) {
      combined.push({ id: "ESV", source: "esv", shortName: "ESV", name: "English Standard Version (ESV API)", language: "eng", languageName: "English", direction: "ltr", priority: -10 });
    }
    if (apiKeys.apibible) {
      try {
        const r = await fetch("https://api.scripture.api.bible/v1/bibles", { headers: { "api-key": apiKeys.apibible } });
        if (r.ok) {
          const d = await r.json();
          for (const b of d.data || []) {
            const lid = b.language?.id || "";
            combined.push({ id: b.id, source: "apibible", shortName: b.abbreviationLocal || b.abbreviation || b.id.slice(0, 6), name: b.nameLocal || b.name, language: lid, languageName: b.language?.name || "", direction: "ltr", priority: lid === "eng" ? 50 : 1500 });
          }
        }
      } catch {}
    }
    const resp = await fetch(`${HELLOAO_BASE}/available_translations.json`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} loading translations`);
    const data = await resp.json();
    const rank = Object.fromEntries(PREFERRED.map((id, i) => [id, i]));
    for (const t of data.translations || []) {
      combined.push({
        id: t.id, source: "helloao", shortName: t.shortName || t.id,
        name: t.englishName || t.name || t.id, language: t.language || "",
        languageName: t.languageEnglishName || t.languageName || t.language || "",
        direction: t.textDirection || "ltr",
        priority: rank[t.id] ?? (t.language === "eng" ? 999 : 2000),
      });
    }
    combined.sort((a, b) => a.priority - b.priority || a.languageName.localeCompare(b.languageName) || a.name.localeCompare(b.name));
    return combined;
  }

  async function fetchHelloaoChapter(trId, book, ch, vFilter) {
    const resp = await fetch(`${HELLOAO_BASE}/${encodeURIComponent(trId)}/${encodeURIComponent(book)}/${ch}.json`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${book} ${ch}`);
    const data = await resp.json();
    const blocks = [];
    let curPara = null, firstEmitted = false, pendingHeading = null, pendingStyle = "p", pendingNew = true;

    const ensurePara = (style = "p") => {
      if (!curPara || pendingNew) {
        curPara = { type: "paragraph", style, isChapterStart: !firstEmitted, isPoetry: style.startsWith("q"), runs: [] };
        firstEmitted = true; pendingNew = false; blocks.push(curPara);
      }
      return curPara;
    };

    for (const item of data.chapter?.content || []) {
      if (item.type === "heading") {
        const txt = (item.content || []).map((p) => typeof p === "string" ? p.trim() : (p.text || "").trim()).join(" ").trim();
        if (txt) { pendingHeading = txt; pendingNew = true; }
      } else if (item.type === "line_break") {
        if (item.paragraph) pendingStyle = item.paragraph;
        pendingNew = true;
      } else if (item.type === "verse") {
        const vn = item.number;
        if (typeof vn !== "number") continue;
        if (vFilter && !vFilter.some(([a, b]) => vn >= a && vn <= b)) continue;
        if (pendingHeading) { blocks.push({ type: "heading", text: pendingHeading }); pendingHeading = null; }

        const vc = item.content || [];
        const fp = vc.find((p) => p && typeof p === "object" && p.poem)?.poem || 0;
        const para = ensurePara(fp > 0 && pendingNew ? `q${fp}` : pendingStyle);
        pendingStyle = "p";

        let marker = false, pendingLb = false;
        const push = (text, woj = false, plvl = 0) => {
          if (!text) return;
          if (!marker && !para.runs.length) text = text.trimStart();
          const run = { verse: marker ? null : vn, text, wordsOfJesus: Boolean(woj), poemLevel: plvl, lineBreakBefore: pendingLb, needsSpaceBefore: false };
          if (!marker) {
            if (para.runs.length && !pendingLb) run.needsSpaceBefore = true;
            marker = true;
          } else {
            const prev = [...para.runs].reverse().find((x) => x.text);
            if (prev && !pendingLb && smartAppend(prev.text, text).startsWith(prev.text + " ")) run.needsSpaceBefore = true;
          }
          para.runs.push(run);
          pendingLb = false;
        };

        for (const piece of vc) {
          if (typeof piece === "string") push(piece.trim());
          else if (piece && typeof piece === "object") {
            if (piece.lineBreak || piece.type === "line_break") { pendingLb = true; continue; }
            if ("noteId" in piece && !("text" in piece)) continue;
            if (piece.text) {
              const pl = Number(piece.poem || 0);
              if (pl > 0 && para.runs.length && !pendingLb) {
                para.isPoetry = true;
                if (para.runs[para.runs.length - 1].poemLevel !== pl) pendingLb = true;
              }
              push(String(piece.text).trim(), piece.wordsOfJesus, pl);
            }
          }
        }
        if (fp > 0) para.isPoetry = true;
      }
    }

    const firstP = blocks.find((b) => b.type === "paragraph");
    if (firstP) firstP.isChapterStart = true;
    return {
      chapter: { number: ch, book, bookName: data.book?.commonName || BY_CODE[book]?.name || book, blocks },
      meta: { id: data.translation?.id || trId, shortName: data.translation?.shortName || trId, name: data.translation?.englishName || trId, direction: data.translation?.textDirection || "ltr" },
    };
  }

  function parseCustomText(text, title = "Custom Passage", label = "ESV") {
    let raw = String(text || "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").trim();
    if (!raw) throw new Error("Paste some scripture text first.");
    const fm = raw.match(/\n\s*(?:Footnotes|Cross-references|Copyright\s+©|\(ESV\))\s*(?:\n|$)/i);
    if (fm && fm.index > 40) raw = raw.slice(0, fm.index).trim();
    raw = raw.replace(/[†‡*§]/g, "").replace(/\s*\[[a-zA-Z]\]/g, "");

    const noise = new Set(["listen","share","bookmark","copy","audio","previous","next","sign in","esv","english standard version","crossway"]);
    const supMap = { "⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9" };
    const chapters = [];
    let curCh = null, lastV = 0;
    const startCh = (n) => { curCh = { number: n, book: "CUS", bookName: title, blocks: [] }; chapters.push(curCh); lastV = 0; };

    for (const chunk of raw.split(/\n\s*\n+/)) {
      const p = chunk.replace(/\n/g, " ").replace(/[ \t]+/g, " ").trim();
      if (!p || noise.has(p.toLowerCase())) continue;
      const hm = p.match(/^(?:chapter\s+|psalm\s+|(?:[1-3]\s+)?[A-Za-z]+\s+)?(\d{1,3})$/i);
      if (hm && p.length <= 24) { startCh(Number(hm[1])); continue; }
      if (p.length <= 72 && !/[.!?"]$/.test(p) && !/^\[?\d/.test(p)) {
        if (!curCh) startCh(1);
        curCh.blocks.push({ type: "heading", text: p });
        continue;
      }
      let s = p.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => `«${[...m].map((c) => supMap[c]).join("")}»`);
      s = s.replace(/(^|[\s.,;:!?"”’])(\d{1,3})(?=[“‘"'(\[])/g, "$1«$2»");
      const re = /«(\d{1,3})»|(?<!\w)\[(\d{1,3})\](?!\w)|(?:^|(?<=\s))(\d{1,3})(?=\s+[A-Za-z“‘"'(\[])/g;
      const runs = [];
      let pos = 0, m;
      while ((m = re.exec(s)) !== null) {
        const pre = s.slice(pos, m.index).trim();
        if (pre) {
          if (runs.length) runs[runs.length - 1].text = smartAppend(runs[runs.length - 1].text, pre);
          else { if (!curCh) startCh(1); runs.push({ verse: null, text: pre, wordsOfJesus: false, poemLevel: 0, lineBreakBefore: false, needsSpaceBefore: false }); }
        }
        let num = Number(m[1] || m[2] || m[3]);
        if (!curCh) startCh(num > 1 && /«2»|\b2\s/.test(s.slice(m.index)) ? num : 1), (num = num > 1 && curCh.number === num ? 1 : num);
        else if (m.index === 0 && lastV === 0 && num === curCh.number) num = 1;
        else if (num === 1 && lastV >= 2) startCh(curCh.number + 1);
        lastV = num;
        runs.push({ verse: num, text: "", wordsOfJesus: false, poemLevel: 0, lineBreakBefore: false, needsSpaceBefore: runs.length > 0 });
        pos = m.index + m[0].length;
      }
      const tail = s.slice(pos).trim();
      if (tail) {
        if (!curCh) startCh(1);
        if (runs.length) runs[runs.length - 1].text = smartAppend(runs[runs.length - 1].text, tail);
        else runs.push({ verse: null, text: tail, wordsOfJesus: false, poemLevel: 0, lineBreakBefore: false, needsSpaceBefore: false });
      }
      const cleanRuns = runs.filter((r) => r.text);
      if (cleanRuns.length) curCh.blocks.push({ type: "paragraph", style: "p", isChapterStart: !curCh.blocks.some((b) => b.type === "paragraph"), isPoetry: false, runs: cleanRuns });
    }
    if (!chapters.length) throw new Error("No verses found in pasted text.");
    return { reference: title, source: "custom", translation: { id: "CUSTOM", shortName: label, name: label, direction: "ltr" }, chapters: chapters.filter((c) => c.blocks.length), hasRedLetter: false };
  }

  async function fetchPassage(source, trId, reference, apiKeys) {
    if (source === "esv") {
      if (!apiKeys.esv) throw new Error("Save your free ESV API key first.");
      const u = `https://api.esv.org/v3/passage/text/?q=${encodeURIComponent(reference)}&include-passage-references=false&include-verse-numbers=true&include-first-verse-numbers=true&include-footnotes=false&include-short-copyright=false`;
      const resp = await fetch(u, { headers: { Authorization: `Token ${apiKeys.esv}` } });
      if (!resp.ok) throw new Error(`ESV API error (${resp.status}). If blocked by browser CORS, use the Paste panel below.`);
      const data = await resp.json();
      return parseCustomText((data.passages || []).join("\n\n"), data.canonical || reference, "ESV");
    }
    const sels = parseReference(reference);
    if (source === "apibible") {
      if (!apiKeys.apibible) throw new Error("Save your API.Bible key first.");
      const chapters = [];
      for (const s of sels) {
        const resp = await fetch(`https://api.scripture.api.bible/v1/bibles/${encodeURIComponent(trId)}/passages/${s.book}.${s.chapter}?content-type=text&include-notes=false&include-titles=true&include-chapter-numbers=false&include-verse-numbers=true`, { headers: { "api-key": apiKeys.apibible } });
        if (!resp.ok) throw new Error(`API.Bible HTTP ${resp.status}`);
        const d = await resp.json();
        const parsed = parseCustomText(d.data?.content || "", `${s.bookName} ${s.chapter}`, trId.slice(0, 6));
        if (parsed.chapters[0]) {
          const ch = parsed.chapters[0]; ch.number = s.chapter; ch.book = s.book; ch.bookName = s.bookName;
          chapters.push(ch);
        }
      }
      return { reference: formatRef(sels), source: "apibible", translation: { id: trId, shortName: trId.slice(0, 6), name: trId, direction: "ltr" }, chapters, hasRedLetter: false };
    }
    const chapters = [];
    let meta = null, hasRed = false;
    for (const s of sels) {
      const res = await fetchHelloaoChapter(trId, s.book, s.chapter, s.verses);
      if (!meta) meta = res.meta;
      for (const b of res.chapter.blocks) if (b.type === "paragraph") for (const r of b.runs) if (r.wordsOfJesus) hasRed = true;
      chapters.push(res.chapter);
    }
    return { reference: formatRef(sels), source: "helloao", translation: meta, chapters, hasRedLetter: hasRed };
  }

  return { loadTranslations, fetchPassage, parseCustomText };
})();
