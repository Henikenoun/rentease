import { describe, expect, it } from "vitest";
import { formatCompact, formatCurrency, formatDate, initials } from "@/lib/formatters";

describe("formatters", () => {
  it("formate un montant en dinars tunisiens", () => {
    const result = formatCurrency(1850);
    expect(result.replaceAll(/\s/g, "")).toContain("1850");
    expect(result).toContain("DT");
  });

  it("formate une date en français", () => {
    expect(formatDate("2026-07-26")).toMatch(/26.*juil.*2026/i);
  });

  it("formate les grands nombres et les initiales", () => {
    expect(formatCompact(12500)).toMatch(/12[,.]5.*k/i);
    expect(initials("Nour", "Ben Salem")).toBe("NB");
  });
});
