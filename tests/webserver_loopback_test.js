// The real app server, with a database and a working folder of its own:
// it answers this computer, and nobody who comes over a network address.
import assert from 'node:assert/strict';

Deno.test('the app server answers this computer only: no address of the network reaches it', async () => {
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
        // the address the browser uses
        let o_response;
        for(let n_it = 0; n_it < 100 && !o_response; n_it++){
            try { o_response = await fetch('http://localhost:' + n_port); } catch { await new Promise(f_resolve => setTimeout(f_resolve, 100)); }
        }
        assert.equal(o_response?.status, 200);
        assert.match(await o_response.text(), /<title>MicroMatic<\/title>/);
        let o_socket = new WebSocket('ws://localhost:' + n_port);
        await new Promise((f_resolve, f_reject) => { o_socket.onopen = f_resolve; o_socket.onerror = () => f_reject(new Error('no websocket on localhost')); });
        await new Promise(f_resolve => { o_socket.onclose = f_resolve; o_socket.close(); });

        // every other address of this computer is one the network would use: the port is closed there
        let a_o_address = Deno.networkInterfaces().filter(o => !o.address.startsWith('127.') && o.address !== '::1'
            // an address of one link only needs the name of its interface to be reached at all
            && !o.address.startsWith('fe80:'));
        for(let o_address of a_o_address){
            await assert.rejects(
                async () => { (await Deno.connect({ hostname: o_address.address, port: n_port })).close(); },
                Deno.errors.ConnectionRefused,
                `${o_address.name} ${o_address.address} answers on port ${n_port}`,
            );
        }
        // the loopback address of the other protocol is not served either: one way in, not two
        await assert.rejects(async () => { (await Deno.connect({ hostname: '::1', port: n_port })).close(); });
    } finally {
        if(o_server){ try { o_server.kill('SIGTERM'); } catch { /* ended already */ } await o_server.status; }
        await Deno.remove(s_path__root, { recursive: true });
    }
});
