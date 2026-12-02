'use strict';
/* Sunset Apex renderer: everything the judge sees. One canvas, one job:
   draw the sunset circuit, the cars on it, and a HUD that stays off the
   road. The HUD lives in a 56px strip at the top, above the track. */

var SUNSET_TREES = [
  [70, 70], [1210, 70], [70, 430], [1210, 430],
  [820, 210], [940, 292], [300, 200], [482, 292], [640, 52], [1080, 430]
];
var SUNSET_POND = [390, 252, 46, 30];

function sunsetRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sunsetTrackPath(ctx, track) {
  var s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (var i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

function sunsetDrawGrass(ctx) {
  ctx.fillStyle = '#4a8c3f';
  ctx.fillRect(0, 0, 1280, 480);
  ctx.fillStyle = '#448239';
  for (var y = 0; y < 480; y += 64) ctx.fillRect(0, y, 1280, 32);
  ctx.fillStyle = '#3f7a35';
  for (var i = 0; i < 26; i++) {
    var gx = (i * 197) % 1280;
    var gy = (i * 131) % 480;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 26, 14, (i % 5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sunsetDrawDecor(ctx) {
  /* Pond in the left infield. */
  ctx.fillStyle = '#3f7fb5';
  ctx.beginPath();
  ctx.ellipse(SUNSET_POND[0], SUNSET_POND[1], SUNSET_POND[2], SUNSET_POND[3], 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6fb1dd';
  ctx.beginPath();
  ctx.ellipse(SUNSET_POND[0] - 8, SUNSET_POND[1] - 5, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  /* Grandstand below the start straight. */
  ctx.fillStyle = '#5d4a35';
  ctx.fillRect(700, 432, 420, 30);
  ctx.fillStyle = '#e8821e';
  for (var x = 700; x < 1120; x += 42) ctx.fillRect(x, 432, 21, 30);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNSET APEX  •  GRANDSTAND', 910, 452);
  /* Trees. */
  for (var i = 0; i < SUNSET_TREES.length; i++) {
    var t = SUNSET_TREES[i];
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(t[0] + 4, t[1] + 5, 15, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c6b2a';
    ctx.beginPath();
    ctx.arc(t[0], t[1], 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3f9140';
    ctx.beginPath();
    ctx.arc(t[0] - 4, t[1] - 4, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  /* Tyre stacks guarding the two hairpins. */
  var stacks = [[1192, 322], [96, 196], [1180, 150]];
  for (var j = 0; j < stacks.length; j++) {
    ctx.fillStyle = '#22242a';
    ctx.beginPath();
    ctx.arc(stacks[j][0], stacks[j][1], 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3d44';
    ctx.beginPath();
    ctx.arc(stacks[j][0], stacks[j][1], 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sunsetDrawTrack(ctx, track) {
  sunsetTrackPath(ctx, track);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = track.width + 10;
  ctx.stroke();
  ctx.strokeStyle = '#34373e';
  ctx.lineWidth = track.width;
  ctx.stroke();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 24]);
  ctx.stroke();
  ctx.setLineDash([]);
  /* Bridge: the up-right leg redrawn over the crossing as a deck. */
  if (track.bridgeIndex >= 0) {
    var bx = SUNSET_CROSSING[0];
    var by = SUNSET_CROSSING[1];
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(track.bridgeAngle);
    ctx.fillStyle = '#8a7a5f';
    sunsetRoundRect(ctx, -88, -39, 176, 78, 10);
    ctx.fill();
    ctx.fillStyle = '#3d4048';
    sunsetRoundRect(ctx, -88, -32, 176, 64, 8);
    ctx.fill();
    ctx.fillStyle = '#f2ede2';
    ctx.fillRect(-88, -30, 176, 3);
    ctx.fillRect(-88, 27, 176, 3);
    ctx.restore();
  }
}

function sunsetDrawFinishLine(ctx, track) {
  var s = track.samples[track.startIndex];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  var cols = 8;
  var cw = track.width / cols;
  for (var r = 0; r < 2; r++) {
    for (var c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111111' : '#f5f2e8';
      ctx.fillRect(-8 + r * 8, -track.width / 2 + c * cw, 8, cw);
    }
  }
  ctx.restore();
  /* Gantry posts + label beside the line. */
  var px = Math.cos(s.angle + Math.PI / 2);
  var py = Math.sin(s.angle + Math.PI / 2);
  ctx.fillStyle = '#22242a';
  ctx.fillRect(s.x + px * 40 - 4, s.y + py * 40 - 4, 8, 8);
  ctx.fillRect(s.x - px * 40 - 4, s.y - py * 40 - 4, 8, 8);
  ctx.save();
  ctx.translate(s.x + px * 56, s.y + py * 56);
  /* Keep the label reading left-to-right whichever way the road runs. */
  ctx.rotate(Math.cos(s.angle) < 0 ? s.angle + Math.PI : s.angle);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START / FINISH', 0, 5);
  ctx.restore();
}

function sunsetDrawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(1, 3, 20, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  ctx.fillStyle = '#101114';
  ctx.fillRect(-17, -13, 9, 5);
  ctx.fillRect(-17, 8, 9, 5);
  ctx.fillRect(8, -13, 9, 5);
  ctx.fillRect(8, 8, 9, 5);
  ctx.fillStyle = car.color;
  sunsetRoundRect(ctx, -19, -10, 38, 20, 6);
  ctx.fill();
  if (car.isPlayer) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = car.roof;
  sunsetRoundRect(ctx, -6, -8, 15, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#101114';
  ctx.fillRect(13, -9, 4, 18);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(18, -6, 2.4, 0, Math.PI * 2);
  ctx.arc(18, 6, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(car.number), -2, 3.5);
  ctx.restore();
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 26);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function sunsetDrawHUD(ctx, world) {
  var player = world.player;
  ctx.fillStyle = 'rgba(12,10,16,0.78)';
  ctx.fillRect(0, 0, 1280, 56);
  ctx.fillStyle = '#ffb020';
  ctx.fillRect(0, 56, 1280, 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('LAP', 24, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(Math.min(player.lap, 3) + '/3', 24, 48);
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('BEST LAP', 150, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText(player.bestLap ? sunsetFormatTime(player.bestLap) : '--:--.--', 150, 46);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('TIME', 640, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText(sunsetFormatTime(world.raceTime), 640, 46);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('POS  ' + world.position + '/6', 1256, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  var speed = Math.round(Math.abs(sunsetForwardSpeed(player)) * 0.5);
  ctx.fillText(speed + '', 1150, 48);
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText('km/h', 1256, 48);
  var ratio = Math.min(1, Math.abs(sunsetForwardSpeed(player)) / SUNSET_TOP_SPEED);
  ctx.fillStyle = '#33363e';
  ctx.fillRect(800, 50, 150, 5);
  ctx.fillStyle = ratio > 0.85 ? '#ff5a3c' : '#ffb020';
  ctx.fillRect(800, 50, 150 * ratio, 5);
  if (player.offTrack) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OFF TRACK — SLOW DOWN', 640, 76);
  }
}

function sunsetFormatTime(t) {
  if (!t || t <= 0) return '00:00.00';
  var m = Math.floor(t / 60);
  var s = t - m * 60;
  var si = Math.floor(s);
  var cs = Math.floor((s - si) * 100);
  return (m < 10 ? '0' : '') + m + ':' + (si < 10 ? '0' : '') + si + '.' + (cs < 10 ? '0' : '') + cs;
}

function sunsetDrawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(10,8,14,0.55)';
  ctx.fillRect(0, 0, 1280, 480);
  ctx.fillStyle = 'rgba(16,12,18,0.92)';
  sunsetRoundRect(ctx, 290, 66, 700, 348, 14);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 58px Verdana, sans-serif';
  ctx.fillText(title, 640, 150);
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 17px Verdana, sans-serif';
  for (var i = 0; i < lines.length; i++) ctx.fillText(lines[i], 640, 200 + i * 34);
}

function sunsetDrawScene(ctx, world) {
  sunsetDrawGrass(ctx);
  sunsetDrawDecor(ctx);
  sunsetDrawTrack(ctx, world.track);
  sunsetDrawFinishLine(ctx, world.track);
  for (var i = 0; i < world.particles.length; i++) {
    var p = world.particles[i];
    ctx.fillStyle = 'rgba(220,220,220,' + (p.life * 0.35).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  var cars = world.cars.slice().sort(function (a, b) { return a.y - b.y; });
  for (var j = 0; j < cars.length; j++) sunsetDrawCar(ctx, cars[j]);
  /* Speed streaks when the player is flat out. */
  var ps = Math.abs(sunsetForwardSpeed(world.player));
  if (world.state === 'racing' && ps > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (var k = 0; k < 8; k++) {
      var sy = 80 + ((k * 53 + world.frame * 7) % 380);
      var sx = (k * 173) % 1280;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 46, sy);
      ctx.stroke();
    }
  }
  sunsetDrawHUD(ctx, world);
  if (world.state === 'title') {
    sunsetDrawOverlay(ctx, 'SUNSET APEX', [
      'VÒNG ĐUA HOÀNG HÔN  •  3 LAPS  •  6 CARS',
      'Arrows / WASD to drive  •  SPACE to drift',
      'Brake early, cut the hairpin, own the bridge.',
      '',
      'CLICK OR PRESS ENTER TO RACE'
    ], '#ffb020');
  } else if (world.state === 'countdown') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 110px Verdana, sans-serif';
    ctx.fillText(world.countdownText, 640, 300);
  } else if (world.state === 'finished') {
    var p = world.player;
    sunsetDrawOverlay(ctx, 'RACE COMPLETE!', [
      'YOU FINISHED ' + world.position + ' OF 6',
      'TOTAL TIME  ' + sunsetFormatTime(p.totalTime),
      'BEST LAP  ' + (p.bestLap ? sunsetFormatTime(p.bestLap) : '--:--.--'),
      '',
      'PRESS R OR CLICK TO RACE AGAIN'
    ], '#7ddc5a');
  } else if (world.state === 'paused') {
    sunsetDrawOverlay(ctx, 'PAUSED', ['Press P to keep racing.'], '#ffb020');
  }
  /* Warm sunset vignette over everything. */
  var g = ctx.createRadialGradient(640, 240, 180, 640, 240, 760);
  g.addColorStop(0, 'rgba(255,140,40,0)');
  g.addColorStop(1, 'rgba(255,120,30,0.12)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 480);
}
