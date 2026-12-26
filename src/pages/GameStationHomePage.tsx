import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import '../styles/game-station-home.css';

const gameGroups = [
  {
    genre: 'アクション',
    games: [
      {
        route: ROUTES.genkaiFlappy,
        title: '限界フラッピー',
        description: 'ワンタップで限界に挑む、シンプル高難度ゲーム。',
      },
      {
        route: ROUTES.stardustTower,
        title: '星屑の塔と約束の灯',
        description: 'ジャンプを重ね、約束の灯が待つ塔の頂上へ。',
      },
    ],
  },
  {
    genre: 'ミニゲーム',
    games: [
      {
        route: ROUTES.earthTest,
        title: '地球人適性検査',
        description: '8つの試験に合格して、地球人代表を目指そう。',
      },
    ],
  },
  {
    genre: 'ストーリー',
    games: [
      {
        route: ROUTES.kisaragi,
        title: 'きさらぎ駅からの脱出',
        description: '見知らぬ駅から、美咲との会話をたどって脱出しよう。',
      },
    ],
  },
  {
    genre: 'カードバトル',
    games: [
      {
        route: ROUTES.osbt,
        title: 'おさバト',
        description: '日本各地の魚たちと戦う、戦略カードバトル。',
      },
    ],
  },
];

export default function GameStationHomePage() {
  useEffect(() => {
    document.title = 'Game Station';
  }, []);

  return (
    <main className="game-station-home">
      <div className="game-station-home-inner">
        <header className="game-station-hero">
          <div className="game-station-kicker"><span /> GAME STATION</div>
          <h1>気になるゲームを、<br />ここから。</h1>
        </header>

        <div className="game-station-groups">
          {gameGroups.map((group) => (
            <section className="game-station-group" aria-label={group.genre} key={group.genre}>
              <h2>{group.genre}</h2>
              <div className={`game-station-list${group.games.length > 1 ? ' has-multiple-games' : ''}`}>
                {group.games.map((game) => (
                  <Link className="game-station-card" to={game.route} key={game.route}>
                    <span className="game-station-card-content">
                      <span className="game-station-card-title">{game.title}</span>
                      <span className="game-station-card-description">{game.description}</span>
                    </span>
                    <span className="game-station-play" aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
        <footer className="game-station-footer">Game Station <span>·</span> いつでも、気軽にゲームを。</footer>
      </div>
    </main>
  );
}
