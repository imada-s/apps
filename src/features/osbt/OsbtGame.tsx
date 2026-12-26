import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sword,
  Shield,
  Sparkles,
  Droplets,
  Heart,
  Skull,
  Volume2,
  VolumeX,
  RotateCcw,
  BookOpen,
  Trophy,
  Compass,
  User,
  ChevronRight,
  ChevronDown,
  Layers,
  X,
  Zap,
  ScrollText,
} from 'lucide-react';
import OtherGamesLink from '../../components/OtherGamesLink';
import XShareLink from '../../components/XShareLink';
import './osbt.css';

// ==========================================
// 型定義 (Types)
// ==========================================
type Screen = 'name' | 'region' | 'battle' | 'result';
type RegionId = 'setouchi' | 'nihonkai' | 'pacific' | 'okinawa';
type CardType = 'attack' | 'defense' | 'item';
type TurnOwner = 'player' | 'cpu';
type BattlePhase =
  | 'turn_start'
  | 'player_main'
  | 'cpu_thinking'
  | 'player_defense'
  | 'cpu_defense'
  | 'combat_resolve'
  | 'turn_end'
  | 'game_over';

type CpuDifficulty = 'normal' | 'hard';

interface CardEffect {
  poison?: number; // 相手に毒を付与するターン数
  heal?: number; // 自分のHP回復
  gainOxygen?: number; // 自分の酸素増加
  draw?: number; // カードを引く枚数
  shuffleHand?: boolean; // 手札を全て山札に戻して同じ枚数引き直す
  curePoison?: boolean; // 毒を治療
  pierce?: boolean; // 防御貫通（防御カードの軽減を半分にする）
  counter?: number; // 防御成功時に相手へ反撃ダメージ
  drainOxygen?: number; // 相手の酸素を減らす
}

interface CardTemplate {
  id: string;
  name: string;
  fishEmoji: string;
  type: CardType;
  cost: number; // 攻撃カードのみ酸素消費（0も可能）、防御・アイテムは0
  power: number; // 攻撃力 or 防御軽減値
  description: string;
  weight: number; // 地域デッキでの出現確率の重み
  effect?: CardEffect;
}

interface CardInstance extends CardTemplate {
  uid: string;
}

interface RegionConfig {
  id: RegionId;
  name: string;
  subtitle: string;
  description: string;
  initialHp: number;
  themeColor: string;
  bgGradient: string;
  badgeColor: string;
  emblem: string;
  cards: CardTemplate[];
}

interface FighterState {
  name: string;
  regionId: RegionId;
  hp: number;
  maxHp: number;
  oxygen: number;
  poison: number; // 残り毒ターン（毎ターン終了時に1ダメージ）
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  totalDamageDealt: number;
}

interface PendingAttack {
  attacker: TurnOwner;
  card: CardInstance;
  defenseCard: CardInstance | null;
}

interface BattleLogEntry {
  id: string;
  turn: number;
  text: string;
  tone: 'info' | 'attack' | 'defense' | 'item' | 'poison' | 'system';
}

// ==========================================
// 効果音ユーティリティ (Web Audio API)
// ==========================================
class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public play(kind: 'click' | 'attack' | 'defense' | 'item' | 'poison' | 'win' | 'lose') {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playTone = (freq: number, dur: number, type: OscillatorType = 'sine', delay = 0, vol = 0.12) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(vol, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    switch (kind) {
      case 'click':
        playTone(520, 0.06, 'triangle', 0, 0.08);
        break;
      case 'attack':
        playTone(220, 0.08, 'sawtooth', 0, 0.12);
        playTone(140, 0.14, 'square', 0.05, 0.1);
        break;
      case 'defense':
        playTone(440, 0.08, 'sine', 0, 0.12);
        playTone(660, 0.12, 'triangle', 0.05, 0.1);
        break;
      case 'item':
        playTone(523.25, 0.09, 'sine', 0, 0.1);
        playTone(659.25, 0.09, 'sine', 0.07, 0.1);
        playTone(783.99, 0.14, 'sine', 0.14, 0.1);
        break;
      case 'poison':
        playTone(190, 0.15, 'sawtooth', 0, 0.08);
        playTone(165, 0.18, 'sawtooth', 0.08, 0.08);
        break;
      case 'win':
        playTone(523.25, 0.12, 'triangle', 0, 0.14);
        playTone(659.25, 0.12, 'triangle', 0.1, 0.14);
        playTone(783.99, 0.12, 'triangle', 0.2, 0.14);
        playTone(1046.5, 0.35, 'triangle', 0.3, 0.16);
        break;
      case 'lose':
        playTone(392, 0.16, 'sine', 0, 0.12);
        playTone(349.23, 0.16, 'sine', 0.15, 0.12);
        playTone(293.66, 0.35, 'sine', 0.3, 0.12);
        break;
    }
  }
}

const sfx = new SoundEngine();

// ==========================================
// 地域＆カードデータ (仕様書ベース)
// ==========================================
const COMMON_CARDS: CardTemplate[] = [
  {
    id: 'common_bubble',
    name: 'あわぶく呼吸',
    fishEmoji: '🫧',
    type: 'item',
    cost: 0,
    power: 0,
    description: '酸素を2獲得する。',
    weight: 3,
    effect: { gainOxygen: 2 },
  },
  {
    id: 'common_seaweed',
    name: '海藻サラダ',
    fishEmoji: '🌿',
    type: 'item',
    cost: 0,
    power: 0,
    description: '自分のHPを4回復し、毒を治す。',
    weight: 2,
    effect: { heal: 4, curePoison: true },
  },
  {
    id: 'common_current',
    name: '潮の流れ替え',
    fishEmoji: '🌊',
    type: 'item',
    cost: 0,
    power: 0,
    description: '手札をすべて山札に戻してシャッフルし、同じ枚数引き直す。',
    weight: 2,
    effect: { shuffleHand: true },
  },
  {
    id: 'common_scale_guard',
    name: 'ウロコガード',
    fishEmoji: '🛡️',
    type: 'defense',
    cost: 0,
    power: 4,
    description: '受けるダメージを4軽減する。',
    weight: 3,
  },
];

