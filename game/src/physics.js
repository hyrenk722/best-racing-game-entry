'use strict';
/* Sunset Apex car physics: arcade handling with real drift.
   Velocity is a vector; each step it is split into forward and lateral
   parts. Engine force pushes forward, lateral grip bleeds sideways slide
   away, and holding drift (SPACE) loosens the grip so the tail steps out.
   Off the asphalt the car drags hard and caps at a crawl; a soft wall
   keeps it from wandering far from the track. */

var SUNSET_TOP_SPEED = 520;
var SUNSET_ACCEL = 430;
var SUNSET_BRAKE = 620;
var SUNSET_REVERSE_MAX = 130;
var SUNSET_DRAG = 0.82;
var SUNSET_STEER_RATE = 2.7;
var SUNSET_GRIP = 8.0;
var SUNSET_DRIFT_GRIP = 2.1;

function sunsetCreateCar(cfg) {
  return {
    name: cfg.name,
    color: cfg.color,
    roof: cfg.roof,
    number: cfg.number,
    isPlayer: !!cfg.isPlayer,
    skill: cfg.skill || 1,
    x: cfg.x || 0,
    y: cfg.y || 0,
    angle: cfg.angle || 0,
    vx: 0,
    vy: 0,
    sample: 0,
    offTrack: false,
    drifting: false,
    smoke: 0,
    lap: 1,
    lapProgress: 0,
    checkpoints: 0,
    lapStart: 0,
    lastLap: 0,
    bestLap: 0,
    totalTime: 0,
    finished: false,
    finishOrder: 0
  };
}

function sunsetForwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

function sunsetStepCar(car, input, dt, track) {
  var hx = Math.cos(car.angle);
  var hy = Math.sin(car.angle);
  var px = -hy;
  var py = hx;
  var fwd = car.vx * hx + car.vy * hy;
  var lat = car.vx * px + car.vy * py;

  if (input.throttle) fwd += SUNSET_ACCEL * dt;
  if (input.brake) {
    if (fwd > 20) fwd -= SUNSET_BRAKE * dt;
    else fwd -= SUNSET_ACCEL * 0.55 * dt;
  }
  fwd -= fwd * SUNSET_DRAG * dt;
  if (fwd > SUNSET_TOP_SPEED) fwd = SUNSET_TOP_SPEED;
  if (fwd < -SUNSET_REVERSE_MAX) fwd = -SUNSET_REVERSE_MAX;

  var steerAuthority = Math.max(-1, Math.min(1, fwd / 240));
  var yaw = input.steer * SUNSET_STEER_RATE * steerAuthority;
  if (input.drift && Math.abs(fwd) > 120) yaw *= 1.45;
  car.angle += yaw * dt;

  var grip = (input.drift && Math.abs(fwd) > 120) ? SUNSET_DRIFT_GRIP : SUNSET_GRIP;
  lat *= Math.exp(-grip * dt);
  car.drifting = input.drift && Math.abs(fwd) > 120 && Math.abs(lat) > 26;

  var near = sunsetNearestSample(track, car.x, car.y, car.sample);
  car.sample = near.index;
  var half = track.width / 2;
  car.offTrack = near.dist > half + 6;
  if (car.offTrack) {
    fwd *= Math.exp(-1.6 * dt);
    if (fwd > 190) fwd = 190;
    lat *= Math.exp(-1.0 * dt);
  }
  if (near.dist > half + 26) {
    /* Soft wall: pull the car back onto the verge instead of letting it
       drive across the grass forever. */
    var s = track.samples[near.index];
    var pull = (near.dist - (half + 26)) / near.dist;
    car.x += (s.x - car.x) * pull * 0.6;
    car.y += (s.y - car.y) * pull * 0.6;
  }

  var nhx = Math.cos(car.angle);
  var nhy = Math.sin(car.angle);
  var npx = -nhy;
  var npy = nhx;
  car.vx = nhx * fwd + npx * lat;
  car.vy = nhy * fwd + npy * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.lapProgress = sunsetLapProgress(track, car.sample);
  car.smoke = car.drifting ? 1 : Math.max(0, car.smoke - dt * 3);
}
