// The keys that jog the motors, from the key to the command for the microcontroller, in a real
// browser: the action system (o_component__actions.js), the jog (o_component__jog.js) and the
// read-out of the top bar (o_component__motor_readout.js) as the application has them.
// W A S D and the arrow keys jog X and Y, Q and E the third motor. An arrow key that an element
// uses itself moves no motor.
// The application around them is replaced by a small index.js that records the commands.
import assert from 'node:assert/strict';

let f_o_response__javascript = s_text => new Response(s_text, { headers: { 'content-type': 'text/javascript' } });

let s_index = `
    import { reactive } from './lib/vue.esm-browser.js';
    export const o_state = reactive({
        b_connected__esp: true, b_scanning: false, b_flashing: false, b_input_suspended: false,
        b_enabled__mouse_jog: false, b_enabled__gamepad: false, b_armed__gamepad: false, n_index__gamepad: -1, a_o_gamepad: [],
        o_key_held: {}, n_rpm__jog: 5, n_rpm__focus_jog: 2,
        o_motor__axis: { x: 0, y: 1, z: 2 },
        a_o_motor: [{ n_position: 0 }, { n_position: 0 }, { n_position: 0 }],
        o_panel_visibility: {},
        // the direction each key turns its motor, as Setup stores it
        o_mapping__a: { s_dir: 'ccw' }, o_mapping__d: { s_dir: 'cw' }, o_mapping__w: { s_dir: 'cw' }, o_mapping__s: { s_dir: 'ccw' },
        o_mapping__q: { s_dir: 'cw' }, o_mapping__e: { s_dir: 'ccw' },
    });
    export function f_n_motor__axis(s_axis) { let n_motor = o_state.o_motor__axis[s_axis]; return Number.isInteger(n_motor) ? n_motor : null; }
    // what the microcontroller is told
    export const a_s_command = [];
    export function f_send_esp_run_continuous(n_motor, n_rpm, s_dir) { a_s_command.push('run ' + n_motor + ' ' + s_dir + ' ' + n_rpm); }
    export function f_send_esp_stop(n_motor) { a_s_command.push('stop ' + n_motor); }
    export function f_send_esp_stop_all() { a_s_command.push('stop all'); }
    export function f_set_mouse_jog() {}
    export function f_toggle_mouse_jog() {}
    export function f_save_setting__debounced() {}
`;

