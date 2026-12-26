import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import OtherGamesLink from '../../components/OtherGamesLink';
import XShareLink from '../../components/XShareLink';
import {
  createFlappyEngine,
  type FlappyEngine,
  type FlappyPullResult,
  type FlappySkin,
  type FlappyUiState,
} from './flappyEngine';
import './genkai-flappy.css';

const INITIAL_STATE: FlappyUiState = {
  screen: 'title',
  score: 0,
  scorePop: false,
  bestScore: 0,
  isNewBest: false,
  muted: false,
  points: 0,
  owned: { classic: 1 },
  equipped: 'classic',
  skinCount: 1,
  zone: null,
  gameOver: null,
  gachaOpen: false,
  gachaTab: 'gacha',
  isPulling: false,
  pullResults: [],
  pullAmount: 1,
  capsuleState: 'idle',
  toast: '',
};

interface SkinPreviewProps {
  skin: FlappySkin;
  locked: boolean;
  drawPreview: FlappyEngine['drawSkinPreview'];
}

function SkinPreview({ skin, locked, drawPreview }: SkinPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) drawPreview(canvasRef.current, skin, locked);
  }, [drawPreview, locked, skin]);

  return <canvas ref={canvasRef} width={76} height={60} className="skin-mini-canvas" aria-hidden="true" />;
}

