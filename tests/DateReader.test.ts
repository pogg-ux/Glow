import { describe, expect, it } from "vitest";
import { dateKey, findDates, isRealDate, spokenDate } from "../src/core/DateReader";

const one = (text: string) => {
  const d = findDates(text);
  expect(d).toHaveLength(1);
  return d[0]!;
};

describe("DateReader — sure dates", () => {
  it("expiration m/d with a one-digit day", () => {
    const d = one("Expiration date is 12/7");
    expect(d).toMatchObject({ month: 12, day: 7, raw: "12/7", kind: "numeric" });
    expect(spokenDate(d)).toBe("December seventh");
  });

  it("'Exp.' keeps working despite the period", () => {
    expect(one("Exp. 3/5").month).toBe(3);
  });

  it("other date words allow two-digit days", () => {
    expect(one("Payment due 12/27").day).toBe(27);
    expect(one("DOB: 4/15").month).toBe(4);
  });

  it("full m/d/yyyy, any separator, no date word needed", () => {
    expect(spokenDate(one("12/7/2026"))).toBe("December seventh, 2026");
    expect(one("12-07-2026").day).toBe(7);
    expect(one("12.07.2026").year).toBe(2026);
  });

  it("ISO dates", () => {
    expect(one("2026-12-07")).toMatchObject({ kind: "iso", month: 12, day: 7, year: 2026 });
  });

  it("month names with digits, suffixes and ordinal words", () => {
    expect(one("December 7").day).toBe(7);
    expect(one("Dec. 7th, 2026").year).toBe(2026);
    expect(one("December seventh").day).toBe(7);
    expect(one("December twenty-first").day).toBe(21);
    expect(one("December twenty first").day).toBe(21);
    expect(one("Sept 30").month).toBe(9);
    expect(one("MAY 5").month).toBe(5);
  });

  it("leap years", () => {
    expect(findDates("2/29/2028")).toHaveLength(1);
    expect(findDates("2/29/2027")).toHaveLength(0);
  });

  it("dateKey matches across forms", () => {
    expect(dateKey(one("Exp 12/7"))).toBe(dateKey(one("December seventh")));
    expect(dateKey(one("12/7/2026"))).toBe(dateKey(one("December 7, 2026")));
    expect(dateKey(one("2026-12-07"))).toBe("date:12/7/2026");
  });
});

describe("DateReader — not sure, leave alone", () => {
  it.each([
    ["Exp 12/27", "expiry + two-digit day could be MM/YY"],
    ["Exp 12/07", "expiry + zero-padded could be MM/YY"],
    ["BP 12/7", "no date word"],
    ["12/7", "no date word"],
    ["Take 1/2 tablet", "fraction"],
    ["Due: 1/2 tablet", "amount after it"],
    ["Due: $50. Take 1/2", "date word is in the previous sentence"],
    ["Strength 10/325", "ratio"],
    ["12/7/26", "two-digit year"],
    ["13/7/2026", "no month 13"],
    ["2/30/2026", "no Feb 30"],
    ["Due 2/30", "no Feb 30"],
    ["Take 1.5 mg", "decimal"],
    ["ages 1-2", "range"],
    ["Call 555-123-4567", "phone"],
    ["This may 5 times", "lowercase may"],
    ["December 2026", "month + year, no day"],
    ["December 45", "no day 45"],
    ["Discard after 1/2 hour of mixing", "amount: lowercase word follows"],
    ["Take 1 tablet until 1/2 hour passes", "amount: lowercase word follows"],
    ["Use until 1/2 the bottle is gone", "amount: lowercase word follows"],
    ["Shut-off 2/3 days", "amount: lowercase word follows"],
  ])("%s  (%s)", (text) => {
    expect(findDates(text)).toEqual([]);
  });

  it("isRealDate", () => {
    expect(isRealDate(4, 31)).toBe(false);
    expect(isRealDate(2, 29)).toBe(true);
    expect(isRealDate(0, 1)).toBe(false);
  });
});
