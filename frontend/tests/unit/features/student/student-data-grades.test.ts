import { describe, expect, it } from "vite-plus/test";

import {
  averageOfPeriod,
  averageOfRowInPeriod,
  currentPeriodName,
  periodOfDate,
  trendOf,
  yearAverage,
} from "@/features/student/student-data";

import { gradeRow, period } from "../../../support/student-builders";

describe("the average of the student", () => {
  it("is the mean of the scores of the period", () => {
    const rows = [
      gradeRow({ grades: { "Primer periodo": 4 } }),
      gradeRow({ course_subject_id: "cs2", grades: { "Primer periodo": 3 } }),
    ];

    expect(averageOfPeriod(rows, "Primer periodo")).toBe(3.5);
  });

  it("has no average when the period has no scores", () => {
    expect(averageOfPeriod([gradeRow()], "Tercer periodo")).toBeNull();
  });

  it("falls back to the year when there is no period to read", () => {
    expect(averageOfRowInPeriod(gradeRow(), null)).toBe(3.5);
  });

  it("is the mean of the averages of the subjects for the year", () => {
    const rows = [
      gradeRow({ average: 4 }),
      gradeRow({ course_subject_id: "cs2", average: 3 }),
      gradeRow({ course_subject_id: "cs3", average: null }),
    ];

    expect(yearAverage(rows)).toBe(3.5);
  });
});

describe("the period a day belongs to", () => {
  const periods = [
    period({ id: "p1", name: "Primer periodo" }),
    period({
      id: "p2",
      name: "Segundo periodo",
      start_date: "2026-04-01",
      end_date: "2026-06-30",
    }),
  ];

  it("finds the period that was open", () => {
    expect(periodOfDate("2026-05-10T12:00:00Z", periods)?.name).toBe("Segundo periodo");
  });

  it("takes the last day of the period whole", () => {
    expect(periodOfDate("2026-03-31T18:00:00Z", periods)?.name).toBe("Primer periodo");
  });

  it("knows the period the school is in", () => {
    const current = period({ id: "p2", name: "Segundo periodo", is_current: true });
    expect(currentPeriodName([period({}), current])).toBe("Segundo periodo");
  });
});

describe("how a note moved between periods", () => {
  const names = ["Primer periodo", "Segundo periodo"];

  it("says that the note went up", () => {
    const row = gradeRow({ grades: { "Primer periodo": 3, "Segundo periodo": 4 } });
    expect(trendOf(row, names)).toBe("up");
  });

  it("says that the note went down", () => {
    const row = gradeRow({ grades: { "Primer periodo": 4, "Segundo periodo": 3 } });
    expect(trendOf(row, names)).toBe("down");
  });

  it("has no trend with a single period", () => {
    const row = gradeRow({ grades: { "Primer periodo": 4 } });
    expect(trendOf(row, ["Primer periodo"])).toBeNull();
  });
});
