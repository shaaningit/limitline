// Reel 9, "LIMITLINE pays you back" (27.8 s): the first reel with a voiceover, built to fill the waitlist.
// Problem, then the turn, then how it works, then the ask:
//   the grind (5 a.m. swim, rain ride, brick run) -> all it earns is "some kudos" -> "That's it."
//   -> LIMITLINE pays you back -> quest checked by Strava -> post it, embers double -> real gear
//   -> brand quests with prizes -> end card: Join the waitlist, link in bio.
// Every cut and caption word is timed to the voiceover's word timings (ElevenLabs, voice "Connor",
// take 1). The voice starts at VO seconds into the video; sound.py places it there too.
(function () {
  const { W, H, TAU, VOLT, INK, lerp, clamp, smooth, easeOut, easeOutExpo, easeOutBack, easeInOut, rng, font, finish, endCard, sprintMark } = window.LL;
  const VO = 0.3;      // where the voice starts in the video
  const DUR = 27.8;
  const FF = "Archivo, Inter, sans-serif";

  // Spoken phrases with each word's start time (voice time, seconds). *word* = keyword in volt.
  const PHRASES = [
    { w: [["Five", 0.16], ["a.m.", 0.48], ["swims.", 0.96]], end: 1.76 },
    { w: [["Rain-soaked", 2.0], ["rides.", 2.72]], end: 3.4 },
    { w: [["Brick", 3.6], ["runs", 3.92], ["on", 4.36], ["dead", 4.56], ["legs.", 4.8]], end: 5.4 },
    { w: [["And", 5.52], ["what", 5.68], ["do", 5.8], ["you", 5.88], ["get", 6.0], ["for", 6.2], ["all", 6.32], ["of", 6.44], ["it?", 6.56]], end: 6.92 },
    { w: [["Some", 7.28], ["*kudos.*", 7.52]], end: 8.2 },
    { w: [["That's", 8.53], ["it.", 8.72]], end: 9.16 },
    { w: [["*LIMITLINE*", 9.44], ["pays", 10.12], ["you", 10.48], ["back.", 10.72]], end: 11.16 },
    { w: [["Pick", 11.28], ["a", 11.44], ["*quest.*", 11.6]], end: 12.12 },
    { w: [["Get", 12.24], ["it", 12.4], ["done.", 12.56]], end: 13.0 },
    { w: [["*Strava*", 13.12], ["checks", 13.6], ["it.", 13.92]], end: 14.2 },
    { w: [["Post", 14.24], ["it", 14.52], ["with", 14.6], ["us", 14.72], ["on", 14.88], ["*Instagram,*", 15.04]], end: 15.56 },
    { w: [["and", 15.6], ["your", 15.84], ["reward", 16.0], ["*doubles.*", 16.56]], end: 17.24 },
    { w: [["Spend", 17.36], ["it", 17.64], ["on", 17.76], ["*real*", 18.0], ["*gear.*", 18.32]], end: 18.85 },
    { w: [["And", 18.91], ["brands", 19.16], ["drop", 19.44], ["quests", 19.88], ["with", 20.2], ["*real*", 20.4], ["*prizes.*", 20.72]], end: 21.44 },
  ];
  // Scene starts (voice time)
  const S = { pool: 0, rain: 1.9, brick: 3.5, kudos: 5.45, thatsit: 8.4, turn: 9.36, quest: 11.2, post: 14.2, gear: 17.3, brand: 18.9, end: 21.5 };

  // ---------- Captions: each word pops in as it is spoken ----------
  function captions(ctx, v, ff) {
    const i = PHRASES.findIndex((p, k) => {
      const next = PHRASES[k + 1];
      const until = Math.min(next ? next.w[0][1] - 0.02 : Infinity, p.end + 0.5);
      return v >= p.w[0][1] - 0.04 && v < until;
    });
    if (i < 0) return;
    const p = PHRASES[i], next = PHRASES[i + 1];
    const until = Math.min(next ? next.w[0][1] - 0.02 : Infinity, p.end + 0.5);
    const out = smooth(until - 0.08, until, v);
    const size = 82, lh = size * 1.18, maxW = 930, cy = 1470;
    ctx.save();
    font(ctx, 900, size, ff, "semi-expanded");
    const space = ctx.measureText(" ").width;
    const toks = p.w.map(([w, at]) => ({ hot: w.includes("*"), w: w.replace(/\*/g, "").toUpperCase(), at }));
    const lines = [[]]; let lw = 0;
    for (const tk of toks) {
      tk.width = ctx.measureText(tk.w).width;
      if (lw + tk.width > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
      lines[lines.length - 1].push(tk); lw += tk.width + space;
    }
    const top = cy - (lines.length * lh) / 2;
    lines.forEach((line, li) => {
      const total = line.reduce((s, x) => s + x.width, 0) + space * (line.length - 1);
      let x = (W - total) / 2;
      for (const tk of line) {
        const k = clamp((v - tk.at + 0.03) / 0.13, 0, 1);
        if (k > 0) {
          const s = easeOutBack(k);
          const y = top + li * lh + lh * 0.72;
          ctx.save();
          ctx.translate(x + tk.width / 2, y - size * 0.35); ctx.scale(s, s);
          ctx.globalAlpha = Math.min(1, k * 1.5) * (1 - out);
          ctx.lineJoin = "round"; ctx.lineWidth = size * 0.2; ctx.strokeStyle = "rgba(0,0,0,0.88)";
          ctx.strokeText(tk.w, -tk.width / 2, size * 0.35);
          ctx.shadowColor = tk.hot ? "rgba(206,255,0,0.6)" : "rgba(0,0,0,0.6)"; ctx.shadowBlur = tk.hot ? 28 : 10;
          ctx.fillStyle = tk.hot ? VOLT : INK;
          ctx.fillText(tk.w, -tk.width / 2, size * 0.35);
          ctx.restore();
        }
        x += tk.width + space;
      }
    });
    ctx.restore();
  }

  // Small scene label at the top ("01  SWIM").
  function label(ctx, ff, n, text, k) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.textAlign = "center";
    font(ctx, 800, 34, ff, "expanded", 10);
    ctx.textAlign = "left";
    const nw = ctx.measureText(n + "  ").width, tw = ctx.measureText(text).width, x0 = (W - nw - tw) / 2;
    ctx.fillStyle = VOLT; ctx.fillText(n, x0, 250);
    ctx.fillStyle = INK; ctx.fillText(text, x0 + nw, 250);
    ctx.restore();
  }

  // ---------- Scene 1: 5 a.m. pool ----------
  function pool(ctx, v, ff) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#02060c"); bg.addColorStop(0.45, "#05213a"); bg.addColorStop(1, "#021120");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const vx = W / 2, vy = 640, push = 1 + v * 0.05;
    ctx.save(); ctx.translate(vx, vy); ctx.scale(push, push); ctx.translate(-vx, -vy);
    // water caustics: drifting light bands
    for (let i = 0; i < 26; i++) {
      const y = vy + Math.pow(i / 26, 1.7) * 1400 + ((v * 60) % 40);
      const a = 0.05 + 0.06 * Math.sin(i * 1.7 + v * 3);
      ctx.fillStyle = `rgba(120,200,255,${a})`;
      const w = 200 + i * 60;
      ctx.beginPath(); ctx.ellipse(vx + Math.sin(i + v * 1.3) * 90, y, w, 3 + i * 0.6, 0, 0, TAU); ctx.fill();
    }
    // lane ropes converging to the far wall
    for (let l = -3; l <= 3; l++) {
      for (let j = 0; j < 34; j++) {
        const d = j / 34, d2 = (j + 0.55) / 34;
        const y1 = vy + Math.pow(d, 2) * 1500, y2 = vy + Math.pow(d2, 2) * 1500;
        const x1 = vx + l * 40 + l * 330 * Math.pow(d, 2) * 1.3, x2 = vx + l * 40 + l * 330 * Math.pow(d2, 2) * 1.3;
        ctx.strokeStyle = j % 4 === 0 ? "rgba(206,255,0,0.85)" : "rgba(244,244,240,0.7)";
        ctx.lineWidth = 2 + d * 22; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
    // far wall
    ctx.fillStyle = "#0b2c45"; ctx.fillRect(0, vy - 260, W, 260);
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.fillRect(0, vy - 8, W, 8);
    ctx.restore();
    // the pace clock: 05:00, colon blinking
    const k = easeOutExpo(v / 0.35);
    ctx.save(); ctx.globalAlpha = k; ctx.textAlign = "center";
    font(ctx, 900, 230, ff, "semi-condensed", 4);
    ctx.shadowColor = "rgba(255,70,50,0.8)"; ctx.shadowBlur = 50; ctx.fillStyle = "#ff4a3a";
    const colon = Math.floor(v * 2) % 2 === 0 ? ":" : " ";
    ctx.fillText(`05${colon}00`, W / 2, 560);
    ctx.restore();
    label(ctx, ff, "01", "SWIM", easeOut((v - 0.1) / 0.3));
  }

  // ---------- Scene 2: rain ride ----------
  const drops = (() => { const r = rng(5); return Array.from({ length: 160 }, () => [r() * W * 1.4, r() * H, 0.5 + r() * 0.8]); })();
  function rain(ctx, v, ff) {
    const u = v - S.rain;
    ctx.fillStyle = "#07090b"; ctx.fillRect(0, 0, W, H);
    const hz = 760;
    // wet road with reflections
    const road = ctx.createLinearGradient(0, hz, 0, H);
    road.addColorStop(0, "#15191d"); road.addColorStop(1, "#050607");
    ctx.fillStyle = road; ctx.beginPath(); ctx.moveTo(W / 2 - 30, hz); ctx.lineTo(W / 2 + 30, hz); ctx.lineTo(W + 500, H); ctx.lineTo(-500, H); ctx.fill();
    for (let j = 0; j < 12; j++) {
      const d = ((j / 12 + u * 1.6) % 1), d2 = d + 0.035;
      const y1 = hz + Math.pow(d, 2.2) * 1300, y2 = hz + Math.pow(d2, 2.2) * 1300;
      ctx.fillStyle = "rgba(244,244,240,0.75)";
      const w1 = 3 + Math.pow(d, 2.2) * 40, w2 = 3 + Math.pow(d2, 2.2) * 40;
      ctx.beginPath(); ctx.moveTo(W / 2 - w1 / 2, y1); ctx.lineTo(W / 2 + w1 / 2, y1); ctx.lineTo(W / 2 + w2 / 2, y2); ctx.lineTo(W / 2 - w2 / 2, y2); ctx.fill();
    }
    // a headlight glow on the wet road
    const glow = ctx.createRadialGradient(W / 2, hz + 40, 0, W / 2, hz + 40, 420);
    glow.addColorStop(0, "rgba(255,240,200,0.35)"); glow.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, hz - 420, W, 900);
    // front wheel, spinning, filling the frame bottom
    const cx = W / 2, cy = 1180, R = 300, ang = u * 14;
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = "#1d2024"; ctx.lineWidth = 46; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = "rgba(206,255,0,0.9)"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R - 26, 0, TAU); ctx.stroke();
    ctx.strokeStyle = "rgba(244,244,240,0.35)"; ctx.lineWidth = 2;
    for (let s = 0; s < 24; s++) { const a = ang + (s * TAU) / 24; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.lineTo(Math.cos(a + 0.2) * (R - 30), Math.sin(a + 0.2) * (R - 30)); ctx.stroke(); }
    ctx.fillStyle = "#9a9a94"; ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
    // motion blur arcs on the tyre
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 14;
    for (let s = 0; s < 3; s++) { const a = ang * 0.7 + s * 2.1; ctx.beginPath(); ctx.arc(0, 0, R, a, a + 0.8); ctx.stroke(); }
    ctx.restore();
    // spray off the tyre
    const r2 = rng(Math.floor(u * 30) + 9);
    ctx.fillStyle = "rgba(200,220,235,0.5)";
    for (let i = 0; i < 40; i++) ctx.fillRect(cx - 60 + r2() * 120 - (r2() * 300) * (r2() > 0.5 ? 1 : -1), cy + R - 20 - r2() * 160, 3, 3);
    // rain streaks
    ctx.strokeStyle = "rgba(190,210,230,0.45)"; ctx.lineCap = "round";
    for (const [x0, y0, s] of drops) {
      const y = (y0 + u * 2600 * s) % H, x = (x0 - u * 700 * s) % (W * 1.4);
      ctx.lineWidth = 1.5 * s; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 26 * s, y + 90 * s); ctx.stroke();
    }
    // lightning flash at the cut
    const fl = Math.exp(-Math.max(0, u - 0.05) * 9) * (u > 0.05 ? 1 : 0) + 0.6 * Math.exp(-Math.abs(u - 1.0) * 30);
    if (fl > 0.02) { ctx.fillStyle = `rgba(220,235,255,${0.35 * fl})`; ctx.fillRect(0, 0, W, H); }
    label(ctx, ff, "02", "RIDE", easeOut(u / 0.25));
  }

  // ---------- Scene 3: brick run, heart rate climbing ----------
  function brick(ctx, v, ff) {
    const u = v - S.brick;
    const shake = Math.sin(u * 47) * 5 * smooth(0.3, 1.2, u);
    ctx.save(); ctx.translate(shake, Math.cos(u * 39) * 3 * smooth(0.3, 1.2, u));
    ctx.fillStyle = "#0a0505"; ctx.fillRect(-20, -20, W + 40, H + 40);
    const red = ctx.createRadialGradient(W / 2, 760, 0, W / 2, 760, 900);
    const beat = Math.pow(Math.max(0, Math.sin(u * TAU * 2.95)), 12);
    red.addColorStop(0, `rgba(255,40,40,${0.16 + beat * 0.14})`); red.addColorStop(1, "rgba(255,40,40,0)");
    ctx.fillStyle = red; ctx.fillRect(0, 0, W, H);
    // ECG trace scrolling right to left
    ctx.save(); ctx.beginPath(); ctx.rect(0, 560, W, 420); ctx.clip();
    ctx.strokeStyle = "#ff4646"; ctx.lineWidth = 9; ctx.lineJoin = "round"; ctx.shadowColor = "rgba(255,70,70,0.9)"; ctx.shadowBlur = 24;
    ctx.beginPath();
    let started = false;
    for (let x = 0; x <= W; x += 6) {
      const ph = ((x / W) * 3.2 - u * 2.95 + 10) % 1;
      let y = 0;
      if (ph > 0.42 && ph < 0.46) y = -(ph - 0.42) / 0.04 * 40;
      else if (ph >= 0.46 && ph < 0.5) y = -40 + (ph - 0.46) / 0.04 * 240;
      else if (ph >= 0.5 && ph < 0.55) y = 200 - (ph - 0.5) / 0.05 * 380;
      else if (ph >= 0.55 && ph < 0.6) y = -180 + (ph - 0.55) / 0.05 * 180;
      else if (ph > 0.7 && ph < 0.82) y = -Math.sin(((ph - 0.7) / 0.12) * Math.PI) * 45;
      const fade = clamp((u * 1500 - (W - x)) / 200, 0, 1);
      if (fade <= 0) continue;
      if (!started) { ctx.moveTo(x, 770 - y); started = true; } else ctx.lineTo(x, 770 - y);
    }
    ctx.stroke(); ctx.restore();
    // numbers
    const hr = Math.round(lerp(158, 181, smooth(0, 1.8, u)));
    ctx.textAlign = "center";
    font(ctx, 900, 230, ff, "semi-condensed"); ctx.fillStyle = INK; ctx.shadowColor = "rgba(255,60,60,0.6)"; ctx.shadowBlur = 30;
    ctx.fillText(String(hr), W / 2 - 60, 1180); ctx.shadowBlur = 0;
    font(ctx, 800, 54, ff, "expanded", 6); ctx.fillStyle = "#ff5a5a"; ctx.fillText("BPM", W / 2 + 250, 1180);
    // the heart
    ctx.save(); ctx.translate(W / 2 + 250, 1060); const hs = 1 + beat * 0.25; ctx.scale(hs, hs);
    ctx.fillStyle = "#ff4646"; ctx.beginPath(); ctx.moveTo(0, 30); ctx.bezierCurveTo(-60, -10, -40, -60, 0, -30); ctx.bezierCurveTo(40, -60, 60, -10, 0, 30); ctx.fill();
    ctx.restore();
    font(ctx, 700, 36, ff, "normal", 4); ctx.fillStyle = "rgba(244,244,240,0.55)";
    ctx.fillText(`KM ${(9.1 + u * 0.35).toFixed(1)}  ·  AFTER A 90 KM RIDE`, W / 2, 1270);
    ctx.restore();
    label(ctx, ff, "03", "RUN", easeOut(u / 0.25));
  }

  // ---------- Scene 4/5: all it earns is some kudos ----------
  function kudos(ctx, v, ff) {
    const u = v - S.kudos;
    ctx.fillStyle = "#050505"; ctx.fillRect(0, 0, W, H);
    // after "That's it." the card shrinks away into the dark
    const shrink = easeInOut((v - S.thatsit) / 0.9);
    const drop = easeOutExpo((u - 0.15) / 0.5);
    const pop = v > 7.5 ? 1 + 0.08 * Math.exp(-(v - 7.52) * 6) * Math.sin((v - 7.52) * 30) : 1;
    const sc = lerp(1, 0.22, shrink) * pop, cy = lerp(lerp(500, 820, drop), 900, shrink);
    ctx.save(); ctx.translate(W / 2, cy); ctx.scale(sc, sc); ctx.globalAlpha = drop * (1 - shrink * 0.55);
    // phone notification
    const cw = 860, ch = 210;
    ctx.fillStyle = "rgba(38,39,43,0.96)"; ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 40;
    ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 44); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
    // app icon: a grey square with a thumbs-up drawn in strokes
    ctx.fillStyle = "#5a5c62"; ctx.beginPath(); ctx.roundRect(-cw / 2 + 40, -54, 108, 108, 26); ctx.fill();
    ctx.save(); ctx.translate(-cw / 2 + 94, 4); ctx.fillStyle = "#e9e9e4";
    ctx.beginPath(); ctx.roundRect(-30, -6, 18, 40, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(4, -36); ctx.quadraticCurveTo(14, -40, 14, -28); ctx.lineTo(10, -10); ctx.lineTo(30, -10); ctx.quadraticCurveTo(38, -8, 34, 2); ctx.lineTo(28, 30); ctx.quadraticCurveTo(26, 34, 20, 34); ctx.lineTo(-8, 34); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.textAlign = "left";
    font(ctx, 800, 44, ff); ctx.fillStyle = INK; ctx.fillText("3 people gave you kudos", -cw / 2 + 180, -8);
    font(ctx, 600, 34, ff); ctx.fillStyle = "rgba(244,244,240,0.55)"; ctx.fillText("on your Brick session · now", -cw / 2 + 180, 44);
    ctx.restore();
    // "That's it." — a lonely spotlight on the tiny card
    if (shrink > 0) {
      const g = ctx.createRadialGradient(W / 2, 900, 0, W / 2, 900, 380);
      g.addColorStop(0, `rgba(255,255,255,${0.05 * shrink})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 400, W, 1000);
    }
  }

  // ---------- Scene 6: the turn ----------
  const sparks = (() => { const r = rng(61); return Array.from({ length: 36 }, () => ({ a: r() * TAU, v: 400 + r() * 900, r: 3 + r() * 6 })); })();
  function turn(ctx, v, ff) {
    const u = v - S.turn;
    ctx.fillStyle = "#070707"; ctx.fillRect(0, 0, W, H);
    const halo = ctx.createRadialGradient(W / 2, 780, 0, W / 2, 780, 900);
    halo.addColorStop(0, `rgba(206,255,0,${0.22 * smooth(0, 0.4, u)})`); halo.addColorStop(1, "rgba(206,255,0,0)");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
    // speed lines rushing out from the centre
    ctx.save(); ctx.strokeStyle = "rgba(206,255,0,0.25)"; ctx.lineCap = "round";
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU + 0.1 * i, d0 = ((u * 1.8 + i * 0.37) % 1) * 1300;
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * d0, 780 + Math.sin(a) * d0); ctx.lineTo(W / 2 + Math.cos(a) * (d0 + 120), 780 + Math.sin(a) * (d0 + 120)); ctx.stroke();
    }
    ctx.restore();
    sprintMark(ctx, W / 2, 760, 480 * (1 + 0.03 * Math.sin(u * 4)), u / 0.55);
    if (u > 0.25 && u < 1.4) {
      const tau = u - 0.25;
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = VOLT;
      for (const s of sparks) { const k = 1 - tau / 1.15; ctx.globalAlpha = Math.max(0, k); ctx.beginPath(); ctx.arc(W / 2 + Math.cos(s.a) * s.v * tau, 760 + Math.sin(s.a) * s.v * tau, s.r * Math.max(0, k), 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    const wk = easeOut((u - 0.25) / 0.4);
    ctx.save(); ctx.globalAlpha = wk; ctx.textAlign = "center"; ctx.fillStyle = INK;
    font(ctx, 900, 120, ff, "expanded", lerp(40, 8, wk)); ctx.fillText("LIMITLINE", W / 2 + 4, 1160);
    ctx.restore();
    const fl = Math.exp(-u * 8);
    ctx.fillStyle = `rgba(206,255,0,${0.55 * fl})`; ctx.fillRect(0, 0, W, H);
  }

  // ---------- App pieces ----------
  function card(ctx, x, y, w, h, r = 40) {
    ctx.fillStyle = "rgba(22,22,24,0.97)"; ctx.strokeStyle = "rgba(255,255,255,0.13)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
  }
  function tick(ctx, x, y, k, r = 40) {
    const s = easeOutBack(k);
    if (s <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = VOLT; ctx.shadowColor = "rgba(206,255,0,0.6)"; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = "#0b0b0b"; ctx.lineWidth = r * 0.24; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(-r * 0.42, 0); ctx.lineTo(-r * 0.1, r * 0.34); ctx.lineTo(r * 0.46, -r * 0.34); ctx.stroke();
    ctx.restore();
  }
  function runnerIcon(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = VOLT; ctx.fillStyle = VOLT; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.arc(4, -26, 6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-10, 30); ctx.lineTo(-2, 12); ctx.lineTo(-8, 0); ctx.lineTo(2, -12); ctx.lineTo(10, -2); ctx.lineTo(20, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-18, -2); ctx.lineTo(-24, 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, 12); ctx.lineTo(12, 18); ctx.lineTo(16, 30); ctx.stroke();
    ctx.restore();
  }
  function embersPop(ctx, ff, x, y, text, k, size = 120) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.translate(x, y); const s = easeOutBack(k); ctx.scale(s, s);
    ctx.textAlign = "center"; font(ctx, 900, size, ff, "semi-expanded");
    ctx.fillStyle = VOLT; ctx.shadowColor = "rgba(206,255,0,0.55)"; ctx.shadowBlur = 34; ctx.fillText(text, 0, 0); ctx.shadowBlur = 0;
    font(ctx, 700, size * 0.3, ff, "normal", 6); ctx.fillStyle = "rgba(244,244,240,0.7)"; ctx.fillText("EMBERS", 0, size * 0.48);
    ctx.restore();
  }
  function appBg(ctx, warm = 0.08) {
    ctx.fillStyle = "#0b0b0b"; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W, 0, 0, W, 0, 1300);
    g.addColorStop(0, `rgba(206,255,0,${warm})`); g.addColorStop(1, "rgba(206,255,0,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // ---------- Scene 7: pick a quest, get it done, Strava checks it ----------
  function quest(ctx, v, ff) {
    const u = v - S.quest;
    appBg(ctx);
    label(ctx, ff, "01", "PICK A QUEST", easeOut(u / 0.3));
    const k = easeOutExpo(u / 0.45);
    ctx.save(); ctx.translate((1 - k) * 900, 0);
    card(ctx, 90, 330, W - 180, 250);
    ctx.fillStyle = "rgba(206,255,0,0.12)"; ctx.beginPath(); ctx.roundRect(130, 375, 150, 150, 36); ctx.fill();
    runnerIcon(ctx, 205, 452, 1.9);
    ctx.textAlign = "left"; font(ctx, 900, 76, ff, "semi-expanded"); ctx.fillStyle = INK; ctx.fillText("Run 10 km", 320, 450);
    font(ctx, 700, 36, ff); ctx.fillStyle = VOLT; ctx.fillText("+10 embers", 322, 508);
    ctx.fillStyle = "rgba(244,244,240,0.55)"; ctx.fillText("  ·  ×2 when posted", 322 + ctx.measureText("+10 embers").width, 508);
    ctx.restore();
    // get it done: distance fills up
    const dk = easeInOut((v - 12.2) / 0.85);
    if (v > 12.15) {
      const a = easeOut((v - 12.15) / 0.25);
      ctx.save(); ctx.globalAlpha = a;
      card(ctx, 90, 620, W - 180, 190);
      ctx.textAlign = "left"; font(ctx, 900, 92, ff, "semi-condensed"); ctx.fillStyle = INK;
      ctx.fillText(`${(10 * dk).toFixed(2)} km`, 140, 730);
      font(ctx, 600, 32, ff); ctx.fillStyle = "rgba(244,244,240,0.55)"; ctx.fillText(`${Math.floor(46 * dk)}:${String(Math.floor((46 * dk * 60) % 60)).padStart(2, "0")}`, W - 330, 715);
      ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.beginPath(); ctx.roundRect(140, 760, W - 280, 16, 8); ctx.fill();
      ctx.fillStyle = VOLT; ctx.beginPath(); ctx.roundRect(140, 760, (W - 280) * dk, 16, 8); ctx.fill();
      ctx.restore();
    }
    // Strava checks it: the link, then the tick and +10
    if (v > 13.05) {
      const a = easeOut((v - 13.05) / 0.25);
      ctx.save(); ctx.globalAlpha = a;
      card(ctx, 90, 850, W - 180, 150, 34);
      const link = "strava.com/activities/1284…";
      const shown = link.slice(0, Math.floor(clamp((v - 13.1) / 0.5, 0, 1) * link.length));
      ctx.textAlign = "left"; font(ctx, 600, 40, ff); ctx.fillStyle = "rgba(244,244,240,0.85)"; ctx.fillText(shown, 140, 940);
      ctx.restore();
      tick(ctx, W - 170, 925, (v - 13.7) / 0.3, 44);
      embersPop(ctx, ff, W / 2, 1180, "+10", (v - 13.85) / 0.35);
    }
  }

  // ---------- Scene 8: post it with us, the reward doubles ----------
  function post(ctx, v, ff) {
    const u = v - S.post;
    appBg(ctx, 0.05);
    label(ctx, ff, "02", "POST IT", easeOut(u / 0.3));
    const k = easeOutExpo(u / 0.5);
    const x = 140, y = 310, w = W - 280;
    ctx.save(); ctx.translate(0, (1 - k) * 1200); ctx.rotate((1 - k) * 0.1);
    card(ctx, x, y, w, 760, 36);
    // header: avatars and the collab line
    ctx.fillStyle = "#8a8a84"; ctx.beginPath(); ctx.arc(x + 62, y + 60, 30, 0, TAU); ctx.fill();
    ctx.fillStyle = "#0b0b0b"; ctx.beginPath(); ctx.arc(x + 100, y + 60, 32, 0, TAU); ctx.fill();
    sprintMark(ctx, x + 100, y + 60, 50, 1, "#0b0b0b");
    ctx.textAlign = "left"; font(ctx, 800, 32, ff); ctx.fillStyle = INK; ctx.fillText("you", x + 150, y + 54);
    const yw = ctx.measureText("you").width;
    ctx.fillStyle = "rgba(244,244,240,0.6)"; ctx.fillText(" and ", x + 150 + yw, y + 54);
    const aw = ctx.measureText(" and ").width;
    const hk = smooth(14.7, 14.95, v);
    ctx.fillStyle = hk > 0.5 ? VOLT : INK; ctx.fillText("limitline", x + 150 + yw + aw, y + 54);
    font(ctx, 600, 26, ff); ctx.fillStyle = "rgba(244,244,240,0.5)"; ctx.fillText("Collab · Sponsored", x + 150, y + 88);
    // the photo: a sunrise road with a runner
    const px = x + 24, py = y + 120, pw = w - 48, ph = 470;
    ctx.save(); ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 18); ctx.clip();
    const sky = ctx.createLinearGradient(0, py, 0, py + ph);
    sky.addColorStop(0, "#1a1440"); sky.addColorStop(0.5, "#ff7a3d"); sky.addColorStop(0.62, "#ffd28a"); sky.addColorStop(0.63, "#1a1a1d"); sky.addColorStop(1, "#0c0c0e");
    ctx.fillStyle = sky; ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = "rgba(255,230,170,0.9)"; ctx.beginPath(); ctx.arc(px + pw * 0.66, py + ph * 0.6, 70, Math.PI, 0); ctx.fill();
    // runner silhouette
    const rx = px + pw * 0.4, ry = py + ph * 0.6, st = Math.sin(v * 9);
    ctx.strokeStyle = "#0c0c0e"; ctx.fillStyle = "#0c0c0e"; ctx.lineWidth = 16; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.arc(rx + 8, ry - 180, 22, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(rx, ry - 150); ctx.lineTo(rx - 8, ry - 70); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 8, ry - 70); ctx.lineTo(rx - 40 - 20 * st, ry - 20); ctx.lineTo(rx - 60 - 20 * st, ry + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 8, ry - 70); ctx.lineTo(rx + 30 + 20 * st, ry - 30); ctx.lineTo(rx + 40 + 24 * st, ry + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 2, ry - 140); ctx.lineTo(rx + 40 - 20 * st, ry - 110); ctx.lineTo(rx + 60 - 20 * st, ry - 140); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(rx - 2, ry - 140); ctx.lineTo(rx - 40 + 20 * st, ry - 105); ctx.lineTo(rx - 50 + 20 * st, ry - 70); ctx.stroke();
    ctx.restore();
    // caption under the photo
    font(ctx, 700, 32, ff); ctx.fillStyle = INK; ctx.fillText("10K before work. Quest done.", x + 34, y + 650);
    ctx.fillStyle = VOLT; ctx.fillText("@limitline  #ad", x + 34, y + 700);
    ctx.restore();
    // the reward doubles: 10 -> 20 with a ×2 stamp
    if (v > 15.9) {
      const n = v < 16.56 ? 10 : Math.round(lerp(10, 20, easeOut((v - 16.56) / 0.35)));
      embersPop(ctx, ff, W / 2 - 60, 1205, `+${n}`, (v - 15.9) / 0.3, 120);
      const sk = easeOutBack((v - 16.56) / 0.3);
      if (sk > 0) {
        ctx.save(); ctx.translate(W / 2 + 190, 1135); ctx.rotate(-0.18); ctx.scale(sk, sk);
        ctx.fillStyle = VOLT; ctx.shadowColor = "rgba(206,255,0,0.6)"; ctx.shadowBlur = 30; ctx.beginPath(); ctx.roundRect(-90, -62, 180, 124, 24); ctx.fill(); ctx.shadowBlur = 0;
        ctx.textAlign = "center"; font(ctx, 900, 90, ff, "semi-expanded"); ctx.fillStyle = "#0b0b0b"; ctx.fillText("×2", 0, 32);
        ctx.restore();
      }
      const fl = Math.exp(-Math.max(0, v - 16.56) * 9) * (v >= 16.56 ? 1 : 0);
      if (fl > 0.02) { ctx.fillStyle = `rgba(206,255,0,${0.22 * fl})`; ctx.fillRect(0, 0, W, H); }
    }
  }

  // ---------- Scenes 9/10: real gear, then brand quests ----------
  const PX = W / 2, PY = 1080;
  function pedestal(ctx, k) {
    if (k <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(k, 0, 1); ctx.translate(0, (1 - clamp(k, 0, 1)) * 200);
    const r = 250, h = 170;
    const side = ctx.createLinearGradient(PX - r, 0, PX + r, 0);
    side.addColorStop(0, "#111214"); side.addColorStop(0.35, "#3a3c42"); side.addColorStop(0.6, "#25272b"); side.addColorStop(1, "#0d0e10");
    ctx.fillStyle = side; ctx.fillRect(PX - r, PY, r * 2, h);
    ctx.beginPath(); ctx.ellipse(PX, PY + h, r, 50, 0, 0, Math.PI); ctx.fill();
    const top = ctx.createLinearGradient(0, PY - 50, 0, PY + 50); top.addColorStop(0, "#4a4d54"); top.addColorStop(1, "#24262a");
    ctx.fillStyle = top; ctx.beginPath(); ctx.ellipse(PX, PY, r, 50, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(206,255,0,0.35)"; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
  }
  function shadow(ctx, x, y, w, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, `rgba(0,0,0,${0.55 * a})`); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.22); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, w, 0, TAU); ctx.fill(); ctx.restore();
  }
  function shoe(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    const g = ctx.createLinearGradient(-130, -70, 130, 40); g.addColorStop(0, "#f3ffd1"); g.addColorStop(0.45, VOLT); g.addColorStop(1, "#5e7600");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-130, 20); ctx.lineTo(-112, -62); ctx.quadraticCurveTo(-70, -70, -40, -50); ctx.lineTo(10, -12); ctx.lineTo(110, 0); ctx.quadraticCurveTo(142, 10, 136, 36); ctx.lineTo(-130, 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f4f4f0"; ctx.beginPath(); ctx.roundRect(-134, 30, 274, 22, 10); ctx.fill();
    ctx.strokeStyle = "rgba(11,11,11,0.55)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-50 + i * 16, -42 + i * 8); ctx.lineTo(-30 + i * 16, -30 + i * 8); ctx.stroke(); }
    ctx.restore();
  }
  function bottle(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    const g = ctx.createLinearGradient(-50, 0, 50, 0); g.addColorStop(0, "#f4f4f0"); g.addColorStop(0.45, "#a3a29b"); g.addColorStop(1, "#3f3e3a");
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-48, -110, 96, 220, 30); ctx.fill();
    ctx.fillStyle = VOLT; ctx.fillRect(-48, -14, 96, 38);
    ctx.fillStyle = "#1b1b1b"; ctx.beginPath(); ctx.roundRect(-24, -146, 48, 40, 10); ctx.fill();
    ctx.restore();
  }
  function socks(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    for (const [dx, rot] of [[-30, -0.12], [30, 0.1]]) {
      ctx.save(); ctx.translate(dx, 0); ctx.rotate(rot);
      const g = ctx.createLinearGradient(-40, -100, 60, 100); g.addColorStop(0, "#f4f4f0"); g.addColorStop(1, "#7f7e78");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-34, -100); ctx.lineTo(28, -100); ctx.lineTo(28, 18); ctx.quadraticCurveTo(30, 46, 64, 58); ctx.quadraticCurveTo(94, 72, 78, 98); ctx.lineTo(-10, 90); ctx.quadraticCurveTo(-38, 82, -36, 36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = VOLT; ctx.fillRect(-34, -100, 62, 22);
      ctx.restore();
    }
    ctx.restore();
  }
  function cap(ctx, s) {
    ctx.save(); ctx.scale(s, s);
    const g = ctx.createLinearGradient(-80, -70, 80, 30); g.addColorStop(0, "#55585f"); g.addColorStop(1, "#141518");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 10, 80, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#1c1d21"; ctx.beginPath(); ctx.ellipse(72, 12, 72, 16, 0.05, 0, TAU); ctx.fill();
    sprintMark(ctx, 0, -32, 54, 1, "#2a2c31");
    ctx.restore();
  }
  const GEAR = [
    { draw: shoe, x: 0, y: -84, s: 1.35, at: 17.95, rot: -0.06 },
    { draw: bottle, x: -185, y: -150, s: 0.9, at: 18.12, rot: 0.04 },
    { draw: socks, x: 190, y: -120, s: 0.9, at: 18.3, rot: 0.05 },
    { draw: cap, x: 30, y: -270, s: 0.95, at: 18.45, rot: -0.08 },
  ];
  function gearAndBrands(ctx, v, ff) {
    const u = v - S.gear;
    ctx.fillStyle = "#060606"; ctx.fillRect(0, 0, W, H);
    const cone = ctx.createLinearGradient(0, 0, 0, PY);
    cone.addColorStop(0, "rgba(206,255,0,0)"); cone.addColorStop(1, "rgba(206,255,0,0.1)");
    ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(PX - 70, -20); ctx.lineTo(PX + 70, -20); ctx.lineTo(PX + 380, PY); ctx.lineTo(PX - 380, PY); ctx.fill();
    label(ctx, ff, "03", "GET REAL GEAR", easeOut(u / 0.3) * (1 - smooth(S.brand, S.brand + 0.2, v)));
    // brand cards push the gear down and back
    const bk = easeInOut((v - S.brand) / 0.6);
    ctx.save(); ctx.translate(PX, PY); ctx.scale(1 - bk * 0.35, 1 - bk * 0.35); ctx.translate(-PX, -PY + bk * -60); ctx.globalAlpha = 1 - bk * 0.55;
    pedestal(ctx, easeOutExpo(u / 0.5));
    for (const g of GEAR) {
      const q = clamp((v - g.at) / 0.45, 0, 1);
      if (q <= 0) continue;
      const land = q < 1 ? -1000 * Math.pow(1 - q, 2) : -Math.abs(Math.sin((v - g.at - 0.45) * 10)) * 18 * Math.exp(-(v - g.at - 0.45) * 6);
      shadow(ctx, PX + g.x, PY, 110 * g.s, q);
      ctx.save(); ctx.translate(PX + g.x, PY + g.y + land + Math.sin(v * 2 + g.x) * 4); ctx.rotate(g.rot); g.draw(ctx, g.s); ctx.restore();
    }
    ctx.restore();
    if (v < S.brand) return;
    label(ctx, ff, "04", "BRAND QUESTS", easeOut((v - S.brand - 0.1) / 0.3));
    // two brand quest cards drop in (generic: no real brands)
    const cards = [
      { at: 19.12, y: 480, rot: -0.035, eyebrow: "BRAND QUEST", title: "Climb 1000 m", prize: "PRIZE: NEW TRAIL SHOES", ends: "Ends in 5 days" },
      { at: 19.82, y: 870, rot: 0.03, eyebrow: "BRAND QUEST", title: "Refuel after a 10K", prize: "PRIZE: 3 MONTHS OF FUEL", ends: "Ends in 9 days" },
    ];
    for (const c of cards) {
      const k = easeOutExpo((v - c.at) / 0.5);
      if (k <= 0) continue;
      ctx.save(); ctx.translate(W / 2, c.y + (1 - k) * -900); ctx.rotate(c.rot * k);
      const cw = 860, ch = 330;
      const g = ctx.createRadialGradient(cw / 2, -ch / 2, 0, cw / 2, -ch / 2, 700);
      g.addColorStop(0, "rgba(206,255,0,0.16)"); g.addColorStop(1, "rgba(206,255,0,0)");
      ctx.fillStyle = "#121212"; ctx.strokeStyle = "rgba(206,255,0,0.45)"; ctx.lineWidth = 3;
      ctx.shadowColor = "rgba(0,0,0,0.7)"; ctx.shadowBlur = 50;
      ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 40); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
      ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 40); ctx.fill();
      ctx.textAlign = "left";
      font(ctx, 800, 28, ff, "expanded", 6); ctx.fillStyle = "rgba(244,244,240,0.6)"; ctx.fillText(c.eyebrow, -cw / 2 + 50, -ch / 2 + 70);
      ctx.textAlign = "right"; font(ctx, 600, 28, ff); ctx.fillText(c.ends, cw / 2 - 50, -ch / 2 + 70);
      ctx.textAlign = "left"; font(ctx, 900, 74, ff, "semi-expanded"); ctx.fillStyle = INK; ctx.fillText(c.title, -cw / 2 + 50, -ch / 2 + 170);
      // the prize pill pulses on "prizes"
      const pulse = 1 + 0.08 * Math.exp(-Math.max(0, v - 20.72) * 5) * (v >= 20.72 ? 1 : 0);
      font(ctx, 900, 32, ff, "semi-expanded", 2);
      const pw = ctx.measureText(c.prize).width + 60;
      ctx.save(); ctx.translate(-cw / 2 + 50 + pw / 2, -ch / 2 + 250); ctx.scale(pulse, pulse);
      ctx.fillStyle = VOLT; ctx.shadowColor = "rgba(206,255,0,0.5)"; ctx.shadowBlur = 20; ctx.beginPath(); ctx.roundRect(-pw / 2, -34, pw, 68, 34); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = "#0b0b0b"; ctx.textAlign = "center"; ctx.fillText(c.prize, 0, 12);
      ctx.restore();
      ctx.restore();
    }
  }

  // ---------- End card ----------
  function ending(ctx, v, ff) {
    const u = v - S.end;
    endCard(ctx, u, ff, { sprint: true, tagline: ["Train. Post.", "Get rewarded."], cta: "JOIN THE WAITLIST" });
    ctx.save(); ctx.textAlign = "center";
    // "first athletes get in soon"
    const ek = easeOut((u - 0.15) / 0.4);
    ctx.globalAlpha = ek; font(ctx, 800, 34, ff, "expanded", 8); ctx.fillStyle = "rgba(244,244,240,0.7)";
    ctx.fillText("FIRST ATHLETES GET IN SOON", W / 2, 380);
    // "link in bio" with a nudging arrow, on the words
    const lk = easeOutBack((v - 24.5) / 0.35);
    if (lk > 0) {
      ctx.globalAlpha = clamp(lk, 0, 1);
      ctx.translate(W / 2, 1585); ctx.scale(clamp(lk, 0, 1.1), clamp(lk, 0, 1.1));
      font(ctx, 900, 46, ff, "semi-expanded", 6); ctx.fillStyle = INK;
      ctx.fillText("LINK IN BIO", 0, 0);
    }
    ctx.restore();
  }

  function render(ctx, t, ff) {
    const v = t - VO; // voice time
    ctx.save();
    if (v < S.rain) pool(ctx, Math.max(0, v), ff);
    else if (v < S.brick) rain(ctx, v, ff);
    else if (v < S.kudos) brick(ctx, v, ff);
    else if (v < S.turn) kudos(ctx, v, ff);
    else if (v < S.quest) turn(ctx, v, ff);
    else if (v < S.post) quest(ctx, v, ff);
    else if (v < S.gear) post(ctx, v, ff);
    else if (v < S.end) gearAndBrands(ctx, v, ff);
    else ending(ctx, v, ff);
    // a quick white flash on the hard cuts of the opening grind
    for (const c of [S.rain, S.brick, S.kudos]) {
      const f = Math.exp(-Math.max(0, v - c) * 14) * (v >= c ? 1 : 0);
      if (f > 0.02) { ctx.fillStyle = `rgba(255,255,255,${0.18 * f})`; ctx.fillRect(0, 0, W, H); }
    }
    if (v < S.end) captions(ctx, v, ff);
    finish(ctx, t, { vignette: 0.5 });
    ctx.restore();
  }
  window.Reel = { render, DUR, COVER: VO + 7.95, VO, PHRASES, S };
})();
