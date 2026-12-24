import { applyDecorators } from '@nestjs/common';
import { ApiParam } from '@nestjs/swagger';

/** Swagger description of an `:id` path parameter in ObjectId format. */
export const ApiObjectIdParam = (description: string) =>
  applyDecorators(
    ApiParam({
      name: 'id',
      description: `${description} (ObjectId: 24 шістнадцяткові символи)`,
      schema: {
        type: 'string',
        pattern: '^[0-9a-fA-F]{24}$',
        example: '6789abcdef0123456789abcd',
      },
    }),
  );
