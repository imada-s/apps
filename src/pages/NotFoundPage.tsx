import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';

export default function NotFoundPage() {
  return (
    <main className="not-found-page">
      <h1>ページが見つかりません</h1>
      <Link to={ROUTES.kisaragi}>ホームへ戻る</Link>
    </main>
  );
}
