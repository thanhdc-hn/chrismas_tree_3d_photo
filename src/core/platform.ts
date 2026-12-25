export type Delegate = 'GPU' | 'CPU';

export interface Platform {
  userAgent: string;
  maxTouchPoints: number;
}

export function isIOS({ userAgent, maxTouchPoints }: Platform): boolean {
  // iPadOS 13+ reports itself as a Mac
  return /iPad|iPhone|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/** Phone GPU drivers can load the hand model and then silently miss hands, so phones default to the CPU. */
export function chooseDelegate(forced: string | null, platform: Platform): Delegate {
  const choice = forced?.toUpperCase();
  if (choice === 'GPU' || choice === 'CPU') return choice;
  return isIOS(platform) || /Android/.test(platform.userAgent) ? 'CPU' : 'GPU';
}
