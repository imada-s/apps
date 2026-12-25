export interface EarthTestGame {
  id: number;
  cat: string;
  title: string;
  instruction: string;
}

export interface EarthTestCategory {
  id: string;
  label: string;
}

export interface EarthTestAction {
  label: string;
  variant: 'primary' | 'secondary' | 'danger';
  onClick: () => void;
}

export interface EarthTestOverlay {
  emoji: string;
  title: string;
  description: string;
  certificate: boolean;
  hideDescription: boolean;
  buttons: EarthTestAction[];
}

export interface EarthTestUiState {
  screen: 'title' | 'intro' | 'practice' | 'game';
  stats: { bestStage: number; clears: number };
  muted: boolean;
  stageLabel: string;
  gameTitle: string;
  instruction: string;
  showTimer: boolean;
  timerPercent: number;
  stepIndex: number;
  overlay: EarthTestOverlay | null;
  toast: string;
}

export interface EarthTestEngine {
  initialize: () => void;
  resizeCanvas: () => void;
  startRun: () => void;
  startPractice: (game: EarthTestGame) => void;
  openIntro: () => void;
  openPractice: () => void;
  setScreen: (screen: EarthTestUiState['screen']) => void;
  pointerDown: (event: PointerEvent) => void;
  pointerMove: (event: PointerEvent) => void;
  pointerUp: (event: PointerEvent) => void;
  toggleMute: () => void;
  getGames: () => EarthTestGame[];
  getCategories: () => EarthTestCategory[];
  destroy: () => void;
}

export function createEarthTestEngine(
  canvas: HTMLCanvasElement,
  onStateChange: (update: Partial<EarthTestUiState>) => void,
): EarthTestEngine;
