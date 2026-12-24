import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FilmsModule } from '../films/films.module.js';
import { HallsModule } from '../halls/halls.module.js';
import { Showing, ShowingSchema } from './schemas/showing.schema.js';
import { ShowingsController } from './showings.controller.js';
import { ShowingsService } from './showings.service.js';

const ShowingModel = MongooseModule.forFeature([
  { name: Showing.name, schema: ShowingSchema },
]);

@Module({
  imports: [ShowingModel, FilmsModule, HallsModule],
  controllers: [ShowingsController],
  providers: [ShowingsService],
  // The Showing model is shared with BookingsModule: bookings are embedded in showing documents.
  exports: [ShowingsService, ShowingModel],
})
export class ShowingsModule {}
