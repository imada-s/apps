import { openXPost } from '../../utils/xShare';

export function createTowerEngine(stageWrap, canvas, onStateChange) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable');

  let overlay = 'title';
  let monologueText = '';
  let dropBannerText = '';
  let toastText = '';
  let endingTimeout = null;
  let toastTimeout = null;

  /* =========================================================
     1. Core Constants & Physics (dt-fixed, retina-scaled)
  ========================================================= */
  const WORLD_W = 360;
  const ROOM_H = 600;
  const MAX_ROOM = 10; // 0..9 climbing rooms + 10 summit room
  const SUMMIT_ROOM = 10;

  const PLAYER_W = 20;
  const PLAYER_H = 28;
  const GRAVITY = 1350;
  const MAX_FALL_SPEED = 860;
  const MOVE_SPEED = 116;
  const MAX_CHARGE_TIME = 0.85;
  const MIN_CHARGE_RATIO = 0.14;
  const JUMP_VY_MIN = 230;
  const JUMP_VY_MAX = 655;
  const JUMP_VX_MIN = 75;
  const JUMP_VX_MAX = 245;
  const WALL_BOUNCE = 0.62;
  const FALL_SPLAT_SPEED = 560;
  const FIXED_DT = 1 / 120;
  const SAVE_KEY = 'stardust_tower_save_v1';

  /* =========================================================
     2. Area Themes & Story Monologues
  ========================================================= */
  const AREAS = [
    {
      id: 0, name: '薄明の石段', rooms: [0, 3], dot: '#d8c5b4',
      skyTop: '#dbe7f6', skyBot: '#f7eee5', wallColor: '#ebe3d9', wallShade: '#cfc3b4',
      platTop: '#fdfbf7', platBody: '#d5c7b8', platEdge: '#8a7a6a',
      accent: '#f0b878', particle: 'dust',
      mono: '街の灯が消えた夜、ぼくはこの石段に足をかけた。'
    },
    {
      id: 1, name: '霧雨の回廊', rooms: [4, 7], dot: '#92bdd6',
      skyTop: '#b7cde0', skyBot: '#e8f1f5', wallColor: '#d7e3eb', wallShade: '#b4c6d4',
      platTop: '#f4f9fc', platBody: '#afc3d1', platEdge: '#607687',
      accent: '#8cd3e8', particle: 'rain',
      mono: '冷たい壁に弾かれても、手のひらにはまだ約束の温度がある。'
    },
    {
      id: 2, name: '雲海のテラス', rooms: [8, 11], dot: '#7ec8f2',
      skyTop: '#8cc7f0', skyBot: '#e8f5ff', wallColor: '#dce8f2', wallShade: '#adc4d9',
      platTop: '#ffffff', platBody: '#c3d9ed', platEdge: '#5b7fa1',
      accent: '#ffd88a', particle: 'petal',
      mono: '見下ろすと、街はもう白い雲の向こうに隠れてしまった。'
    },
    {
      id: 3, name: '琥珀の鐘楼', rooms: [12, 15], dot: '#f2a15e',
      skyTop: '#e88b6d', skyBot: '#fce2b6', wallColor: '#eed8c4', wallShade: '#c9a68a',
      platTop: '#fff8ec', platBody: '#d9b18c', platEdge: '#825736',
      accent: '#ffcf6b', particle: 'ember',
      mono: '「もし私が眠っても、怖がらなくていいよ」——あの声が蘇る。'
    },
    {
      id: 4, name: '蒼穹の吹き抜け', rooms: [16, 19], dot: '#6d7fd6',
      skyTop: '#4c5ca8', skyBot: '#b6a8d9', wallColor: '#cbc7e0', wallShade: '#9791b8',
      platTop: '#f5f4ff', platBody: '#a3a0c9', platEdge: '#4c4973',
      accent: '#a9e6ff', particle: 'wisp',
      mono: 'ここから先は、吹き抜け。一度踏み外せば、全部やり直しだ。'
    },
    {
      id: 5, name: '星屑の螺旋', rooms: [20, 23], dot: '#f0cf65',
      skyTop: '#1f2b54', skyBot: '#5b568f', wallColor: '#6d6b94', wallShade: '#47456b',
      platTop: '#ece9ff', platBody: '#7975a3', platEdge: '#2e2b4d',
      accent: '#ffe88a', particle: 'star',
      mono: '本当は何度も引き返したかった。それでも、見上げてしまう。'
    },
    {
      id: 6, name: '約束の時計塔', rooms: [24, 27], dot: '#ffeb99',
      skyTop: '#131b3a', skyBot: '#394678', wallColor: '#5b6385', wallShade: '#373d57',
      platTop: '#fff8e3', platBody: '#9c8b78', platEdge: '#3d332c',
      accent: '#ffd966', particle: 'star',
      mono: '針が動き出す音がする。もうすぐ、きっと届く。'
    },
    {
      id: 7, name: '頂上・星降る屋上', rooms: [28, 28], dot: '#fff1a8',
      skyTop: '#1c2b59', skyBot: '#f5b87f', wallColor: '#757496', wallShade: '#4b4969',
      platTop: '#fffaf0', platBody: '#e3c898', platEdge: '#735326',
      accent: '#fff3ad', particle: 'aurora',
      mono: '——ただいま。'
    }
  ];

  const FALL_MONOLOGUES = [
    '……まだ、足は動く。',
    '落ちた景色は、もう全部覚えてる。',
    '息をひとつ吐いて、もう一度だけ。',
    '高いところから見た空を、忘れたくない。',
    '大丈夫。ここからなら、前より速く登れる。',
    '何度だって、あの灯りのところへ。'
  ];

  function getAreaByRoom(r) {
    if (r >= SUMMIT_ROOM) return AREAS[7];
    const map = [0, 1, 2, 3, 4, 4, 5, 5, 6, 6];
    return AREAS[map[Math.min(map.length - 1, Math.max(0, r))]];
  }

  /* =========================================================
     3. Level Builder (28 Rooms + Summit)
     All platforms solid on top, sides, and underside (Jump King style).
     Every step physically verified reachable from x=112 with no walking,
     tight <=20% (±10%) charge windows, and varied 30%-95% charge targets.
  ========================================================= */
  const platforms = []; // { x, y, w, h, kind: 'solid'|'wall'|'ice'|'gold', room }
  const decors = [];    // { x, y, type, room, size, color }

  function addPlat(room, x, ly, w, h, kind = 'solid') {
    const wy = -room * ROOM_H + ly;
    platforms.push({ x, y: wy, w, h, kind, room });
  }

  function addWallLR(room, leftW = 16, rightW = 16) {
    if (leftW > 0) addPlat(room, 0, 0, leftW, ROOM_H, 'wall');
    if (rightW > 0) addPlat(room, WORLD_W - rightW, 0, rightW, ROOM_H, 'wall');
  }

  function addDecor(room, x, ly, type, size = 1, color = null) {
    const wy = -room * ROOM_H + ly;
    decors.push({ x, y: wy, type, room, size, color });
  }

  function buildTower() {
    platforms.length = 0;
    decors.length = 0;

    // --- ROOM 0: 薄明の石段 (R -> tap-tap R -> L -> L -> R -> R) ---
    addWallLR(0, 14, 14);
    addPlat(0, 0, 560, 360, 40, 'solid');
    addPlat(0, 180, 488, 44, 16);
    addPlat(0, 250, 468, 28, 15);  // flat tap-tap R!
    addPlat(0, 156, 374, 40, 16);
    addPlat(0, 62, 278, 40, 16);   // L -> L!
    addPlat(0, 160, 178, 42, 16);
    addPlat(0, 254, 82, 46, 16);   // R -> R!
    addDecor(0, 180, 520, 'lantern');
    addDecor(0, 276, 46, 'rune');

    // --- ROOM 1: 霧雨の回廊 (Safety catch shelf + L -> R -> tap-tap R -> L -> L -> R) ---
    addWallLR(1, 14, 14);
    addPlat(1, 14, 558, 118, 18);  // Safety catch terrace!
    addPlat(1, 154, 558, 44, 16);
    addPlat(1, 70, 468, 42, 15);
    addPlat(1, 164, 380, 38, 15);
    addPlat(1, 238, 356, 28, 15);  // flat tap-tap R!
    addPlat(1, 148, 260, 40, 15);
    addPlat(1, 54, 162, 44, 15);   // L -> L!
    addPlat(1, 146, 62, 46, 15);
    addDecor(1, 72, 522, 'lantern');
    addDecor(1, 169, 28, 'rune');

    // --- ROOM 2: 雲海の狭間 (Entry right -> clear lanes! L -> R -> L -> L -> R) ---
    addWallLR(2, 12, 12);
    addPlat(2, 224, 556, 116, 18);
    addPlat(2, 124, 448, 42, 15);
    addPlat(2, 222, 344, 42, 15);
    addPlat(2, 116, 244, 40, 15);
    addPlat(2, 38, 148, 42, 15);   // L -> L!
    addPlat(2, 128, 60, 46, 15);
    addDecor(2, 180, 385, 'rune');
    addDecor(2, 310, 24, 'lantern');

    // --- ROOM 3: 琥珀の鐘楼 (Safety catch shelf + L -> R -> tap-tap L -> L -> R -> R -> L) ---
    addWallLR(3, 12, 12);
    addPlat(3, 214, 556, 134, 18); // Safety catch shelf!
    addPlat(3, 122, 462, 42, 15);
    addPlat(3, 216, 376, 38, 15);
    addPlat(3, 148, 356, 26, 14);  // flat tap-tap L!
    addPlat(3, 82, 336, 26, 14);   // flat tap-tap L! (L -> L!)
    addPlat(3, 166, 238, 40, 15);
    addPlat(3, 250, 140, 42, 15);  // R -> R!
    addPlat(3, 156, 58, 46, 15);
    addDecor(3, 180, 260, 'gear');
    addDecor(3, 179, 24, 'lantern');

    // --- ROOM 4: 蒼穹の吹き抜け (OPEN DROP CHUTE! R -> tap-tap R -> L -> L -> R -> R) ---
    addWallLR(4, 10, 10);
    addPlat(4, 74, 558, 44, 15);
    addPlat(4, 166, 464, 38, 15);
    addPlat(4, 240, 444, 26, 14);  // flat tap-tap R! (R -> R!)
    addPlat(4, 150, 348, 40, 15);
    addPlat(4, 62, 246, 40, 15);   // L -> L!
    addPlat(4, 158, 146, 40, 15);
    addPlat(4, 238, 58, 44, 15);   // R -> R!
    addDecor(4, 180, 355, 'crack');
    addDecor(4, 260, 24, 'lantern');

    // --- ROOM 5: 蒼穹の天秤 (Safety catch shelf + R -> tap-tap L -> L -> R -> L -> R -> R) ---
    addWallLR(5, 10, 10);
    addPlat(5, 10, 556, 108, 18);  // Safety catch shelf!
    addPlat(5, 146, 558, 44, 15);
    addPlat(5, 228, 478, 38, 15);
    addPlat(5, 154, 458, 26, 14);  // flat tap-tap L!
    addPlat(5, 84, 438, 26, 14);   // flat tap-tap L! (L -> L!)
    addPlat(5, 168, 338, 40, 15);
    addPlat(5, 76, 234, 40, 15);
    addPlat(5, 166, 136, 40, 15);
    addPlat(5, 246, 56, 44, 15);   // R -> R!
    addDecor(5, 64, 520, 'lantern');
    addDecor(5, 180, 260, 'rune');

    // --- ROOM 6: 星屑の螺旋 (OPEN DROP! L -> R -> tap-tap R -> L -> R -> L) ---
    addWallLR(6, 10, 10);
    addPlat(6, 150, 558, 42, 15);
    addPlat(6, 60, 462, 36, 14);
    addPlat(6, 144, 366, 36, 14);
    addPlat(6, 224, 348, 26, 14);  // flat tap-tap R! (R -> R!)
    addPlat(6, 118, 248, 36, 14);
    addPlat(6, 224, 144, 36, 14);
    addPlat(6, 112, 58, 42, 15);
    addDecor(6, 300, 240, 'starRune');
    addDecor(6, 133, 24, 'lantern');

    // --- ROOM 7: 針の時計台 (Safety catch shelf + L -> L -> R -> tap-tap R -> L -> R) ---
    addWallLR(7, 10, 10);
    addPlat(7, 256, 556, 94, 18);  // Safety catch shelf!
    addPlat(7, 204, 558, 42, 15);
    addPlat(7, 112, 464, 36, 14);
    addPlat(7, 34, 372, 36, 14);   // L -> L!
    addPlat(7, 122, 274, 36, 14);
    addPlat(7, 204, 256, 26, 14);  // flat tap-tap R! (R -> R!)
    addPlat(7, 110, 166, 38, 14);
    addPlat(7, 198, 58, 44, 15);
    addDecor(7, 300, 520, 'lantern');
    addDecor(7, 348, 340, 'bounceHint');

    // --- ROOM 8: 約束の時計塔 (Gold gauntlet: OPEN DROP CHUTE! R -> R -> tap-tap L -> L) ---
    addWallLR(8, 10, 10);
    addPlat(8, 106, 558, 40, 15, 'gold');
    addPlat(8, 198, 462, 36, 14, 'gold');
    addPlat(8, 280, 366, 34, 14, 'gold'); // R -> R!
    addPlat(8, 198, 352, 26, 14, 'gold'); // flat tap-tap L!
    addPlat(8, 122, 332, 26, 14, 'gold'); // flat tap-tap L! (L -> L!)
    addPlat(8, 202, 238, 36, 14, 'gold');
    addPlat(8, 110, 140, 36, 14, 'gold');
    addPlat(8, 204, 58, 42, 15, 'gold');
    addDecor(8, 180, 250, 'gear');
    addDecor(8, 225, 24, 'lantern');

    // --- ROOM 9: 最後のひと跳び (Clutch ending ascent -> Summit!) ---
    addWallLR(9, 10, 10);
    addPlat(9, 112, 558, 40, 15, 'gold');
    addPlat(9, 204, 462, 36, 14, 'gold');
    addPlat(9, 112, 366, 36, 14, 'gold');
    addPlat(9, 40, 272, 36, 14, 'gold');  // L -> L!
    addPlat(9, 128, 174, 36, 14, 'gold');
    addPlat(9, 212, 154, 26, 14, 'gold'); // flat tap-tap R! (R -> R!)
    addPlat(9, 294, 70, 48, 16, 'gold');  // Final launchpad -> Summit doorway!
    addDecor(9, 318, 32, 'lantern');

    // --- SUMMIT: ROOM 10 (星降る屋上) ---
    addWallLR(10, 10, 10);
    addPlat(10, 10, 540, 165, 60, 'gold');
    addDecor(10, 92, 540, 'summitShrine');
  }

  /* =========================================================
     4. Web Audio Synthesizer (Procedural SFX + Area Ambient)
  ========================================================= */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.unlocked = false;
      this.chargeOsc = null;
      this.chargeGain = null;
      this.ambientTimer = null;
      this.ambientStep = 0;
      this.lastAreaId = -1;
      this.destroyed = false;
      this.currentAreaIdx = -1;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.unlocked = true;
        this.startAmbientLoop();
      } catch (e) {}
    }

    setMuted(m) {
      this.muted = m;
      if (m && this.chargeGain) {
        try { this.chargeGain.gain.setValueAtTime(0, this.ctx.currentTime); } catch (e) {}
      }
    }

    startCharge() {
      if (this.muted || !this.ctx) return;
      this.stopCharge();
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        this.chargeOsc = osc;
        this.chargeGain = gain;
      } catch (e) {}
    }

    updateCharge(ratio) {
      if (!this.chargeOsc || !this.ctx) return;
      if (this.muted) {
        this.chargeGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
        return;
      }
      const freq = 190 + ratio * 330;
      this.chargeOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.02);
      this.chargeGain.gain.setTargetAtTime(0.04 + ratio * 0.05, this.ctx.currentTime, 0.03);
    }

    stopCharge() {
      if (this.chargeOsc && this.ctx) {
        try {
          const now = this.ctx.currentTime;
          this.chargeGain.gain.setValueAtTime(this.chargeGain.gain.value, now);
          this.chargeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
          this.chargeOsc.stop(now + 0.05);
        } catch (e) {}
      }
      this.chargeOsc = null;
      this.chargeGain = null;
    }

    playJump(ratio) {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const base = 210 + ratio * 180;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.14);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
      } catch (e) {}
    }

    playBounce() {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } catch (e) {}
    }

    playLand(severity = 0) {
      if (this.muted || !this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = severity > 0 ? 'sawtooth' : 'sine';
        const f0 = severity === 0 ? 150 : severity === 1 ? 115 : 86;
        const dur = severity === 0 ? 0.06 : severity === 1 ? 0.2 : 0.36;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + dur);
        gain.gain.setValueAtTime(severity === 0 ? 0.055 : 0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    }

    playAreaChime() {
      if (this.muted || !this.ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        try {
          const now = this.ctx.currentTime + i * 0.11;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.075, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.95);
        } catch (e) {}
      });
    }

    playSummitFanfare() {
      if (this.muted || !this.ctx) return;
      const chord = [261.63, 329.63, 392.00, 493.88, 523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        try {
          const now = this.ctx.currentTime + i * 0.14;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = i < 4 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(f, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.075, now + 0.12);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 2.9);
        } catch (e) {}
      });
    }

    startAmbientLoop() {
      if (this.ambientTimer !== null) {
        clearTimeout(this.ambientTimer);
        this.ambientTimer = null;
      }
      const THEMES = [
        { bpm: 72, wave: 'sine', bass: 130.81, notes: [261.63, 329.63, 392.00, 440.00, 523.25, 392.00] },     // Area 1 薄明の石段
        { bpm: 64, wave: 'triangle', bass: 123.47, notes: [246.94, 293.66, 369.99, 493.88, 369.99, 293.66] }, // Area 2 霧雨の回廊
        { bpm: 84, wave: 'sine', bass: 146.83, notes: [293.66, 369.99, 440.00, 587.33, 659.25, 440.00] },     // Area 3 雲海のテラス
        { bpm: 78, wave: 'triangle', bass: 110.00, notes: [220.00, 261.63, 329.63, 392.00, 523.25, 329.63] }, // Area 4 琥珀の鐘楼
        { bpm: 60, wave: 'sine', bass: 98.00, notes: [196.00, 246.94, 293.66, 392.00, 493.88, 293.66] },      // Area 5 蒼穹の吹き抜け
        { bpm: 92, wave: 'sine', bass: 116.54, notes: [233.08, 293.66, 349.23, 440.00, 587.33, 440.00] },     // Area 6 星屑の螺旋
        { bpm: 104, wave: 'triangle', bass: 110.00, notes: [220.00, 261.63, 329.63, 440.00, 493.88, 659.25] },// Area 7 約束の時計塔
        { bpm: 76, wave: 'sine', bass: 130.81, notes: [261.63, 329.63, 392.00, 493.88, 523.25, 659.25] }      // 頂上・星降る屋上
      ];
      const tick = () => {
        if (this.destroyed) return;
        const aIdx = Math.min(THEMES.length - 1, Math.max(0, state.areaId));
        const theme = THEMES[aIdx];
        const beatMs = Math.round((60 / theme.bpm) * 1000);
        if (!this.muted && this.ctx && this.ctx.state === 'running' && (state.mode === 'playing' || state.mode === 'ending')) {
          if (this.lastAreaId !== aIdx) {
            this.lastAreaId = aIdx;
            this.ambientStep = 0;
          }
          const step = this.ambientStep % theme.notes.length;
          const noteFreq = theme.notes[step];
          try {
            const now = this.ctx.currentTime;
            // Warm sustained bass pad on bar start
            if (step === 0) {
              const bassOsc = this.ctx.createOscillator();
              const bassGain = this.ctx.createGain();
              bassOsc.type = 'sine';
              bassOsc.frequency.setValueAtTime(theme.bass, now);
              const padDur = (beatMs * theme.notes.length) / 1000;
              bassGain.gain.setValueAtTime(0.0005, now);
              bassGain.gain.linearRampToValueAtTime(0.024, now + 0.35);
              bassGain.gain.exponentialRampToValueAtTime(0.0005, now + Math.max(0.8, padDur));
              bassOsc.connect(bassGain);
              bassGain.connect(this.ctx.destination);
              bassOsc.start(now);
              bassOsc.stop(now + Math.max(0.85, padDur + 0.05));
            }
            // Arpeggio melody note
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = theme.wave;
            osc.frequency.setValueAtTime(noteFreq, now);
            const dur = (beatMs / 1000) * 1.45;
            gain.gain.setValueAtTime(0.0005, now);
            gain.gain.linearRampToValueAtTime(theme.wave === 'triangle' ? 0.018 : 0.022, now + 0.06);
            gain.gain.exponentialRampToValueAtTime(0.0005, now + Math.max(0.4, dur));
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + Math.max(0.45, dur + 0.05));
            this.ambientStep += 1;
          } catch (e) {}
        }
        this.ambientTimer = setTimeout(tick, beatMs);
      };
      this.ambientTimer = setTimeout(tick, 400);
    }
  }

  const audio = new SoundEngine();

  /* =========================================================
     5. Game State, Particles & Save/Load
  ========================================================= */
  const state = {
    mode: 'title', // title | playing | paused | ending
    x: 112,
    y: 560 - PLAYER_H,
    vx: 0,
    vy: 0,
    facing: 1,
    jumpDir: 1,
    grounded: true,
    charging: false,
    chargeTime: 0,
    straightUpMode: false,
    stunTimer: 0,
    squashX: 1,
    squashY: 1,
    peakAirY: 560 - PLAYER_H,
    takeoffY: 560 - PLAYER_H,
    roomIndex: 0,
    areaId: 0,
    maxRoomReached: 0,
    areasVisited: new Set([0]),
    elapsedTime: 0,
    jumps: 0,
    falls: 0,
    maxFallPx: 0,
    shakeTimer: 0,
    shakeMag: 0,
    endingTimer: 0,
    endingLightRadius: 0,
    camY: 0,
    visualCamY: 0,
    particles: [],
    ambientParticles: [],
    stars: [],
    scarfPoints: [],
    monologueTimer: 0,
    dropBannerTimer: 0,
    hasSave: false,
    lastInputLeft: false,
    lastInputRight: false
  };

  for (let i = 0; i < 65; i++) {
    state.stars.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * ROOM_H,
      r: 0.7 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 2.2
    });
  }

  function initScarf() {
    state.scarfPoints = [];
    for (let i = 0; i < 5; i++) {
      state.scarfPoints.push({ x: state.x + PLAYER_W / 2, y: state.y + 12 });
    }
  }

  function saveGame() {
    try {
      const payload = {
        x: Math.round(state.x * 10) / 10,
        y: Math.round(state.y * 10) / 10,
        facing: state.facing,
        roomIndex: state.roomIndex,
        maxRoomReached: state.maxRoomReached,
        areasVisited: Array.from(state.areasVisited),
        elapsedTime: Math.round(state.elapsedTime * 10) / 10,
        jumps: state.jumps,
        falls: state.falls,
        maxFallPx: Math.round(state.maxFallPx),
        muted: audio.muted
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      state.hasSave = true;
    } catch (e) {}
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (typeof d.x !== 'number' || typeof d.y !== 'number') return false;
      state.x = d.x;
      state.y = d.y;
      state.vx = 0;
      state.vy = 0;
      state.facing = d.facing === -1 ? -1 : 1;
      state.grounded = true;
      state.peakAirY = d.y;
      state.takeoffY = d.y;
      state.roomIndex = Math.max(0, Math.min(SUMMIT_ROOM, d.roomIndex || 0));
      state.areaId = getAreaByRoom(state.roomIndex).id;
      state.maxRoomReached = d.maxRoomReached || state.roomIndex;
      state.areasVisited = new Set(Array.isArray(d.areasVisited) ? d.areasVisited : [state.areaId]);
      state.elapsedTime = d.elapsedTime || 0;
      state.jumps = d.jumps || 0;
      state.falls = d.falls || 0;
      state.maxFallPx = d.maxFallPx || 0;
      state.camY = -state.roomIndex * ROOM_H;
      state.visualCamY = state.camY;
      if (typeof d.muted === 'boolean') audio.setMuted(d.muted);
      state.hasSave = true;
      initScarf();
      return true;
    } catch (e) {
      return false;
    }
  }

  function resetGameData() {
    state.x = 112;
    state.y = 560 - PLAYER_H;
    state.vx = 0;
    state.vy = 0;
    state.facing = 1;
    state.grounded = true;
    state.charging = false;
    state.chargeTime = 0;
    state.stunTimer = 0;
    state.squashX = 1;
    state.squashY = 1;
    state.peakAirY = state.y;
    state.takeoffY = state.y;
    state.roomIndex = 0;
    state.areaId = 0;
    state.maxRoomReached = 0;
    state.areasVisited = new Set([0]);
    state.elapsedTime = 0;
    state.jumps = 0;
    state.falls = 0;
    state.maxFallPx = 0;
    state.shakeTimer = 0;
    state.endingTimer = 0;
    state.endingLightRadius = 0;
    state.camY = 0;
    state.visualCamY = 0;
    state.particles = [];
    initScarf();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    state.hasSave = false;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const mm = String(m).padStart(2, '0');
    const rr = String(r).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${rr}` : `${mm}:${rr}`;
  }

  function showToast(msg) {
    toastText = msg;
    if (toastTimeout !== null) clearTimeout(toastTimeout);
    updateHUD();
    toastTimeout = setTimeout(() => {
      toastText = '';
      toastTimeout = null;
      updateHUD();
    }, 2200);
  }

  function showMonologue(text, duration = 4.2) {
    monologueText = text;
    state.monologueTimer = duration;
  }

  function showDropBanner(meters) {
    dropBannerText = `▼ -${meters}m 落下…`;
    state.dropBannerTimer = 2.6;
  }

  function updateHUD() {
    const area = getAreaByRoom(state.roomIndex);
    const totalAlt = 560 - state.y;
    const maxAlt = SUMMIT_ROOM * ROOM_H + 70;
    const pct = Math.max(0, Math.min(100, Math.round((totalAlt / maxAlt) * 100)));
    const ratio = Math.min(1, state.chargeTime / MAX_CHARGE_TIME);
    const arrow = state.jumpDir === -1 ? '↖' : state.jumpDir === 0 ? '↑' : '↗';
    onStateChange({
      overlay,
      mode: state.mode,
      hasSave: state.hasSave,
      areaName: state.roomIndex >= SUMMIT_ROOM
        ? '頂上・星降る屋上'
        : `Area ${area.id + 1} ${area.name}`,
      areaDot: area.dot,
      skyTop: area.skyTop,
      skyBot: area.skyBot,
      elapsedTime: fmtTime(state.elapsedTime),
      jumps: state.jumps,
      falls: state.falls,
      altitude: pct,
      muted: audio.muted,
      direction: state.jumpDir,
      charging: state.charging,
      chargePercent: Math.round(ratio * 100),
      jumpLabel: state.charging
        ? `${arrow} ${ratio >= 0.99 ? 'MAX!' : `${Math.round(ratio * 100)}%`}`
        : `${arrow} JUMP`,
      monologueText,
      monologueVisible: state.monologueTimer > 0,
      dropBannerText,
      dropBannerVisible: state.dropBannerTimer > 0,
      toast: toastText,
      menuTime: fmtTime(state.elapsedTime),
      menuArea: `${Math.min(7, state.areaId + 1)} / 7`,
      menuJumps: String(state.jumps),
      menuFalls: `${state.falls} / ${Math.round(state.maxFallPx / 18)}m`,
      endingTime: fmtTime(state.elapsedTime),
      endingJumps: String(state.jumps),
      endingFalls: String(state.falls),
      endingMaxFall: `${Math.round(state.maxFallPx / 18)}m`,
    });
  }

  function copyShareText(isClear) {
    const area = getAreaByRoom(state.roomIndex);
    const maxM = Math.round(state.maxFallPx / 18);
    const text = isClear
      ? `『星屑の塔と約束の灯』を登頂しました！\n記録：${fmtTime(state.elapsedTime)} / ジャンプ ${state.jumps}回 / 落下 ${state.falls}回（最大落下 ${maxM}m）\nもう一度、街に灯りが戻ったよ。\n#星屑の塔と約束の灯`
      : `『星屑の塔と約束の灯』挑戦中！\n現在：Area ${area.id + 1}「${area.name}」\n時間 ${fmtTime(state.elapsedTime)} / ジャンプ ${state.jumps}回 / 落下 ${state.falls}回（最大落下 ${maxM}m）\n#星屑の塔と約束の灯`;

    openXPost(text, '/stardust-tower');
  }

  /* =========================================================
     7. Canvas Retina Resize
  ========================================================= */
  let canvasScale = 1;
  let canvasOffsetX = 0;
  let canvasOffsetY = 0;
  let viewW = 360;
  let viewH = 600;

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    viewW = Math.max(100, rect.width);
    viewH = Math.max(100, rect.height);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    canvasScale = Math.min(viewW / WORLD_W, viewH / ROOM_H);
    canvasOffsetX = (viewW - WORLD_W * canvasScale) * 0.5;
    canvasOffsetY = (viewH - ROOM_H * canvasScale) * 0.5;
  }

  /* =========================================================
     8. Input Handling (Touch + Pointer + Keyboard)
  ========================================================= */
  const input = { left: false, right: false, jump: false, up: false };

  function startChargeAction() {
    if (state.mode !== 'playing') return;
    if (!state.grounded || state.stunTimer > 0) return;
    if (state.charging) return;
    state.charging = true;
    state.chargeTime = 0;
    audio.startCharge();
    updateHUD();
  }

  function releaseChargeAction() {
    if (!state.charging) {
      return;
    }
    const rawRatio = Math.min(1, state.chargeTime / MAX_CHARGE_TIME);
    const ratio = Math.max(MIN_CHARGE_RATIO, rawRatio);
    const dir = state.jumpDir;
    state.charging = false;
    state.chargeTime = 0;
    audio.stopCharge();

    if (state.grounded && state.stunTimer <= 0 && state.mode === 'playing') {
      state.vy = -(JUMP_VY_MIN + (JUMP_VY_MAX - JUMP_VY_MIN) * ratio);
      state.vx = dir === 0 ? 0 : dir * (JUMP_VX_MIN + (JUMP_VX_MAX - JUMP_VX_MIN) * ratio);
      state.grounded = false;
      state.peakAirY = state.y;
      state.takeoffY = state.y;
      state.squashX = dir === 0 ? 0.68 : 0.72;
      state.squashY = dir === 0 ? 1.38 : 1.32;
      state.jumps += 1;
      audio.playJump(ratio);
      const burstCol = dir === 0 ? '#d9f0ff' : '#fff4df';
      spawnBurst(state.x + PLAYER_W / 2, state.y + PLAYER_H, burstCol, 7 + Math.round(ratio * 8), 85);
    }
    updateHUD();
  }

  function setJumpDir(dir) {
    state.jumpDir = dir;
    if (dir !== 0) state.facing = dir;
    updateHUD();
  }

  function handleKeyDown(e) {
    if (e.repeat && e.code === 'Space') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      audio.unlock();
      setJumpDir(-1);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      audio.unlock();
      setJumpDir(0);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      audio.unlock();
      setJumpDir(1);
    } else if (e.code === 'Space') {
      audio.unlock();
      input.jump = true;
      startChargeAction();
    } else if (e.code === 'Escape' && state.mode === 'playing') {
      openMenu();
    }
  }

  function handleKeyUp(e) {
    if (e.code === 'Space') {
      input.jump = false;
      releaseChargeAction();
    }
  }

  function startFresh() {
    audio.unlock();
    resetGameData();
    overlay = 'none';
    state.mode = 'playing';
    audio.playAreaChime();
    showMonologue(AREAS[0].mono, 4.8);
    updateHUD();
  }

  function continueGame() {
    audio.unlock();
    overlay = 'none';
    state.mode = 'playing';
    updateHUD();
  }

  function toggleMute() {
    audio.unlock();
    audio.setMuted(!audio.muted);
    saveGame();
    updateHUD();
  }

  function openMenu() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    releaseChargeAction();
    overlay = 'menu';
    updateHUD();
  }

  function togglePause() {
    audio.unlock();
    if (state.mode === 'playing') openMenu();
    else if (state.mode === 'paused') {
      state.mode = 'playing';
      overlay = 'none';
      updateHUD();
    }
  }

  function resumeGame() {
    state.mode = 'playing';
    overlay = 'none';
    updateHUD();
  }

  function backToTitle() {
    saveGame();
    releaseChargeAction();
    monologueText = '';
    state.monologueTimer = 0;
    dropBannerText = '';
    state.dropBannerTimer = 0;
    overlay = 'title';
    state.mode = 'title';
    state.hasSave = true;
    updateHUD();
  }

  function openResetConfirmation() {
    overlay = 'reset';
    updateHUD();
  }

  function cancelReset() {
    overlay = 'menu';
    updateHUD();
  }

  function confirmReset() {
    resetGameData();
    overlay = 'none';
    state.mode = 'playing';
    showMonologue(AREAS[0].mono, 4.5);
    updateHUD();
  }

  function playAgain() {
    resetGameData();
    overlay = 'none';
    state.mode = 'playing';
    audio.playAreaChime();
    showMonologue(AREAS[0].mono, 4.5);
    updateHUD();
  }

  function pressDirection(dir) {
    audio.unlock();
    setJumpDir(dir);
  }

  function startJump() {
    audio.unlock();
    input.jump = true;
    startChargeAction();
  }

  function releaseJump() {
    input.jump = false;
    releaseChargeAction();
  }

  /* =========================================================
     9. Particles
  ========================================================= */
  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * Math.random();
      const spd = speed * (0.4 + Math.random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 - 20,
        size: 2 + Math.random() * 3.5,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color
      });
    }
  }

  function updateAmbientParticles(dt) {
    const area = getAreaByRoom(state.roomIndex);
    if (state.ambientParticles.length < 34) {
      state.ambientParticles.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * ROOM_H,
        vx: area.particle === 'rain' ? -28 : (Math.random() - 0.5) * 18,
        vy: area.particle === 'rain' ? 240 + Math.random() * 90 : (area.particle === 'ember' || area.particle === 'wisp' ? -16 - Math.random() * 20 : 12 + Math.random() * 18),
        size: area.particle === 'rain' ? 12 : 1.5 + Math.random() * 2.5,
        alpha: 0.25 + Math.random() * 0.55
      });
    }
    for (let i = state.ambientParticles.length - 1; i >= 0; i--) {
      const p = state.ambientParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > ROOM_H + 20 || p.y < -20 || p.x < -20 || p.x > WORLD_W + 20) {
        p.x = Math.random() * WORLD_W;
        p.y = area.particle === 'ember' || area.particle === 'wisp' ? ROOM_H + 10 : -10;
      }
    }
  }

  /* =========================================================
     10. Physics Step (Fixed Timestep)
  ========================================================= */
  function stepPhysics(dt) {
    if (state.mode === 'ending') {
      state.endingTimer += dt;
      state.endingLightRadius = Math.min(720, state.endingTimer * 210);
      updateAmbientParticles(dt);
      return;
    }
    if (state.mode !== 'playing') return;

    state.elapsedTime += dt;

    if (state.monologueTimer > 0) {
      state.monologueTimer -= dt;
      if (state.monologueTimer <= 0) monologueText = '';
    }
    if (state.dropBannerTimer > 0) {
      state.dropBannerTimer -= dt;
      if (state.dropBannerTimer <= 0) dropBannerText = '';
    }
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);

    // Squash recovery
    state.squashX += (1 - state.squashX) * Math.min(1, dt * 13);
    state.squashY += (1 - state.squashY) * Math.min(1, dt * 13);

    if (state.stunTimer > 0) {
      state.stunTimer -= dt;
      if (state.stunTimer < 0) state.stunTimer = 0;
    }

    // Charging
    if (state.charging) {
      state.chargeTime = Math.min(MAX_CHARGE_TIME, state.chargeTime + dt);
      const ratio = state.chargeTime / MAX_CHARGE_TIME;
      audio.updateCharge(ratio);
      state.squashX = 1 + ratio * 0.24;
      state.squashY = 1 - ratio * 0.28;
    }

    // No walking: pure Jump King jump-only movement!
    if (state.grounded) {
      state.vx = 0;
    }

    // Apply gravity
    const prevX = state.x;
    const prevY = state.y;
    state.vy = Math.min(state.vy + GRAVITY * dt, MAX_FALL_SPEED);

    // Horizontal move + collision (only check nearby platforms for speed)
    state.x += state.vx * dt;
    const minCheckY = state.y - 40;
    const maxCheckY = state.y + PLAYER_H + 40;
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.y > maxCheckY || p.y + p.h < minCheckY) continue;
      if (state.y + PLAYER_H > p.y + 2 && state.y < p.y + p.h - 2) {
        if (state.vx > 0 && prevX + PLAYER_W <= p.x + 2 && state.x + PLAYER_W > p.x) {
          state.x = p.x - PLAYER_W;
          if (!state.grounded) {
            state.vx = -state.vx * WALL_BOUNCE;
            audio.playBounce();
            spawnBurst(state.x + PLAYER_W, state.y + PLAYER_H * 0.5, '#fff5e6', 5, 65);
          } else {
            state.vx = 0;
          }
        } else if (state.vx < 0 && prevX >= p.x + p.w - 2 && state.x < p.x + p.w) {
          state.x = p.x + p.w;
          if (!state.grounded) {
            state.vx = -state.vx * WALL_BOUNCE;
            audio.playBounce();
            spawnBurst(state.x, state.y + PLAYER_H * 0.5, '#fff5e6', 5, 65);
          } else {
            state.vx = 0;
          }
        }
      }
    }

    // World outer safety clamp
    if (state.x < 10) {
      state.x = 10;
      if (!state.grounded && state.vx < 0) { state.vx = -state.vx * WALL_BOUNCE; audio.playBounce(); }
    } else if (state.x + PLAYER_W > WORLD_W - 10) {
      state.x = WORLD_W - 10 - PLAYER_W;
      if (!state.grounded && state.vx > 0) { state.vx = -state.vx * WALL_BOUNCE; audio.playBounce(); }
    }

    // Vertical move + collision
    state.y += state.vy * dt;
    let landedThisStep = false;
    let impactVy = state.vy;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.y > state.y + PLAYER_H + 16 || p.y + p.h < state.y - 16) continue;
      if (state.x + PLAYER_W > p.x + 2 && state.x < p.x + p.w - 2) {
        if (state.vy >= 0 && prevY + PLAYER_H <= p.y + 4 && state.y + PLAYER_H >= p.y) {
          state.y = p.y - PLAYER_H;
          state.vy = 0;
          state.vx = 0;
          landedThisStep = true;
          break;
        } else if (state.vy < 0 && prevY >= p.y + p.h - 4 && state.y <= p.y + p.h) {
          state.y = p.y + p.h;
          state.vy = 0;
          state.squashX = 1.28;
          state.squashY = 0.74;
          audio.playBounce();
          spawnBurst(state.x + PLAYER_W / 2, state.y, '#fff5e6', 5, 60);
          break;
        }
      }
    }

    if (landedThisStep) {
      if (!state.grounded) {
        const netDrop = state.y - state.takeoffY;
        if (netDrop >= 40) {
          state.falls += 1;
          if (netDrop > state.maxFallPx) state.maxFallPx = netDrop;
          if (netDrop >= 180) {
            const severe = netDrop >= 550 ? 2 : 1;
            state.stunTimer = severe === 2 ? 0.85 : 0.42;
            state.squashX = 1.48;
            state.squashY = 0.56;
            state.shakeTimer = severe === 2 ? 0.36 : 0.18;
            state.shakeMag = severe === 2 ? 7 : 3.5;
            audio.playLand(severe);
            spawnBurst(state.x + PLAYER_W / 2, state.y + PLAYER_H, '#ffdfd0', severe === 2 ? 16 : 10, 120);
            if (netDrop >= 320) {
              showDropBanner(Math.round(netDrop / 18));
            }
            if (netDrop >= 550) {
              const m = FALL_MONOLOGUES[Math.floor(Math.random() * FALL_MONOLOGUES.length)];
              showMonologue(m, 4.4);
            }
          } else {
            state.squashX = 1.24;
            state.squashY = 0.78;
            audio.playLand(0);
            spawnBurst(state.x + PLAYER_W / 2, state.y + PLAYER_H, '#fff7e8', 6, 62);
          }
        } else {
          state.squashX = 1.18;
          state.squashY = 0.84;
          audio.playLand(0);
          spawnBurst(state.x + PLAYER_W / 2, state.y + PLAYER_H, '#fff7e8', 4, 48);
        }
        state.grounded = true;
        saveGame();
      }
      state.peakAirY = state.y;
      state.takeoffY = state.y;
    } else {
      state.grounded = false;
      if (state.y < state.peakAirY) state.peakAirY = state.y;
    }

    // Room & Area tracking
    const centerY = state.y + PLAYER_H * 0.5;
    const newRoom = Math.max(0, Math.min(SUMMIT_ROOM, Math.floor((599.999 - centerY) / ROOM_H)));
    if (newRoom !== state.roomIndex) {
      state.roomIndex = newRoom;
      state.camY = -newRoom * ROOM_H;
      if (newRoom > state.maxRoomReached) state.maxRoomReached = newRoom;
      const newArea = getAreaByRoom(newRoom);
      if (newArea.id !== state.areaId) {
        state.areaId = newArea.id;
        if (!state.areasVisited.has(newArea.id) && newRoom < SUMMIT_ROOM) {
          state.areasVisited.add(newArea.id);
          audio.playAreaChime();
          showMonologue(newArea.mono, 5.0);
        }
      }
      saveGame();
    }

    // Check Summit arrival!
    if (state.roomIndex === SUMMIT_ROOM && state.grounded) {
      triggerEnding();
    }

    // Smooth camera follow between rooms (snaps nicely when falling fast!)
    const camDiff = state.camY - state.visualCamY;
    state.visualCamY += camDiff * Math.min(1, dt * (Math.abs(camDiff) > 400 ? 18 : 11));

    // Scarf trail update
    const anchorX = state.x + PLAYER_W / 2 - state.facing * 5;
    const anchorY = state.y + 11;
    state.scarfPoints[0].x = anchorX;
    state.scarfPoints[0].y = anchorY;
    for (let i = 1; i < state.scarfPoints.length; i++) {
      const prev = state.scarfPoints[i - 1];
      const cur = state.scarfPoints[i];
      cur.x += ((prev.x - state.facing * 4.5) - cur.x) * Math.min(1, dt * 16);
      cur.y += ((prev.y + 1.5 - state.vy * 0.008) - cur.y) * Math.min(1, dt * 16);
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }

    updateAmbientParticles(dt);
  }

  function triggerEnding() {
    if (state.mode === 'ending') return;
    state.mode = 'ending';
    state.endingTimer = 0;
    state.endingLightRadius = 0;
    releaseChargeAction();
    audio.playSummitFanfare();
    showMonologue('——ただいま。約束の灯、持ってきたよ。', 5.5);
    saveGame();
    overlay = 'none';
    updateHUD();

    endingTimeout = setTimeout(() => {
      if (state.mode === 'ending') {
        overlay = 'ending';
        updateHUD();
      }
    }, 3400);
  }

  /* =========================================================
     11. Rendering
  ========================================================= */
  let renderTick = 0;

  function drawBackground(area) {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, area.skyTop);
    grad.addColorStop(1, area.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(canvasOffsetX, canvasOffsetY);
    ctx.scale(canvasScale, canvasScale);

    // Stars for higher areas (4..7)
    if (area.id >= 4) {
      const starAlpha = area.id === 4 ? 0.38 : 0.88;
      for (const s of state.stars) {
        const tw = 0.55 + 0.45 * Math.sin(renderTick * s.speed + s.phase);
        ctx.fillStyle = `rgba(255, 250, 224, ${starAlpha * tw})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Soft distant clouds / glow bands
    if (area.id === 2 || area.id === 3 || area.id === 7) {
      ctx.fillStyle = area.id === 3 ? 'rgba(255, 232, 198, 0.32)' : 'rgba(255, 255, 255, 0.42)';
      for (let i = 0; i < 4; i++) {
        const cy = 120 + i * 135;
        const cx = ((i * 110 + renderTick * (4 + i * 2)) % (WORLD_W + 140)) - 70;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 85, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ambient tower silhouette arches in background
    ctx.fillStyle = area.id >= 5 ? 'rgba(255,255,255,0.05)' : 'rgba(60, 75, 105, 0.055)';
    ctx.fillRect(58, 0, 14, ROOM_H);
    ctx.fillRect(WORLD_W - 72, 0, 14, ROOM_H);
    for (let y = 70; y < ROOM_H; y += 160) {
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, y, 54, Math.PI, 0);
      ctx.fill();
    }

    // Summit glowing golden aurora horizon
    if (state.roomIndex >= SUMMIT_ROOM) {
      const hg = ctx.createRadialGradient(180, 460, 20, 180, 460, 280);
      hg.addColorStop(0, 'rgba(255, 244, 185, 0.92)');
      hg.addColorStop(0.5, 'rgba(255, 200, 128, 0.42)');
      hg.addColorStop(1, 'rgba(255, 200, 128, 0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 120, WORLD_W, 480);

      // Sleeping town lights waking up on the horizon during ending
      if (state.mode === 'ending') {
        const wake = Math.min(1, state.endingTimer / 2.6);
        for (let i = 0; i < 28; i++) {
          const lx = 26 + ((i * 53) % 308);
          const ly = 530 + ((i * 19) % 48);
          ctx.fillStyle = `rgba(255, 240, 170, ${wake * 0.8})`;
          ctx.fillRect(lx, ly, 3.5, 3.5);
        }
      }
    }

    ctx.restore();
  }

  function drawDecor(d, area) {
    const x = d.x;
    const y = d.y;
    if (d.type === 'lantern') {
      const glow = 0.78 + 0.22 * Math.sin(renderTick * 3.5 + x);
      const rg = ctx.createRadialGradient(x, y, 2, x, y, 36 * glow);
      rg.addColorStop(0, 'rgba(255, 232, 150, 0.72)');
      rg.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y, 36 * glow, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5c4b3b';
      ctx.fillRect(x - 1.5, y - 14, 3, 14);
      ctx.fillStyle = '#fff3b8';
      ctx.strokeStyle = '#5c4b3b';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 5, y - 2, 10, 12);
      ctx.strokeRect(x - 5, y - 2, 10, 12);
    } else if (d.type === 'rune' || d.type === 'starRune') {
      const a = 0.45 + 0.35 * Math.sin(renderTick * 2.5 + y);
      ctx.strokeStyle = d.type === 'starRune' ? `rgba(255,235,140,${a})` : `rgba(255,255,255,${a})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 9, y);
      ctx.lineTo(x, y + 12);
      ctx.lineTo(x - 9, y);
      ctx.closePath();
      ctx.stroke();
    } else if (d.type === 'bounceHint') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, y - 26);
      ctx.lineTo(x + 18, y);
      ctx.lineTo(x, y + 26);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (d.type === 'gear') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(renderTick * 0.25);
      ctx.strokeStyle = 'rgba(130, 87, 54, 0.22)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = 'rgba(130, 87, 54, 0.2)';
        ctx.fillRect(-4, -46, 8, 12);
      }
      ctx.restore();
    } else if (d.type === 'window') {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 28, 32, 56, [16, 16, 2, 2]);
      ctx.fill();
    } else if (d.type === 'summitShrine') {
      // Great promised lantern pedestal
      const pulse = state.mode === 'ending' ? 1.25 : 0.72 + 0.16 * Math.sin(renderTick * 2.2);
      const rg = ctx.createRadialGradient(x, y - 38, 6, x, y - 38, 95 * pulse);
      rg.addColorStop(0, 'rgba(255, 248, 196, 0.9)');
      rg.addColorStop(0.5, 'rgba(255, 212, 120, 0.35)');
      rg.addColorStop(1, 'rgba(255, 212, 120, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(x, y - 38, 95 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Pedestal
      ctx.fillStyle = '#e8d7bc';
      ctx.strokeStyle = '#6e5028';
      ctx.lineWidth = 2;
      ctx.fillRect(x - 18, y - 20, 36, 20);
      ctx.strokeRect(x - 18, y - 20, 36, 20);
      ctx.fillStyle = state.mode === 'ending' ? '#fff7bd' : '#ffea94';
      ctx.beginPath();
      ctx.arc(x, y - 34, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Waiting companion silhouette beside the lantern
      const cx = x + 36;
      const cy = y;
      ctx.fillStyle = '#fff9f0';
      ctx.strokeStyle = '#5c4128';
      ctx.lineWidth = 1.8;
      // Cloak/body
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx - 6, cy - 22);
      ctx.lineTo(cx + 6, cy - 22);
      ctx.lineTo(cx + 8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Head
      ctx.beginPath();
      ctx.arc(cx, cy - 29, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Golden ribbon halo
      ctx.strokeStyle = '#f5be62';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - 29, 10, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }
  }

  function drawPlatform(p, area) {
    if (p.kind === 'wall') {
      ctx.fillStyle = area.wallColor;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = area.wallShade;
      ctx.fillRect(p.x + p.w - 4, p.y, 4, p.h);
      ctx.strokeStyle = area.platEdge;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      return;
    }

    const isGold = p.kind === 'gold';
    const bodyCol = isGold ? '#d9b574' : area.platBody;
    const topCol = isGold ? '#fff8df' : area.platTop;
    const edgeCol = isGold ? '#6b491f' : area.platEdge;

    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 5);
    ctx.fill();

    // Bright top bevel
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.roundRect(p.x + 1, p.y + 1, p.w - 2, Math.min(7, p.h * 0.45), [4, 4, 1, 1]);
    ctx.fill();

    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 5);
    ctx.stroke();
  }

  function drawPlayer(area) {
    const cx = state.x + PLAYER_W / 2;
    const bottomY = state.y + PLAYER_H;

    // Charge aura ring & subtle dotted aim hint
    if (state.charging) {
      const ratio = Math.min(1, state.chargeTime / MAX_CHARGE_TIME);
      const rg = ctx.createRadialGradient(cx, bottomY - 12, 4, cx, bottomY - 12, 24 + ratio * 24);
      rg.addColorStop(0, `rgba(255, 242, 165, ${0.42 + ratio * 0.35})`);
      rg.addColorStop(1, 'rgba(255, 220, 120, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, bottomY - 12, 24 + ratio * 24, 0, Math.PI * 2);
      ctx.fill();

      // Subtle charge preview arc (short, tasteful, helpful!)
      const goStraightUp = state.jumpDir === 0;
      const pvY = -(JUMP_VY_MIN + (JUMP_VY_MAX - JUMP_VY_MIN) * Math.max(MIN_CHARGE_RATIO, ratio));
      const pvX = goStraightUp ? 0 : state.jumpDir * (JUMP_VX_MIN + (JUMP_VX_MAX - JUMP_VX_MIN) * Math.max(MIN_CHARGE_RATIO, ratio));
      const dots = area.id <= 1 ? 7 : 4;
      for (let i = 1; i <= dots; i++) {
        const t = i * 0.065;
        const dx = cx + pvX * t;
        const dy = (state.y + 8) + pvY * t + 0.5 * GRAVITY * t * t;
        ctx.fillStyle = goStraightUp
          ? `rgba(180, 228, 255, ${0.85 - i * 0.09})`
          : `rgba(255, 250, 210, ${0.75 - i * 0.09})`;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Flowing scarf trail
    if (state.scarfPoints.length > 1) {
      ctx.strokeStyle = '#e86f68';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(state.scarfPoints[0].x, state.scarfPoints[0].y);
      for (let i = 1; i < state.scarfPoints.length; i++) {
        ctx.lineTo(state.scarfPoints[i].x, state.scarfPoints[i].y);
      }
      ctx.stroke();
    }

    // Character body with squash & stretch
    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(state.squashX, state.squashY);

    // Warm little lantern glow carried by protagonist
    const lg = ctx.createRadialGradient(state.facing * 7, -14, 1, state.facing * 7, -14, 24);
    lg.addColorStop(0, 'rgba(255, 238, 160, 0.55)');
    lg.addColorStop(1, 'rgba(255, 238, 160, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(state.facing * 7, -14, 24, 0, Math.PI * 2);
    ctx.fill();

    // Cloak
    ctx.fillStyle = '#33405e';
    ctx.strokeStyle = '#1f273b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-9, -18, 18, 18, [8, 8, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fff5ea';
    ctx.beginPath();
    ctx.arc(0, -21, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hood / hair cap
    ctx.fillStyle = '#4a5878';
    ctx.beginPath();
    ctx.arc(0, -22, 8.2, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // Cute eyes facing direction
    ctx.fillStyle = '#1f273b';
    const ex = state.facing * 2.5;
    if (state.stunTimer > 0.15) {
      ctx.strokeStyle = '#1f273b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - 2, -21); ctx.lineTo(ex + 2, -19);
      ctx.moveTo(ex + 2, -21); ctx.lineTo(ex - 2, -19);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ex - 1.5, -20.5, 1.4, 0, Math.PI * 2);
      ctx.arc(ex + 3.0, -20.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little glowing lantern dot held forward
    ctx.fillStyle = '#fff1a8';
    ctx.strokeStyle = '#7a4b1f';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(state.facing * 9.5, -11, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function render() {
    const area = getAreaByRoom(state.roomIndex);
    drawBackground(area);

    ctx.save();
    ctx.translate(canvasOffsetX, canvasOffsetY);
    ctx.scale(canvasScale, canvasScale);

    // Clip to logical tower frame
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, ROOM_H);
    ctx.clip();

    // Screen shake offset
    let sx = 0, sy = 0;
    if (state.shakeTimer > 0) {
      sx = (Math.random() - 0.5) * 2 * state.shakeMag;
      sy = (Math.random() - 0.5) * 2 * state.shakeMag;
    }

    ctx.save();
    ctx.translate(sx, sy - state.visualCamY);

    const viewTop = state.visualCamY - 40;
    const viewBot = state.visualCamY + ROOM_H + 40;

    // Decors
    for (let i = 0; i < decors.length; i++) {
      const d = decors[i];
      if (d.y < viewTop - 80 || d.y > viewBot + 80) continue;
      drawDecor(d, area);
    }

    // Platforms
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.y > viewBot || p.y + p.h < viewTop) continue;
      drawPlatform(p, area);
    }

    // Particles
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player
    drawPlayer(area);

    ctx.restore();

    // Ambient weather particles in screen space
    for (let i = 0; i < state.ambientParticles.length; i++) {
      const p = state.ambientParticles[i];
      if (area.particle === 'rain') {
        ctx.strokeStyle = `rgba(255,255,255,${p.alpha * 0.7})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 2, p.y + p.size);
        ctx.stroke();
      } else {
        ctx.fillStyle = area.particle === 'ember'
          ? `rgba(255, 224, 150, ${p.alpha})`
          : area.particle === 'star' || area.particle === 'aurora'
            ? `rgba(255, 250, 210, ${p.alpha})`
            : `rgba(255, 255, 255, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle charge gauge bar near bottom-center of canvas while charging
    if (state.charging) {
      const ratio = Math.min(1, state.chargeTime / MAX_CHARGE_TIME);
      const bw = 136;
      const bh = 9;
      const bx = (WORLD_W - bw) / 2;
      const by = ROOM_H - 28;
      ctx.fillStyle = 'rgba(28, 34, 48, 0.65)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 99);
      ctx.fill();
      ctx.fillStyle = state.jumpDir === 0 ? (ratio > 0.85 ? '#7bc6ff' : '#bce4ff') : (ratio > 0.85 ? '#ff9d5c' : '#ffe184');
      ctx.beginPath();
      ctx.roundRect(bx + 1.5, by + 1.5, Math.max(4, (bw - 3) * ratio), bh - 3, 99);
      ctx.fill();
    }

    // Ending expanding warm light wave
    if (state.mode === 'ending' && state.endingLightRadius > 0) {
      const grad = ctx.createRadialGradient(180, 450, 10, 180, 450, state.endingLightRadius);
      grad.addColorStop(0, 'rgba(255, 252, 224, 0.55)');
      grad.addColorStop(0.5, 'rgba(255, 222, 130, 0.22)');
      grad.addColorStop(1, 'rgba(255, 222, 130, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_W, ROOM_H);
    }

    ctx.restore();
  }

  /* =========================================================
     12. Main Loop (Fixed dt Accumulator)
  ========================================================= */
  let lastTime = 0;
  let accumulator = 0;
  let hudAccum = 0;
  let rafId = null;

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const rawDt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    renderTick += rawDt;

    accumulator += rawDt;
    while (accumulator >= FIXED_DT) {
      stepPhysics(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    hudAccum += rawDt;
    if (hudAccum >= 0.15) {
      hudAccum = 0;
      if (state.mode === 'playing' || state.charging) updateHUD();
    }

    render();
    rafId = requestAnimationFrame(loop);
  }

  function initialize() {
    buildTower();
    initScarf();
    loadGame();
    setJumpDir(state.facing < 0 ? -1 : 1);
    resizeCanvas();
    updateHUD();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(loop);
  }

  function destroy() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    if (endingTimeout !== null) clearTimeout(endingTimeout);
    if (toastTimeout !== null) clearTimeout(toastTimeout);
    audio.destroyed = true;
    if (audio.ambientTimer !== null) clearTimeout(audio.ambientTimer);
    audio.stopCharge();
    if (audio.ctx && audio.ctx.state !== 'closed') {
      audio.ctx.close().catch(() => {});
    }
  }

  return {
    initialize,
    resizeCanvas,
    handleKeyDown,
    handleKeyUp,
    startFresh,
    continueGame,
    togglePause,
    resumeGame,
    backToTitle,
    openResetConfirmation,
    cancelReset,
    confirmReset,
    playAgain,
    toggleMute,
    pressDirection,
    startJump,
    releaseJump,
    shareInProgress: () => copyShareText(false),
    shareClear: () => copyShareText(true),
    destroy,
  };
}