import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

export const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

/** Checks the ObjectId format (24 hex chars) before any database call. */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (typeof value !== 'string' || !OBJECT_ID_PATTERN.test(value)) {
      throw new BadRequestException(
        `"${value}" не є коректним ідентифікатором: очікується ObjectId (24 шістнадцяткові символи)`,
      );
    }
    return value;
  }
}
