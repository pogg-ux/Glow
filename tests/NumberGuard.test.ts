import { describe, expect, it } from "vitest";
import { checkNumbers, chooseSimplified, numberKeys, normalizeNumber } from "../src/core/NumberGuard";

describe("NumberGuard.extract", () => {
  it("doses with units", () => {
    expect(numberKeys("Take 500 mg by mouth")).toEqual(["500mg"]);
    expect(numberKeys("500mg")).toEqual(["500mg"]);
    expect(numberKeys("500 milligrams")).toEqual(["500mg"]);
    expect(numberKeys("250 mcg")).toEqual(["250mcg"]);
  });

  it("mg/mL concentrations and mL volumes", () => {
    expect(numberKeys("Each 5 mL contains 160 mg/mL")).toEqual(["160mg/ml", "5ml"]);
    expect(numberKeys("10 milliliters")).toEqual(["10ml"]);
  });

  it("decimals", () => {
    expect(numberKeys("2.5 mL")).toEqual(["2.5ml"]);
    expect(numberKeys(".5 mg")).toEqual(["0.5mg"]);
    expect(normalizeNumber("2.50")).toBe("2.5");
    expect(normalizeNumber("2.0")).toBe("2");
  });

  it("fractions and mixed numbers", () => {
    expect(numberKeys("1/2 tablet")).toEqual(["1/2"]);
    expect(numberKeys("1 1/2 tsp")).toEqual(["1 1/2tsp"]);
    expect(numberKeys("1/3 cup")).toEqual(["1/3"]);
    expect(numberKeys("1½ cups")).toEqual(["1 1/2"]);
    expect(numberKeys("half a tablet")).toEqual(["1/2"]);
    expect(numberKeys("BP 120/80")).toEqual(["120/80"]);
  });

  it("dates", () => {
    expect(numberKeys("Due 12/07/2026")).toEqual(["date:12/7/2026"]);
    expect(numberKeys("Due 2026-12-07")).toEqual(["date:12/7/2026"]);
    expect(numberKeys("Due December 7, 2026")).toEqual(["date:12/7/2026"]);
    expect(numberKeys("Exp 12/7")).toEqual(["date:12/7"]);
    expect(numberKeys("BP 12/7")).toEqual(["12/7"]);
    expect(numberKeys("Exp 12/27")).toEqual(["12/27"]);
    expect(numberKeys("12/7/26")).toEqual(["date:12/7/26"]);
    expect(numberKeys("may cause drowsiness")).toEqual([]);
    expect(numberKeys("Due Friday")).toEqual(["wday:friday"]);
  });

  it("dollar amounts", () => {
    expect(numberKeys("Amount due: $1,234.56")).toEqual(["$1234.56"]);
    expect(numberKeys("$50.00")).toEqual(["$50"]);
    expect(numberKeys("50 dollars")).toEqual(["$50"]);
  });

  it("phone numbers", () => {
    expect(numberKeys("Call (555) 123-4567")).toEqual(["tel:5551234567"]);
    expect(numberKeys("Call 1-800-555-0199")).toEqual(["tel:8005550199"]);
    expect(numberKeys("555.123.4567")).toEqual(["tel:5551234567"]);
  });

  it("times and frequencies", () => {
    expect(numberKeys("before 5:00 pm")).toEqual(["rel:before", "time:5:00pm"]);
    expect(numberKeys("every 4 to 6 hours")).toEqual(["4", "6h"]);
    expect(numberKeys("twice a day")).toEqual(["2x", "freq:d"]);
    expect(numberKeys("5 mg/day")).toEqual(["5mg", "freq:d"]);
    expect(numberKeys("2 times a day")).toEqual(["2x", "freq:d"]);
  });

  it("percents and number words", () => {
    expect(numberKeys("10% late fee")).toEqual(["10%"]);
    expect(numberKeys("Take two tablets")).toEqual(["2"]);
    expect(numberKeys("$5 million")).toEqual(["$5M"]);
    expect(numberKeys("Temp -5 degrees")).toEqual(["-5°"]);
    expect(numberKeys("ages 1-2")).toEqual(["1", "2"]);
    expect(numberKeys("2 or more")).toEqual(["2", "cmp:min"]);
  });

  it("text with no numbers", () => {
    expect(numberKeys("Keep out of reach of children.")).toEqual([]);
  });
});

