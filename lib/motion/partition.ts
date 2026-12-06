// « La partition » : how the wheel reads each part of the site (the tempo engine is in lib/motion/scroll.ts).
// One table, so the pace of the whole story is tuned in one place. A section's own data-tempo attribute wins over it.
//   lent     a scene the scroll plays (a study told frame by frame, the paper becoming a screen): more notches, so the
//            visitor has the time to see what changes;
//   pose     a page of reading (the cahier, a study's text, who we are);
//   courant  the browser's own distance (navigation, forms, calls to action): the default;
//   vif      a passage from one scene to the next (it only gives back what a slower scale took, never more).
// Wheel and trackpad only: touch, keyboard and the scrollbar keep their native distances.

export type Tempo = "lent" | "pose" | "courant" | "vif";

/** Distance of a notch against the browser's own (the home reel multiplies it by its own .8). */
export const TEMPO: Record<Tempo, number> = { lent: .82, pose: .92, courant: 1, vif: 1.25 };

/** The home reel's phases (its root's data-reel-phase): its transfer to the carousel is a passage (client, 6 Dec:
 *  « l'arrivée est trop longue »). */
export const REEL_TEMPO: Record<string, Tempo> = { arrival: "vif" };

export const PARTITION: readonly (readonly [selector: string, tempo: Tempo])[] = [
  // the home: « La Maison » is read, « Trois études » is looked at, « Du papier à l'écran » is played
  ["#presentation", "pose"],
  ["#etudes", "pose"],
  [".numerique", "lent"],
  // an atelier: « Un même stand, trois lectures »
  [".ws-recits", "lent"],
  // La Maison: who we are, then « Un projet, trois gestes »
  [".lm-qui", "pose"],
  [".lm-gestes", "lent"],
  // a study: its text, and the story its pictures tell
  [".etude-sheet", "pose"],
  [".etude-recit", "lent"],
  // the cahier pages (the method, the brand, the two univers)
  [".repere-corps", "pose"],
];
