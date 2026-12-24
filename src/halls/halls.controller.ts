import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiObjectIdParam } from '../common/api-object-id-param.decorator.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe.js';
import { CreateHallDto } from './dto/create-hall.dto.js';
import { HallWithSeatsDto } from './dto/hall-with-seats.dto.js';
import { HallDto } from './dto/hall.dto.js';
import { HallsService } from './halls.service.js';

@ApiTags('halls')
@Controller('halls')
export class HallsController {
  constructor(private readonly hallsService: HallsService) {}

  @Post()
  @ApiOperation({ summary: 'Створити зал' })
  @ApiCreatedResponse({ type: HallDto, description: 'Зал створено' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Відсутнє поле або неправильний тип',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Зал з такою назвою вже існує',
  })
  create(@Body() dto: CreateHallDto): Promise<HallDto> {
    return this.hallsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Список залів' })
  @ApiOkResponse({ type: [HallDto] })
  findAll(): Promise<HallDto[]> {
    return this.hallsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Зал за id разом зі схемою місць' })
  @ApiObjectIdParam('Ідентифікатор залу')
  @ApiOkResponse({ type: HallWithSeatsDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Зал не знайдено',
  })
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<HallWithSeatsDto> {
    return this.hallsService.findOneWithSeats(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Видалити зал' })
  @ApiObjectIdParam('Ідентифікатор залу')
  @ApiNoContentResponse({ description: 'Зал видалено' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Зал не знайдено',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'На зал посилається хоча б один сеанс',
  })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.hallsService.remove(id);
  }
}
