import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { EnvironmentVariables } from './config/env.validation.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip fields that are not declared in the DTO
      transform: true, // turn payloads into DTO class instances
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Cinema API')
    .setDescription(
      'Розклад сеансів кінотеатру і бронювання місць (PostgreSQL + TypeORM)',
    )
    .setVersion('2.0')
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );

  const port = app
    .get<ConfigService<EnvironmentVariables, true>>(ConfigService)
    .get('PORT', { infer: true });
  await app.listen(port);
  console.log(
    `Cinema API: http://localhost:${port}, Swagger: http://localhost:${port}/docs`,
  );
}
await bootstrap();
