/* Annotation de photo : flèche, cercle, rectangle, trait libre, texte. Renvoie un nouveau JPEG (l'original est conservé). */
'use strict';

const Annotator = {
  open(blob) {
    return new Promise(async resolve => {
      const url = URL.createObjectURL(blob);
      const img = await loadImage(url);
      const max = 2000;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const shapes = [];
      let tool = 'arrow', color = '#ff1744', size = 2, cur = null;
      const COLORS = ['#ff1744', '#ffea00', '#00e676', '#2979ff', '#ffffff', '#000000'];
      const box = el(`<div class="modal-bg"><div class="modal full" role="dialog" aria-label="Annoter la photo">
        <div class="anno-bar">
          <button data-t="arrow" title="Flèche">➚</button>
          <button data-t="circle" title="Cercle">◯</button>
          <button data-t="rect" title="Rectangle">▭</button>
          <button data-t="pen" title="Trait libre">✎</button>
          <button data-t="text" title="Texte">T</button>
          <span style="width:6px"></span>
          ${COLORS.map(c => `<button class="col" data-c="${c}" style="background:${c}" aria-label="Couleur ${c}"></button>`).join('')}
          <button data-s="1" title="Épaisseur">▁▂▃</button>
          <span class="spacer"></span>
          <button data-a="undo" title="Annuler le dernier tracé">↶</button>
          <button data-a="cancel" title="Fermer sans enregistrer">✕</button>
          <button data-a="save" title="Enregistrer" style="background:#2e7d32;border-color:#2e7d32">✔ Enregistrer</button>
        </div>
        <div class="anno-stage"><canvas></canvas></div></div></div>`);
      $('#modal-root').appendChild(box);
      const cv = $('canvas', box); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      const lw = () => Math.max(3, Math.round(Math.max(W, H) / 220)) * [0.6, 1, 1.7][size - 1 < 0 ? 0 : (size - 1) % 3];
      const refresh = () => {
        $$('[data-t]', box).forEach(b => b.classList.toggle('on', b.dataset.t === tool));
        $$('[data-c]', box).forEach(b => b.classList.toggle('on', b.dataset.c === color));
        $('[data-s]', box).textContent = ['▁ fin', '▂ moyen', '▃ épais'][(size - 1) % 3];
      };
      const draw = () => {
        g.drawImage(img, 0, 0, W, H);
        shapes.concat(cur ? [cur] : []).forEach(s => drawShape(g, s));
      };
      function drawShape(g, s) {
        g.save();
        g.strokeStyle = g.fillStyle = s.color; g.lineWidth = s.lw; g.lineCap = g.lineJoin = 'round';
        g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = s.lw;
        const [x1, y1] = s.a, [x2, y2] = s.b || s.a;
        if (s.t === 'pen') { g.beginPath(); s.pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
        else if (s.t === 'rect') { g.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); }
        else if (s.t === 'circle') { g.beginPath(); g.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2 + 1, Math.abs(y2 - y1) / 2 + 1, 0, 0, Math.PI * 2); g.stroke(); }
        else if (s.t === 'arrow') {
          const ang = Math.atan2(y2 - y1, x2 - x1), hl = s.lw * 4.5;
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - Math.cos(ang) * hl * 0.6, y2 - Math.sin(ang) * hl * 0.6); g.stroke();
          g.beginPath(); g.moveTo(x2, y2);
          g.lineTo(x2 - hl * Math.cos(ang - 0.45), y2 - hl * Math.sin(ang - 0.45));
          g.lineTo(x2 - hl * Math.cos(ang + 0.45), y2 - hl * Math.sin(ang + 0.45));
          g.closePath(); g.fill();
        } else if (s.t === 'text') {
          const fs = Math.round(s.lw * 7);
          g.font = `700 ${fs}px Barlow, Arial, sans-serif`; g.textBaseline = 'top';
          g.shadowBlur = 0; g.lineWidth = fs / 6; g.strokeStyle = s.color === '#000000' ? '#fff' : '#000';
          s.text.split('\n').forEach((line, i) => { g.strokeText(line, x1, y1 + i * fs * 1.15); g.fillText(line, x1, y1 + i * fs * 1.15); });
        }
        g.restore();
      }
      const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
      cv.addEventListener('pointerdown', async e => {
        e.preventDefault();
        const p = pos(e);
        if (tool === 'text') {
          const t = await promptBox('Texte à ajouter', '', { placeholder: 'ex : fuite ici' });
          if (t) { shapes.push({ t: 'text', a: p, text: t, color, lw: lw() }); draw(); }
          return;
        }
        cv.setPointerCapture(e.pointerId);
        cur = { t: tool, a: p, b: p, pts: [p], color, lw: lw() };
        draw();
      });
      cv.addEventListener('pointermove', e => {
        if (!cur) return;
        const p = pos(e); cur.b = p; if (cur.t === 'pen') cur.pts.push(p); draw();
      });
      const up = () => { if (!cur) return; const d = Math.hypot(cur.b[0] - cur.a[0], cur.b[1] - cur.a[1]); if (d > 4 || cur.t === 'pen') shapes.push(cur); cur = null; draw(); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      $$('[data-t]', box).forEach(b => b.onclick = () => { tool = b.dataset.t; refresh(); });
      $$('[data-c]', box).forEach(b => b.onclick = () => { color = b.dataset.c; refresh(); });
      $('[data-s]', box).onclick = () => { size = size % 3 + 1; refresh(); };
      const finish = async save => {
        let out = null;
        if (save && shapes.length) out = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.86));
        box.remove(); URL.revokeObjectURL(url);
        resolve(out);
      };
      $('[data-a=undo]', box).onclick = () => { shapes.pop(); draw(); };
      $('[data-a=cancel]', box).onclick = async () => { if (!shapes.length || await confirmBox('Abandonner les annotations ?', 'Abandonner', true)) finish(false); };
      $('[data-a=save]', box).onclick = () => finish(true);
      refresh(); draw();
    });
  }
};
