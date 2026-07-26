import { Equals } from 'class-validator';

export class AcknowledgeDocumentDto {
  @Equals(true)
  accepted!: true;
}
