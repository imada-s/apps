export type MessageKind = 'received' | 'sent' | 'system';

export interface ChatMessage {
  id: number;
  kind: MessageKind;
  text: string;
  time?: string;
  date?: string;
}

export interface StoryChoice {
  text: string;
  next: string;
}

export interface StoryScene {
  endingId?: string;
  specialEnd5?: boolean;
  messages: Array<string | { type: 'system'; text: string }>;
  choices: StoryChoice[];
}

export interface Ending {
  id: string;
  code: string;
  title: string;
  isTrue: boolean;
}
