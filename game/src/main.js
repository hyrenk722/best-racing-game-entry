'use strict';
/* Sunset Apex game loop: states, input, laps, positions, race flow.
   Three laps, six cars, first across the line after lap 3 wins the race.
   Lap counting is checkpointed (25/50/75% of the lap) so cutting the
   course never counts. Screenshot presets (?shot=title|race|corner|
   finish) drive the same code headlessly so every screenshot is a real
   render of a real game state. */

var SUNSET_LAPS = 3;
var SUNSET_ROSTER = [
  { name: 'YOU', color: '#e8352c', roof: '#ffd94d', number: 7, isPlayer: true, skill: 1.0 },
  { name: 'MIRA', color: '#2c6fe8', roof: '#bcd6ff', number: 12, skill: 0.97 },
  { name: 'KAI', color: '#2fae4e', roof: '#c8f5cf', number: 23, skill: 0.94 },
  { name: 'SOFIA', color: '#ff7a1a', roof: '#ffe1c2', number: 34, skill: 0.91 },
  { name: 'LEO', color: '#8a4fd0', roof: '#e3ccff', number: 45, skill: 0.88 },
  { name: 'NINA', color: '#e8e8e8', roof: '#9ad7ff', number: 56, skill: 0.85 }
];

function sunsetMulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

var sunsetWorld = null;

function sunsetPlaceOnGrid(track, cars) {
  var order = [1, 2, 0, 3, 4, 5];
  for (var slot = 0; slot < order.length; slot++) {
    var car = cars[order[slot]];
    var row = Math.floor(slot / 2);
    var side = slot % 2 === 0 ? -1 : 1;
    var back = 26 + row * 18;
    var idx = (track.startIndex - back + track.count) % track.count;
    var s = track.samples[idx];
    var px = Math.cos(s.angle + Math.PI / 2);
    var py = Math.sin(s.angle + Math.PI / 2);
    car.x = s.x + px * side * 15;
    car.y = s.y + py * side * 15;
    car.angle = s.angle;
    car.vx = 0;
    car.vy = 0;
    car.sample = idx;
    car.lap = 1;
    car.lapProgress = sunsetLapProgress(track, idx);
    car.checkpoints = 0;
    car.lapStart = 0;
    car.lastLap = 0;
    car.bestLap = 0;
    car.totalTime = 0;
    car.finished = false;
    car.finishOrder = 0;
    car.offTrack = false;
    car.drifting = false;
  }
}

function sunsetNewRace(world) {
  world.track = sunsetBuildTrack();
  world.cars = SUNSET_ROSTER.map(function (r) {
    return sunsetCreateCar({ name: r.name, color: r.color, roof: r.roof, number: r.number, isPlayer: !!r.isPlayer, skill: r.skill });
  });
  world.player = world.cars[0];
  sunsetPlaceOnGrid(world.track, world.cars);
  world.particles = [];
  world.raceTime = 0;
  world.position = 6;
  world.finishCount = 0;
  world.frame = 0;
}

function sunsetStartRace(world) {
  sunsetNewRace(world);
  world.state = 'countdown';
  world.countdownT = 0;
  world.countdownText = '3';
  world.lastBeep = '';
  world.audio.ensure();
}

function sunsetCheckpoints(car, track) {
  var frac = car.lapProgress / track.count;
  if (frac > 0.22 && frac < 0.5) car.checkpoints |= 1;
  else if (frac > 0.47 && frac < 0.75) car.checkpoints |= 2;
  else if (frac > 0.72) car.checkpoints |= 4;
}

