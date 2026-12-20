import { formatAge, formatDuration } from "./format";

const now = new Date("2026-03-10T12:00:00Z");

describe("formatAge", () => {
  it("describes recent times in minutes, hours and days", () => {
    expect(formatAge("2026-03-10T11:59:50Z", now)).toBe("Just now");
    expect(formatAge("2026-03-10T11:30:00Z", now)).toBe("30 min ago");
    expect(formatAge("2026-03-10T11:00:00Z", now)).toBe("1 hour ago");
    expect(formatAge("2026-03-10T07:00:00Z", now)).toBe("5 hours ago");
    expect(formatAge("2026-03-09T10:00:00Z", now)).toBe("1 day ago");
    expect(formatAge("2026-03-05T12:00:00Z", now)).toBe("5 days ago");
  });

  it("shows a date once it is a week old", () => {
    expect(formatAge("2026-02-14T12:00:00Z", now)).toBe("14 Feb");
  });
});

describe("formatDuration", () => {
  it("shows minutes, hours and days", () => {
    expect(formatDuration(20)).toBe("under 1 min");
    expect(formatDuration(45 * 60)).toBe("45 min");
    expect(formatDuration(3 * 3600)).toBe("3 h");
    expect(formatDuration(3 * 3600 + 20 * 60)).toBe("3 h 20 min");
    expect(formatDuration(24 * 3600)).toBe("1 day");
    expect(formatDuration(2 * 86400 + 4 * 3600)).toBe("2 days 4 h");
  });

  it("ignores the sign", () => {
    expect(formatDuration(-90 * 60)).toBe("1 h 30 min");
  });
});
