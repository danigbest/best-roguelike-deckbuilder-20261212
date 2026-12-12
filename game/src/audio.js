// EMBERFALL — synthesized WebAudio SFX. No audio files, no network.
(function () {
  'use strict';
  var EF = (window.EF = window.EF || {});
  var ctx = null;
  var muted = false;
  var unlocked = false; // browsers require a user gesture before audio

  function ensure() {
    if (muted || !unlocked) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (err) { return null; }
  }

  function tone(freq, dur, type, gain, slideTo) {
    var ac = ensure(); if (!ac) return;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(g); g.connect(ac.destination);
    osc.start(); osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain) {
    var ac = ensure(); if (!ac) return;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource(); src.buffer = buf;
    var g = ac.createGain(); g.gain.value = gain || 0.12;
    var filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter); filter.connect(g); g.connect(ac.destination);
    src.start();
  }

  EF.sfx = {
    click: function () { tone(660, 0.06, 'triangle', 0.05); },
    card: function () { tone(440, 0.09, 'triangle', 0.06, 720); },
    hit: function () { noise(0.14, 0.16); tone(140, 0.14, 'square', 0.05, 70); },
    block: function () { tone(220, 0.12, 'sine', 0.09, 180); },
    hurt: function () { tone(200, 0.2, 'sawtooth', 0.07, 90); },
    coin: function () { tone(990, 0.08, 'sine', 0.06); setTimeout(function () { tone(1320, 0.12, 'sine', 0.06); }, 70); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.25, 'triangle', 0.08); }, i * 120); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { tone(f, 0.3, 'triangle', 0.08); }, i * 160); }); },
    unlock: function () { unlocked = true; },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
  };
})();
