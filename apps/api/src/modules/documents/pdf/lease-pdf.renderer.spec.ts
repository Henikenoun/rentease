import { PDFDocument } from 'pdf-lib';
import { LeasePdfRenderer } from './lease-pdf.renderer';

const input = {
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
};

describe('LeasePdfRenderer', () => {
  it('renders a valid personalized one-page PDF', async () => {
    const renderer = new LeasePdfRenderer();
    const bytes = await renderer.render(input);

    expect(Buffer.from(bytes).subarray(0, 4).toString('ascii')).toBe('%PDF');
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(renderer.templateVersion).toBe('rentease-lease-v2');
  });

  it('embeds the organisation logo as an image resource', async () => {
    const renderer = new LeasePdfRenderer();
    const bytes = await renderer.render(input);

    // Une image embarquée produit un XObject de sous-type /Image.
    expect(Buffer.from(bytes).toString('latin1')).toContain('/Image');
  });

  it('still renders when the lease has no end date', async () => {
    const renderer = new LeasePdfRenderer();
    const bytes = await renderer.render({ ...input, endsAt: null });

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it('renders without the optional building and floor rows', async () => {
    const renderer = new LeasePdfRenderer();
    const bytes = await renderer.render({
      ...input,
      buildingName: undefined,
      floorLabel: undefined,
    });

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });
});
