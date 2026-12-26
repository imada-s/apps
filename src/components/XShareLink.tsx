import type { ReactNode } from 'react';
import { createXIntentUrl } from '../utils/xShare';

interface XShareLinkProps {
  text: string;
  route: string;
  children: ReactNode;
  className?: string;
}

export default function XShareLink({ text, route, children, className = '' }: XShareLinkProps) {
  return (
    <a
      className={`site-x-share-link${className ? ` ${className}` : ''}`}
      href={createXIntentUrl(text, route)}
      target="_blank"
      rel="noopener noreferrer"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {children}
    </a>
  );
}