describe("NumberGuard.check", () => {
  const label =
    "ZORVATIN 250 mg tablets. Take 1 tablet by mouth twice daily for 10 days. " +
    "Do not exceed 500 mg in 24 hours. Refills: 2. Call (555) 010-4477.";

  it("catches a dropped bare number even when \"2 times\" is present", () => {
    const simple =
      "ZORVATIN 250 mg pills. Take 1 pill 2 times a day for 10 days. " +
      "Never take more than 500 mg in 24 hours. You can refill it 2 times... call (555) 010-4477.";
    const r = checkNumbers(label, simple);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["2"]);
    expect(r.added).toEqual(["2x"]);
  });

  it("accepts a faithful rewrite", () => {
    const simple =
      "ZORVATIN 250 mg pills. Take 1 pill 2 times each day for 10 days. " +
      "Do not take more than 500 mg in 24 hours. Refills left: 2. Phone: 555-010-4477.";
    expect(checkNumbers(label, simple)).toEqual({ ok: true, missing: [], added: [], reordered: false });
  });

  it("rejects a dropped number", () => {
    const simple = "Take 1 pill 2 times a day for 10 days. Don't take too much.";
    const r = checkNumbers(label, simple);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(expect.arrayContaining(["250mg", "500mg", "24h", "tel:5550104477"]));
  });

  it("rejects a changed dose", () => {
    const r = checkNumbers("Take 2.5 mL", "Take 25 mL");
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["2.5ml"]);
    expect(r.added).toEqual(["25ml"]);
  });

  it("rejects a changed unit (mg -> g)", () => {
    expect(checkNumbers("500 mg", "500 g").ok).toBe(false);
  });

  it("rejects an added number", () => {
    const r = checkNumbers("Take with food.", "Take with 1 meal.");
    expect(r.ok).toBe(false);
    expect(r.added).toEqual(["1"]);
  });

  it("rejects a changed date or amount", () => {
    expect(checkNumbers("Pay $84.20 by 12/15/2026", "Pay $84.20 by 12/16/2026").ok).toBe(false);
    expect(checkNumbers("Pay $84.20 by 12/15/2026", "Pay $84 by 12/15/2026").ok).toBe(false);
  });

  it("accepts equivalent forms", () => {
    expect(checkNumbers("Take 1/2 tablet", "Take half a tablet").ok).toBe(true);
    expect(checkNumbers("Take ½ tablet", "Take 1/2 tablet").ok).toBe(true);
    expect(checkNumbers("Take 5 mg", "Take 5 MG").ok).toBe(true);
    expect(checkNumbers("Take 5 mg daily", "Take 5 mg every day").ok).toBe(true);
    expect(checkNumbers("Due December 7th", "Due Dec. 7").ok).toBe(true);
    expect(checkNumbers("$1,200.00 due", "You owe $1200").ok).toBe(true);
    expect(checkNumbers("Take two tablets", "Take 2 tablets").ok).toBe(true);
  });
});

describe("NumberGuard.chooseSimplified", () => {
  it("uses the simplified text when numbers match", () => {
    expect(chooseSimplified("Take 5 mL.", "Take 5 mL.")).toEqual({ use: "simplified", text: "Take 5 mL." });
  });

  it("falls back to the original on a bad rewrite", () => {
    const d = chooseSimplified("Take 5 mL every 6 hours.", "Take 5 mL every few hours.");
    expect(d.use).toBe("original");
    expect(d.text).toBe("Take 5 mL every 6 hours.");
  });

  it("falls back to the original on an empty rewrite", () => {
    expect(chooseSimplified("Take 5 mL.", "  ").use).toBe("original");
  });
});

describe("NumberGuard dates (high-confidence rule)", () => {
  it.each([
    ["Expiration date is 12/7", "It expires December 7"],
    ["Expiration date is 12/7", "It expires December seventh"],
    ["Exp 12/7", "Expires Dec. 7th"],
    ["Due 12/7/2026", "Pay by December 7, 2026"],
    ["Due 2026-12-07", "Due 12/7/2026"],
  ])("same date: %s  ==  %s", (a, b) => {
    expect(checkNumbers(a, b).ok).toBe(true);
  });

  it.each([
    ["BP 12/7", "BP December 7"],
    ["Exp 12/27", "Expires December 27"],
    ["Exp 12/7", "Expires December 8"],
    ["Due 12/7/2026", "Due December 7, 2027"],
    ["Due 12/7/26", "Due December 7, 2026"],
  ])("not proven same: %s  !=  %s", (a, b) => {
    expect(checkNumbers(a, b).ok).toBe(false);
  });
});

