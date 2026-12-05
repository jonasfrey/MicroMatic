// The image filter and the live flat-field correction are drawn by WebGL. Headless
// Chrome runs the real filter component and the real window Flat field against a
// small stand-in for index.js: once with WebGL, where the context is lost and given
// back, and once without WebGL, as Chrome is after its GPU process crashed three times.
import assert from 'node:assert/strict';

let s_html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/index.css">
    <div id="app"></div><div id="app_flat"></div><video id="webcamVideo" autoplay muted></video>
    <script type="module">
    import { createApp, nextTick } from './lib/vue.esm-browser.js';
    import { o_component__filter, f_o_filter__default } from './o_component__filter.js';
    import { o_component__calibration_overlay } from './o_component__calibration_overlay.js';
    import { o_state } from './index.js';
    let f_assert = (b, s_message) => { if(!b) throw Error(s_message); };
    let f_pause = n_ms => new Promise(f_resolve => setTimeout(f_resolve, n_ms));
    // the next event of this kind on the element, once the browser is done with it:
    // only then it knows that the context may be given back
    let f_o_promise__event = (el, s_type) => Promise.race([
        new Promise(f_resolve => el.addEventListener(s_type, () => setTimeout(f_resolve, 0), { once: true })),
        f_pause(3000).then(() => { throw Error('No ' + s_type); }),
    ]);
    let f_s_note = s_selector => document.querySelector(s_selector)?.textContent ?? '';
    let b_webgl__expected = new URLSearchParams(location.search).get('s_gl') === 'available';
    let o_stream, o_app, o_app__flat;
    try {
        f_assert(!!document.createElement('canvas').getContext('webgl') === b_webgl__expected, 'Chrome was not started as this run needs it');
        // left half black, right half white
        let el_source = document.createElement('canvas'); el_source.width = 96; el_source.height = 64;
        let o_ctx = el_source.getContext('2d');
        o_ctx.fillStyle = '#000'; o_ctx.fillRect(0, 0, 48, 64);
        o_ctx.fillStyle = '#fff'; o_ctx.fillRect(48, 0, 48, 64);
        o_stream = el_source.captureStream(10);
        let el_video = document.getElementById('webcamVideo'); el_video.srcObject = o_stream;
        await el_video.play();
        Object.assign(o_state.o_filter, f_o_filter__default(), { b_enabled: true, b_invert: true });
        o_app = createApp(o_component__filter); let o_vm = o_app.mount('#app');
        o_app__flat = createApp(o_component__calibration_overlay); o_app__flat.mount('#app_flat');
        while(!el_video.videoWidth) await f_pause(30);
        let el_canvas = document.querySelector('.filter-canvas');
        let S_SELECTOR__CAMERA = '.cam-setting-error', S_SELECTOR__FLAT = '.panel-calibration .focusstack-error';

        if(!b_webgl__expected){
            // the component finds it by itself, in its own loop
            for(let n_it = 0; n_it < 100 && !o_state.s_error__gpu; n_it++) await f_pause(30);
            await nextTick();
            f_assert(o_state.s_error__gpu.startsWith('GPU not available.'), 'No WebGL is not said: ' + o_state.s_error__gpu);
            f_assert(f_s_note(S_SELECTOR__CAMERA) === o_state.s_error__gpu, 'The window Camera does not say it');
            f_assert(f_s_note(S_SELECTOR__FLAT) === o_state.s_error__gpu, 'The window Flat field does not say it');
            f_assert(!o_vm.b_visible__canvas && getComputedStyle(el_canvas).display === 'none', 'An empty canvas covers the raw image');
            f_assert(!o_vm.s_error, o_vm.s_error);
            // said once, not with every frame
            await f_pause(300);
            f_assert(o_state.a_o_toast.length === 1 && o_state.a_o_toast[0].s_type === 'error' && o_state.a_o_toast[0].s_message === o_state.s_error__gpu, 'One error at the top expected: ' + JSON.stringify(o_state.a_o_toast));
        } else {
            // the test draws the frames itself, so that nothing happens in between
            cancelAnimationFrame(o_vm.n_id__frame);
            // inverted: the black half is white, the white half is black, over the whole canvas
            let f_b_inverted = () => {
                let o_gl = o_vm._o_gl;
                let a_n_byte = new Uint8Array(96 * 64 * 4);
                o_gl.readPixels(0, 0, 96, 64, o_gl.RGBA, o_gl.UNSIGNED_BYTE, a_n_byte);
                return [[10, 5], [10, 58], [40, 30], [56, 5], [86, 58]].every(([n_x, n_y]) => {
                    let n_red = a_n_byte[(n_y * 96 + n_x) * 4];
                    return n_x < 48 ? n_red > 200 : n_red < 55;
                });
            };
            o_vm.f_render();
            f_assert(!o_vm.s_error, o_vm.s_error);
            f_assert(o_vm.b_visible__canvas && f_b_inverted(), 'The filter does not draw to begin with');
            f_assert(o_state.s_error__gpu === '' && o_state.a_o_toast.length === 0, 'An error without a reason');

            // ── the browser takes the context away ──
            let o_ext = o_vm._o_gl.getExtension('WEBGL_lose_context');
            let o_promise = f_o_promise__event(el_canvas, 'webglcontextlost');
            o_ext.loseContext(); await o_promise; await nextTick();
            f_assert(o_state.s_error__gpu.startsWith('GPU context lost.'), 'A lost context is not said: ' + o_state.s_error__gpu);
            f_assert(o_state.a_o_toast.length === 1 && o_state.a_o_toast[0].s_type === 'error' && o_state.a_o_toast[0].s_message === o_state.s_error__gpu, 'One error at the top expected');
            f_assert(f_s_note(S_SELECTOR__CAMERA) === o_state.s_error__gpu, 'The window Camera does not say it');
            f_assert(f_s_note(S_SELECTOR__FLAT) === o_state.s_error__gpu, 'The window Flat field does not say it');
            f_assert(!o_vm.b_visible__canvas && getComputedStyle(el_canvas).display === 'none', 'A canvas that stands still covers the raw image');

            // ── and gives it back ──
            o_promise = f_o_promise__event(el_canvas, 'webglcontextrestored');
            o_ext.restoreContext(); await o_promise; await nextTick();
            f_assert(o_state.s_error__gpu === '', 'The error stays although the context is back');
            f_assert(!document.querySelector(S_SELECTOR__CAMERA) && !document.querySelector(S_SELECTOR__FLAT), 'The windows still say it');
            f_assert(o_vm.b_visible__canvas && getComputedStyle(el_canvas).display !== 'none', 'The canvas stays away');

            // ── lost a second time before a frame was drawn: said again, and nothing breaks for good ──
            o_ext = el_canvas.getContext('webgl').getExtension('WEBGL_lose_context');
            o_promise = f_o_promise__event(el_canvas, 'webglcontextlost');
            o_ext.loseContext(); o_vm.f_render();
            f_assert(!o_vm.s_error, 'A frame on a lost context broke the filter: ' + o_vm.s_error);
            await o_promise; await nextTick();
            f_assert(o_state.s_error__gpu.startsWith('GPU context lost.') && o_state.a_o_toast.length === 2, 'The second loss is not said');
            o_promise = f_o_promise__event(el_canvas, 'webglcontextrestored');
            o_ext.restoreContext(); await o_promise; await nextTick();

            // ── the filter draws again, with what it had lost made anew ──
            o_vm.f_render();
            f_assert(!o_vm.s_error, o_vm.s_error);
            f_assert(o_state.s_error__gpu === '' && o_vm.b_visible__canvas && f_b_inverted(), 'The filter does not draw again after the context came back');
        }
        document.body.dataset.result = 'PASS';
    } catch(o_error) { document.body.dataset.result = 'FAIL'; document.body.textContent = o_error.stack; }
    finally { o_app?.unmount(); o_app__flat?.unmount(); o_stream?.getTracks().forEach(o_track => o_track.stop()); }
    </script>`;

// what the page imports as index.js: the state and the functions the two components ask for
let s_js__index = `
    import { reactive } from './lib/vue.esm-browser.js';
    export let o_state = reactive({ o_filter: {}, o_panel_visibility: { camera_setting: true, calibration: true },
        b_streaming__webcam: true, o_flat_field: { b_active: false, b_loaded: false }, s_error__gpu: '', a_o_toast: [] });
    export let f_save_setting__debounced = function(){};
    export let f_save_setting = function(){};
    export let f_save_flat_field = function(){};
    export let f_send_wsmsg_with_response = async function(){ return {}; };
