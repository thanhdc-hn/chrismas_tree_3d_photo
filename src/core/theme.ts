import type { Mode } from '../types';

/** Texts that differ between Christmas and New Year. */
export interface Theme {
  title: string;
  guideTitle: string;
  fistEffect: string;
  palmEffect: string;
  waveEffect: string;
  shortcuts: string;
  modeLabel: Record<Mode, string>;
  imagePrefix: string;
}

const CHRISTMAS: Theme = {
  title: 'Merry Christmas',
  guideTitle: 'Control the Tree by Hand',
  fistEffect: 'Gathers the particles into a tree',
  palmEffect: 'Bursts into a nebula; move your hand to turn the view',
  waveEffect: 'Spins the tree',
  shortcuts: 'T tree · S scatter',
  modeLabel: { TREE: 'Fist · Tree', SCATTER: 'Open palm · Nebula', FOCUS: 'Point · Photo' },
  imagePrefix: 'christmas-tree',
};

export function themeFor(year: number | null): Theme {
  if (year === null) return CHRISTMAS;
  return {
    title: 'Happy New Year',
    guideTitle: `Control ${year} by Hand`,
    fistEffect: `Gathers the particles into ${year}`,
    palmEffect: 'Sets off fireworks; move your hand to turn the view',
    waveEffect: 'Spins the number',
    shortcuts: `T ${year} · S fireworks`,
    modeLabel: { TREE: `Fist · ${year}`, SCATTER: 'Open palm · Fireworks', FOCUS: 'Point · Photo' },
    imagePrefix: `new-year-${year}`,
  };
}
