(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const kotak = document.getElementById('rekam');
  const layar = kotak.querySelector('.teks');
  let tunggu = null;
  let rec = null, tujuan = null, asal = '', final = '', sementara = '';
  const balas = (pesan) => { if (tujuan) tujuan.postMessage(pesan, asal); };

  // pisahkan tiap item dengan koma: sesudah nominal (k, rb, ribu, juta, angka ribuan)
  function pisahItem(teks) {
    const satuan = '(?:k|rb|ribu(?:an)?|jt|juta|seribu|sejuta)';
    const nominal = '(?:\\d+(?:[.,]\\d+)?\\s?' + satuan + '|\\d{1,3}(?:\\.\\d{3})+|\\d{4,}(?!\\s?' + satuan + ')|' + satuan.replace('k|', '') + ')';
    const pola = new RegExp('(\\b' + nominal + '\\b(?:\\s(?:setengah|rupiah))?)' +
      // jangan pisah bila nominal masih berlanjut (1 juta 200 ribu) atau sisanya hanya keterangan waktu
      '(?!\\s*$|\\s(?:\\d+(?:[.,]\\d+)?\\s?' + satuan + '|\\d+\\sratus|(?:[a-z]+\\s)?(?:ratus|puluh|belas)\\b|(?:setengah|rupiah)\\b|(?:tadi|kemarin|kemaren)(?:\\s(?:pagi|siang|sore|malam))?\\s*$))' +
      '[\\s,.]+(?:(?:dan|terus|trus|lalu|sama|kemudian|juga)\\s+)*', 'gi');
    return teks.replace(pola, '$1, ').replace(/,\s*$/, '');
  }

  function tutup(kirim) {
    if (!rec) return;
    if (kirim && !(final + sementara).trim()) { layar.textContent = 'Belum ada suara yang tertangkap. Bicara lagi, atau ketuk di luar untuk batal.'; return; }
    const r = rec; rec = null;
    kotak.hidden = true;
    let beres = false;
    r.onerror = null;
    const akhiri = () => {
      if (beres) return;
      beres = true;
      r.onend = r.onresult = null;
      try { r.abort(); } catch (_) {}
      const teks = (final + ' ' + sementara).replace(/\s+/g, ' ').trim();
      if (kirim && teks) balas({ type: 'easykasku-voice-result', transcript: pisahItem(teks) });
      balas({ type: 'easykasku-voice-state', listening: false });
    };
    r.onend = akhiri;
    if (kirim) { r.stop(); setTimeout(akhiri, 1500); } else akhiri();
  }

  function mulai() {
    if (rec) return;
    if (!SR) { balas({ type: 'easykasku-voice-error', error: 'browser tidak mendukung' }); return; }
    final = ''; sementara = '';
    let simpan = '';
    rec = new SR();
    rec.lang = 'id-ID';
    rec.continuous = !/iPad|iPhone|iPod/.test(navigator.userAgent);
    rec.interimResults = true;
    clearTimeout(tunggu);
    const ini = rec;
    tunggu = setTimeout(() => {
      if (rec === ini && !(final + sementara).trim()) layar.textContent = 'Belum ada teks. Ketuk di luar untuk batal, lalu coba lagi semenit lagi.';
    }, 4000);
    rec.onresult = (e) => {
      let tetap = '';
      sementara = '';
      for (const h of e.results) { if (h.isFinal) tetap += h[0].transcript + ' '; else sementara += h[0].transcript; }
      final = simpan + tetap;
      layar.textContent = (final + sementara).trim();
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech') { layar.textContent = 'Tidak terdengar suara.'; return; }
      balas({ type: 'easykasku-voice-error', error: e.error });
      tutup(false);
    };
    rec.onend = () => { if (rec) { simpan = final; try { rec.start(); } catch (_) { tutup(true); } } };
    try {
      rec.start();
      layar.textContent = 'Silakan bicara...';
      kotak.hidden = false;
      balas({ type: 'easykasku-voice-state', listening: true });
    } catch (e) {
      rec = null;
      balas({ type: 'easykasku-voice-error', error: e.message });
    }
  }

  window.addEventListener('message', (e) => {
    if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/.test(e.origin)) return;
    const jenis = e.data && e.data.type;
    if (jenis !== 'easykasku-voice-start' && jenis !== 'easykasku-voice-stop') return;
    tujuan = e.source; asal = e.origin;
    // "stop" saat tidak sedang merekam berarti status aplikasi tertinggal: mulai baru
    if (jenis === 'easykasku-voice-stop' && rec) tutup(true); else { tutup(false); mulai(); }
  });
  kotak.querySelector('button').addEventListener('click', () => tutup(true));
  // ketukan di mana pun selain tombol kirim = batal
  kotak.addEventListener('click', (e) => { if (!e.target.closest('button')) tutup(false); });
  document.getElementById('tirai').addEventListener('click', () => tutup(false));
})();
