import type { Mode } from '../types';
import type { Occasion } from './occasion';

/** Texts that differ between occasions. */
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

export function themeFor(occasion: Occasion): Theme {
  switch (occasion.kind) {
    case 'christmas':
      return CHRISTMAS;
    case 'newYear':
      return { ...withFireworks(String(occasion.year)), title: 'Happy New Year', imagePrefix: `new-year-${occasion.year}` };
    case 'lunar':
      return {
        ...withFireworks(String(occasion.year)),
        title: 'Happy Lunar New Year',
        imagePrefix: `lunar-new-year-${occasion.year}`,
      };
    case 'birthday':
      return {
        ...withFireworks('cake'),
        title: 'Happy Birthday',
        guideTitle: 'Control the Cake by Hand',
        fistEffect: 'Gathers the particles into a cake and lights the candles',
        waveEffect: 'Blows out the candles, then spins the cake',
        imagePrefix: 'birthday',
      };
  }
}

function withFireworks(shape: string): Theme {
  return {
    ...CHRISTMAS,
    guideTitle: `Control ${shape} by Hand`,
    fistEffect: `Gathers the particles into ${shape}`,
    palmEffect: 'Sets off fireworks; move your hand to turn the view',
    waveEffect: 'Spins the number',
    shortcuts: `T ${shape} · S fireworks`,
    modeLabel: { TREE: `Fist · ${shape}`, SCATTER: 'Open palm · Fireworks', FOCUS: 'Point · Photo' },
  };
}