let s_test = `
    import { createApp, nextTick } from './lib/vue.esm-browser.js';
    import { o_component__actions } from './o_component__actions.js';
    import { o_component__jog } from './o_component__jog.js';
    import { o_component__motor_readout } from './o_component__motor_readout.js';
    import { o_actions } from './o_actions.js';
    import { o_state, a_s_command } from './index.js';
    let f_check = (b_ok, s_what) => { if(!b_ok) throw new Error(s_what); };
    // the action system looks at the keys every 16 ms as well
    let f_tick = async () => { await nextTick(); await new Promise(f_resolve => setTimeout(f_resolve, 40)); };
    let a_s_error = [];
    try {
        let f_o_instance = (o_component, s_selector) => {
            let o_app = createApp(o_component);
            o_app.config.warnHandler = s_message => a_s_error.push('warn: ' + s_message);
            o_app.config.errorHandler = o_error => a_s_error.push('error: ' + (o_error.stack || o_error));
            return o_app.mount(s_selector);
        };
        // the jog registers its actions first, as in the application; the action system then loads the stored keymap
        f_o_instance(o_component__jog, '#jog');
        let o_instance__actions = f_o_instance(o_component__actions, '#actions');
        f_o_instance(o_component__motor_readout, '#readout');
        await f_tick();
        let f_key = async (s_type, s_key, el = document.body, o_init = {}) => { el.dispatchEvent(new KeyboardEvent(s_type, { key: s_key, bubbles: true, cancelable: true, ...o_init })); await f_tick(); };
        let f_s_command = () => a_s_command.splice(0).join(', ');
        let f_s_cap = () => [...document.querySelectorAll('.motor-key')].map(el => el.textContent.trim() || '_').join('');
        // what a key does while it is held, and when it is released
        let f_a_s_command__key = async (s_key, el = document.body) => {
            await f_key('keydown', s_key, el);
            let s_command__down = f_s_command();
            await f_key('keyup', s_key, el);
            return [s_command__down, f_s_command()];
        };

        // every letter runs its motor in its direction while it is held, and stops it on release
        let o_a_s_command = { a: ['run 0 ccw 5', 'stop 0'], d: ['run 0 cw 5', 'stop 0'], w: ['run 1 cw 5', 'stop 1'], s: ['run 1 ccw 5', 'stop 1'], q: ['run 2 cw 2', 'stop 2'], e: ['run 2 ccw 2', 'stop 2'] };
        for(let s_key in o_a_s_command){
            let a_s_command__key = await f_a_s_command__key(s_key);
            f_check(a_s_command__key.join(' | ') === o_a_s_command[s_key].join(' | '), s_key + ': ' + a_s_command__key.join(' | '));
        }
        f_check(f_s_cap() === 'QWEASD', 'the caps show the letters: ' + f_s_cap());

        // the arrow keys do what the letters of X and Y do, and the caps show them
        for(let [s_key__arrow, s_key] of [['ArrowLeft', 'a'], ['ArrowRight', 'd'], ['ArrowUp', 'w'], ['ArrowDown', 's']]){
            let a_s_command__key = await f_a_s_command__key(s_key__arrow);
            f_check(a_s_command__key.join(' | ') === o_a_s_command[s_key].join(' | '), s_key__arrow + ': ' + a_s_command__key.join(' | '));
        }
        f_check(f_s_cap() === 'Q↑E←↓→', 'the caps show the arrows: ' + f_s_cap());
        // an arrow key does not scroll the page while it jogs
        let o_evt = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
        document.body.dispatchEvent(o_evt); await f_tick();
        f_check(o_evt.defaultPrevented, 'the arrow key is taken');
        await f_key('keyup', 'ArrowDown'); f_s_command();
        // letter and arrow of one direction together: the motor runs until both are released
        await f_key('keydown', 'd'); await f_key('keydown', 'ArrowRight'); await f_key('keyup', 'd');
        f_check(f_s_command() === 'run 0 cw 5', 'both keys of one direction run the motor once');
        await f_key('keyup', 'ArrowRight');
        f_check(f_s_command() === 'stop 0', 'the last of the two stops it');

        // an arrow key that an element uses itself moves no motor, and stays with the element
        let el_own = document.querySelector('#own');
        el_own.focus();
        o_evt = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
        el_own.dispatchEvent(o_evt); await f_tick();
        f_check(f_s_command() === '' && !o_evt.defaultPrevented, 'the arrow key of an element: ' + f_s_command());
        await f_key('keyup', 'ArrowUp', el_own);
        // a letter jogs there as everywhere
        let a_s_command__own = await f_a_s_command__key('w', el_own);
        f_check(a_s_command__own.join(' | ') === 'run 1 cw 5 | stop 1', 'a letter on that element: ' + a_s_command__own.join(' | '));
        // while a list is open the arrow keys walk through it, wherever the cursor is
        let el_list = document.createElement('div');
        el_list.setAttribute('data-key-arrow', 'page');
        document.body.append(el_list);
        f_check((await f_a_s_command__key('ArrowLeft')).join('') === '', 'an open list takes the arrow keys');
        el_list.remove();
        f_check((await f_a_s_command__key('ArrowLeft')).join(' | ') === 'run 0 ccw 5 | stop 0', 'the list is closed: the arrow key jogs again');
        // a key held when a list opens: its release still stops the motor
        await f_key('keydown', 'ArrowLeft'); f_s_command();
        document.body.append(el_list);
        await f_key('keyup', 'ArrowLeft');
        f_check(f_s_command() === 'stop 0', 'released while a list is open');
        el_list.remove();
        // typed into a field no key moves a motor
        let el_field = document.querySelector('#field');
        f_check((await f_a_s_command__key('ArrowLeft', el_field)).join('') + (await f_a_s_command__key('a', el_field)).join('') === '', 'typing moves nothing');
        // not connected, nothing is sent
        o_state.b_connected__esp = false;
        f_check((await f_a_s_command__key('ArrowUp')).join('') === '', 'not connected');
        o_state.b_connected__esp = true;

        // a keymap stored before the arrow keys jogged: it gains them and is stored as version 2
        let o_keymap = o_actions.f_export();
        f_check(o_keymap.version === 2, 'version of the keymap: ' + o_keymap.version);
        o_keymap.version = 1;
        for(let s_key of ['a', 'd', 'w', 's']) o_keymap.actions['motion.key.' + s_key].bindings.pop();
        localStorage.setItem('omm.keymap.default', JSON.stringify(o_keymap));
        o_instance__actions.f_profile(); await f_tick();
        f_check((await f_a_s_command__key('ArrowRight')).join(' | ') === 'run 0 cw 5 | stop 0', 'the stored keymap gained the arrow keys');
        let o_keymap__stored = JSON.parse(localStorage.getItem('omm.keymap.default'));
        f_check(o_keymap__stored.version === 2 && o_keymap__stored.actions['motion.key.d'].bindings.length === 2, 'stored as version 2: ' + JSON.stringify(o_keymap__stored.actions['motion.key.d']));
        // an arrow key that is taken away in a keymap of version 2 stays away
        o_keymap__stored.actions['motion.key.d'].bindings.pop();
        localStorage.setItem('omm.keymap.default', JSON.stringify(o_keymap__stored));
        o_instance__actions.f_profile(); await f_tick();
        f_check((await f_a_s_command__key('ArrowRight')).join('') === '' && (await f_a_s_command__key('d')).join(' | ') === 'run 0 cw 5 | stop 0', 'an arrow key taken away stays away');
        localStorage.removeItem('omm.keymap.default');

        f_check(!a_s_error.length, a_s_error.join(' | '));
        document.body.dataset.result = 'PASS';
    } catch (o_error) { document.body.dataset.result = 'FAIL'; document.body.textContent = o_error.stack + ' | ' + a_s_error.join(' | '); }
`;