const REGIONS: Record<RegionId, RegionConfig> = {
  setouchi: {
    id: 'setouchi',
    name: '瀬戸内海',
    subtitle: '鉄壁と回復の穏やか海域',
    description: 'マダイやタコなど多彩な防御・回復カードが揃う安定型デッキ。粘り強く戦える。',
    initialHp: 32,
    themeColor: 'from-cyan-500 to-teal-600',
    bgGradient: 'bg-gradient-to-br from-cyan-950 via-teal-900 to-slate-900',
    badgeColor: 'bg-teal-500/20 text-teal-200 border-teal-400/40',
    emblem: '🐙',
    cards: [
      {
        id: 'seto_tai',
        name: '明石マダイの尾びれ撃',
        fishEmoji: '🐟',
        type: 'attack',
        cost: 2,
        power: 6,
        description: '酸素2消費。6ダメージを与える。',
        weight: 4,
      },
      {
        id: 'seto_tako',
        name: 'タコの墨スモーク',
        fishEmoji: '🐙',
        type: 'defense',
        cost: 0,
        power: 7,
        description: '受けるダメージを7軽減し、酸素を1得る。',
        weight: 3,
        effect: { gainOxygen: 1 },
      },
      {
        id: 'seto_ikanago',
        name: 'イカナゴの群れアタック',
        fishEmoji: '🐠',
        type: 'attack',
        cost: 0,
        power: 2,
        description: '酸素0で使える。2ダメージを与え、カードを1枚引く。',
        weight: 4,
        effect: { draw: 1 },
      },
      {
        id: 'seto_hamo',
        name: 'ハモの鋭牙かみつき',
        fishEmoji: '🐍',
        type: 'attack',
        cost: 3,
        power: 8,
        description: '酸素3消費。8ダメージを与える。',
        weight: 2,
      },
      {
        id: 'seto_anago',
        name: '穴子の砂もぐり',
        fishEmoji: '🐡',
        type: 'defense',
        cost: 0,
        power: 5,
        description: '受けるダメージを5軽減し、HPを2回復する。',
        weight: 3,
        effect: { heal: 2 },
      },
      {
        id: 'seto_kaki',
        name: '広島カキの栄養',
        fishEmoji: '🦪',
        type: 'item',
        cost: 0,
        power: 0,
        description: '自分のHPを6回復する。',
        weight: 2,
        effect: { heal: 6 },
      },
      ...COMMON_CARDS,
    ],
  },
  nihonkai: {
    id: 'nihonkai',
    name: '日本海',
    subtitle: '荒波を砕く超火力海域',
    description: 'ブリやノドグロ、ズワイガニの重厚な一撃が自慢。酸素を溜めて一気に押し切る攻撃型。',
    initialHp: 30,
    themeColor: 'from-blue-600 to-indigo-700',
    bgGradient: 'bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-950',
    badgeColor: 'bg-blue-500/20 text-blue-200 border-blue-400/40',
    emblem: '🦀',
    cards: [
      {
        id: 'nihon_buri',
        name: '寒ブリの荒波突進',
        fishEmoji: '🐟',
        type: 'attack',
        cost: 3,
        power: 9,
        description: '酸素3消費。9ダメージを与える。',
        weight: 3,
      },
      {
        id: 'nihon_nodoguro',
        name: 'ノドグロの深海バースト',
        fishEmoji: '🐠',
        type: 'attack',
        cost: 4,
        power: 12,
        description: '酸素4消費。12ダメージの超火力攻撃。',
        weight: 2,
      },
      {
        id: 'nihon_kani',
        name: 'ズワイガニの甲羅ガード',
        fishEmoji: '🦀',
        type: 'defense',
        cost: 0,
        power: 6,
        description: '受けるダメージを6軽減し、相手に2の反撃ダメージ。',
        weight: 3,
        effect: { counter: 2 },
      },
      {
        id: 'nihon_hotaruika',
        name: 'ホタルイカの発光体当たり',
        fishEmoji: '🦑',
        type: 'attack',
        cost: 1,
        power: 4,
        description: '酸素1消費。4ダメージを与え、酸素を1取り戻す。',
        weight: 4,
        effect: { gainOxygen: 1 },
      },
      {
        id: 'nihon_hatahata',
        name: 'ハタハタの雷撃',
        fishEmoji: '⚡',
        type: 'attack',
        cost: 2,
        power: 5,
        description: '酸素2消費。防御を貫通（軽減半減）する5ダメージ。',
        weight: 3,
        effect: { pierce: true },
      },
      {
        id: 'nihon_wave',
        name: '冬の日本海ブースト',
        fishEmoji: '🌀',
        type: 'item',
        cost: 0,
        power: 0,
        description: '酸素を3獲得する。',
        weight: 2,
        effect: { gainOxygen: 3 },
      },
      ...COMMON_CARDS,
    ],
  },
  pacific: {
    id: 'pacific',
    name: '太平洋',
    subtitle: '疾風怒濤のスピード海域',
    description: 'クロマグロやカツオの軽快な連撃とドロー力で手札を回し続けるスピード型。',
    initialHp: 30,
    themeColor: 'from-sky-500 to-blue-600',
    bgGradient: 'bg-gradient-to-br from-sky-950 via-blue-900 to-slate-900',
    badgeColor: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
    emblem: '🦈',
    cards: [
      {
        id: 'pac_maguro',
        name: 'クロマグロのマッハ突撃',
        fishEmoji: '🐟',
        type: 'attack',
        cost: 3,
        power: 8,
        description: '酸素3消費。8ダメージを与え、カードを1枚引く。',
        weight: 3,
        effect: { draw: 1 },
      },
      {
        id: 'pac_katsuo',
        name: '一本釣りカツオの連撃',
        fishEmoji: '🐠',
        type: 'attack',
        cost: 1,
        power: 4,
        description: '酸素1消費。4ダメージを与える。',
        weight: 4,
      },
      {
        id: 'pac_tobiuo',
        name: 'トビウオの空中回避',
        fishEmoji: '🪽',
        type: 'defense',
        cost: 0,
        power: 8,
        description: '受けるダメージを8軽減する。',
        weight: 3,
      },
      {
        id: 'pac_same',
        name: 'アオザメの噛み砕き',
        fishEmoji: '🦈',
        type: 'attack',
        cost: 2,
        power: 6,
        description: '酸素2消費。6ダメージを与え、相手の酸素を1奪う。',
        weight: 3,
        effect: { drainOxygen: 1 },
      },
      {
        id: 'pac_manbou',
        name: 'マンボウののんびり体当たり',
        fishEmoji: '🐡',
        type: 'attack',
        cost: 0,
        power: 3,
        description: '酸素0で使える。3ダメージを与える。',
        weight: 3,
      },
      {
        id: 'pac_kuroshio',
        name: '黒潮の恵み',
        fishEmoji: '💎',
        type: 'item',
        cost: 0,
        power: 0,
        description: 'カードを2枚引き、酸素を1獲得する。',
        weight: 2,
        effect: { draw: 2, gainOxygen: 1 },
      },
      ...COMMON_CARDS,
    ],
  },
  okinawa: {
    id: 'okinawa',
    name: '美ら海',
    subtitle: '毒と変幻のテクニカル海域',
    description: 'ミノカサゴやハブクラゲの毒攻撃でターン終了時にじわじわ削るテクニカル型。',
    initialHp: 28,
    themeColor: 'from-emerald-500 to-cyan-600',
    bgGradient: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-cyan-950',
    badgeColor: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    emblem: '🐡',
    cards: [
      {
        id: 'oki_minokasago',
        name: 'ミノカサゴの毒ヒレ',
        fishEmoji: '🐠',
        type: 'attack',
        cost: 2,
        power: 4,
        description: '酸素2消費。4ダメージ＋相手に毒(3ターン)を付与。',
        weight: 4,
        effect: { poison: 3 },
      },
      {
        id: 'oki_kurage',
        name: 'ハブクラゲの猛毒触手',
        fishEmoji: '🪼',
        type: 'attack',
        cost: 1,
        power: 2,
        description: '酸素1消費。2ダメージ＋相手に毒(4ターン)を付与。',
        weight: 4,
        effect: { poison: 4 },
      },
      {
        id: 'oki_harisenbon',
        name: 'ハリセンボンのトゲ防御',
        fishEmoji: '🐡',
        type: 'defense',
        cost: 0,
        power: 5,
        description: '受けるダメージを5軽減し、相手に毒(2ターン)を付与。',
        weight: 3,
        effect: { poison: 2 },
      },
      {
        id: 'oki_jinbei',
        name: 'ジンベエザメの大波',
        fishEmoji: '🐋',
        type: 'attack',
        cost: 3,
        power: 8,
        description: '酸素3消費。8ダメージを与え、自分のHPを2回復。',
        weight: 2,
        effect: { heal: 2 },
      },
      {
        id: 'oki_kumanomi',
        name: 'クマノミのイソギンチャク隠れ',
        fishEmoji: '🪸',
        type: 'defense',
        cost: 0,
        power: 7,
        description: '受けるダメージを7軽減する。',
        weight: 3,
      },
      {
        id: 'oki_coral',
        name: 'サンゴの浄化水',
        fishEmoji: '🫧',
        type: 'item',
        cost: 0,
        power: 0,
        description: 'HPを4回復、酸素を1獲得し、カードを1枚引く。',
        weight: 2,
        effect: { heal: 4, gainOxygen: 1, draw: 1 },
      },
      ...COMMON_CARDS,
    ],
  },
};

const REGION_LIST = Object.values(REGIONS);

