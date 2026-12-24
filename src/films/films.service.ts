import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PG_FOREIGN_KEY_VIOLATION, pgError } from '../database/pg-errors.js';
import { CreateFilmDto } from './dto/create-film.dto.js';
import { UpdateFilmDto } from './dto/update-film.dto.js';
import { Film } from './entities/film.entity.js';

type UsageChecker = (filmId: string) => Promise<boolean>;

@Injectable()
export class FilmsService {
  // Showings register here to block deleting a film they reference.
  // This keeps the dependency one-way: ShowingsModule -> FilmsModule.
  private readonly usageCheckers: UsageChecker[] = [];

  constructor(
    @InjectRepository(Film) private readonly films: Repository<Film>,
  ) {}

  registerUsageChecker(checker: UsageChecker): void {
    this.usageCheckers.push(checker);
  }

  create(dto: CreateFilmDto): Promise<Film> {
    return this.films.save(
      this.films.create({
        title: dto.title,
        durationMinutes: dto.durationMinutes,
        releaseYear: dto.releaseYear,
      }),
    );
  }

  findAll(): Promise<Film[]> {
    return this.films.find({ order: { title: 'ASC', id: 'ASC' } });
  }

  async findOne(id: string): Promise<Film> {
    const film = await this.films.findOneBy({ id });
    if (!film) {
      throw new NotFoundException(`Фільм з id ${id} не знайдено`);
    }
    return film;
  }

  /** Returns the film or null; used by other modules for their own error handling. */
  findById(id: string): Promise<Film | null> {
    return this.films.findOneBy({ id });
  }

  async update(id: string, dto: UpdateFilmDto): Promise<Film> {
    const film = await this.findOne(id);
    if (dto.title !== undefined) film.title = dto.title;
    if (dto.durationMinutes !== undefined) {
      film.durationMinutes = dto.durationMinutes;
    }
    if (dto.releaseYear !== undefined) film.releaseYear = dto.releaseYear;
    return this.films.save(film);
  }

  async remove(id: string): Promise<void> {
    await this.findOne(id);
    const conflict = new ConflictException(
      `Фільм з id ${id} не можна видалити: на нього посилаються сеанси`,
    );
    for (const isUsed of this.usageCheckers) {
      if (await isUsed(id)) throw conflict;
    }
    try {
      await this.films.delete({ id });
    } catch (error) {
      // A showing created between the check and the delete: FK is RESTRICT.
      if (pgError(error)?.code === PG_FOREIGN_KEY_VIOLATION) throw conflict;
      throw error;
    }
  }
}
