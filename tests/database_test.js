// The generic database functions of the app server, on a database of their own.
// A value always goes into a statement as a parameter; a name of a table or a
// column goes into the statement itself, so only a name of a model may.
import assert from 'node:assert/strict';
import { f_init_db, f_v_crud__indb, f_db_delete_table_data } from '../database_functions.module.js';

let s_path_folder__db = await Deno.makeTempDir();
await f_init_db(s_path_folder__db + '/app.db');

Deno.test('a read filters by the columns of its model', () => {
    f_v_crud__indb('create', 'a_o_project', { s_name: 'project_read_a' });
    f_v_crud__indb('create', 'a_o_project', { s_name: 'project_read_b' });
    let a_o_project = f_v_crud__indb('read', 'a_o_project', { s_name: 'project_read_a' });
    assert.deepEqual(a_o_project.map(function(o){ return o.s_name; }), ['project_read_a']);
    assert.equal(f_v_crud__indb('read', 'a_o_project', { s_name: 'project_none' }).length, 0);
});

Deno.test('a read refuses a filter that is not a column of its model', () => {
    f_v_crud__indb('create', 'a_o_project', { s_name: 'project_injection' });
    // the key would have turned the filter into one that every row passes
    assert.throws(
        function(){ f_v_crud__indb('read', 'a_o_project', { '1=1 OR s_name': 'project_none' }); },
        /Property 1=1 OR s_name not found in model o_project/,
    );
    assert.throws(
        function(){ f_v_crud__indb('read', 'a_o_project', { s_colour: 'red' }); },
        /Property s_colour not found in model o_project/,
    );
});

Deno.test('emptying a table refuses a table that is not the table of a model', () => {
    f_v_crud__indb('create', 'a_o_project', { s_name: 'project_kept' });
    let n_cnt__project = f_v_crud__indb('read', 'a_o_project').length;
    assert.throws(
        function(){ f_db_delete_table_data('a_o_project WHERE 1=1'); },
        /Model not found for table a_o_project WHERE 1=1/,
    );
    assert.throws(function(){ f_db_delete_table_data('sqlite_master'); }, /Model not found for table sqlite_master/);
    assert.equal(f_v_crud__indb('read', 'a_o_project').length, n_cnt__project);
});

Deno.test('emptying the table of a model removes its rows', () => {
    f_v_crud__indb('create', 'a_o_marker', { s_name: 'marker_a' });
    assert.ok(f_v_crud__indb('read', 'a_o_marker').length > 0);
    f_db_delete_table_data('a_o_marker');
    assert.equal(f_v_crud__indb('read', 'a_o_marker').length, 0);
});

Deno.test('the database folder is removed again', async () => {
    await Deno.remove(s_path_folder__db, { recursive: true });
});
