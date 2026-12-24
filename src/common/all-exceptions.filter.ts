import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { isDuplicateKeyError } from './mongo-errors.js';

export interface ErrorResponse {
  statusCode: number;
  message: string | string[];
  path: string;
  timestamp: string;
}

/** Turns every error into one shape: { statusCode, message, path, timestamp }. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const { statusCode, message } = this.resolve(exception, request);

    const body: ErrorResponse = {
      statusCode,
      message,
      path: request.originalUrl ?? request.url,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private resolve(
    exception: unknown,
    request: Request,
  ): Pick<ErrorResponse, 'statusCode' | 'message'> {
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      const message =
        typeof res === 'object' && res !== null && 'message' in res
          ? (res as { message: string | string[] }).message
          : exception.message;
      const statusCode = exception.getStatus();
      return {
        statusCode,
        message: this.translateFrameworkMessage(statusCode, message, request),
      };
    }

    // Safety nets for database errors not handled in services; DB text is never sent to the client.
    if (isDuplicateKeyError(exception)) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'Запис з такими даними вже існує',
      };
    }
    if (exception instanceof MongooseError.ValidationError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: Object.values(exception.errors).map((error) => error.message),
      };
    }
    if (exception instanceof MongooseError.CastError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: `Некоректне значення поля ${exception.path}`,
      };
    }

    this.logger.error(
      exception instanceof Error ? exception.stack : String(exception),
    );
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Внутрішня помилка сервера',
    };
  }

  /** Built-in Nest/Express messages are in English; API messages must be in Ukrainian. */
  private translateFrameworkMessage(
    statusCode: number,
    message: string | string[],
    request: Request,
  ): string | string[] {
    // Only English framework messages are translated; ours are already Ukrainian.
    if (typeof message !== 'string' || /[А-Яа-яІіЇїЄєҐґ]/.test(message))
      return message;
    if (statusCode === HttpStatus.NOT_FOUND && message.startsWith('Cannot ')) {
      return `Маршрут ${request.method} ${request.path} не знайдено`;
    }
    if (statusCode === HttpStatus.PAYLOAD_TOO_LARGE) {
      return 'Тіло запиту завелике';
    }
    if (
      statusCode === HttpStatus.BAD_REQUEST &&
      /JSON|Unexpected token|Expected/i.test(message)
    ) {
      return 'Тіло запиту не є коректним JSON';
    }
    if (
      statusCode === HttpStatus.BAD_REQUEST &&
      message.startsWith('Validation failed')
    ) {
      return 'Тіло запиту має бути JSON-об’єктом';
    }
    return message;
  }
}
