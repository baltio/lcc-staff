/* QR code scanner: camera (or a photo of the code) → text.
   Uses the browser's own reader when there is one (Android, Mac), otherwise jsQR (js/vendor, Apache-2.0),
   loaded only when needed. */
'use strict';

const Scan = {
  _dec: null,
  loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Cannot load ' + src)); document.head.appendChild(s); });
  },
  /* returns async (image source) => text | null */
  async decoder() {
    if (this._dec) return this._dec;
    if ('BarcodeDetector' in window) {
      try {
        if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
          const d = new BarcodeDetector({ formats: ['qr_code'] });
          return (this._dec = async src => { const r = await d.detect(src); return r.length ? r[0].rawValue : null; });
        }
      } catch (e) { /* fall back to jsQR */ }
    }
    if (typeof jsQR === 'undefined') await this.loadScript('js/vendor/jsQR.js');
    const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
    return (this._dec = async src => {
      const w0 = src.videoWidth || src.naturalWidth || src.width, h0 = src.videoHeight || src.naturalHeight || src.height;
      if (!w0 || !h0) return null;
      const k = Math.min(1, 1000 / Math.max(w0, h0)), w = Math.round(w0 * k), h = Math.round(h0 * k);
      c.width = w; c.height = h; ctx.drawImage(src, 0, 0, w, h);
      const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
      return r ? r.data : null;
    });
  },
  async decodeFile(file) {
    const dec = await this.decoder();
    const bmp = await createImageBitmap(file);
    try { return await dec(bmp); } finally { bmp.close && bmp.close(); }
  },
  /* scanner window; resolves with the text read, or null if cancelled */
  open(title = 'Scan the QR code') {
    return new Promise(resolve => {
      let stream = null, timer = null, done = false;
      const body = el(`<div class="scan">
        <div class="scan-view"><video playsinline muted autoplay></video><div class="scan-frame"></div></div>
        <p class="small muted scan-msg">Starting the camera…</p>
        <label class="btn" style="width:100%;justify-content:center">📷 Use a photo of the code<input type="file" accept="image/*" hidden></label>
      </div>`);
      const video = $('video', body), msg = $('.scan-msg', body);
      const stop = () => { clearTimeout(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
      const finish = text => { if (done) return; done = true; stop(); m.close(); resolve(text); };
      const m = openModal({ title, body, cls: 'scan-modal', actions: [{ label: 'Cancel', onClick: () => { if (!done) { done = true; stop(); resolve(null); } } }], onClose: () => { if (!done) { done = true; stop(); resolve(null); } } });
      $('input[type=file]', body).onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        msg.textContent = I18n.tr('Reading the photo…');
        try { const t = await this.decodeFile(f); if (t) finish(t); else msg.textContent = I18n.tr('No QR code found in this photo. Take it closer, flat and sharp.'); }
        catch (err) { msg.textContent = err.message; }
      };
      (async () => {
        let dec;
        try { dec = await this.decoder(); } catch (e) { msg.textContent = e.message; return; }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = I18n.tr('No camera here: use a photo of the code, or paste the link.'); return; }
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }); }
        catch (e) { msg.textContent = I18n.tr(e.name === 'NotAllowedError' ? 'Camera refused: allow it in the browser settings, or use a photo of the code.' : 'No camera here: use a photo of the code, or paste the link.'); return; }
        if (done) { stop(); return; }
        video.srcObject = stream;
        try { await video.play(); } catch (e) { /* autoplay: muted video plays anyway */ }
        msg.textContent = I18n.tr('Point the camera at the QR code.');
        const tick = async () => {
          if (done) return;
          try { if (video.readyState >= 2) { const t = await dec(video); if (t) { if (navigator.vibrate) navigator.vibrate(80); finish(t); return; } } } catch (e) { /* next frame */ }
          timer = setTimeout(tick, 250);
        };
        tick();
      })();
    });
  }
};
