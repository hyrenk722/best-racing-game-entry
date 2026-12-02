'use strict';
/* Sunset Apex circuit: a tilted figure-eight loop with a bridge crossing.
   The centreline is a closed Catmull-Rom spline through 16 control points.
   The path visits the crossing (640, 240) twice, once per lobe, so the
   track really crosses itself; one leg is drawn as a bridge over the other.
   The start/finish line sits on the bottom straight of the right lobe. */

var SUNSET_TRACK_WIDTH = 64;
var SUNSET_TRACK_POINTS = [
  [640, 240],
  [760, 148], [940, 118], [1100, 168], [1152, 268], [1052, 362], [862, 392], [702, 342],
  [640, 240],
  [522, 332], [362, 392], [202, 362], [140, 262], [202, 162], [362, 122], [522, 172]
];
var SUNSET_START_ANCHOR = [880, 390];
var SUNSET_CROSSING = [640, 240];

function sunsetCatmullPoint(p0, p1, p2, p3, t) {
  var t2 = t * t;
  var t3 = t2 * t;
  var x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  var y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

function sunsetBuildTrack() {
  var pts = SUNSET_TRACK_POINTS;
  var n = pts.length;
  var per = 48;
  var samples = [];
  var total = 0;
  var i, j;
  for (i = 0; i < n; i++) {
    var p0 = pts[(i - 1 + n) % n];
    var p1 = pts[i];
    var p2 = pts[(i + 1) % n];
    var p3 = pts[(i + 2) % n];
    for (j = 0; j < per; j++) {
      var p = sunsetCatmullPoint(p0, p1, p2, p3, j / per);
      var prev = samples.length ? samples[samples.length - 1] : null;
      if (prev) total += Math.hypot(p[0] - prev.x, p[1] - prev.y);
      samples.push({ x: p[0], y: p[1], angle: 0, dist: total });
    }
  }
  var count = samples.length;
  for (i = 0; i < count; i++) {
    var a = samples[i];
    var b = samples[(i + 1) % count];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  var startIndex = 0;
  var best = Infinity;
  for (i = 0; i < count; i++) {
    var d = Math.hypot(samples[i].x - SUNSET_START_ANCHOR[0], samples[i].y - SUNSET_START_ANCHOR[1]);
    if (d < best) { best = d; startIndex = i; }
  }
  /* Find the two clusters of samples near the crossing; the bridge leg is
     the one whose tangent points up-right (about -37 degrees). */
  var near = [];
  for (i = 0; i < count; i++) {
    var dd = Math.hypot(samples[i].x - SUNSET_CROSSING[0], samples[i].y - SUNSET_CROSSING[1]);
    if (dd < 30) near.push(i);
  }
  var bridgeIndex = -1;
  var bridgeAngle = 0;
  if (near.length) {
    var clusters = [];
    var cur = [near[0]];
    for (i = 1; i < near.length; i++) {
      if (near[i] - near[i - 1] <= 2) cur.push(near[i]);
      else { clusters.push(cur); cur = [near[i]]; }
    }
    clusters.push(cur);
    /* A cluster may wrap around the end of the array; merge if so. */
    if (clusters.length > 1 && clusters[0][0] === 0 &&
        clusters[clusters.length - 1][clusters[clusters.length - 1].length - 1] === count - 1) {
      clusters[0] = clusters[clusters.length - 1].concat(clusters[0]);
      clusters.pop();
    }
    for (var c = 0; c < clusters.length; c++) {
      var mid = clusters[c][Math.floor(clusters[c].length / 2)];
      var ang = samples[mid].angle;
      var deg = ang * 180 / Math.PI;
      if (Math.abs(deg + 37) < 25 || Math.abs(deg - 143) < 25) {
        bridgeIndex = mid;
        bridgeAngle = ang;
        break;
      }
    }
    if (bridgeIndex < 0) {
      bridgeIndex = clusters[0][Math.floor(clusters[0].length / 2)];
      bridgeAngle = samples[bridgeIndex].angle;
    }
  }
  return {
    samples: samples,
    count: count,
    length: total,
    startIndex: startIndex,
    bridgeIndex: bridgeIndex,
    bridgeAngle: bridgeAngle,
    width: SUNSET_TRACK_WIDTH
  };
}

/* Nearest centreline sample to (x, y), searching a window around a hint
   index first and falling back to a full scan when the hint is stale. */
function sunsetNearestSample(track, x, y, hint) {
  var samples = track.samples;
  var count = track.count;
  var bestIndex = hint >= 0 ? hint : 0;
  var bestDist = Infinity;
  var i, k;
  function scan(from, to) {
    for (k = from; k <= to; k++) {
      var idx = ((k % count) + count) % count;
      var s = samples[idx];
      var d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestDist) { bestDist = d; bestIndex = idx; }
    }
  }
  if (hint >= 0) {
    scan(hint - 60, hint + 60);
    if (bestDist > 120 * 120) scan(0, count - 1);
  } else {
    scan(0, count - 1);
  }
  return { index: bestIndex, dist: Math.sqrt(bestDist) };
}

/* Progress around one lap, 0 at the start line, in samples. */
function sunsetLapProgress(track, sampleIndex) {
  var p = sampleIndex - track.startIndex;
  if (p < 0) p += track.count;
  return p;
}
