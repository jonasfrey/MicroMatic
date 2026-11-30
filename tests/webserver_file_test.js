// The real app server, with a database and a working folder of its own:
// /api/file serves the images the app wrote, under scans/ and recordings/,
// and no other file of the computer.
import assert from 'node:assert/strict';

// { n_status, a_n_byte, s_content_type } of /api/file for s_path_file
let f_o_response__file = async function(n_port, s_path_file){
    let o_response = await fetch(`http://localhost:${n_port}/api/file?path=` + encodeURIComponent(s_path_file));
    return {
        n_status: o_response.status,
        a_n_byte: new Uint8Array(await o_response.arrayBuffer()),
        s_content_type: o_response.headers.get('content-type'),
    };
};

Deno.test('/api/file serves the files under scans/ and recordings/, and no other file of the computer', async () => {
    let s_path__root = await Deno.realPath(await Deno.makeTempDir());
    let s_path__repo = decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/\/$/, '');
    let o_listener = Deno.listen({ hostname: '127.0.0.1', port: 0 });
    let n_port = o_listener.addr.port;
    o_listener.close();
    let o_server;
    try {
        await Deno.symlink(s_path__repo + '/webserved_dir', s_path__root + '/webserved_dir');
        let a_n_byte__tile = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
        let a_n_byte__thumb = new Uint8Array([255, 216, 255, 4, 5, 6]);
        await Deno.mkdir(s_path__root + '/scans/scan_a', { recursive: true });
        await Deno.mkdir(s_path__root + '/recordings/rec_a', { recursive: true });
        await Deno.mkdir(s_path__root + '/scans_other', { recursive: true });
        await Deno.writeFile(s_path__root + '/scans/scan_a/tile.png', a_n_byte__tile);
        await Deno.writeFile(s_path__root + '/recordings/rec_a/thumb.jpg', a_n_byte__thumb);
        await Deno.writeTextFile(s_path__root + '/secret.txt', 'secret');
        await Deno.writeTextFile(s_path__root + '/scans_other/secret.txt', 'secret');
        // a link in scans/ to a file outside of it, and one to a file inside of it
        await Deno.symlink(s_path__root + '/secret.txt', s_path__root + '/scans/scan_a/link_outside.txt');
        await Deno.symlink(s_path__root + '/scans/scan_a/tile.png', s_path__root + '/scans/scan_a/link_inside.png');

        o_server = new Deno.Command(Deno.execPath(), {
            args: ['run', '-A', s_path__repo + '/webserver_denojs.js', '--port', String(n_port), '--db', s_path__root + '/app.db'],
            cwd: s_path__root, stdout: 'null', stderr: 'null',
        }).spawn();
        let o_response;
        for(let n_it = 0; n_it < 100 && !o_response; n_it++){
            try { o_response = await fetch('http://localhost:' + n_port); } catch { await new Promise(f_resolve => setTimeout(f_resolve, 100)); }
        }
        assert.equal(o_response?.status, 200);
        await o_response.body?.cancel();

        // the images the app wrote
        let o_file = await f_o_response__file(n_port, s_path__root + '/scans/scan_a/tile.png');
        assert.equal(o_file.n_status, 200);
        assert.deepEqual(o_file.a_n_byte, a_n_byte__tile);
        assert.equal(o_file.s_content_type, 'image/png');
        o_file = await f_o_response__file(n_port, s_path__root + '/recordings/rec_a/thumb.jpg');
        assert.equal(o_file.n_status, 200);
        assert.deepEqual(o_file.a_n_byte, a_n_byte__thumb);
        o_file = await f_o_response__file(n_port, s_path__root + '/scans/scan_a/link_inside.png');
        assert.equal(o_file.n_status, 200);
        assert.deepEqual(o_file.a_n_byte, a_n_byte__tile);
        assert.equal((await f_o_response__file(n_port, s_path__root + '/scans/scan_a/missing.png')).n_status, 404);

        // every other file: next to the folders, through .., through a link, in a folder whose name only begins like scans
        for(let s_path_file of [
            s_path__root + '/secret.txt',
            s_path__root + '/scans/../secret.txt',
            s_path__root + '/scans/scan_a/link_outside.txt',
            s_path__root + '/scans_other/secret.txt',
            s_path__root + '/app.db',
            s_path__root + '/scans',
        ]){
            o_file = await f_o_response__file(n_port, s_path_file);
            assert.equal(o_file.n_status, 403, s_path_file);
            assert.ok(!new TextDecoder().decode(o_file.a_n_byte).includes('secret'), s_path_file);
        }
        // a missing file outside says no more than an existing one
        assert.equal((await f_o_response__file(n_port, s_path__root + '/missing.txt')).n_status, 403);
    } finally {
        if(o_server){ try { o_server.kill('SIGTERM'); } catch { /* ended already */ } await o_server.status; }
        await Deno.remove(s_path__root, { recursive: true });
    }
});
