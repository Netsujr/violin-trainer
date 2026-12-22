import { describe, expect, it } from "vitest";
import { planOn, plansFromDays, routineFrom, setDayMinutes, stepMinutes, weekday, type Plans } from "../src/practice/plan";

// Monday 21 December 2026 to Sunday 27th.
const MON = "2026-12-21", TUE = "2026-12-22", WED = "2026-12-23", SUN = "2026-12-27";
const weekdaysOnly = [true, true, true, true, true, false, false];

describe("the routine", () => {
  const plans = (): Plans => ({
    routines: [
      { from: "2026-12-01", items: [{ pieceId: "scale", minutes: 10, days: Array(7).fill(true) }] },
      { from: TUE, items: [{ pieceId: "scale", minutes: 10, days: Array(7).fill(true) }, { pieceId: "minuet", minutes: 20, days: weekdaysOnly }] },
    ],
    dayChanges: {},
  });

  it("counts weekdays from Monday", () => {
    expect([MON, TUE, SUN].map(weekday)).toEqual([0, 1, 6]);
  });

  it("plans a day from the routine as it was then, on its weekdays", () => {
    expect(planOn(plans(), MON)).toEqual([{ pieceId: "scale", minutes: 10 }]);
    expect(planOn(plans(), WED).map((piece) => piece.pieceId)).toEqual(["scale", "minuet"]);
    expect(planOn(plans(), SUN).map((piece) => piece.pieceId)).toEqual(["scale"]);
    expect(planOn({ ...plans(), routines: [] }, WED)).toEqual([]);
  });

  it("changes one day: skips a routine piece, adds one, and a routine piece keeps its place with the day's own minutes", () => {
    const changed = { ...plans(), dayChanges: { [WED]: { skipped: ["minuet"], added: [{ pieceId: "ode" }, { pieceId: "scale", minutes: 30 }] } } };
    expect(planOn(changed, WED)).toEqual([{ pieceId: "scale", minutes: 30 }, { pieceId: "ode" }]);
    expect(planOn(changed, "2026-12-30").map((piece) => piece.pieceId)).toEqual(["scale", "minuet"]);
  });

  it("sets a piece's minutes for one day, and follows the routine again once they're the usual ones", () => {
    const changed = plans();
    setDayMinutes(changed, WED, "scale", 15);
    setDayMinutes(changed, WED, "scale", 20);
    expect(planOn(changed, WED)).toEqual([{ pieceId: "scale", minutes: 20 }, { pieceId: "minuet", minutes: 20 }]);
    expect(planOn(changed, "2026-12-30")[0].minutes).toBe(10);
    setDayMinutes(changed, WED, "scale", 10);
    expect(changed.dayChanges).toEqual({});
  });

  it("changes from today on: today's own version, or a copy of the one running, leaving the past as it was", () => {
    const today = plans();
    routineFrom(today.routines, TUE).push({ pieceId: "ode", days: Array(7).fill(true) });
    expect(today.routines).toHaveLength(2);
    const later = plans();
    routineFrom(later.routines, WED)[0].days[2] = false;
    expect(later.routines.map((routine) => routine.from)).toEqual(["2026-12-01", TUE, WED]);
    expect(planOn(later, TUE).map((piece) => piece.pieceId)).toEqual(["scale", "minuet"]);
    expect(planOn(later, WED).map((piece) => piece.pieceId)).toEqual(["minuet"]);
    expect(planOn(later, "2026-12-30").map((piece) => piece.pieceId)).toEqual(["minuet"]);
  });
});

describe("minutes", () => {
  it("step in fives to an hour, and below 5 to any time", () => {
    expect([stepMinutes(undefined, 1), stepMinutes(5, 1), stepMinutes(60, 1)]).toEqual([5, 10, 60]);
    expect([stepMinutes(10, -1), stepMinutes(5, -1), stepMinutes(undefined, -1)]).toEqual([5, undefined, undefined]);
  });

  it("move a target saved between steps to the next one either way", () => {
    expect([stepMinutes(2, 1), stepMinutes(7, 1), stepMinutes(7, -1), stepMinutes(3, -1)]).toEqual([5, 10, 5, undefined]);
  });
});

describe("plans saved for each date", () => {
  it("make today's plan, or the next one's, the routine from today, every day, and keep every planned day as it was", () => {
    const plan: Record<string, string[]> = { "2026-12-15": ["scale"], [WED]: ["scale", "minuet"], [SUN]: ["minuet"], "2026-12-30": ["scale", "minuet"] };
    const targets = { [WED]: { scale: 10 }, "2026-12-30": { scale: 15 } };
    const plans = plansFromDays(plan, targets, TUE);
    expect(plans.routines).toEqual([{ from: TUE, items: [{ pieceId: "scale", minutes: 10, days: Array(7).fill(true) }, { pieceId: "minuet", days: Array(7).fill(true) }] }]);
    for (const day of Object.keys(plan)) expect(planOn(plans, day)).toEqual(expect.arrayContaining(plan[day].map((pieceId) => expect.objectContaining({ pieceId }))));
    expect(planOn(plans, "2026-12-15")).toEqual([{ pieceId: "scale" }]);
    expect(planOn(plans, SUN)).toEqual([{ pieceId: "minuet" }]);
    expect(planOn(plans, "2026-12-30").find((piece) => piece.pieceId === "scale")?.minutes).toBe(15);
    expect(plans.dayChanges[WED]).toBeUndefined();
    expect(planOn(plans, TUE).map((piece) => piece.pieceId)).toEqual(["scale", "minuet"]);
  });

  it("make no routine when nothing is planned from today on", () => {
    expect(plansFromDays({ "2026-12-15": ["scale"] }, {}, TUE)).toEqual({ routines: [], dayChanges: { "2026-12-15": { added: [{ pieceId: "scale" }], skipped: [] } } });
  });
});
