import { useSettings } from '@/hooks/useData';

/** Clean mode is mirrored as a class on <html> (set by Watchers, before first paint by index.html). */
export function isClean(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('clean');
}

const EMOJI = /\s*(?:\p{Extended_Pictographic}|️|‍)+/gu;

/** Removes emojis (and the space before them) – used for texts shown in clean mode. */
export function stripEmoji(text: string): string {
  return text.replace(EMOJI, '').trim();
}

/** The text as it should appear right now: without emojis while clean mode is on. */
export function tone(text: string): string {
  return isClean() ? stripEmoji(text) : text;
}

export function useClean(): boolean {
  return !!useSettings().cleanMode;
}

/** Text helper for components: strips emojis while clean mode is on (re-renders when the setting changes). */
export function useTone(): (text: string) => string {
  const clean = useClean();
  return (text) => (clean ? stripEmoji(text) : text);
}
