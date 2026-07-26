import { Injectable } from '@nestjs/common';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface LeasePdfInput {
  organizationName: string;
  tenantName: string;
  propertyName: string;
  propertyReference: string;
  buildingName?: string;
  floorLabel?: string;
  address: string;
  startsAt: Date;
  endsAt?: Date | null;
  monthlyRent: string;
  depositAmount: string;
  currency: string;
}

@Injectable()
export class LeasePdfRenderer {
  readonly templateVersion = 'rentease-lease-v1';

  async render(input: LeasePdfInput): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595.28, 841.89]);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const green = rgb(0.06, 0.31, 0.25);
    const coral = rgb(0.9, 0.35, 0.28);

    page.drawRectangle({
      x: 0,
      y: 770,
      width: page.getWidth(),
      height: 72,
      color: green,
    });
    page.drawText('RentEase', {
      x: 44,
      y: 805,
      size: 21,
      font: bold,
      color: rgb(1, 1, 1),
    });
    page.drawText('Contrat locatif — document personnalisé', {
      x: 44,
      y: 786,
      size: 10,
      font: regular,
      color: rgb(0.85, 0.96, 0.91),
    });

    let y = 730;
    const line = (label: string, value: string): void => {
      page.drawText(label, {
        x: 48,
        y,
        size: 10,
        font: bold,
        color: green,
      });
      page.drawText(value, {
        x: 185,
        y,
        size: 10,
        font: regular,
        color: rgb(0.12, 0.16, 0.15),
        maxWidth: 350,
      });
      y -= 27;
    };
    const date = (value?: Date | null): string =>
      value
        ? new Intl.DateTimeFormat('fr-TN', {
            dateStyle: 'long',
            timeZone: 'UTC',
          }).format(value)
        : 'Durée indéterminée';

    line('Organisation', input.organizationName);
    line('Locataire', input.tenantName);
    line('Lot', `${input.propertyName} (${input.propertyReference})`);
    if (input.buildingName) {
      line('Immeuble', input.buildingName);
    }
    if (input.floorLabel) {
      line('Étage', input.floorLabel);
    }
    line('Adresse', input.address);
    line('Prise d’effet', date(input.startsAt));
    line('Échéance', date(input.endsAt));
    line('Loyer mensuel', `${input.monthlyRent} ${input.currency}`);
    line('Dépôt de garantie', `${input.depositAmount} ${input.currency}`);

    y -= 10;
    page.drawRectangle({
      x: 44,
      y: y - 104,
      width: 507,
      height: 112,
      borderColor: coral,
      borderWidth: 1,
      color: rgb(1, 0.98, 0.95),
    });
    page.drawText('Traçabilité RentEase', {
      x: 58,
      y: y - 18,
      size: 11,
      font: bold,
      color: coral,
    });
    const notice = [
      'Ce PDF est généré à partir des données validées dans RentEase.',
      'Toute modification produit une nouvelle version et un nouveau hash.',
      'Le flux local constitue un accusé de réception non qualifié.',
      'Une signature légale requiert un fournisseur certifié configuré.',
    ];
    notice.forEach((text, index) => {
      page.drawText(text, {
        x: 58,
        y: y - 40 - index * 17,
        size: 9,
        font: regular,
        color: rgb(0.2, 0.22, 0.21),
      });
    });

    page.drawText(`Généré pour ${input.organizationName}`, {
      x: 44,
      y: 36,
      size: 8,
      font: regular,
      color: rgb(0.4, 0.44, 0.42),
    });
    return pdf.save({ useObjectStreams: true });
  }
}