// ==========================================
// デッキ生成・シャッフルヘルパー
// ==========================================
let uidCounter = 1;
function makeUid(): string {
  uidCounter += 1;
  return `card_${Date.now()}_${uidCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDeck(regionId: RegionId, size = 20): CardInstance[] {
  const region = REGIONS[regionId];
  const pool: CardTemplate[] = [];
  region.cards.forEach((c) => {
    for (let i = 0; i < c.weight; i++) {
      pool.push(c);
    }
  });

  const deck: CardInstance[] = [];
  // まず全種類が最低1枚は入る確率を高めるため、固有カードを先頭に追加
  region.cards.forEach((c) => {
    if (deck.length < size) {
      deck.push({ ...c, uid: makeUid() });
    }
  });

  while (deck.length < size) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    deck.push({ ...pick, uid: makeUid() });
  }
  return shuffleArray(deck);
}

function drawCardsFromFighter(
  fighter: FighterState,
  count: number
): { updated: FighterState; drawn: CardInstance[]; reshuffled: boolean } {
  let deck = [...fighter.deck];
  let discard = [...fighter.discard];
  const hand = [...fighter.hand];
  const drawn: CardInstance[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (deck.length === 0) {
      if (discard.length === 0) break;
      deck = shuffleArray(discard);
      discard = [];
      reshuffled = true;
    }
    const top = deck.shift();
    if (top) {
      hand.push(top);
      drawn.push(top);
    }
  }

  return {
    updated: { ...fighter, deck, hand, discard },
    drawn,
    reshuffled,
  };
}

// ==========================================
// カードコンポーネント
// ==========================================
interface CardViewProps {
  card: CardInstance;
  disabled?: boolean;
  selected?: boolean;
  highlight?: boolean;
  onClick?: () => void;
}

function CardView({ card, disabled, selected, highlight, onClick }: CardViewProps) {
  const typeStyles: Record<CardType, { border: string; bg: string; badge: string; label: string }> = {
    attack: {
      border: 'border-rose-400/70',
      bg: 'from-rose-950/90 via-slate-900 to-slate-950',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
      label: '攻撃',
    },
    defense: {
      border: 'border-sky-400/70',
      bg: 'from-sky-950/90 via-slate-900 to-slate-950',
      badge: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
      label: '防御',
    },
    item: {
      border: 'border-emerald-400/70',
      bg: 'from-emerald-950/90 via-slate-900 to-slate-950',
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
      label: 'アイテム',
    },
  };

  const st = typeStyles[card.type];

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={[
        'osbt-card group relative flex flex-col text-left rounded-xl border transition-all duration-200 select-none overflow-hidden',
        'bg-gradient-to-b',
        st.bg,
        st.border,
        disabled
          ? 'opacity-45 cursor-not-allowed grayscale-[30%]'
          : 'hover:shadow-lg hover:shadow-cyan-500/20 cursor-pointer active:brightness-95',
        selected ? 'card-selected' : '',
        highlight ? 'ring-2 ring-sky-400 animate-pulse' : '',
      ].join(' ')}
    >
      {/* ヘッダー: タイプ & 酸素コスト */}
      <div className="flex items-center justify-between gap-1 mb-1.5">
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${st.badge}`}>
          {st.label}
        </span>
        {card.type === 'attack' ? (
          <span className="inline-flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/40">
            <Droplets className="w-3 h-3 text-cyan-300" />
            {card.cost}
          </span>
        ) : (
          <span className="inline-flex items-center gap-0.5 text-xs font-bold px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-700 border border-cyan-400/40">
            <Droplets className="w-3 h-3 text-cyan-600" />0
          </span>
        )}
      </div>

      {/* イラスト */}
      <div className="flex items-center justify-center h-12 sm:h-14 rounded-lg bg-slate-950/60 border border-white/10 mb-2 text-3xl sm:text-4xl group-hover:scale-105 transition-transform">
        {card.fishEmoji}
      </div>

      {/* カード名 */}
      <div className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2 min-h-[2.2em] mb-1">
        {card.name}
      </div>

      {/* パワー表示 */}
      {card.type !== 'item' ? (
        <div className="flex items-center gap-1 text-xs font-extrabold mb-1">
          {card.type === 'attack' ? (
            <span className="inline-flex items-center gap-1 text-rose-300">
              <Sword className="w-3.5 h-3.5" />
              威力 {card.power}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Shield className="w-3.5 h-3.5" />
              軽減 {card.power}
            </span>
          )}
        </div>
      ) : (
        <div className="h-[18px] mb-1" aria-hidden="true" />
      )}

      {/* 説明文 */}
      <p className="text-[9px] leading-snug text-slate-300 line-clamp-3 mt-auto">
        {card.description}
      </p>
    </button>
  );
}

