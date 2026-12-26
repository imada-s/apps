export interface FlappySkin {
  id: string;
  name: string;
  rar: 'N' | 'R' | 'SR' | 'UR';
  body: string;
  belly: string;
  wing: string;
  beak: string;
  tail: string;
  cheek: string;
  acc: string;
  darkEyeBg?: boolean;
}

export interface FlappyPullResult {
  skin: FlappySkin;
  isNew: boolean;
  total: number;
}

export interface FlappyUiState {
  screen: 'title' | 'playing' | 'dying' | 'gameover';
  score: number;
  scorePop: boolean;
  bestScore: number;
  isNewBest: boolean;
  muted: boolean;
  points: number;
  owned: Record<string, number>;
  equipped: string;
  skinCount: number;
  zone: { label: string; key: string; pillClass: string } | null;
  gameOver: {
    score: number;
    bestScore: number;
    isNewBest: boolean;
    earnedPoints: number;
    deathTag: string;
    deathComment: string;
  } | null;
  gachaOpen: boolean;
  gachaTab: 'gacha' | 'skins';
  isPulling: boolean;
  pullResults: FlappyPullResult[];
  pullAmount: 1 | 5;
  capsuleState: 'idle' | 'rolling' | 'results';
  toast: string;
}

export interface FlappyEngine {
  initialize: () => void;
  resizeCanvas: () => void;
  startGame: () => void;
  returnToTitle: () => void;
  flap: () => void;
  handlePointerDown: (event: PointerEvent) => void;
  handleKeyDown: (event: KeyboardEvent) => void;
  toggleMute: () => void;
  openGacha: (tab?: 'gacha' | 'skins') => void;
  closeGacha: () => void;
  setGachaTab: (tab: 'gacha' | 'skins') => void;
  pull: (count: 1 | 5) => void;
  equipSkin: (id: string) => void;
  getSkins: () => FlappySkin[];
  drawSkinPreview: (canvas: HTMLCanvasElement, skin: FlappySkin, locked: boolean) => void;
  shareOnX: () => void;
  destroy: () => void;
}

export function createFlappyEngine(
  gameFrame: HTMLElement,
  canvas: HTMLCanvasElement,
  onStateChange: (update: Partial<FlappyUiState>) => void,
): FlappyEngine;
