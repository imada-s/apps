import { HashRouter, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import KisaragiEscapePage from '../pages/KisaragiEscapePage';
import NotFoundPage from '../pages/NotFoundPage';

export default function AppRouter() {
  return (
    <HashRouter>
      <Routes>
        <Route path={ROUTES.kisaragi} element={<KisaragiEscapePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </HashRouter>
  );
}
