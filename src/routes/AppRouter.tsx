import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import KisaragiEscapePage from '../pages/KisaragiEscapePage';
import NotFoundPage from '../pages/NotFoundPage';
import OsbtGame from '../features/osbt/OsbtGame';

export default function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Navigate to={ROUTES.kisaragi} replace />} />
        <Route path={ROUTES.kisaragi} element={<KisaragiEscapePage />} />
        <Route path={ROUTES.osbt} element={<OsbtGame />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HashRouter>
  );
}
