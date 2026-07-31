import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib';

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

/**
 * Le logo est embarqué comme ressource de l'API (nest-cli le copie vers dist).
 * Le chemin remonte jusqu'à la racine compilée, ce qui reste valable depuis
 * `src` sous ts-jest comme depuis `dist` à l'exécution.
 */
const LOGO_PATH = join(__dirname, '..', '..', '..', 'assets', 'logo.png');

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const INK = rgb(0.12, 0.16, 0.15);
const INK_SOFT = rgb(0.36, 0.42, 0.4);
const GREEN = rgb(0.06, 0.31, 0.25);
const CORAL = rgb(0.9, 0.35, 0.28);
const RULE = rgb(0.85, 0.89, 0.87);
const TINT = rgb(0.97, 0.98, 0.975);

@Injectable()
export class LeasePdfRenderer {
  /** Incrémenté avec la mise en page : la version est conservée par document. */
  readonly templateVersion = 'rentease-lease-v2';

  private readonly logger = new Logger(LeasePdfRenderer.name);
  private logo?: Buffer | null;

  /** Un logo absent ne doit jamais empêcher la production d'un contrat. */
  private readLogo(): Buffer | null {
    if (this.logo === undefined) {
      try {
        this.logo = readFileSync(LOGO_PATH);
      } catch {
        this.logger.warn(
          `Logo introuvable (${LOGO_PATH}), le contrat est rendu sans marque.`,
        );
        this.logo = null;
      }
    }
    return this.logo;
  }

  async render(input: LeasePdfInput): Promise<Uint8Array> {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    const right = (text: string, font: PDFFont, size: number): number =>
      PAGE_WIDTH - MARGIN - font.widthOfTextAtSize(text, size);

    let y = await this.drawHeader(pdf, page, bold, regular, right);

    y = this.drawReference(page, regular, bold, input, right, y);
    y = this.drawParties(page, regular, bold, input, y);
    y = this.drawPanel(page, regular, bold, 'DÉSIGNATION DU BIEN', y, [
      ['Lot', `${input.propertyName} (${input.propertyReference})`],
      ...(input.buildingName
        ? ([['Immeuble', input.buildingName]] as [string, string][])
        : []),
      ...(input.floorLabel
        ? ([['Étage', input.floorLabel]] as [string, string][])
        : []),
      ['Adresse', input.address],
    ]);
    y = this.drawPanel(
      page,
      regular,
      bold,
      'CONDITIONS FINANCIÈRES',
      y,
      [
        ['Prise d’effet', this.formatDate(input.startsAt)],
        ['Échéance', this.formatDate(input.endsAt)],
        ['Loyer mensuel', `${input.monthlyRent} ${input.currency}`],
        ['Dépôt de garantie', `${input.depositAmount} ${input.currency}`],
      ],
      2,
    );
    y = this.drawNotice(page, regular, bold, y);
    this.drawSignatures(page, regular, bold, y);
    this.drawFooter(page, regular, input, right);

    return pdf.save({ useObjectStreams: true });
  }

  private async drawHeader(
    pdf: PDFDocument,
    page: PDFPage,
    bold: PDFFont,
    regular: PDFFont,
    right: (text: string, font: PDFFont, size: number) => number,
  ): Promise<number> {
    const logo = this.readLogo();
    if (logo) {
      const image = await pdf.embedPng(logo);
      const height = 38;
      const width = (image.width / image.height) * height;
      page.drawImage(image, { x: MARGIN, y: PAGE_HEIGHT - 92, width, height });
    } else {
      page.drawText('RentEase', {
        x: MARGIN,
        y: PAGE_HEIGHT - 82,
        size: 18,
        font: bold,
        color: GREEN,
      });
    }

    const title = 'CONTRAT DE LOCATION';
    page.drawText(title, {
      x: right(title, bold, 16),
      y: PAGE_HEIGHT - 72,
      size: 16,
      font: bold,
      color: GREEN,
    });
    const kicker = 'Dossier locatif RentEase';
    page.drawText(kicker, {
      x: right(kicker, regular, 8.5),
      y: PAGE_HEIGHT - 86,
      size: 8.5,
      font: regular,
      color: INK_SOFT,
    });

    page.drawRectangle({
      x: MARGIN,
      y: PAGE_HEIGHT - 110,
      width: CONTENT_WIDTH,
      height: 2,
      color: GREEN,
    });

    return PAGE_HEIGHT - 142;
  }

  private drawReference(
    page: PDFPage,
    regular: PDFFont,
    bold: PDFFont,
    input: LeasePdfInput,
    right: (text: string, font: PDFFont, size: number) => number,
    y: number,
  ): number {
    page.drawText(input.organizationName, {
      x: MARGIN,
      y,
      size: 10,
      font: bold,
      color: INK,
    });
    const reference = `Référence ${input.propertyReference}`;
    page.drawText(reference, {
      x: right(reference, regular, 9),
      y,
      size: 9,
      font: regular,
      color: INK_SOFT,
    });
    return y - 26;
  }

