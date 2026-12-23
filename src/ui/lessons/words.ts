import { localTitle, t } from "../../i18n";
import { fillFingering } from "../../music/fingering";
import type { Piece } from "../../music/notes";
import type { Part } from "../../practice/laterLessons";
import { STEPS, type FirstStep, type Lesson, type LessonStep } from "../../practice/lessons";

export const lessonName = ({ number }: Lesson) => t.lessons.lessons[number - 1].name;
export const dayName = ({ number }: Lesson, day: number) => (t.lessons.lessons[number - 1].days ?? t.lessons.days)[day];

const placeOf = (pitch: string) => {
  const { string, finger } = fillFingering({ pitch });
  return t.onString(t.strings[string!], t.finger(finger!));
};

// A step's name, what to do in a line, and its card's points. After the first lesson they're the part's own, with the name
// of its piece, and what the lesson says about its new thing on the steps that start it: the new notes and the slow
// exercise, or the piece itself when there are neither.
export function stepWords(step: LessonStep, pieces: Piece[]): { name: string; tip: string; points?: string[] } {
  if (step.id in t.lessons.steps) return t.lessons.steps[step.id as FirstStep];
  const [number, part] = step.id.split(".") as [string, Part];
  const about = t.lessons.lessons[Number(number) - 1].tip!;
  const title = step.tool === "practice" ? localTitle(step.pieceId, pieces.find(({ id }) => id === step.pieceId)!.title) : undefined;
  const words = t.lessons.parts[step.tool === "technique" && step.settings.bowNotes! > 1 ? "slurs" : part];
  const startsHere = part === "wait" && !(`${number}.see` in STEPS) && !(`${number}.drill` in STEPS);
  return { name: words.name(title), tip: (startsHere ? undefined : words.tip) ?? about, points: step.tool === "see" ? step.notes.map(placeOf) : undefined };
}
