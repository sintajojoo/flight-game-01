// The seaplane: one job — draw the aircraft. Side view, built from shapes:
// fuselage, cabin, wing, tail, two floats and a spinning prop. No images.
export function drawPlane(ctx, x, y, pitch, throttle, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-pitch * 0.45);
  ctx.scale(1, 1);

  // Prop wash blur + spinning blades (faster with throttle).
  const spin = time * (6 + throttle * 34);
  ctx.save();
  ctx.translate(46, -2);
  ctx.fillStyle = 'rgba(255, 214, 130, 0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 30, 20, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -Math.sin(spin) * 28);
  ctx.lineTo(0, Math.sin(spin) * 28);
  ctx.moveTo(-Math.cos(spin) * 28, 0);
  ctx.lineTo(Math.cos(spin) * 28, 0);
  ctx.stroke();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Floats (the seaplane's landing gear).
  ctx.fillStyle = '#8c2f26';
  roundRect(ctx, -28, 16, 62, 9, 4); ctx.fill();
  ctx.fillStyle = '#5d1d16';
  roundRect(ctx, -28, 16, 62, 4, 2); ctx.fill();
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 15); ctx.lineTo(-14, 4);
  ctx.moveTo(18, 15); ctx.lineTo(14, 4);
  ctx.stroke();

  // Fuselage: cream body, red belly stripe, gold cheatline.
  ctx.fillStyle = '#f3e2c2';
  ctx.beginPath();
  ctx.moveTo(-52, 2);
  ctx.quadraticCurveTo(-52, -12, -30, -13);
  ctx.lineTo(28, -13);
  ctx.quadraticCurveTo(50, -12, 52, -2);
  ctx.quadraticCurveTo(50, 8, 30, 10);
  ctx.lineTo(-34, 10);
  ctx.quadraticCurveTo(-52, 9, -52, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c8442c';
  ctx.beginPath();
  ctx.moveTo(-50, 4);
  ctx.lineTo(50, 4);
  ctx.lineTo(46, 10);
  ctx.lineTo(-40, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6b73c';
  ctx.fillRect(-50, 1, 100, 2);

  // Cabin windows (lit at golden hour).
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(-8, -7, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(10, -7, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1a2e';
  ctx.beginPath();
  ctx.ellipse(-8, -7, 9, 5, 0, 0, Math.PI * 2);
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Wing (high wing, above the cabin) and tail.
  ctx.fillStyle = '#c8442c';
  ctx.beginPath();
  ctx.moveTo(-16, -13);
  ctx.lineTo(6, -13);
  ctx.lineTo(2, -34);
  ctx.lineTo(-24, -34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8c2f26';
  ctx.beginPath();
  ctx.moveTo(-52, -6);
  ctx.lineTo(-64, -26);
  ctx.lineTo(-56, -26);
  ctx.lineTo(-44, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8c2f26';
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(-66, 2);
  ctx.lineTo(-66, 8);
  ctx.lineTo(-50, 8);
  ctx.closePath();
  ctx.fill();

  // Registration + mail sack mark.
  ctx.fillStyle = '#3a2a20';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('MAIL-7', -46, 8);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
