import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type FilmDocument = HydratedDocument<Film>;

const isPositiveInt = {
  validator: (value: number) => Number.isInteger(value) && value > 0,
  message: '{PATH} має бути цілим додатним числом',
};

@Schema({ collection: 'films', versionKey: false })
export class Film {
  @Prop({
    type: String,
    required: [true, 'title не може бути порожнім'],
    trim: true,
  })
  title: string;

  @Prop({ type: Number, required: true, validate: isPositiveInt })
  durationMinutes: number;

  @Prop({ type: Number, required: true })
  releaseYear: number;
}

export const FilmSchema = SchemaFactory.createForClass(Film);
