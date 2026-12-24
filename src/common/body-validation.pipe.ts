import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  ValidationPipe,
} from '@nestjs/common';

/**
 * Global ValidationPipe that also rejects a JSON array (or other non-object) as a request body:
 * every POST/PATCH body in this API is a single object.
 */
@Injectable()
export class BodyValidationPipe extends ValidationPipe {
  constructor() {
    super({
      whitelist: true, // strip fields that are not declared in the DTO
      transform: true, // turn payloads into DTO class instances
      // One message per invalid field. class-validator runs decorators bottom-up,
      // so in DTOs the type check (IsInt, IsString, IsArray…) is the lowest decorator.
      stopAtFirstError: true,
    });
  }

  override async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<unknown> {
    if (
      metadata.type === 'body' &&
      (typeof value !== 'object' || value === null || Array.isArray(value))
    ) {
      throw new BadRequestException('Тіло запиту має бути JSON-об’єктом');
    }
    return super.transform(value, metadata);
  }
}
