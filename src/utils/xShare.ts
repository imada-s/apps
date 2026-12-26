export function createXIntentUrl(text: string, route: string): string {
  const params = new URLSearchParams({
    text,
    url: `https://game-station.net/#${route}`,
  });
  return `https://twitter.com/intent/tweet?${params.toString()}`;
}

export function openXPost(text: string, route: string): void {
  window.open(createXIntentUrl(text, route), '_blank', 'noopener,noreferrer');
}
