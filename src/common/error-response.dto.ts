import { ApiProperty } from '@nestjs/swagger';

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode: number;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: 'Фільм з id 6789abcdef0123456789abcd не знайдено',
  })
  message: string | string[];

  @ApiProperty({ example: '/films/6789abcdef0123456789abcd' })
  path: string;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  timestamp: string;
}
