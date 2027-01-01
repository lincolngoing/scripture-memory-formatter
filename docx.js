// Minimal client-side OOXML (.docx) generator using store-mode ZIP (zero dependencies).
window.DocxBuilder = (() => {
  "use strict";

  const encoder = new TextEncoder();

  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ ((crc & 1) ? 3988292384 : 0);
      }
    }
    return (crc ^ -1) >>> 0;
  }

  function u16(view, off, val) { view.setUint16(off, val, true); }
  function u32(view, off, val) { view.setUint32(off, val >>> 0, true); }

  function makeZip(entries) {
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const [name, content] of entries) {
      const nameBytes = encoder.encode(name);
      const data = typeof content === "string" ? encoder.encode(content) : content;
      const sum = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      u32(lv, 0, 67324752);
      u16(lv, 4, 20);
      u16(lv, 6, 0);
      u16(lv, 8, 0);
      u16(lv, 10, 0);
      u16(lv, 12, 0);
      u32(lv, 14, sum);
      u32(lv, 18, data.length);
      u32(lv, 22, data.length);
      u16(lv, 26, nameBytes.length);
      u16(lv, 28, 0);
      lh.set(nameBytes, 30);
      locals.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      u32(cv, 0, 33639248);
      u16(cv, 4, 20);
      u16(cv, 6, 20);
      u16(cv, 8, 0);
      u16(cv, 10, 0);
      u16(cv, 12, 0);
      u16(cv, 14, 0);
      u32(cv, 16, sum);
      u32(cv, 20, data.length);
      u32(cv, 24, data.length);
      u16(cv, 28, nameBytes.length);
      u16(cv, 30, 0);
      u16(cv, 32, 0);
      u16(cv, 34, 0);
      u16(cv, 36, 0);
      u32(cv, 38, 0);
      u32(cv, 42, offset);
      ch.set(nameBytes, 46);
      centrals.push(ch);

      offset += lh.length + data.length;
    }

    const centralSize = centrals.reduce((a, b) => a + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    u32(ev, 0, 101010256);
    u16(ev, 4, 0);
    u16(ev, 6, 0);
    u16(ev, 8, entries.length);
    u16(ev, 10, entries.length);
    u32(ev, 12, centralSize);
    u32(ev, 16, offset);
    u16(ev, 20, 0);

    return new Blob([...locals, ...centrals, eocd], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cleanHex(c, fb = "111111") {
    const h = String(c || "").replace("#", "").trim();
    return /^[0-9a-fA-F]{6}$/.test(h) ? h.toUpperCase() : fb;
  }

  function rpr(font, szHalf, color, bold, italic, sup) {
    let out = `<w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:cs="${esc(font)}"/>`;
    out += `<w:sz w:val="${szHalf}"/><w:szCs w:val="${szHalf}"/><w:color w:val="${color}"/>`;
    if (bold) out += "<w:b/>";
    if (italic) out += "<w:i/>";
    if (sup) out += '<w:vertAlign w:val="superscript"/>';
    return `<w:rPr>${out}</w:rPr>`;
  }

  function trun(txt, font, szHalf, color, bold = false, italic = false, sup = false) {
    if (!txt) return "";
    return `<w:r>${rpr(font, szHalf, color, bold, italic, sup)}<w:t xml:space="preserve">${esc(txt)}</w:t></w:r>`;
  }

  function packageDocx(documentXml, stylesXml, footerXml) {
    const entries = [
      ["[Content_Types].xml",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
        (footerXml ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : "") +
        "</Types>"],
      ["_rels/.rels",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        "</Relationships>"],
      ["word/_rels/document.xml.rels",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        (footerXml ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : "") +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>' +
        "</Relationships>"],
      ["word/settings.xml",
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>'],
      ["word/styles.xml", stylesXml],
      ["word/document.xml", documentXml],
    ];
    if (footerXml) entries.push(["word/footer1.xml", footerXml]);
    return makeZip(entries);
  }

  function buildDocx(doc, s, pageSizes, transformFn, splitCardsFn, cardFontFn) {
    const font = s.fontFamily || "Cambria";
    const textColor = cleanHex(s.textColor, "111111");
    const verseColor = cleanHex(s.verseColor, "111111");
    const chColor = cleanHex(s.chapterColor, "000000");
    const redColor = cleanHex(s.redLetterColor, "9B1C1C");
    const [pwIn, phIn] = pageSizes[s.pageSize] || [8.5, 11.0];
    const pw = Math.round(pwIn * 1440);
    const ph = Math.round(phIn * 1440);
    const lineTwips = Math.round(240 * Number(s.lineSpacing || 1.12));
    const jc = s.align === "justify" ? "both" : "left";
    const flTight = !s.flSpacesBetweenLetters && !s.flSpaceAfterPunct;
    const trShort = doc.translation?.shortName || "";

    const stylesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      `<w:docDefaults><w:rPrDefault><w:rPr>${rpr(font, Math.round(Number(s.fontSize) * 2), textColor)}</w:rPr></w:rPrDefault></w:docDefaults>` +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      "</w:styles>";

    if (s.cutoutMode) {
      const mIn = 0.25, m = Math.round(mIn * 1440);
      const cwIn = (pwIn - 2 * mIn) / 2, chIn = (phIn - 2 * mIn) / 4;
      const cw = Math.round(cwIn * 1440), ch = Math.round(chIn * 1440);
      const cards = splitCardsFn(doc, 8);
      const backMode = s.cutoutBack || "answer";

      const renderCell = (card, isBack) => {
        const modeThis = isBack ? backMode : "first_letter";
        const hdrLabel = card.label ? `${card.label}${trShort ? ` (${trShort})` : ""}` : "";
        const hdrP = hdrLabel
          ? '<w:p><w:pPr><w:spacing w:before="0" w:after="50" w:line="220" w:lineRule="auto"/>' +
            '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="DDDDDD"/></w:pBdr></w:pPr>' +
            trun(hdrLabel, font, 14, chColor, true) + "</w:p>"
          : "";
        let bodyP = '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>';
        if (modeThis !== "blank" && card.verses.length) {
          const useFl = modeThis === "first_letter";
          const wc = { n: 0 }, vw = { n: 0 };
          let tLen = 0;
          for (const v of card.verses) { vw.n = 0; for (const r of v.runs) tLen += (useFl ? transformFn(r.text || "", wc, vw) : (r.text || "")).length + 1; }
          const szPt = cardFontFn(tLen, cwIn, chIn, useFl, useFl ? 10.5 : 9.0);
          const szH = Math.max(10, Math.round(szPt * 2));
          const vH = Math.max(8, Math.round(szPt * (Number(s.verseSizePct) / 100) * 2));
          const chH = Math.max(12, Math.round(szPt * 2.5));
          const wc2 = { n: 0 }, vw2 = { n: 0 };
          let runs = "", prevCh = null;
          card.verses.forEach((v, vi) => {
            vw2.n = 0;
            if (vi > 0 && !(flTight && useFl)) runs += trun(" ", font, szH, textColor);
            if (prevCh !== v.chapter && s.chapterStyle !== "hidden") {
              runs += trun(String(v.chapter), font, chH, chColor, true);
              if (s.spaceAfterVerse || !useFl) runs += trun(" ", font, szH, textColor);
              prevCh = v.chapter;
            }
            if (s.verseNumbers !== "hidden" && !(s.hideVerseOne && v.verse === 1 && s.chapterStyle !== "hidden")) {
              if (s.verseNumbers === "superscript") {
                runs += trun(String(v.verse), font, vH, verseColor, Boolean(s.verseBold), false, true);
                if (s.spaceAfterVerse || !useFl) runs += trun(" ", font, szH, textColor);
              } else {
                runs += trun(`[${v.verse}] `, font, vH, verseColor, Boolean(s.verseBold));
              }
            }
            v.runs.forEach((r, ri) => {
              if (!r.text) return;
              if (ri > 0 && (r.lineBreakBefore || (r.needsSpaceBefore && !(flTight && useFl)))) runs += trun(" ", font, szH, textColor);
              runs += trun(useFl ? transformFn(r.text, wc2, vw2) : r.text, font, szH, s.redLetters && r.wordsOfJesus ? redColor : textColor);
            });
          });
          bodyP = `<w:p><w:pPr><w:spacing w:before="20" w:after="0" w:line="${lineTwips}" w:lineRule="auto"/><w:jc w:val="${jc}"/></w:pPr>${runs}</w:p>`;
        }
        return `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/>` +
          '<w:tcBorders><w:top w:val="dashed" w:sz="4" w:space="0" w:color="999999"/><w:left w:val="dashed" w:sz="4" w:space="0" w:color="999999"/>' +
          '<w:bottom w:val="dashed" w:sz="4" w:space="0" w:color="999999"/><w:right w:val="dashed" w:sz="4" w:space="0" w:color="999999"/></w:tcBorders>' +
          '<w:tcMar><w:top w:w="130" w:type="dxa"/><w:left w:w="170" w:type="dxa"/><w:bottom w:w="110" w:type="dxa"/><w:right w:w="170" w:type="dxa"/></w:tcMar>' +
          `</w:tcPr>${hdrP}${bodyP}</w:tc>`;
      };

      const renderTable = (isBack) => {
        let rows = "";
        for (let r = 0; r < 4; r++) {
          const lc = cards[r * 2 + (isBack ? 1 : 0)];
          const rc = cards[r * 2 + (isBack ? 0 : 1)];
          rows += `<w:tr><w:trPr><w:trHeight w:val="${ch}" w:hRule="exact"/><w:cantSplit/></w:trPr>${renderCell(lc, isBack)}${renderCell(rc, isBack)}</w:tr>`;
        }
        return `<w:tbl><w:tblPr><w:tblW w:w="${cw * 2}" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${cw}"/><w:gridCol w:w="${cw}"/></w:tblGrid>${rows}</w:tbl>`;
      };

      const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
        renderTable(false) + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + renderTable(true) +
        `<w:sectPr><w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${m}"/></w:sectPr></w:body></w:document>`;
      return packageDocx(docXml, stylesXml, null);
    }

    // Normal First-Letter Sheet
    const szH = Math.round(Number(s.fontSize) * 2);
    const vH = Math.max(8, Math.round(Number(s.fontSize) * (Number(s.verseSizePct) / 100) * 2));
    const chH = Math.max(12, Math.round(Number(s.fontSize) * (Number(s.chapterSizePct) / 100) * 2));
    const paraAfter = Math.round(Math.max(0, Number(s.paragraphSpacing || 0)) * 20);
    const indent = Math.round(Math.max(0, Number(s.firstLineIndent || 0)) * 1440);
    const mt = Math.round(Number(s.marginTop) * 1440), mb = Math.round(Number(s.marginBottom) * 1440);
    const ml = Math.round(Number(s.marginLeft) * 1440), mr = Math.round(Number(s.marginRight) * 1440);
    const cols = Number(s.columns || 1), colGap = Math.round(Number(s.columnGap || 0.3) * 1440);
    const wc = { n: 0 }, vw = { n: 0 };
    const body = [];

    if (s.showTitle) {
      const t = trShort ? `${doc.reference} (${trShort})` : doc.reference;
      body.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="${Math.round(Number(s.fontSize) * 18)}" w:line="${lineTwips}" w:lineRule="auto"/></w:pPr>${trun(t, font, Math.round(szH * 1.35), chColor, true)}</w:p>`);
    }

    const renderRunXml = (r, chNum, isFirst, chPending) => {
      let x = "";
      if (r.verse !== null && r.verse !== undefined) vw.n = 0;
      const txt = transformFn(r.text || "", wc, vw);
      if (r.lineBreakBefore && s.preservePoetry && s.layoutMode === "paragraphs" && !isFirst) x += "<w:r><w:br/></w:r>";
      else if (r.needsSpaceBefore && !isFirst && !chPending && !flTight) x += trun(" ", font, szH, textColor);
      if (chPending && (s.chapterStyle === "inline_bold" || s.chapterStyle === "drop_cap")) {
        x += trun(String(chNum), font, s.chapterStyle === "drop_cap" ? szH * 2 : chH, chColor, true);
        if (s.spaceAfterVerse && s.verseNumbers !== "hidden") x += trun(" ", font, szH, textColor);
        chPending = false;
      }
      if (r.verse !== null && r.verse !== undefined && s.verseNumbers !== "hidden" && !(s.hideVerseOne && r.verse === 1 && s.chapterStyle !== "hidden")) {
        if (s.verseNumbers === "superscript") {
          x += trun(String(r.verse), font, vH, verseColor, Boolean(s.verseBold), false, true);
          if (s.spaceAfterVerse) x += trun(" ", font, szH, textColor);
        } else x += trun(`[${r.verse}] `, font, vH, verseColor, Boolean(s.verseBold));
      }
      if (txt) x += trun(txt, font, szH, s.redLetters && r.wordsOfJesus ? redColor : textColor);
      return [x, chPending];
    };

    (doc.chapters || []).forEach((ch, ci) => {
      const chNum = ch.number ?? ci + 1;
      let chPending = s.chapterStyle === "inline_bold" || s.chapterStyle === "drop_cap";
      let pbUsed = false;
      const needPb = Boolean(s.chapterPageBreak) && ci > 0;
      if (s.chapterStyle === "heading") {
        body.push(`<w:p><w:pPr>${needPb ? "<w:pageBreakBefore/>" : ""}<w:keepNext/><w:spacing w:before="${ci > 0 && !needPb ? 200 : 0}" w:after="80"/></w:pPr>${trun(`Chapter ${chNum}`, font, chH, chColor, true)}</w:p>`);
        pbUsed = true;
      }
      for (const blk of ch.blocks || []) {
        if (blk.type === "heading") {
          if (s.showHeadings) {
            body.push(`<w:p><w:pPr>${needPb && !pbUsed ? "<w:pageBreakBefore/>" : ""}<w:keepNext/><w:spacing w:before="140" w:after="40"/></w:pPr>${trun(blk.text, font, szH, chColor, true, true)}</w:p>`);
            pbUsed = true;
          }
          continue;
        }
        let runs = "";
        blk.runs.forEach((r, ri) => { const [x, np] = renderRunXml(r, chNum, ri === 0, chPending); runs += x; chPending = np; });
        if (runs) {
          const fi = (blk.isChapterStart || (blk.isPoetry && s.preservePoetry) || s.layoutMode !== "paragraphs") ? 0 : indent;
          body.push(`<w:p><w:pPr>${needPb && !pbUsed ? "<w:pageBreakBefore/>" : ""}<w:spacing w:before="0" w:after="${paraAfter}" w:line="${lineTwips}" w:lineRule="auto"/>${fi ? `<w:ind w:firstLine="${fi}"/>` : ""}<w:jc w:val="${jc}"/></w:pPr>${runs}</w:p>`);
          pbUsed = true;
        }
      }
    });

    const footerXml = s.showPageNumbers
      ? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>' +
        `<w:r>${rpr(font, Math.max(14, szH - 2), "666666")}<w:fldChar w:fldCharType="begin"/></w:r>` +
        `<w:r>${rpr(font, Math.max(14, szH - 2), "666666")}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>` +
        `<w:r>${rpr(font, Math.max(14, szH - 2), "666666")}<w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`
      : null;

    const sectCols = cols > 1 ? `<w:cols w:num="${cols}" w:space="${colGap}"/>` : '<w:cols w:space="720"/>';
    const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' +
      body.join("") +
      `<w:sectPr>${footerXml ? '<w:footerReference w:type="default" r:id="rId2"/>' : ""}<w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="${mt}" w:right="${mr}" w:bottom="${mb}" w:left="${ml}" w:header="360" w:footer="360" w:gutter="0"/>${sectCols}</w:sectPr>` +
      "</w:body></w:document>";
    return packageDocx(docXml, stylesXml, footerXml);
  }

  return { buildDocx };
})();
