import video from "../../assets/bow-hold.mp4";
import { t } from "../../i18n";
import { h } from "../dom";

// Each point has this long in the video, one after the other. The last runs on to the end.
const POINT_SECONDS = 2.2;
// Kept clear of the next point's first frame.
const EDGE = 0.1;

// The bow hold as a video: each finger lights up as it goes on, with its point marked beside it. It plays round and
// round. A point pressed plays its part alone, then waits there.
export function bowHold(points: string[]) {
  // Where to stop, for a point played alone.
  let stopAt: number | null = null;
  const film = h("video", { src: video, muted: true, loop: true, playsInline: true, preload: "auto", ariaLabel: t.lessons.steps.holdBow.name });
  // A browser can refuse to play by itself, and then Play does it.
  const play = () => void film.play().catch(() => {});
  const items = points.map((point, index) =>
    h(
      "button",
      {
        type: "button",
        onclick() {
          stopAt = index < points.length - 1 ? (index + 1) * POINT_SECONDS - EDGE : null;
          film.currentTime = index * POINT_SECONDS + EDGE / 2;
          play();
        },
      },
      point,
    ),
  );
  const toggle = h("button", {
    type: "button",
    className: "ghost-button",
    onclick() {
      stopAt = null;
      if (film.paused) play();
      else film.pause();
    },
  });

  function show() {
    if (stopAt !== null && film.currentTime >= stopAt) {
      stopAt = null;
      film.pause();
    }
    const now = Math.min(points.length - 1, Math.floor(film.currentTime / POINT_SECONDS));
    items.forEach((item, index) => (item.ariaCurrent = index === now ? "step" : "false"));
  }
  const showToggle = () => (toggle.textContent = film.paused ? t.play : t.pause);
  const follow = () => {
    show();
    if (!film.paused) requestAnimationFrame(follow);
  };
  film.onplay = () => {
    showToggle();
    follow();
  };
  film.onpause = showToggle;
  film.onseeked = show;
  show();
  showToggle();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) play();

  return h("div", { className: "how-card film" }, film, h("div", {}, h("ol", { className: "how-points" }, ...items.map((item) => h("li", {}, item))), toggle));
}
