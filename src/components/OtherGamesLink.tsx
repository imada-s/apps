import { Link } from 'react-router-dom';

interface OtherGamesLinkProps {
  className?: string;
}

export default function OtherGamesLink({ className = '' }: OtherGamesLinkProps) {
  return (
    <Link
      className={`other-games-link${className ? ` ${className}` : ''}`}
      to="/"
      aria-label="その他のゲームはこちら"
      title="その他のゲームはこちら"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <span>その他のゲームはこちら</span>
    </Link>
  );
}
