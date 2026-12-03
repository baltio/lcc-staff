/* Exports : PDF (impression Chrome), Word .docx (généré localement), texte e-mail, partage, agenda .ics.
   Un document = { title, subtitle, filename, blocks: [...] }
   Blocs : title | h | p | kv | table | imgs | list | sep */
'use strict';

const Exporter = {
  /* ---------- Images ---------- */
  async imgFromBlob(blobId, max = 1100) {
    const b = await Blobs.get(blobId);
    if (!b) return null;
    return this.imgFromSrc(URL.createObjectURL(b), max, true);
  },
  async imgFromSrc(src, max = 1100, revoke = false) {
    try {
      const img = await loadImage(src);
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      return { src: c.toDataURL('image/jpeg', 0.85), w, h };
    } catch (e) { return null; } finally { if (revoke) URL.revokeObjectURL(src); }
  },

  /* ---------- HTML / PDF ---------- */
  toHTML(doc) {
    const B = doc.blocks.map(b => {
      switch (b.t) {
        case 'title': return `<h1>${esc(b.text)}</h1>${b.sub ? `<p style="color:#555">${esc(b.sub)}</p>` : ''}`;
        case 'h': return b.level === 2 ? `<h3>${esc(b.text)}</h3>` : `<h2>${esc(b.text)}</h2>`;
        case 'p': return `<p style="${b.bold ? 'font-weight:700;' : ''}${b.color ? 'color:' + b.color + ';' : ''}">${esc(b.text)}</p>`;
        case 'kv': return `<table class="kvt">${b.rows.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>`;
        case 'table': return `<table><thead><tr>${b.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        case 'imgs': return `<div>${b.items.filter(Boolean).map(i => `<figure style="width:${b.width || 48}%;margin-right:1%"><img src="${i.src}" alt="">${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`;
        case 'list': return `<ul>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
        case 'sep': return '<hr style="border:0;border-top:1px solid #ccc;margin:10px 0">';
      }
      return '';
    }).join('\n');
    return `<div class="pdoc"><div class="pd-head"><img src="img/logo/wordmark-bleu.png" alt="Le Commandant Charcot"><div><b>LCC Staff</b><div class="s">${esc(doc.subtitle || '')}</div></div><div style="margin-left:auto" class="s">${fmtDateTime(nowISO())}</div></div>${B}<div class="pd-foot">Établi par ${esc(Store.author())} — LCC Staff v${APP_VERSION}</div></div>`;
  },
  print(doc) {
    const root = $('#print-root');
    root.innerHTML = this.toHTML(doc);
    document.body.classList.add('printing');
    const old = document.title;
    document.title = safeFileName(doc.filename || doc.title);
    const done = () => { document.body.classList.remove('printing'); root.innerHTML = ''; document.title = old; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    const imgs = $$('img', root);
    Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 150));
    setTimeout(() => { if (document.body.classList.contains('printing') && !matchMedia('print').matches) done(); }, 120000);
  },

  /* ---------- Texte (e-mail) ---------- */
  toText(doc) {
    const out = [];
    doc.blocks.forEach(b => {
      switch (b.t) {
        case 'title': out.push(b.text.toUpperCase()); if (b.sub) out.push(b.sub); out.push(''); break;
        case 'h': out.push(''); out.push((b.level === 2 ? '• ' : '■ ') + b.text); break;
        case 'p': out.push(b.text); break;
        case 'kv': b.rows.forEach(r => out.push(r[0] + ' : ' + r[1])); break;
        case 'table': b.rows.forEach(r => out.push('- ' + r.filter(Boolean).join(' | '))); break;
        case 'list': b.items.forEach(i => out.push('- ' + i)); break;
        case 'imgs': if (b.items.length) out.push('(' + b.items.length + ' image(s) dans le document joint)'); break;
        case 'sep': out.push('—'); break;
      }
    });
    out.push('', '--', Store.author() + ' — Le Commandant Charcot');
    return out.join('\n');
  },

  /* Logo (en-tête des documents Word), lu une fois depuis l'application (en cache hors ligne) */
  async logo() {
    if (this._logo !== undefined) return this._logo;
    try {
      const b = await (await fetch('img/logo/wordmark-bleu.jpg')).blob();
      const src = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
      const im = new Image(); im.src = src; await im.decode();
      this._logo = { src, w: im.naturalWidth, h: im.naturalHeight };
    } catch (e) { this._logo = null; }
    return this._logo;
  },

  /* ---------- Word .docx ---------- */
  async toDocx(doc) {
    const media = [];
    const x = s => esc(s).replace(/\r/g, '');
    const run = (text, { b, color, sz } = {}) => {
      const rpr = (b ? '<w:b/>' : '') + (color ? `<w:color w:val="${color.replace('#', '')}"/>` : '') + (sz ? `<w:sz w:val="${sz}"/>` : '');
      return String(text ?? '').split('\n').map((line, i) => (i ? '<w:r><w:br/></w:r>' : '') + `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${x(line)}</w:t></w:r>`).join('');
    };
    const para = (content, style) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${content}</w:p>`;
    const cell = (content, { fill, w } = {}) => `<w:tc><w:tcPr>${w ? `<w:tcW w:w="${w}" w:type="pct"/>` : ''}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr><w:p>${content}</w:p></w:tc>`;
    const table = rows => `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="B8C4D0"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>${rows.join('')}</w:tbl>${para('')}`;
    const image = (it, maxEmuW) => {
      const n = media.length + 1;
      media.push({ name: `image${n}.jpeg`, data: Uint8Array.from(atob(it.src.split(',')[1]), c => c.charCodeAt(0)) });
      let cx = it.w * 9525, cy = it.h * 9525;
      const k = Math.min(1, maxEmuW / cx, 4200000 / cy); cx = Math.round(cx * k); cy = Math.round(cy * k);
      return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="Image ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    };
    const FULL = 6000000;
    let body = '';
    const logo = await this.logo();
    if (logo) body += para(image(logo, 2700000));
    body += para(run('LCC Staff', { b: true, color: '#0B2545', sz: 18 }) + run('   ' + (doc.subtitle || '') + ' — ' + fmtDateTime(nowISO()), { color: '#666666', sz: 18 }));
    doc.blocks.forEach(b => {
      switch (b.t) {
        case 'title': body += para(run(b.text), 'Title'); if (b.sub) body += para(run(b.sub, { color: '#555555' })); break;
        case 'h': body += para(run(b.text), b.level === 2 ? 'Heading2' : 'Heading1'); break;
        case 'p': body += para(run(b.text, { b: b.bold, color: b.color })); break;
        case 'kv': body += table(b.rows.map(r => `<w:tr>${cell(run(r[0], { color: '#444444' }), { fill: 'F1F4F7', w: 1600 })}${cell(run(r[1]), { w: 3400 })}</w:tr>`)); break;
        case 'table': body += table([`<w:tr><w:trPr><w:tblHeader/></w:trPr>${b.head.map(h => cell(run(h, { b: true, color: '#FFFFFF' }), { fill: '0B2545' })).join('')}</w:tr>`].concat(b.rows.map(r => `<w:tr>${r.map(c => cell(run(c))).join('')}</w:tr>`))); break;
        case 'list': b.items.forEach(i => body += para(run('•  ' + i))); break;
        case 'imgs': {
          const items = b.items.filter(Boolean);
          const per = b.width && b.width > 60 ? 1 : 2;
          for (let i = 0; i < items.length; i += per) {
            const grp = items.slice(i, i + per);
            body += para(grp.map(it => image(it, per === 1 ? FULL : FULL / 2 - 100000) + '<w:r><w:t xml:space="preserve">  </w:t></w:r>').join(''));
            const caps = grp.map(it => it.caption).filter(Boolean);
            if (caps.length) body += para(run(caps.join('   |   '), { color: '#666666', sz: 17 }));
          }
          break;
        }
        case 'sep': body += para(''); break;
      }
    });
    body += para(run('Établi par ' + Store.author() + ' — LCC Staff v' + APP_VERSION, { color: '#888888', sz: 16 }));
    const document_xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="120" w:after="120"/></w:pPr><w:rPr><w:b/><w:color w:val="0B2545"/><w:sz w:val="40"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="C9D3DE"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="0B2545"/><w:sz w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:color w:val="13315C"/><w:sz w:val="24"/></w:rPr></w:style>
</w:styles>`;
    const rels = media.map((m, i) => `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join('');
    const files = [
      ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
      ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
      ['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(doc.title)}</dc:title><dc:creator>${x(Store.author())}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`],
      ['word/document.xml', document_xml],
      ['word/styles.xml', styles],
      ['word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels}</Relationships>`]
    ];
    media.forEach(m => files.push(['word/media/' + m.name, m.data]));
    return new Blob([Zip.build(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  },

  /* ---------- Envoi ---------- */
  mailto(emails, subject, text, cc = []) {
    let body = text;
    const LIM = 1800;
    if (body.length > LIM) body = body.slice(0, LIM) + '\n[…] (suite dans le document joint)';
    const href = 'mailto:' + emails.map(encodeURIComponent).join(',') + '?subject=' + encodeURIComponent(subject) + (cc.length ? '&cc=' + cc.map(encodeURIComponent).join(',') : '') + '&body=' + encodeURIComponent(body);
    window.location.href = href;
  },
  async share(doc, text) {
    const blob = await this.toDocx(doc);
    const file = new File([blob], safeFileName(doc.filename || doc.title) + '.docx', { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: doc.title, text: (text || '').slice(0, 1500) }); return true; }
      catch (e) { if (e.name === 'AbortError') return true; }
    }
    downloadBlob(blob, file.name);
    toast('Partage non disponible : le fichier Word a été téléchargé.');
    return false;
  },

  /* Fenêtre « Transmettre » : PDF, Word, e-mail (liste de contacts), partage */
  dialog(makeDoc, { title = 'Exporter / transmettre', to = [], subject = '' } = {}) {
    const contacts = Store.contacts().filter(c => c.email);
    const body = el(`<div>
      <div class="btn-row">
        <button class="btn" data-x="pdf">🖨 PDF / imprimer</button>
        <button class="btn" data-x="docx">📄 Word (.docx)</button>
        ${navigator.share ? '<button class="btn" data-x="share">📤 Partager (Gmail, WhatsApp…)</button>' : ''}
      </div>
      <h3>Envoyer par e-mail</h3>
      ${contacts.length ? `<div class="chips" id="ex-to">${contacts.map(c => `<button type="button" class="chip ${to.includes(c.id) ? 'on' : ''}" data-id="${esc(c.id)}">${esc(c.fonction)}${c.nom ? ' — ' + esc(c.nom) : ''}</button>`).join('')}</div>` : '<p class="muted small">Aucun contact avec adresse e-mail : complétez la page Contacts.</p>'}
      <label class="f">Autres adresses (séparées par des virgules)</label>
      <input type="text" id="ex-more" placeholder="nom@exemple.com">
      <p class="muted small">L'e-mail s'ouvre dans votre messagerie avec le texte. Pour joindre les photos, utilisez « Partager » (téléphone) ou joignez le fichier Word / PDF.</p>
      <div class="btn-row"><button class="btn primary" data-x="mail">✉ Préparer l'e-mail</button></div>
    </div>`);
    $$('#ex-to .chip', body).forEach(c => c.onclick = () => c.classList.toggle('on'));
    const m = openModal({ title, body, actions: [{ label: 'Fermer' }] });
    let cache = null;
    const get = async () => cache || (cache = await makeDoc());
    $$('[data-x]', body).forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {
        const doc = await get();
        if (b.dataset.x === 'pdf') { m.close(); this.print(doc); }
        else if (b.dataset.x === 'docx') { downloadBlob(await this.toDocx(doc), safeFileName(doc.filename || doc.title) + '.docx'); toast('Document Word enregistré dans Téléchargements', 'ok'); }
        else if (b.dataset.x === 'share') { await this.share(doc, this.toText(doc)); }
        else if (b.dataset.x === 'mail') {
          const ids = $$('#ex-to .chip.on', body).map(c => c.dataset.id);
          const emails = ids.map(id => Store.contact(id)?.email).filter(Boolean)
            .concat($('#ex-more', body).value.split(/[,;\s]+/).filter(s => s.includes('@')));
          if (!emails.length && !(await confirmBox('Aucun destinataire choisi. Ouvrir l\'e-mail quand même ?', 'Ouvrir'))) return;
          this.mailto(emails, subject || doc.title, this.toText(doc));
        }
      } catch (e) { console.error(e); toast('Erreur : ' + e.message, 'err'); }
      finally { b.disabled = false; }
    });
  },

  /* ---------- Agenda .ics (rappels dans Google Agenda / Outlook) ---------- */
  ics(fiches) {
    const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const dt = iso => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LCC Staff//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    fiches.filter(f => f.echeance).forEach(f => {
      const d = f.echeance.replace(/-/g, '');
      const d2 = addDays(f.echeance, 1).replace(/-/g, '');
      L.push('BEGIN:VEVENT', 'UID:' + f.id + '@lcc-staff', 'DTSTAMP:' + dt(nowISO()), 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + d2,
        'SUMMARY:' + e(`[P${f.priorite}] ${f.num} ${f.titre}`),
        'DESCRIPTION:' + e((f.description || '') + '\nResponsable : ' + Store.contactLabel(f.responsable) + (f.lieu ? '\nLieu : ' + lieuText(f.lieu) : '')),
        f.lieu ? 'LOCATION:' + e(lieuText(f.lieu)) : '');
      (f.rappels || []).filter(r => !r.fait).forEach(r => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(f.titre), 'TRIGGER;VALUE=DATE-TIME:' + dt(r.date), 'END:VALARM'));
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return new Blob([L.filter(Boolean).join('\r\n')], { type: 'text/calendar' });
  }
};

/* ---------- ZIP minimal (sans compression) pour le .docx ---------- */
const Zip = {
  crcTable: null,
  crc32(d) {
    if (!this.crcTable) { this.crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; this.crcTable[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = this.crcTable[(c ^ d[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  },
  build(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    files.forEach(([name, content]) => {
      const data = typeof content === 'string' ? enc.encode(content) : content;
      const nm = enc.encode(name);
      const crc = this.crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nm, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nm.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nm);
      offset += 30 + nm.length + data.length;
    });
    const cdSize = central.reduce((s, a) => s + a.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
  }
};
