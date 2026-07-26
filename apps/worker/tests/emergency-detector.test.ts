import { describe, expect, it } from "vitest";
import { detectEmergency } from "../src/ai/emergency-detector.js";
import { redactPersonalData } from "../src/ai/pii-redactor.js";

describe("détection déterministe des urgences", () => {
  it.each([
    "Une forte odeur de gaz vient de la cuisine",
    "Il y a de la fumée dans le tableau électrique",
    "Des étincelles sortent du tableau électrique",
    "A person trapped in the elevator needs help",
    "يوجد تسرب غاز في المطبخ",
  ])("classe le danger avant tout appel IA: %s", (message) => {
    expect(detectEmergency(message).detected).toBe(true);
  });

  it("ne transforme pas une demande ordinaire en urgence", () => {
    expect(detectEmergency("La climatisation fait du bruit").detected).toBe(
      false,
    );
  });
});

describe("minimisation des données", () => {
  it("masque e-mail, téléphone, identifiant, nom et adresse", () => {
    const redacted = redactPersonalData(
      "Nom: Nour Ben Ali; adresse: 18 rue du Lac; contactez nour@example.com au +216 20 123 456; id 550e8400-e29b-41d4-a716-446655440000",
    );
    expect(redacted).not.toContain("nour@example.com");
    expect(redacted).not.toContain("+216 20 123 456");
    expect(redacted).not.toContain("Nour Ben Ali");
    expect(redacted).not.toContain("18 rue du Lac");
    expect(redacted).not.toContain("550e8400-e29b-41d4-a716-446655440000");
  });
});
