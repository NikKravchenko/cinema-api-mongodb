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
import { SeatStatusDto } from '../common/seat.dto.js';
import { BookingView } from './dto/booking-view.dto.js';
import { BookingsService } from './bookings.service.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'Усі бронювання' })
  @ApiOkResponse({ type: [BookingView] })
  findAll(): Promise<BookingView[]> {
    return this.bookingsService.findAll();
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Скасувати бронювання (місця звільняються)' })
  @ApiObjectIdParam('Ідентифікатор бронювання')
  @ApiNoContentResponse({ description: 'Бронювання скасовано' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Бронювання не знайдено',
  })
  remove(@Param('id', ParseObjectIdPipe) id: string): Promise<void> {
    return this.bookingsService.remove(id);
  }
}

/** Routes nested under a showing: its bookings and its seat map. */
@ApiTags('showings')
@Controller('showings/:id')
export class ShowingBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('seats')
  @ApiOperation({
    summary: 'Схема залу для сеансу з вільними й зайнятими місцями',
  })
  @ApiObjectIdParam('Ідентифікатор сеансу')
  @ApiOkResponse({ type: [SeatStatusDto] })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Сеанс не знайдено',
  })
  getSeats(
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<SeatStatusDto[]> {
    return this.bookingsService.getSeatMap(id);
  }

  @Post('bookings')
  @ApiOperation({ summary: 'Забронювати одне або кілька місць на сеанс' })
  @ApiObjectIdParam('Ідентифікатор сеансу')
  @ApiCreatedResponse({ type: BookingView, description: 'Бронювання створено' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'id не ObjectId; seats порожній; елемент без row/seat; число не ціле додатне; місце повторюється або його немає в залі',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Сеанс не знайдено',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'Хоча б одне місце вже заброньоване; жодне місце не бронюється',
  })
  create(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CreateBookingDto,
  ): Promise<BookingView> {
    return this.bookingsService.create(id, dto);
  }

  @Get('bookings')
  @ApiOperation({ summary: 'Бронювання сеансу' })
  @ApiObjectIdParam('Ідентифікатор сеансу')
  @ApiOkResponse({ type: [BookingView] })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'id не є ObjectId',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'Сеанс не знайдено',
  })
  findByShowing(
    @Param('id', ParseObjectIdPipe) id: string,
  ): Promise<BookingView[]> {
    return this.bookingsService.findByShowing(id);
  }
}