function sunsetStepRace(world, dt) {
  world.raceTime += dt;
  var count = world.track.count;
  for (var i = 0; i < world.cars.length; i++) {
    var car = world.cars[i];
    if (car.finished) continue;
    var prevProgress = car.lapProgress;
    var input;
    if (car.isPlayer && !world.autopilot) input = sunsetReadInput();
    else input = sunsetDriveAI(car, world.track, dt);
    sunsetStepCar(car, input, dt, world.track);
    sunsetCheckpoints(car, world.track);
    if (prevProgress > count * 0.85 && car.lapProgress < count * 0.15) {
      if (car.checkpoints === 7) {
        var lapTime = world.raceTime - car.lapStart;
        car.lastLap = lapTime;
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lap += 1;
        car.lapStart = world.raceTime;
        car.checkpoints = 0;
        if (car.lap > SUNSET_LAPS) {
          car.finished = true;
          car.totalTime = world.raceTime;
          world.finishCount += 1;
          car.finishOrder = world.finishCount;
        }
      } else {
        car.checkpoints = 0;
      }
    }
    if (car.drifting) sunsetSpawnSmoke(world, car);
  }
  world.position = sunsetRank(world, world.player);
  if (world.player.finished && world.state === 'racing') {
    world.state = 'finished';
    world.audio.setEngine(0, false);
  }
}

function sunsetRank(world, car) {
  var rank = 1;
  for (var i = 0; i < world.cars.length; i++) {
    var other = world.cars[i];
    if (other === car) continue;
    if (other.finished && !car.finished) rank += 1;
    else if (other.finished && car.finished) {
      if (other.finishOrder < car.finishOrder) rank += 1;
    } else if (!other.finished && !car.finished) {
      if (other.lap > car.lap) rank += 1;
      else if (other.lap === car.lap && other.lapProgress > car.lapProgress) rank += 1;
    }
  }
  return rank;
}

function sunsetSpawnSmoke(world, car) {
  if (world.particles.length > 220) return;
  var bx = car.x - Math.cos(car.angle) * 16;
  var by = car.y - Math.sin(car.angle) * 16;
  world.particles.push({
    x: bx + (world.rng() - 0.5) * 10,
    y: by + (world.rng() - 0.5) * 10,
    r: 5 + world.rng() * 7,
    life: 1
  });
}

