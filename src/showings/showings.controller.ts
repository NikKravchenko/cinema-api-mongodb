import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiObjectIdParam } from '../common/api-object-id-param.decorator.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { CreateShowingDto } from './dto/create-showing.dto.js';
import { ListShowingsQueryDto } from './dto/list-showings-query.dto.js';
import { ShowingView, ShowingsPageDto } from './dto/showing-view.dto.js';
import { ShowingsService } from './showings.service.js';

@ApiTags('showings')
@Controller('showings')
export class ShowingsController {
  constructor(private readonly showingsService: ShowingsService) {}

  @Post()
  @ApiOperation({ summary: 'Поставити сеанс у розклад' })
  @ApiCreatedResponse({
    type: ShowingView,
    description: 'Сеанс створено (без seats і bookings)',
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Фільм або зал не знайдено; filmId/hallId не ObjectId; startsAt не ISO 8601 або в минулому; price не ціле додатне',
  })
  create(@Body() dto: CreateShowingDto): Promise<ShowingView> {
    return this.showingsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'Розклад сеансів: фільтри filmId і date, сортування sort, сторінки page і limit',
  })
  @ApiOkResponse({
    type: ShowingsPageDto,
    description: 'Сторінка сеансів; при однаковому часі початку порядок за id',
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'page або limit не ціле чи поза межами; date не YYYY-MM-DD; sort не asc/desc; filmId не ObjectId',
  })
  findAll(@Query() query: ListShowingsQueryDto): Promise<ShowingsPageDto> {
    return this.showingsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Сеанс за id' })
  @ApiObjectIdParam('Ідентифікатор сеансу')
  @ApiOkResponse({ type: ShowingView })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Сеанс не знайдено',
  })
  findOne(@Param('id', ParseObjectIdPipe) id: string): Promise<ShowingView> {
    return this.showingsService.findOne(id);
  }
}
