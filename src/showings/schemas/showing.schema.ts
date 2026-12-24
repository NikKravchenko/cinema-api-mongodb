import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';
import { Film } from '../../films/schemas/film.schema.js';
import { Hall } from '../../halls/schemas/hall.schema.js';

/** A seat of the showing; bookingId is null while the seat is free. */
@Schema({ _id: false, versionKey: false })
export class ShowingSeat {
  @Prop({ type: Number, required: true, min: 1 })
  row: number;

  @Prop({ type: Number, required: true, min: 1 })
  seat: number;

  @Prop({ type: MongooseSchema.Types.ObjectId, default: null })
  bookingId: Types.ObjectId | null;
}
export const ShowingSeatSchema = SchemaFactory.createForClass(ShowingSeat);

/** Seat reference inside a booking. */
@Schema({ _id: false, versionKey: false })
export class BookedSeat {
  @Prop({ type: Number, required: true, min: 1 })
  row: number;

  @Prop({ type: Number, required: true, min: 1 })
  seat: number;
}
export const BookedSeatSchema = SchemaFactory.createForClass(BookedSeat);

/** A booking embedded in its showing document. */
@Schema({ versionKey: false })
export class Booking {
  _id: Types.ObjectId;

  @Prop({ type: [BookedSeatSchema], required: true })
  seats: BookedSeat[];

  /** Showing price × number of seats, in kopecks. */
  @Prop({ type: Number, required: true, min: 1 })
  totalPrice: number;

  @Prop({ type: Date, required: true, default: () => new Date() })
  createdAt: Date;
}
export const BookingSchema = SchemaFactory.createForClass(Booking);

// Seats and bookings live inside the showing document, so booking is a single atomic update.
@Schema({ collection: 'showings', versionKey: false })
export class Showing {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Film.name, required: true })
  film: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Hall.name, required: true })
  hall: Types.ObjectId;

  @Prop({ type: Date, required: true })
  startsAt: Date;

  /** Ticket price in kopecks. */
  @Prop({
    type: Number,
    required: true,
    validate: {
      validator: (value: number) => Number.isInteger(value) && value > 0,
      message: 'price має бути цілим додатним числом',
    },
  })
  price: number;

  /** All seats of the hall, filled when the showing is created; the source of truth for occupancy. */
  @Prop({ type: [ShowingSeatSchema], default: [] })
  seats: ShowingSeat[];

  @Prop({ type: [BookingSchema], default: [] })
  bookings: Booking[];
}

export type ShowingDocument = HydratedDocument<Showing>;
export const ShowingSchema = SchemaFactory.createForClass(Showing);

ShowingSchema.index({ startsAt: 1, _id: 1 }, { name: 'starts_at_id' });
ShowingSchema.index({ film: 1, startsAt: 1 }, { name: 'film_starts_at' });
ShowingSchema.index({ hall: 1 }, { name: 'hall' });
ShowingSchema.index({ 'bookings._id': 1 }, { name: 'booking_id' });