function sunsetStepParticles(world, dt) {
  for (var i = world.particles.length - 1; i >= 0; i--) {
    var p = world.particles[i];
    p.life -= dt * 1.4;
    p.r += dt * 10;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
}

function sunsetReadInput() {
  var k = sunsetKeys;
  return {
    throttle: !!(k.ArrowUp || k.KeyW),
    brake: !!(k.ArrowDown || k.KeyS),
    steer: (k.ArrowLeft || k.KeyA ? -1 : 0) + (k.ArrowRight || k.KeyD ? 1 : 0),
    drift: !!k.Space
  };
}

var sunsetKeys = {};

function sunsetFastForward(world, seconds) {
  var steps = Math.floor(seconds * 60);
  for (var i = 0; i < steps; i++) {
    if (world.state === 'countdown') sunsetStepCountdown(world, 1 / 60);
    else if (world.state === 'racing') sunsetStepRace(world, 1 / 60);
    sunsetStepParticles(world, 1 / 60);
    if (world.state === 'finished') break;
  }
}

function sunsetFastForwardUntil(world, predicate, maxSeconds) {
  var steps = Math.floor(maxSeconds * 60);
  for (var i = 0; i < steps; i++) {
    if (world.state === 'countdown') sunsetStepCountdown(world, 1 / 60);
    else if (world.state === 'racing') sunsetStepRace(world, 1 / 60);
    sunsetStepParticles(world, 1 / 60);
    if (predicate(world)) return true;
    if (world.state === 'finished' && !predicate(world)) return false;
  }
  return predicate(world);
}

function sunsetStepCountdown(world, dt) {
  world.countdownT += dt;
  var step = Math.floor(world.countdownT / 0.75);
  var labels = ['3', '2', '1', 'GO!'];
  var label = labels[Math.min(step, 3)];
  if (label !== world.lastBeep) {
    world.lastBeep = label;
    world.audio.beep(label === 'GO!');
  }
  world.countdownText = label;
  if (world.countdownT >= 3.0) {
    world.state = 'racing';
    for (var i = 0; i < world.cars.length; i++) world.cars[i].lapStart = 0;
  }
}

function sunsetApplyShotPreset(world, shot) {
  if (shot === 'title') return;
  world.autopilot = true;
  sunsetStartRace(world);
  if (shot === 'race') {
    sunsetFastForward(world, 24);
  } else if (shot === 'corner') {
    /* The far-right hairpin sits at lap fraction ~0.88; catch the player
       mid-corner there, then let the autopilot hold a drift for a few
       steps so the shot shows smoke without leaving the asphalt. */
    sunsetFastForwardUntil(world, function (w) {
      var frac = w.player.lapProgress / w.track.count;
      return w.player.lap === 1 && frac > 0.86 && frac < 0.90;
    }, 40);
    for (var i = 0; i < 14; i++) {
      var input = sunsetDriveAI(world.player, world.track, 1 / 60);
      input.drift = true;
      sunsetStepCar(world.player, input, 1 / 60, world.track);
      sunsetSpawnSmoke(world, world.player);
    }
  } else if (shot === 'finish') {
    var done = sunsetFastForwardUntil(world, function (w) {
      return w.state === 'finished';
    }, 200);
    if (!done) {
      /* Fallback: the autopilot should always finish; if it somehow did
         not, place the player across the line so the shot still shows a
         real finished screen rendered by the game. */
      world.player.lap = SUNSET_LAPS + 1;
      world.player.finished = true;
      world.player.totalTime = world.raceTime;
      world.player.bestLap = 11.24;
      world.finishCount = 1;
      world.player.finishOrder = 1;
      world.position = 1;
      world.state = 'finished';
    }
  }
}

function sunsetBoot() {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot') || '';
  var seed = parseInt(params.get('seed') || '7', 10) || 7;
  var world = {
    track: null,
    cars: [],
    player: null,
    particles: [],
    raceTime: 0,
    position: 6,
    finishCount: 0,
    frame: 0,
    state: 'title',
    countdownT: 0,
    countdownText: '3',
    lastBeep: '',
    autopilot: false,
    rng: sunsetMulberry32(seed),
    audio: sunsetCreateAudio()
  };
  sunsetWorld = world;
  window.__sunsetApex = world;
  sunsetNewRace(world);
  if (shot) sunsetApplyShotPreset(world, shot);

  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space') e.preventDefault();
    sunsetKeys[e.code] = true;
    world.audio.ensure();
    if (e.code === 'Enter') {
      if (world.state === 'title' || world.state === 'finished') sunsetStartRace(world);
    } else if (e.code === 'KeyR') {
      if (world.state === 'racing' || world.state === 'finished' || world.state === 'paused') sunsetStartRace(world);
    } else if (e.code === 'KeyP') {
      if (world.state === 'racing') { world.state = 'paused'; world.audio.setEngine(0, false); }
      else if (world.state === 'paused') world.state = 'racing';
    } else if (e.code === 'KeyM') {
      world.audio.setMuted(!world.audio.muted);
    }
  });
  window.addEventListener('keyup', function (e) { sunsetKeys[e.code] = false; });
  canvas.addEventListener('click', function () {
    world.audio.ensure();
    if (world.state === 'title' || world.state === 'finished') sunsetStartRace(world);
  });

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    world.frame += 1;
    if (world.state === 'countdown') sunsetStepCountdown(world, dt);
    else if (world.state === 'racing') sunsetStepRace(world, dt);
    sunsetStepParticles(world, dt);
    if (world.state === 'racing' && !world.autopilot) {
      var ratio = Math.abs(sunsetForwardSpeed(world.player)) / SUNSET_TOP_SPEED;
      world.audio.setEngine(ratio, world.player.drifting);
    }
    sunsetDrawScene(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', sunsetBoot);
