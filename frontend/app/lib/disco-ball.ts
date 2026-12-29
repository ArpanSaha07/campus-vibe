// The logo-coloured mirror ball, drawn on a canvas and turned like a hanging ball.
// The first frame is the still /night/disco-ball.svg, so one can replace the other.

/** One digit per mirror, an index into PALETTE; one string per row, right round the ball. */
const ROWS = [
  "102002320703",
  "755131001703402525",
  "7555123456035301037352501552",
  "0206521535522320260001115177023027030371",
  "313227121312523700154120003003722403037033017705",
  "204574701752735112027200062713025350273227305221220405",
  "1072100030021703527312031773005535152172262406107077300123",
  "111160073726355301777257573551720300350255270557300304051002",
  "7707740707400435710707076747132037370773337043155052340327",
  "527533003363025307704272137155470345201300233052507377",
  "004733750712737070032475602151100772533241131270",
  "0243530172675552737205016310115757777702",
  "7753062500070713326211333212",
  "242503715203154042",
  "220077235751",
];
const PALETTE = [[179,146,255],[255,79,154],[255,255,255],[122,77,240],[53,214,240],[217,200,255],[255,216,74],[91,47,201]];
const STARS = [[120,95,34],[300,150,20],[185,250,14]];
const { PI, sin, cos, max, min } = Math, HALF = PI / 2, GAP = .007;

/**
 * Paints one frame on a square canvas.
 * @param size the canvas width in real pixels
 * @param t seconds since the start
 * @param turn seconds for one full turn
 */
export function drawDiscoBall(ctx: CanvasRenderingContext2D, size: number, t: number, turn: number) {
  const k = size / 420, spin = (t / turn) * 2 * PI, fade = min(1, t / 2);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, 420, 420);
  ctx.fillStyle = "#150830";
  ctx.beginPath(); ctx.arc(210, 210, 201, 0, 2 * PI); ctx.fill();
  ROWS.forEach((row, i) => {
    const a0 = -HALF + PI * i / ROWS.length, a1 = a0 + PI / ROWS.length, am = (a0 + a1) / 2;
    const step = 2 * PI / row.length, ca = cos(am), sa = sin(am);
    const y0 = 210 + 200 * sin(a0 + GAP), y1 = 210 + 200 * sin(a1 - GAP), r0 = 200 * cos(a0 + GAP), r1 = 200 * cos(a1 - GAP);
    for (let j = 0; j < row.length; j++) {
      let b = (step * j + spin) % (2 * PI);          // 0 is the left edge, PI the right edge
      if (b + step > 2 * PI) b -= 2 * PI;            // coming round from the back
      const left = max(b + GAP, 0) - HALF, right = min(b + step - GAP, PI) - HALF;
      if (right <= left) continue;                   // behind the ball
      const m = b + step / 2 - HALF;
      const light = max(0, -.45 * ca * sin(m) - .6 * sa + .66 * ca * cos(m));
      // each mirror is tilted a little, so it flashes at its own moment as it passes the light
      const h = sin(i * 12.9 + j * 78.2) * 43758.5, tilt = (h - Math.floor(h) - .5) * 1.1;
      const flash = fade * .75 * max(0, cos(m + .5 + tilt)) ** 90 * max(0, cos(am + .45 + tilt / 2)) ** 6;
      const f = min(1.05, .32 + .72 * light), p = PALETTE[Number(row[j])];
      const c = p.map(v => { v = min(255, v * f); return (v + (255 - v) * flash) | 0; });
      ctx.fillStyle = `rgb(${c})`;
      ctx.beginPath();
      ctx.moveTo(210 + r0 * sin(left), y0); ctx.lineTo(210 + r0 * sin(right), y0);
      ctx.lineTo(210 + r1 * sin(right), y1); ctx.lineTo(210 + r1 * sin(left), y1);
      ctx.fill();
    }
  });
  ctx.fillStyle = "#fff";
  STARS.forEach(([x, y, s0], n) => {                 // sparkles stay with the lamps and twinkle
    const s = s0 * (1 - .4 * (1 - cos(t * (1.1 + n * .35))) / 2);
    ctx.beginPath(); ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
  });
}
