// Geometry and materials match SalaryWalletArtwork.swift's 120 × 100 design.
function gradient(paint, ...colors) {
  colors.forEach((color, index) => paint.addColorStop(index / (colors.length - 1), color));
  return paint;
}

function ellipse(x, y, rx, ry) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return path;
}

function stroke(ctx, path, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function coin(ctx, x, y, rx, ry, degrees, opacity) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, opacity);
  ctx.translate(x, y);
  ctx.rotate(degrees * Math.PI / 180);
  ctx.fillStyle = gradient(ctx.createLinearGradient(-rx, 0, rx, 0), '#92581d', '#efbb52', '#97601e');
  ctx.fill(ellipse(-1, 2.8, rx, ry));
  ctx.fillStyle = gradient(ctx.createLinearGradient(-rx, -ry, rx, ry), '#fff9d7', '#ffe79b', '#c78a32');
  ctx.fill(ellipse(0, 0, rx, ry));
  ctx.fillStyle = gradient(ctx.createLinearGradient(-rx, 0, rx, ry), '#d99432', '#f2bd59', '#ffdf89');
  ctx.fill(ellipse(0, 0, rx - 2.6, ry - 2.2));
  stroke(ctx, ellipse(0, 0, rx - 2.6, ry - 2.2), '#fff2bc80', 0.7);
  ctx.restore();
}

function drawMouth(ctx, fullness, arch, rim, center, apex) {
  const base = rim + 2.5;
  const control = (4 * apex - base) / 3;
  const frame = new Path2D();
  frame.moveTo(60 - arch, base);
  frame.bezierCurveTo(61.5 - arch, control, 58.5 + arch, control, 60 + arch, base);
  const mouth = new Path2D(frame);
  mouth.bezierCurveTo(80, center + 10, 40, center + 10, 60 - arch, base);
  mouth.closePath();

  ctx.save();
  ctx.clip(mouth);
  ctx.fillStyle = gradient(ctx.createRadialGradient(58, apex + 13, 1, 58, apex + 13, 38),
    '#5ba877', '#387951', '#143321');
  ctx.fill(mouth);
  ctx.fillStyle = '#102f245c';
  ctx.fill(ellipse(60, center - 1, 32, 7));
  stroke(ctx, frame, '#162e22b8', 11);

  // The front row reveals more of each coin as the clasp rises.
  const f = fullness;
  coin(ctx, 40.5 - 2 * f, center + 12 - 20.8 * f, 12.4, 9.4, 18, (f - 0.28) * 10);
  coin(ctx, 74.5 + 2.2 * f, center + 10.5 - 18.8 * f, 12.8, 9.8, -18, (f - 0.25) * 10);
  coin(ctx, 80.5, center + 10 - 11.8 * f, 11.5, 7.5, -10, (f - 0.55) * 10);
  coin(ctx, 56.5, center + 7.5 - 14.5 * f, 13, 8.2, 4, (f - 0.18) * 10);
  coin(ctx, 43 - 2.2 * f, center + 1.4 - 9 * f, 13.6, 5.8 + 4.6 * f, -4 - 10 * f, (f - 0.02) * 10);
  coin(ctx, 71.5 + 2.8 * f, center - 0.8 - 6.8 * f, 13.8, 10.2 + 0.8 * f, -19, (f - 0.02) * 10);
  coin(ctx, 56.5, center + 14.5 - 24.8 * f, 14.4, 11.8, -14, (f - 0.34) * 10);
  ctx.restore();

  stroke(ctx, frame, '#a46a27', 5.8);
  ctx.save();
  ctx.translate(0, -1.2);
  stroke(ctx, frame, gradient(ctx.createLinearGradient(20, 0, 100, 0),
    '#cc8e30', '#ffde8a', '#fff5cc', '#f8ce70', '#bb7f2d'), 3.3);
  ctx.restore();
  for (const side of [-1, 1]) {
    const x = 60 + side * 5.4;
    const y = apex - 8.2;
    const stem = new Path2D();
    stem.moveTo(60 + side * 1.4, apex - 1.8);
    stem.lineTo(x, y);
    stroke(ctx, stem, '#cc9136', 3.2);
    ctx.fillStyle = gradient(ctx.createRadialGradient(x - 1.5, y - 1.7, 0, x - 1.5, y - 1.7, 6.4),
      '#fff9db', '#ffde84', '#e9b650', '#93581c');
    ctx.fill(ellipse(x, y, 4.6, 4.6));
  }
}

