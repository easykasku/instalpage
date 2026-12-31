// Ganti dengan URL /exec dari Gerbang.gs
    const GERBANG_URL = 'https://script.google.com/macros/s/AKfycbzNUhVa_VqXJLRqXoogCCi7AyCzs0q6o3DbMeqsI-tNtAaBRc2U_J1utKBBL0zLWkQ/exec';

    const KEY_ADDED = 'easykasku_added_to_home';
    const KEY_CODE = 'easykasku_saved_code';
    let sedangCek = false;

    // Parameter URL: ?reset=1, ?code=XXXXXX, ?ganti=1
    const params = new URLSearchParams(window.location.search);
    if (params.get('reset') === '1') {
      try {
        localStorage.removeItem(KEY_ADDED);
        localStorage.removeItem(KEY_CODE);
        localStorage.removeItem('easykasku_saved_pin');
      } catch (e) {}
      history.replaceState(null, '', window.location.pathname);
    }

    const urlCode = (params.get('code') || '').trim().toUpperCase();
    const forceChangeCode = params.get('ganti') === '1';

    if (urlCode || forceChangeCode) {
      history.replaceState(null, '', window.location.pathname);
    }

    const appFrame = document.getElementById('app-frame');
    const trialSwitchBtn = document.getElementById('trial-switch-btn');
    const onboardingScreen = document.getElementById('onboarding-screen');
    const pinScreen = document.getElementById('pin-screen');
    const logoScreen = document.getElementById('logo-screen');
    const confirmCheckbox = document.getElementById('confirm-added');
    const btnContinue = document.getElementById('btn-continue');
    const tabButtons = document.querySelectorAll('.tab-btn');
    const guidePanels = {
      android: document.getElementById('guide-android'),
      ios: document.getElementById('guide-ios')
    };

    const pinForm = document.getElementById('pin-form');
    const pinBoxesWrap = document.getElementById('pin-boxes');
    const pinBoxes = Array.from(document.querySelectorAll('.pin-box'));
    const pinError = document.getElementById('pin-error');

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    function setTab(platform) {
      tabButtons.forEach((btn) => {
        const active = btn.dataset.target === platform;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      guidePanels.android.classList.toggle('active', platform === 'android');
      guidePanels.ios.classList.toggle('active', platform === 'ios');
    }
    setTab(isIOS ? 'ios' : 'android');
    tabButtons.forEach((btn) => btn.addEventListener('click', () => setTab(btn.dataset.target)));

    function showCodeScreen() {
      trialSwitchBtn.classList.remove('visible');
      onboardingScreen.classList.remove('active');
      logoScreen.classList.remove('active');
      pinScreen.classList.add('active');
      pinError.textContent = '';
      pinBoxes.forEach((b) => { b.value = ''; });
      setTimeout(() => pinBoxes[0].focus(), 200);
    }

    function showLogo() {
      onboardingScreen.classList.remove('active');
      pinScreen.classList.remove('active');
      logoScreen.classList.remove('hidden');
      logoScreen.classList.add('active');
    }

    function openApp(url, isTrial) {
      showLogo();
      trialSwitchBtn.classList.toggle('visible', !!isTrial);

      let done = false;
      function finishLogo() {
        if (done) return;
        done = true;
        setTimeout(() => logoScreen.classList.add('hidden'), 250);
      }

      appFrame.addEventListener('load', finishLogo, { once: true });
      appFrame.src = url;
      setTimeout(finishLogo, 5000);
    }

    function tampilkanGagal(pesan) {
      showCodeScreen();
      pinError.textContent = pesan;
      pinBoxesWrap.classList.remove('shake');
      void pinBoxesWrap.offsetWidth;
      pinBoxesWrap.classList.add('shake');
    }

    // diam = true: kunjungan ulang dengan alamat tersimpan. Aplikasi sudah terbuka,
    // jadi verifikasi berjalan di belakang layar dan hanya menutup aplikasi kalau kode ternyata tidak berlaku.
    async function verifyCode(code, diam) {
      if (sedangCek) return;
      sedangCek = true;
      const normalized = String(code || '').trim().toUpperCase();
      if (!diam) showLogo();

      try {
        const res = await fetch(GERBANG_URL, { method: 'POST', body: normalized });
        const data = await res.json();
        if (!data.ok) {
          if (diam) {
            try {
              localStorage.removeItem('easykasku_url');
              localStorage.removeItem('easykasku_trial');
            } catch (e) {}
            showCodeScreen();
            tampilkanGagal(data.pesan);
          } else {
            tampilkanGagal(data.pesan);
          }
          return;
        }
        try {
          localStorage.setItem(KEY_ADDED, '1');
          localStorage.setItem(KEY_CODE, normalized);
          localStorage.setItem('easykasku_url', data.url);
          localStorage.setItem('easykasku_trial', data.trial ? '1' : '0');
          localStorage.removeItem('easykasku_saved_pin');
        } catch (e) {}
        if (!diam) openApp(data.url, data.trial);
      } catch (e) {
        // saat diam, aplikasi tetap dibiarkan terbuka walau tidak ada koneksi
        if (!diam) tampilkanGagal('Tidak bisa terhubung. Periksa internet lalu coba lagi.');
      } finally {
        sedangCek = false;
      }
    }

    function getEnteredCode() {
      return pinBoxes.map((box) => box.value.trim().toUpperCase()).join('');
    }

    trialSwitchBtn.addEventListener('click', showCodeScreen);

    pinBoxes.forEach((box, idx) => {
      box.addEventListener('input', () => {
        const clean = box.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        box.value = clean.slice(-1);
        pinError.textContent = '';
        if (box.value && idx < pinBoxes.length - 1) pinBoxes[idx + 1].focus();
        const fullCode = getEnteredCode();
        if (fullCode.length === pinBoxes.length) verifyCode(fullCode);
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) pinBoxes[idx - 1].focus();
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData || window.clipboardData)
          .getData('text')
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, pinBoxes.length);
        pasted.split('').forEach((ch, i) => { pinBoxes[i].value = ch; });
        if (pasted.length === pinBoxes.length) {
          verifyCode(pasted);
        } else if (pasted.length > 0) {
          pinBoxes[pasted.length].focus();
        }
      });
    });

    pinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = getEnteredCode();
      if (code.length < pinBoxes.length) {
        pinError.textContent = 'Masukkan 6 karakter kode akses lengkap.';
        return;
      }
      verifyCode(code);
    });

    confirmCheckbox.addEventListener('change', () => {
      btnContinue.disabled = !confirmCheckbox.checked;
    });

    btnContinue.addEventListener('click', () => {
      if (!confirmCheckbox.checked) return;
      try { localStorage.setItem(KEY_ADDED, '1'); } catch (e) {}
      showCodeScreen();
    });

    let alreadyAdded = false;
    let savedCode = '';
    try {
      alreadyAdded = localStorage.getItem(KEY_ADDED) === '1';
      savedCode = (localStorage.getItem(KEY_CODE) || localStorage.getItem('easykasku_saved_pin') || '').toUpperCase();
    } catch (e) {}

    if (urlCode) {
      verifyCode(urlCode);
    } else if (forceChangeCode) {
      showCodeScreen();
    } else if (alreadyAdded && savedCode) {
      let urlTersimpan = '', trialTersimpan = false;
      try {
        urlTersimpan = localStorage.getItem('easykasku_url') || '';
        trialTersimpan = localStorage.getItem('easykasku_trial') === '1';
      } catch (e) {}
      if (urlTersimpan) {
        openApp(urlTersimpan, trialTersimpan); // langsung terbuka, tanpa menunggu Apps Script
        verifyCode(savedCode, true);
      } else {
        verifyCode(savedCode);
      }
    } else if (alreadyAdded) {
      showCodeScreen();
    } else {
      onboardingScreen.classList.add('active');
    }
  

  (function () {
    const teks = [
      '🔐 Masukkan kode pribadi',
      '🔑 Dapatkan kode akses',
      '✨ Full version di sini',
      '🐣 Promo early bird',
      '🔥 Diskon 50%'
    ];
    const label = trialSwitchBtn.querySelector('span');
    let urutan = 0;

    setInterval(() => {
      if (trialSwitchBtn.classList.contains('tenggelam')) return;
      label.classList.add('ganti');
      setTimeout(() => {
        urutan = (urutan + 1) % teks.length;
        label.textContent = teks[urutan];
        trialSwitchBtn.setAttribute('aria-label', teks[urutan]);
        label.classList.remove('ganti');
      }, 250);
    }, 2500);

    let timer;
    function sembunyikan() {
      trialSwitchBtn.classList.add('tenggelam');
      clearTimeout(timer);
      timer = setTimeout(() => trialSwitchBtn.classList.remove('tenggelam'), 3000);
    }

    // Sinyal scroll dikirim dari aplikasi di dalam iframe
    window.addEventListener('message', (e) => {
      if (e.data === 'easykasku-scroll') sembunyikan();
    });

    // Klik: menggantikan aksi klik yang lama
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#trial-switch-btn')) return;
      e.stopPropagation();

      // Kalau sedang menyelip, ketukan pertama hanya memunculkan tombol
      if (trialSwitchBtn.classList.contains('tenggelam')) {
        clearTimeout(timer);
        trialSwitchBtn.classList.remove('tenggelam');
        return;
      }
      if (urutan === 0) {
        showCodeScreen();
      } else {
        window.open(document.querySelector('.pin-link').href, '_blank', 'noopener');
      }
    }, true);
  })();
