// The real app server, with a database and a working folder of its own: only
// the page of this application opens its websocket or calls its functions. A
// website of someone else that is open in the same browser is refused; the
// browser names that page in the header Origin.
import assert from 'node:assert/strict';

let s_origin__foreign = 'https://example.com';

// the status the server answers a websocket handshake with: 101 opens the socket
let f_n_status__websocket = async function(n_port, s_origin){
    let o_conn = await Deno.connect({ hostname: '127.0.0.1', port: n_port });
    try {
        let a_s_line = [
            'GET / HTTP/1.1',
            `Host: localhost:${n_port}`,
            'Upgrade: websocket',
            'Connection: Upgrade',
            'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
            'Sec-WebSocket-Version: 13',
        ];
        if(s_origin !== null) a_s_line.push('Origin: ' + s_origin);
        await o_conn.write(new TextEncoder().encode(a_s_line.join('\r\n') + '\r\n\r\n'));
        let a_n_byte = new Uint8Array(1024);
        let n_cnt__byte = await o_conn.read(a_n_byte);
        let s_response = new TextDecoder().decode(a_n_byte.subarray(0, n_cnt__byte ?? 0));
        return Number(s_response.split(' ')[1]);
    } finally {
        o_conn.close();
    }
};

// the status the server answers a GET of s_path with, sent to the name s_host
let f_n_status__get = async function(n_port, s_path, s_host){
    let o_conn = await Deno.connect({ hostname: '127.0.0.1', port: n_port });
    try {
        let s_request = `GET ${s_path} HTTP/1.1\r\nHost: ${s_host}\r\nConnection: close\r\n\r\n`;
        await o_conn.write(new TextEncoder().encode(s_request));
        let a_n_byte = new Uint8Array(1024);
        let n_cnt__byte = await o_conn.read(a_n_byte);
        let s_response = new TextDecoder().decode(a_n_byte.subarray(0, n_cnt__byte ?? 0));
        return Number(s_response.split(' ')[1]);
    } finally {
        o_conn.close();
    }
};

// { n_status, s_text } of a call of an exposed function over http
let f_o_response__function = async function(n_port, s_name_function, a_v_arg, s_origin){
    let o_header = { 'content-type': 'application/json' };
    if(s_origin !== null) o_header.origin = s_origin;
    let o_response = await fetch(`http://localhost:${n_port}/api/${s_name_function}`, {
        method: 'POST',
        headers: o_header,
        body: JSON.stringify({ v_data: a_v_arg }),
    });
    return { n_status: o_response.status, s_text: await o_response.text() };
};

Deno.test('only the page of this application opens the websocket and calls the functions of the app server', async () => {
    let s_path__root = await Deno.makeTempDir();
    let s_path__repo = decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/\/$/, '');
    let o_listener = Deno.listen({ hostname: '127.0.0.1', port: 0 });
    let n_port = o_listener.addr.port;
    o_listener.close();
    let o_server;
    try {
        await Deno.symlink(s_path__repo + '/webserved_dir', s_path__root + '/webserved_dir');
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

        // the websocket: the page of this application, and a client that is no page
        assert.equal(await f_n_status__websocket(n_port, `http://localhost:${n_port}`), 101);
        assert.equal(await f_n_status__websocket(n_port, `http://127.0.0.1:${n_port}`), 101);
        assert.equal(await f_n_status__websocket(n_port, null), 101);
        // another website, a sandboxed page, the same host on another port
        assert.equal(await f_n_status__websocket(n_port, s_origin__foreign), 403);
        assert.equal(await f_n_status__websocket(n_port, 'null'), 403);
        assert.equal(await f_n_status__websocket(n_port, `http://localhost:${n_port + 1}`), 403);

        // a website that gave its own name the address 127.0.0.1 (DNS rebinding) sends that name in Host
        assert.equal(await f_n_status__get(n_port, '/api/about', `localhost:${n_port}`), 200);
        // 127.0.0.1 is sent on to localhost, as before
        assert.equal(await f_n_status__get(n_port, '/api/about', `127.0.0.1:${n_port}`), 302);
        assert.equal(await f_n_status__get(n_port, '/api/about', `rebind.example.com:${n_port}`), 403);
        assert.equal(await f_n_status__get(n_port, '/', `rebind.example.com:${n_port}`), 403);

        // the functions over http: the default settings are there to be read
        let a_v_arg__read = ['read', 'a_o_setting', { s_key: 'n_speed__jog' }];
        let o_result = await f_o_response__function(n_port, 'f_v_crud__indb', a_v_arg__read, `http://localhost:${n_port}`);
        assert.equal(o_result.n_status, 200);
        assert.equal(JSON.parse(o_result.s_text).v_result.length, 1);
        assert.equal((await f_o_response__function(n_port, 'f_v_crud__indb', a_v_arg__read, null)).n_status, 200);
        assert.equal((await f_o_response__function(n_port, 'f_v_crud__indb', a_v_arg__read, s_origin__foreign)).n_status, 403);

        // another website cannot empty a table
        let n_cnt__setting = JSON.parse((await f_o_response__function(n_port, 'f_v_crud__indb', ['read', 'a_o_setting'], null)).s_text).v_result.length;
        assert.ok(n_cnt__setting > 0);
        assert.equal((await f_o_response__function(n_port, 'f_delete_table_data', ['a_o_setting'], s_origin__foreign)).n_status, 403);

        // a name of a table or a column that no model has is refused, whoever sends it
        o_result = await f_o_response__function(n_port, 'f_v_crud__indb', ['read', 'a_o_setting', { '1=1 OR s_key': 'none' }], null);
        assert.equal(o_result.n_status, 500);
        assert.match(o_result.s_text, /Property 1=1 OR s_key not found in model o_setting/);
        o_result = await f_o_response__function(n_port, 'f_delete_table_data', ['a_o_setting WHERE 1=1'], null);
        assert.equal(o_result.n_status, 500);
        assert.match(o_result.s_text, /Model not found for table a_o_setting WHERE 1=1/);

        let n_cnt__setting__after = JSON.parse((await f_o_response__function(n_port, 'f_v_crud__indb', ['read', 'a_o_setting'], null)).s_text).v_result.length;
        assert.equal(n_cnt__setting__after, n_cnt__setting);
    } finally {
        if(o_server){ try { o_server.kill('SIGTERM'); } catch { /* ended already */ } await o_server.status; }
        await Deno.remove(s_path__root, { recursive: true });
    }
});
