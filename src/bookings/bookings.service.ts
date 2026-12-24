import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { SeatDto, SeatStatusDto } from '../common/seat.dto.js';
import { HallsService } from '../halls/halls.service.js';
import { Showing } from '../showings/schemas/showing.schema.js';
import { ShowingsService } from '../showings/showings.service.js';
import { BookingView } from './dto/booking-view.dto.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';

type StoredBooking = {
  _id: Types.ObjectId;
  seats: SeatDto[];
  totalPrice: number;
  createdAt: Date;
};

const formatSeats = (seats: SeatDto[]): string =>
  seats.map(({ row, seat }) => `ряд ${row} місце ${seat}`).join(', ');
const bySeat = (a: SeatDto, b: SeatDto): number =>
  a.row - b.row || a.seat - b.seat;

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Showing.name) private readonly showings: Model<Showing>,
    private readonly showingsService: ShowingsService,
    private readonly hallsService: HallsService,
  ) {}

  /** All bookings, collected from every showing document. */
  async findAll(): Promise<BookingView[]> {
    const rows = await this.showings
      .aggregate<{ showingId: Types.ObjectId; booking: StoredBooking }>([
        { $match: { 'bookings.0': { $exists: true } } },
        { $unwind: '$bookings' },
        { $sort: { 'bookings.createdAt': 1, 'bookings._id': 1 } },
        { $project: { _id: 0, showingId: '$_id', booking: '$bookings' } },
      ])
      .exec();
    return rows.map(({ showingId, booking }) =>
      this.toView(showingId, booking),
    );
  }

  async findByShowing(showingId: string): Promise<BookingView[]> {
    const showing = await this.showings
      .findById(showingId)
      .select('bookings')
      .lean<{ _id: Types.ObjectId; bookings: StoredBooking[] }>()
      .exec();
    if (!showing) throw this.showingsService.notFound(showingId);
    return showing.bookings.map((booking) => this.toView(showing._id, booking));
  }

  async create(showingId: string, dto: CreateBookingDto): Promise<BookingView> {
    // Domain checks that don't depend on occupancy go first: showing exists, seats are in the hall.
    const showing = await this.showingsService.getSummary(showingId);
    const hall = await this.hallsService.findOne(showing.hallId);
    const outOfHall = dto.seats.filter(
      (seat) => !this.hallsService.hasSeat(hall, seat),
    );
    if (outOfHall.length > 0) {
      throw new BadRequestException(
        `Таких місць немає в залі "${hall.name}" (${hall.rows} рядів × ${hall.seatsPerRow} місць): ${formatSeats(outOfHall)}`,
      );
    }

    const seats = dto.seats.map(({ row, seat }) => ({ row, seat }));
    const booking: StoredBooking = {
      _id: new Types.ObjectId(),
      seats,
      totalPrice: showing.price * seats.length,
      createdAt: new Date(),
    };

    // One atomic update: the filter matches only if EVERY requested seat is still free,
    // and the same operation marks the seats as taken and stores the booking.
    const result = await this.showings
      .updateOne(
        {
          _id: showingId,
          $and: seats.map(({ row, seat }) => ({
            seats: { $elemMatch: { row, seat, bookingId: null } },
          })),
        },
        {
          $set: { 'seats.$[s].bookingId': booking._id },
          $push: { bookings: booking },
        },
        {
          arrayFilters: [
            {
              $or: seats.map(({ row, seat }) => ({
                's.row': row,
                's.seat': seat,
              })),
            },
          ],
        },
      )
      .exec();

    if (result.matchedCount === 0) {
      // Nothing was written. Read once more only to name the taken seats in the message.
      throw new ConflictException(
        await this.describeConflict(showingId, seats),
      );
    }
    return this.toView(new Types.ObjectId(showingId), booking);
  }

  async getSeatMap(showingId: string): Promise<SeatStatusDto[]> {
    const showing = await this.showings
      .findById(showingId)
      .select('seats')
      .lean<{
        seats: {
          row: number;
          seat: number;
          bookingId: Types.ObjectId | null;
        }[];
      }>()
      .exec();
    if (!showing) throw this.showingsService.notFound(showingId);
    return showing.seats
      .map(({ row, seat, bookingId }) => ({
        row,
        seat,
        isBooked: bookingId !== null,
      }))
      .sort(bySeat);
  }

  async remove(id: string): Promise<void> {
    const bookingId = new Types.ObjectId(id);
    // One update: remove the booking and free its seats in the same showing document.
    const result = await this.showings
      .updateOne(
        { 'bookings._id': bookingId },
        {
          $pull: { bookings: { _id: bookingId } },
          $set: { 'seats.$[s].bookingId': null },
        },
        { arrayFilters: [{ 's.bookingId': bookingId }] },
      )
      .exec();
    if (result.matchedCount === 0) {
      throw new NotFoundException(
        `Бронювання з id ${id} не знайдено в жодному сеансі`,
      );
    }
  }

  private async describeConflict(
    showingId: string,
    requested: SeatDto[],
  ): Promise<string> {
    const showing = await this.showings
      .findById(showingId)
      .select('seats')
      .lean<{
        seats: {
          row: number;
          seat: number;
          bookingId: Types.ObjectId | null;
        }[];
      }>()
      .exec();
    const taken = requested.filter((wanted) =>
      showing?.seats.some(
        (s) =>
          s.row === wanted.row &&
          s.seat === wanted.seat &&
          s.bookingId !== null,
      ),
    );
    return taken.length > 0
      ? `Місця вже заброньовані: ${formatSeats(taken.sort(bySeat))}`
      : 'Одне або кілька місць уже заброньовані';
  }

  private toView(
    showingId: Types.ObjectId,
    booking: StoredBooking,
  ): BookingView {
    return {
      id: booking._id.toString(),
      showingId: showingId.toString(),
      seats: booking.seats.map(({ row, seat }) => ({ row, seat })).sort(bySeat),
      totalPrice: booking.totalPrice,
      createdAt: new Date(booking.createdAt).toISOString(),
    };
  }
}
