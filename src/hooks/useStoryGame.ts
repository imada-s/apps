import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, StoryChoice } from '../types/story';
import { endings, pastMessages, storyData } from '../features/user/storyData';
import { readUnlockedEndings, saveUnlockedEndings } from '../utils/storage';

const initialMessages = () => pastMessages.map((message, index) => ({ ...message, id: index + 1 }));

export function useStoryGame() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [choices, setChoices] = useState<StoryChoice[]>([]);
  const [unlockedEndings, setUnlockedEndings] = useState<string[]>(readUnlockedEndings);
  const [unreadCount, setUnreadCount] = useState(2);
  const [preview, setPreview] = useState('終点って言われて無理やり降ろされた');
  const [previewTime, setPreviewTime] = useState('00:14');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const messagesRef = useRef(messages);
  const nextId = useRef(pastMessages.length + 1);
  const storyMinute = useRef(14);
  const gameStarted = useRef(false);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const schedule = useCallback((callback: () => void, delay: number) => {
    const timer = setTimeout(callback, delay);
    timers.current.push(timer);
    return timer;
  }, []);

  const append = useCallback((kind: ChatMessage['kind'], text: string, time?: string) => {
    let messageTime = time;
    if (kind !== 'system' && !messageTime) {
      storyMinute.current += 1;
      messageTime = `${String(Math.floor(storyMinute.current / 60) % 24).padStart(2, '0')}:${String(storyMinute.current % 60).padStart(2, '0')}`;
    }
    const message: ChatMessage = { id: nextId.current++, kind, text, time: messageTime };
    setMessages((current) => [...current, message]);
    setPreview(text);
    if (messageTime) setPreviewTime(messageTime);
  }, []);

  const unlockEnding = useCallback((endingId?: string) => {
    if (!endingId) return;
    setUnlockedEndings((current) => {
      if (current.includes(endingId)) return current;
      const next = [...current, endingId];
      saveUnlockedEndings(next);
      return next;
    });
  }, []);

  const renderScene = useCallback((sceneId: string) => {
    const scene = storyData[sceneId];
    if (!scene) return;
    unlockEnding(scene.endingId);
    scene.messages.forEach((message, index) => {
      schedule(() => {
        if (typeof message === 'object') append('system', message.text);
        else append('received', message);
      }, index * 800);
    });
    schedule(() => {
      if (scene.specialEnd5) {
        let delay = 900;
        const receivedIds = messagesRef.current.filter((message) => message.kind === 'received').map((message) => message.id);
        receivedIds.forEach((id) => {
          schedule(() => {
            setMessages((current) => current.map((message) => message.id === id ? { ...message, kind: 'system', text: '美咲がメッセージを取り消しました', time: undefined } : message));
            setPreview('美咲がメッセージを取り消しました');
          }, delay);
          delay += 160;
        });
        schedule(() => append('system', '【END 5：消された存在】'), delay + 400);
      } else {
        setChoices(scene.choices);
      }
    }, scene.messages.length * 800);
  }, [append, schedule, unlockEnding]);

  const beginStory = useCallback(() => {
    setUnreadCount(0);
    if (!gameStarted.current) {
      gameStarted.current = true;
      schedule(() => renderScene('start'), 600);
    }
  }, [renderScene, schedule]);

  const choose = useCallback((choice: StoryChoice) => {
    setChoices([]);
    append('sent', choice.text);
    schedule(() => renderScene(choice.next), 900);
  }, [append, renderScene, schedule]);

  const chooseFirst = useCallback(() => {
    const first = choices[0];
    if (first) choose(first);
  }, [choices, choose]);

  const reset = useCallback(() => {
    clearTimers();
    setMessages(initialMessages());
    setChoices([]);
    setUnreadCount(2);
    setPreview('終点って言われて無理やり降ろされた');
    setPreviewTime('00:14');
    nextId.current = pastMessages.length + 1;
    storyMinute.current = 14;
    gameStarted.current = false;
  }, [clearTimers]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  return { messages, choices, unlockedEndings, unreadCount, preview, previewTime, beginStory, choose, chooseFirst, reset, endings };
}
