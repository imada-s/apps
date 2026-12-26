import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import EarthTestPage from '../pages/EarthTestPage';
import GenkaiFlappyPage from '../features/genkai-flappy/GenkaiFlappyPage';
import KisaragiEscapePage from '../pages/KisaragiEscapePage';
import OsbtGame from '../features/osbt/OsbtGame';
import StardustTowerPage from '../features/stardust-tower/StardustTowerPage';
import GameStationHomePage from '../pages/GameStationHomePage';

export default function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route path={ROUTES.home} element={<GameStationHomePage />} />
        <Route path={ROUTES.kisaragi} element={<KisaragiEscapePage />} />
        <Route path={ROUTES.osbt} element={<OsbtGame />} />
        <Route path={ROUTES.earthTest} element={<EarthTestPage />} />
        <Route path={ROUTES.genkaiFlappy} element={<GenkaiFlappyPage />} />
        <Route path={ROUTES.stardustTower} element={<StardustTowerPage />} />
        <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
      </Routes>
    </HashRouter>
  );
}