  private drawParties(
    page: PDFPage,
    regular: PDFFont,
    bold: PDFFont,
    input: LeasePdfInput,
    y: number,
  ): number {
    const boxHeight = 58;
    const gap = 14;
    const boxWidth = (CONTENT_WIDTH - gap) / 2;
    const parties: [string, string, string][] = [
      ['LE BAILLEUR', input.organizationName, 'Représenté par le gestionnaire'],
      ['LE LOCATAIRE', input.tenantName, input.address],
    ];

    parties.forEach(([label, name, detail], index) => {
      const x = MARGIN + index * (boxWidth + gap);
      page.drawRectangle({
        x,
        y: y - boxHeight,
        width: boxWidth,
        height: boxHeight,
        color: TINT,
        borderColor: RULE,
        borderWidth: 1,
      });
      page.drawText(label, {
        x: x + 12,
        y: y - 18,
        size: 7.5,
        font: bold,
        color: GREEN,
      });
      page.drawText(name, {
        x: x + 12,
        y: y - 34,
        size: 10.5,
        font: bold,
        color: INK,
        maxWidth: boxWidth - 24,
      });
      page.drawText(detail, {
        x: x + 12,
        y: y - 48,
        size: 8,
        font: regular,
        color: INK_SOFT,
        maxWidth: boxWidth - 24,
      });
    });

    return y - boxHeight - 26;
  }

  /** `emphasisFrom` met en avant les dernières lignes (montants). */
  private drawPanel(
    page: PDFPage,
    regular: PDFFont,
    bold: PDFFont,
    title: string,
    y: number,
    rows: [string, string][],
    emphasisFrom = 0,
  ): number {
    page.drawText(title, {
      x: MARGIN,
      y,
      size: 8,
      font: bold,
      color: GREEN,
    });

    const rowHeight = 21;
    const boxTop = y - 12;
    const boxHeight = rows.length * rowHeight + 12;

    page.drawRectangle({
      x: MARGIN,
      y: boxTop - boxHeight,
      width: CONTENT_WIDTH,
      height: boxHeight,
      borderColor: RULE,
      borderWidth: 1,
    });

    rows.forEach(([label, value], index) => {
      const rowY = boxTop - 20 - index * rowHeight;
      const emphasised = index >= rows.length - emphasisFrom;

      if (index > 0) {
        page.drawRectangle({
          x: MARGIN + 1,
          y: rowY + 13,
          width: CONTENT_WIDTH - 2,
          height: 0.6,
          color: RULE,
        });
      }
      page.drawText(label, {
        x: MARGIN + 14,
        y: rowY,
        size: 9,
        font: regular,
        color: INK_SOFT,
      });
      page.drawText(value, {
        x: MARGIN + 175,
        y: rowY,
        size: emphasised ? 10 : 9.5,
        font: emphasised ? bold : regular,
        color: emphasised ? GREEN : INK,
        maxWidth: CONTENT_WIDTH - 190,
      });
    });

    return boxTop - boxHeight - 24;
  }

  private drawNotice(
    page: PDFPage,
    regular: PDFFont,
    bold: PDFFont,
    y: number,
  ): number {
    const notice = [
      'Ce PDF est généré à partir des données validées dans RentEase.',
      'Toute modification produit une nouvelle version et une nouvelle empreinte.',
      'Le flux local constitue un accusé de réception non qualifié.',
      'Une signature légale requiert un fournisseur certifié configuré.',
    ];
    const boxHeight = 24 + notice.length * 13;

    page.drawRectangle({
      x: MARGIN,
      y: y - boxHeight,
      width: CONTENT_WIDTH,
      height: boxHeight,
      color: rgb(1, 0.98, 0.95),
      borderColor: CORAL,
      borderWidth: 1,
    });
    page.drawText('Traçabilité RentEase', {
      x: MARGIN + 14,
      y: y - 17,
      size: 9,
      font: bold,
      color: CORAL,
    });
    notice.forEach((text, index) => {
      page.drawText(text, {
        x: MARGIN + 14,
        y: y - 33 - index * 13,
        size: 8,
        font: regular,
        color: INK,
      });
    });

    return y - boxHeight - 30;
  }

  private drawSignatures(
    page: PDFPage,
    regular: PDFFont,
    bold: PDFFont,
    y: number,
  ): void {
    const gap = 40;
    const width = (CONTENT_WIDTH - gap) / 2;

    ['Le bailleur', 'Le locataire'].forEach((label, index) => {
      const x = MARGIN + index * (width + gap);
      page.drawText(label, {
        x,
        y,
        size: 8.5,
        font: bold,
        color: INK,
      });
      page.drawRectangle({
        x,
        y: y - 34,
        width,
        height: 0.8,
        color: RULE,
      });
      page.drawText('Date et signature', {
        x,
        y: y - 46,
        size: 7.5,
        font: regular,
        color: INK_SOFT,
      });
    });
  }

  private drawFooter(
    page: PDFPage,
    regular: PDFFont,
    input: LeasePdfInput,
    right: (text: string, font: PDFFont, size: number) => number,
  ): void {
    page.drawRectangle({
      x: MARGIN,
      y: 54,
      width: CONTENT_WIDTH,
      height: 0.8,
      color: RULE,
    });
    page.drawText(`Généré pour ${input.organizationName}`, {
      x: MARGIN,
      y: 40,
      size: 7.5,
      font: regular,
      color: INK_SOFT,
    });
    const pagination = 'Page 1 / 1';
    page.drawText(pagination, {
      x: right(pagination, regular, 7.5),
      y: 40,
      size: 7.5,
      font: regular,
      color: INK_SOFT,
    });
  }

  private formatDate(value?: Date | null): string {
    return value
      ? new Intl.DateTimeFormat('fr-TN', {
          dateStyle: 'long',
          timeZone: 'UTC',
        }).format(value)
      : 'Durée indéterminée';
  }
}
