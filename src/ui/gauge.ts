import { t } from "../i18n";
import { levelOf } from "../music/difficulty";
import type { Piece } from "../music/notes";
import { h } from "./dom";

// How hard a piece is, as a line: longer the harder it is, in five shades from green to red.
export const gauge = (piece: Piece) => {
  const level = levelOf(piece);
  return h("span", { className: `gauge level-${level}`, role: "img", ariaLabel: t.difficultyLevel(level) });
};
