import { Module } from '@nestjs/common';
import { HallsModule } from '../halls/halls.module.js';
import { ShowingsModule } from '../showings/showings.module.js';
import {
  BookingsController,
  ShowingBookingsController,
} from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

// Bookings have no collection of their own: they live inside showing documents,
// so this module uses the Showing model exported by ShowingsModule.
@Module({
  imports: [ShowingsModule, HallsModule],
  controllers: [BookingsController, ShowingBookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
