import type { AchievementSummary, ConversationSummary } from '../types/ui';
import OtherGamesLink from './OtherGamesLink';
import XShareLink from './XShareLink';

interface HomeScreenProps {
  isOpen: boolean;
  appTitle: string;
  listTitle: string;
  achievementHeading: string;
  conversation: ConversationSummary;
  achievements: AchievementSummary[];
  onOpenConversation: () => void;
}

export function HomeScreen({ isOpen, appTitle, listTitle, achievementHeading, conversation, achievements, onOpenConversation }: HomeScreenProps) {
  const unlockedCount = achievements.filter((achievement) => achievement.isUnlocked).length;

  return (
    <section className={`screen home-screen${isOpen ? '' : ' slid-out'}`} aria-label={listTitle}>
      <header className="home-header">
        <div className="home-header-title">
          <span>{listTitle}</span>
          <span className="home-sub">{appTitle}</span>
        </div>
        <XShareLink route="/kisaragi-station" text="『きさらぎ駅からの脱出』に挑戦中。美咲と一緒に、駅からの脱出を目指そう。">
          𝕏
        </XShareLink>
      </header>
      <div className="talk-list">
        <button className="talk-item" type="button" onClick={onOpenConversation}>
          <span className="avatar">{conversation.avatarLabel}</span>
          <span className="talk-info">
            <span className="talk-top"><span className="talk-name">{conversation.name}</span><time className="talk-time">{conversation.time}</time></span>
            <span className="talk-bottom"><span className="talk-preview">{conversation.preview}</span>{conversation.unreadCount > 0 && <span className="unread-badge">{conversation.unreadCount}</span>}</span>
          </span>
        </button>
        <div className="section-divider"><span>{achievementHeading}</span><span>{unlockedCount} / {achievements.length}</span></div>
        {achievements.map((achievement) => (
          <div className={`achievement-item ${achievement.isUnlocked ? 'unlocked' : 'locked'}${achievement.isHighlighted ? ' true-end' : ''}`} key={achievement.id}>
            <span className="ach-icon">{achievement.isUnlocked ? achievement.unlockedIcon : achievement.lockedIcon}</span>
            <span><span className="ach-title">{achievement.isUnlocked ? achievement.title : achievement.lockedTitle}</span><span className="ach-desc">{achievement.isUnlocked ? achievement.unlockedDescription : achievement.lockedDescription}</span></span>
          </div>
        ))}
        <div className="home-games-entry">
          <OtherGamesLink />
        </div>
      </div>
    </section>
  );
}
