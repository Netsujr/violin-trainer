import { localTitle, t } from "../../i18n";
import type { Piece } from "../../music/notes";
import type { Lesson } from "../../practice/lessons";
import { h } from "../dom";

// Up to this many lessons, the strip is all there is. With more, it names each stage, and All lessons joins the title.
export const STRIP_ALONE = 12;

type Options = {
  lessons: Lesson[];
  // The lesson open, and the one the player is on.
  open: Lesson;
  current: Lesson;
  isFinished: (lesson: Lesson) => boolean;
  pick: (lesson: Lesson) => void;
};

const nameOf = ({ number }: Lesson) => t.lessons.lessons[number - 1].name;
const stagesOf = (lessons: Lesson[]) => t.lessons.stages.map((name, stage) => ({ name, lessons: lessons.filter((lesson) => lesson.stage === stage) }));
const stateOf = ({ open, current, isFinished }: Options, lesson: Lesson) =>
  `${isFinished(lesson) ? " done" : ""}${lesson === current ? " current" : ""}${lesson === open ? " open" : ""}`;

// The lessons as numbers on one line, to jump to one nearby: those finished in blue, the one open in brass, and the one
// the player is on outlined. It slides when they don't all fit, with the one open in view.
export function lessonStrip(options: Options) {
  const { lessons, open, isFinished, pick } = options;
  const number = (lesson: Lesson) =>
    h(
      "button",
      {
        type: "button",
        className: `lesson-number${stateOf(options, lesson)}`,
        ariaLabel: `${t.lessons.lesson(lesson.number)}: ${nameOf(lesson)}${isFinished(lesson) ? `, ${t.lessons.done}` : ""}`,
        ariaCurrent: lesson === open ? "true" : null,
        onclick: () => pick(lesson),
      },
      String(lesson.number),
    );
  return h(
    "nav",
    { className: "lesson-strip", ariaLabel: t.screens.Lessons },
    ...stagesOf(lessons).map((stage) => h("div", {}, ...(lessons.length > STRIP_ALONE ? [h("span", {}, stage.name)] : []), h("div", {}, ...stage.lessons.map(number)))),
  );
}

// Every lesson by name with its piece, a column a stage, with how much of each is done.
export function lessonMap(options: Options, pieces: Piece[]) {
  const { lessons, current, isFinished, pick } = options;
  const line = (lesson: Lesson) => {
    const piece = pieces.find(({ id }) => id === lesson.goal.pieceId)!;
    return h(
      "li",
      {},
      h(
        "button",
        { type: "button", className: `lesson-line${stateOf(options, lesson)}`, onclick: () => pick(lesson) },
        h("span", { className: `lesson-number${stateOf(options, lesson)}`, ariaHidden: "true" }, isFinished(lesson) ? "✓" : String(lesson.number)),
        h("strong", {}, `${lesson.number}. ${nameOf(lesson)}`),
        h("span", { className: "lesson-piece" }, lesson === current ? t.lessons.youAreHere : localTitle(piece.id, piece.title)),
      ),
    );
  };
  return h(
    "div",
    { className: "lesson-map" },
    ...stagesOf(lessons).map((stage) => {
      const [done, count] = [stage.lessons.filter(isFinished).length, stage.lessons.length];
      return h("div", {}, h("h2", {}, stage.name), h("p", {}, done ? t.lessons.stageDone(done, count) : t.lessons.lessonCount(count)), h("ol", {}, ...stage.lessons.map(line)));
    }),
  );
}
