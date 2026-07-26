import { PDFDocument } from 'pdf-lib';
import { LeasePdfRenderer } from './lease-pdf.renderer';

describe('LeasePdfRenderer', () => {
  it('renders a valid personalized one-page PDF', async () => {
    const renderer = new LeasePdfRenderer();
    const bytes = await renderer.render({
      organizationName: 'RentEase Patrimoine',
      tenantName: 'Youssef Trabelsi',
      propertyName: 'Appartement Jasmin',
      propertyReference: 'APT-TUN-001',
      buildingName: 'Résidence Les Oliviers',
      floorLabel: 'Étage 1',
      address: '18 rue du Lac Turkana, Tunis',
      startsAt: new Date('2026-01-01T00:00:00.000Z'),
      endsAt: new Date('2026-12-31T00:00:00.000Z'),
      monthlyRent: '1200.00',
      depositAmount: '2400.00',
      currency: 'TND',
    });

    expect(Buffer.from(bytes).subarray(0, 4).toString('ascii')).toBe(
      '%PDF',
    );
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(renderer.templateVersion).toBe('rentease-lease-v1');
  });
});
