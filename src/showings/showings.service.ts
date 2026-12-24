import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FilmsService } from '../films/films.service.js';
import { HallsService } from '../halls/halls.service.js';
import { CreateShowingDto } from './dto/create-showing.dto.js';
import { ListShowingsQueryDto } from './dto/list-showings-query.dto.js';
import { ShowingView, ShowingsPageDto } from './dto/showing-view.dto.js';
import { Showing } from './entities/showing.entity.js';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ShowingsService implements OnModuleInit {
  constructor(
    @InjectRepository(Showing)
    private readonly showings: Repository<Showing>,
    private readonly filmsService: FilmsService,
    private readonly hallsService: HallsService,
  ) {}

  onModuleInit(): void {
    this.filmsService.registerUsageChecker((filmId) =>
      this.showings.exists({ where: { filmId } }),
    );
    this.hallsService.registerUsageChecker((hallId) =>
      this.showings.exists({ where: { hallId } }),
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

    const showing = await this.showings.save(
      this.showings.create({
        filmId: film.id,
        hallId: hall.id,
        startsAt,
        price: dto.price,
      }),
    );
    return this.toView({ ...showing, film, hall });
  }

  /** Filtering, sorting and paging are all done by one SQL query. */
  async findAll(query: ListShowingsQueryDto): Promise<ShowingsPageDto> {
    const qb = this.showings
      .createQueryBuilder('showing')
      .innerJoinAndSelect('showing.film', 'film')
      .innerJoinAndSelect('showing.hall', 'hall');

    if (query.filmId) {
      qb.andWhere('showing.filmId = :filmId', { filmId: query.filmId });
    }
    if (query.date) {
      // Day boundaries in UTC: [date 00:00, next day 00:00)
      const from = new Date(`${query.date}T00:00:00.000Z`);
      const to = new Date(from.getTime() + DAY_MS);
      qb.andWhere('showing.startsAt >= :from AND showing.startsAt < :to', {
        from,
        to,
      });
    }

    const [rows, total] = await qb
      .orderBy('showing.startsAt', query.sort === 'desc' ? 'DESC' : 'ASC')
      .addOrderBy('showing.id', 'ASC')
      .offset((query.page - 1) * query.limit)
      .limit(query.limit)
      .getManyAndCount();

    return {
      items: rows.map((row) => this.toView(row)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findOne(id: string): Promise<ShowingView> {
    const showing = await this.showings.findOne({
      where: { id },
      relations: { film: true, hall: true },
    });
    if (!showing) {
      throw new NotFoundException(`Сеанс з id ${id} не знайдено`);
    }
    return this.toView(showing);
  }

  /** Raw showing record for other modules (bookings); throws 404 if missing. */
  async getEntity(id: string): Promise<Showing> {
    const showing = await this.showings.findOneBy({ id });
    if (!showing) {
      throw new NotFoundException(`Сеанс з id ${id} не знайдено`);
    }
    return showing;
  }

  private toView(showing: Showing): ShowingView {
    return {
      id: showing.id,
      filmTitle: showing.film?.title ?? '',
      hallName: showing.hall?.name ?? '',
      startsAt: showing.startsAt.toISOString(),
      price: showing.price,
    };
  }
}
