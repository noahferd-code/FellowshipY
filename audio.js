// audio.js
// Title music and the "blip" sound effect.
'use strict';

const Sound = (() => {
  const music = new Audio('Audio/Fellowship.mp3');
  music.loop = true;
  music.preload = 'auto';
  music.volume = 0.7;

  // A few copies of the blip so hits that land close together can overlap.
  const blips = Array.from({ length: 4 }, () => {
    const a = new Audio('Audio/Blip.mp3');
    a.preload = 'auto';
    return a;
  });
  let nextBlip = 0;

  // Played when a Bard uses Play Music.
  const bardSong = new Audio('Audio/ConcerningHobbits.mp3');
  bardSong.preload = 'auto';
  let musicWanted = false;
  let unlocked = false;

  function tryMusic() {
    if (!musicWanted || !music.paused || document.hidden) return;
    // Browsers block sound until the player taps something; if this is
    // blocked, the first tap (see unlock below) starts it instead.
    music.play().catch(() => {});
  }

  // Runs on the player's first tap or key press. Starts the music if it was
  // blocked, and "wakes up" the spare blip copies so hit sounds can play later
  // during enemy turns (phones only allow sounds that were started by a tap once).
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    tryMusic();
    for (const b of blips.slice(1)) {
      b.muted = true;
      b.play()
        .then(() => { b.pause(); b.currentTime = 0; })
        .catch(() => {})
        .finally(() => { b.muted = false; });
    }
  }
  for (const ev of ['pointerdown', 'touchstart', 'keydown']) {
    document.addEventListener(ev, unlock, { capture: true, passive: true });
  }

  // Pause the music while the game is in a background tab / the phone is locked.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) music.pause();
    else tryMusic();
  });

  return {
    startMusic() {
      musicWanted = true;
      tryMusic();
    },
    stopMusic() {
      musicWanted = false;
      music.pause();
      music.currentTime = 0;
    },
    blip() {
      const b = blips[nextBlip];
      nextBlip = (nextBlip + 1) % blips.length;
      b.currentTime = 0;
      b.play().catch(() => {});
    },
    // Starts the Bard's song from the beginning (restarts it if already playing).
    bardSong() {
      bardSong.currentTime = 0;
      bardSong.play().catch(() => {});
    },
    // for testing
    get bardSongPlaying() { return !bardSong.paused; },
    get musicPlaying() { return !music.paused; },
  };
})();
