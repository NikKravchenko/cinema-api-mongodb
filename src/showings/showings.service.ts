import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter, Types } from 'mongoose';
import { FilmsService } from '../films/films.service.js';
import { Film } from '../films/schemas/film.schema.js';
import { HallsService } from '../halls/halls.service.js';
import { Hall } from '../halls/schemas/hall.schema.js';
import { CreateShowingDto } from './dto/create-showing.dto.js';
import { ListShowingsQueryDto } from './dto/list-showings-query.dto.js';
import { ShowingView, ShowingsPageDto } from './dto/showing-view.dto.js';
import { Showing } from './schemas/showing.schema.js';

const DAY_MS = 24 * 60 * 60 * 1000;
// Seats and bookings are never part of a showing response.
const SHOWING_FIELDS = 'film hall startsAt price';

type PopulatedShowing = {
  _id: Types.ObjectId;
  film: Pick<Film, 'title'> | null;
  hall: Pick<Hall, 'name'> | null;
  startsAt: Date;
  price: number;
};

/** The showing fields other modules (bookings) need. */
export type ShowingSummary = {
  id: string;
  hallId: string;
  price: number;
};

@Injectable()
export class ShowingsService implements OnModuleInit {
  constructor(
    @InjectModel(Showing.name) private readonly showings: Model<Showing>,
    private readonly filmsService: FilmsService,
    private readonly hallsService: HallsService,
  ) {}

  onModuleInit(): void {
    this.filmsService.registerUsageChecker(async (filmId) =>
      Boolean(await this.showings.exists({ film: filmId }).exec()),
    );
    this.hallsService.registerUsageChecker(async (hallId) =>
      Boolean(await this.showings.exists({ hall: hallId }).exec()),
    );
  }

  async create(dto: CreateShowingDto): Promise<ShowingView> {
    const film = await this.filmsService.findById(dto.filmId);
    if (!film) {
      throw new BadRequestException(`Фільм з id ${dto.filmId} не знайдено`);
    }
    const hall = await this.hallsService.findById(dto.hallId);
    if (!hall) {
      throw new BadRequestException(`Зал з id ${dto.hallId} не знайдено`);
    }
    const startsAt = new Date(dto.startsAt);
    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('startsAt має бути в майбутньому');
    }

    const showing = await this.showings.create({
      film: new Types.ObjectId(film.id),
      hall: new Types.ObjectId(hall.id),
      startsAt,
      price: dto.price,
      // Every seat of the hall starts free.
      seats: this.hallsService
        .getSeats(hall)
        .map((seat) => ({ ...seat, bookingId: null })),
      bookings: [],
    });

    return {
      id: showing._id.toString(),
      filmTitle: film.title,
      hallName: hall.name,
      startsAt: showing.startsAt.toISOString(),
      price: showing.price,
    };
  }

  /** Filtering, sorting and paging are done by the database query. */
  async findAll(query: ListShowingsQueryDto): Promise<ShowingsPageDto> {
    const filter: QueryFilter<Showing> = {};
    if (query.filmId) {
      filter.film = new Types.ObjectId(query.filmId);
    }
    if (query.date) {
      // Day boundaries in UTC: [date 00:00, next day 00:00)
      const from = new Date(`${query.date}T00:00:00.000Z`);
      filter.startsAt = { $gte: from, $lt: new Date(from.getTime() + DAY_MS) };
    }
    const direction = query.sort === 'desc' ? -1 : 1;

    const [rows, total] = await Promise.all([
      this.showings
        .find(filter)
        .select(SHOWING_FIELDS)
        .sort({ startsAt: direction, _id: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .populate<{ film: Pick<Film, 'title'> | null }>('film', 'title')
        .populate<{ hall: Pick<Hall, 'name'> | null }>('hall', 'name')
        .lean<PopulatedShowing[]>()
        .exec(),
      this.showings.countDocuments(filter).exec(),
    ]);

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findOne(id: string): Promise<ShowingView> {
    const showing = await this.showings
      .findById(id)
      .select(SHOWING_FIELDS)
      .populate<{ film: Pick<Film, 'title'> | null }>('film', 'title')
      .populate<{ hall: Pick<Hall, 'name'> | null }>('hall', 'name')
      .lean<PopulatedShowing>()
      .exec();
    if (!showing) throw this.notFound(id);
    return this.toView(showing);
  }

  /** Hall and price of a showing for other modules; throws 404 if it doesn't exist. */
  async getSummary(id: string): Promise<ShowingSummary> {
    const showing = await this.showings
      .findById(id)
      .select('hall price')
      .lean<{ _id: Types.ObjectId; hall: Types.ObjectId; price: number }>()
      .exec();
    if (!showing) throw this.notFound(id);
    return {
      id: showing._id.toString(),
      hallId: showing.hall.toString(),
      price: showing.price,
    };
  }

  notFound(id: string): NotFoundException {
    return new NotFoundException(`Сеанс з id ${id} не знайдено`);
  }

  private toView(showing: PopulatedShowing): ShowingView {
    return {
      id: showing._id.toString(),
      filmTitle: showing.film?.title ?? '',
      hallName: showing.hall?.name ?? '',
      startsAt: showing.startsAt.toISOString(),
      price: showing.price,
    };
  }
}
