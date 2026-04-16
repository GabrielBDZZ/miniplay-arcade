export interface GameModule {
  /** Unique slug used in routes: /game/<id> */
  id: string;
  /** Display name */
  name: string;
  /** Short description for the card */
  description: string;
  /** Emoji icon for the card */
  icon: string;
  /** Difficulty tag */
  difficulty: 'easy' | 'medium' | 'hard';
  /** Initialize the game inside the given container */
  init: (container: HTMLElement) => void;
  /** Cleanup timers, listeners, etc. */
  destroy: () => void;
}