export default function GenkaiFlappyPage() {
  const [ui, setUi] = useState(INITIAL_STATE);
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FlappyEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    if (!frame || !canvas) return;

    const engine = createFlappyEngine(frame, canvas, (update) => {
      setUi((current) => ({ ...current, ...update }));
      if (update.toast) {
        if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => {
          setUi((current) => ({ ...current, toast: '' }));
        }, 1700);
      }
    });
    engineRef.current = engine;
    document.title = '限界フラッピー';
    engine.initialize();

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(engine.resizeCanvas)
      : null;
    if (observer) observer.observe(frame);
    else window.addEventListener('resize', engine.resizeCanvas);

    const handleKeyDown = (event: KeyboardEvent) => engine.handleKeyDown(event);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', engine.resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown);
      engine.destroy();
      engineRef.current = null;
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const drawPreview = useCallback<FlappyEngine['drawSkinPreview']>(
    (previewCanvas, skin, locked) => engineRef.current?.drawSkinPreview(previewCanvas, skin, locked),
    [],
  );

  const skins = engineRef.current?.getSkins() ?? [];
  const isPlaying = ui.screen === 'playing' || ui.screen === 'dying';
  const skinCountText = `${ui.skinCount}/${skins.length}`;

  return (
    <main className="genkai-flappy-root">
      <div className="app-shell">
        <div
          ref={frameRef}
          className="game-frame"
          onPointerDown={(event) => engineRef.current?.handlePointerDown(event.nativeEvent)}
        >
          <canvas ref={canvasRef} id="gameCanvas" aria-label="限界フラッピー ゲーム画面" />

          <div className="hud-top">
            <div className={`zone-pill${ui.zone?.pillClass ? ` ${ui.zone.pillClass}` : ''}${isPlaying ? '' : ' hidden'}`}>
              <span className="zone-dot" />
              <span>{ui.zone?.label ?? 'WARM UP'}</span>
            </div>
            {ui.screen === 'title' && (
              <XShareLink route="/genkai-flappy" text="『限界フラッピー』に挑戦中！30本の壁を越えられるか？ #限界フラッピー">𝕏</XShareLink>
            )}
            <button className="icon-btn" type="button" aria-label="サウンド切替" onClick={() => engineRef.current?.toggleMute()}>
              {ui.muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            </button>
          </div>

          <div className={`score-hud${isPlaying ? '' : ' hidden'}`}>
            <span className={`score-number${ui.scorePop ? ' pop' : ''}`} aria-live="polite">{ui.score}</span>
          </div>

          <section className={`overlay-screen title-screen${ui.screen === 'title' ? '' : ' hidden'}`}>
            <div className="title-header">
              <h1 className="title-logo">限界<span className="accent">フラッピー</span></h1>
            </div>
            <div className="title-footer">
              <div className="title-stats-row">
                <div className="best-chip">
                  <span>BEST</span>
                  <strong>{ui.bestScore}</strong>
                </div>
                <div className="pt-chip">
                  <strong>{ui.points}</strong>
                  <span>PT</span>
                </div>
              </div>
              <button className="bevel-btn bevel-btn-primary" type="button" onClick={() => engineRef.current?.startGame()}>
                スタート
              </button>
              <button className="bevel-btn bevel-btn-gacha" type="button" onClick={() => engineRef.current?.openGacha('gacha')}>
                ガチャ・見た目 ({skinCountText})
              </button>
              <OtherGamesLink className="flappy-other-games flappy-home-link bevel-btn bevel-btn-purple" />
              <div className="tap-hint">タップ / クリック / Space で羽ばたく</div>
            </div>
          </section>

          {ui.gameOver && (
            <section className="overlay-screen gameover-screen">
              <div className="result-card">
                <div className="result-title-row">
                  <h2 className="result-heading">GAME OVER</h2>
                  {ui.gameOver.isNewBest && <span className="new-best-badge">NEW BEST!</span>}
                </div>
                <div className="score-board">
                  <div className="score-box">
                    <div className="score-label">SCORE</div>
                    <div className="score-val">{ui.gameOver.score}</div>
                  </div>
                  <div className="score-box highlight">
                    <div className="score-label">BEST</div>
                    <div className="score-val">{ui.gameOver.bestScore}</div>
                  </div>
                </div>
                <div className="go-pt-bar">
                  <span className="go-pt-gain">
                    {ui.gameOver.earnedPoints > 0
                      ? `+${ui.gameOver.earnedPoints} PT 獲得！`
                      : '+0 PT（まずは1本！）'}
                  </span>
                  <span>所持：<strong>{ui.points}</strong> PT</span>
                </div>
                <div className="comment-bubble">
                  <div className="death-tag">{ui.gameOver.deathTag}</div>
                  <div>{ui.gameOver.deathComment}</div>
                </div>
                <div className="result-actions">
                  <button className="bevel-btn bevel-btn-retry" type="button" onClick={() => engineRef.current?.startGame()}>
                    リトライ
                  </button>
                  <div className="result-sub-actions">
                    <button className="bevel-btn bevel-btn-gacha" type="button" onClick={() => engineRef.current?.openGacha('gacha')}>
                      ガチャ
                    </button>
                    <button className="bevel-btn bevel-btn-share" type="button" onClick={() => engineRef.current?.shareOnX()}>
                      𝕏 Xに投稿する
                    </button>
                  </div>
                </div>
                <button
                  className="bevel-btn bevel-btn-primary flappy-other-games"
                  type="button"
                  onClick={() => engineRef.current?.returnToTitle()}
                >
                  タイトルに戻る
                </button>
              </div>
            </section>
          )}

          {ui.gachaOpen && (
            <div
              className="gacha-modal"
              role="dialog"
              aria-modal="true"
              aria-label="見た目ガチャと図鑑"
              onClick={(event) => {
                if (event.target === event.currentTarget) engineRef.current?.closeGacha();
              }}
            >
              <div className="gacha-panel">
                <div className="gacha-header">
                  <div className="gacha-title">見た目ガチャ</div>
                  <div className="gacha-pt-display"><strong>{ui.points}</strong><span>PT</span></div>
                  <button className="close-btn" type="button" aria-label="閉じる" onClick={() => engineRef.current?.closeGacha()}>×</button>
                </div>
                <div className="gacha-tabs">
                  <button
                    className={`tab-btn${ui.gachaTab === 'gacha' ? ' active' : ''}`}
                    type="button"
                    onClick={() => engineRef.current?.setGachaTab('gacha')}
                  >
                    ガチャ
                  </button>
                  <button
                    className={`tab-btn${ui.gachaTab === 'skins' ? ' active' : ''}`}
                    type="button"
                    onClick={() => engineRef.current?.setGachaTab('skins')}
                  >
                    見た目 ({skinCountText})
                  </button>
                </div>
                <div className="gacha-body">
                  {ui.gachaTab === 'gacha' ? (
                    <div className="gacha-stage">
                      <div className="capsule-box">
                        <div className={`capsule-orb${ui.capsuleState === 'rolling' ? ' shaking' : ''}${ui.capsuleState === 'results' ? ' hidden' : ''}`}>
                          {ui.capsuleState === 'rolling' ? '!' : '?'}
                        </div>
                        <div
                          className={`capsule-hint${ui.capsuleState === 'results' ? ' hidden' : ''}`}
                          style={{ fontSize: 12, fontWeight: 900, color: 'var(--ink-soft)', textAlign: 'center' }}
                        >
                          {ui.capsuleState === 'rolling'
                            ? ui.pullAmount === 5 ? '5連ガチャ抽選中…' : 'ガチャ抽選中…'
                            : <>クリアした本数分 PT が貯まる！<br />全20種類・かぶりアリ</>}
                        </div>
                        <div className={`result-grid${ui.pullResults.length === 0 ? ' hidden' : ''}${ui.pullAmount === 1 ? ' single' : ''}`}>
                          {ui.pullResults.map((result) => (
                            <PullResultCard
                              key={`${result.skin.id}-${result.total}`}
                              result={result}
                              drawPreview={drawPreview}
                              onEquip={() => engineRef.current?.equipSkin(result.skin.id)}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="rate-row">
                        <span className="rate-pill">N 56%</span>
                        <span className="rate-pill r-R">R 27%</span>
                        <span className="rate-pill r-SR">SR 13%</span>
                        <span className="rate-pill r-UR">UR 4%</span>
                      </div>
                      <div className="pull-buttons">
                        <button className="bevel-btn bevel-btn-primary" type="button" disabled={ui.isPulling || ui.points < 20} onClick={() => engineRef.current?.pull(1)}>
                          <span>1連ガチャ</span><span className="pull-btn-sub">20 PT</span>
                        </button>
                        <button className="bevel-btn bevel-btn-purple" type="button" disabled={ui.isPulling || ui.points < 100} onClick={() => engineRef.current?.pull(5)}>
                          <span>5連ガチャ</span><span className="pull-btn-sub">100 PT</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="coll-summary">
                        <span>タップで着せ替え</span>
                        <span>{ui.skinCount} / {skins.length} 解放済み</span>
                      </div>
                      <div className="skin-grid">
                        {skins.map((skin) => {
                          const ownedCount = ui.owned[skin.id] || 0;
                          const locked = ownedCount <= 0;
                          const equipped = ui.equipped === skin.id;
                          return (
                            <button
                              key={skin.id}
                              type="button"
                              className={`skin-slot${locked ? ' locked' : ''}${equipped ? ' equipped' : ''}`}
                              onClick={() => engineRef.current?.equipSkin(skin.id)}
                              aria-label={locked ? `${skin.rar} ???` : `${skin.name}${equipped ? ' 装備中' : ''}`}
                            >
                              {!locked && <span className="skin-count">×{ownedCount}</span>}
                              {equipped && <span className="skin-eq-badge">装備中</span>}
                              <SkinPreview skin={skin} locked={locked} drawPreview={drawPreview} />
                              <span className={`rar-tag rar-${skin.rar}`}>{skin.rar}</span>
                              <span className="skin-name">{locked ? '???' : skin.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className={`toast${ui.toast ? ' show' : ''}`} role="status" aria-live="polite">{ui.toast}</div>
        </div>
      </div>
    </main>
  );
}

interface PullResultCardProps {
  result: FlappyPullResult;
  drawPreview: FlappyEngine['drawSkinPreview'];
  onEquip: () => void;
}

function PullResultCard({ result, drawPreview, onEquip }: PullResultCardProps) {
  const { skin, isNew, total } = result;

  return (
    <button
      type="button"
      className={`pull-card rar-${skin.rar}`}
      onClick={onEquip}
      aria-label={`${skin.name}を装備`}
    >
      <span className={`card-badge${isNew ? '' : ' dup'}`}>{isNew ? 'NEW!' : `かぶり×${total}`}</span>
      <SkinPreview skin={skin} locked={false} drawPreview={drawPreview} />
      <span className={`rar-tag rar-${skin.rar}`}>{skin.rar}</span>
      <span className="skin-name">{skin.name}</span>
    </button>
  );
}
