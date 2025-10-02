
exports.up = function(knex) {
  return knex.schema
    .createTable('users', function (table) {
      table.increments('id');
      table.string('username', 255).notNullable();
      table.string('password', 255).notNullable();
    })
    .createTable('projects', function (table) {
      table.increments('id');
      table.string('name', 255).notNullable();
      table.integer('user_id').unsigned().references('id').inTable('users');
    })
    .createTable('tasks', function (table) {
      table.increments('id');
      table.string('description', 255).notNullable();
      table.boolean('completed').defaultTo(false);
      table.integer('project_id').unsigned().references('id').inTable('projects');
    });
};

exports.down = function(knex) {
  return knex.schema
    .dropTable('tasks')
    .dropTable('projects')
    .dropTable('users');
};
