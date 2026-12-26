export interface TowerUiState {
  overlay: 'title' | 'menu' | 'reset' | 'ending' | 'none';
  mode: 'title' | 'playing' | 'paused' | 'ending';
  hasSave: boolean;
  areaName: string;
  areaDot: string;
  skyTop: string;
  skyBot: string;
  elapsedTime: string;
  jumps: number;
  falls: number;
  altitude: number;
  muted: boolean;
  direction: -1 | 0 | 1;
  charging: boolean;
  chargePercent: number;
  jumpLabel: string;
  monologueText: string;
  monologueVisible: boolean;
  dropBannerText: string;
  dropBannerVisible: boolean;
  toast: string;
  menuTime: string;
  menuArea: string;
  menuJumps: string;
  menuFalls: string;
  endingTime: string;
  endingJumps: string;
  endingFalls: string;
  endingMaxFall: string;
}

export interface TowerEngine {
  initialize: () => void;
  resizeCanvas: () => void;
  handleKeyDown: (event: KeyboardEvent) => void;
  handleKeyUp: (event: KeyboardEvent) => void;
  startFresh: () => void;
  continueGame: () => void;
  togglePause: () => void;
  resumeGame: () => void;
  backToTitle: () => void;
  openResetConfirmation: () => void;
  cancelReset: () => void;
  confirmReset: () => void;
  playAgain: () => void;
  toggleMute: () => void;
  pressDirection: (direction: -1 | 0 | 1) => void;
  startJump: () => void;
  releaseJump: () => void;
  shareInProgress: () => void;
  shareClear: () => void;
  destroy: () => void;
}

export function createTowerEngine(
  stageWrap: HTMLElement,
  canvas: HTMLCanvasElement,
  onStateChange: (state: TowerUiState) => void,
): TowerEngine;