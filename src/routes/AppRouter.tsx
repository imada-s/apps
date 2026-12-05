import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import KisaragiEscapePage from '../pages/KisaragiEscapePage';
import NotFoundPage from '../pages/NotFoundPage';

export default function AppRouter() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

  return (
    <BrowserRouter basename={basename}>
      <Routes>
        <Route path="/" element={<Navigate to={ROUTES.kisaragi} replace />} />
        <Route path={ROUTES.kisaragi} element={<KisaragiEscapePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
