import type { ChatMessage, Ending, StoryScene } from '../../types/story';

export const pastMessages: Omit<ChatMessage, 'id'>[] = [
  { date: '1/7(木)', time: '19:15', kind: 'received', text: '1/9の土曜、お昼空いてる？' },
  { time: '19:16', kind: 'received', text: '駅前の新しいカフェでランチ行かへん？' },
  { time: '19:20', kind: 'sent', text: 'いいね☺️土曜なら空いてるよ！' },
  { time: '19:21', kind: 'received', text: 'やった、12時に駅前で待ち合わせな' },
  { date: '昨日', time: '22:45', kind: 'received', text: '急に仕事入ってまだ会社やわ😭' },
  { time: '22:48', kind: 'sent', text: 'お疲れ様…終電間に合いそう？' },
  { time: '23:41', kind: 'received', text: 'やっと終わった...終電で帰るわ😭' },
  { time: '23:42', kind: 'received', text: '明日のランチを楽しみに頑張った💪' },
  { time: '23:44', kind: 'sent', text: '無理せんと気をつけて帰りや' },
  { date: '今日', time: '00:13', kind: 'received', text: 'やばい' },
  { time: '00:13', kind: 'received', text: 'ここどこや' },
  { time: '00:14', kind: 'received', text: '終点って言われて無理やり降ろされた' },
];

export const endings: Ending[] = [
  { id: 'end1', code: 'TRUE END 1', title: '日常への帰還', isTrue: true },
  { id: 'end2', code: 'END 2', title: '出口のない駅', isTrue: false },
  { id: 'end3', code: 'END 3', title: '異界の住人', isTrue: false },
  { id: 'end4', code: 'END 4', title: '終わらない追跡', isTrue: false },
  { id: 'end5', code: 'END 5', title: '消された存在', isTrue: false },
];

export const storyData: Record<string, StoryScene> = {
  start: { messages: [], choices: [{ text: '駅員おらんの?', next: 'branch1' }, { text: '周りどんな感じなん?', next: 'branch2' }] },
  branch1: { messages: ['誰もおらん...改札も無人やった', '駅の明かりも消えかけて...静かすぎる', '看板にきさらぎ駅って書いてある', '何この駅、聞いたことない'], choices: [{ text: 'きさらぎ駅って都市伝説やん笑', next: 'urban_legend' }, { text: 'タクシー捕まえられそう?', next: 'taxi' }] },
  branch2: { messages: ['何もない草むらと変な霧ばっかり', '無人駅やし改札もボロボロ', '遠くから太鼓の音聞こえるんやけど怖い'], choices: [{ text: 'やば…早く離れたほうがいいやろ', next: 'run' }, { text: 'そこから何が見える?', next: 'gps' }] },
  urban_legend: { messages: ['は？何それ知らん', 'とにかく誰もいなくて寒いし不気味', '線路の向こうに明かりが見えるかも'], choices: [{ text: '線路辿って帰ろう', next: 'tracks' }, { text: 'GPS送ってきて', next: 'gps' }] },
  taxi: { messages: ['タクシーなんか走っとるわけない', '周り何もないんやて', '遠くから足音が聞こえる…'], choices: [{ text: '隠れた方がいい', next: 'hide' }, { text: '逃げた方がいい', next: 'run' }] },
  tracks: { messages: ['線路歩いてるけど暗くて足元見えへん', '小石ばっかりで歩きにくい', 'なんかトンネルが見えてきたんやけど…', '冷たい風吹いてくるし人の声も聞こえる'], choices: [{ text: '他の道は?', next: 'detour' }, { text: '進むしかないんちゃう...', next: 'end2' }] },
  detour: { messages: ['手前で線路降りて獣道みたいなとこ入った', '草むら掻き分けてるけど体力限界かも', '後ろからすごいスピードで電車の音…', 'すぐ横の茂みから「こっちや」って手招き'], choices: [{ text: 'とにかく走って', next: 'end1' }, { text: '助けてもらおう', next: 'end3' }] },
  run: { messages: ['走ってるけど足が重い', '息上がってきた', 'なんか後ろからずっと見られてる気する'], choices: [{ text: 'とにかくそこから離れな', next: 'end4' }, { text: 'どこか隠れられそうな場所ないん', next: 'hide' }] },
  gps: { messages: ['位置情報読み込めへん、ずっとグルグル', '圏外やのに変なWi-Fiだけ拾った', '名前が『オマエヲミテイル』って…', '何これ気持ち悪い'], choices: [{ text: 'スマホ再起動してみたら', next: 'end5' }, { text: '誰かのイタズラやろ笑 無視しとき', next: 'gaze' }] },
  gaze: { messages: ['無視しようとしたけど無理や', 'さっきからスマホの画面が勝手に点滅', '遠くの暗闇から何人もの目がこっち見てる', '足すくんで動かれへん…'], choices: [{ text: 'とにかくそこから離れな', next: 'end4' }, { text: 'スマホ再起動してみたら', next: 'end5' }] },
  hide: { messages: ['駅のベンチの陰にしゃがんでる', '足音が聞こえる', 'なんか片足引きずってるみたいな音する', 'え こっち向かってきてるかも'], choices: [{ text: '声出したらやばそう…', next: 'end2' }, { text: '走って逃げた方がいい', next: 'end3' }] },
  end1: { endingId: 'end1', messages: ['走ってたら急に霧が晴れてきた', '車の音聞こえてきた', '見覚えのある国道に出た…', 'すぐそこにコンビニの明かり見える', 'スマホの電波も戻ったわ', 'ほんまにありがとう、あんたのおかげ', { type: 'system', text: '【TRUE END 1：日常への帰還】' }], choices: [] },
  end2: { endingId: 'end2', messages: ['気づいたら目の前に誰もいなくなってた', 'でもなんかおかしい', 'さっきまで歩いてたはずやのに', 'また「きさらぎ駅」のホームに立ってる', '何回歩いてもここに戻ってくるんやけど', 'ねえ、まだ見てる？', { type: 'system', text: '【END 2：出口のない駅】' }], choices: [] },
  end3: { endingId: 'end3', messages: ['近づいた瞬間、視界が真っ白になった', 'あれ、でも全然怖くないや', 'すごく優しい人で、家まで送ってくれるって', '体もぽかぽかして心地いいからついていくね', '今までありがとう', { type: 'system', text: '美咲がチャットから退会しました' }, { type: 'system', text: '【END 3：異界の住人】' }], choices: [] },
  end4: { endingId: 'end4', messages: ['走っても走っても景色が全く変わらへん', '後ろの気配がどんどん増えていく', '足音も笑い声もすぐ真後ろまで来てる', 'もう足が動かへん', '誰か助けて', '助けて', 'たすけ', { type: 'system', text: '美咲がチャットから退会しました' }, { type: 'system', text: '【END 4：終わらない追跡】' }], choices: [] },
  end5: { endingId: 'end5', specialEnd5: true, messages: ['わかった、一回電源落してみるわ', 'ついたらまた連絡するな', { type: 'system', text: '美咲がチャットから退会しました' }], choices: [] },
};
