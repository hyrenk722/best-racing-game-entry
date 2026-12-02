'use strict';
/* Sunset Apex AI rivals: each driver aims at a point further up the
   centreline, brakes early when the road ahead bends hard, and carries a
   personal skill factor so the field spreads out and stays close. */

function sunsetAngleDiff(target, current) {
  var d = target - current;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function sunsetDriveAI(car, track, dt) {
  var speed = sunsetForwardSpeed(car);
  var look = Math.floor(24 + Math.abs(speed) * 0.07);
  var targetIndex = (car.sample + look) % track.count;
  var target = track.samples[targetIndex];
  var wantAngle = Math.atan2(target.y - car.y, target.x - car.x);
  var diff = sunsetAngleDiff(wantAngle, car.angle);
  var steer = Math.max(-1, Math.min(1, diff * 2.4));

  /* Read the bend ahead: compare the tangent now with the tangent
     46 samples on, and cap speed for the corner. */
  var ahead = track.samples[(car.sample + 46) % track.count];
  var bend = Math.abs(sunsetAngleDiff(ahead.angle, track.samples[car.sample].angle));
  var cornerSpeed = 500 - bend * 620;
  if (cornerSpeed < 165) cornerSpeed = 165;
  var targetSpeed = cornerSpeed * (0.82 + 0.15 * car.skill);
  if (targetSpeed > SUNSET_TOP_SPEED * 0.97) targetSpeed = SUNSET_TOP_SPEED * 0.97;

  var input = { throttle: false, brake: false, steer: steer, drift: false };
  if (speed < targetSpeed) input.throttle = true;
  else if (speed > targetSpeed * 1.12) input.brake = true;
  if (bend > 0.55 && speed > 300) input.drift = true;
  return input;
}
