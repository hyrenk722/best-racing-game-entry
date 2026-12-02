'use strict';
/* Sunset Apex sound: everything synthesised with WebAudio, no files.
   A sawtooth engine hum follows speed, a noise burst scratches when the
   car drifts, and short blips count the start down. Silent until the
   first user gesture, as browsers require. */

function sunsetCreateAudio() {
  var api = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    muted: false,
    ensure: function () {
      if (api.ctx) {
        if (api.ctx.state === 'suspended') api.ctx.resume();
        return;
      }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        api.ctx = new AC();
        api.engineOsc = api.ctx.createOscillator();
        api.engineOsc.type = 'sawtooth';
        api.engineOsc.frequency.value = 70;
        var filter = api.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        api.engineGain = api.ctx.createGain();
        api.engineGain.gain.value = 0;
        api.engineOsc.connect(filter);
        filter.connect(api.engineGain);
        api.engineGain.connect(api.ctx.destination);
        api.engineOsc.start();
        var len = api.ctx.sampleRate;
        var buf = api.ctx.createBuffer(1, len, api.ctx.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        var src = api.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        var skidFilter = api.ctx.createBiquadFilter();
        skidFilter.type = 'bandpass';
        skidFilter.frequency.value = 1400;
        api.skidGain = api.ctx.createGain();
        api.skidGain.gain.value = 0;
        src.connect(skidFilter);
        skidFilter.connect(api.skidGain);
        api.skidGain.connect(api.ctx.destination);
        src.start();
      } catch (e) { api.ctx = null; }
    },
    setEngine: function (ratio, drifting) {
      if (!api.ctx || api.muted) return;
      api.engineOsc.frequency.value = 62 + ratio * 175;
      api.engineGain.gain.value = 0.028 + ratio * 0.035;
      api.skidGain.gain.value = drifting ? 0.05 : 0;
    },
    beep: function (final) {
      if (!api.ctx || api.muted) return;
      try {
        var o = api.ctx.createOscillator();
        var g = api.ctx.createGain();
        o.type = 'sine';
        o.frequency.value = final ? 880 : 440;
        g.gain.value = 0.12;
        o.connect(g);
        g.connect(api.ctx.destination);
        o.start();
        o.stop(api.ctx.currentTime + (final ? 0.4 : 0.15));
      } catch (e) { /* sound is decoration, never fatal */ }
    },
    setMuted: function (m) {
      api.muted = m;
      if (api.ctx) {
        if (api.engineGain) api.engineGain.gain.value = 0;
        if (api.skidGain) api.skidGain.gain.value = 0;
      }
    }
  };
  return api;
}