`;

for(let o_run of [
    { s_gl: 'available', s_name: 'a WebGL context that is lost is said at the top and in the windows Camera and Flat field, and the filter draws again once it is back',
        a_s_arg: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    { s_gl: 'disabled', s_name: 'a browser without WebGL is said at the top and in the windows Camera and Flat field, once',
        a_s_arg: ['--use-gl=disabled'] },
]){
    Deno.test(o_run.s_name, async () => {
        let s_path__profile = await Deno.makeTempDir();
        let o_server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen() {} }, async o_request => {
            let s_path = new URL(o_request.url).pathname;
            if(s_path === '/') return new Response(s_html, { headers: { 'content-type': 'text/html' } });
            if(s_path === '/index.js') return new Response(s_js__index, { headers: { 'content-type': 'text/javascript' } });
            try {
                return new Response(await Deno.readFile(new URL('../webserved_dir' + s_path, import.meta.url)), {
                    headers: { 'content-type': s_path.endsWith('.css') ? 'text/css' : 'text/javascript' },
                });
            } catch { return new Response('', { status: 404 }); }
        });
        try {
            let o_result = await new Deno.Command('/usr/bin/google-chrome', { args: [
                '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
                ...o_run.a_s_arg,
                '--user-data-dir=' + s_path__profile, '--virtual-time-budget=10000', '--dump-dom',
                'http://127.0.0.1:' + o_server.addr.port + '/?s_gl=' + o_run.s_gl,
            ], stdout: 'piped', stderr: 'piped' }).output();
            let s_dom = new TextDecoder().decode(o_result.stdout);
            assert.ok(s_dom.includes('data-result="PASS"'), s_dom + '\n' + new TextDecoder().decode(o_result.stderr).slice(-1800));
        } finally {
            await o_server.shutdown();
            await Deno.remove(s_path__profile, { recursive: true });
        }
    });
}
