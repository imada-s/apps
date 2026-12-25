export function createEarthTestEngine(canvas, onStateChange) {
  const emit = (update) => onStateChange(update);

  // ===== Sound Engine (Web Audio API) =====
  const AudioSys = {
    ctx: null,
    muted: false,
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    play(freq, dur = 0.08, type = 'sine', vol = 0.14) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, this.ctx.currentTime);
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    },
    tap() { this.play(580, 0.05, 'triangle', 0.12); },
    win() {
      this.play(523, 0.09, 'triangle', 0.15);
      setTimeout(() => this.play(659, 0.09, 'triangle', 0.15), 70);
      setTimeout(() => this.play(784, 0.16, 'triangle', 0.18), 140);
    },
    fail() {
      this.play(220, 0.14, 'sawtooth', 0.16);
      setTimeout(() => this.play(150, 0.24, 'sawtooth', 0.18), 110);
    },
    warn() { this.play(880, 0.07, 'square', 0.1); }
  };

  // ===== Utilities =====
  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const pointInRect = (px, py, r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

  // Line segment intersection (for reliable wire slicing)
  function segsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
      (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
           ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
  }

  function cubicBezierPt(p0, p1, p2, p3, t) {
    const mt = 1 - t;
    return {
      x: mt*mt*mt*p0.x + 3*mt*mt*t*p1.x + 3*mt*t*t*p2.x + t*t*t*p3.x,
      y: mt*mt*mt*p0.y + 3*mt*mt*t*p1.y + 3*mt*t*t*p2.y + t*t*t*p3.y
    };
  }

  function drawRoundRect(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function drawText(ctx, text, x, y, size = 20, color = '#0f172a', align = 'center', weight = '800') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Hiragino Sans", sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function drawFlag(ctx, x, y, colorHex, size = 34) {
    // Crisp vector flag (pole + pennant + base)
    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.28, y + size * 0.55);
    ctx.lineTo(x - size * 0.28, y - size * 0.55);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - size * 0.28, y - size * 0.52);
    ctx.lineTo(x + size * 0.55, y - size * 0.22);
    ctx.lineTo(x - size * 0.28, y + size * 0.08);
    ctx.closePath();
    ctx.fillStyle = colorHex;
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x - size * 0.28, y + size * 0.55, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.restore();
  }


  // ===== 30 Mini-Games Definition =====
  const COLORS = [
    { name: 'あか', hex: '#ef4444' },
    { name: 'あお', hex: '#2563eb' },
    { name: 'みどり', hex: '#16a34a' },
    { name: 'きいろ', hex: '#eab308' }
  ];

  const GAMES = [
    // ---------- カテゴリA：認知・判断トリック系 ----------
    {
      id: 1, cat: 'A', title: '逆転ストループ・ボタン', instruction: '文字の意味を押せ！',
      init(g) {
        g.qIndex = 0; g.total = 5; g.useInkColor = false;
        g.nextQ = () => {
          const textC = pick(COLORS);
          const inkC = pick(COLORS.filter(c => c.name !== textC.name));
          g.q = { text: textC.name, ink: inkC };
          g.btns = shuffle(COLORS);
        };
        g.nextQ();
      },
      draw(g, ctx, w, h) {
        if (g.useInkColor) {
          ctx.fillStyle = 'rgba(225, 29, 72, 0.08)';
          ctx.fillRect(0, 0, w, h);
        }
        drawText(ctx, `${g.qIndex + 1} / ${g.total}`, w / 2, 40, 16, '#64748b');
        drawText(ctx, g.useInkColor ? 'ルール反転：文字の「色」を押せ！' : '文字の「意味」を選べ', w / 2, 74, 16, g.useInkColor ? '#e11d48' : '#0891b2');
        drawRoundRect(ctx, w * 0.15, h * 0.22, w * 0.7, 94, 18, '#f1f5f9', '#cbd5e1', 2);
        drawText(ctx, g.q.text, w / 2, h * 0.22 + 47, 46, g.q.ink.hex, 'center', '900');
        const bw = (w - 48) / 2, bh = 74;
        g.btnRects = g.btns.map((c, i) => {
          const x = 16 + (i % 2) * (bw + 16);
          const y = h * 0.54 + Math.floor(i / 2) * (bh + 14);
          drawRoundRect(ctx, x, y, bw, bh, 14, c.hex, '#0f172a', 2);
          return { x, y, w: bw, h: bh, color: c };
        });
      },
      onDown(g, x, y) {
        for (const r of g.btnRects || []) {
          if (pointInRect(x, y, r)) {
            const targetName = g.useInkColor ? g.q.ink.name : g.q.text;
            if (r.color.name === targetName) {
              AudioSys.tap();
              g.qIndex++;
              if (g.qIndex >= g.total) return g.win();
              if (g.qIndex === 2 && !g.useInkColor) {
                g.useInkColor = true;
                setInstruction('文字の色を押せ！');
                AudioSys.warn();
              }
              g.nextQ();
            } else {
              return g.fail(g.useInkColor ? '「文字の色」を選ぶ場面でした！' : '「文字の意味」を選ぶ場面でした！');
            }
          }
        }
      }
    },

    {
      id: 2, cat: 'A', title: '裏切りコマンド', instruction: '赤い時は逆をやれ！',
      init(g) {
        const cmds = ['押せ！', '押すな！', '長押し！'];
        g.phases = Array.from({ length: 6 }, (_, i) => ({
          cmd: pick(cmds),
          red: i > 0 && Math.random() < 0.45,
          dur: 1.65
        }));
        g.idx = 0; g.phaseT = 0; g.holding = false; g.tappedThisPhase = false;
      },
      update(g, dt) {
        g.phaseT += dt;
        const p = g.phases[g.idx];
        if (g.phaseT > 0.48) {
          const expectNoTouch = (p.cmd === '押すな！' && !p.red) || (p.cmd === '押せ！' && p.red);
          if (expectNoTouch && g.holding) return g.fail('触ってはいけないタイミングで触った！');
          if (p.cmd === '長押し！' && !p.red && !g.holding && g.phaseT > 0.72) return g.fail('長押しが足りなかった！');
        }
        if (g.phaseT >= p.dur) {
          const expectTap = (p.cmd === '押せ！' && !p.red) || (p.cmd === '押すな！' && p.red);
          if (expectTap && !g.tappedThisPhase) return g.fail('押すべきタイミングで押さなかった！');
          g.idx++;
          g.phaseT = 0;
          g.tappedThisPhase = false;
          if (g.idx >= g.phases.length) return g.win();
          AudioSys.tap();
        }
      },
      draw(g, ctx, w, h) {
        const p = g.phases[g.idx];
        if (p.red) {
          ctx.fillStyle = '#fee2e2';
          ctx.fillRect(0, 0, w, h);
        }
        drawText(ctx, `フェーズ ${g.idx + 1} / ${g.phases.length}`, w / 2, 36, 15, p.red ? '#991b1b' : '#64748b');
        if (p.red) drawText(ctx, '⚠ 赤背景：指示と逆をやれ！', w / 2, 70, 16, '#dc2626');
        drawText(ctx, p.cmd, w / 2, h * 0.34, 46, p.red ? '#7f1d1d' : '#0f172a', 'center', '900');
        const ratio = clamp(1 - g.phaseT / p.dur, 0, 1);
        drawRoundRect(ctx, w * 0.2, h * 0.48, w * 0.6, 10, 5, '#e2e8f0');
        drawRoundRect(ctx, w * 0.2, h * 0.48, w * 0.6 * ratio, 10, 5, p.red ? '#dc2626' : '#f59e0b');
        g.btn = { x: w * 0.2, y: h * 0.6, w: w * 0.6, h: 110 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 24, g.holding ? '#0891b2' : '#0f172a', '#0891b2', 3);
        drawText(ctx, g.holding ? 'HOLDING...' : 'ACTION', w / 2, g.btn.y + 55, 22, '#fff');
      },
      onDown(g, x, y) {
        if (g.btn && pointInRect(x, y, g.btn)) {
          g.holding = true; g.tappedThisPhase = true; AudioSys.tap();
        }
      },
      onUp(g) { g.holding = false; }
    },

    {
      id: 3, cat: 'A', title: '面積詐欺カウント', instruction: '数が多い方を押せ！',
      init(g) {
        g.round = 0; g.total = 5;
        g.makeRound = () => {
          const leftMore = Math.random() < 0.5;
          const bigCount = randInt(4, 7);
          const smallCount = bigCount + randInt(1, 2);
          const genCircles = (cnt, rMin, rMax, x0, x1, y0, y1) => {
            const list = [];
            for (let i = 0; i < cnt; i++) {
              let best = null;
              for (let k = 0; k < 30; k++) {
                const r = rand(rMin, rMax);
                const cx = rand(x0 + r, x1 - r);
                const cy = rand(y0 + r, y1 - r);
                if (list.every(o => dist(cx, cy, o.x, o.y) >= o.r + r + 3)) {
                  best = { x: cx, y: cy, r }; break;
                }
              }
              if (best) list.push(best);
              else list.push({ x: rand(x0 + rMin, x1 - rMin), y: rand(y0 + rMin, y1 - rMin), r: rMin });
            }
            return list;
          };
          g.leftMore = leftMore;
          g.leftCount = leftMore ? smallCount : bigCount;
          g.rightCount = leftMore ? bigCount : smallCount;
          g.leftCircles = leftMore ? genCircles(smallCount, 6, 10, 18, 175, 100, 390) : genCircles(bigCount, 22, 29, 18, 175, 100, 390);
          g.rightCircles = leftMore ? genCircles(bigCount, 22, 29, 205, 362, 100, 390) : genCircles(smallCount, 6, 10, 205, 362, 100, 390);
          const c = pick(COLORS).hex;
          g.colorL = c;
          g.colorR = Math.random() < 0.5 ? c : pick(COLORS).hex;
        };
        g.makeRound();
      },
      draw(g, ctx, w, h) {
        const sx = w / 380, sy = h / 460;
        drawText(ctx, `ROUND ${g.round + 1} / ${g.total}`, w / 2, 30, 16, '#64748b');
        drawRoundRect(ctx, 12, 54, w / 2 - 18, h - 74, 16, '#f1f5f9', '#cbd5e1', 2);
        drawRoundRect(ctx, w / 2 + 6, 54, w / 2 - 18, h - 74, 16, '#f1f5f9', '#cbd5e1', 2);
        for (const c of g.leftCircles) {
          ctx.beginPath(); ctx.arc(c.x * sx, c.y * sy, c.r * Math.min(sx, sy), 0, Math.PI * 2);
          ctx.fillStyle = g.colorL; ctx.fill();
        }
        for (const c of g.rightCircles) {
          ctx.beginPath(); ctx.arc(c.x * sx, c.y * sy, c.r * Math.min(sx, sy), 0, Math.PI * 2);
          ctx.fillStyle = g.colorR; ctx.fill();
        }
        drawText(ctx, 'LEFT', w * 0.25, h - 36, 15, '#475569');
        drawText(ctx, 'RIGHT', w * 0.75, h - 36, 15, '#475569');
      },
      onDown(g, x, y, w) {
        const choseLeft = x < w / 2;
        if (choseLeft === g.leftMore) {
          AudioSys.tap();
          g.round++;
          if (g.round >= g.total) return g.win();
          g.makeRound();
        } else {
          return g.fail(`面積に騙された！（左:${g.leftCount}個 / 右:${g.rightCount}個）`);
        }
      }
    },

    {
      id: 4, cat: 'A', title: '不正解答えろ！', instruction: '間違った答えを選べ',
      init(g) {
        g.qIdx = 0; g.total = 4;
        g.nextQ = () => {
          const a = randInt(2, 15), b = randInt(2, 15);
          const isAdd = Math.random() < 0.5;
          const ans = isAdd ? a + b : Math.max(a, b) - Math.min(a, b);
          const text = isAdd ? `${a} + ${b} = ?` : `${Math.max(a, b)} - ${Math.min(a, b)} = ?`;
          const wrong1 = ans + (Math.random() < 0.5 ? 1 : -1);
          const opts = g.qIdx === 3
            ? shuffle([{ v: ans, ok: false }, { v: wrong1, ok: true }, { v: ans + 2, ok: true }])
            : shuffle([{ v: ans, ok: false }, { v: wrong1, ok: true }]);
          g.q = { text, ans, opts };
        };
        g.nextQ();
      },
      draw(g, ctx, w, h) {
        drawText(ctx, `第 ${g.qIdx + 1} / ${g.total} 問`, w / 2, 42, 15, '#64748b');
        drawText(ctx, '「ウソ」の答えをタップ！', w / 2, 76, 15, '#e11d48');
        drawRoundRect(ctx, w * 0.1, h * 0.2, w * 0.8, 100, 18, '#f1f5f9', '#cbd5e1', 2);
        drawText(ctx, g.q.text, w / 2, h * 0.2 + 50, 40, '#0f172a', 'center', '900');
        const n = g.q.opts.length;
        const gap = 14, bw = (w - 32 - gap * (n - 1)) / n, bh = 90;
        g.rects = g.q.opts.map((o, i) => {
          const x = 16 + i * (bw + gap), y = h * 0.55;
          drawRoundRect(ctx, x, y, bw, bh, 16, '#fff', '#0891b2', 3);
          drawText(ctx, String(o.v), x + bw / 2, y + bh / 2, 34, '#0f172a');
          return { x, y, w: bw, h: bh, ok: o.ok };
        });
      },
      onDown(g, x, y) {
        for (const r of g.rects || []) {
          if (pointInRect(x, y, r)) {
            if (r.ok) {
              AudioSys.tap();
              g.qIdx++;
              if (g.qIdx >= g.total) return g.win();
              g.nextQ();
            } else {
              return g.fail('反射で正解を押してしまった！');
            }
          }
        }
      }
    },

    {
      id: 5, cat: 'A', title: 'あみだ爆弾コード', instruction: '指示の色を切れ！',
      init(g) {
        const topOrder = shuffle(COLORS);
        const botOrder = shuffle(COLORS);
        const tagLabels = shuffle(COLORS);
        g.targetColor = pick(COLORS);
        setInstruction(`「${g.targetColor.name}色の線」を切れ！`);
        g.wires = topOrder.map((c, ti) => {
          const bi = botOrder.findIndex(bc => bc.name === c.name);
          return { color: c, topIdx: ti, botIdx: bi, tag: tagLabels[bi], pts: [] };
        });
        g.swipeTrail = [];
        g.prevPt = null;
        g.swiping = false;
      },
      draw(g, ctx, w, h) {
        const cols = [w * 0.16, w * 0.39, w * 0.61, w * 0.84];
        const yTop = 50, yBot = h - 98;
        for (const wire of g.wires) {
          const x1 = cols[wire.topIdx], x2 = cols[wire.botIdx];
          const p0 = { x: x1, y: yTop };
          const p1 = { x: x1, y: h * 0.43 };
          const p2 = { x: x2, y: h * 0.54 };
          const p3 = { x: x2, y: yBot };
          wire.pts = [];
          for (let i = 0; i <= 20; i++) {
            wire.pts.push(cubicBezierPt(p0, p1, p2, p3, i / 20));
          }
          ctx.beginPath();
          ctx.moveTo(x1, yTop);
          ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, x2, yBot);
          ctx.strokeStyle = wire.color.hex;
          ctx.lineWidth = 10;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Top terminal
          drawRoundRect(ctx, x1 - 16, yTop - 16, 32, 22, 6, '#334155');
          // Bottom fake tag
          const bx = x2 - 28, by = yBot;
          drawRoundRect(ctx, bx, by, 56, 46, 10, '#f8fafc', '#94a3b8', 2);
          drawText(ctx, wire.tag.name, x2, by + 23, 14, wire.tag.hex);
        }
        drawText(ctx, '✂ 線の「どこでも」スワイプして切断！', w / 2, h - 26, 13, '#475569');
        if (g.swipeTrail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(g.swipeTrail[0].x, g.swipeTrail[0].y);
          for (const p of g.swipeTrail) ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();
        }
      },
      onDown(g, x, y) {
        g.swiping = true;
        g.prevPt = { x, y };
        g.swipeTrail = [{ x, y }];
      },
      onMove(g, x, y) {
        if (!g.swiping || !g.prevPt) return;
        const ax = g.prevPt.x, ay = g.prevPt.y;
        g.swipeTrail.push({ x, y });
        if (g.swipeTrail.length > 18) g.swipeTrail.shift();
        for (const wire of g.wires) {
          for (let i = 0; i < wire.pts.length - 1; i++) {
            const p1 = wire.pts[i], p2 = wire.pts[i + 1];
            if (segsIntersect(ax, ay, x, y, p1.x, p1.y, p2.x, p2.y)) {
              if (wire.color.name === g.targetColor.name) return g.win(`「${wire.color.name}」の線を正確に切断！`);
              return g.fail(`別の線（${wire.color.name}）を切ってしまった！`);
            }
          }
        }
        g.prevPt = { x, y };
      },
      onUp(g) { g.swiping = false; g.prevPt = null; g.swipeTrail = []; }
    },

    {
      id: 6, cat: 'A', title: '二重否定アンケート', instruction: '質問に正しく答えろ',
      init(g) {
        // 100% logically unambiguous questions
        const pool = [
          { t: '2は偶数ではない、ことはない？', a: true, ex: '2は偶数＝「ではない、ことはない」はYES' },
          { t: '太陽は東から昇らない？', a: false, ex: '太陽は東から昇るのでNO' },
          { t: '氷は熱すると溶けないわけではない？', a: true, ex: '溶けないわけではない＝溶けるのでYES' },
          { t: '3は奇数ではない？', a: false, ex: '3は奇数なのでNO' },
          { t: '犬は猫ではない、というのはウソ？', a: false, ex: '犬は猫ではないは本当なのでNO' },
          { t: '三角形の角の数は3つではない？', a: false, ex: '角は3つなのでNO' },
          { t: '1 + 1 は 2 ではないことはない？', a: true, ex: '2である＝ではないことはないはYES' },
          { t: '5 × 2 は 10 ではないことはない？', a: true, ex: '10である＝ではないことはないはYES' },
          { t: '7は10より大きくないわけではない？', a: false, ex: '7は10より小さいのでNO' }
        ];
        g.qs = shuffle(pool).slice(0, 3);
        g.idx = 0;
        g.makeBtns = () => {
          const swapped = g.idx > 0 && Math.random() < 0.7;
          const colorsSwapped = Math.random() < 0.6;
          const yesBtn = { label: 'YES', val: true, col: colorsSwapped ? '#ef4444' : '#2563eb' };
          const noBtn = { label: 'NO', val: false, col: colorsSwapped ? '#2563eb' : '#ef4444' };
          g.btns = swapped ? [noBtn, yesBtn] : [yesBtn, noBtn];
        };
        g.makeBtns();
      },
      draw(g, ctx, w, h) {
        drawText(ctx, `第 ${g.idx + 1} / 3 問`, w / 2, 42, 15, '#64748b');
        drawRoundRect(ctx, 18, h * 0.18, w - 36, 130, 18, '#f1f5f9', '#cbd5e1', 2);
        const txt = g.qs[g.idx].t;
        const mid = Math.ceil(txt.length / 2);
        if (txt.length > 13) {
          drawText(ctx, txt.slice(0, mid), w / 2, h * 0.18 + 46, 20, '#0f172a');
          drawText(ctx, txt.slice(mid), w / 2, h * 0.18 + 82, 20, '#0f172a');
        } else {
          drawText(ctx, txt, w / 2, h * 0.18 + 65, 22, '#0f172a');
        }
        const bw = (w - 48) / 2;
        g.rects = g.btns.map((b, i) => {
          const x = 16 + i * (bw + 16), y = h * 0.58;
          drawRoundRect(ctx, x, y, bw, 95, 16, b.col, '#0f172a', 2);
          drawText(ctx, b.label, x + bw / 2, y + 47, 28, '#fff');
          return { x, y, w: bw, h: 95, val: b.val };
        });
      },
      onDown(g, x, y) {
        for (const r of g.rects || []) {
          if (pointInRect(x, y, r)) {
            const cur = g.qs[g.idx];
            if (r.val === cur.a) {
              AudioSys.tap();
              g.idx++;
              if (g.idx >= 3) return g.win();
              g.makeBtns();
            } else {
              return g.fail(`正解は「${cur.a ? 'YES' : 'NO'}」（${cur.ex}）`);
            }
          }
        }
      }
    },

    // ---------- カテゴリB：同時並行・マルチタスク系 ----------
    {
      id: 7, cat: 'B', title: '皿回し＆ハムスター叩き', instruction: '落とさず4匹叩け！',
      init(g) {
        g.angle = rand(-0.18, 0.18);
        g.angVel = (Math.random() < 0.5 ? 1 : -1) * 0.42;
        g.whacked = 0; g.goal = 4;
        g.holes = Array.from({ length: 4 }, () => ({ up: false, timer: rand(0.4, 1.8) }));
      },
      update(g, dt) {
        g.angVel += (g.angle * 2.2 + rand(-0.85, 0.85)) * dt;
        g.angle += g.angVel * dt;
        if (Math.abs(g.angle) > 0.92) return g.fail('皿を落として割ってしまった！');
        for (const hole of g.holes) {
          hole.timer -= dt;
          if (hole.timer <= 0) {
            hole.up = !hole.up;
            hole.timer = hole.up ? rand(1.1, 1.8) : rand(0.8, 1.6);
          }
        }
      },
      draw(g, ctx, w, h) {
        // Left: Plate with two directional buttons (no mindless spamming!)
        drawRoundRect(ctx, 10, 14, w * 0.44, h - 28, 16, '#f8fafc', '#cbd5e1', 2);
        const px = w * 0.24, py = h * 0.52;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(g.angle);
        drawRoundRect(ctx, -4, -100, 8, 100, 4, '#64748b');
        drawRoundRect(ctx, -44, -112, 88, 14, 7, Math.abs(g.angle) > 0.62 ? '#ef4444' : '#0891b2');
        ctx.restore();
        const bw = (w * 0.40) / 2 - 4;
        g.lBalBtn = { x: 16, y: h - 102, w: bw, h: 70 };
        g.rBalBtn = { x: 16 + bw + 8, y: h - 102, w: bw, h: 70 };
        drawRoundRect(ctx, g.lBalBtn.x, g.lBalBtn.y, g.lBalBtn.w, g.lBalBtn.h, 12, '#fff', '#0891b2', 2);
        drawRoundRect(ctx, g.rBalBtn.x, g.rBalBtn.y, g.rBalBtn.w, g.rBalBtn.h, 12, '#fff', '#0891b2', 2);
        drawText(ctx, '◀ 左', g.lBalBtn.x + bw / 2, g.lBalBtn.y + 35, 14, '#0f172a');
        drawText(ctx, '右 ▶', g.rBalBtn.x + bw / 2, g.rBalBtn.y + 35, 14, '#0f172a');

        // Right: Hamsters (2x2)
        drawText(ctx, `ハムスター ${g.whacked}/${g.goal}`, w * 0.74, 42, 15, '#d97706');
        g.holeRects = [];
        const rx = w * 0.5, rw = (w * 0.46) / 2 - 8;
        g.holes.forEach((hole, i) => {
          const cx = rx + (i % 2) * (rw + 10) + rw / 2;
          const cy = 115 + Math.floor(i / 2) * 125;
          drawRoundRect(ctx, cx - rw / 2, cy, rw, 90, 14, '#f1f5f9', '#cbd5e1', 2);
          if (hole.up) {
            drawText(ctx, '🐹', cx, cy + 45, 38);
          } else {
            drawText(ctx, '🕳️', cx, cy + 50, 26, '#94a3b8');
          }
          g.holeRects.push({ x: cx - rw / 2, y: cy, w: rw, h: 90, hole });
        });
      },
      onDown(g, x, y) {
        if (g.lBalBtn && pointInRect(x, y, g.lBalBtn)) {
          AudioSys.tap(); g.angVel -= 0.75; g.angle -= 0.08;
        }
        if (g.rBalBtn && pointInRect(x, y, g.rBalBtn)) {
          AudioSys.tap(); g.angVel += 0.75; g.angle += 0.08;
        }
        for (const hr of g.holeRects || []) {
          if (hr.hole.up && pointInRect(x, y, hr)) {
            hr.hole.up = false; hr.hole.timer = rand(0.9, 1.8);
            AudioSys.tap();
            g.whacked++;
            if (g.whacked >= g.goal) return g.win();
          }
        }
      }
    },

    {
      id: 8, cat: 'B', title: '息止めバードカウント', instruction: '離さず鳥を数えろ',
      init(g) {
        g.birdTotal = randInt(5, 9);
        g.items = [];
        for (let i = 0; i < g.birdTotal; i++) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          g.items.push({ kind: '🐦', isBird: true, dir, spawn: rand(0.4, 6.2), y: rand(65, 210), spd: rand(140, 220), phase: rand(0, 6.28) });
        }
        const dummyCnt = randInt(4, 7);
        for (let i = 0; i < dummyCnt; i++) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          g.items.push({ kind: pick(['🦋', '✈️', '🦇']), isBird: false, dir, spawn: rand(0.4, 6.2), y: rand(65, 210), spd: rand(150, 230), phase: rand(0, 6.28) });
        }
        g.holding = false; g.answerPhase = false;
        const wrongs = shuffle([g.birdTotal - 1, g.birdTotal + 1, g.birdTotal + 2].filter(v => v >= 1));
        g.opts = shuffle([g.birdTotal, wrongs[0], wrongs[1]]);
      },
      update(g, dt, t, rem) {
        if (t > 1.2 && !g.holding && !g.answerPhase) return g.fail('ボタンから指を離して窒息した！');
        for (const it of g.items) {
          if (t >= it.spawn) {
            if (it.x === undefined) it.x = it.dir === 1 ? -30 : 410;
            else it.x += it.dir * it.spd * dt;
          }
        }
        if (rem <= 2.3 && !g.answerPhase) {
          g.answerPhase = true;
          setInstruction('離さず答えへスライド！');
          AudioSys.warn();
        }
      },
      draw(g, ctx, w, h) {
        drawRoundRect(ctx, 14, 20, w - 28, h * 0.45, 16, '#e0f2fe', '#7dd3fc', 2);
        for (const it of g.items) {
          if (it.x !== undefined && it.x > -50 && it.x < w + 50) {
            const wy = it.y + Math.sin(g.elapsed * 5 + it.phase) * 14;
            drawText(ctx, it.kind, it.x, wy, 30);
          }
        }
        if (g.answerPhase) {
          g.optRects = g.opts.map((v, i) => {
            const bw = (w - 64) / 3, x = 16 + i * (bw + 16), y = h * 0.54;
            const hover = g.holding && pointInRect(g.px, g.py, { x, y, w: bw, h: 64 });
            drawRoundRect(ctx, x, y, bw, 64, 12, hover ? '#0891b2' : '#fff', '#0891b2', 2);
            drawText(ctx, `${v}羽`, x + bw / 2, y + 32, 20, hover ? '#fff' : '#0f172a');
            return { x, y, w: bw, h: 64, v };
          });
        }
        g.holdBtn = { x: w * 0.2, y: h * 0.74, w: w * 0.6, h: 80 };
        drawRoundRect(ctx, g.holdBtn.x, g.holdBtn.y, g.holdBtn.w, g.holdBtn.h, 20, g.holding ? '#0284c7' : '#0f172a', '#0284c7', 2);
        drawText(ctx, g.holding ? '息止め中（離すな）' : 'ここを長押し！', w / 2, g.holdBtn.y + 40, 17, '#fff');
      },
      onDown(g, x, y) {
        if (g.holdBtn && pointInRect(x, y, g.holdBtn)) {
          g.holding = true; g.px = x; g.py = y; AudioSys.tap();
        }
      },
      onMove(g, x, y) { g.px = x; g.py = y; },
      onUp(g, x, y) {
        if (!g.holding) return;
        g.holding = false;
        if (!g.answerPhase) return g.fail('まだ集計中なのに離してしまった！');
        for (const r of g.optRects || []) {
          if (pointInRect(x, y, r)) {
            if (r.v === g.birdTotal) return g.win();
            return g.fail(`鳥の数を間違えた！（正解は${g.birdTotal}羽）`);
          }
        }
        return g.fail('選択肢の上で指を離さなかった！');
      }
    },

    {
      id: 9, cat: 'B', title: '二刀流シールド＆迎撃', instruction: '左タップ・光ったら右押せ',
      init(g) {
        g.bullets = []; g.nextBullet = 0.7;
        g.laserState = 'idle'; g.laserTimer = rand(1.3, 2.0);
        g.rightHold = false; g.releaseGrace = 0;
      },
      update(g, dt, t, rem) {
        g.nextBullet -= dt;
        if (g.nextBullet <= 0 && rem > 1.2) {
          g.bullets.push({ y: -20, x: rand(40, 140), spd: rand(120, 175) });
          g.nextBullet = rand(1.1, 1.8);
        }
        for (const b of g.bullets) {
          b.y += b.spd * dt;
          if (b.y > 410) return g.fail('左の弾を迎撃し損ねた！');
        }
        if (g.releaseGrace > 0) g.releaseGrace -= dt;
        g.laserTimer -= dt;
        if (g.laserTimer <= 0) {
          if (g.laserState === 'idle' && rem > 2.2) {
            g.laserState = 'warn'; g.laserTimer = 0.85; AudioSys.warn();
          } else if (g.laserState === 'warn') {
            g.laserState = 'fire'; g.laserTimer = 1.15;
          } else {
            g.laserState = 'idle'; g.laserTimer = rand(1.3, 2.0); g.releaseGrace = 0.35;
          }
        }
        if (g.laserState === 'fire' && !g.rightHold) {
          return g.fail('右のレーザーをシールドで防げなかった！');
        }
        if (g.laserState === 'idle' && g.releaseGrace <= 0 && g.rightHold) {
          return g.fail('光っていないのに右を押してオーバーヒート！');
        }
      },
      draw(g, ctx, w, h) {
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
        drawText(ctx, '左：弾をタップ', w * 0.25, 30, 14, '#e11d48');
        drawText(ctx, '右：光っていない時は離せ', w * 0.75, 30, 12, '#0891b2');
        const sy = h / 460;
        for (const b of g.bullets) {
          ctx.beginPath(); ctx.arc(b.x * (w / 380), b.y * sy, 20, 0, Math.PI * 2);
          ctx.fillStyle = '#fee2e2'; ctx.fill();
          drawText(ctx, '💣', b.x * (w / 380), b.y * sy, 22);
        }
        if (g.laserState === 'warn') {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
          ctx.fillRect(w / 2, 0, w / 2, h);
          drawText(ctx, '⚡レーザー予告！長押し！', w * 0.75, h * 0.35, 14, '#b45309');
        } else if (g.laserState === 'fire') {
          ctx.fillStyle = 'rgba(8, 145, 178, 0.28)';
          ctx.fillRect(w / 2, 0, w / 2, h);
          drawText(ctx, '🛡️ SHIELD ACTIVE', w * 0.75, h * 0.5, 15, '#0f172a');
        }
        drawRoundRect(ctx, w * 0.56, h - 100, w * 0.38, 74, 14, g.rightHold ? '#0891b2' : '#f1f5f9', '#0891b2', 2);
        drawText(ctx, g.rightHold ? '防御中！' : '右シールド', w * 0.75, h - 63, 15, g.rightHold ? '#fff' : '#0f172a');
      },
      onDown(g, x, y, w, h, pid) {
        if (x < w / 2) {
          for (let i = g.bullets.length - 1; i >= 0; i--) {
            const bx = g.bullets[i].x * (w / 380), by = g.bullets[i].y * (h / 460);
            if (dist(x, y, bx, by) < 44) {
              g.bullets.splice(i, 1); AudioSys.tap(); break;
            }
          }
        } else {
          g.rightPid = pid; g.rightHold = true; AudioSys.tap();
        }
      },
      onUp(g, x, y, pid) {
        if (pid === g.rightPid) g.rightHold = false;
      }
    },

    {
      id: 10, cat: 'B', title: '沸騰ボイラー暗証番号', instruction: '適温保ち4桁入力',
      init(g) {
        g.temp = 55;
        g.riseRate = rand(14, 20);
        g.pin = Array.from({ length: 4 }, () => randInt(1, 9)).join('');
        g.input = '';
      },
      update(g, dt) {
        g.temp += g.riseRate * dt;
        if (g.temp >= 100) return g.fail('ボイラーが沸騰爆発した！');
        if (g.temp <= 0) return g.fail('ボイラーが冷えすぎて停止した！');
      },
      draw(g, ctx, w, h) {
        drawText(ctx, '温度', w * 0.16, 36, 14, '#64748b');
        const gx = w * 0.1, gy = 60, gw = 44, gh = h - 180;
        drawRoundRect(ctx, gx, gy, gw, gh, 10, '#f1f5f9', '#cbd5e1', 2);
        drawRoundRect(ctx, gx + 2, gy + gh * 0.25, gw - 4, gh * 0.45, 4, 'rgba(22, 163, 74, 0.2)');
        const fillH = gh * clamp(g.temp / 100, 0, 1);
        const tCol = g.temp > 75 ? '#ef4444' : (g.temp < 30 ? '#2563eb' : '#16a34a');
        drawRoundRect(ctx, gx + 6, gy + gh - fillH, gw - 12, fillH, 6, tCol);
        g.coolBtn = { x: 12, y: h - 96, w: w * 0.3, h: 72 };
        drawRoundRect(ctx, g.coolBtn.x, g.coolBtn.y, g.coolBtn.w, g.coolBtn.h, 14, '#0284c7', '#0f172a', 2);
        drawText(ctx, '❄️ 冷却', g.coolBtn.x + g.coolBtn.w / 2, g.coolBtn.y + 36, 15, '#fff');

        drawRoundRect(ctx, w * 0.36, 28, w * 0.58, 72, 14, '#f1f5f9', '#cbd5e1', 2);
        drawText(ctx, `PIN: ${g.pin}`, w * 0.65, 50, 22, '#d97706');
        drawText(ctx, `入力: ${g.input.padEnd(4, '_')}`, w * 0.65, 80, 18, '#0891b2');
        g.keys = [];
        const kw = (w * 0.58 - 20) / 3, kh = 58;
        for (let n = 1; n <= 9; n++) {
          const i = n - 1;
          const kx = w * 0.36 + (i % 3) * (kw + 10);
          const ky = 122 + Math.floor(i / 3) * (kh + 12);
          drawRoundRect(ctx, kx, ky, kw, kh, 12, '#fff', '#94a3b8', 2);
          drawText(ctx, String(n), kx + kw / 2, ky + kh / 2, 22, '#0f172a');
          g.keys.push({ x: kx, y: ky, w: kw, h: kh, val: String(n) });
        }
      },
      onDown(g, x, y) {
        if (g.coolBtn && pointInRect(x, y, g.coolBtn)) {
          g.temp -= 16; AudioSys.tap(); return;
        }
        for (const k of g.keys || []) {
          if (pointInRect(x, y, k)) {
            AudioSys.tap();
            if (k.val === g.pin[g.input.length]) {
              g.input += k.val;
              if (g.input.length === 4) return g.win();
            } else {
              g.input = '';
              AudioSys.warn();
            }
          }
        }
      }
    },

    {
      id: 11, cat: 'B', title: '信号遵守ドライブ', instruction: '10秒生き残れ！赤は触るな',
      init(g) {
        g.lane = 1; // 0, 1, 2
        g.obs = []; g.nextObs = 0.6;
        g.sig = 'green'; g.sigTimer = rand(1.6, 2.4);
        g.startX = null; g.swiped = false;
      },
      update(g, dt, t, rem) {
        g.sigTimer -= dt;
        if (g.sigTimer <= 0) {
          if (g.sig === 'green' && rem > 2.5) { g.sig = 'yellow'; g.sigTimer = 0.65; AudioSys.warn(); }
          else if (g.sig === 'yellow') { g.sig = 'red'; g.sigTimer = 1.15; }
          else { g.sig = 'green'; g.sigTimer = rand(1.8, 2.6); }
        }
        const spd = g.sig === 'red' ? 0 : 215;
        g.nextObs -= dt;
        if (g.nextObs <= 0 && spd > 0 && rem > 1.2) {
          g.obs.push({ lane: randInt(0, 2), y: -30 });
          g.nextObs = rand(0.75, 1.1);
        }
        for (const o of g.obs) {
          o.y += spd * dt;
          if (Math.abs(o.y - 365) < 28 && o.lane === g.lane) {
            return g.fail('障害物に衝突した！');
          }
        }
      },
      draw(g, ctx, w, h) {
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(w * 0.08, 0, w * 0.84, h);
        ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([16, 16]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(w * 0.36, 0); ctx.lineTo(w * 0.36, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * 0.64, 0); ctx.lineTo(w * 0.64, h); ctx.stroke();
        ctx.setLineDash([]);
        const sy = h / 460;
        const laneXs = [w * 0.22, w * 0.5, w * 0.78];
        for (const o of g.obs) {
          drawText(ctx, '🚧', laneXs[o.lane], o.y * sy, 36);
        }
        drawText(ctx, '🏎️', laneXs[g.lane], 365 * sy, 40);
        const sCol = g.sig === 'red' ? '#ef4444' : (g.sig === 'yellow' ? '#facc15' : '#22c55e');
        drawRoundRect(ctx, w * 0.2, 14, w * 0.6, 44, 12, sCol, '#0f172a', 2);
        const sTxt = g.sig === 'red' ? '赤信号！画面に触るな' : (g.sig === 'yellow' ? 'まもなく赤！' : '青：タップ / スワイプで車線変更');
        drawText(ctx, sTxt, w / 2, 36, 13, '#0f172a');
      },
      onDown(g, x, y, w) {
        if (g.sig === 'red') return g.fail('赤信号中に操作して信号無視！');
        g.startX = x; g.swiped = false;
        // Tap lane directly
        const targetLane = x < w * 0.36 ? 0 : (x > w * 0.64 ? 2 : 1);
        g.lane = targetLane;
        AudioSys.tap();
      },
      onMove(g, x) {
        if (g.sig === 'red') return g.fail('赤信号中に操作して信号無視！');
        if (g.startX !== null && !g.swiped) {
          const dx = x - g.startX;
          if (Math.abs(dx) > 35) {
            g.lane = clamp(g.lane + (dx > 0 ? 1 : -1), 0, 2);
            g.swiped = true;
            AudioSys.tap();
          }
        }
      },
      onUp(g) { g.startX = null; g.swiped = false; }
    },

    {
      id: 12, cat: 'B', title: '目覚まし爆弾と暗算', instruction: '時計止め＋数字を足せ！',
      init(g) {
        g.clocks = [
          { ring: false, t: rand(0.4, 1.0), fuse: 0 },
          { ring: false, t: rand(1.1, 1.9), fuse: 0 },
          { ring: false, t: rand(0.8, 1.6), fuse: 0 }
        ];
        g.nums = [randInt(2, 9), randInt(2, 9), randInt(2, 9)];
        g.sum = g.nums[0] + g.nums[1] + g.nums[2];
        const w1 = g.sum + (Math.random() < 0.5 ? 1 : -1);
        const w2 = g.sum + (Math.random() < 0.5 ? 2 : -2);
        g.opts = shuffle([g.sum, w1, w2]);
        g.ansPhase = false;
      },
      update(g, dt, t, rem) {
        for (const c of g.clocks) {
          if (c.ring) {
            c.fuse += dt;
            if (c.fuse >= 1.85) return g.fail('目覚まし爆弾が爆発した！');
          } else if (rem > 2.2) {
            c.t -= dt;
            if (c.t <= 0) { c.ring = true; c.fuse = 0; AudioSys.warn(); }
          }
        }
        if (rem <= 2.3 && !g.ansPhase) {
          g.ansPhase = true;
          setInstruction('3つの数字の合計を選べ！');
        }
      },
      draw(g, ctx, w, h) {
        g.clockRects = [];
        const cw = (w - 48) / 3;
        g.clocks.forEach((c, i) => {
          const x = 16 + i * (cw + 8), y = 24;
          const shake = c.ring ? rand(-4, 4) : 0;
          drawRoundRect(ctx, x + shake, y, cw, 95, 14, c.ring ? '#fee2e2' : '#f1f5f9', c.ring ? '#ef4444' : '#cbd5e1', 2);
          drawText(ctx, '⏰', x + cw / 2 + shake, y + 40, 34);
          if (c.ring) drawText(ctx, 'TAP!', x + cw / 2 + shake, y + 76, 13, '#dc2626');
          g.clockRects.push({ x, y, w: cw, h: 95, c });
        });
        const t = g.elapsed;
        let showIdx = -1;
        if (t >= 1.5 && t < 2.5) showIdx = 0;
        else if (t >= 3.8 && t < 4.8) showIdx = 1;
        else if (t >= 6.0 && t < 7.0) showIdx = 2;

        drawRoundRect(ctx, 24, h * 0.34, w - 48, 120, 18, '#f8fafc', '#0891b2', 2);
        drawText(ctx, '最後に「3つの合計」を答えよ！', w / 2, h * 0.34 + 26, 14, '#0891b2');
        const slotTxt = [0, 1, 2].map(i => (showIdx === i ? `[ ${g.nums[i]} ]` : '[ ? ]')).join(' + ') + ' = ?';
        drawText(ctx, slotTxt, w / 2, h * 0.34 + 62, 18, '#64748b');
        if (showIdx >= 0) {
          drawText(ctx, `出た数字：${g.nums[showIdx]}`, w / 2, h * 0.34 + 96, 24, '#d97706');
        } else if (g.ansPhase) {
          drawText(ctx, '合計をタップ！', w / 2, h * 0.34 + 96, 22, '#e11d48');
        }

        if (g.ansPhase) {
          g.optRects = g.opts.map((v, i) => {
            const x = 16 + i * (cw + 8), y = h * 0.68;
            drawRoundRect(ctx, x, y, cw, 76, 14, '#fff', '#d97706', 3);
            drawText(ctx, String(v), x + cw / 2, y + 38, 28, '#0f172a');
            return { x, y, w: cw, h: 76, v };
          });
        }
      },
      onDown(g, x, y) {
        for (const cr of g.clockRects || []) {
          if (cr.c.ring && pointInRect(x, y, cr)) {
            cr.c.ring = false; cr.c.t = rand(1.0, 2.2); AudioSys.tap(); return;
          }
        }
        if (g.ansPhase) {
          for (const or of g.optRects || []) {
            if (pointInRect(x, y, or)) {
              if (or.v === g.sum) return g.win();
              return g.fail(`合計ミス！（正解は ${g.sum}）`);
            }
          }
        }
      }
    },

    // ---------- カテゴリC：精密コントロール・加減系 ----------
    {
      id: 13, cat: 'C', title: '暗闇9秒ストップ', instruction: '9秒で止めろ（±0.5秒）',
      hideTimer: true,
      init(g) {
        g.stopped = false; g.stopTime = 0;
        g.hideAt = rand(3.5, 4.5);
      },
      update(g, dt, t) {
        if (!g.stopped && t > 9.55) return g.fail(`9.50秒を過ぎてしまった！`);
      },
      draw(g, ctx, w, h) {
        const t = g.stopped ? g.stopTime : g.elapsed;
        const hidden = !g.stopped && t >= g.hideAt;
        drawRoundRect(ctx, w * 0.12, h * 0.2, w * 0.76, 130, 20, '#f1f5f9', '#0891b2', 3);
        drawText(ctx, hidden ? '??.??' : t.toFixed(2), w / 2, h * 0.2 + 65, 54, hidden ? '#94a3b8' : '#d97706', 'center', '900');
        drawText(ctx, '目標：8.50秒 〜 9.50秒', w / 2, h * 0.52, 16, '#475569');
        g.btn = { x: w * 0.2, y: h * 0.64, w: w * 0.6, h: 90 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 20, '#e11d48', '#0f172a', 2);
        drawText(ctx, 'STOP!', w / 2, g.btn.y + 45, 28, '#fff');
      },
      onDown(g, x, y) {
        if (g.btn && pointInRect(x, y, g.btn) && !g.stopped) {
          g.stopped = true; g.stopTime = g.elapsed;
          if (g.stopTime >= 8.5 && g.stopTime <= 9.5) return g.win(`記録 ${g.stopTime.toFixed(2)}秒！`);
          return g.fail(`記録 ${g.stopTime.toFixed(2)}秒（目標 8.50〜9.50秒）`);
        }
      }
    },

    {
      id: 14, cat: 'C', title: '表面張力・水注ぎ', instruction: '枠内に注げ！溢すな',
      hideTimer: true,
      noTimeout: true,
      init(g) {
        g.level = 0; g.pouring = false; g.released = false;
        g.minTarget = randInt(80, 88); g.maxTarget = g.minTarget + 7;
        g.drops = []; g.dropCd = 0;
      },
      update(g, dt) {
        if (g.pouring) {
          g.dropCd -= dt;
          if (g.dropCd <= 0) {
            g.drops.push({ t: 0, val: 2.6 });
            g.dropCd = 0.045;
          }
        }
        // Each drop moves normalized from faucet (t=0) to water surface (t=1), never penetrates cup bottom!
        for (let i = g.drops.length - 1; i >= 0; i--) {
          g.drops[i].t += dt * 2.5;
          if (g.drops[i].t >= 1) {
            g.level += g.drops[i].val;
            g.drops.splice(i, 1);
          }
        }
        if (g.level > g.maxTarget) return g.fail(`入れすぎ！（${Math.round(g.level)}% / 上限${g.maxTarget}%）`);
        if (g.released && g.drops.length === 0) {
          if (g.level >= g.minTarget && g.level <= g.maxTarget) return g.win(`見事 ${Math.round(g.level)}%！`);
          return g.fail(`足りなかった！（${Math.round(g.level)}% / 目標${g.minTarget}%以上）`);
        }
      },
      draw(g, ctx, w, h) {
        const sy = h / 460;
        const faucetY = 58 * sy;
        const cw = 136, ch = 190 * sy, cx = w / 2 - cw / 2, cy = 128 * sy;
        const waterH = ch * clamp(g.level / 100, 0, 1);
        const surfaceY = cy + ch - waterH;

        drawText(ctx, '🚰', w / 2, faucetY - 12, 44);
        // Draw drops clipped cleanly between faucet and surfaceY
        for (const d of g.drops) {
          const dy = faucetY + 12 + (surfaceY - (faucetY + 12)) * d.t;
          if (dy <= surfaceY) {
            drawText(ctx, '💧', w / 2, dy, 18);
          }
        }
        // Cup
        drawRoundRect(ctx, cx, cy, cw, ch, 12, '#f8fafc', '#475569', 3);
        drawRoundRect(ctx, cx + 4, surfaceY, cw - 8, waterH, 6, '#38bdf8');

        // Blindfold band covering middle-upper cup so player can't just stare at exact height
        const maskTop = cy + ch * 0.25;
        const maskH = ch * 0.48;
        drawRoundRect(ctx, cx - 2, maskTop, cw + 4, maskH, 6, '#cbd5e1', '#64748b', 2);
        drawText(ctx, '目隠し中', w / 2, maskTop + maskH / 2, 16, '#475569');

        // Target zone
        const ty1 = cy + ch * (1 - g.maxTarget / 100);
        const ty2 = cy + ch * (1 - g.minTarget / 100);
        drawRoundRect(ctx, cx - 12, ty1, cw + 24, ty2 - ty1, 4, 'rgba(22, 163, 74, 0.25)', '#16a34a', 2);
        drawText(ctx, `${g.minTarget}〜${g.maxTarget}%`, cx + cw + 48, (ty1 + ty2) / 2, 13, '#16a34a');

        g.btn = { x: w * 0.18, y: h - 98, w: w * 0.64, h: 74 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 18, g.pouring ? '#0284c7' : '#0f172a', '#0284c7', 2);
        drawText(ctx, g.pouring ? '注水中…' : '長押しで注ぐ（1回勝負）', w / 2, g.btn.y + 37, 15, '#fff');
      },
      onDown(g, x, y) {
        if (!g.released && g.btn && pointInRect(x, y, g.btn)) { g.pouring = true; AudioSys.tap(); }
      },
      onUp(g) { if (g.pouring) { g.pouring = false; g.released = true; } }
    },

    {
      id: 15, cat: 'C', title: '振動・針の穴通し', instruction: '壁に触れず右端へ！',
      init(g) {
        g.dragging = false; g.px = 45; g.py = 230;
        g.c1y = rand(100, 340); g.c2y = rand(100, 340);
        g.vibOffset = 0;
      },
      update(g, dt, t, rem) {
        if (rem <= 4.8) g.vibOffset = Math.sin(t * 7) * 32;
      },
      draw(g, ctx, w, h) {
        const sy = h / 460;
        const pts = [
          { x: 42, y: 230 * sy + g.vibOffset },
          { x: w * 0.36, y: g.c1y * sy + g.vibOffset },
          { x: w * 0.66, y: g.c2y * sy + g.vibOffset },
          { x: w - 42, y: 230 * sy + g.vibOffset }
        ];
        g.pts = pts;
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 48; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 38; ctx.stroke();

        ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 20, 0, Math.PI * 2); ctx.fillStyle = '#16a34a'; ctx.fill();
        ctx.beginPath(); ctx.arc(pts[3].x, pts[3].y, 20, 0, Math.PI * 2); ctx.fillStyle = '#eab308'; ctx.fill();
        drawText(ctx, 'GOAL', pts[3].x, pts[3].y - 34, 13, '#d97706');
        if (g.dragging) {
          ctx.beginPath(); ctx.arc(g.px, g.py, 11, 0, Math.PI * 2); ctx.fillStyle = '#0891b2'; ctx.fill();
        } else {
          drawText(ctx, '緑の丸からドラッグ開始', w / 2, h - 30, 14, '#64748b');
        }
      },
      onDown(g, x, y) {
        if (g.pts && dist(x, y, g.pts[0].x, g.pts[0].y) < 34) {
          g.dragging = true; g.px = x; g.py = y; AudioSys.tap();
        }
      },
      onMove(g, x, y) {
        if (!g.dragging) return;
        g.px = x; g.py = y;
        if (dist(x, y, g.pts[3].x, g.pts[3].y) < 24) return g.win();
        let minD = 9999;
        for (let i = 0; i < g.pts.length - 1; i++) {
          const a = g.pts[i], b = g.pts[i + 1];
          const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          const t = clamp(((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / l2, 0, 1);
          minD = Math.min(minD, dist(x, y, a.x + t * (b.x - a.x), a.y + t * (b.y - a.y)));
        }
        if (minD > 20) return g.fail('通路の壁に触れてショートした！');
      },
      onUp(g) { if (g.dragging) return g.fail('途中で指を離してしまった！'); }
    },

    {
      id: 16, cat: 'C', title: 'ジャスト0キル', instruction: 'ちょうどHPを0にしろ',
      init(g) {
        g.maxHp = randInt(16, 24) * 5;
        g.hp = g.maxHp;
        g.barPos = 0; g.barDir = 1; g.spd = rand(1.4, 1.9);
      },
      update(g, dt) {
        g.barPos += g.barDir * g.spd * dt;
        if (g.barPos >= 1) { g.barPos = 1; g.barDir = -1; }
        if (g.barPos <= 0) { g.barPos = 0; g.barDir = 1; }
      },
      draw(g, ctx, w, h) {
        drawText(ctx, '👾', w / 2, 100, 64);
        drawText(ctx, `HP: ${g.hp} / ${g.maxHp}`, w / 2, 165, 28, '#e11d48');
        const bx = 24, bw = w - 48, by = h * 0.48, bh = 38;
        drawRoundRect(ctx, bx, by, bw * 0.35, bh, 6, '#2563eb');
        drawRoundRect(ctx, bx + bw * 0.35, by, bw * 0.3, bh, 6, '#ef4444');
        drawRoundRect(ctx, bx + bw * 0.65, by, bw * 0.35, bh, 6, '#facc15');
        drawText(ctx, '5', bx + bw * 0.175, by + 19, 18, '#fff');
        drawText(ctx, '30', bx + bw * 0.5, by + 19, 18, '#fff');
        drawText(ctx, '15', bx + bw * 0.825, by + 19, 18, '#0f172a');
        const curX = bx + g.barPos * bw;
        drawRoundRect(ctx, curX - 4, by - 8, 8, bh + 16, 4, '#0f172a');

        g.btn = { x: w * 0.2, y: h * 0.68, w: w * 0.6, h: 80 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 18, '#0f172a', '#d97706', 3);
        drawText(ctx, '⚔️ ATTACK!', w / 2, g.btn.y + 40, 22, '#fff');
      },
      onDown(g, x, y) {
        if (g.btn && pointInRect(x, y, g.btn)) {
          const dmg = g.barPos < 0.35 ? 5 : (g.barPos < 0.65 ? 30 : 15);
          g.hp -= dmg; AudioSys.tap();
          if (g.hp === 0) return g.win(`ジャスト0撃破！（初期HP ${g.maxHp}）`);
          if (g.hp < 0) return g.fail(`オーバーキル！（${dmg}ダメージで自爆）`);
        }
      }
    },

    {
      id: 17, cat: 'C', title: '強風シーソー均衡', instruction: '長押しで10秒耐えろ',
      init(g) {
        g.ballX = 0; g.ballV = 0; g.angle = 0;
        g.wind = 0; g.nextWind = rand(1.0, 1.8); g.windWarn = 0;
        g.holdLeft = false; g.holdRight = false;
      },
      update(g, dt) {
        g.nextWind -= dt;
        if (g.nextWind <= 0) {
          g.windWarn = (Math.random() < 0.5 ? 1 : -1) * rand(80, 125);
          g.wind = 0; g.nextWind = rand(2.3, 3.1); AudioSys.warn();
        }
        if (g.windWarn !== 0 && g.nextWind < 2.2) {
          g.wind = g.windWarn; g.windWarn = 0;
        }
        // Smooth hold-based tilt + gentle return spring
        if (g.holdLeft && !g.holdRight) g.angle = clamp(g.angle - 0.95 * dt, -0.45, 0.45);
        else if (g.holdRight && !g.holdLeft) g.angle = clamp(g.angle + 0.95 * dt, -0.45, 0.45);
        else g.angle *= Math.pow(0.08, dt);

        // Physics with rolling damping so it's fair and fun
        g.ballV += (Math.sin(g.angle) * 320 + g.wind) * dt;
        g.ballV *= Math.pow(0.28, dt);
        g.ballX += g.ballV * dt;
        if (Math.abs(g.ballX) > 138) return g.fail('玉がシーソーから転がり落ちた！');
      },
      draw(g, ctx, w, h) {
        if (g.wind !== 0) {
          drawText(ctx, g.wind > 0 ? '💨 強風 →→→' : '←←← 強風 💨', w / 2, 65, 22, '#0891b2');
        } else if (g.windWarn !== 0) {
          drawText(ctx, g.windWarn > 0 ? '⚠ 右向き突風予告' : '⚠ 左向き突風予告', w / 2, 65, 18, '#d97706');
        }
        ctx.save();
        ctx.translate(w / 2, h * 0.48);
        ctx.rotate(g.angle);
        drawRoundRect(ctx, -140, -6, 280, 12, 6, '#475569');
        ctx.beginPath(); ctx.arc(g.ballX, -20, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#eab308'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
        g.lBtn = { x: 16, y: h - 105, w: w / 2 - 24, h: 80 };
        g.rBtn = { x: w / 2 + 8, y: h - 105, w: w / 2 - 24, h: 80 };
        drawRoundRect(ctx, g.lBtn.x, g.lBtn.y, g.lBtn.w, g.lBtn.h, 14, g.holdLeft ? '#0891b2' : '#f1f5f9', '#0891b2', 2);
        drawRoundRect(ctx, g.rBtn.x, g.rBtn.y, g.rBtn.w, g.rBtn.h, 14, g.holdRight ? '#0891b2' : '#f1f5f9', '#0891b2', 2);
        drawText(ctx, '↙ 左に長押し', g.lBtn.x + g.lBtn.w / 2, g.lBtn.y + 40, 15, g.holdLeft ? '#fff' : '#0f172a');
        drawText(ctx, '右に長押し ↘', g.rBtn.x + g.rBtn.w / 2, g.rBtn.y + 40, 15, g.holdRight ? '#fff' : '#0f172a');
      },
      onDown(g, x, y, w, h, pid) {
        if (g.lBtn && pointInRect(x, y, g.lBtn)) { g.lPid = pid; g.holdLeft = true; AudioSys.tap(); }
        if (g.rBtn && pointInRect(x, y, g.rBtn)) { g.rPid = pid; g.holdRight = true; AudioSys.tap(); }
      },
      onUp(g, x, y, pid) {
        if (pid === g.lPid) g.holdLeft = false;
        if (pid === g.rPid) g.holdRight = false;
      }
    },

    {
      id: 18, cat: 'C', title: '過熱注意・ネジ回し', instruction: '時計回りに10回転させろ！',
      init(g) {
        g.dir = 1; // clockwise fixed
        g.goalDeg = 10 * 360;
        g.totalDeg = 0; g.heat = 0; g.dragging = false; g.lastAng = 0;
        g.lastMoveT = 0;
      },
      update(g, dt) {
        g.heat = Math.max(0, g.heat - 26 * dt);
        if (g.heat >= 100) return g.fail('速く回しすぎて摩擦熱で爆発した！');
      },
      draw(g, ctx, w, h) {
        const leftTurns = Math.max(0, (g.goalDeg - g.totalDeg) / 360);
        drawText(ctx, `残り ${leftTurns.toFixed(1)} / 10 回転`, w / 2, 42, 20, '#0891b2');
        drawRoundRect(ctx, 36, 76, w - 72, 18, 9, '#e2e8f0', '#94a3b8');
        drawRoundRect(ctx, 36, 76, (w - 72) * clamp(g.heat / 100, 0, 1), 18, 9, g.heat > 70 ? '#ef4444' : '#f97316');
        drawText(ctx, '摩擦熱（100%で爆発！）', w / 2, 110, 13, '#64748b');

        const cx = w / 2, cy = h * 0.58;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(g.totalDeg * Math.PI / 180);
        ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.fillStyle = '#e2e8f0'; ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 4; ctx.stroke();
        drawRoundRect(ctx, -50, -10, 100, 20, 4, '#334155');
        ctx.restore();
        drawText(ctx, '↻ 時計回りに一定ペースで回せ', cx, cy + 108, 15, '#d97706');
      },
      onDown(g, x, y, w, h) {
        g.dragging = true;
        g.lastAng = Math.atan2(y - h * 0.58, x - w / 2);
        g.lastMoveT = performance.now();
      },
      onMove(g, x, y, w, h) {
        if (!g.dragging) return;
        const now = performance.now();
        const dt = Math.max((now - g.lastMoveT) / 1000, 0.008);
        g.lastMoveT = now;
        const ang = Math.atan2(y - h * 0.58, x - w / 2);
        let d = ang - g.lastAng;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        g.lastAng = ang;
        const deg = d * 180 / Math.PI;
        if (deg > 0) {
          g.totalDeg += deg;
          const degPerSec = deg / dt;
          if (degPerSec > 460) {
            g.heat += (degPerSec - 440) * 0.22 * dt;
          }
          if (g.totalDeg >= g.goalDeg) return g.win('10回転クリア！');
        }
      },
      onUp(g) { g.dragging = false; }
    },

    // ---------- カテゴリD：記憶・観察・瞬間推理系 ----------
    {
      id: 19, cat: 'D', title: '消えた1文字はどれ？', instruction: '消えた文字を当てろ',
      init(g) {
        const pools = ['あいうえおかきくけこさしすせそ', 'ぬめわねれろるをんあおうむす'];
        const chars = shuffle(pick(pools).split('')).slice(0, 9);
        g.initial = chars;
        g.missing = chars[0];
        g.after = shuffle(chars.slice(1));
        g.opts = shuffle([g.missing, chars[1], chars[2], chars[3]]);
      },
      draw(g, ctx, w, h) {
        const t = g.elapsed;
        if (t < 2.8) {
          drawText(ctx, '9文字を覚えろ！', w / 2, 34, 16, '#0891b2');
          const sz = 74, ox = w / 2 - sz * 1.5 - 8;
          g.initial.forEach((ch, i) => {
            const x = ox + (i % 3) * (sz + 8), y = 70 + Math.floor(i / 3) * (sz + 8);
            drawRoundRect(ctx, x, y, sz, sz, 12, '#f1f5f9', '#cbd5e1');
            drawText(ctx, ch, x + sz / 2, y + sz / 2, 30, '#0f172a');
          });
        } else if (t < 3.4) {
          drawText(ctx, 'シャッフル中…', w / 2, h * 0.4, 24, '#d97706');
        } else {
          drawText(ctx, '1文字消えた！どれ？', w / 2, 34, 16, '#e11d48');
          const sz = 62, ox = w / 2 - sz * 1.5 - 8;
          g.after.forEach((ch, i) => {
            const x = ox + (i % 3) * (sz + 8), y = 60 + Math.floor(i / 3) * (sz + 8);
            drawRoundRect(ctx, x, y, sz, sz, 10, '#f8fafc', '#cbd5e1');
            drawText(ctx, ch, x + sz / 2, y + sz / 2, 24, '#475569');
          });
          const bw = (w - 56) / 4;
          g.optRects = g.opts.map((ch, i) => {
            const x = 16 + i * (bw + 8), y = h - 105;
            drawRoundRect(ctx, x, y, bw, 76, 12, '#fff', '#0891b2', 2);
            drawText(ctx, ch, x + bw / 2, y + 38, 28, '#0f172a');
            return { x, y, w: bw, h: 76, ch };
          });
        }
      },
      onDown(g, x, y) {
        if (g.elapsed < 3.4) return;
        for (const r of g.optRects || []) {
          if (pointInRect(x, y, r)) {
            if (r.ch === g.missing) return g.win();
            return g.fail(`ハズレ！消えたのは「${g.missing}」`);
          }
        }
      }
    },

    {
      id: 20, cat: 'D', title: 'じわじわ違和感探し', instruction: '変わった1個を押せ！',
      duration: 8.0,
      init(g) {
        g.target = randInt(0, 24);
        g.baseAngle = rand(0, Math.PI * 2);
        g.delta = (Math.random() < 0.5 ? 1 : -1) * rand(0.55, 0.8);
      },
      draw(g, ctx, w, h) {
        const prog = clamp((g.elapsed - 1.0) / 6.2, 0, 1);
        const sz = Math.min((w - 56) / 5, 62), ox = (w - sz * 5 - 24) / 2, oy = 60;
        g.cells = [];
        for (let i = 0; i < 25; i++) {
          const cx = ox + (i % 5) * (sz + 6) + sz / 2;
          const cy = oy + Math.floor(i / 5) * (sz + 6) + sz / 2;
          ctx.beginPath(); ctx.arc(cx, cy, sz * 0.42, 0, Math.PI * 2);
          ctx.fillStyle = '#f1f5f9'; ctx.fill(); ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2; ctx.stroke();
          const ang = g.baseAngle + (i === g.target ? g.delta * prog : 0);
          ctx.beginPath(); ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * sz * 0.34, cy + Math.sin(ang) * sz * 0.34);
          ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3; ctx.stroke();
          g.cells.push({ x: cx - sz / 2, y: cy - sz / 2, w: sz, h: sz, idx: i });
        }
      },
      onDown(g, x, y) {
        for (const c of g.cells || []) {
          if (pointInRect(x, y, c)) {
            if (c.idx === g.target) return g.win();
            return g.fail('違う時計を押してしまった！');
          }
        }
      }
    },

    {
      id: 21, cat: 'D', title: 'スライド記憶ナンバー', instruction: '1から順に押せ！',
      init(g) {
        const nums = shuffle([1, 2, 3, 4, 5]);
        g.cards = nums.map((n, i) => ({ num: n, slot: i }));
        g.swaps = [];
        for (let i = 0; i < 3; i++) {
          const p = shuffle([0, 1, 2, 3, 4]);
          g.swaps.push({ a: p[0], b: p[1], start: 2.4 + i * 1.25, dur: 1.05, done: false });
        }
        g.nextNum = 1;
      },
      draw(g, ctx, w, h) {
        const t = g.elapsed;
        const swapEnd = 2.4 + 3 * 1.25;
        const phaseTxt = t < 2.3 ? '数字の位置を覚えろ！' : (t < swapEnd ? 'ゆっくり入れ替え中…' : `次：${g.nextNum} を押せ！`);
        drawText(ctx, phaseTxt, w / 2, 65, 20, '#0891b2');
        const cw = (w - 56) / 5, cy = h * 0.42;

        // Calculate visual slot positions cleanly (1 slow swap at a time)
        const visualSlot = g.cards.map(c => ({ slot: c.slot, arcY: 0 }));
        for (const sw of g.swaps) {
          if (t >= sw.start + sw.dur && !sw.done) {
            sw.done = true;
            const ca = g.cards.find(c => c.slot === sw.a);
            const cb = g.cards.find(c => c.slot === sw.b);
            if (ca && cb) { ca.slot = sw.b; cb.slot = sw.a; }
            AudioSys.tap();
          }
        }
        const activeSwap = g.swaps.find(sw => t >= sw.start && t < sw.start + sw.dur);
        g.rects = g.cards.map((c, idx) => {
          let sPos = c.slot;
          let arcY = 0;
          if (activeSwap) {
            const p = clamp((t - activeSwap.start) / activeSwap.dur, 0, 1);
            const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
            if (c.slot === activeSwap.a) {
              sPos = activeSwap.a + (activeSwap.b - activeSwap.a) * ease;
              arcY = -Math.sin(p * Math.PI) * 38;
            } else if (c.slot === activeSwap.b) {
              sPos = activeSwap.b + (activeSwap.a - activeSwap.b) * ease;
              arcY = Math.sin(p * Math.PI) * 38;
            }
          }
          const x = 12 + sPos * (cw + 8);
          const y = cy + arcY;
          const revealed = t < 2.2 || c.num < g.nextNum;
          drawRoundRect(ctx, x, y, cw, 92, 12, revealed ? '#fff' : '#cbd5e1', c.num < g.nextNum ? '#16a34a' : '#0891b2', 2);
          drawText(ctx, revealed ? String(c.num) : '?', x + cw / 2, y + 46, 28, '#0f172a');
          return { x, y, w: cw, h: 92, card: c };
        });
      },
      onDown(g, x, y) {
        if (g.elapsed < 2.4 + 3 * 1.25) return;
        for (const r of g.rects || []) {
          if (pointInRect(x, y, r)) {
            if (r.card.num === g.nextNum) {
              AudioSys.tap(); g.nextNum++;
              if (g.nextNum > 5) return g.win();
            } else {
              return g.fail(`順番違い！（押したのは ${r.card.num}）`);
            }
          }
        }
      }
    },

    {
      id: 22, cat: 'D', title: '10秒人狼ゲーム', instruction: '嘘つきをタップしろ',
      init(g) {
        const roles = shuffle(['A', 'B', 'C']);
        const liar = roles[0], t1 = roles[1], t2 = roles[2];
        const templates = [
          { [liar]: `${t1}は嘘つきだ`, [t1]: `${liar}が嘘をついている`, [t2]: `${t1}の言う通りだ` },
          { [liar]: `私は本当のことを言っている`, [t1]: `${t2}は嘘つきではない`, [t2]: `${liar}が嘘つきだ` }
        ];
        const tpl = pick(templates);
        const colors = shuffle(['#ef4444', '#2563eb', '#16a34a']);
        g.liar = liar;
        g.chars = ['A', 'B', 'C'].map((id, i) => ({ id, say: tpl[id], col: colors[i] }));
      },
      draw(g, ctx, w, h) {
        drawText(ctx, '嘘をついているのは1人だけ！', w / 2, 38, 16, '#d97706');
        g.rects = g.chars.map((c, i) => {
          const y = 78 + i * 116;
          drawRoundRect(ctx, 18, y, w - 36, 98, 16, '#f8fafc', c.col, 3);
          drawText(ctx, `${c.id}`, 54, y + 49, 28, c.col);
          drawText(ctx, `「${c.say}」`, 95, y + 49, 16, '#0f172a', 'left');
          return { x: 18, y, w: w - 36, h: 98, id: c.id };
        });
      },
      onDown(g, x, y) {
        for (const r of g.rects || []) {
          if (pointInRect(x, y, r)) {
            if (r.id === g.liar) return g.win();
            return g.fail(`ハズレ！嘘つきは ${g.liar} だった`);
          }
        }
      }
    },

    {
      id: 23, cat: 'D', title: 'フェイント・シェルゲーム', instruction: '玉入りカップを当てろ',
      init(g) {
        g.ballIdx = randInt(0, 2);
        const steps = [];
        for (let i = 0; i < 6; i++) {
          const pair = shuffle([0, 1, 2]).slice(0, 2);
          steps.push({ a: pair[0], b: pair[1], feint: i === 2 || i === 4 });
        }
        g.steps = steps; g.stepIdx = 0; g.stepT = 0; g.stepDur = 0.72;
        g.cups = [0, 1, 2];
      },
      update(g, dt, t) {
        if (t < 1.5 || g.stepIdx >= g.steps.length) return;
        g.stepT += dt;
        const st = g.steps[g.stepIdx];
        let p = clamp(g.stepT / g.stepDur, 0, 1);
        if (st.feint) p = p < 0.5 ? p * 1.1 : (1 - p) * 1.1;
        g.cups = [0, 1, 2];
        g.cups[st.a] = st.a + (st.b - st.a) * p;
        g.cups[st.b] = st.b + (st.a - st.b) * p;
        if (g.stepT >= g.stepDur) {
          g.cups = [0, 1, 2];
          if (!st.feint) {
            if (g.ballIdx === st.a) g.ballIdx = st.b;
            else if (g.ballIdx === st.b) g.ballIdx = st.a;
          }
          g.stepIdx++; g.stepT = 0; AudioSys.tap();
        }
      },
      draw(g, ctx, w, h) {
        const t = g.elapsed;
        const done = g.stepIdx >= g.steps.length;
        drawText(ctx, t < 1.5 ? 'よく見ろ！' : (done ? 'どこに入った？' : 'シャッフル中…'), w / 2, 55, 20, '#0891b2');
        const xs = [w * 0.2, w * 0.5, w * 0.8];
        g.rects = [0, 1, 2].map(i => {
          const cx = w * 0.2 + g.cups[i] * (w * 0.3);
          const cy = h * 0.48 - (t < 1.5 && i === g.ballIdx ? 45 : 0);
          if (t < 1.5 && i === g.ballIdx) drawText(ctx, '🟡', cx, h * 0.52, 30);
          drawRoundRect(ctx, cx - 38, cy - 45, 76, 86, 14, '#e11d48', '#0f172a', 2);
          drawText(ctx, '🥤', cx, cy, 34);
          return { x: xs[i] - 45, y: h * 0.48 - 55, w: 90, h: 110, idx: i };
        });
      },
      onDown(g, x, y) {
        if (g.stepIdx < g.steps.length) return;
        for (const r of g.rects || []) {
          if (pointInRect(x, y, r)) {
            if (r.idx === g.ballIdx) return g.win();
            return g.fail('フェイントに引っかかった！');
          }
        }
      }
    },

    {
      id: 24, cat: 'D', title: '弾幕スコール回避', instruction: '10秒間、弾を避けろ！',
      init(g) {
        g.px = 0.5; g.py = 0.65; g.dragging = false;
        g.bullets = []; g.cd = 0.25;
      },
      update(g, dt, t, rem) {
        g.cd -= dt;
        if (g.cd <= 0 && rem > 0.5) {
          const side = randInt(0, 3);
          const bx = side === 0 ? 0 : (side === 1 ? 1 : rand(0.05, 0.95));
          const by = side === 2 ? 0 : (side === 3 ? 1 : rand(0.05, 0.95));
          const ang = Math.atan2(g.py - by, g.px - bx) + rand(-0.35, 0.35);
          const spd = rand(0.32, 0.52);
          g.bullets.push({ x: bx, y: by, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd });
          g.cd = rand(0.24, 0.38);
        }
        for (const b of g.bullets) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (dist(b.x, b.y, g.px, g.py) < 0.058) return g.fail('弾幕スコールに被弾した！');
        }
      },
      draw(g, ctx, w, h) {
        for (const b of g.bullets) {
          ctx.beginPath(); ctx.arc(b.x * w, b.y * h, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#e11d48'; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(g.px * w, g.py * h, 15, 0, Math.PI * 2);
        ctx.fillStyle = '#0891b2'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        drawText(ctx, '通常操作で大量の弾を避けきれ！', w / 2, h - 24, 13, '#64748b');
      },
      onDown(g, x, y) { g.dragging = true; g.lx = x; g.ly = y; },
      onMove(g, x, y, w, h) {
        if (!g.dragging) return;
        g.px = clamp(g.px + (x - g.lx) / w, 0.06, 0.94);
        g.py = clamp(g.py + (y - g.ly) / h, 0.06, 0.94);
        g.lx = x; g.ly = y;
      },
      onUp(g) { g.dragging = false; }
    },

    // ---------- カテゴリE：回避・アクション・ギミック系 ----------
    {
      id: 25, cat: 'E', title: '操作反転弾幕サバイブ', instruction: '最初から操作が逆！避けろ',
      init(g) {
        g.px = 0.5; g.py = 0.6; g.dragging = false;
        g.bullets = []; g.cd = 0.6; g.reversed = true;
      },
      update(g, dt, t, rem) {
        g.cd -= dt;
        if (g.cd <= 0 && rem > 0.8) {
          const side = randInt(0, 3);
          const bx = side === 0 ? 0 : (side === 1 ? 1 : rand(0.1, 0.9));
          const by = side === 2 ? 0 : (side === 3 ? 1 : rand(0.1, 0.9));
          const ang = Math.atan2(g.py - by, g.px - bx) + rand(-0.22, 0.22);
          const spd = rand(0.24, 0.36);
          g.bullets.push({ x: bx, y: by, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd });
          g.cd = rand(0.85, 1.3);
        }
        for (const b of g.bullets) {
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (dist(b.x, b.y, g.px, g.py) < 0.062) return g.fail('反転操作で被弾した！');
        }
      },
      draw(g, ctx, w, h) {
        ctx.fillStyle = 'rgba(225, 29, 72, 0.06)'; ctx.fillRect(0, 0, w, h);
        drawText(ctx, '⚠ 上下左右ずっと反転中', w / 2, 28, 14, '#e11d48');
        for (const b of g.bullets) {
          ctx.beginPath(); ctx.arc(b.x * w, b.y * h, 11, 0, Math.PI * 2);
          ctx.fillStyle = '#e11d48'; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(g.px * w, g.py * h, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#eab308'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        drawText(ctx, 'ドラッグと逆向きに動く！', w / 2, h - 24, 13, '#475569');
      },
      onDown(g, x, y) { g.dragging = true; g.lx = x; g.ly = y; },
      onMove(g, x, y, w, h) {
        if (!g.dragging) return;
        g.px = clamp(g.px - (x - g.lx) / w, 0.06, 0.94);
        g.py = clamp(g.py - (y - g.ly) / h, 0.06, 0.94);
        g.lx = x; g.ly = y;
      },
      onUp(g) { g.dragging = false; }
    },

    {
      id: 26, cat: 'E', title: '罠旗あり高速迷路', instruction: '壁に当たらず本物の旗へ！',
      init(g) {
        const blueGood = Math.random() < 0.5;
        g.targetColor = blueGood ? 'blue' : 'red';
        setInstruction(blueGood ? '「青い旗」が本物！壁NG' : '「赤い旗」が本物！壁NG');
        g.px = 55; g.py = 385; g.dragging = false;
        const topGoal = Math.random() < 0.5;
        g.flags = [
          { x: 315, y: 80, col: topGoal ? g.targetColor : (blueGood ? 'red' : 'blue'), ok: topGoal },
          { x: 315, y: 245, col: !topGoal ? g.targetColor : (blueGood ? 'red' : 'blue'), ok: !topGoal }
        ];
        g.walls = [
          { x: 118, y: 120, w: 20, h: 340 },
          { x: 222, y: 0, w: 20, h: 320 }
        ];
      },
      draw(g, ctx, w, h) {
        const sx = w / 380, sy = h / 460;
        for (const wl of g.walls) {
          drawRoundRect(ctx, wl.x * sx, wl.y * sy, wl.w * sx, wl.h * sy, 6, '#334155');
        }
        for (const f of g.flags) {
          drawFlag(ctx, f.x * sx, f.y * sy, f.col === 'blue' ? '#2563eb' : '#ef4444', 36);
        }
        ctx.beginPath(); ctx.arc(g.px * sx, g.py * sy, 15, 0, Math.PI * 2);
        ctx.fillStyle = '#0891b2'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        if (!g.dragging) drawText(ctx, '青い丸をドラッグして旗へ（壁に当たるとアウト！）', w / 2, h - 22, 12, '#64748b');
      },
      onDown(g, x, y, w, h) {
        const sx = w / 380, sy = h / 460;
        if (dist(x, y, g.px * sx, g.py * sy) < 46) g.dragging = true;
      },
      onMove(g, x, y, w, h) {
        if (!g.dragging) return;
        const nx = clamp(x / (w / 380), 18, 362);
        const ny = clamp(y / (h / 460), 18, 442);
        const hitWall = g.walls.some(wl => nx + 12 > wl.x && nx - 12 < wl.x + wl.w && ny + 12 > wl.y && ny - 12 < wl.y + wl.h);
        if (hitWall) return g.fail('壁にぶつかってしまった！');
        g.px = nx; g.py = ny;
        for (const f of g.flags) {
          if (dist(g.px, g.py, f.x, f.y) < 30) {
            if (f.ok) return g.win();
            return g.fail('罠の旗に突っ込んでしまった！');
          }
        }
      },
      onUp(g) { g.dragging = false; }
    },

    {
      id: 27, cat: 'E', title: 'フラッピー回避', instruction: 'タップで10秒飛び続けろ！',
      init(g) {
        g.y = 220; g.vy = 0;
        g.pipes = [
          { x: 400, gapY: rand(140, 310), gapH: 168 },
          { x: 615, gapY: rand(140, 310), gapH: 168 },
          { x: 830, gapY: rand(140, 310), gapH: 168 },
          { x: 1045, gapY: rand(140, 310), gapH: 168 }
        ];
      },
      update(g, dt) {
        g.vy += 510 * dt;
        g.y += g.vy * dt;
        if (g.y < 14 || g.y > 446) return g.fail('上下の壁に激突した！');
        for (const p of g.pipes) {
          p.x -= 110 * dt;
          if (Math.abs(p.x - 90) < 20) {
            if (g.y < p.gapY - p.gapH / 2 + 6 || g.y > p.gapY + p.gapH / 2 - 6) {
              return g.fail('パイプに激突した！');
            }
          }
        }
      },
      draw(g, ctx, w, h) {
        const sx = w / 380, sy = h / 460;
        for (const p of g.pipes) {
          const px = p.x * sx;
          drawRoundRect(ctx, px - 20, 0, 40, (p.gapY - p.gapH / 2) * sy, 6, '#16a34a');
          drawRoundRect(ctx, px - 20, (p.gapY + p.gapH / 2) * sy, 40, h, 6, '#16a34a');
        }
        drawText(ctx, '🐦', 90 * sx, g.y * sy, 32);
      },
      onDown(g) { g.vy = -225; AudioSys.tap(); }
    },

    {
      id: 28, cat: 'E', title: '寸止めレーザーダッシュ', instruction: '押して進め！離して止まれ',
      init(g) {
        g.px = 30; g.vx = 0; g.holding = false;
        g.lasers = [
          { x: 120, cyc: rand(1.6, 2.2), off: rand(0, 1.5) },
          { x: 205, cyc: rand(1.5, 2.1), off: rand(0, 1.5) },
          { x: 290, cyc: rand(1.4, 2.0), off: rand(0, 1.5) }
        ];
      },
      update(g, dt, t) {
        g.vx = g.holding ? 145 : g.vx * Math.pow(0.001, dt);
        g.px += g.vx * dt;
        if (g.px >= 345) return g.win();
        for (const l of g.lasers) {
          const ph = ((t + l.off) % l.cyc) / l.cyc;
          l.active = ph > 0.55;
          l.warn = ph > 0.35 && ph <= 0.55;
          if (l.active && Math.abs(g.px - l.x) < 15) return g.fail('レーザーに焼かれた！');
        }
      },
      draw(g, ctx, w, h) {
        const sx = w / 380, sy = h / 460;
        drawRoundRect(ctx, 340 * sx, 40, 24, h - 160, 8, 'rgba(22, 163, 74, 0.2)', '#16a34a', 2);
        for (const l of g.lasers) {
          const lx = l.x * sx;
          drawRoundRect(ctx, lx - 10, 20, 20, 18, 4, '#334155');
          if (l.warn) {
            ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(lx, 38); ctx.lineTo(lx, h - 120); ctx.stroke();
          } else if (l.active) {
            ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 14;
            ctx.beginPath(); ctx.moveTo(lx, 38); ctx.lineTo(lx, h - 120); ctx.stroke();
          }
        }
        drawText(ctx, '🏃', g.px * sx, 220 * sy, 32);
        g.btn = { x: w * 0.18, y: h - 100, w: w * 0.64, h: 74 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 18, g.holding ? '#0891b2' : '#0f172a', '#0891b2', 2);
        drawText(ctx, g.holding ? 'ダッシュ中！' : '長押しでダッシュ', w / 2, g.btn.y + 37, 17, '#fff');
      },
      onDown(g, x, y) { if (g.btn && pointInRect(x, y, g.btn)) { g.holding = true; AudioSys.tap(); } },
      onUp(g) { g.holding = false; }
    },

    {
      id: 29, cat: 'E', title: 'ミサイル同士討ち誘導', instruction: '2発をぶつけて壊せ！',
      init(g) {
        g.px = 0.5; g.py = 0.5; g.dragging = false;
        const corners = shuffle([[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]);
        g.missiles = [
          { x: corners[0][0], y: corners[0][1], ang: 0 },
          { x: corners[1][0], y: corners[1][1], ang: Math.PI }
        ];
      },
      update(g, dt) {
        for (const m of g.missiles) {
          const target = Math.atan2(g.py - m.y, g.px - m.x);
          let diff = target - m.ang;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          m.ang += clamp(diff, -2.5 * dt, 2.5 * dt);
          m.x += Math.cos(m.ang) * 0.34 * dt;
          m.y += Math.sin(m.ang) * 0.34 * dt;
          if (dist(m.x, m.y, g.px, g.py) < 0.065) return g.fail('ミサイルに直撃した！');
        }
        if (dist(g.missiles[0].x, g.missiles[0].y, g.missiles[1].x, g.missiles[1].y) < 0.075) {
          return g.win('見事な空中衝突！');
        }
      },
      draw(g, ctx, w, h) {
        for (const m of g.missiles) {
          ctx.save(); ctx.translate(m.x * w, m.y * h); ctx.rotate(m.ang);
          drawRoundRect(ctx, -14, -7, 28, 14, 5, '#ef4444', '#0f172a', 1.5);
          ctx.restore();
        }
        ctx.beginPath(); ctx.arc(g.px * w, g.py * h, 16, 0, Math.PI * 2);
        ctx.fillStyle = '#0891b2'; ctx.fill(); ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
        drawText(ctx, '引きつけて交差させろ！', w / 2, h - 24, 14, '#64748b');
      },
      onDown(g, x, y, w, h) { g.dragging = true; g.px = x / w; g.py = y / h; },
      onMove(g, x, y, w, h) { if (g.dragging) { g.px = clamp(x / w, 0.06, 0.94); g.py = clamp(y / h, 0.06, 0.94); } },
      onUp(g) { g.dragging = false; }
    },

    {
      id: 30, cat: 'E', title: 'フェイントだるまさん', instruction: '見られたら止まれ！',
      init(g) {
        g.prog = 0; g.holding = false;
        g.oniState = 'back'; g.timer = rand(1.1, 1.7); g.grace = 0;
      },
      update(g, dt) {
        if (g.holding) {
          g.prog += 0.22 * dt;
          if (g.prog >= 1) return g.win();
        }
        g.timer -= dt;
        if (g.grace > 0) g.grace -= dt;
        if (g.oniState === 'watch' && g.grace <= 0 && g.holding) {
          return g.fail('鬼に見られているのに動いた！');
        }
        if (g.timer <= 0) {
          if (g.oniState === 'back') {
            g.oniState = Math.random() < 0.35 ? 'feint' : 'warn';
            g.timer = 0.45; AudioSys.warn();
          } else if (g.oniState === 'feint') {
            g.oniState = 'back'; g.timer = rand(0.9, 1.5);
          } else if (g.oniState === 'warn') {
            g.oniState = 'watch'; g.timer = rand(1.0, 1.5); g.grace = 0.2;
          } else {
            g.oniState = 'back'; g.timer = rand(1.0, 1.6);
          }
        }
      },
      draw(g, ctx, w, h) {
        const oniEmoji = g.oniState === 'watch' ? '👹' : (g.oniState === 'feint' ? '💨' : (g.oniState === 'warn' ? '👀' : '👤'));
        drawText(ctx, oniEmoji, w / 2, 85, 64);
        const stTxt = g.oniState === 'watch' ? 'STOP!! 見ている！' : (g.oniState === 'warn' ? '振り向くぞ…！' : '今だ！進め！');
        drawText(ctx, stTxt, w / 2, 145, 20, g.oniState === 'watch' ? '#e11d48' : '#16a34a');

        drawRoundRect(ctx, 30, h * 0.52, w - 60, 16, 8, '#e2e8f0');
        drawRoundRect(ctx, 30, h * 0.52, (w - 60) * g.prog, 16, 8, '#0891b2');
        drawText(ctx, '🏃', 30 + (w - 60) * g.prog, h * 0.52 - 22, 28);
        drawText(ctx, '🏁', w - 30, h * 0.52 - 22, 28);

        g.btn = { x: w * 0.18, y: h - 105, w: w * 0.64, h: 78 };
        drawRoundRect(ctx, g.btn.x, g.btn.y, g.btn.w, g.btn.h, 18, g.holding ? '#0891b2' : '#0f172a', '#0891b2', 2);
        drawText(ctx, g.holding ? '前進中…' : '長押しで進む', w / 2, g.btn.y + 39, 18, '#fff');
      },
      onDown(g, x, y) { if (g.btn && pointInRect(x, y, g.btn)) { g.holding = true; AudioSys.tap(); } },
      onUp(g) { g.holding = false; }
    }
  ];

  const CATS = [
    { id: 'ALL', label: 'すべて(30)' },
    { id: 'A', label: 'A:認知' },
    { id: 'B', label: 'B:並行' },
    { id: 'C', label: 'C:加減' },
    { id: 'D', label: 'D:記憶' },
    { id: 'E', label: 'E:回避' },
  ];
  let stats = { bestStage: 0, clears: 0 };
  try {
    const saved = localStorage.getItem('ten_sec_chaos_stats');
    if (saved) stats = { ...stats, ...JSON.parse(saved) };
  } catch {
    // Ignore unavailable or malformed browser storage, as the game can run without it.
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Earth Test requires a 2D canvas context.');
  const state = {
    mode: 'run',
    runQueue: [],
    stageIdx: 0,
    activeGame: null,
    gState: null,
    rafId: null,
    lastTime: 0,
    lastUiTime: 0,
    finished: false,
  };
  let setInstruction = (instruction) => emit({ instruction });

  function setScreen(screen) {
    emit({ screen });
  }

  function openIntro() {
    AudioSys.init();
    AudioSys.tap();
    setScreen('intro');
  }

  function saveStats() {
    try {
      localStorage.setItem('ten_sec_chaos_stats', JSON.stringify(stats));
    } catch {
      // Statistics remain available for the current session if storage is unavailable.
    }
    emit({ stats: { ...stats } });
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cancelLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function startRun() {
    AudioSys.init();
    state.mode = 'run';
    state.runQueue = shuffle(GAMES).slice(0, 8);
    state.stageIdx = 0;
    launchStage(state.runQueue[0]);
  }

  function startPractice(game) {
    AudioSys.init();
    state.mode = 'practice';
    state.stageIdx = 0;
    launchStage(game);
  }

  function launchStage(game) {
    cancelLoop();
    state.activeGame = game;
    state.finished = false;
    setInstruction(game.instruction);
    emit({
      screen: 'game',
      stageLabel: state.mode === 'run' ? `TEST ${state.stageIdx + 1} / 8` : 'PRACTICE',
      gameTitle: `No.${String(game.id).padStart(2, '0')} ${game.title}`,
      instruction: game.instruction,
      showTimer: !game.hideTimer,
      timerPercent: 100,
      stepIndex: state.stageIdx,
      overlay: null,
    });

    const gState = {
      elapsed: 0,
      duration: game.duration || 10,
      win: (message) => finishStage(true, message),
      fail: (message) => finishStage(false, message),
    };
    state.gState = gState;
    game.init(gState);

    const loop = (now) => {
      if (state.finished) return;
      const dt = Math.min((now - state.lastTime) / 1000, 0.05);
      state.lastTime = now;
      gState.elapsed += dt;
      const remaining = Math.max(0, gState.duration - gState.elapsed);

      if (!game.hideTimer && now - state.lastUiTime >= 100) {
        state.lastUiTime = now;
        emit({ timerPercent: (remaining / gState.duration) * 100 });
      }
      if (game.update) game.update(gState, dt, gState.elapsed, remaining);
      if (state.finished) return;

      if (!game.noTimeout && remaining <= 0) {
        if ([9, 11, 17, 24, 25, 27].includes(game.id)) {
          return finishStage(true, '10秒間耐えきった！');
        }
        return finishStage(false, '時間切れ！');
      }

      const rect = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      game.draw(gState, ctx, rect.width, rect.height);
      state.rafId = requestAnimationFrame(loop);
    };

    state.rafId = requestAnimationFrame(() => {
      resizeCanvas();
      state.lastTime = performance.now();
      state.lastUiTime = state.lastTime;
      state.rafId = requestAnimationFrame(loop);
    });
  }

  function createButton(label, variant, onClick) {
    return { label, variant, onClick };
  }

  function finishStage(isWin, message = '') {
    if (state.finished) return;
    state.finished = true;
    cancelLoop();

    const overlay = {
      emoji: isWin ? '🛸' : '🚨',
      title: '',
      description: message,
      certificate: false,
      hideDescription: false,
      buttons: [],
    };
    const returnToTitle = () => setScreen('title');
    const returnToPractice = () => setScreen('practice');
    const retryRun = () => startRun();
    const retryPractice = () => launchStage(state.activeGame);

    if (isWin && state.mode === 'run') {
      const cleared = state.stageIdx + 1;
      if (cleared > stats.bestStage) {
        stats.bestStage = cleared;
        saveStats();
      }
      if (cleared >= 8) {
        stats.clears++;
        saveStats();
        overlay.emoji = '🏅';
        overlay.title = '地球人代表 認定！';
        overlay.hideDescription = true;
        overlay.certificate = true;
        overlay.buttons.push(
          createButton('🐦 認定証をコピーしてXで自慢', 'primary', () => copyShare(8, true)),
          createButton('🔄 もう1回検査を受ける', 'secondary', retryRun),
          createButton('🏠 タイトルへ', 'secondary', returnToTitle),
        );
      } else {
        const lines = [
          '「ふむ、なかなか優秀なサンプルだ！」',
          '「おっ、データに問題なし！次も頼むぞ」',
          '「地球人の脳、思ったより高性能だな…」',
          '「よし、半分超えたぞ！そのまま続けろ！」',
        ];
        overlay.title = `TEST ${cleared} 合格！`;
        overlay.description = `${message ? `${message} — ` : ''}${pick(lines)}（残り${8 - cleared}問）`;
        overlay.buttons.push(createButton(`▶ TEST ${cleared + 1} へ`, 'primary', () => {
          state.stageIdx++;
          launchStage(state.runQueue[state.stageIdx]);
        }));
      }
    } else if (isWin) {
      overlay.emoji = '🎉';
      overlay.title = 'PRACTICE CLEAR!';
      overlay.description = message || state.activeGame.title;
      overlay.buttons.push(
        createButton('🔄 もう1回練習', 'primary', retryPractice),
        createButton('📋 一覧へ戻る', 'secondary', returnToPractice),
      );
    } else if (state.mode === 'run') {
      const reached = state.stageIdx;
      overlay.title = 'ERROR! データ初期化';
      overlay.description = `【TEST ${state.stageIdx + 1}：${state.activeGame.title}】${message} — 👽「あああ！検査データに不整合が！また最初からだ…！」`;
      overlay.buttons.push(
        createButton('🔄 TEST 1 からやり直す', 'danger', retryRun),
        createButton('🐦 結果をコピーしてXに投稿', 'secondary', () => copyShare(reached, false)),
        createButton('🏠 タイトルへ', 'secondary', returnToTitle),
      );
    } else {
      overlay.title = 'FAILED…';
      overlay.buttons.push(
        createButton('🔄 リトライ', 'danger', retryPractice),
        createButton('📋 一覧へ戻る', 'secondary', returnToPractice),
      );
    }

    if (isWin) AudioSys.win();
    else AudioSys.fail();
    emit({ overlay });
  }

  function copyShare(cleared, allClear) {
    const text = allClear
      ? '『地球人適性検査 ― EARTH TEST ―』全8問合格！銀河系公認・地球人代表に認定されました🏅 #EARTH_TEST #地球人適性検査'
      : `『地球人適性検査 ― EARTH TEST ―』TEST ${cleared + 1}「${state.activeGame.title}」でERROR！検査データ初期化された…👽 #EARTH_TEST #地球人適性検査`;

    const showToast = (copied) => emit({ toast: copied ? 'コピーしました' : 'コピーに失敗しました' });
    const fallbackCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        showToast(document.execCommand('copy'));
      } catch {
        showToast(false);
      } finally {
        textarea.remove();
      }
    };

    if (!navigator.clipboard?.writeText) {
      fallbackCopy();
      return;
    }
    navigator.clipboard.writeText(text)
      .then(() => showToast(true))
      .catch(fallbackCopy);
  }

  function getPosition(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height };
  }

  function pointerDown(event) {
    event.preventDefault();
    if (state.finished || !state.activeGame) return;
    const point = getPosition(event);
    state.activeGame.onDown?.(state.gState, point.x, point.y, point.w, point.h, event.pointerId);
  }

  function pointerMove(event) {
    if (state.finished || !state.activeGame) return;
    const point = getPosition(event);
    state.activeGame.onMove?.(state.gState, point.x, point.y, point.w, point.h, event.pointerId);
  }

  function pointerUp(event) {
    if (state.finished || !state.activeGame) return;
    const point = getPosition(event);
    state.activeGame.onUp?.(state.gState, point.x, point.y, event.pointerId);
  }

  function toggleMute() {
    AudioSys.muted = !AudioSys.muted;
    emit({ muted: AudioSys.muted });
  }

  function initialize() {
    emit({ screen: 'title', stats: { ...stats }, muted: AudioSys.muted });
  }

  return {
    initialize,
    resizeCanvas,
    startRun,
    startPractice,
    openIntro,
    openPractice: () => setScreen('practice'),
    setScreen,
    pointerDown,
    pointerMove,
    pointerUp,
    toggleMute,
    getGames: () => GAMES,
    getCategories: () => CATS,
    destroy: cancelLoop,
  };
}