function drawPouch(ctx, fullness, sag, halfWidth, rim, dip, equator, belly) {
  const span = equator - rim;
  const shoulder = halfWidth + 3.2 * sag + (9.5 + 4.8 * fullness) * (1 - sag);
  const top = rim + span * (0.24 + 0.2 * sag);
  const turn = equator - span * (0.46 - 0.14 * sag);
  const bottom = 92.5;
  const tension = equator + (bottom - equator) * (0.74 - 0.1 * sag);
  const foot = 40 * sag + (33.5 - 2 * fullness) * (1 - sag);
  const lip = new Path2D();
  lip.moveTo(60 - halfWidth, rim);
  lip.bezierCurveTo(60 - halfWidth * 0.45, rim + dip * 1.33,
    60 + halfWidth * 0.45, rim + dip * 1.33, 60 + halfWidth, rim);

  const body = new Path2D(lip);
  body.bezierCurveTo(60 + shoulder, top, 60 + belly, turn, 60 + belly, equator);
  body.bezierCurveTo(60 + belly, tension, 60 + foot, bottom, 60, bottom);
  body.bezierCurveTo(60 - foot, bottom, 60 - belly, tension, 60 - belly, equator);
  body.bezierCurveTo(60 - belly, turn, 60 - shoulder, top, 60 - halfWidth, rim);
  body.closePath();

  ctx.fillStyle = gradient(ctx.createLinearGradient(56, rim, 62, bottom),
    '#87d1a3', '#72c097', '#5ba87d', '#255e43');
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  const highlight = rim + dip + (bottom - rim - dip) * (0.35 - 0.04 * fullness);
  ctx.fillStyle = gradient(ctx.createRadialGradient(53, highlight, 3, 53, highlight, 51),
    '#b8f3c5a8', '#93e0ac54', '#63b78400');
  ctx.fill(body);
  ctx.fillStyle = gradient(ctx.createLinearGradient(60, equator, 60, bottom), '#153d2900', '#14392870');
  ctx.fill(body);
  ctx.translate(0, 2);
  stroke(ctx, lip, '#164a323d', 6);
  ctx.restore();

  stroke(ctx, lip, gradient(ctx.createLinearGradient(23, 0, 97, 0),
    '#63b886', '#86d5a5', '#ade7be', '#86d5a5', '#63b886'), 4.2);
  ctx.save();
  ctx.translate(0, -1);
  stroke(ctx, lip, gradient(ctx.createLinearGradient(23, 0, 97, 0),
    '#b3f8cc00', '#e0ffeaa6', '#b3f8cc00'), 1.3);
  ctx.restore();
}

function drawLock(ctx) {
  const shackle = new Path2D();
  shackle.moveTo(54, 62);
  shackle.lineTo(54, 57);
  shackle.arc(60, 57, 6, Math.PI, 2 * Math.PI);
  shackle.lineTo(66, 62);
  stroke(ctx, shackle, '#dcf4e4', 3);
  ctx.fillStyle = '#dcf4e4';
  const lock = new Path2D();
  lock.roundRect(50, 60, 20, 15, 3.5);
  ctx.fill(lock);
  ctx.fillStyle = '#254535';
  ctx.fill(ellipse(60, 66, 2.2, 2.2));
  ctx.fillRect(59, 66, 2, 5);
}

/** Draw one frame at 3× resolution. The caller controls display size and animation. */
export function drawWallet(canvas, progress, hidden = false) {
  const value = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const fullness = hidden ? 0.5 : value;
  const rise = fullness ** 0.88;
  const slack = Math.max(0, 1 - fullness / 0.28);
  const sag = slack * slack * (3 - 2 * slack);
  const rim = 63.5 - 27.5 * rise;
  const dip = 1.8 + 4.5 * (1 - fullness) ** 1.35 + 5.8 * sag;
  const halfWidth = 36 + 1.5 * (1 - sag) - 1.3 * fullness;
  const apex = rim - 24 + 5.6 * fullness ** 0.85;
  const equator = 77.5 - 12 * rise + 6.5 * sag;
  const belly = 47.6 + 3.4 * fullness + 3 * sag;

  if (canvas.width !== 288) canvas.width = 288;
  if (canvas.height !== 240) canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(2.4, 0, 0, 2.4, 0, 0);
  ctx.clearRect(0, 0, 120, 100);
  ctx.lineCap = 'round';
  ctx.fillStyle = gradient(ctx.createRadialGradient(60, 93, 0, 60, 93, 49), '#0009', '#0000');
  ctx.fill(ellipse(60, 93, belly * 0.92, 4.3));
  if (hidden) ctx.globalAlpha = 0.33;
  drawMouth(ctx, hidden ? 0 : fullness, halfWidth + 1.6, rim, rim + dip, apex);
  drawPouch(ctx, fullness, sag, halfWidth, rim, dip, equator, belly);
  if (hidden) {
    ctx.globalAlpha = 1;
    drawLock(ctx);
  }
  ctx.restore();
  canvas.setAttribute('aria-label', hidden ? '计薪进度已隐藏' : '今日计薪进度 ' + Math.floor(value * 100) + '%');
}
