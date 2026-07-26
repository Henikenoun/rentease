import { EmergencyDetector } from './emergency-detector';

describe('EmergencyDetector', () => {
  it.each([
    'Il y a une fuite de gaz dans la cuisine',
    'Smoke is filling the corridor',
    'Des étincelles sortent du tableau électrique',
    'A person trapped in the elevator needs help',
    'يوجد حريق في الشقة',
  ])('detects multilingual danger terms: %s', (description) => {
    expect(EmergencyDetector.analyze(description)).toMatchObject({
      requiresEmergencyAction: true,
    });
  });

  it('does not classify a routine request as an emergency', () => {
    expect(
      EmergencyDetector.analyze('La poignée de la porte est desserrée'),
    ).toEqual({ requiresEmergencyAction: false, matchedTerms: [] });
  });
});
