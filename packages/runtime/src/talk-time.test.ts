import { expect, it } from "vitest";
import {
  arriveAt,
  countdown,
  elapsedSeconds,
  formatClock,
  paceFor,
  paceLabel,
  parseTalkLength,
  parseTimerRecord,
  plannedStart,
  startTiming,
  talkLengthRecord,
  timerRecord,
} from "./talk-time";

it("elapsed time is whole seconds since the start, zero while stopped or before the start", () => {
  expect(elapsedSeconds(null, 90_000)).toBe(0);
  expect(elapsedSeconds(10_000, 81_999)).toBe(71);
  expect(elapsedSeconds(10_000, 9_000)).toBe(0);
});

it("the clock shows minutes and seconds, and hours from an hour on", () => {
  expect(formatClock(0)).toBe("00:00");
  expect(formatClock(3599)).toBe("59:59");
  expect(formatClock(3662)).toBe("1:01:02");
});

it("the countdown stays neutral above five minutes left and warns from 5:00", () => {
  expect(countdown(20, 0)).toEqual({ time: "20:00", overtime: false, tone: "normal" });
  expect(countdown(20, 899)).toEqual({ time: "05:01", overtime: false, tone: "normal" });
  expect(countdown(20, 900)).toEqual({ time: "05:00", overtime: false, tone: "warning" });
});

it("the countdown turns to the error tone from 1:00 left", () => {
  expect(countdown(20, 1139)).toEqual({ time: "01:01", overtime: false, tone: "warning" });
  expect(countdown(20, 1140)).toEqual({ time: "01:00", overtime: false, tone: "error" });
  expect(countdown(20, 1200)).toEqual({ time: "00:00", overtime: false, tone: "error" });
});

it("past zero the countdown shows the overtime with a plus sign", () => {
  expect(countdown(20, 1272)).toEqual({ time: "+01:12", overtime: true, tone: "error" });
  expect(countdown(0.5, 3631)).toEqual({ time: "+1:00:01", overtime: true, tone: "error" });
});

it("a slide is planned to start after the planned time of every slide before it", () => {
  const slides = [{ time: 2 }, { time: 1 }, { time: 3 }];
  expect([1, 2, 3].map((no) => plannedStart(slides, 6, no))).toEqual([0, 120, 180]);
});

it("slides without a time share what is left of the talk length evenly", () => {
  const slides = [{ time: 4 }, {}, { time: 2 }, {}, {}];
  expect([2, 3, 4, 5].map((no) => plannedStart(slides, 12, no))).toEqual([240, 360, 480, 600]);
});

it("slides without a time get none when the timed slides use up the talk length", () => {
  const slides = [{ time: 8 }, {}, { time: 4 }, {}];
  expect([2, 3, 4].map((no) => plannedStart(slides, 10, no))).toEqual([480, 480, 720]);
});

it("pace is on pace within 30 seconds of the planned start either way", () => {
  expect(paceLabel(150, 120)).toBe("on pace");
  expect(paceLabel(90, 120)).toBe("on pace");
  expect(paceLabel(151, 120)).toBe("0:31 behind");
  expect(paceLabel(89, 120)).toBe("0:31 ahead");
});

it("pace names how far behind or ahead of the planned start the slide was reached", () => {
  expect(paceLabel(270, 180)).toBe("1:30 behind");
  expect(paceLabel(120, 180)).toBe("1:00 ahead");
  expect(paceLabel(900, 180)).toBe("12:00 behind");
});

it("pace counts the plan from the slide the timer started on", () => {
  const slides = [{ time: 2 }, { time: 1 }, { time: 3 }, { time: 4 }];
  const timing = startTiming(1_000_000, 2);
  expect(paceFor(slides, 10, timing)).toBe("on pace");
  expect(paceFor(slides, 10, arriveAt(timing, 3, 1_060_000))).toBe("on pace");
  expect(paceFor(slides, 10, arriveAt(timing, 4, 1_330_000))).toBe("1:30 behind");
});

it("the arrival stays put while the speaker is seen on the same slide", () => {
  const timing = arriveAt(startTiming(1_000_000, 2), 3, 1_060_000);
  expect(arriveAt(timing, 3, 1_500_000)).toBe(timing);
});

it("a saved timer reads back with its start slide and the arrival on the current slide", () => {
  const timing = {
    started: 1_765_000_000_123,
    startSlide: 2,
    slide: 4,
    arrived: 1_765_000_200_000,
  };
  expect(parseTimerRecord(timerRecord(timing))).toEqual(timing);
});

it.each([
  ["no record", null],
  ["unreadable JSON", "{started"],
  ["a bare number", "1765000000123"],
  [
    "another version",
    JSON.stringify({ version: 2, started: 1, startSlide: 1, slide: 1, arrived: 1 }),
  ],
  ["no version", JSON.stringify({ started: 1, startSlide: 1, slide: 1, arrived: 1 })],
  [
    "a start that is not a number",
    JSON.stringify({ version: 1, started: "1", startSlide: 1, slide: 1, arrived: 1 }),
  ],
  ["no arrival", JSON.stringify({ version: 1, started: 1, startSlide: 1, slide: 1 })],
  ["slide 0", JSON.stringify({ version: 1, started: 1, startSlide: 0, slide: 1, arrived: 1 })],
])("a timer record with %s reads as no saved start", (_case, raw) => {
  expect(parseTimerRecord(raw)).toBeNull();
});

it("a saved talk length reads back in minutes", () => {
  expect(parseTalkLength(talkLengthRecord(25.5))).toBe(25.5);
});

it.each([
  ["no record", null],
  ["unreadable JSON", "minutes"],
  ["another version", JSON.stringify({ version: 2, minutes: 20 })],
  ["zero minutes", JSON.stringify({ version: 1, minutes: 0 })],
  ["minutes as text", JSON.stringify({ version: 1, minutes: "20" })],
])("a talk length record with %s reads as no length chosen", (_case, raw) => {
  expect(parseTalkLength(raw)).toBeUndefined();
});
