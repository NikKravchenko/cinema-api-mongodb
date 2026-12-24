import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1798100000000 implements MigrationInterface {
  name = 'InitialSchema1798100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE "films" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "title" character varying NOT NULL,
        "duration_minutes" integer NOT NULL,
        "release_year" integer NOT NULL,
        CONSTRAINT "CHK_films_duration_positive" CHECK ("duration_minutes" > 0),
        CONSTRAINT "PK_films" PRIMARY KEY ("id")
      )`);

    await queryRunner.query(`
      CREATE TABLE "halls" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "rows" integer NOT NULL,
        "seats_per_row" integer NOT NULL,
        CONSTRAINT "UQ_halls_name" UNIQUE ("name"),
        CONSTRAINT "CHK_halls_rows_positive" CHECK ("rows" > 0),
        CONSTRAINT "CHK_halls_seats_per_row_positive" CHECK ("seats_per_row" > 0),
        CONSTRAINT "PK_halls" PRIMARY KEY ("id")
      )`);

    await queryRunner.query(`
      CREATE TABLE "showings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "film_id" uuid NOT NULL,
        "hall_id" uuid NOT NULL,
        "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "price" integer NOT NULL,
        CONSTRAINT "CHK_showings_price_positive" CHECK ("price" > 0),
        CONSTRAINT "PK_showings" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_showings_film_id" ON "showings" ("film_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_showings_hall_id" ON "showings" ("hall_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_showings_starts_at" ON "showings" ("starts_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE "bookings" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "showing_id" uuid NOT NULL,
        "total_price" integer NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_bookings" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_bookings_showing_id" ON "bookings" ("showing_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "booking_seats" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "booking_id" uuid NOT NULL,
        "showing_id" uuid NOT NULL,
        "row" integer NOT NULL,
        "seat" integer NOT NULL,
        CONSTRAINT "CHK_booking_seats_row_positive" CHECK ("row" > 0),
        CONSTRAINT "CHK_booking_seats_seat_positive" CHECK ("seat" > 0),
        CONSTRAINT "PK_booking_seats" PRIMARY KEY ("id")
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_booking_seats_booking_id" ON "booking_seats" ("booking_id")`,
    );
    // One seat of one showing can't be sold twice.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_booking_seats_showing_row_seat" ON "booking_seats" ("showing_id", "row", "seat")`,
    );

    await queryRunner.query(
      `ALTER TABLE "showings" ADD CONSTRAINT "FK_showings_film" FOREIGN KEY ("film_id") REFERENCES "films"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "showings" ADD CONSTRAINT "FK_showings_hall" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_bookings_showing" FOREIGN KEY ("showing_id") REFERENCES "showings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_seats" ADD CONSTRAINT "FK_booking_seats_booking" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_seats" ADD CONSTRAINT "FK_booking_seats_showing" FOREIGN KEY ("showing_id") REFERENCES "showings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "booking_seats" DROP CONSTRAINT "FK_booking_seats_showing"`,
    );
    await queryRunner.query(
      `ALTER TABLE "booking_seats" DROP CONSTRAINT "FK_booking_seats_booking"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_bookings_showing"`,
    );
    await queryRunner.query(
      `ALTER TABLE "showings" DROP CONSTRAINT "FK_showings_hall"`,
    );
    await queryRunner.query(
      `ALTER TABLE "showings" DROP CONSTRAINT "FK_showings_film"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_booking_seats_showing_row_seat"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_booking_seats_booking_id"`,
    );
    await queryRunner.query(`DROP TABLE "booking_seats"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_bookings_showing_id"`);
    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_showings_starts_at"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_showings_hall_id"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_showings_film_id"`);
    await queryRunner.query(`DROP TABLE "showings"`);
    await queryRunner.query(`DROP TABLE "halls"`);
    await queryRunner.query(`DROP TABLE "films"`);
    // The pgcrypto extension is left in place: other schemas may rely on it.
  }
}
