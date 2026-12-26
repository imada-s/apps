import { openXPost } from '../../utils/xShare';

export function createFlappyEngine(gameFrame, canvas, onStateChange) {
  const publish = (update) => onStateChange(update);
// Logical portrait coordinates (9:16)
      let WORLD_W = 360;
      const WORLD_H = 640;
      const GROUND_H = 62;
      const GROUND_Y = WORLD_H - GROUND_H;
      const CEIL_Y = 14;
      const BIRD_X_RATIO = 96 / 360;
      const BIRD_VISUAL_R = 16;
      const BIRD_HIT_R = 10.5; // Fair smaller hitbox

      const GRAVITY = 1480;
      const JUMP_VY = -445;
      const MAX_FALL_VY = 680;
      const PIPE_W = 58;
      const CAP_H = 22;
      const CAP_OVER = 5;

      const STORAGE_KEY = "genkai_flappy_best_v1";
      const MUTE_KEY = "genkai_flappy_mute_v1";
      const SAVE_KEY = "genkai_flappy_gacha_v1";
      const COST_1 = 20;
      const COST_5 = 100;

      // 20 playable bird skins (all fair, identical hitbox)
      const SKINS = [
        // N (8)
        { id: "classic", name: "しろどり", rar: "N", body: "#fffef9", belly: "#ffefc2", wing: "#ffd65c", beak: "#ff8b2c", tail: "#ffe596", cheek: "rgba(255,115,130,0.45)", acc: "none" },
        { id: "sakura", name: "さくらピー", rar: "N", body: "#ffe5ec", belly: "#ffffff", wing: "#ff8fab", beak: "#ff9f43", tail: "#ffb3c6", cheek: "rgba(255,92,138,0.5)", acc: "petal" },
        { id: "sky", name: "そらまめ", rar: "N", body: "#d8f3ff", belly: "#ffffff", wing: "#56cfe1", beak: "#ff9f1c", tail: "#80edff", cheek: "rgba(255,120,140,0.4)", acc: "none" },
        { id: "mint", name: "ミントッチ", rar: "N", body: "#d8f8ec", belly: "#ffffff", wing: "#34d399", beak: "#fb923c", tail: "#6ee7b7", cheek: "rgba(255,130,150,0.4)", acc: "leaf" },
        { id: "lemon", name: "レモンちゅん", rar: "N", body: "#fff5b8", belly: "#fffef0", wing: "#facc15", beak: "#f97316", tail: "#fde047", cheek: "rgba(255,120,100,0.4)", acc: "leaf" },
        { id: "choco", name: "チョコまる", rar: "N", body: "#9c6644", belly: "#f5ebe0", wing: "#7f5539", beak: "#ffbe0b", tail: "#b08968", cheek: "rgba(255,130,130,0.42)", acc: "none" },
        { id: "lavender", name: "すみれっこ", rar: "N", body: "#ede9fe", belly: "#ffffff", wing: "#a78bfa", beak: "#fb923c", tail: "#c4b5fd", cheek: "rgba(244,114,182,0.42)", acc: "ribbon" },
        { id: "tangerine", name: "みかんぼう", rar: "N", body: "#ffedd5", belly: "#ffffff", wing: "#fb923c", beak: "#ea580c", tail: "#fdba74", cheek: "rgba(239,68,68,0.35)", acc: "leaf" },
        // R (6)
        { id: "penguin", name: "ペンギンくん", rar: "R", body: "#1e293b", belly: "#f8fafc", wing: "#334155", beak: "#f59e0b", tail: "#0f172a", cheek: "rgba(251,113,133,0.5)", acc: "none", darkEyeBg: true },
        { id: "chick", name: "ヒヨコ王子", rar: "R", body: "#ffe066", belly: "#fff9db", wing: "#fcc419", beak: "#ff922b", tail: "#ffd43b", cheek: "rgba(255,107,107,0.48)", acc: "crown_red" },
        { id: "ninja", name: "しのびどり", rar: "R", body: "#334155", belly: "#475569", wing: "#1e293b", beak: "#fbbf24", tail: "#1e293b", cheek: "rgba(244,63,94,0.0)", acc: "headband" },
        { id: "magician", name: "マジシャン", rar: "R", body: "#f8fafc", belly: "#e2e8f0", wing: "#334155", beak: "#f59e0b", tail: "#475569", cheek: "rgba(244,114,182,0.4)", acc: "tophat" },
        { id: "strawberry", name: "いちご姫", rar: "R", body: "#ff4d6d", belly: "#ffccd5", wing: "#ff758f", beak: "#ffbe0b", tail: "#c9184a", cheek: "rgba(255,255,255,0.4)", acc: "strawberry" },
        { id: "robot", name: "メカピー", rar: "R", body: "#cbd5e1", belly: "#f1f5f9", wing: "#64748b", beak: "#38bdf8", tail: "#94a3b8", cheek: "rgba(56,189,248,0.45)", acc: "antenna" },
        // SR (4)
        { id: "angel", name: "てんしどり", rar: "SR", body: "#ffffff", belly: "#f0f9ff", wing: "#e0f2fe", beak: "#fbbf24", tail: "#e0f2fe", cheek: "rgba(253,164,175,0.5)", acc: "halo" },
        { id: "devil", name: "こあくま", rar: "SR", body: "#5b21b6", belly: "#a78bfa", wing: "#312e81", beak: "#fb7185", tail: "#4c1d95", cheek: "rgba(244,114,182,0.45)", acc: "horns" },
        { id: "shiba", name: "しばまる", rar: "SR", body: "#e09f5a", belly: "#fff8eb", wing: "#c9823c", beak: "#2b2d42", tail: "#f5d0a9", cheek: "rgba(255,115,130,0.45)", acc: "shiba" },
        { id: "astronaut", name: "うちゅうどり", rar: "SR", body: "#f8fafc", belly: "#e2e8f0", wing: "#94a3b8", beak: "#fb923c", tail: "#cbd5e1", cheek: "rgba(56,189,248,0.35)", acc: "helmet" },
        // UR (2)
        { id: "golden", name: "ごーるでん", rar: "UR", body: "#ffd43b", belly: "#fff9db", wing: "#f59e0b", beak: "#ff6b6b", tail: "#fab005", cheek: "rgba(255,255,255,0.55)", acc: "crown_gold" },
        { id: "rainbow", name: "げんかい虹", rar: "UR", body: "#ffffff", belly: "#fdf4ff", wing: "#a855f7", beak: "#fb7185", tail: "#38bdf8", cheek: "rgba(250,204,21,0.55)", acc: "rainbow" }
      ];

      const RARITY_POOL = [
        { rar: "N", weight: 56 },
        { rar: "R", weight: 27 },
        { rar: "SR", weight: 13 },
        { rar: "UR", weight: 4 }
      ];

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Flappy requires a 2D canvas context.");

      // State
      let state = "title"; // "title" | "playing" | "dying" | "gameover"
      let score = 0;
      let bestScore = loadBest();
      let isNewBest = false;
      let muted = loadMute();
      let gachaData = loadGachaData();
      let isPulling = false;
      let gachaOpen = false;
      let lastZoneKey = "warmup";

      let viewW = 360;
      let viewH = 640;
      let dpr = 1;
      let worldScale = 1;
      let offsetX = 0;
      let offsetY = 0;

      let bird = {
        x: WORLD_W * BIRD_X_RATIO,
        y: WORLD_H * 0.44,
        vy: 0,
        rot: 0,
        wingPhase: 0,
        flapTimer: 0,
        expr: "normal" // normal | flap | boost | dead
      };

      let pipes = [];
      let particles = [];
      let floatTexts = [];
      let speedLines = [];
      let clouds = [
        { x: 40, y: 92, s: 1.0, v: 12 },
        { x: 220, y: 158, s: 0.78, v: 9 },
        { x: 310, y: 68, s: 0.65, v: 14 },
        { x: 145, y: 270, s: 0.9, v: 7 }
      ];

      let worldTime = 0;
      let groundScroll = 0;
      let hitstopTimer = 0;
      let dyingTimer = 0;
      let shakeTime = 0;
      let shakeMag = 0;
      let boostTimer = 0;
      let flashAlpha = 0;
      let bannerText = "";
      let bannerTimer = 0;
      let bannerColor = "#2596ff";

      let prevGapY = WORLD_H * 0.44;
      let spawnAccumulator = 0;
      let nextSpawnDist = 230;
      let firstPipeGuide = true;
      let deathReason = "pipe"; // ceil | ground | pipe | moving | slide | boost

      let rafId = null;
      let lastTs = 0;
      let scorePopTimer = null;
      let pullTimer = null;

      // Audio engine (Web Audio API)
      let audioCtx = null;

      function ensureAudio() {
        if (muted) return null;
        if (!audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            try {
              audioCtx = new AC();
            } catch (e) {
              return null;
            }
          }
        }
        if (audioCtx && audioCtx.state === "suspended") {
          audioCtx.resume().catch(function () {});
        }
        return audioCtx;
      }

      function playTone(type, freqStart, freqEnd, duration, gainPeak, delay) {
        const ac = ensureAudio();
        if (!ac || muted) return;
        const now = ac.currentTime + (delay || 0);
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }

      function playFlapSound() {
        playTone("triangle", 250, 520, 0.09, 0.14);
        playTone("sine", 360, 620, 0.07, 0.06, 0.01);
      }

      function playScoreSound(s) {
        const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
        const octaveBoost = Math.min(Math.floor(s / 12), 2);
        const base = scale[s % scale.length] * (1 + octaveBoost * 0.18);
        playTone("sine", base, base * 1.02, 0.11, 0.13);
        playTone("triangle", base * 1.5, base * 1.5, 0.14, 0.07, 0.045);
      }

      function playSlideWarnSound() {
        playTone("square", 660, 740, 0.06, 0.045);
      }

      function playZoneUpSound() {
        playTone("triangle", 523.25, 523.25, 0.1, 0.11, 0);
        playTone("triangle", 659.25, 659.25, 0.1, 0.11, 0.07);
        playTone("triangle", 783.99, 783.99, 0.16, 0.12, 0.14);
      }

      function playHitSound() {
        const ac = ensureAudio();
        if (!ac || muted) return;
        const now = ac.currentTime;

        // Low thump
        playTone("sawtooth", 160, 48, 0.22, 0.22);

        // Short impact noise
        try {
          const bufLen = Math.floor(ac.sampleRate * 0.14);
          const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
          const data = buf.getChannelData(0);
          for (let i = 0; i < bufLen; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
          }
          const noise = ac.createBufferSource();
          noise.buffer = buf;
          const filter = ac.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(1400, now);
          const gain = ac.createGain();
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          noise.connect(filter);
          filter.connect(gain);
          gain.connect(ac.destination);
          noise.start(now);
        } catch (e) {}
      }

      function playNewBestSound() {
        playTone("triangle", 587.33, 587.33, 0.12, 0.12, 0.05);
        playTone("triangle", 783.99, 783.99, 0.12, 0.12, 0.14);
        playTone("triangle", 987.77, 987.77, 0.22, 0.13, 0.23);
      }

      function playGachaPullSound(maxRar) {
        playTone("sine", 392, 523, 0.09, 0.11, 0);
        playTone("sine", 523, 659, 0.09, 0.11, 0.08);
        if (maxRar === "UR") {
          playTone("triangle", 784, 784, 0.14, 0.14, 0.16);
          playTone("triangle", 1046.5, 1046.5, 0.18, 0.15, 0.25);
          playTone("sine", 1318.5, 1318.5, 0.3, 0.16, 0.34);
        } else if (maxRar === "SR") {
          playTone("triangle", 659.25, 659.25, 0.14, 0.13, 0.16);
          playTone("triangle", 880, 880, 0.22, 0.14, 0.25);
        } else if (maxRar === "R") {
          playTone("triangle", 659.25, 783.99, 0.16, 0.12, 0.16);
        } else {
          playTone("sine", 587.33, 587.33, 0.13, 0.1, 0.16);
        }
      }

      function playEquipSound() {
        playTone("sine", 520, 760, 0.07, 0.1);
      }

      // Persistence
      function loadBest() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          const n = parseInt(raw, 10);
          return Number.isFinite(n) && n >= 0 ? n : 0;
        } catch (e) {
          return 0;
        }
      }

      function saveBest(val) {
        try {
          localStorage.setItem(STORAGE_KEY, String(val));
        } catch (e) {}
      }

      function loadMute() {
        try {
          return localStorage.getItem(MUTE_KEY) === "1";
        } catch (e) {
          return false;
        }
      }

      function saveMute(val) {
        try {
          localStorage.setItem(MUTE_KEY, val ? "1" : "0");
        } catch (e) {}
      }

      function loadGachaData() {
        const def = { points: 0, owned: { classic: 1 }, equipped: "classic" };
        try {
          const raw = localStorage.getItem(SAVE_KEY);
          if (!raw) return def;
          const parsed = JSON.parse(raw);
          const pts = Number.isFinite(parsed.points) && parsed.points >= 0 ? Math.floor(parsed.points) : 0;
          const owned = (parsed.owned && typeof parsed.owned === "object") ? parsed.owned : { classic: 1 };
          if (!owned.classic || owned.classic < 1) owned.classic = 1;
          const validEq = SKINS.some(function (sk) { return sk.id === parsed.equipped && owned[sk.id] > 0; });
          return {
            points: pts,
            owned: owned,
            equipped: validEq ? parsed.equipped : "classic"
          };
        } catch (e) {
          return def;
        }
      }

      function saveGachaData() {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(gachaData));
        } catch (e) {}
      }

      function getSkinById(id) {
        for (let i = 0; i < SKINS.length; i++) {
          if (SKINS[i].id === id) return SKINS[i];
        }
        return SKINS[0];
      }

      function countOwnedSkins() {
        let c = 0;
        for (let i = 0; i < SKINS.length; i++) {
          if ((gachaData.owned[SKINS[i].id] || 0) > 0) c++;
        }
        return c;
      }

      function syncGachaHUD() {
        publish({ points: gachaData.points, owned: { ...gachaData.owned }, equipped: gachaData.equipped, skinCount: countOwnedSkins(), isPulling: isPulling });
      }

      function syncMuteIcon() { publish({ muted: muted }); }
      function showToast(msg) { publish({ toast: msg }); }

      // Difficulty phase curve
      function getPhaseConfig(s) {
        if (s < 5) {
          // Initial (0-4): Warm up
          const t = s / 4;
          return {
            key: "warmup",
            label: "WARM UP",
            pillClass: "",
            speed: 165 + t * 13,
            gap: 176 - t * 10,
            spawnDist: 236 - t * 6,
            maxDeltaY: 118,
            moveChance: 0,
            slideChance: 0,
            boostOnPass: false,
            pipePalette: { body: "#34d399", light: "#8af0c9", dark: "#129e6d" }
          };
        } else if (s < 15) {
          // Mid (5-14): Speed rises + moving pipes
          const t = (s - 5) / 9;
          return {
            key: "step",
            label: "STEP UP",
            pillClass: "zone-step",
            speed: 186 + t * 28,
            gap: 158 - t * 16,
            spawnDist: 224 - t * 12,
            maxDeltaY: 145,
            moveChance: 0.42 + t * 0.2,
            slideChance: 0,
            boostOnPass: false,
            pipePalette: { body: "#38bdf8", light: "#93e0ff", dark: "#0f82c4" }
          };
        } else if (s < 30) {
          // Late (15-29): Steep elevation, boost burst, slide pipes
          const t = (s - 15) / 14;
          return {
            key: "overdrive",
            label: "OVERDRIVE",
            pillClass: "zone-overdrive",
            speed: 222 + t * 30,
            gap: 138 - t * 14,
            spawnDist: 210 - t * 12,
            maxDeltaY: 170,
            moveChance: 0.36,
            slideChance: 0.38 + t * 0.12,
            boostOnPass: true,
            pipePalette: { body: "#ff725c", light: "#ffb2a6", dark: "#cc3e2b" }
          };
        } else {
          // Limit break (30+): Severe but fair
          const t = Math.min((s - 30) / 25, 1);
          return {
            key: "genkai",
            label: "GENKAI",
            pillClass: "zone-genkai",
            speed: 260 + t * 56,
            gap: 120 - t * 12, // floors at 108px
            spawnDist: 196 - t * 10, // floors at 186px
            maxDeltaY: 165,
            moveChance: 0.42,
            slideChance: 0.44,
            boostOnPass: true,
            pipePalette: { body: "#8b5cf6", light: "#c8b2ff", dark: "#5b2fd1" }
          };
        }
      }

      function getCurrentSpeed() {
        const cfg = getPhaseConfig(score);
        let spd = cfg.speed;
        if (boostTimer > 0) {
          const boostFactor = Math.min(1, boostTimer / 0.55);
          spd += 108 * Math.sin(boostFactor * Math.PI * 0.5);
        }
        return spd;
      }

      function updateZoneHUD(announce) {
        const cfg = getPhaseConfig(score);
        publish({ zone: { key: cfg.key, label: cfg.label, pillClass: cfg.pillClass } });
        if (announce && cfg.key !== lastZoneKey) {
          lastZoneKey = cfg.key;
          if (cfg.key === "step") { triggerBanner("STEP UP! 移動パイプ解禁", "#0f82c4"); playZoneUpSound(); }
          else if (cfg.key === "overdrive") { triggerBanner("OVERDRIVE! ブースト開始", "#e04832"); playZoneUpSound(); }
          else if (cfg.key === "genkai") { triggerBanner("LIMIT BREAK! 限界領域", "#a21caf"); playZoneUpSound(); }
        }
      }

      function triggerBanner(text, color) {
        bannerText = text;
        bannerColor = color;
        bannerTimer = 1.65;
      }

      // Death comments
      function getDeathCopy(reason, s) {
        if (s >= 30) {
          const tags = {
            ceil: ["天井激突", "限界領域で天井にキス。もはや芸術。"],
            ground: ["地面ダイブ", "30本超えの重圧に羽が折れた…！"],
            moving: ["移動パイプ", "動きを読んだのに0.05秒ズレた！"],
            slide: ["スライドパイプ", "限界域のフェイントは人間卒業試験。"],
            boost: ["ブースト暴走", "加速に指が追いつかない神速の世界！"],
            pipe: ["パイプ衝突", "ここまで来たのが異常。もう一度いける！"]
          };
          return tags[reason] || tags.pipe;
        }
        if (reason === "ceil") {
          return ["天井激突", s < 5 ? "元気よすぎて天井に突撃！" : "上に逃げすぎて天井バリアに吸収された！"];
        }
        if (reason === "ground") {
          return ["地面落下", s < 5 ? "押すのを一瞬忘れてスッと着地。" : "重力に正直すぎて潔くダイブ！"];
        }
        if (reason === "moving") {
          return ["移動パイプ", "あいつ動いたんだが！？次こそタイミング勝ち！"];
        }
        if (reason === "slide") {
          return ["スライドパイプ", "直前スライドの心理戦に敗北…！"];
        }
        if (reason === "boost") {
          return ["ブースト暴走", "加速の気持ちよさに酔ってる間に激突！"];
        }
        return ["パイプ衝突", s === 0 ? "1本目の壁、厚すぎん？すぐ再戦！" : s < 5 ? "あと数ミリ…！感覚はもう掴めてる！" : "惜しい！このリズムならベスト更新できる！"];
      }

      function buildShareText() {
        const cfg = getPhaseConfig(score);
        let rankTag = "慣らし";
        if (score >= 30) rankTag = "限界領域到達";
        else if (score >= 15) rankTag = "OVERDRIVE";
        else if (score >= 5) rankTag = "STEP UP";

        const [tag] = getDeathCopy(deathReason, score);
        const eqSkin = getSkinById(gachaData.equipped);
        return `【限界フラッピー】\nスコア：${score}本（${rankTag}）\n着せ替え：${eqSkin.name}（${eqSkin.rar}）\n死因：${tag}\nハイスコア：${bestScore}本\n\n30本からが本番。あなたは耐えられる？\n#限界フラッピー #フラッピー`;
      }

      function shareOnX() {
        openXPost(buildShareText(), '/genkai-flappy');
      }

      // Canvas sizing (Retina crisp)
      function resizeCanvas() {
        const rect = gameFrame.getBoundingClientRect();
        viewW = Math.max(1, rect.width); viewH = Math.max(1, rect.height);
        dpr = Math.min(window.devicePixelRatio || 1, 3);
        canvas.width = Math.round(viewW * dpr); canvas.height = Math.round(viewH * dpr);
        const previousWorldW = WORLD_W;
        // Expand the logical playfield on wide screens; keep its portrait width on tall phones.
        WORLD_W = Math.max(360, viewW * WORLD_H / viewH);
        const widthScale = WORLD_W / previousWorldW;
        if (widthScale !== 1) {
          bird.x *= widthScale;
          [clouds, pipes, particles, floatTexts, speedLines].forEach((items) => {
            for (let i = 0; i < items.length; i++) items[i].x *= widthScale;
          });
        }
        const scaleX = viewW / WORLD_W, scaleY = viewH / WORLD_H;
        worldScale = Math.min(scaleX, scaleY);
        offsetX = (viewW - WORLD_W * worldScale) * 0.5;
        offsetY = (viewH - WORLD_H * worldScale) * 0.5;
      }

      // Pipe spawning (fair range guaranteed)
      function spawnPipe() {
        const cfg = getPhaseConfig(score + pipes.length);
        const gap = cfg.gap;
        const safePad = 48;
        const minGapY = CEIL_Y + safePad + gap * 0.5;
        const maxGapY = GROUND_Y - safePad - gap * 0.5;

        const maxShift = cfg.maxDeltaY;
        const low = Math.max(minGapY, prevGapY - maxShift);
        const high = Math.min(maxGapY, prevGapY + maxShift);
        const baseGapY = low + Math.random() * Math.max(1, high - low);

        let type = "normal";
        const r = Math.random();
        if (cfg.slideChance > 0 && r < cfg.slideChance) {
          type = "slide";
        } else if (cfg.moveChance > 0 && r < cfg.slideChance + cfg.moveChance) {
          type = "moving";
        }

        const amp = type === "moving" ? (18 + Math.random() * 14) : 0;
        const slideOffset = type === "slide" ? ((Math.random() < 0.5 ? -1 : 1) * (34 + Math.random() * 14)) : 0;

        // Keep slide target inside safe playable bounds
        let targetGapY = baseGapY + slideOffset;
        if (targetGapY < minGapY) targetGapY = baseGapY + Math.abs(slideOffset);
        if (targetGapY > maxGapY) targetGapY = baseGapY - Math.abs(slideOffset);
        targetGapY = Math.max(minGapY, Math.min(maxGapY, targetGapY));

        const pipe = {
          x: WORLD_W + 30,
          w: PIPE_W,
          gap: gap,
          baseGapY: baseGapY,
          gapY: baseGapY,
          type: type,
          amp: amp,
          freq: 1.45 + Math.random() * 0.7,
          phase: Math.random() * Math.PI * 2,
          slideTargetY: targetGapY,
          slideState: "idle", // idle | warn | moving | done
          slideTimer: 0,
          slideStartY: baseGapY,
          passed: false,
          palette: cfg.pipePalette
        };

        pipes.push(pipe);
        prevGapY = type === "slide" ? targetGapY : baseGapY;
        nextSpawnDist = cfg.spawnDist;
      }

      // Particles & FX
      function spawnFlapParticles() {
        for (let i = 0; i < 4; i++) {
          particles.push({
            kind: "feather",
            x: bird.x - 8 + (Math.random() - 0.5) * 8,
            y: bird.y + 6 + (Math.random() - 0.5) * 6,
            vx: -40 - Math.random() * 65,
            vy: 30 + Math.random() * 75,
            r: 3 + Math.random() * 3,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 8,
            life: 0.35 + Math.random() * 0.2,
            maxLife: 0.55,
            color: i % 2 === 0 ? "#ffffff" : "#ffe9a8"
          });
        }
      }

      function spawnScoreFX(px, py) {
        floatTexts.push({
          x: px,
          y: py,
          vy: -56,
          text: "+1",
          life: 0.58,
          maxLife: 0.58,
          color: score >= 30 ? "#d946ef" : score >= 15 ? "#ff5b6e" : "#18c58f"
        });
        for (let i = 0; i < 7; i++) {
          const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.3;
          particles.push({
            kind: "spark",
            x: px,
            y: py,
            vx: Math.cos(ang) * (55 + Math.random() * 55),
            vy: Math.sin(ang) * (55 + Math.random() * 55),
            r: 2.5 + Math.random() * 2.5,
            rot: ang,
            vr: 0,
            life: 0.34 + Math.random() * 0.14,
            maxLife: 0.48,
            color: i % 2 === 0 ? "#ffdd33" : "#38bdf8"
          });
        }
      }

      function spawnCrashFX() {
        for (let i = 0; i < 16; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 75 + Math.random() * 190;
          const isSpark = i < 9;
          particles.push({
            kind: isSpark ? "spark" : "feather",
            x: bird.x,
            y: bird.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 35,
            r: isSpark ? (3 + Math.random() * 3.5) : (5 + Math.random() * 3.5),
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 14,
            life: 0.5 + Math.random() * 0.35,
            maxLife: 0.85,
            color: isSpark ? (i % 2 === 0 ? "#ff5b6e" : "#ffcf33") : "#ffffff"
          });
        }
      }

      // Game flow
      function resetWorld() {
        score = 0; isNewBest = false; lastZoneKey = "warmup";
        pipes = []; particles = []; floatTexts = []; speedLines = [];
        hitstopTimer = 0; dyingTimer = 0; shakeTime = 0; shakeMag = 0;
        boostTimer = 0; flashAlpha = 0; bannerTimer = 0;
        prevGapY = WORLD_H * 0.44; spawnAccumulator = 0; nextSpawnDist = 210;
        firstPipeGuide = true; deathReason = "pipe";
        bird.x = WORLD_W * BIRD_X_RATIO; bird.y = WORLD_H * 0.44; bird.vy = 0; bird.rot = 0;
        bird.wingPhase = 0; bird.flapTimer = 0; bird.expr = "normal";
        publish({ score: 0, scorePop: false, isNewBest: false, gameOver: null });
        updateZoneHUD(false);
      }
      function startGame() {
        ensureAudio(); resetWorld(); state = "playing"; publish({ screen: state });
        spawnPipe(); pipes[0].x = WORLD_W + 40; spawnAccumulator = 0; doFlap();
      }
      function returnToTitle() {
        state = "title"; gachaOpen = false; resetWorld();
        publish({ screen: state, gachaOpen: false });
      }

      function doFlap() {
        if (state !== "playing") return;
        firstPipeGuide = false;
        bird.vy = JUMP_VY;
        bird.flapTimer = 0.22;
        bird.expr = boostTimer > 0 ? "boost" : "flap";
        playFlapSound();
        spawnFlapParticles();
      }

      function triggerCrash(reason) {
        if (state !== "playing") return;
        deathReason = reason;
        state = "dying";
        hitstopTimer = 0.095;
        dyingTimer = 0.24;
        shakeTime = 0.26;
        shakeMag = 10;
        flashAlpha = 0.48;
        bird.expr = "dead";
        playHitSound();
        spawnCrashFX();
      }

      function showGameOver() {
        state = "gameover";
        if (score > bestScore) { bestScore = score; isNewBest = true; saveBest(bestScore); playNewBestSound(); }
        const gained = Math.max(0, score);
        gachaData.points += gained; saveGachaData(); syncGachaHUD();
        const [deathTag, deathComment] = getDeathCopy(deathReason, score);
        publish({
          screen: state,
          bestScore: bestScore,
          isNewBest: isNewBest,
          gameOver: { score: score, bestScore: bestScore, isNewBest: isNewBest, earnedPoints: gained, deathTag: deathTag, deathComment: deathComment }
        });
      }

      // Collision helpers (circle vs AABB)
      function circleRectHit(cx, cy, cr, rx, ry, rw, rh) {
        const nx = Math.max(rx, Math.min(cx, rx + rw));
        const ny = Math.max(ry, Math.min(cy, ry + rh));
        const dx = cx - nx;
        const dy = cy - ny;
        return (dx * dx + dy * dy) <= cr * cr;
      }

      // Update loop (dt-based)
      function update(dt) {
        worldTime += dt;

        // Ambient clouds
        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          c.x -= c.v * dt * (state === "playing" ? 1.5 : 0.9);
          if (c.x < -80) c.x = WORLD_W + 65;
        }

        if (flashAlpha > 0) {
          flashAlpha = Math.max(0, flashAlpha - dt * 2.4);
        }
        if (shakeTime > 0) {
          shakeTime = Math.max(0, shakeTime - dt);
        }
        if (bannerTimer > 0) {
          bannerTimer = Math.max(0, bannerTimer - dt);
        }

        if (state === "title") {
          groundScroll = (groundScroll + 92 * dt) % 48;
          bird.x = WORLD_W * 0.5;
          bird.y = WORLD_H * 0.45 + Math.sin(worldTime * 3.8) * 11;
          bird.rot = Math.cos(worldTime * 3.8) * 0.12;
          bird.wingPhase += dt * 11;
          return;
        }

        if (state === "dying") {
          if (hitstopTimer > 0) {
            hitstopTimer = Math.max(0, hitstopTimer - dt);
            return;
          }
          dyingTimer -= dt;
          updateParticles(dt);
          bird.vy = Math.min(MAX_FALL_VY, bird.vy + GRAVITY * 0.85 * dt);
          bird.y = Math.min(GROUND_Y - BIRD_VISUAL_R + 4, bird.y + bird.vy * dt);
          bird.rot = Math.min(Math.PI * 0.55, bird.rot + dt * 7);
          if (dyingTimer <= 0) {
            showGameOver();
          }
          return;
        }

        if (state === "gameover") {
          updateParticles(dt);
          return;
        }

        // Playing
        if (boostTimer > 0) {
          boostTimer = Math.max(0, boostTimer - dt);
          if (Math.random() < 0.7) {
            speedLines.push({
              x: WORLD_W + 10,
              y: CEIL_Y + Math.random() * (GROUND_Y - CEIL_Y - 20),
              len: 36 + Math.random() * 54,
              spd: 620 + Math.random() * 240,
              alpha: 0.28 + Math.random() * 0.35
            });
          }
        }
        for (let i = speedLines.length - 1; i >= 0; i--) {
          const sl = speedLines[i];
          sl.x -= sl.spd * dt;
          if (sl.x + sl.len < -10) speedLines.splice(i, 1);
        }

        const curSpeed = getCurrentSpeed();
        groundScroll = (groundScroll + curSpeed * dt) % 48;

        // Bird physics
        bird.vy = Math.min(MAX_FALL_VY, bird.vy + GRAVITY * dt);
        bird.y += bird.vy * dt;

        if (bird.flapTimer > 0) {
          bird.flapTimer = Math.max(0, bird.flapTimer - dt);
          bird.wingPhase += dt * 26;
        } else {
          bird.wingPhase += dt * 9;
          bird.expr = boostTimer > 0 ? "boost" : "normal";
        }

        const targetRot = Math.max(-0.48, Math.min(1.05, bird.vy / 460));
        bird.rot += (targetRot - bird.rot) * Math.min(1, dt * 14);

        // Ceil / ground collision
        if (bird.y - BIRD_HIT_R <= CEIL_Y) {
          bird.y = CEIL_Y + BIRD_HIT_R;
          triggerCrash("ceil");
          return;
        }
        if (bird.y + BIRD_HIT_R >= GROUND_Y) {
          bird.y = GROUND_Y - BIRD_HIT_R;
          triggerCrash("ground");
          return;
        }

        // Spawn pipes by distance traveled
        spawnAccumulator += curSpeed * dt;
        if (spawnAccumulator >= nextSpawnDist) {
          spawnAccumulator -= nextSpawnDist;
          spawnPipe();
        }

        // Update pipes & check collision / scoring
        for (let i = pipes.length - 1; i >= 0; i--) {
          const p = pipes[i];
          p.x -= curSpeed * dt;

          // Moving pipe
          if (p.type === "moving") {
            p.phase += p.freq * dt;
            const rawY = p.baseGapY + Math.sin(p.phase) * p.amp;
            const minY = CEIL_Y + 40 + p.gap * 0.5;
            const maxY = GROUND_Y - 40 - p.gap * 0.5;
            p.gapY = Math.max(minY, Math.min(maxY, rawY));
          }

          // Slide pipe (fair warning telegraph -> smooth shift)
          if (p.type === "slide") {
            const distAhead = p.x - bird.x;
            if (p.slideState === "idle" && distAhead < 175) {
              p.slideState = "warn";
              p.slideTimer = 0.22;
              playSlideWarnSound();
            } else if (p.slideState === "warn") {
              p.slideTimer -= dt;
              if (p.slideTimer <= 0) {
                p.slideState = "moving";
                p.slideTimer = 0;
                p.slideStartY = p.gapY;
              }
            } else if (p.slideState === "moving") {
              p.slideTimer += dt / 0.34;
              const k = Math.min(1, p.slideTimer);
              const eased = 1 - Math.pow(1 - k, 3);
              p.gapY = p.slideStartY + (p.slideTargetY - p.slideStartY) * eased;
              if (k >= 1) p.slideState = "done";
            }
          }

          // Pass check
          if (!p.passed && p.x + p.w * 0.5 < bird.x) {
            p.passed = true;
            score += 1;
            publish({ score: score, scorePop: true });
            if (scorePopTimer !== null) clearTimeout(scorePopTimer);
            scorePopTimer = setTimeout(function () { publish({ scorePop: false }); scorePopTimer = null; }, 130);

            playScoreSound(score);
            spawnScoreFX(bird.x + 18, bird.y - 24);

            const cfg = getPhaseConfig(score);
            if (cfg.boostOnPass) {
              boostTimer = 0.52;
            }
            updateZoneHUD(true);
          }

          // Collision check
          const topPipeH = p.gapY - p.gap * 0.5;
          const botPipeY = p.gapY + p.gap * 0.5;
          const hitTop = circleRectHit(bird.x, bird.y, BIRD_HIT_R, p.x, CEIL_Y - 10, p.w, topPipeH - (CEIL_Y - 10));
          const hitBot = circleRectHit(bird.x, bird.y, BIRD_HIT_R, p.x, botPipeY, p.w, GROUND_Y - botPipeY + 4);
          if (hitTop || hitBot) {
            const reason = p.type === "moving" ? "moving" : p.type === "slide" ? "slide" : (boostTimer > 0.1 ? "boost" : "pipe");
            triggerCrash(reason);
            return;
          }

          if (p.x + p.w < -40) {
            pipes.splice(i, 1);
          }
        }

        updateParticles(dt);
      }

      function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life -= dt;
          if (pt.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += (pt.kind === "feather" ? 260 : 120) * dt;
          pt.rot += pt.vr * dt;
        }

        for (let i = floatTexts.length - 1; i >= 0; i--) {
          const ft = floatTexts[i];
          ft.life -= dt;
          if (ft.life <= 0) {
            floatTexts.splice(i, 1);
            continue;
          }
          ft.y += ft.vy * dt;
          ft.vy *= 0.92;
        }
      }

      // Drawing
      function drawRoundedRect(x, y, w, h, r) {
        const rr = Math.min(r, w * 0.5, h * 0.5);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.lineTo(x + w - rr, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
        ctx.lineTo(x + w, y + h - rr);
        ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        ctx.lineTo(x + rr, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
        ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y);
        ctx.closePath();
      }

      function drawBackground() {
        const cfg = getPhaseConfig(score);
        const visibleLeft = -offsetX / worldScale;
        const visibleRight = (viewW - offsetX) / worldScale;
        const visibleTop = -offsetY / worldScale;
        const visibleBottom = (viewH - offsetY) / worldScale;
        const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        if (cfg.key === "genkai") {
          sky.addColorStop(0, "#fdf6ff");
          sky.addColorStop(0.58, "#f8fbff");
          sky.addColorStop(1, "#fff1f6");
        } else if (cfg.key === "overdrive") {
          sky.addColorStop(0, "#f4f9ff");
          sky.addColorStop(0.65, "#ffffff");
          sky.addColorStop(1, "#fff6f2");
        } else {
          sky.addColorStop(0, "#eaf5ff");
          sky.addColorStop(0.62, "#f8fcff");
          sky.addColorStop(1, "#ffffff");
        }
        ctx.fillStyle = sky;
        ctx.fillRect(visibleLeft, visibleTop, visibleRight - visibleLeft, visibleBottom - visibleTop);

        // Subtle clean graph grid (SNS crisp editorial feel)
        ctx.strokeStyle = cfg.key === "genkai" ? "rgba(139, 92, 246, 0.08)" : "rgba(37, 150, 255, 0.06)";
        ctx.lineWidth = 1;
        const gridStep = 36;
        const gxOff = (groundScroll * 0.45) % gridStep;
        ctx.beginPath();
        const gridStartX = Math.floor((visibleLeft + gxOff) / gridStep) * gridStep - gxOff;
        for (let x = gridStartX; x <= visibleRight; x += gridStep) {
          ctx.moveTo(x, visibleTop);
          ctx.lineTo(x, visibleBottom);
        }
        const gridStartY = Math.floor(visibleTop / gridStep) * gridStep;
        for (let y = gridStartY; y <= visibleBottom; y += gridStep) {
          ctx.moveTo(visibleLeft, y);
          ctx.lineTo(visibleRight, y);
        }
        ctx.stroke();

        // Soft geometric clouds
        for (let i = 0; i < clouds.length; i++) {
          const c = clouds[i];
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(c.s, c.s);
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = "#d9e7f5";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-18, 4, 15, 0, Math.PI * 2);
          ctx.arc(0, -4, 21, 0, Math.PI * 2);
          ctx.arc(20, 4, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Speed lines during boost or GENKAI
        for (let i = 0; i < speedLines.length; i++) {
          const sl = speedLines[i];
          ctx.strokeStyle = cfg.key === "genkai"
            ? `rgba(168, 85, 247, ${sl.alpha})`
            : `rgba(255, 91, 110, ${sl.alpha})`;
          ctx.lineWidth = 2.5;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sl.x, sl.y);
          ctx.lineTo(sl.x + sl.len, sl.y);
          ctx.stroke();
        }

        // Visible fair ceiling bar
        ctx.fillStyle = "#e6eff9";
        ctx.fillRect(0, 0, WORLD_W, CEIL_Y);
        ctx.strokeStyle = "#1b2434";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, CEIL_Y);
        ctx.lineTo(WORLD_W, CEIL_Y);
        ctx.stroke();
      }

      function drawPipeBody(x, y, w, h, pal, isTop, type, warnActive) {
        if (h <= 0) return;

        // Body
        ctx.fillStyle = pal.body;
        ctx.fillRect(x, y, w, h);

        // Specular left stripe
        ctx.fillStyle = pal.light;
        ctx.fillRect(x + 6, y, 11, h);

        // Right shade
        ctx.fillStyle = pal.dark;
        ctx.fillRect(x + w - 12, y, 12, h);

        // Outline
        ctx.strokeStyle = "#1b2434";
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);

        // Cap
        const capX = x - CAP_OVER;
        const capW = w + CAP_OVER * 2;
        const capY = isTop ? (y + h - CAP_H) : y;

        drawRoundedRect(capX, capY, capW, CAP_H, 7);
        ctx.fillStyle = pal.body;
        ctx.fill();

        ctx.save();
        ctx.clip();
        ctx.fillStyle = pal.light;
        ctx.fillRect(capX + 6, capY, 13, CAP_H);
        ctx.fillStyle = pal.dark;
        ctx.fillRect(capX + capW - 13, capY, 13, CAP_H);
        ctx.restore();

        drawRoundedRect(capX, capY, capW, CAP_H, 7);
        ctx.strokeStyle = "#1b2434";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Gimmick indicator glyph on cap
        if (type === "moving") {
          ctx.fillStyle = "rgba(255,255,255,0.92)";
          const mx = capX + capW * 0.5;
          const my = capY + CAP_H * 0.5;
          ctx.beginPath();
          ctx.moveTo(mx, my - 6);
          ctx.lineTo(mx - 5, my - 1);
          ctx.lineTo(mx + 5, my - 1);
          ctx.closePath();
          ctx.moveTo(mx, my + 6);
          ctx.lineTo(mx - 5, my + 1);
          ctx.lineTo(mx + 5, my + 1);
          ctx.closePath();
          ctx.fill();
        } else if (type === "slide") {
          const mx = capX + capW * 0.5;
          const my = capY + CAP_H * 0.5;
          ctx.fillStyle = warnActive ? "#fff59d" : "rgba(255,255,255,0.92)";
          ctx.beginPath();
          ctx.arc(mx, my, warnActive ? 5.5 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#1b2434";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      function drawPipes() {
        for (let i = 0; i < pipes.length; i++) {
          const p = pipes[i];
          const topH = p.gapY - p.gap * 0.5;
          const botY = p.gapY + p.gap * 0.5;
          const warnActive = p.type === "slide" && p.slideState === "warn";

          // Subtle telegraph arrow before slide moves
          if (warnActive) {
            const dir = p.slideTargetY > p.gapY ? 1 : -1;
            const ax = p.x + p.w * 0.5;
            const ay = p.gapY;
            ctx.save();
            ctx.strokeStyle = "#ff3b5c";
            ctx.fillStyle = "#ff3b5c";
            ctx.lineWidth = 3.5;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(ax, ay - dir * 10);
            ctx.lineTo(ax, ay + dir * 12);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(ax, ay + dir * 18);
            ctx.lineTo(ax - 7, ay + dir * 8);
            ctx.lineTo(ax + 7, ay + dir * 8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          drawPipeBody(p.x, CEIL_Y - 12, p.w, topH - (CEIL_Y - 12), p.palette, true, p.type, warnActive);
          drawPipeBody(p.x, botY, p.w, GROUND_Y - botY + 6, p.palette, false, p.type, warnActive);
        }
      }

      function drawGround() {
        // Grass top band
        ctx.fillStyle = "#34d399";
        ctx.fillRect(0, GROUND_Y, WORLD_W, 18);

        // Moving diagonal stripes
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, GROUND_Y, WORLD_W, 18);
        ctx.clip();
        ctx.fillStyle = "#6ee7b7";
        for (let x = -48; x < WORLD_W + 48; x += 24) {
          ctx.beginPath();
          ctx.moveTo(x - groundScroll, GROUND_Y);
          ctx.lineTo(x + 12 - groundScroll, GROUND_Y);
          ctx.lineTo(x + 2 - groundScroll, GROUND_Y + 18);
          ctx.lineTo(x - 10 - groundScroll, GROUND_Y + 18);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Lower crisp soil block
        ctx.fillStyle = "#f4efe6";
        ctx.fillRect(0, GROUND_Y + 18, WORLD_W, GROUND_H - 18);

        // Subtle checkered pattern on lower ground
        ctx.fillStyle = "#e7dfd1";
        for (let x = -48; x < WORLD_W + 48; x += 48) {
          ctx.fillRect(x - groundScroll, GROUND_Y + 24, 24, 10);
          ctx.fillRect(x + 24 - groundScroll, GROUND_Y + 38, 24, 10);
        }

        // Crisp borders
        ctx.strokeStyle = "#1b2434";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(WORLD_W, GROUND_Y);
        ctx.moveTo(0, GROUND_Y + 18);
        ctx.lineTo(WORLD_W, GROUND_Y + 18);
        ctx.stroke();
      }

      function drawBirdSkin(c, skin, opt) {
        const wingAngle = opt.wingAngle || 0;
        const expr = opt.expr || "normal";
        const t = opt.time || 0;
        const isLocked = !!opt.locked;
        const isBoost = !!opt.boost;
        const showBrow = !!opt.brow;

        c.save();
        if (isLocked) {
          c.filter = "brightness(0) opacity(0.32)";
        }

        // UR aura behind bird
        if (!isLocked && skin.rar === "UR") {
          const hue = (t * 160) % 360;
          c.save();
          c.globalAlpha = 0.28 + Math.sin(t * 7) * 0.1;
          c.fillStyle = skin.id === "rainbow" ? `hsl(${hue}, 95%, 65%)` : "#ffd43b";
          c.beginPath();
          c.arc(0, 0, BIRD_VISUAL_R + 7, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }

        // Rainbow body cycle
        const bodyColor = (skin.acc === "rainbow" && !isLocked)
          ? `hsl(${(t * 110) % 360}, 92%, 78%)`
          : skin.body;
        const wingColor = (skin.acc === "rainbow" && !isLocked)
          ? `hsl(${(t * 110 + 110) % 360}, 88%, 62%)`
          : (isBoost ? "#ffd84d" : skin.wing);

        // Ninja fluttering headband tail behind head
        if (skin.acc === "headband") {
          c.strokeStyle = "#ef4444";
          c.lineWidth = 4;
          c.lineCap = "round";
          const wave = Math.sin(t * 14) * 3.5;
          c.beginPath();
          c.moveTo(-12, -9);
          c.quadraticCurveTo(-22, -12 + wave, -28, -6 - wave * 0.5);
          c.stroke();
        }

        // Tail feathers
        c.fillStyle = skin.tail;
        c.strokeStyle = "#1b2434";
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(-13, 2);
        c.lineTo(-22, -4);
        c.lineTo(-20, 6);
        c.closePath();
        c.fill();
        c.stroke();

        // Body
        c.fillStyle = bodyColor;
        c.beginPath();
        c.ellipse(0, 0, BIRD_VISUAL_R + 1.5, BIRD_VISUAL_R - 1.5, 0, 0, Math.PI * 2);
        c.fill();

        // Belly shading & strawberry seeds
        c.save();
        c.clip();
        c.fillStyle = skin.belly;
        c.beginPath();
        c.ellipse(-2, 11, 18, 9, 0, 0, Math.PI * 2);
        c.fill();
        if (skin.acc === "strawberry") {
          c.fillStyle = "#fff3b0";
          const dots = [[-8, -2], [-2, 4], [4, -1], [-5, 7], [2, 8]];
          for (let i = 0; i < dots.length; i++) {
            c.beginPath();
            c.arc(dots[i][0], dots[i][1], 1.4, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();

        // Outline
        c.strokeStyle = "#1b2434";
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(0, 0, BIRD_VISUAL_R + 1.5, BIRD_VISUAL_R - 1.5, 0, 0, Math.PI * 2);
        c.stroke();

        // Cheek blush
        if (skin.cheek && !isLocked) {
          c.fillStyle = skin.cheek;
          c.beginPath();
          c.ellipse(6, 5, 4.5, 2.8, 0, 0, Math.PI * 2);
          c.fill();
        }

        // Accessories on head
        if (skin.acc === "leaf" || skin.acc === "strawberry") {
          c.fillStyle = "#22c55e";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2;
          c.beginPath();
          c.ellipse(-2, -16, 6, 3.2, -0.45, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.beginPath();
          c.ellipse(4, -16, 5.5, 3, 0.45, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        } else if (skin.acc === "petal") {
          c.fillStyle = "#ff8fab";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 1.8;
          c.beginPath();
          c.arc(-3, -15, 4.2, 0, Math.PI * 2);
          c.arc(3, -15, 4.2, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = "#ffe066";
          c.beginPath();
          c.arc(0, -15, 2, 0, Math.PI * 2);
          c.fill();
        } else if (skin.acc === "ribbon") {
          c.fillStyle = "#f472b6";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 1.8;
          c.beginPath();
          c.moveTo(0, -14);
          c.lineTo(-7, -19);
          c.lineTo(-7, -10);
          c.closePath();
          c.moveTo(0, -14);
          c.lineTo(7, -19);
          c.lineTo(7, -10);
          c.closePath();
          c.fill();
          c.stroke();
        } else if (skin.acc === "crown_red" || skin.acc === "crown_gold") {
          c.fillStyle = skin.acc === "crown_gold" ? "#ffe066" : "#fbbf24";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-8, -12);
          c.lineTo(-9, -22);
          c.lineTo(-3, -17);
          c.lineTo(1, -24);
          c.lineTo(5, -17);
          c.lineTo(10, -22);
          c.lineTo(9, -12);
          c.closePath();
          c.fill();
          c.stroke();
          c.fillStyle = skin.acc === "crown_gold" ? "#ef4444" : "#38bdf8";
          c.beginPath();
          c.arc(1, -15, 1.8, 0, Math.PI * 2);
          c.fill();
        } else if (skin.acc === "headband") {
          c.fillStyle = "#ef4444";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 1.8;
          c.fillRect(-15, -11, 29, 5);
          c.strokeRect(-15, -11, 29, 5);
        } else if (skin.acc === "tophat") {
          c.fillStyle = "#1e293b";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2;
          c.fillRect(-11, -15, 22, 4);
          c.strokeRect(-11, -15, 22, 4);
          c.fillRect(-7, -27, 14, 12);
          c.strokeRect(-7, -27, 14, 12);
          c.fillStyle = "#ef4444";
          c.fillRect(-7, -19, 14, 3);
        } else if (skin.acc === "antenna") {
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2.4;
          c.beginPath();
          c.moveTo(0, -14);
          c.lineTo(0, -23);
          c.stroke();
          c.fillStyle = "#ff5b6e";
          c.beginPath();
          c.arc(0, -24, 3.6, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        } else if (skin.acc === "halo") {
          c.strokeStyle = "#fbbf24";
          c.lineWidth = 3.2;
          c.beginPath();
          c.ellipse(0, -21, 11, 3.5, 0, 0, Math.PI * 2);
          c.stroke();
          c.strokeStyle = "#1b2434";
          c.lineWidth = 1;
          c.stroke();
        } else if (skin.acc === "horns") {
          c.fillStyle = "#fb7185";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-7, -12);
          c.lineTo(-12, -23);
          c.lineTo(-2, -14);
          c.closePath();
          c.moveTo(2, -14);
          c.lineTo(9, -23);
          c.lineTo(8, -12);
          c.closePath();
          c.fill();
          c.stroke();
        } else if (skin.acc === "shiba") {
          c.fillStyle = "#e09f5a";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(-10, -10);
          c.lineTo(-12, -21);
          c.lineTo(-2, -14);
          c.closePath();
          c.moveTo(2, -14);
          c.lineTo(10, -21);
          c.lineTo(9, -10);
          c.closePath();
          c.fill();
          c.stroke();
        } else if (skin.acc === "helmet") {
          c.fillStyle = "rgba(186, 230, 253, 0.35)";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(2, -2, 19, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        } else if (skin.acc === "rainbow") {
          c.fillStyle = "#fde047";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(0, -19, 4.5, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }

        // Beak
        c.fillStyle = skin.beak;
        c.strokeStyle = "#1b2434";
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(12, -2);
        c.lineTo(24, 2);
        c.lineTo(12, 7);
        c.closePath();
        c.fill();
        c.stroke();

        // Wing
        c.save();
        c.translate(-3, 2);
        c.rotate(wingAngle);
        c.fillStyle = wingColor;
        c.strokeStyle = "#1b2434";
        c.lineWidth = 2.6;
        c.beginPath();
        c.ellipse(-3, 2, 9.5, 6, -0.15, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();

        // Eye expression
        if (expr === "dead") {
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2.6;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(3, -8);
          c.lineTo(10, -2);
          c.moveTo(10, -8);
          c.lineTo(3, -2);
          c.stroke();
        } else {
          c.fillStyle = "#ffffff";
          c.strokeStyle = "#1b2434";
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(7, -5, 5.2, 0, Math.PI * 2);
          c.fill();
          c.stroke();

          c.fillStyle = skin.acc === "robot" ? "#0284c7" : "#1b2434";
          c.beginPath();
          c.arc(8.5, -4.8, 2.5, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = "#ffffff";
          c.beginPath();
          c.arc(9.2, -6.2, 1.0, 0, Math.PI * 2);
          c.fill();

          if (skin.acc === "shiba") {
            c.fillStyle = "#fff8eb";
            c.beginPath();
            c.ellipse(7, -12, 3, 1.7, 0.1, 0, Math.PI * 2);
            c.fill();
          } else if (isBoost || showBrow) {
            c.strokeStyle = "#1b2434";
            c.lineWidth = 2.4;
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(2, -11);
            c.lineTo(11, -8.5);
            c.stroke();
          }
        }

        c.restore();
      }

      function drawBird() {
        const skin = getSkinById(gachaData.equipped);
        const wingAngle = Math.sin(bird.wingPhase) * (bird.flapTimer > 0 ? 0.95 : 0.42);
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.rotate(bird.rot);
        drawBirdSkin(ctx, skin, {
          wingAngle: wingAngle,
          expr: bird.expr,
          time: worldTime,
          boost: bird.expr === "boost",
          brow: score >= 15
        });
        ctx.restore();
      }

      function renderSkinPreviewCanvas(targetCanvas, skin, locked) {
        const pctx = targetCanvas.getContext("2d");
        const w = targetCanvas.width;
        const h = targetCanvas.height;
        pctx.clearRect(0, 0, w, h);
        pctx.save();
        pctx.translate(w * 0.48, h * 0.58);
        pctx.scale(1.12, 1.12);
        drawBirdSkin(pctx, skin, {
          wingAngle: -0.22,
          expr: "normal",
          time: 0.4,
          locked: locked
        });
        pctx.restore();
      }

      function drawParticles() {
        for (let i = 0; i < particles.length; i++) {
          const pt = particles[i];
          const a = Math.max(0, pt.life / pt.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          if (pt.kind === "feather") {
            ctx.fillStyle = pt.color;
            ctx.strokeStyle = "#1b2434";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(0, 0, pt.r * 1.4, pt.r * 0.7, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(0, 0, pt.r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        for (let i = 0; i < floatTexts.length; i++) {
          const ft = floatTexts[i];
          const a = Math.max(0, ft.life / ft.maxLife);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.font = "900 22px system-ui, -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 5;
          ctx.strokeStyle = "#1b2434";
          ctx.strokeText(ft.text, ft.x, ft.y);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
          ctx.restore();
        }
      }

      function drawBanner() {
        if (bannerTimer <= 0 || !bannerText) return;
        const alpha = Math.min(1, bannerTimer / 0.35);
        ctx.save();
        ctx.globalAlpha = alpha;
        const y = 112;
        ctx.font = "900 14px system-ui, -apple-system, sans-serif";
        const tw = ctx.measureText(bannerText).width;
        const bw = tw + 28;
        const bh = 30;
        const bx = (WORLD_W - bw) * 0.5;
        drawRoundedRect(bx, y, bw, bh, 999);
        ctx.fillStyle = bannerColor;
        ctx.fill();
        ctx.strokeStyle = "#1b2434";
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(bannerText, WORLD_W * 0.5, y + bh * 0.5 + 0.5);
        ctx.restore();
      }

      function drawTapGuide() {
        if (state !== "playing" || !firstPipeGuide) return;
        const pulse = 0.72 + Math.sin(worldTime * 7) * 0.28;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.font = "900 14px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#1b2434";
        ctx.fillText("TAP!", bird.x, bird.y + 42);
        ctx.restore();
      }

      function render() {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Fill letterbox cleanly with matching soft sky/ground tone
        ctx.fillStyle = "#eef5fc";
        ctx.fillRect(0, 0, viewW, viewH);

        // Screen shake
        let sx = 0;
        let sy = 0;
        if (shakeTime > 0) {
          const power = (shakeTime / 0.26) * shakeMag;
          sx = (Math.random() - 0.5) * 2 * power;
          sy = (Math.random() - 0.5) * 2 * power;
        }

        ctx.translate(offsetX + sx, offsetY + sy);
        ctx.scale(worldScale, worldScale);

        drawBackground();
        drawPipes();
        drawGround();
        drawBird();
        drawParticles();
        drawTapGuide();
        drawBanner();

        // Hit flash
        if (flashAlpha > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
          ctx.fillRect(-40, -40, WORLD_W + 80, WORLD_H + 80);
        }

        ctx.restore();
      }

      function loop(ts) {
        if (!lastTs) lastTs = ts;
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;

        update(dt);
        render();
        rafId = window.requestAnimationFrame(loop);
      }

      // Gacha rolling & collection UI
      function rollOneSkin() {
        const roll = Math.random() * 100;
        let acc = 0;
        let chosenRar = "N";
        for (let i = 0; i < RARITY_POOL.length; i++) {
          acc += RARITY_POOL[i].weight;
          if (roll < acc) {
            chosenRar = RARITY_POOL[i].rar;
            break;
          }
        }
        const candidates = SKINS.filter(function (sk) { return sk.rar === chosenRar; });
        return candidates[Math.floor(Math.random() * candidates.length)];
      }

      function performPull(count) {
        if (isPulling) return;
        const cost = count === 5 ? COST_5 : COST_1;
        if (gachaData.points < cost) { showToast("ポイントが足りません（" + cost + " PT必要）"); return; }
        ensureAudio(); isPulling = true; gachaData.points -= cost;
        const rarityRank = { N: 0, R: 1, SR: 2, UR: 3 }; let maxRarity = "N"; const results = [];
        for (let i = 0; i < count; i++) {
          const skin = rollOneSkin(), previousCount = gachaData.owned[skin.id] || 0;
          gachaData.owned[skin.id] = previousCount + 1;
          if (rarityRank[skin.rar] > rarityRank[maxRarity]) maxRarity = skin.rar;
          results.push({ skin: skin, isNew: previousCount === 0, total: previousCount + 1 });
        }
        saveGachaData(); syncGachaHUD(); publish({ pullResults: [], pullAmount: count, capsuleState: "rolling" });
        if (pullTimer !== null) clearTimeout(pullTimer);
        pullTimer = setTimeout(function () {
          playGachaPullSound(maxRarity); isPulling = false; syncGachaHUD();
          publish({ pullResults: results, capsuleState: "results" }); pullTimer = null;
        }, 460);
      }



      function switchGachaTab(tab) { publish({ gachaTab: tab }); }
      function openGachaModal(initialTab) {
        ensureAudio(); gachaOpen = true; syncGachaHUD();
        publish({ gachaOpen: true, gachaTab: initialTab || "gacha" });
      }
      function closeGachaModal() { gachaOpen = false; publish({ gachaOpen: false }); syncGachaHUD(); }
      function equipSkin(id) {
        const skin = getSkinById(id);
        if ((gachaData.owned[skin.id] || 0) <= 0) { showToast("ガチャで手に入れると装備できます"); return; }
        gachaData.equipped = skin.id; saveGachaData(); playEquipSound(); syncGachaHUD();
        showToast("「" + skin.name + "」を装備しました！");
      }

      function handleGamePointer(event) {
        if (event.target instanceof Element && event.target.closest("button")) return;
        if (state === "playing") { event.preventDefault(); doFlap(); }
      }
      function handleKeyDown(event) {
        if (gachaOpen) { if (event.code === "Escape") closeGachaModal(); return; }
        if (event.code === "Space" || event.code === "ArrowUp") {
          event.preventDefault(); if (event.repeat) return;
          if (state === "playing") doFlap(); else if (state === "title" || state === "gameover") startGame();
        } else if (event.code === "Enter" && (state === "title" || state === "gameover")) { event.preventDefault(); startGame(); }
      }
      function toggleMute() {
        muted = !muted; saveMute(muted); syncMuteIcon();
        if (!muted) { ensureAudio(); playTone("sine", 620, 740, 0.06, 0.08); }
      }
      function initialize() {
        syncMuteIcon(); syncGachaHUD();
        publish({ screen: state, score: score, bestScore: bestScore, isNewBest: isNewBest, gameOver: null, zone: null, gachaOpen: false, gachaTab: "gacha", pullResults: [], capsuleState: "idle" });
        resizeCanvas(); if (rafId !== null) cancelAnimationFrame(rafId);
        lastTs = 0; rafId = window.requestAnimationFrame(loop);
      }
      function destroy() {
        if (rafId !== null) cancelAnimationFrame(rafId);
        if (pullTimer !== null) clearTimeout(pullTimer);
        if (scorePopTimer !== null) clearTimeout(scorePopTimer);
      }
      function pointerDown(event) { handleGamePointer(event); }

      return {
        initialize: initialize, resizeCanvas: resizeCanvas, startGame: startGame,
        returnToTitle: returnToTitle,
        flap: doFlap, handlePointerDown: pointerDown, handleKeyDown: handleKeyDown,
        toggleMute: toggleMute, openGacha: openGachaModal, closeGacha: closeGachaModal,
        setGachaTab: switchGachaTab, pull: performPull, equipSkin: equipSkin,
        getSkins: function () { return SKINS; }, drawSkinPreview: renderSkinPreviewCanvas,
        shareOnX: shareOnX, destroy: destroy
      };
}
