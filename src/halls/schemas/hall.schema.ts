import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type HallDocument = HydratedDocument<Hall>;

const isPositiveInt = {
  validator: (value: number) => Number.isInteger(value) && value > 0,
  message: '{PATH} має бути цілим додатним числом',
};

/** Case-insensitive comparison for hall names ("Зал 1" and "зал 1" are the same hall). */
export const HALL_NAME_COLLATION = { locale: 'uk', strength: 2 } as const;

// Seats are not stored: they are computed from rows × seatsPerRow.
@Schema({ collection: 'halls', versionKey: false })
export class Hall {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: Number, required: true, validate: isPositiveInt })
  rows: number;

  @Prop({ type: Number, required: true, validate: isPositiveInt })
  seatsPerRow: number;
}

export const HallSchema = SchemaFactory.createForClass(Hall);

// Unique hall name, case-insensitive.
HallSchema.index(
  { name: 1 },
  { unique: true, name: 'uniq_hall_name', collation: HALL_NAME_COLLATION },
);
