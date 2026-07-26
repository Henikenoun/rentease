import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601 } from 'class-validator';

export class ScheduleClaimAppointmentDto {
  @ApiProperty({
    format: 'date-time',
    description: 'Date et heure futures du rendez-vous au format ISO 8601',
  })
  @IsISO8601({ strict: true })
  scheduledAt!: string;
}