describe("NumberGuard negatives", () => {
  it.each([
    ["Do not take more than 2 tablets.", "Take more than 2 tablets."],
    ["Do not drive.", "Drive."],
    ["Never mix with alcohol.", "Mix with alcohol."],
    ["Don't take with food.", "Take with food."],
    ["Do not use if seal is broken.", "Use if seal is broken."],
    ["Take with food.", "Do not take with food."],
    ["Avoid sunlight.", "Go in sunlight."],
    ["No refills.", "Refills."],
    ["Do not take 2. Take 1.", "Take 2. Do not take 1."],
    ["Take no two tablets at once", "Take two tablets at once"],
    ["Is it ok? No. 5 mg is too much", "Is it ok? 5 mg is too much"],
    ["Do not take with food. Take with water.", "Take with food. Do not take with water."],
    ["Unable to pay 50", "Able to pay 50"],
  ])("rejects: %s  ->  %s", (a, b) => {
    const r = checkNumbers(a, b);
    expect(r.ok).toBe(false);
  });

  it.each([
    ["Do not exceed 4 tablets.", "Never take more than 4 tablets."],
    ["Do not drive.", "Don't drive."],
    ["Do not drive.", "You should not drive."],
    ["Avoid alcohol.", "Do not drink alcohol."],
    ["Cannot be refilled.", "Can't be refilled."],
    ["Don’t crush.", "Do not crush."],
  ])("accepts: %s  ->  %s", (a, b) => {
    expect(checkNumbers(a, b).ok).toBe(true);
  });

  it("'No.' before a number means 'number', not a negative", () => {
    expect(numberKeys("Rx No. 4471")).toEqual(["4471"]);
    expect(numberKeys("Rx No #4471")).toEqual(["4471"]);
    expect(checkNumbers("Rx No. 4471", "Prescription number 4471").ok).toBe(true);
  });

  it("reports the dropped negative", () => {
    expect(checkNumbers("Do not drive.", "Drive.").missing).toEqual(["neg:drive"]);
  });
});

describe("NumberGuard roman numerals", () => {
  it("compares by value", () => {
    expect(checkNumbers("Type II diabetes", "Type 2 diabetes").ok).toBe(true);
    expect(checkNumbers("Type II diabetes", "Type two diabetes").ok).toBe(true);
    expect(checkNumbers("Type II diabetes", "Type II diabetes").ok).toBe(true);
    expect(numberKeys("Schedule IV")).toEqual(["4"]);
    expect(numberKeys("Give IV push")).toEqual([]);
  });
});

describe("NumberGuard regressions (reviewer false accepts) — all must reject", () => {
  const pairs: Array<[string, string]> = [
    ["Take 1 tablet in the morning and 1 tablet at night.", "Take 1 tablet at night."],
    ["10 mg in the morning, 20 mg at night", "20 mg in the morning, 10 mg at night"],
    ["BP 120/80", "BP 150/100"],
    ["Strength 10/325", "Strength 20/650"],
    ["1/2", "2/4"],
    ["Take 1/2 tablet", "Take 0.5 tablet"],
    ["Take 5 mgs", "Take 5 tablets"],
    ["Pressure 100 psi", "Pressure 100 bar"],
    ["Temp 98.6°F", "Temp 98.6°C"],
    ["5 mm", "5 cm"],
    ["Temp -5 degrees", "Temp 5 degrees"],
    ["Pay €5", "Pay £5"],
    ["Pay €5", "Pay 5 USD"],
    ["Due March 5", "Due May 5"],
    ["Take ½ tablet", "Take ¼ tablet"],
    ["Take half a tablet", "Take a tablet"],
    ["$5 million", "$5 billion"],
    ["Take once a day", "Take once a week"],
    ["5 μg", "5 μL"],
    ["Take 5 mg daily", "Take 5 mg weekly"],
    ["Take 2 or more", "Take 2 or fewer"],
    ["Do not take more than 2", "Do not take less than 2"],
    ["Type II", "Type III"],
    ["30 minutes before meals", "30 minutes after meals"],
    ["Stop taking 5 mg", "Take 5 mg"],
    ["Do not stop taking this", "Do not take this"],
    ["Take 5 mg unless pregnant", "Take 5 mg if pregnant"],
    ["Take only 1", "Take 1"],
    ["Give every other week", "Give sometimes"],
    ["Give every other week", "Give every week"],
    ["Schedule IV", "Schedule 5"],
    ["2nd dose", "3rd dose"],
    ["Due Monday", "Due Tuesday"],
    ["Level < 5", "Level > 5"],
  ];
  it.each(pairs)("%s  ->  %s", (original, simplified) => {
    expect(checkNumbers(original, simplified).ok).toBe(false);
  });

  it("flags a pure reorder", () => {
    const r = checkNumbers("10 mg then 20 mg", "20 mg then 10 mg");
    expect(r).toEqual({ ok: false, missing: [], added: [], reordered: true });
  });
});