Deno.test('W A S D and the arrow keys jog X and Y, Q and E the third motor; an arrow key an element uses itself moves no motor', async () => {
    let s_path__profile = await Deno.makeTempDir();
    let o_server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen() {} }, async o_request => {
        let s_path = new URL(o_request.url).pathname;
        if(s_path === '/') return new Response('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/index.css"><input id="field"><button id="own" data-key-arrow></button>'
            + '<div class="toolbar-group toolbar-group--motor" id="toolbar-motor"></div><div id="jog"></div><div id="actions"></div><div id="readout"></div><script type="module" src="/test.js"></script>',
            { headers: { 'content-type': 'text/html' } });
        if(s_path === '/index.js') return f_o_response__javascript(s_index);
        // the camera is not part of this
        if(s_path === '/o_capture.module.js') return f_o_response__javascript('export async function f_o_capture__frame() { return null; }');
        if(s_path === '/test.js') return f_o_response__javascript(s_test);
        try {
            return new Response(await Deno.readFile(new URL('../webserved_dir' + s_path, import.meta.url)),
                { headers: { 'content-type': s_path.endsWith('.css') ? 'text/css' : 'text/javascript' } });
        } catch { return new Response('', { status: 404 }); }
    });
    try {
        let o_result = await new Deno.Command('/usr/bin/google-chrome', { args: [
            '--headless', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--user-data-dir=' + s_path__profile,
            '--virtual-time-budget=30000', '--dump-dom', 'http://127.0.0.1:' + o_server.addr.port,
        ], stdout: 'piped', stderr: 'piped' }).output();
        let s_html = new TextDecoder().decode(o_result.stdout);
        assert.ok(s_html.includes('data-result="PASS"'), s_html.slice(-3000) + '\n' + new TextDecoder().decode(o_result.stderr).slice(-600));
    } finally {
        await o_server.shutdown();
        await Deno.remove(s_path__profile, { recursive: true }).catch(() => {});
    }
});
