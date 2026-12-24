import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../common/error-response.dto.js';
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
  @ApiCreatedResponse({ type: ShowingView, description: 'Сеанс створено' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Фільм або зал не знайдено; startsAt не ISO 8601 або в минулому; price не ціле додатне',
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
      'page або limit не ціле чи поза межами; date не YYYY-MM-DD; sort не asc/desc; filmId не UUID',
  })
  findAll(@Query() query: ListShowingsQueryDto): Promise<ShowingsPageDto> {
    return this.showingsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Сеанс за id' })
  @ApiOkResponse({ type: ShowingView })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є UUID',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Сеанс не знайдено',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ShowingView> {
    return this.showingsService.findOne(id);
  }
}
