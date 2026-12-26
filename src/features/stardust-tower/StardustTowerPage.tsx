import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import OtherGamesLink from '../../components/OtherGamesLink';
import XShareLink from '../../components/XShareLink';
import { createTowerEngine, type TowerEngine, type TowerUiState } from './towerEngine';
import './stardust-tower.css';

const INITIAL_STATE: TowerUiState = {
  overlay: 'title',
  mode: 'title',
  hasSave: false,
  areaName: 'Area 1 薄明の石段',
  areaDot: '#d8c5b4',
  skyTop: '#dbe7f6',
  skyBot: '#f7eee5',
  elapsedTime: '00:00',
  jumps: 0,
  falls: 0,
  altitude: 0,
  muted: false,
  direction: 1,
  charging: false,
  chargePercent: 0,
  jumpLabel: '↗ JUMP',
  monologueText: '',
  monologueVisible: false,
  dropBannerText: '',
  dropBannerVisible: false,
  toast: '',
  menuTime: '00:00',
  menuArea: '1 / 7',
  menuJumps: '0',
  menuFalls: '0 / 0m',
  endingTime: '00:00',
  endingJumps: '0',
  endingFalls: '0',
  endingMaxFall: '0m',
};

export default function StardustTowerPage() {
  const [ui, setUi] = useState(INITIAL_STATE);
  const [pressedDirection, setPressedDirection] = useState<-1 | 0 | 1 | null>(null);
  const [jumpPressed, setJumpPressed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TowerEngine | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const previousTitle = document.title;
    const engine = createTowerEngine(stage, canvas, setUi);
    engineRef.current = engine;
    document.title = '星屑の塔と約束の灯';
    engine.initialize();

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(engine.resizeCanvas)
      : null;
    if (observer) observer.observe(stage);
    else window.addEventListener('resize', engine.resizeCanvas);

    const handleKeyDown = (event: KeyboardEvent) => engine.handleKeyDown(event);
    const handleKeyUp = (event: KeyboardEvent) => engine.handleKeyUp(event);
    const handleBlur = () => {
      engine.releaseJump();
      setJumpPressed(false);
      setPressedDirection(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', engine.resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      engine.destroy();
      engineRef.current = null;
      document.title = previousTitle;
    };
  }, []);

  const themeStyle = {
    '--shell-top': ui.skyTop,
    '--shell-bot': ui.skyBot,
  } as CSSProperties;

  const setDirection = (event: PointerEvent<HTMLButtonElement>, direction: -1 | 0 | 1) => {
    event.preventDefault();
    setPressedDirection(direction);
    engineRef.current?.pressDirection(direction);
  };
  const releaseDirection = () => setPressedDirection(null);
  const startJump = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setJumpPressed(true);
    engineRef.current?.startJump();
  };
  const releaseJump = (event?: PointerEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    setJumpPressed(false);
    engineRef.current?.releaseJump();
  };

  return (
    <main className="stardust-root" style={themeStyle}>
      <header className="hud-bar">
        <div className="hud-left">
          <div className="area-tag">
            <span className="area-dot" style={{ background: ui.areaDot }} />
            <span>{ui.areaName}</span>
          </div>
          <div className="hud-metrics">
            <span>{ui.elapsedTime}</span>
            <span>跳 {ui.jumps}</span>
            <span>落 {ui.falls}</span>
          </div>
        </div>
        <div className="hud-actions">
          <XShareLink route="/stardust-tower" text="『星屑の塔と約束の灯』に挑戦中！約束の灯が待つ塔の頂上を目指そう。 #星屑の塔と約束の灯">𝕏</XShareLink>
          <button className="icon-btn" type="button" aria-label="サウンド切替" title="サウンド切替" onClick={() => engineRef.current?.toggleMute()}>
            {ui.muted ? (
              <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="22" y1="9" x2="16" y2="15" /><line x1="16" y1="9" x2="22" y2="15" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.8 5.2a9 9 0 0 1 0 13.6" /></svg>
            )}
          </button>
          <button className="icon-btn" type="button" aria-label="メニュー" title="メニュー" onClick={() => engineRef.current?.togglePause()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="5" y1="8" x2="19" y2="8" /><line x1="5" y1="12" x2="19" y2="12" /><line x1="5" y1="16" x2="19" y2="16" /></svg>
          </button>
        </div>
      </header>

      <section className="stage-wrap" ref={stageRef}>
        <canvas ref={canvasRef} id="gameCanvas" aria-label="星屑の塔のゲーム画面" />
        <div className="alt-badge">{ui.altitude}%</div>
        <div className="alt-gauge" aria-hidden="true">
          <div className="alt-fill" style={{ height: `${ui.altitude}%` }} />
        </div>
        <div className={`drop-banner${ui.dropBannerVisible ? ' show' : ''}`} aria-live="polite">{ui.dropBannerText}</div>
        <div className={`monologue${ui.monologueVisible ? ' show' : ''}`} aria-live="polite">{ui.monologueText}</div>

        {ui.overlay === 'title' && (
          <section className="title-screen" aria-label="タイトル">
            <div className="ts-sky">
              <div className="ts-stars" />
              <div className="ts-shooting-star" />
              <div className="ts-aurora" />
              <div className="ts-moon-glow" />
              <svg className="ts-tower" viewBox="0 0 360 440" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
                <defs>
                  <linearGradient id="towerGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2c355c" stopOpacity="0.96" />
                    <stop offset="60%" stopColor="#191f3a" stopOpacity="0.98" />
                    <stop offset="100%" stopColor="#111528" stopOpacity="1" />
                  </linearGradient>
                  <radialGradient id="beaconGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#fff8cf" stopOpacity="1" />
                    <stop offset="30%" stopColor="#ffd578" stopOpacity="0.62" />
                    <stop offset="100%" stopColor="#ffd578" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffeaa0" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#ffeaa0" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <polygon points="180,62 96,0 264,0" fill="url(#beamGrad)" />
                <circle cx="180" cy="68" r="56" fill="url(#beaconGlow)" className="ts-pulse" />
                <path d="M0 390 Q70 330 140 365 T280 350 T360 385 L360 440 L0 440 Z" fill="#171d36" opacity="0.72" />
                <path d="M0 410 Q95 360 180 390 T360 395 L360 440 L0 440 Z" fill="#101528" opacity="0.92" />
                <path d="M180 56 L191 96 L206 96 L202 142 L214 148 L210 218 L224 226 L220 310 L236 318 L238 440 L122 440 L124 318 L140 310 L136 226 L150 218 L146 148 L158 142 L154 96 L169 96 Z" fill="url(#towerGrad)" />
                <path d="M174 128 Q180 116 186 128 L186 142 L174 142 Z" fill="#ffdf94" opacity="0.72" />
                <path d="M175 198 Q180 188 185 198 L185 210 L175 210 Z" fill="#ffdf94" opacity="0.35" />
                <path d="M173 280 Q180 268 187 280 L187 294 L173 294 Z" fill="#ffdf94" opacity="0.24" />
                <circle cx="180" cy="68" r="5.5" fill="#fffbe0" />
                <circle cx="108" cy="404" r="14" fill="url(#beaconGlow)" opacity="0.7" />
                <rect x="103" y="403" width="6" height="10" rx="2.5" fill="#fff2cc" />
                <circle cx="106" cy="400" r="3.4" fill="#fff2cc" />
                <circle cx="42" cy="416" r="1.6" fill="#ffd98a" opacity="0.65" />
                <circle cx="56" cy="412" r="1.2" fill="#ffd98a" opacity="0.45" />
                <circle cx="314" cy="419" r="1.2" fill="#ffd98a" opacity="0.4" />
                <circle cx="332" cy="411" r="1.7" fill="#ffd98a" opacity="0.6" />
              </svg>
              <div className="ts-motes" aria-hidden="true">
                {Array.from({ length: 8 }, (_, index) => <span key={index} />)}
              </div>
            </div>
            <div className="ts-content">
              <div className="ts-top">
                <div className="ts-en">STARDUST TOWER</div>
                <h1 className="ts-title">星屑の塔と<br />約束の灯</h1>
                <div className="ts-divider"><span>✦</span></div>
                <p className="ts-copy">消えた街に、もう一度あの灯りを。</p>
              </div>
              <div className="ts-bottom">
                <button className="ts-cta" type="button" onClick={() => engineRef.current?.startFresh()}>
                  <span className="ts-cta-glow" />
                  <span className="ts-cta-text">{ui.hasSave ? '最初から登る' : '登り始める'}</span>
                </button>
                {ui.hasSave && (
                  <button className="ts-cta-sub" type="button" onClick={() => engineRef.current?.continueGame()}>
                    続きから再開
                  </button>
                )}
                <div className="ts-hint">← ↑ → で方向を選び、長押しで跳ぶ</div>
                <OtherGamesLink className="tower-other-games" />
              </div>
            </div>
          </section>
        )}

        {ui.overlay === 'menu' && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="ポーズ・記録">
            <div className="title-card">
              <div className="title-kicker">ポーズ・記録</div>
              <h2 className="game-title" style={{ fontSize: 20 }}>進行状況</h2>
              <div className="stats-grid">
                <Stat label="プレイ時間" value={ui.menuTime} />
                <Stat label="到達エリア" value={ui.menuArea} />
                <Stat label="総ジャンプ" value={ui.menuJumps} />
                <Stat label="総落下 / 最大" value={ui.menuFalls} />
              </div>
              <div className="menu-list">
                <button className="primary-btn" type="button" onClick={() => engineRef.current?.resumeGame()}>塔へ戻る</button>
                <button className="secondary-btn" type="button" onClick={() => engineRef.current?.shareInProgress()}>現在の記録をXに投稿</button>
                <button className="secondary-btn danger-btn" type="button" onClick={() => engineRef.current?.openResetConfirmation()}>最初からやり直す</button>
              </div>
              <div className="save-note">着地するたびに自動でセーブされています</div>
            </div>
          </div>
        )}

        {ui.overlay === 'reset' && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="リセット確認">
            <div className="title-card">
              <div className="title-kicker" style={{ background: '#ffe6ea', borderColor: '#e89aa5', color: '#9e2a3b' }}>確認</div>
              <h2 className="game-title" style={{ fontSize: 19, marginBottom: 8 }}>最初からやり直しますか？</h2>
              <p className="prologue-text" style={{ marginBottom: 14 }}>現在の位置・ジャンプ数・プレイ時間などのセーブデータをすべてリセットします。</p>
              <button className="secondary-btn danger-btn" type="button" style={{ marginTop: 0 }} onClick={() => engineRef.current?.confirmReset()}>リセットして最初から</button>
              <button className="secondary-btn" type="button" onClick={() => engineRef.current?.cancelReset()}>キャンセル</button>
            </div>
          </div>
        )}

        {ui.overlay === 'ending' && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="登頂達成" style={{ background: 'rgba(255,246,225,0.72)' }}>
            <div className="title-card ending-card">
              <div className="title-kicker" style={{ background: '#fff', borderColor: '#e3a854', color: '#8c5412' }}>登頂達成</div>
              <h2 className="game-title" style={{ fontSize: 21 }}>約束の灯が、街を照らした</h2>
              <p className="prologue-text" style={{ background: 'rgba(255,255,255,0.75)', borderColor: '#edd3a6', margin: '10px 0' }}>
                「……おかえり。<br />待ってたよ。ずっと、信じてた。」
              </p>
              <div className="stats-grid">
                <Stat label="総プレイ時間" value={ui.endingTime} />
                <Stat label="総ジャンプ回数" value={ui.endingJumps} />
                <Stat label="総落下回数" value={ui.endingFalls} />
                <Stat label="最大落下距離" value={ui.endingMaxFall} />
              </div>
              <button className="x-share-btn" type="button" onClick={() => engineRef.current?.shareClear()}>𝕏 登頂記録を投稿</button>
              <button className="secondary-btn" type="button" onClick={() => engineRef.current?.playAgain()}>最初からもう一度登る</button>
            </div>
          </div>
        )}
      </section>

      <div className="controls">
        <div className="ctrl-dir-row">
          <button
            className={`ctrl-btn ctrl-dir${ui.direction === -1 ? ' active' : ''}${pressedDirection === -1 ? ' pressed' : ''}`}
            type="button"
            aria-label="左向きにセット"
            onPointerDown={(event) => setDirection(event, -1)}
            onPointerUp={releaseDirection}
            onPointerCancel={releaseDirection}
            onPointerLeave={releaseDirection}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
            <span className="ctrl-sub">左</span>
          </button>
          <button
            className={`ctrl-btn ctrl-dir${ui.direction === 0 ? ' active' : ''}${pressedDirection === 0 ? ' pressed' : ''}`}
            type="button"
            aria-label="真上向きにセット"
            onPointerDown={(event) => setDirection(event, 0)}
            onPointerUp={releaseDirection}
            onPointerCancel={releaseDirection}
            onPointerLeave={releaseDirection}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5" /><polyline points="6 11 12 5 18 11" /></svg>
            <span className="ctrl-sub">真上</span>
          </button>
          <button
            className={`ctrl-btn ctrl-dir${ui.direction === 1 ? ' active' : ''}${pressedDirection === 1 ? ' pressed' : ''}`}
            type="button"
            aria-label="右向きにセット"
            onPointerDown={(event) => setDirection(event, 1)}
            onPointerUp={releaseDirection}
            onPointerCancel={releaseDirection}
            onPointerLeave={releaseDirection}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
            <span className="ctrl-sub">右</span>
          </button>
        </div>
        <button
          className={`ctrl-btn ctrl-jump${jumpPressed || ui.charging ? ' pressed' : ''}`}
          type="button"
          aria-label="長押しジャンプ"
          onPointerDown={startJump}
          onPointerUp={releaseJump}
          onPointerCancel={releaseJump}
          onPointerLeave={releaseJump}
        >
          <span className="jump-charge-fill" style={{ width: `${ui.chargePercent}%` }} />
          <span className="ctrl-label-z">{ui.jumpLabel}</span>
          <span className="ctrl-sub">長押しして離す</span>
        </button>
        <div className="hint-strip">PC: ←/↑/→ で方向選択 ・ Space 長押しでジャンプ</div>
      </div>
      <div className={`toast${ui.toast ? ' show' : ''}`} role="status" aria-live="polite">{ui.toast}</div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-box">
      <div className="stat-label">{label}</div>
      <div className="stat-val">{value}</div>
    </div>
  );
}
