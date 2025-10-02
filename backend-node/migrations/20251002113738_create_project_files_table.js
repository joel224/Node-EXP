exports.up = function(knex) {
  return knex.schema.createTable('project_files', function(table) {
    table.increments('id').primary();
    table.integer('project_id').unsigned().notNullable().references('id').inTable('projects').onDelete('CASCADE');
    table.string('file_path').notNullable();
    table.string('file_name').notNullable();
    table.timestamps(true, true);
  });
};

exports.down = function(knex) {
  return knex.schema.dropTable('project_files');
};
