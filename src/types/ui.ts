export interface ConversationMessage {
  id: number;
  kind: 'received' | 'sent' | 'system';
  text: string;
  time?: string;
  date?: string;
}

export interface ConversationChoice {
  text: string;
  next: string;
}

export interface ConversationSummary {
  name: string;
  avatarLabel: string;
  preview: string;
  time: string;
  unreadCount: number;
}

export interface AchievementSummary {
  id: string;
  title: string;
  lockedTitle: string;
  isUnlocked: boolean;
  unlockedDescription: string;
  lockedDescription: string;
  unlockedIcon: string;
  lockedIcon: string;
  isHighlighted?: boolean;
}
