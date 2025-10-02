
exports.up = function(knex) {
  return knex.schema.createTable('analytics_data', function(table) {
    table.increments('id').primary();
    table.string('event_type').notNullable();
    table.json('event_data');
    table.timestamp('created_at').defaultTo(knex.fn.now());
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('analytics_data');
};
