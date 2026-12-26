import { useEffect, useRef, useState } from 'react';
import { Grid2X2, Info, Play, Volume2, VolumeX } from 'lucide-react';
import OtherGamesLink from '../components/OtherGamesLink';
import XShareLink from '../components/XShareLink';
import {
  createEarthTestEngine,
  type EarthTestEngine,
  type EarthTestUiState,
} from '../features/earth-test/earthTestEngine';
import '../styles/earth-test-page.css';
import '../features/earth-test/earthTest.css';

const INITIAL_STATE: EarthTestUiState = {
  screen: 'title',
  stats: { bestStage: 0, clears: 0 },
  muted: false,
  stageLabel: 'TEST 1 / 8',
  gameTitle: 'No.01',
  instruction: '指示を待て',
  showTimer: true,
  timerPercent: 100,
  stepIndex: 0,
  overlay: null,
  toast: '',
};

export default function EarthTestPage() {
  const [ui, setUi] = useState(INITIAL_STATE);
  const [category, setCategory] = useState('ALL');
  const [toast, setToast] = useState('');
  const engineRef = useRef<EarthTestEngine | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createEarthTestEngine(canvas, (update) => {
      const { toast: nextToast, ...stateUpdate } = update;
      setUi((current) => ({ ...current, ...stateUpdate }));
      if (nextToast) {
        setToast(nextToast);
        if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = window.setTimeout(() => setToast(''), 2000);
      }
    });
    engineRef.current = engine;
    document.title = '地球人適性検査 ― EARTH TEST ―';
    engine.initialize();

    const canvasWrap = canvas.parentElement;
    const observer = canvasWrap && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(engine.resizeCanvas)
      : null;
    if (canvasWrap && observer) observer.observe(canvasWrap);
    else window.addEventListener('resize', engine.resizeCanvas);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', engine.resizeCanvas);
      engine.destroy();
      engineRef.current = null;
      if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const engine = engineRef.current;
  const games = engine?.getGames() ?? [];
  const categories = engine?.getCategories() ?? [];
  const filteredGames = games.filter((game) => category === 'ALL' || game.cat === category);

  const toggleMute = () => engineRef.current?.toggleMute();
  const renderSoundButton = (compact = false) => (
    <button
      className={`icon-btn${compact ? ' round' : ''}`}
      aria-label="サウンド切替"
      onClick={toggleMute}
    >
      {ui.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      {!compact && <span>{ui.muted ? 'SOUND OFF' : 'SOUND ON'}</span>}
    </button>
  );

  return (
    <main className="earth-test-root">
      <section id="title-screen" className={`screen${ui.screen === 'title' ? ' active' : ''}`}>
        <div className="top-bar">
          <span className="brand-tag"><span className="brand-dot" />SECTOR 08 // EARTH TEST</span>
          <div className="site-header-actions">
            <XShareLink route="/earth-test" text="『地球人適性検査』に挑戦中！全8試験に合格して、地球人代表を目指そう。 #EARTH_TEST">
              𝕏
            </XShareLink>
            {renderSoundButton()}
          </div>
        </div>

        <div className="title-body">
          <div className="hero-emblem" aria-hidden="true">
            <svg className="hero-orbit" viewBox="0 0 120 120" fill="none">
              <circle cx="60" cy="60" r="54" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="4 6" />
              <circle cx="60" cy="6" r="3.5" fill="#0284c7" />
              <circle cx="107" cy="87" r="2.5" fill="#d97706" />
            </svg>
            <div className="hero-ufo-wrap">
              <svg width="46" height="46" viewBox="0 0 64 64" fill="none">
                <path d="M22 28C22 20 26.5 14 32 14C37.5 14 42 20 42 28" fill="#bae6fd" stroke="#0f172a" strokeWidth="3" />
                <ellipse cx="32" cy="34" rx="26" ry="10" fill="#fff" stroke="#0f172a" strokeWidth="3" />
                <circle cx="19" cy="34" r="2.8" fill="#0284c7" />
                <circle cx="32" cy="36" r="2.8" fill="#d97706" />
                <circle cx="45" cy="34" r="2.8" fill="#0284c7" />
                <path d="M22 44L17 55H47L42 44" fill="rgba(2,132,199,0.14)" />
              </svg>
            </div>
          </div>

          <div className="title-hero">
            <div className="pill-badge">ALL CLEARを目指せ！全8試験</div>
            <h1>地球人適性検査</h1>
            <p className="title-en">EARTH TEST</p>
            <p className="subtitle">宇宙人に確保されたあなた。<br />地球人代表として、8つの10秒試験に連続合格せよ。</p>
          </div>

          <div className="stats-row">
            <div className="stat-box">
              <div className="stat-label">BEST RECORD</div>
              <div className="stat-val">{ui.stats.bestStage} <span>/ 8</span></div>
            </div>
            <div className="stat-box">
              <div className="stat-label">CERTIFIED</div>
              <div className="stat-val">{ui.stats.clears}</div>
            </div>
          </div>

          <button className="btn btn-primary" onClick={() => engineRef.current?.openIntro()}>
            <Play aria-hidden="true" />検査を開始する（全8問）
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => {
              setCategory('ALL');
              engineRef.current?.openPractice();
            }}
          >
            <Grid2X2 aria-hidden="true" />全30種 個別テスト練習
          </button>

          <div className="rule-note">
            <div className="rule-note-head"><Info aria-hidden="true" />検査プロトコル</div>
            <div className="rule-note-list">
              <span>・全30種類の適性検査からランダムで8問出題</span>
              <span>・1つでも失敗すると<strong>データ不整合で最初からやり直し</strong></span>
              <span>・タップ／長押し／スワイプのみで操作可能</span>
            </div>
          </div>
          <OtherGamesLink />
        </div>
      </section>

      <section id="intro-screen" className={`screen${ui.screen === 'intro' ? ' active' : ''}`}>
        <div className="top-bar">
          <button className="btn btn-secondary btn-sm" onClick={() => engineRef.current?.setScreen('title')}>← 戻る</button>
          <span className="brand-tag mission-tag">MISSION START</span>
        </div>
        <div className="intro-content">
          <div className="intro-badge"><div className="pill-badge">未知との遭遇 // FILE 00</div></div>
          <div className="transmission-card">
            <div className="trans-head">
              <div className="alien-avatar" aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                  <path d="M20 5C11.5 5 6 11.5 6 20C6 27.5 13 35 20 35C27 35 34 27.5 34 20C34 11.5 28.5 5 20 5Z" fill="#fff" stroke="#0f172a" strokeWidth="2.5" />
                  <ellipse cx="14.5" cy="20" rx="3.2" ry="4.5" transform="rotate(-18 14.5 20)" fill="#0f172a" />
                  <ellipse cx="25.5" cy="20" rx="3.2" ry="4.5" transform="rotate(18 25.5 20)" fill="#0f172a" />
                  <circle cx="15.2" cy="18.2" r="1.1" fill="#38bdf8" />
                  <circle cx="24.8" cy="18.2" r="1.1" fill="#38bdf8" />
                </svg>
              </div>
              <div className="trans-meta">
                <div className="trans-role">調査担当官</div>
                <div className="trans-name">宇宙人モニター</div>
              </div>
              <span className="live-pill">LIVE</span>
            </div>
            <div className="trans-body">
              <p><strong>「やあ、地球人！突然だが、君には我々の検査に協力してもらう！」</strong></p>
              <p>我々は遠い惑星からやってきた宇宙人だ。地球への移住を計画しているが、地球人についての知識がまだ足りない。</p>
              <p>そこで君には地球人代表として、<strong>8つの適性検査</strong>を受けてもらいたい。すべて合格すれば、正式な地球人代表として認定しよう！</p>
            </div>
            <div className="trans-alert">※ 1つでも失敗すると検査データに不整合が生じ、TEST 1 からやり直しになります。</div>
          </div>
          <button className="btn btn-accent" onClick={() => engineRef.current?.startRun()}>
            <Play aria-hidden="true" />第1試験を開始する
          </button>
        </div>
      </section>

      <section id="practice-screen" className={`screen${ui.screen === 'practice' ? ' active' : ''}`}>
        <div className="top-bar">
          <button className="btn btn-secondary btn-sm" onClick={() => engineRef.current?.setScreen('title')}>← 戻る</button>
          <span className="practice-heading">全30種 練習モード</span>
        </div>
        <div className="cat-tabs">
          {categories.map((item) => (
            <button
              key={item.id}
              className={`cat-tab${category === item.id ? ' active' : ''}`}
              onClick={() => setCategory(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="game-list">
          {filteredGames.map((game) => (
            <button key={game.id} className="game-item" onClick={() => engineRef.current?.startPractice(game)}>
              <span className="game-num">{String(game.id).padStart(2, '0')}</span>
              <span className="game-item-main">
                <span className="game-item-title">{game.title}</span>
                <span className="game-item-sub">{game.instruction}</span>
              </span>
              <Play className="game-play-icon" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <section id="game-screen" className={`screen${ui.screen === 'game' ? ' active' : ''}`}>
        <div id="hud">
          <div className="hud-top">
            <span className="stage-pill">{ui.stageLabel}</span>
            <div className="step-dots" aria-hidden="true" style={{ display: ui.stageLabel === 'PRACTICE' ? 'none' : 'flex' }}>
              {Array.from({ length: 8 }, (_, index) => (
                <span
                  key={index}
                  className={`step-dot${index < ui.stepIndex ? ' done' : index === ui.stepIndex ? ' current' : ''}`}
                />
              ))}
            </div>
            <span className="hud-title-text">{ui.gameTitle}</span>
            {renderSoundButton(true)}
          </div>
          <div className={`timer-track${ui.showTimer ? '' : ' hidden'}`}>
            <div
              className="timer-fill"
              style={{
                width: `${ui.timerPercent}%`,
                background: ui.timerPercent <= 30 ? '#ef4444' : 'linear-gradient(90deg, #0891b2, #16a34a)',
              }}
            />
          </div>
        </div>
        <div className="instruction-banner">{ui.instruction}</div>
        <div id="canvas-wrap">
          <canvas
            ref={canvasRef}
            onPointerDown={(event) => engineRef.current?.pointerDown(event.nativeEvent)}
            onPointerMove={(event) => engineRef.current?.pointerMove(event.nativeEvent)}
            onPointerUp={(event) => engineRef.current?.pointerUp(event.nativeEvent)}
            onPointerCancel={(event) => engineRef.current?.pointerUp(event.nativeEvent)}
          />
        </div>

        <div className={`overlay${ui.overlay ? ' active' : ''}`}>
          {ui.overlay && (
            <>
              <div className="ov-badge-wrap">{ui.overlay.emoji}</div>
              <h2 className="overlay-title">{ui.overlay.title}</h2>
              {!ui.overlay.hideDescription && <p className="overlay-desc">{ui.overlay.description}</p>}
              {ui.overlay.certificate && (
                <div className="cert-card">
                  <div className="cert-kicker">GALACTIC UNION CERTIFIED</div>
                  <div className="cert-title">銀河系公認・地球人代表認定証</div>
                  <div className="cert-rewards">
                    🏆 地球人代表の称号<br />
                    🥇 宇宙連合公認の金メダル<br />
                    🎁 宇宙人特製の記念品
                  </div>
                  <div className="cert-punchline">
                    <strong>👽 宇宙人「ば、馬鹿な…全8問突破とは！」</strong><br />
                    「これで安心して地球に移住できるぞ！…ところで一つ聞きたい。<strong>地球人はなぜ毎週、月曜日になると元気がなくなるんだ？</strong>」
                  </div>
                </div>
              )}
              <div className="overlay-actions">
                {ui.overlay.buttons.map((button) => (
                  <button key={button.label} className={`btn btn-${button.variant}`} onClick={button.onClick}>
                    {button.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast || 'コピーしました'}</div>
    </main>
  );
}
