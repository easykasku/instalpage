  (function () {
    // Aktif hanya jika URL memakai ?voice=1. Dicek sebelum script aplikasi menghapus query string.
    const root = document.getElementById("voice-root");
    if (new URLSearchParams(window.location.search).get("voice") !== "1") {
      root.remove();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    const openBtn = document.getElementById("voice-open");
    const closeBtn = document.getElementById("voice-close");
    const floatBox = document.getElementById("floatBox");
    const recText = document.getElementById("recText");
    const helperNote = document.getElementById("helperNote");
    const transcript = document.getElementById("transcript");
    const toggleRecBtn = document.getElementById("toggleRecBtn");
    const sendResultBtn = document.getElementById("sendResultBtn");

    let recognition = null;
    let isRecording = false;
    let finalTranscript = "";
    let manualStop = false;

    openBtn.addEventListener("click", () => { floatBox.hidden = !floatBox.hidden; });
    closeBtn.addEventListener("click", () => { stopRecording(); floatBox.hidden = true; });

    function syncBaseFromTextarea() {
      const current = transcript.value.trim();
      finalTranscript = current ? current + " " : "";
    }

    if (SpeechRecognition) {
      recognition = new SpeechRecognition();
      recognition.lang = "id-ID";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += piece + " ";
          } else {
            interim += piece;
          }
        }
        transcript.value = (finalTranscript + interim).trim();
      };

      recognition.onerror = (event) => {
        manualStop = true;
        isRecording = false;
        floatBox.classList.remove("is-recording");
        toggleRecBtn.textContent = "Mulai Rekam";
        recText.textContent = "Error";
        helperNote.textContent = "Kendala mikrofon/speech: " + event.error;
      };

      recognition.onend = () => {
        if (isRecording && !manualStop) {
          try {
            recognition.start();
            return;
          } catch (_) {}
        }
        isRecording = false;
        floatBox.classList.remove("is-recording");
        toggleRecBtn.textContent = "Mulai Rekam";
        if (recText.textContent === "Merekam...") {
          recText.textContent = "Selesai";
        }
      };
    } else {
      recText.textContent = "Tidak didukung";
      helperNote.textContent = "Browser ini tidak mendukung Web Speech API; teks tetap bisa diketik/ditempel manual.";
      toggleRecBtn.disabled = true;
    }

    function startRecording() {
      if (!recognition || isRecording) return;
      syncBaseFromTextarea();
      manualStop = false;
      isRecording = true;
      floatBox.classList.add("is-recording");
      toggleRecBtn.textContent = "Selesai";
      recText.textContent = "Merekam...";
      helperNote.textContent = "Sedang mendengarkan...";
      try {
        recognition.start();
      } catch (err) {
        isRecording = false;
        floatBox.classList.remove("is-recording");
        toggleRecBtn.textContent = "Mulai Rekam";
        recText.textContent = "Gagal mulai";
        helperNote.textContent = err.message || "Tidak bisa memulai perekaman.";
      }
    }

    function stopRecording() {
      if (!recognition) return;
      manualStop = true;
      isRecording = false;
      floatBox.classList.remove("is-recording");
      toggleRecBtn.textContent = "Mulai Rekam";
      recText.textContent = "Selesai";
      helperNote.textContent = "Siap dikirim ke chatbox.";
      try {
        recognition.stop();
      } catch (_) {}
    }

    toggleRecBtn.addEventListener("click", () => {
      if (isRecording) stopRecording();
      else startRecording();
    });

    sendResultBtn.addEventListener("click", async () => {
      stopRecording();
      const text = transcript.value.trim();
      if (!text) {
        recText.textContent = "Kosong";
        helperNote.textContent = "Belum ada teks untuk dikirim.";
        return;
      }

      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: "VOICE_RESULT", text }, "*");
        recText.textContent = "Terkirim";
        helperNote.textContent = "Mengirim hasil ke chatbox Apps Script...";
        return;
      }

      try {
        await navigator.clipboard.writeText(text);
        recText.textContent = "Disalin";
        helperNote.textContent = "Jendela Apps Script tidak terdeteksi; teks disalin ke clipboard.";
      } catch (_) {
        recText.textContent = "Opener hilang";
        helperNote.textContent = "Salin teks secara manual lalu tempel di chatbox.";
      }
    });
  })();
