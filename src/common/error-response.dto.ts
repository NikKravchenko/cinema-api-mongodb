import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Фільм з id 00000000-0000-4000-8000-000000000000 не знайдено',
  })
  message: string | string[];

  @ApiProperty({ example: '/films/00000000-0000-4000-8000-000000000000' })
  path: string;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  timestamp: string;
}
