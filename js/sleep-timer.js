// Player utilities: sleep timer and remembered volume preference.
import { openModal } from "./modal.js";
import { showError, showSuccess } from "./toast.js";

const audio = document.getElementById("audioPlayer");
const volume = document.getElementById("volumeBar");
const muteButton = document.getElementById("muteBtn");
const timerButton = document.getElementById("sleepTimerBtn");
const VOLUME_KEY = "soundwave:volume";

// Keep the volume preference across visits. Storage can be unavailable in
// private browsing contexts, so the player remains usable when it throws.
try {
  const savedVolume = Number(localStorage.getItem(VOLUME_KEY));
  if (localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(savedVolume)) {
    const safeVolume = Math.min(1, Math.max(0, savedVolume));
    audio.volume = safeVolume;
    audio.muted = safeVolume === 0;
    volume.value = String(safeVolume);
    muteButton.textContent = audio.muted ? "🔇" : "🔊";
    muteButton.setAttribute("aria-label", audio.muted ? "Unmute audio" : "Mute audio");
  }
} catch {
  // Use the browser's default volume when storage is disabled.
}

function rememberVolume() {
  try {
    localStorage.setItem(VOLUME_KEY, String(audio.volume));
  } catch {
    // Volume persistence is an enhancement; playback should still work.
  }
}

volume.addEventListener("input", rememberVolume);
muteButton.addEventListener("click", () => {
  // The main player toggles `muted` on this same click.
  queueMicrotask(rememberVolume);
});

let timeoutId = null;
let countdownId = null;
let deadline = 0;

function clearTimer() {
  window.clearTimeout(timeoutId);
  window.clearInterval(countdownId);
  timeoutId = null;
  countdownId = null;
  deadline = 0;
  timerButton.textContent = "Sleep timer";
  timerButton.setAttribute("aria-pressed", "false");
  timerButton.setAttribute("aria-label", "Set a sleep timer");
}

function updateCountdown() {
  const secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  timerButton.textContent = `Sleep ${minutes}:${seconds}`;
  timerButton.setAttribute("aria-label", `Sleep timer active, ${minutes} minutes and ${seconds} seconds remaining. Activate to cancel.`);
}

timerButton.addEventListener("click", () => {
  if (timeoutId !== null) {
    clearTimer();
    showSuccess("Sleep timer cancelled.");
    return;
  }

  openModal({
    title: "Set sleep timer",
    body: "Pause playback automatically after the selected number of minutes (1–240).",
    fields: [{ name: "minutes", type: "number", placeholder: "Minutes (for example, 30)" }],
    actions: [
      { label: "Cancel", style: "ghost" },
      {
        label: "Start timer",
        onClick: (fields, close) => {
          const minutes = Number(fields.minutes.value);
          if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) {
            showError("Enter a whole number between 1 and 240 minutes.");
            return;
          }

          deadline = Date.now() + minutes * 60 * 1000;
          timerButton.setAttribute("aria-pressed", "true");
          updateCountdown();
          countdownId = window.setInterval(updateCountdown, 1000);
          timeoutId = window.setTimeout(() => {
            audio.pause();
            clearTimer();
            showSuccess("Sleep timer finished. Playback paused.");
          }, minutes * 60 * 1000);
          close(null);
          showSuccess(`Playback will pause in ${minutes} minute${minutes === 1 ? "" : "s"}.`);
        },
      },
    ],
  });
});
