import { useEffect, useState } from 'react';
import { ChatScreen } from '../components/ChatScreen';
import { HomeScreen } from '../components/HomeScreen';
import { useStoryGame } from '../hooks/useStoryGame';

export default function KisaragiEscapePage() {
  const [chatOpen, setChatOpen] = useState(false);
  const game = useStoryGame();

  useEffect(() => {
    document.title = 'きさらぎ駅からの脱出';
  }, []);

  const achievements = game.endings.map((ending) => {
    const isUnlocked = game.unlockedEndings.includes(ending.id);
    return {
      id: ending.id,
      title: `${ending.code}：${ending.title}`,
      lockedTitle: `${ending.code}：？？？`,
      isUnlocked,
      unlockedDescription: 'エンディング達成済み',
      lockedDescription: '未達成のエンディング',
      unlockedIcon: ending.isTrue ? '★' : '済',
      lockedIcon: '？',
      isHighlighted: ending.isTrue,
    };
  });

  const openChat = () => {
    setChatOpen(true);
    game.beginStory();
  };

  const closeChat = () => {
    setChatOpen(false);
    window.setTimeout(game.reset, 280);
  };

  return (
    <main className="app-shell">
      <div className="phone">
        <HomeScreen
          isOpen={!chatOpen}
          appTitle="きさらぎ駅からの脱出"
          listTitle="トーク"
          achievementHeading="エンディング実績"
          conversation={{
            name: '美咲',
            avatarLabel: '美咲',
            preview: game.preview,
            time: game.previewTime,
            unreadCount: game.unreadCount,
          }}
          achievements={achievements}
          onOpenConversation={openChat}
        />
        <ChatScreen
          isOpen={chatOpen}
          contactName="美咲"
          chatLabel="美咲とのチャット"
          messages={game.messages}
          choices={game.choices}
          onBack={closeChat}
          onChoose={game.choose}
          onEnter={game.chooseFirst}
        />
      </div>
    </main>
  );
}
