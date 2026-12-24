import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateFilmDto } from './dto/create-film.dto.js';
import { FilmDto } from './dto/film.dto.js';
import { UpdateFilmDto } from './dto/update-film.dto.js';
import { Film, FilmDocument } from './schemas/film.schema.js';

type UsageChecker = (filmId: string) => Promise<boolean>;

@Injectable()
export class FilmsService {
  // Showings register here to block deleting a film they reference.
  // This keeps the dependency one-way: ShowingsModule -> FilmsModule.
  private readonly usageCheckers: UsageChecker[] = [];

  constructor(@InjectModel(Film.name) private readonly films: Model<Film>) {}

  registerUsageChecker(checker: UsageChecker): void {
    this.usageCheckers.push(checker);
  }

  async create(dto: CreateFilmDto): Promise<FilmDto> {
    const film = await this.films.create({
      title: dto.title,
      durationMinutes: dto.durationMinutes,
      releaseYear: dto.releaseYear,
    });
    return FilmDto.from(film);
  }

  async findAll(): Promise<FilmDto[]> {
    const films = await this.films.find().sort({ title: 1, _id: 1 }).exec();
    return films.map((film) => FilmDto.from(film));
  }

  async findOne(id: string): Promise<FilmDto> {
    return FilmDto.from(await this.getOrThrow(id));
  }

  /** Returns the film or null; used by other modules for their own error handling. */
  async findById(id: string): Promise<FilmDto | null> {
    const film = await this.films.findById(id).exec();
    return film ? FilmDto.from(film) : null;
  }

  async update(id: string, dto: UpdateFilmDto): Promise<FilmDto> {
    const changes: Partial<Film> = {};
    if (dto.title !== undefined) changes.title = dto.title;
    if (dto.durationMinutes !== undefined)
      changes.durationMinutes = dto.durationMinutes;
    if (dto.releaseYear !== undefined) changes.releaseYear = dto.releaseYear;

    const film = await this.films
      .findByIdAndUpdate(
        id,
        { $set: changes },
        { returnDocument: 'after', runValidators: true },
      )
      .exec();
    if (!film) throw this.notFound(id);
    return FilmDto.from(film);
  }

  async remove(id: string): Promise<void> {
    await this.getOrThrow(id);
    for (const isUsed of this.usageCheckers) {
      if (await isUsed(id)) {
        throw new ConflictException(
          `Фільм з id ${id} не можна видалити: на нього посилаються сеанси`,
        );
      }
    }
    await this.films.deleteOne({ _id: id }).exec();
  }

  private async getOrThrow(id: string): Promise<FilmDocument> {
    const film = await this.films.findById(id).exec();
    if (!film) throw this.notFound(id);
    return film;
  }

  private notFound(id: string): NotFoundException {
    return new NotFoundException(`Фільм з id ${id} не знайдено`);
  }
}