// ==========================================
// メインアプリケーション
// ==========================================
export default function OsbtGame() {
  const [screen, setScreen] = useState<Screen>('name');
  const [playerName, setPlayerName] = useState<string>('さかなマスター');
  const [nameError, setNameError] = useState<string>('');
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('setouchi');
  const [cpuRegionChoice, setCpuRegionChoice] = useState<RegionId | 'random'>('random');
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('normal');
  const [muted, setMuted] = useState<boolean>(false);
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);
  const [showBattleLog, setShowBattleLog] = useState<boolean>(false);
  const [cpuRegionMenuOpen, setCpuRegionMenuOpen] = useState<boolean>(false);

  // バトル状態
  const [player, setPlayer] = useState<FighterState | null>(null);
  const [cpu, setCpu] = useState<FighterState | null>(null);
  const [turnNumber, setTurnNumber] = useState<number>(1);
  const [firstPlayer, setFirstPlayer] = useState<TurnOwner>('player');
  const [activeTurn, setActiveTurn] = useState<TurnOwner>('player');
  const [phase, setPhase] = useState<BattlePhase>('turn_start');
  const [pendingAttack, setPendingAttack] = useState<PendingAttack | null>(null);
  const [lastUsedItem, setLastUsedItem] = useState<{ owner: TurnOwner; card: CardInstance } | null>(null);
  const [selectedHandCard, setSelectedHandCard] = useState<CardInstance | null>(null);
  const [logs, setLogs] = useState<BattleLogEntry[]>([]);
  const [winner, setWinner] = useState<'player' | 'cpu' | 'draw' | null>(null);

  const timerRef = useRef<number | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    document.title = 'おさバト';
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    sfx.muted = next;
  };

  const addLog = useCallback((text: string, tone: BattleLogEntry['tone'] = 'info', tNum?: number) => {
    setLogs((prev) => [
      ...prev.slice(-40),
      {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        turn: tNum ?? turnNumber,
        text,
        tone,
      },
    ]);
  }, [turnNumber]);

  useEffect(() => {
    if (logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, showBattleLog]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  // ==========================================
  // 対戦初期化 (OSBT-FUNC-003)
  // ==========================================
  const startBattle = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);

    const actualCpuRegion: RegionId =
      cpuRegionChoice === 'random'
        ? REGION_LIST[Math.floor(Math.random() * REGION_LIST.length)].id
        : cpuRegionChoice;

    const pReg = REGIONS[selectedRegion];
    const cReg = REGIONS[actualCpuRegion];

    const pDeck = buildDeck(selectedRegion, 20);
    const cDeck = buildDeck(actualCpuRegion, 20);

    const pInitial: FighterState = {
      name: playerName.trim() || 'プレイヤー',
      regionId: selectedRegion,
      hp: pReg.initialHp,
      maxHp: pReg.initialHp,
      oxygen: 0,
      poison: 0,
      deck: pDeck.slice(5),
      hand: pDeck.slice(0, 5),
      discard: [],
      totalDamageDealt: 0,
    };

    const cInitial: FighterState = {
      name: `CPU (${cReg.name})`,
      regionId: actualCpuRegion,
      hp: cReg.initialHp,
      maxHp: cReg.initialHp,
      oxygen: 0,
      poison: 0,
      deck: cDeck.slice(5),
      hand: cDeck.slice(0, 5),
      discard: [],
      totalDamageDealt: 0,
    };

    const first: TurnOwner = Math.random() < 0.5 ? 'player' : 'cpu';

    setPlayer(pInitial);
    setCpu(cInitial);
    setFirstPlayer(first);
    setActiveTurn(first);
    setTurnNumber(1);
    setPendingAttack(null);
    setLastUsedItem(null);
    setSelectedHandCard(null);
    setWinner(null);
    setLogs([
      {
        id: 'init_1',
        turn: 1,
        text: `対戦開始！${pInitial.name}（${pReg.name}） vs ${cInitial.name}！`,
        tone: 'system',
      },
      {
        id: 'init_2',
        turn: 1,
        text: `初期手札を5枚ずつドロー。先攻は【${first === 'player' ? pInitial.name : cInitial.name}】！`,
        tone: 'system',
      },
    ]);
    setPhase('turn_start');
    setScreen('battle');
    sfx.play('click');
  };

  // ==========================================
  // ターン進行エンジン (useEffect でフェイズを駆動)
  // ==========================================
  useEffect(() => {
    if (screen !== 'battle' || !player || !cpu) return;

    // 1. ターン開始フェイズ: 酸素+1
    if (phase === 'turn_start') {
      timerRef.current = window.setTimeout(() => {
        if (activeTurn === 'player') {
          setPlayer((prev) => (prev ? { ...prev, oxygen: Math.min(10, prev.oxygen + 1) } : prev));
          addLog(`【ターン${turnNumber}】${player.name}のターン開始（酸素 +1）`, 'system');
          setPhase('player_main');
        } else {
          setCpu((prev) => (prev ? { ...prev, oxygen: Math.min(10, prev.oxygen + 1) } : prev));
          addLog(`【ターン${turnNumber}】${cpu.name}のターン開始（酸素 +1）`, 'system');
          setPhase('cpu_thinking');
        }
      }, 450);
      return;
    }

    // 2. CPUのメインフェイズ思考
    if (phase === 'cpu_thinking') {
      timerRef.current = window.setTimeout(() => {
        const usableAttacks = cpu.hand.filter((c) => c.type === 'attack' && c.cost <= cpu.oxygen);
        const usableItems = cpu.hand.filter((c) => c.type === 'item');

        // 戦略判断
        let chosenCard: CardInstance | null = null;

        // HPが減っていて回復アイテムがあるなら優先
        const healItem = usableItems.find(
          (c) => (c.effect?.heal && cpu.hp <= cpu.maxHp - 6) || (c.effect?.curePoison && cpu.poison > 0)
        );
        if (healItem && (cpu.hp < 15 || Math.random() < 0.7)) {
          chosenCard = healItem;
        } else if (usableAttacks.length > 0) {
          // 攻撃カードを威力順（Hardなら最適、Normalならややランダム）
          const sorted = [...usableAttacks].sort((a, b) => b.power - a.power);
          if (cpuDifficulty === 'hard') {
            chosenCard = sorted[0];
          } else {
            chosenCard = sorted[Math.floor(Math.random() * Math.min(2, sorted.length))];
          }
        } else if (usableItems.length > 0) {
          // 酸素獲得やドローアイテムを使う
          const o2OrDraw = usableItems.find((c) => c.effect?.gainOxygen || c.effect?.draw);
          chosenCard = o2OrDraw ?? usableItems[0];
        }

        if (!chosenCard) {
          // 何もしない（パス）→ 1枚ドローしてターン終了
          const res = drawCardsFromFighter(cpu, 1);
          setCpu(res.updated);
          addLog(`${cpu.name}は行動せずターン終了（カードを1枚補充）`, 'info');
          sfx.play('click');
          setPhase('turn_end');
          return;
        }

        if (chosenCard.type === 'item') {
          executeItemCard('cpu', chosenCard);
        } else if (chosenCard.type === 'attack') {
          executeAttackDeclare('cpu', chosenCard);
        }
      }, 800);
      return;
    }

    // 3. CPUの防御フェイズ思考
    if (phase === 'cpu_defense' && pendingAttack) {
      timerRef.current = window.setTimeout(() => {
        const defCards = cpu.hand.filter((c) => c.type === 'defense');
        let chosenDef: CardInstance | null = null;

        if (defCards.length > 0) {
          const atkPower = pendingAttack.card.power;
          const sorted = [...defCards].sort((a, b) => b.power - a.power);
          if (cpuDifficulty === 'hard') {
            // 致死ダメージや大ダメージなら最強防御、小さい攻撃なら温存または適度な防御
            if (atkPower >= cpu.hp || atkPower >= 5) {
              chosenDef = sorted[0];
            } else if (sorted[sorted.length - 1].power >= atkPower) {
              chosenDef = sorted[sorted.length - 1];
            }
          } else {
            if (atkPower >= 4 || Math.random() < 0.6) {
              chosenDef = sorted[Math.floor(Math.random() * sorted.length)];
            }
          }
        }

        resolveCombat(pendingAttack.card, chosenDef);
      }, 750);
      return;
    }

    // 4. ターン終了フェイズ（毒・体力チェック・カード補充・手札上限10枚・手番交代）
    if (phase === 'turn_end') {
      timerRef.current = window.setTimeout(() => {
        let nextP = { ...player };
        let nextC = { ...cpu };

        // 毒ダメージ処理（手番プレイヤーの毒を処理）
        if (activeTurn === 'player' && nextP.poison > 0) {
          nextP.hp = Math.max(0, nextP.hp - 1);
          nextP.poison -= 1;
          addLog(`☠️ ${nextP.name}は毒ダメージでHPが1減少！（残り毒${nextP.poison}ターン）`, 'poison');
          sfx.play('poison');
        } else if (activeTurn === 'cpu' && nextC.poison > 0) {
          nextC.hp = Math.max(0, nextC.hp - 1);
          nextC.poison -= 1;
          addLog(`☠️ ${nextC.name}は毒ダメージでHPが1減少！（残り毒${nextC.poison}ターン）`, 'poison');
          sfx.play('poison');
        }

        // 勝敗判定
        if (nextP.hp <= 0 || nextC.hp <= 0) {
          setPlayer(nextP);
          setCpu(nextC);
          if (nextP.hp <= 0 && nextC.hp <= 0) {
            setWinner('draw');
            addLog('両者のHPが0になりました！引き分けです！', 'system');
          } else if (nextC.hp <= 0) {
            setWinner('player');
            addLog(`🎉 ${nextC.name}のHPが0になった！${nextP.name}の勝利！`, 'system');
            sfx.play('win');
          } else {
            setWinner('cpu');
            addLog(`💀 ${nextP.name}のHPが0になった…${nextC.name}の勝利！`, 'system');
            sfx.play('lose');
          }
          setPhase('game_over');
          setScreen('result');
          return;
        }

        // 手札上限10枚チェック（超過時はランダムで1枚排除）
        if (nextP.hand.length > 10) {
          const dropIdx = Math.floor(Math.random() * nextP.hand.length);
          const [dropped] = nextP.hand.splice(dropIdx, 1);
          nextP.discard.push(dropped);
          addLog(`${nextP.name}の手札が10枚を超えたため「${dropped.name}」がランダムで排除されました`, 'info');
        }
        if (nextC.hand.length > 10) {
          const dropIdx = Math.floor(Math.random() * nextC.hand.length);
          const [dropped] = nextC.hand.splice(dropIdx, 1);
          nextC.discard.push(dropped);
          addLog(`${nextC.name}の手札が10枚を超えたため1枚排除されました`, 'info');
        }

        setPlayer(nextP);
        setCpu(nextC);
        setPendingAttack(null);
        setLastUsedItem(null);
        setSelectedHandCard(null);

        // 手番交代
        const nextOwner: TurnOwner = activeTurn === 'player' ? 'cpu' : 'player';
        setActiveTurn(nextOwner);
        setTurnNumber((t) => t + 1);
        setPhase('turn_start');
      }, 650);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, screen, activeTurn]);

  // ==========================================
  // カード実行ロジック
  // ==========================================
  const executeItemCard = (owner: TurnOwner, card: CardInstance) => {
    if (!player || !cpu) return;
    sfx.play('item');

    const isPlayer = owner === 'player';
    let actor = isPlayer ? { ...player } : { ...cpu };
    let target = isPlayer ? { ...cpu } : { ...player };

    // 手札から捨て札へ
    actor.hand = actor.hand.filter((c) => c.uid !== card.uid);
    actor.discard = [...actor.discard, card];

    const eff = card.effect ?? {};
    const effectsSummary: string[] = [];

    if (eff.gainOxygen) {
      actor.oxygen = Math.min(10, actor.oxygen + eff.gainOxygen);
      effectsSummary.push(`酸素+${eff.gainOxygen}`);
    }
    if (eff.heal) {
      const before = actor.hp;
      actor.hp = Math.min(actor.maxHp, actor.hp + eff.heal);
      effectsSummary.push(`HP+${actor.hp - before}`);
    }
    if (eff.curePoison && actor.poison > 0) {
      actor.poison = 0;
      effectsSummary.push('毒治療');
    }
    if (eff.poison) {
      target.poison += eff.poison;
      effectsSummary.push(`相手に毒(${eff.poison}T)`);
    }
    if (eff.shuffleHand) {
      const count = actor.hand.length;
      const combined = shuffleArray([...actor.deck, ...actor.hand]);
      actor.hand = combined.slice(0, count);
      actor.deck = combined.slice(count);
      effectsSummary.push(`手札${count}枚入れ替え`);
    }
    if (eff.draw) {
      const drawRes = drawCardsFromFighter(actor, eff.draw);
      actor = drawRes.updated;
      effectsSummary.push(`${drawRes.drawn.length}枚ドロー`);
    }

    // ターン終了時の1枚補充（アイテム使用側）
    const endDraw = drawCardsFromFighter(actor, 1);
    actor = endDraw.updated;

    if (isPlayer) {
      setPlayer(actor);
      setCpu(target);
    } else {
      setCpu(actor);
      setPlayer(target);
    }

    setLastUsedItem({ owner, card });
    addLog(
      `✨ ${actor.name}が「${card.name}」を使用！（${effectsSummary.join(' / ')}）＆カード1枚補充`,
      'item'
    );
    setPhase('turn_end');
  };

  const executeAttackDeclare = (owner: TurnOwner, card: CardInstance) => {
    if (!player || !cpu) return;
    sfx.play('click');

    const isPlayer = owner === 'player';
    const actor = isPlayer ? { ...player } : { ...cpu };

    // 酸素消費（仕様書：酸素はカード利用時に消費）
    actor.oxygen = Math.max(0, actor.oxygen - card.cost);
    actor.hand = actor.hand.filter((c) => c.uid !== card.uid);
    actor.discard = [...actor.discard, card];

    if (isPlayer) {
      setPlayer(actor);
      setPendingAttack({ attacker: 'player', card, defenseCard: null });
      addLog(`⚔️ ${actor.name}が「${card.name}」（威力${card.power}）で攻撃！`, 'attack');
      setPhase('cpu_defense');
    } else {
      setCpu(actor);
      setPendingAttack({ attacker: 'cpu', card, defenseCard: null });
      addLog(`⚔️ ${actor.name}が「${card.name}」（威力${card.power}）で攻撃！防御カードを選択してください`, 'attack');
      setPhase('player_defense');
    }
  };

  const resolveCombat = (attackCard: CardInstance, defenseCard: CardInstance | null) => {
    if (!player || !cpu || !pendingAttack) return;

    const attackerIsPlayer = pendingAttack.attacker === 'player';
    let atkFighter = attackerIsPlayer ? { ...player } : { ...cpu };
    let defFighter = attackerIsPlayer ? { ...cpu } : { ...player };

    let rawPower = attackCard.power;
    let blockAmount = 0;

    if (defenseCard) {
      sfx.play('defense');
      defFighter.hand = defFighter.hand.filter((c) => c.uid !== defenseCard.uid);
      defFighter.discard = [...defFighter.discard, defenseCard];

      blockAmount = attackCard.effect?.pierce
        ? Math.floor(defenseCard.power / 2)
        : defenseCard.power;
    } else {
      sfx.play('attack');
    }

    const finalDamage = Math.max(0, rawPower - blockAmount);
    defFighter.hp = Math.max(0, defFighter.hp - finalDamage);
    atkFighter.totalDamageDealt += finalDamage;

    // 攻撃カードの追加効果
    if (attackCard.effect?.poison) {
      defFighter.poison += attackCard.effect.poison;
    }
    if (attackCard.effect?.heal) {
      atkFighter.hp = Math.min(atkFighter.maxHp, atkFighter.hp + attackCard.effect.heal);
    }
    if (attackCard.effect?.gainOxygen) {
      atkFighter.oxygen = Math.min(10, atkFighter.oxygen + attackCard.effect.gainOxygen);
    }
    if (attackCard.effect?.drainOxygen) {
      const stolen = Math.min(defFighter.oxygen, attackCard.effect.drainOxygen);
      defFighter.oxygen -= stolen;
      atkFighter.oxygen = Math.min(10, atkFighter.oxygen + stolen);
    }
    if (attackCard.effect?.draw) {
      const dr = drawCardsFromFighter(atkFighter, attackCard.effect.draw);
      atkFighter = dr.updated;
    }

    // 防御カードの追加効果
    if (defenseCard?.effect?.gainOxygen) {
      defFighter.oxygen = Math.min(10, defFighter.oxygen + defenseCard.effect.gainOxygen);
    }
    if (defenseCard?.effect?.heal) {
      defFighter.hp = Math.min(defFighter.maxHp, defFighter.hp + defenseCard.effect.heal);
    }
    if (defenseCard?.effect?.counter) {
      atkFighter.hp = Math.max(0, atkFighter.hp - defenseCard.effect.counter);
      defFighter.totalDamageDealt += defenseCard.effect.counter;
    }
    if (defenseCard?.effect?.poison) {
      atkFighter.poison += defenseCard.effect.poison;
    }

    // ログ出力
    if (defenseCard) {
      addLog(
        `🛡️ ${defFighter.name}が「${defenseCard.name}」で防御！（軽減${blockAmount} → ${finalDamage}ダメージ）`,
        'defense'
      );
      if (defenseCard.effect?.counter) {
        addLog(`⚡ 反撃効果で${atkFighter.name}に${defenseCard.effect.counter}ダメージ！`, 'defense');
      }
    } else {
      addLog(`💥 防御なし！${defFighter.name}に${finalDamage}ダメージ！`, 'attack');
    }

    // 仕様書準拠：攻撃側は必ず1枚補充、防御側は防御カードを使用した場合のみ1枚補充
    const atkDraw = drawCardsFromFighter(atkFighter, 1);
    atkFighter = atkDraw.updated;

    if (defenseCard) {
      const defDraw = drawCardsFromFighter(defFighter, 1);
      defFighter = defDraw.updated;
    }

    setPendingAttack({ ...pendingAttack, defenseCard });

    if (attackerIsPlayer) {
      setPlayer(atkFighter);
      setCpu(defFighter);
    } else {
      setCpu(atkFighter);
      setPlayer(defFighter);
    }

    setPhase('turn_end');
  };

  // プレイヤーがメインフェイズでパス
  const handlePlayerPass = () => {
    if (phase !== 'player_main' || !player) return;
    sfx.play('click');
    const res = drawCardsFromFighter(player, 1);
    setPlayer(res.updated);
    addLog(`${player.name}は行動せずターン終了（カードを1枚補充）`, 'info');
    setPhase('turn_end');
  };

  // プレイヤーがカードをクリックした時
  const handlePlayerCardClick = (card: CardInstance) => {
    if (phase === 'player_main') {
      if (card.type === 'defense') return;
      if (card.type === 'attack' && card.cost > (player?.oxygen ?? 0)) return;

      if (selectedHandCard?.uid === card.uid) {
        // 手札の再タップでは選択だけ解除
        setSelectedHandCard(null);
      } else {
        sfx.play('click');
        setSelectedHandCard(card);
      }
    } else if (phase === 'player_defense' && pendingAttack) {
      if (card.type !== 'defense') return;
      if (selectedHandCard?.uid === card.uid) {
        setSelectedHandCard(null);
      } else {
        sfx.play('click');
        setSelectedHandCard(card);
      }
    }
  };

  const handleBattleStageClick = () => {
    if (phase === 'player_main') {
      if (!selectedHandCard) {
        handlePlayerPass();
        return;
      }

      const card = selectedHandCard;
      setSelectedHandCard(null);
      if (card.type === 'item') executeItemCard('player', card);
      else if (card.type === 'attack') executeAttackDeclare('player', card);
      return;
    }

    if (phase === 'player_defense' && pendingAttack) {
      if (selectedHandCard?.type === 'defense') {
        const defense = selectedHandCard;
        setSelectedHandCard(null);
        resolveCombat(pendingAttack.card, defense);
      } else {
        resolveCombat(pendingAttack.card, null);
      }
    }
  };

  // ==========================================
  // 画面1: 名前入力画面
  // ==========================================
  if (screen === 'name') {
    return (
      <div className="mobile-app light-game name-screen min-h-screen bg-gradient-to-br from-slate-950 via-cyan-950 to-blue-950 text-white flex flex-col items-center justify-center p-4">
        <div className="name-card w-full max-w-md bg-slate-900/80 backdrop-blur-xl border border-cyan-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-cyan-950/60">
          <div className="flex items-center justify-end gap-2 mb-3">
            <XShareLink route="/osbt" text="『おさバト』で日本の魚たちとカードバトルに挑戦中！ #おさバト">
              𝕏
            </XShareLink>
            <button
              type="button"
              onClick={toggleMute}
              className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              title={muted ? 'サウンドON' : 'ミュート'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="name-brand text-center mb-8">
            <div className="name-brand-kicker">
              <span>OSBT</span>
              <span className="name-brand-divider" />
              <span>FISH CARD BATTLE</span>
            </div>
            <h1>おさバト</h1>
            <span className="name-brand-underline" />
            <p>日本の魚で戦うカードバトル</p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!playerName.trim()) {
                setNameError('プレイヤー名を入力してください');
                return;
              }
              setNameError('');
              sfx.play('click');
              setScreen('region');
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-cyan-400" />
                アカウント名
              </label>
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => {
                  setPlayerName(e.target.value);
                  setNameError('');
                }}
                placeholder="例：さかなマスター"
                className="w-full px-4 py-3 rounded-xl bg-slate-950/80 border border-slate-700 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 outline-none text-white placeholder-slate-500 transition"
              />
              {nameError && <p className="text-xs text-rose-400 mt-1.5">{nameError}</p>}
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold shadow-lg shadow-cyan-500/25 flex items-center justify-center gap-2 transition active:scale-[0.98]"
            >
              地域選択へ進む
              <ChevronRight className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 text-sm font-semibold flex items-center justify-center gap-2 border border-slate-700/70 transition"
            >
              <BookOpen className="w-4 h-4 text-cyan-400" />
              ルールを確認する
            </button>
          </form>
          <OtherGamesLink className="osbt-other-games" />
        </div>

        {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}
      </div>
    );
  }

  // ==========================================
  // 画面2: 地域選択画面
  // ==========================================
  if (screen === 'region') {
    const activeReg = REGIONS[selectedRegion];

    return (
      <div className="mobile-app light-game region-screen min-h-screen bg-gradient-to-br from-slate-950 via-cyan-950 to-slate-900 text-white p-4 sm:p-6">
        <div className="region-content max-w-5xl mx-auto">
          {/* トップバー */}
          <div className="region-topbar flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <button
                type="button"
                onClick={() => setScreen('name')}
                className="text-xs text-cyan-300 hover:text-cyan-200 mb-1 inline-flex items-center gap-1"
              >
                ← 名前入力に戻る
              </button>
              <h1 className="text-2xl sm:text-3xl font-black flex items-center gap-2">
                <Compass className="w-7 h-7 text-cyan-400" />
                出撃する海域を選択
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-slate-200">
                プレイヤー：<strong className="text-cyan-300">{playerName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowRulesModal(true)}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="ルール"
              >
                <BookOpen className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="サウンド切替"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
          {/* 4地域カード */}
          <div className="region-picker grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {REGION_LIST.map((reg) => {
              const isSelected = reg.id === selectedRegion;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => {
                    sfx.play('click');
                    setSelectedRegion(reg.id);
                  }}
                  className={[
                    'region-option text-left p-4 rounded-2xl border transition-all duration-200',
                    isSelected
                      ? 'region-option-selected bg-slate-800/95 border-cyan-400 ring-2 ring-cyan-400/30 shadow-xl shadow-cyan-950/50'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-600',
                  ].join(' ')}
                >
                  <div className="region-option-main flex items-center gap-2">
                    <span className="region-emblem text-3xl">{reg.emblem}</span>
                    <span className="region-name min-w-0 flex-1 text-lg font-extrabold text-white">{reg.name}</span>
                    <span className="region-hp shrink-0 text-xs font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/30">
                      HP {reg.initialHp}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 選択中の海域カードプレビュー & CPU設定 */}
          <div className="region-lower grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="region-deck lg:col-span-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
              <div className="region-deck-header mb-3">
                <div className="flex items-center justify-between">
                  <h2 className="region-deck-title text-base font-bold flex items-center gap-2">
                    <Layers className="w-4 h-4 text-cyan-400" />
                    <span>{activeReg.emblem} {activeReg.name}</span>
                  </h2>
                </div>
                <p className="region-detail-subtitle text-xs font-semibold text-cyan-700">{activeReg.subtitle}</p>
                <p className="region-detail-description text-xs leading-relaxed text-slate-600">{activeReg.description}</p>
              </div>
              <div className="region-deck-list grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeReg.cards
                  .filter((c) => !c.id.startsWith('common_'))
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800"
                    >
                      <div className="text-2xl shrink-0 mt-0.5">{c.fishEmoji}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-white">{c.name}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.2 rounded font-bold ${
                              c.type === 'attack'
                                ? 'bg-rose-500/20 text-rose-300'
                                : c.type === 'defense'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {c.type === 'attack' ? `攻${c.power}/酸素${c.cost}` : c.type === 'defense' ? `防${c.power}` : '道具'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{c.description}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* 対戦設定パネル */}
            <div className="region-settings bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-400" />
                  CPU対戦設定
                </h2>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    対戦相手の海域
                  </label>
                  <div className="cpu-region-picker relative">
                    <button
                      type="button"
                      aria-haspopup="listbox"
                      aria-expanded={cpuRegionMenuOpen}
                      onClick={() => setCpuRegionMenuOpen((open) => !open)}
                      className="cpu-region-trigger flex w-full items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-left text-xs font-semibold text-slate-700 shadow-sm"
                    >
                      <span className="truncate">
                        {cpuRegionChoice === 'random'
                          ? 'おまかせ（ランダム）'
                          : `${REGIONS[cpuRegionChoice].emblem} ${REGIONS[cpuRegionChoice].name} · HP ${REGIONS[cpuRegionChoice].initialHp}`}
                      </span>
                      <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${cpuRegionMenuOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {cpuRegionMenuOpen && (
                      <div role="listbox" className="cpu-region-options absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                        <button
                          type="button"
                          role="option"
                          aria-selected={cpuRegionChoice === 'random'}
                          onClick={() => {
                            setCpuRegionChoice('random');
                            setCpuRegionMenuOpen(false);
                          }}
                          className="cpu-region-option w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-cyan-50"
                        >
                          🎲 おまかせ（ランダム）
                        </button>
                        {REGION_LIST.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            role="option"
                            aria-selected={cpuRegionChoice === r.id}
                            onClick={() => {
                              setCpuRegionChoice(r.id);
                              setCpuRegionMenuOpen(false);
                            }}
                            className="cpu-region-option flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-cyan-50"
                          >
                            <span className="truncate">{r.emblem} {r.name}</span>
                            <span className="shrink-0 text-[10px] text-slate-500">HP {r.initialHp}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    CPUの強さ
                  </label>
                  <div className="cpu-difficulty-picker grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCpuDifficulty('normal')}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        cpuDifficulty === 'normal'
                          ? 'cpu-difficulty-selected bg-cyan-500/15 border-cyan-500 text-slate-700'
                            : 'bg-slate-950 border-slate-800 text-slate-700'
                      }`}
                    >
                      ふつう
                    </button>
                    <button
                      type="button"
                      onClick={() => setCpuDifficulty('hard')}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        cpuDifficulty === 'hard'
                          ? 'cpu-difficulty-selected bg-amber-500/15 border-amber-500 text-slate-700'
                            : 'bg-slate-950 border-slate-800 text-slate-700'
                      }`}
                    >
                      つよい
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={startBattle}
                className="w-full py-4 px-5 rounded-xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 hover:brightness-110 text-white font-black text-lg shadow-lg shadow-rose-500/30 flex items-center justify-center gap-2 transition active:scale-[0.98]"
              >
                <Sword className="w-5 h-5" />
                戦う！
              </button>
            </div>
          </div>
        </div>

        {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}
      </div>
    );
  }

  // ==========================================
  // 画面3: CPU対戦バトル画面
  // ==========================================
  if (screen === 'battle' && player && cpu) {
    const pReg = REGIONS[player.regionId];
    const cReg = REGIONS[cpu.regionId];
    const shownDefenseCard = pendingAttack?.defenseCard ?? (
      phase === 'player_defense' && selectedHandCard?.type === 'defense' ? selectedHandCard : null
    );

    const phaseLabel: Record<BattlePhase, string> = {
      turn_start: 'ターン開始（酸素補充）',
      player_main: 'あなたの番',
      cpu_thinking: 'CPUが思考中…',
      player_defense: '防御中',
      cpu_defense: 'CPUが防御を選択中…',
      combat_resolve: '戦闘処理中',
      turn_end: 'ターン終了処理',
      game_over: '決着！',
    };

    return (
      <div className={`mobile-app light-game battle-screen min-h-screen ${pReg.bgGradient} text-white flex flex-col`}>
        {/* ヘッダーバー */}
        <header className="battle-header px-3 sm:px-6 py-2.5 bg-slate-950/70 backdrop-blur border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="battle-title flex items-center gap-2.5">
            <span className="font-black text-base sm:text-lg tracking-tight">🐟 おさバト</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15">
              Turn {turnNumber}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 border border-cyan-400/30">
              先攻：{firstPlayer === 'player' ? player.name : cpu.name}
            </span>
          </div>

          <div className="battle-actions flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBattleLog(true)}
              aria-label={`バトルログを開く（${logs.length}件）`}
              className="battle-log-button px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-xs font-bold text-cyan-700 border border-cyan-500/30 flex items-center gap-1"
            >
              <ScrollText className="w-4 h-4" />
              <span>ログ</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRulesModal(true)}
              aria-label="ルール"
              title="ルール"
              className="battle-rule-button px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-xs font-semibold flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5 text-cyan-300" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setScreen('region')}
              className="battle-back-button px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-rose-900/70 text-xs font-semibold text-slate-300 hover:text-white transition"
            >
              <span className="desktop-label">降参して戻る</span>
              <span className="mobile-label">戻る</span>
            </button>
          </div>
        </header>

        {/* メインアリーナ */}
        <main className="battle-main flex-1 max-w-6xl w-full mx-auto p-3 sm:p-4 flex flex-col gap-3">
          {/* CPUステータスバー */}
          <FighterStatusBar fighter={cpu} region={cReg} isCpu isActive={activeTurn === 'cpu'} />

          {/* バトルステージ */}
          <div
            className="battle-stage rounded-2xl bg-slate-950/60 p-4 flex flex-col justify-between min-h-[230px]"
            onClick={handleBattleStageClick}
            role="region"
            aria-label="バトル場。選択カードの使用やパス、防御を行います"
          >
              {/* フェイズバナー */}
              {phaseLabel[phase] && (
                <div className="battle-phase-row flex items-center justify-between gap-2 mb-3">
                  <div
                    className={[
                      'px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border flex items-center gap-2',
                      phase === 'player_defense'
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300',
                    ].join(' ')}
                  >
                    <Sparkles className="w-4 h-4" />
                    {phaseLabel[phase]}
                  </div>
                </div>
              )}

              {/* 場のカード表示 */}
              <div className="battle-field flex-1 flex flex-wrap items-center justify-center gap-4 sm:gap-8 py-2">
                {pendingAttack ? (
                  <>
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-[11px] font-bold text-rose-300">
                        {pendingAttack.attacker === 'player' ? 'あなたの攻撃' : 'CPUの攻撃'}
                      </span>
                      <CardView card={pendingAttack.card} disabled />
                    </div>
                    <div className="text-2xl font-black text-amber-400">VS</div>
                    <div className="flex flex-col items-center gap-1.5">
                      <span className="text-[11px] font-bold text-sky-300">防御カード</span>
                      {shownDefenseCard ? (
                        <CardView
                          card={shownDefenseCard}
                          disabled={phase !== 'player_defense' || selectedHandCard?.uid !== shownDefenseCard.uid}
                        />
                      ) : (
                        <div className="w-32 h-44 rounded-xl border-2 border-dashed border-sky-400/40 bg-sky-950/20 flex flex-col items-center justify-center text-center p-3 text-xs text-sky-200/80">
                          <Shield className="w-7 h-7 mb-1.5 text-sky-400/60" />
                        </div>
                      )}
                    </div>
                  </>
                ) : phase === 'player_main' && selectedHandCard ? (
                  <div className="battle-selected-card flex flex-col items-center gap-1.5">
                    <CardView card={selectedHandCard} selected onClick={() => handlePlayerCardClick(selectedHandCard)} />
                  </div>
                ) : lastUsedItem ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold text-emerald-300">
                      {lastUsedItem.owner === 'player' ? 'あなたがアイテム使用' : 'CPUがアイテム使用'}
                    </span>
                    <CardView card={lastUsedItem.card} disabled />
                  </div>
                ) : null}
              </div>
          </div>

          {/* プレイヤーステータスバー */}
          <FighterStatusBar fighter={player} region={pReg} isActive={activeTurn === 'player'} />

          {/* プレイヤー手札 */}
          <section className="battle-hand rounded-2xl bg-slate-950/75 border border-white/10 p-3 sm:p-4">
            <div className="battle-hand-header flex items-center justify-between mb-2.5">
              <div className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-2">
                <span>手札 ({player.hand.length}/10枚)</span>
              </div>
              <span className="text-[11px] text-slate-400">
                山札：{player.deck.length}枚 / 捨て札：{player.discard.length}枚
              </span>
            </div>

            <div className="battle-hand-cards flex gap-2.5 overflow-x-auto pb-2 pt-2">
              {player.hand.map((card) => {
                let canUse = false;
                let highlight = false;
                if (phase === 'player_main') {
                  if (card.type === 'item') canUse = true;
                  if (card.type === 'attack' && card.cost <= player.oxygen) canUse = true;
                } else if (phase === 'player_defense') {
                  if (card.type === 'defense') {
                    canUse = true;
                    highlight = true;
                  }
                }
                return (
                  <div key={card.uid} className="shrink-0">
                    <CardView
                      card={card}
                      disabled={!canUse}
                      selected={selectedHandCard?.uid === card.uid}
                      highlight={highlight}
                      onClick={() => handlePlayerCardClick(card)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        {showBattleLog && (
          <div
            className="battle-log-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-sm p-3"
            onClick={() => setShowBattleLog(false)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="battle-log-title"
              className="battle-log-sheet w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-4 shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 id="battle-log-title" className="flex items-center gap-2 text-base font-black text-slate-800">
                  <ScrollText className="h-5 w-5 text-cyan-600" />
                  バトルログ
                </h2>
                <button
                  type="button"
                  onClick={() => setShowBattleLog(false)}
                  aria-label="バトルログを閉じる"
                  className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="battle-log-list max-h-[58dvh] space-y-1.5 overflow-y-auto pr-1 text-xs">
                {logs.map((entry) => {
                  const toneColor: Record<BattleLogEntry['tone'], string> = {
                    info: 'text-slate-700 bg-slate-50',
                    attack: 'text-rose-700 bg-rose-50 border-l-2 border-rose-400',
                    defense: 'text-sky-700 bg-sky-50 border-l-2 border-sky-400',
                    item: 'text-emerald-700 bg-emerald-50 border-l-2 border-emerald-400',
                    poison: 'text-purple-700 bg-purple-50 border-l-2 border-purple-400',
                    system: 'text-cyan-800 bg-cyan-50 border-l-2 border-cyan-500',
                  };
                  return (
                    <div key={entry.id} className={`rounded-lg px-2.5 py-2 ${toneColor[entry.tone]}`}>
                      {entry.text}
                    </div>
                  );
                })}
                <div ref={logEndRef} />
              </div>
            </section>
          </div>
        )}
        {showRulesModal && <RulesModal onClose={() => setShowRulesModal(false)} />}
      </div>
    );
  }

  // ==========================================
  // 画面4: 勝敗リザルト画面
  // ==========================================
  if (screen === 'result' && player && cpu) {
    const isWin = winner === 'player';
    const isDraw = winner === 'draw';

    return (
      <div className="mobile-app light-game result-screen min-h-screen bg-gradient-to-br from-slate-950 via-cyan-950 to-slate-900 text-white flex items-center justify-center p-4">
        <div className="result-card w-full max-w-lg bg-slate-900/90 backdrop-blur-xl border border-cyan-500/30 rounded-3xl p-6 sm:p-8 text-center shadow-2xl">
          <div
            className={`inline-flex items-center justify-center w-20 h-20 rounded-2xl text-5xl mb-4 shadow-lg ${
              isWin
                ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-amber-500/30'
                : isDraw
                ? 'bg-slate-700'
                : 'bg-gradient-to-br from-slate-700 to-slate-800'
            }`}
          >
            {isWin ? <Trophy className="w-10 h-10 text-white" /> : isDraw ? '🤝' : '💀'}
          </div>

          <h1 className="text-3xl font-black mb-1">
            {isWin ? 'VICTORY! 勝利！' : isDraw ? 'DRAW! 引き分け' : 'DEFEAT… 敗北'}
          </h1>
          <p className="text-sm text-slate-300 mb-6">
            {isWin
              ? `${player.name}（${REGIONS[player.regionId].name}）が日本最強へ一歩近づいた！`
              : isDraw
              ? '激闘の末、両者同時に力尽きました！'
              : `${cpu.name}に敗北しました。作戦を練り直して再挑戦しよう！`}
          </p>

          <div className="grid grid-cols-3 gap-2.5 mb-6 text-left">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">経過ターン</div>
              <div className="text-xl font-black text-white">{turnNumber}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">残りHP</div>
              <div className="text-xl font-black text-emerald-300">
                {player.hp} <span className="text-xs text-slate-500">/ {player.maxHp}</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">与えた総ダメージ</div>
              <div className="text-xl font-black text-rose-300">{player.totalDamageDealt}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={startBattle}
              className="flex-1 py-3.5 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 font-bold flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              もう一度戦う
            </button>
            <button
              type="button"
              onClick={() => setScreen('region')}
              className="flex-1 py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold flex items-center justify-center gap-2 transition"
            >
              <Compass className="w-4 h-4 text-cyan-400" />
              海域選択へ
            </button>
            <XShareLink
              route="/osbt"
              text={`『おさバト』対戦結果：${isWin ? '勝利' : isDraw ? '引き分け' : '敗北'}。${player.name}（${REGIONS[player.regionId].name}）で日本の海を戦い抜いた！ #おさバト`}
              className="osbt-result-share flex-1 py-3.5 px-4 rounded-xl font-bold"
            >
              𝕏 結果をシェア
            </XShareLink>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// ==========================================
// ステータスバーコンポーネント
// ==========================================
function FighterStatusBar({
  fighter,
  region,
  isCpu,
  isActive,
}: {
  fighter: FighterState;
  region: RegionConfig;
  isCpu?: boolean;
  isActive: boolean;
}) {
  const hpPercent = Math.max(0, Math.min(100, (fighter.hp / fighter.maxHp) * 100));

  return (
    <div
      className={[
        'status-bar rounded-2xl p-2 sm:p-2.5 border transition-all bg-slate-950/75 backdrop-blur',
        isActive ? 'border-cyan-400/70 shadow-lg shadow-cyan-500/10' : 'border-white/10',
      ].join(' ')}
    >
      <div className="status-line">
        <div className="status-identity">
          <span className="status-emblem-wrap">
            <span className="status-emblem">{region.emblem}</span>
            {isActive && <span className="turn-dot" aria-label="手番" />}
          </span>
          <span className={`region-chip text-[10px] font-bold px-2 py-0.5 rounded-full border ${region.badgeColor} ${region.id === 'nihonkai' ? 'nihonkai-chip' : region.id === 'setouchi' ? 'setouchi-chip' : ''}`}>
            {region.name}
          </span>
        </div>

        <span className={`status-poison ${fighter.poison > 0 ? 'is-active' : ''}`} aria-label={fighter.poison > 0 ? `毒 ${fighter.poison}ターン` : '毒なし'}>
          <Skull className="h-3.5 w-3.5" />
          <span>{fighter.poison || 0}</span>
        </span>

        <span className="status-oxygen" aria-label={`酸素 ${fighter.oxygen}`}>
          <Droplets className="h-3.5 w-3.5" />
          <span>{fighter.oxygen}</span>
        </span>

        {isCpu && (
          <span className="status-hand-count" aria-label={`手札 ${fighter.hand.length}枚`}>
            <Layers className="h-3.5 w-3.5" />{fighter.hand.length}
          </span>
        )}

        <div className="status-health">
          <Heart className="status-heart h-3.5 w-3.5" />
          <span className="status-health-value">{fighter.hp}/{fighter.maxHp}</span>
          <div className="status-health-bar">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              hpPercent > 50
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                : hpPercent > 25
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                : 'bg-gradient-to-r from-rose-600 to-red-400'
            }`}
            style={{ width: `${hpPercent}%` }}
          />
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// ルールモーダル
// ==========================================
function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-cyan-500/30 rounded-2xl p-6 text-white shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-cyan-400" />
            おさかなバトル ルール仕様
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="font-bold text-cyan-300 mb-1">1. 勝利条件</div>
            ターン終了時に相手の体力を0以下にすれば勝利！両方0の場合は引き分けです。
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="font-bold text-cyan-300 mb-1">2. ターンの流れ</div>
            <ul className="list-disc list-inside space-y-1">
              <li>初期手札5枚・酸素0・先攻後攻ランダムで開始。</li>
              <li>ターン開始時に<strong>酸素を+1</strong>獲得。</li>
              <li>自分のターンに<strong>攻撃カード</strong>または<strong>アイテムカード</strong>を1枚使用（または何もしないでターン終了）。</li>
              <li>攻撃を受けた側は手札から<strong>防御カード</strong>を1枚使ってダメージを軽減可能。</li>
              <li>ターン終了時：攻撃側・アイテム使用側・パスした側は1枚ドロー。防御側も防御カードを使った場合のみ1枚ドロー。</li>
            </ul>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="font-bold text-cyan-300 mb-1">3. 注意事項</div>
            <ul className="list-disc list-inside space-y-1">
              <li>手札の上限は10枚です（超えるとランダムで1枚排除）。</li>
              <li>毒状態のプレイヤーは自分のターン終了時にHPが1減少します。</li>
            </ul>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm transition"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}

