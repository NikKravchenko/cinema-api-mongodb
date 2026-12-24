import { ApiProperty } from '@nestjs/swagger';

/** Showing as returned by the API: film and hall names instead of ids. */
export class ShowingView {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Дюна: Частина друга' })
  filmTitle: string;

  @ApiProperty({ example: 'Зал 1' })
  hallName: string;

  @ApiProperty({
    example: '2027-01-15T18:30:00.000Z',
    description: 'Початок сеансу, ISO 8601 (UTC)',
  })
  startsAt: string;

  @ApiProperty({ example: 12500, description: 'Ціна одного квитка в копійках' })
  price: number;
}

export class ShowingsPageDto {
  @ApiProperty({ type: [ShowingView], description: 'Сеанси поточної сторінки' })
  items: ShowingView[];

  @ApiProperty({
    example: 42,
    description: 'Кількість сеансів за фільтрами (на всіх сторінках)',
  })
  total: number;

  @ApiProperty({ example: 1, description: 'Номер сторінки' })
  page: number;

  @ApiProperty({ example: 20, description: 'Розмір сторінки' })
  limit: number;
}
