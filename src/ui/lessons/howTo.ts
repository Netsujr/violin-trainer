import { h, svg } from "../dom";
import { t } from "../../i18n";

const mark = (x: number, y: number, number: number) =>
  svg("g", { class: "how-mark" }, svg("circle", { cx: x, cy: y, r: 13 }), Object.assign(svg("text", { x, y: y + 5, "text-anchor": "middle" }), { textContent: String(number) }));
const word = (x: number, y: number, text: string) => Object.assign(svg("text", { x, y, "text-anchor": "middle", class: "how-word" }), { textContent: text });

// The violin from the front, as it hangs: scroll up, and where it meets the player, numbered as the points beside it.
function violin() {
  // Set wider apart than they are, so their names fit.
  const strings = [88, 96, 104, 112];
  return svg(
    "svg",
    { viewBox: "0 0 200 330", role: "img", "aria-label": t.lessons.steps.holdViolin.name },
    svg("path", {
      class: "how-wood",
      d: "M100 138C126 138 142 149 142 168C142 181 137 186 133 192C122 199 122 226 134 233C143 240 150 250 150 266C150 293 128 306 100 306C72 306 50 293 50 266C50 250 57 240 66 233C78 226 78 199 67 192C63 186 58 181 58 168C58 149 74 138 100 138Z",
    }),
    svg("path", { class: "how-dark", d: "M83 44H117L121 204H79Z" }),
    svg("path", { class: "how-dark", d: "M83 22C83 4 117 4 117 22V44H83Z" }),
    svg("path", { class: "how-dark", d: "M84 254H116L110 296H90Z" }),
    svg("path", { class: "how-line", d: "M80 232H120" }),
    ...strings.map((x, index) => svg("path", { class: index === 1 || index === 2 ? "how-string lit" : "how-string", d: `M${x} 44V256` })),
    // The chin rest, on the low side of the tailpiece.
    svg("ellipse", { class: "how-dark", cx: 72, cy: 280, rx: 19, ry: 15 }),
    ...["G", "D", "A", "E"].map((name, index) => word(strings[index], 36, t.strings[name as "G"])),
    mark(100, 312, 1),
    mark(72, 280, 2),
    mark(134, 84, 3),
  );
}

// The bow's end that's held, from the player's side, its tip off to the left, with where each finger goes.
function bow() {
  return svg(
    "svg",
    { viewBox: "90 20 250 100", role: "img", "aria-label": t.lessons.steps.holdBow.name },
    svg("path", { class: "how-stick", d: "M0 62H312" }),
    svg("path", { class: "how-hair", d: "M0 98H226" }),
    svg("path", { class: "how-dark", d: "M214 68H292V102H222C214 102 220 86 214 68Z" }),
    svg("path", { class: "how-line", d: "M314 62H330" }),
    mark(208, 84, 1),
    mark(212, 46, 2),
    mark(240, 46, 2),
    mark(172, 48, 3),
    mark(290, 44, 4),
  );
}

// A how-to card: the picture, and what goes where, a short line for each number on it. The mic can't check any of it.
export const howTo = (picture: "violin" | "bow", points: string[]) =>
  h("div", { className: "how-card" }, h("div", { className: `how-picture ${picture}` }, picture === "violin" ? violin() : bow()), h("ol", { className: "how-points" }, ...points.map((point) => h("li", {}, point))));
