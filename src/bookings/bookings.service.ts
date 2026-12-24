import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SeatDto, SeatStatusDto } from '../common/seat.dto.js';
import { PG_UNIQUE_VIOLATION, pgError } from '../database/pg-errors.js';
import { HallsService } from '../halls/halls.service.js';
import { ShowingsService } from '../showings/showings.service.js';
import { BookingView } from './dto/booking-view.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import {
  BOOKING_SEAT_UNIQUE_INDEX,
  BookingSeat,
} from './entities/booking-seat.entity.js';
import { Booking } from './entities/booking.entity.js';

const seatKey = ({ row, seat }: SeatDto): string => `${row}:${seat}`;
const formatSeats = (seats: SeatDto[]): string =>
  seats.map(({ row, seat }) => `ряд ${row} місце ${seat}`).join(', ');
const bySeat = (a: SeatDto, b: SeatDto): number =>
  a.row - b.row || a.seat - b.seat;

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(BookingSeat)
    private readonly bookingSeats: Repository<BookingSeat>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly showingsService: ShowingsService,
    private readonly hallsService: HallsService,
  ) {}

  async findAll(): Promise<BookingView[]> {
    const bookings = await this.bookings.find({
      relations: { seats: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return bookings.map((booking) => this.toView(booking));
  }

  async findByShowing(showingId: string): Promise<BookingView[]> {
    await this.showingsService.getEntity(showingId); // 404 if the showing doesn't exist
    const bookings = await this.bookings.find({
      where: { showingId },
      relations: { seats: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
    return bookings.map((booking) => this.toView(booking));
  }

  async create(showingId: string, dto: CreateBookingDto): Promise<BookingView> {
    const showing = await this.showingsService.getEntity(showingId);
    const hall = await this.hallsService.findOne(showing.hallId);

    const outOfHall = dto.seats.filter(
      (seat) => !this.hallsService.hasSeat(hall, seat),
    );
    if (outOfHall.length > 0) {
      throw new BadRequestException(
        `Таких місць немає в залі "${hall.name}" (${hall.rows} рядів × ${hall.seatsPerRow} місць): ${formatSeats(outOfHall)}`,
      );
    }

    // Early check only to name the taken seats in the message.
    // The real guarantee is the unique index (showing_id, row, seat) inside the transaction.
    const taken = await this.bookingSeats.find({
      where: dto.seats.map(({ row, seat }) => ({ showingId, row, seat })),
    });
    if (taken.length > 0) {
      throw new ConflictException(
        `Місця вже заброньовані: ${formatSeats(taken.sort(bySeat))}`,
      );
    }

    try {
      // Booking and all its seats are written atomically: on any error nothing stays in the DB.
      const booking = await this.dataSource.transaction(async (manager) => {
        const saved = await manager.save(
          manager.create(Booking, {
            showingId,
            totalPrice: showing.price * dto.seats.length,
          }),
        );
        await manager.insert(
          BookingSeat,
          dto.seats.map(({ row, seat }) => ({
            bookingId: saved.id,
            showingId,
            row,
            seat,
          })),
        );
        return saved;
      });
      return this.toView({
        ...booking,
        seats: dto.seats.map(({ row, seat }) => ({ row, seat }) as BookingSeat),
      });
    } catch (error) {
      const pg = pgError(error);
      if (
        pg?.code === PG_UNIQUE_VIOLATION &&
        pg.constraint === BOOKING_SEAT_UNIQUE_INDEX
      ) {
        // A concurrent request took a seat first; DB error text is not exposed.
        throw new ConflictException('Одне або кілька місць уже заброньовані');
      }
      throw error;
    }
  }

  async getSeatMap(showingId: string): Promise<SeatStatusDto[]> {
    const showing = await this.showingsService.getEntity(showingId);
    const hall = await this.hallsService.findOne(showing.hallId);
    const booked = await this.bookingSeats.find({
      where: { showingId },
      select: { row: true, seat: true },
    });
    const bookedKeys = new Set(booked.map(seatKey));
    return this.hallsService
      .getSeats(hall)
      .map((seat) => ({ ...seat, isBooked: bookedKeys.has(seatKey(seat)) }));
  }

  async remove(id: string): Promise<void> {
    // booking_seats rows are removed by ON DELETE CASCADE, which frees the seats.
    const result = await this.bookings.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Бронювання з id ${id} не знайдено`);
    }
  }

  private toView(booking: Booking): BookingView {
    return {
      id: booking.id,
      showingId: booking.showingId,
      seats: (booking.seats ?? [])
        .map(({ row, seat }) => ({ row, seat }))
        .sort(bySeat),
      totalPrice: booking.totalPrice,
      createdAt: booking.createdAt.toISOString(),
    };
  }
}
