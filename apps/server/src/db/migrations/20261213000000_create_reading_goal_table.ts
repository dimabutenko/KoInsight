import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // At most one row: one goal for all devices; no row means no goal
  return knex.schema.createTable('reading_goal', (table) => {
    table.increments('id').primary();
    table.integer('daily_minutes').notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('reading_goal');
}
