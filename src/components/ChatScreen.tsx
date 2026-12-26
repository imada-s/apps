import { useEffect, useRef } from 'react';
import type { ConversationChoice, ConversationMessage } from '../types/ui';
import XShareLink from './XShareLink';

interface ChatScreenProps {
  isOpen: boolean;
  contactName: string;
  chatLabel: string;
  messages: ConversationMessage[];
  choices: ConversationChoice[];
  onBack: () => void;
  onChoose: (choice: ConversationChoice) => void;
  onEnter: () => void;
}

const keyboardRows = [
  [{ label: '→', side: true }, { label: 'あ' }, { label: 'か' }, { label: 'さ' }, { label: '⌫', side: true }],
  [{ label: '↺', side: true }, { label: 'た' }, { label: 'な' }, { label: 'は' }, { label: '空白', side: true }],
  [{ label: 'ABC', side: true }, { label: 'ま' }, { label: 'や' }, { label: 'ら' }],
  [{ label: '☺', side: true }, { label: '^^' }, { label: 'わ' }, { label: '、。?!', symbol: true }],
];

export function ChatScreen({ isOpen, contactName, chatLabel, messages, choices, onBack, onChoose, onEnter }: ChatScreenProps) {
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = chatRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  return (
    <section className={`screen chat-screen${isOpen ? ' active' : ''}`} aria-label={chatLabel}>
      <header className="chat-header">
        <button className="back-btn" type="button" aria-label="戻る" onClick={onBack}>‹</button>
        <span>{contactName}</span>
        <div className="site-header-actions">
          <XShareLink route="/kisaragi-station" text="『きさらぎ駅からの脱出』に挑戦中。美咲と一緒に、駅からの脱出を目指そう。">𝕏</XShareLink>
        </div>
      </header>
      <div className="chat-container" role="log" aria-live="polite" ref={chatRef}>
        {messages.map((message) => message.date ? (
          <div className="date-divider" key={message.id}>{message.date}</div>
        ) : message.kind === 'system' ? (
          <div className="message-row system-row" key={message.id}><div className="system-notice">{message.text}</div></div>
        ) : (
          <div className={`message-row ${message.kind === 'sent' ? 'sent-row' : 'received-row'}`} key={message.id}>
            <div className="message-bundle">
              <div className={`message ${message.kind}`}>{message.text}</div>
              <div className="message-meta">{message.kind === 'sent' && <span className="read-status">既読</span>}<time className="message-time">{message.time}</time></div>
            </div>
          </div>
        ))}
      </div>
      <div className="composer"><button className="composer-plus" aria-label="メニュー" type="button">＋</button><input type="text" placeholder="メッセージを入力" aria-label="メッセージ入力欄" readOnly /><button className="send-btn" aria-label="送信" type="button" onClick={onEnter}>➤</button></div>
      <div className="prediction-bar" aria-label="選択肢">
        {choices.map((choice) => <button className="prediction-choice" type="button" key={choice.text} onClick={() => onChoose(choice)}>{choice.text}</button>)}
      </div>
      <div className="mobile-keyboard" aria-label="スマホキーボード">
        {keyboardRows.flatMap((row, rowIndex) => row.map((key, index) => <button className={`kb-btn${key.side ? ' side-fn' : ''}${key.symbol ? ' symbol-key' : ''}`} type="button" key={`${rowIndex}-${index}`}>{key.label}</button>))}
        <button className="kb-btn enter-merge" type="button" title="決定・送信" onClick={onEnter}>↵</button>
      </div>
    </section>
  );
}
