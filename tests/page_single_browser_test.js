// The real app server and the real page in headless Chrome: a page that loads
// while the application runs on another page shows a message instead of starting.
// The server has a database and a working folder of its own.
import assert from 'node:assert/strict';

Deno.test('a page that loads while the application runs elsewhere shows a message over all of it, and starts once it is alone', async () => {
    let s_path__root = await Deno.makeTempDir();
    let s_path__repo = decodeURIComponent(new URL('../', import.meta.url).pathname).replace(/\/$/, '');
    let o_listener = Deno.listen({ hostname: '127.0.0.1', port: 0 });
    let n_port = o_listener.addr.port;
    o_listener.close();
    let s_url = 'http://localhost:' + n_port;
    let o_server, o_chrome, o_socket__chrome;
    let a_o_socket = [];
    try {
        // the server reads the page from its working folder
        await Deno.symlink(s_path__repo + '/webserved_dir', s_path__root + '/webserved_dir');
        o_server = new Deno.Command(Deno.execPath(), {
            args: ['run', '-A', s_path__repo + '/webserver_denojs.js', '--port', String(n_port), '--db', s_path__root + '/app.db'],
            cwd: s_path__root, stdout: 'null', stderr: 'null',
        }).spawn();
        for(let n_it = 0; n_it < 100; n_it++){
            try { await (await fetch(s_url)).body?.cancel(); break; } catch { await new Promise(f_resolve => setTimeout(f_resolve, 100)); }
        }

        // a page as the app server sees it: a connection that asks whether it may run the application
        let f_o_page = async function(){
            let o_socket = new WebSocket('ws://localhost:' + n_port);
            a_o_socket.push(o_socket);
            await new Promise((f_resolve, f_reject) => { o_socket.onopen = f_resolve; o_socket.onerror = f_reject; });
            let o_f_resolve__by_uuid = new Map();
            o_socket.onmessage = o_evt => {
                let o_data = JSON.parse(o_evt.data);
                o_f_resolve__by_uuid.get(o_data.s_uuid)?.(o_data);
            };
            return {
                f_b_running: s_state => new Promise(f_resolve => {
                    let s_uuid = crypto.randomUUID();
                    o_f_resolve__by_uuid.set(s_uuid, o_data => f_resolve(o_data.v_data.b_running));
                    o_socket.send(JSON.stringify({ s_type: 'page', v_data: { s_state }, s_uuid }));
                }),
                f_close: () => new Promise(f_resolve => { o_socket.onclose = f_resolve; o_socket.close(); }),
            };
        };
        // the application runs on one page; a second one may not start
        let o_page__first = await f_o_page();
        assert.equal(await o_page__first.f_b_running('asking'), true);
        let o_page__second = await f_o_page();
        assert.equal(await o_page__second.f_b_running('asking'), false);
        await o_page__second.f_close();

        o_chrome = new Deno.Command('/usr/bin/google-chrome', { args: [
            '--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--user-data-dir=' + s_path__root + '/profile',
            '--remote-debugging-port=0', 'about:blank',
        ], stdout: 'null', stderr: 'piped' }).spawn();
        let o_reader = o_chrome.stderr.getReader();
        let s_output = '', s_url__devtools;
        while(!s_url__devtools){
            let { value: a_n_byte, done: b_done } = await o_reader.read();
            if(b_done) throw new Error('Chrome did not start: ' + s_output);
            s_output += new TextDecoder().decode(a_n_byte);
            s_url__devtools = s_output.match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
        }
        // what Chrome writes while it runs is read, so that it never waits for a reader
        let o_promise__drained = (async () => { while(!(await o_reader.read()).done){ /* nothing to do with it */ } })();
        let a_o_target = await (await fetch(s_url__devtools.replace(/^ws:/, 'http:').replace(/\/devtools\/.*/, '/json/list'))).json();
        o_socket__chrome = new WebSocket(a_o_target.find(o => o.type === 'page').webSocketDebuggerUrl);
        await new Promise(f_resolve => o_socket__chrome.addEventListener('open', f_resolve, { once: true }));
        let n_id__last = 0;
        let o_o_pending__by_id = new Map();
        o_socket__chrome.addEventListener('message', o_evt => {
            let o_msg = JSON.parse(o_evt.data);
            let o_pending = o_o_pending__by_id.get(o_msg.id);
            if(!o_pending) return;
            o_o_pending__by_id.delete(o_msg.id);
            if(o_msg.error) o_pending.f_reject(new Error(JSON.stringify(o_msg.error)));
            else o_pending.f_resolve(o_msg.result);
        });
        let f_send = (s_method, o_param = {}) => new Promise((f_resolve, f_reject) => {
            let n_id = ++n_id__last;
            o_o_pending__by_id.set(n_id, { f_resolve, f_reject });
            o_socket__chrome.send(JSON.stringify({ id: n_id, method: s_method, params: o_param }));
        });
        // what an expression is worth on the page
        let f_v_page = async s_expression => {
            let o_result = await f_send('Runtime.evaluate', { expression: s_expression, returnByValue: true });
            if(o_result.exceptionDetails) throw new Error(JSON.stringify(o_result.exceptionDetails));
            return o_result.result.value;
        };
        let f_wait = async (s_expression, s_what) => {
            for(let n_it = 0; n_it < 200; n_it++){
                try { if(await f_v_page(s_expression)) return; } catch { /* the page is loading */ }
                await new Promise(f_resolve => setTimeout(f_resolve, 100));
            }
            throw new Error('Waited in vain for ' + s_what);
        };
        let f_screenshot = async s_name => {
            let o_screenshot = await f_send('Page.captureScreenshot', { format: 'png' });
            await Deno.writeFile('/tmp/omm-page-' + s_name + '.png', Uint8Array.from(atob(o_screenshot.data), s => s.charCodeAt(0)));
        };
        await f_send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

        // ── the page loads while the application runs elsewhere: the message, and nothing of the application ──
        await f_send('Page.navigate', { url: s_url });
        await f_wait(`!!document.querySelector('.page-blocked') && !document.querySelector('#loading_screen')`, 'the message');
        let o_blocked = await f_v_page(`(() => {
            let el = document.querySelector('.page-blocked');
            let o_rect = el.getBoundingClientRect();
            return {
                s_role: el.getAttribute('role'),
                a_s_text: [...el.querySelectorAll('h1, p, button')].map(el_text => el_text.textContent.trim()),
                a_n_rect: [o_rect.left, o_rect.top, o_rect.width, o_rect.height],
                // the message is what lies on top in every corner and in the middle of the page
                b_on_top: [[2, 2], [1278, 2], [2, 798], [1278, 798], [640, 400]].every(([n_x, n_y]) => el.contains(document.elementFromPoint(n_x, n_y))),
                n_cnt__app: document.querySelector('#app').childElementCount,
                b_state: 'o_state' in globalThis,
                s_background: getComputedStyle(el).backgroundColor,
            };
        })()`);
        assert.deepEqual({ ...o_blocked, s_background: null }, {
            s_role: 'alert',
            a_s_text: ['The app is already running in a different tab or browser.', 'Close it there, then reload this page.', 'reload', 'draft'],
            a_n_rect: [0, 0, 1280, 800],
            b_on_top: true,
            // the application was not started: it holds no camera and no serial port
            n_cnt__app: 0,
            b_state: false,
            s_background: null,
        });
        // nothing of the page behind shines through
        assert.match(o_blocked.s_background, /^rgb\(/);
        await f_screenshot('blocked');
        // the app server still counts one page that runs: this one is none
        let o_page__third = await f_o_page();
        assert.equal(await o_page__third.f_b_running('asking'), false);
        await o_page__third.f_close();

        // ── "reload" while the application still runs elsewhere: the message again ──
        await f_v_page(`document.querySelector('.page-blocked').dataset.before = '1'; document.querySelector('.page-blocked button').click();`);
        await f_wait(`!!document.querySelector('.page-blocked') && !document.querySelector('.page-blocked').dataset.before`, 'the message after a reload');
        assert.equal(await f_v_page(`document.querySelector('#app').childElementCount`), 0);

        // ── the other page is closed: after "reload" the application starts here ──
        await o_page__first.f_close();
        await f_v_page(`document.querySelector('.page-blocked button').click();`);
        await f_wait(`!document.querySelector('.page-blocked') && document.querySelector('#app').childElementCount > 0 && 'o_state' in globalThis`, 'the application');
        await f_screenshot('running');
        // now this page is the one that runs: another one may not start
        let o_page__fourth = await f_o_page();
        assert.equal(await o_page__fourth.f_b_running('asking'), false);
        // a reload of the page that runs keeps it running: its old connection is gone before the new page asks
        await f_send('Page.reload');
        await f_wait(`document.readyState === 'complete' && !document.querySelector('.page-blocked') && document.querySelector('#app').childElementCount > 0 && 'o_state' in globalThis`, 'the application after its reload');
        assert.equal(await o_page__fourth.f_b_running('asking'), false);
        // the page leaves: the next one may start
        await f_send('Page.navigate', { url: 'about:blank' });
        for(let n_it = 0; n_it < 50 && !await o_page__fourth.f_b_running('asking'); n_it++) await new Promise(f_resolve => setTimeout(f_resolve, 100));
        assert.equal(await o_page__fourth.f_b_running('asking'), true);

        await f_send('Browser.close');
        o_socket__chrome.close(); o_socket__chrome = null;
        await o_chrome.status; o_chrome = null;
        await o_promise__drained;
    } finally {
        for(let o_socket of a_o_socket){ try { o_socket.close(); } catch { /* closed already */ } }
        o_socket__chrome?.close();
        if(o_chrome){ o_chrome.kill(); await o_chrome.status; }
        if(o_server){ try { o_server.kill('SIGTERM'); } catch { /* ended already */ } await o_server.status; }
        // Chrome helper processes can finish writing the temporary profile after the parent exits
        for(let n_it = 0; ; n_it++){
            try { await Deno.remove(s_path__root, { recursive: true }); break; }
            catch (o_error) { if(n_it >= 5) throw o_error; await new Promise(f_resolve => setTimeout(f_resolve, 100)); }
        }
    }
});
