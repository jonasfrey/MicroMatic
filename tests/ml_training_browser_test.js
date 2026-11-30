// The ML Training window and its part of the top bar in a real browser against
// a real data server: the smart selector on its own, login, microscope,
// objective and slide in the top bar, then the four tabs of the window.
//   Dataset     dataset, classes and their order, export with its size
//   Annotation  capture, the stored image in its frame, the question before an image is left
//               without a box, boxes drawn on the stored image with the mouse, the edit mode of
//               a box, the zoom of the image under the boxes, the pager, the list of images,
//               focus layers and the focus groups their images form
//   Training    the model that is going to be trained, the question below 20 images, the four
//               numbers of a running training, "train" as a progress bar, cancel, the curves of
//               a training epoch by epoch, "stop early"
//   Inference   the trained model, prediction on the live image and on a stored image
// and logout.
// Camera, motors and the local application server are replaced by a small
// index.js; the YOLO worker by test/fake_yolo_worker.py of MicroMatic_Server.
import assert from 'node:assert/strict';
import { f_s_date_time } from '../webserved_dir/smart_selector.module.js';
import { f_o_checkout__server, f_s_url__file } from '../micromatic_server.module.js';

// the data server and its test helpers come from the checkout of MicroMatic_Server (micromatic_server.module.js)
let o_checkout__server = f_o_checkout__server(decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, ''));
let { f_o_dataserver__start, f_o_request, f_o_login, f_o_form__image, f_a_n_byte__png, f_a_o_file__from_tar } = o_checkout__server.b_found ? await import(f_s_url__file(o_checkout__server.s_path + '/test/helper.js')) : {};
if(!o_checkout__server.b_found) console.warn(`ML Training window test ignored: no MicroMatic_Server in ${o_checkout__server.s_path} (or set MICROMATIC_S_PATH__SERVER)`);

let f_o_response__javascript = s_text => new Response(s_text, { headers: { 'content-type': 'text/javascript' } });

// how long an epoch of the fake training takes: twice as long as the window waits between two questions
// about a training (N_MS__JOB_INTERVAL of o_ml.module.js), so that it sees every epoch at least once
let N_SEC__EPOCH = 3;

let s_index = `
    import { reactive } from './lib/vue.esm-browser.js';
    import { f_b_command__refused } from './view_hold.module.js';
    export const o_saved = {};
    export const o_state = reactive({
        b_applied__setting: true,
        o_panel_visibility: { ml_training: false, scale: false, setup: false, slide_library: false },
        o_ml_config: { n_id__dataset: 0, n_id__model: 0, n_epoch: 50, b_early_stop: false, s_name__model_base: '', s_tab: 'dataset', n_cnt__focus_layer: 1, n_step__focus_layer: 20 },
        o_microscope_config: { a_o_microscope: [], a_o_objective: [], n_id__microscope: 0, n_id__objective: 0 },
        o_calibration: { n_um__per_px: 0, o_camera__scale: null },
        a_n_step__per_px: [0, 0, 0],
        o_motor__axis: { x: 0, y: 1, z: 2 },
        a_o_motor: [{ n_position: 722 }, { n_position: 1740 }, { n_position: 659 }],
        b_connected__esp: true,
        b_streaming__webcam: false,
        o_zoom__live: { n_scl: 1, n_x_nor__center: 0.5, n_y_nor__center: 0.5 },
        s_id__webcam_device: 'test',
        a_o_device__webcam: [{ deviceId: 'test', label: 'HY-500B (0ac8:3420)' }],
        o_camera: { n_time__exposure: 157, a_o_control: [{ s_name: 'gain', n_val: 20 }] },
        a_o_project: [],
        a_o_slide: [],
        n_id__project__current: 0,
        n_id__slide__current: 0,
        a_o_toast: [],
        a_o_setting: [],
        b_input_suspended: false,
    });
    export function f_save_setting__debounced(s_key, v_value) { o_saved[s_key] = JSON.parse(JSON.stringify(v_value)); }
    export function f_n_motor__axis(s_axis) { return o_state.o_motor__axis[s_axis]; }
    export function f_save_library_current() { o_saved.o_library__current = { n_id__project: o_state.n_id__project__current, n_id__slide: o_state.n_id__slide__current }; }
    // the database of the local application: what the slide library needs of it
    let n_id__row = 0;
    export async function f_send_wsmsg_with_response(o_wsmsg) {
        let [s_operation, s_name_table, o_row, o_change] = o_wsmsg.v_data;
        if(s_operation === 'create') return { v_result: { n_id: ++n_id__row, ...o_row } };
        if(s_operation === 'update') return { v_result: { ...o_row, ...o_change } };
        if(s_operation === 'delete') return { v_result: true };
        return { error: 'the test does not know: ' + s_operation + ' ' + s_name_table };
    }
    // the "microcontroller": a move takes o_esp.n_ms__move and ends where it was sent to, unless the motor
    // is locked (view_hold.module.js). stopped on the way the motor stands halfway, and the application
    // only learns where when the next status report arrives.
    export const o_esp = { n_ms__move: 10, a_s_command: [] };
    export const a_o_move = [];
    let a_f_handler = [];
    let o_move = null;
    let o_position__unreported = null;
    export function f_register_esp_handler(f_handler) {
        a_f_handler.push(f_handler);
        return () => { a_f_handler = a_f_handler.filter(f => f !== f_handler); };
    }
    let f_report = () => setTimeout(() => {
        if(o_position__unreported) o_state.a_o_motor[o_position__unreported.n_motor].n_position = o_position__unreported.n_position;
        o_position__unreported = null;
        let o_data = { type: 'status', a_o_motor: o_state.a_o_motor.map(o_motor => ({ b_running: false, n_position: o_motor.n_position })) };
        for(let f_handler of [...a_f_handler]) f_handler(o_data);
    }, 5);
    export function f_send_esp(o_msg) {
        if(f_b_command__refused(o_msg, o_state.o_motor__axis)) return;
        o_esp.a_s_command.push(o_msg.command);
        if(o_msg.command === 'stopAll' && o_move) o_move.f_stop();
        if(o_msg.command === 'stopAll' || o_msg.command === 'status') f_report();
    }
    export function f_send_esp_move_step(n_motor, n_step) {
        if(f_b_command__refused({ motor: n_motor, command: 'moveSteps' }, o_state.o_motor__axis)) return Promise.reject(new Error('This motor is locked while the focus layers are visited'));
        a_o_move.push({ n_motor, n_step });
        return new Promise(f_resolve => {
            let n_position = o_state.a_o_motor[n_motor].n_position;
            let n_id__timeout = setTimeout(() => { o_move = null; f_resolve(n_position + n_step); }, o_esp.n_ms__move);
            o_move = { n_motor, f_stop() {
                clearTimeout(n_id__timeout);
                o_move = null;
                o_position__unreported = { n_motor, n_position: n_position + Math.trunc(n_step / 2) };
                f_resolve(o_position__unreported.n_position);
            } };
        });
    }
    export function f_send_esp_stop(n_motor) {
        o_esp.a_s_command.push('stop');
        if(o_move && o_move.n_motor === n_motor) o_move.f_stop();
    }
`;

// the "camera": a 640 x 480 frame with two shapes, numbered so that every capture differs
let s_capture = `
    export let n_cnt__capture = 0;
    export async function f_o_capture__frame() {
        n_cnt__capture++;
        let el_canvas = document.createElement('canvas');
        el_canvas.width = 640; el_canvas.height = 480;
        let o_ctx = el_canvas.getContext('2d');
        o_ctx.fillStyle = '#d9d2c0'; o_ctx.fillRect(0, 0, 640, 480);
        o_ctx.fillStyle = '#6b4f2a'; o_ctx.beginPath(); o_ctx.ellipse(240, 180, 70, 40, 0.5, 0, 7); o_ctx.fill();
        o_ctx.fillStyle = '#8fa9c9'; o_ctx.beginPath(); o_ctx.arc(470, 330, 45, 0, 7); o_ctx.fill();
        o_ctx.fillStyle = '#000'; o_ctx.font = '20px sans-serif'; o_ctx.fillText('frame ' + n_cnt__capture, 12, 28);
        let o_blob = await new Promise(f_resolve => el_canvas.toBlob(f_resolve, 'image/png'));
        return { o_blob, n_scl_x: 640, n_scl_y: 480 };
    }
`;

let s_page = `<!doctype html><meta charset="utf-8"><title>ML Training test</title>
    <link rel="stylesheet" href="/index.css">
    <script type="importmap">{ "imports": { "vue": "./lib/vue.esm-browser.js" } }</script>
    <video id="webcamVideo"></video>
    <div class="toolbar"><div class="toolbar-row toolbar-row--primary"><div class="toolbar-group toolbar-group--hardware" id="toolbar-hardware"></div><div class="toolbar-group toolbar-group--ml" id="toolbar-ml"></div></div></div>
    <div id="app"></div>
    <div id="demo" style="position: fixed; left: 300px; top: 200px;"></div>
    <script type="module" src="/test.js"></script>`;

let s_test = `
    import { createApp, nextTick, reactive } from './lib/vue.esm-browser.js';
    import { o_component__ml_training } from './o_component__ml_training.js';
    import { o_component__zoom_live } from './o_component__zoom_live.js';
    import { o_component__smart_selector } from './o_component__smart_selector.js';
    import { o_component__hardware } from './o_component__hardware.js';
    import { f_install_control_catalog } from './control_catalog.module.js';
    import { f_install_tooltips } from './tooltips.module.js';
    import { o_state, o_saved, a_o_move, o_esp } from './index.js';
    import { o_ml, f_o_calibration__local } from './o_ml.module.js';
    import { f_o_identity__fetched, f_o_s_css__from_identity } from './visual_identity/visual_identity.module.js';
    // the colours and corners of the visual identity, as the loading screen sets them in the app (the fonts are left out)
    let o_s_css = f_o_s_css__from_identity(await f_o_identity__fetched());
    for(let s_name in o_s_css) document.documentElement.style.setProperty(s_name, o_s_css[s_name]);
    document.documentElement.style.setProperty('--topbar-h', '54px');
    let a_s_error = [];
    let o_app = createApp({ components: { ml: o_component__ml_training, zoom_live: o_component__zoom_live, hardware: o_component__hardware },
        template: '<ml /><zoom_live /><hardware />' });
    f_install_control_catalog(o_app, { components: { o_component__ml_training }, openPanel() {}, effects: [] });
    o_app.config.warnHandler = s_message => a_s_error.push('warn: ' + s_message);
    o_app.config.errorHandler = o_error => a_s_error.push('error: ' + (o_error.stack || o_error));
    window.addEventListener('unhandledrejection', o_evt => a_s_error.push('rejection: ' + (o_evt.reason?.stack || o_evt.reason)));
    // what a listener of the window or of the document throws does not pass through Vue
    window.addEventListener('error', o_evt => a_s_error.push('uncaught: ' + (o_evt.error?.stack || o_evt.message)));
    o_app.mount('#app');
    f_install_tooltips();
    // dialogs answer by themselves and are recorded
    let a_s_dialog = [];
    let f_b_confirm = s_message => { a_s_dialog.push(s_message); return true; };
    window.confirm = f_b_confirm;
    window.alert = s_message => { a_s_dialog.push(s_message); };
    window.prompt = (s_message, s_default) => { a_s_dialog.push(s_message); return window.s_answer__prompt ?? s_default; };
    let a_s_download = [];
    HTMLAnchorElement.prototype.click = function() { a_s_download.push(this.href); };

    // a smart selector on its own, over objects with a name and a number
    let o_demo = reactive({ a_o_object: [{ n_id: 1, s_name: 'value 1', n_number: 0.1 }, { n_id: 2, s_name: 'data value that is very very long', n_number: 0.5 }], n_id: 2 });
    let o_app__demo = null;
    let f_mount_demo = () => {
        o_app__demo = createApp({
            components: { smart_selector: o_component__smart_selector },
            data: () => ({ o_demo, a_o_field: [{ s_key: 's_name', s_label: 'name' }, { s_key: 'n_number', s_label: 'number', s_type: 'number', n_min: 0, n_max: 1, n_step: 0.1 }] }),
            methods: {
                f_select(o_object) { o_demo.n_id = o_object.n_id; },
                async f_b_create(o_value) {
                    if(o_value.s_name === 'refused') return false;
                    o_demo.a_o_object.push({ n_id: 10 + o_demo.a_o_object.length, ...o_value });
                    o_demo.n_id = o_demo.a_o_object.at(-1).n_id;
                    return true;
                },
                async f_b_update(o_object, o_value) { Object.assign(o_object, o_value); return true; },
                f_delete(o_object) {
                    o_demo.a_o_object = o_demo.a_o_object.filter(o => o.n_id !== o_object.n_id);
                    if(o_demo.n_id === o_object.n_id) o_demo.n_id = 0;
                },
                // only some rows have something to say below their value
                f_s_detail(o_object) { return o_object.n_number > 0.2 ? 'number ' + o_object.n_number : ''; },
            },
            template: '<smart_selector s_name__kind="thing" s_icon="tag" s_icon__option="tag" :a_o_object="o_demo.a_o_object" :n_id="o_demo.n_id" :a_o_field="a_o_field" :f_s_detail="f_s_detail" :f_select="f_select" :f_b_create="f_b_create" :f_b_update="f_b_update" :f_delete="f_delete" />',
        });
        o_app__demo.config.warnHandler = s_message => a_s_error.push('warn: ' + s_message);
        o_app__demo.config.errorHandler = o_error => a_s_error.push('error: ' + (o_error.stack || o_error));
        o_app__demo.mount('#demo');
    };

    let f_tick = async () => { await nextTick(); await new Promise(f_resolve => setTimeout(f_resolve, 30)); };
    let f_b_visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    let f_el = s_selector => [...document.querySelectorAll(s_selector)].find(f_b_visible);
    // the tab "Dataset" of the ML Training window is named like the button of the dataset selector: a tab is found by f_el_tab
    let f_el_button = s_label => [...document.querySelectorAll('button:not([role="tab"])')].find(el => f_b_visible(el) && (el.getAttribute('aria-label') || el.textContent.trim()) === s_label);
    let f_el_tab = s_label => [...document.querySelectorAll('.ml-dock [role="tab"]')].find(el => f_b_visible(el) && el.getAttribute('aria-label') === s_label);
    // the middle of an element on the screen. a real click there has to reach it: nothing may lie on it
    let f_o_point__el = (el, s_what) => {
        if(!el) throw new Error('Not visible: ' + s_what);
        let o_rect = el.getBoundingClientRect();
        let o_point = { n_x: o_rect.left + o_rect.width / 2, n_y: o_rect.top + o_rect.height / 2 };
        let el_hit = document.elementFromPoint(o_point.n_x, o_point.n_y);
        if(!el_hit || !el.contains(el_hit)) throw new Error('A click on ' + s_what + ' would hit ' + (el_hit ? el_hit.tagName + '.' + el_hit.className : 'nothing'));
        return o_point;
    };
    let f_s_capital = s_text => s_text.charAt(0).toUpperCase() + s_text.slice(1);
    let a_s_text__watched = [];
    let n_id__interval__text = 0;
    window.o_test = {
        o_state, o_ml, f_o_calibration__local, o_saved, o_demo, a_o_move, o_esp, a_s_error, a_s_dialog, a_s_download, f_tick, f_el, f_el_button, f_el_tab, f_mount_demo,
        f_unmount_demo() { o_app__demo.unmount(); },
        f_check() { if(a_s_error.length) throw new Error(a_s_error.join('\\n')); },
        async f_wait(f_b_done, s_what, n_ms = 8000) {
            let n_ts_ms__end = Date.now() + n_ms;
            while(Date.now() < n_ts_ms__end) { if(await f_b_done()) { await f_tick(); this.f_check(); return; } await new Promise(f_resolve => setTimeout(f_resolve, 25)); }
            this.f_check();
            throw new Error('Timed out waiting for: ' + s_what + ' (activity "' + o_ml.s_activity + '", error "' + o_ml.s_error + '")');
        },
        async f_click(s_label) {
            let el = f_el_button(s_label);
            if(!el) throw new Error('No visible button: ' + s_label);
            if(el.disabled) throw new Error('Button is disabled: ' + s_label + ' (' + (el.dataset.tooltip || '') + ')');
            el.click();
            await f_tick();
        },
        // the next question of confirm() gets this answer, the ones after it "yes" again
        f_answer_once(b_answer) {
            window.confirm = s_message => { window.confirm = f_b_confirm; a_s_dialog.push(s_message); return b_answer; };
        },
        async f_type(s_selector, s_value, s_key = '') {
            let el = f_el(s_selector);
            if(!el) throw new Error('No visible field: ' + s_selector);
            el.focus();
            el.value = s_value;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            if(s_key) { el.dispatchEvent(new KeyboardEvent('keydown', { key: s_key, bubbles: true })); el.dispatchEvent(new KeyboardEvent('keyup', { key: s_key, bubbles: true })); }
            el.blur();
            await f_tick();
        },
        // smart selector: its button opens the popup. a new object is typed into the row at the
        // top and added with "+"; "edit" in the row of the chosen object, another name, the check mark.
        // b_open: the popup stays open afterwards
        async f_create(s_kind, s_name, b_open = false) {
            await this.f_click(f_s_capital(s_kind));
            await this.f_type('.smart-selector-new input', s_name);
            await this.f_click('New ' + s_kind);
            if(!b_open) await this.f_close_popup();
        },
        async f_update(s_kind, s_name, b_open = false) {
            await this.f_click(f_s_capital(s_kind));
            let el = f_el('.smart-selector-option.active button[aria-label^="Edit "]');
            if(!el) throw new Error('No chosen ' + s_kind + ' to edit');
            el.click();
            await f_tick();
            await this.f_type('.smart-selector-option.editing input', s_name);
            f_el('.smart-selector-option.editing button[aria-label^="Update "]').click();
            await f_tick();
            if(!b_open) await this.f_close_popup();
        },
        async f_close_popup() {
            if(f_el('.smart-selector-popup')) await this.f_click('Close');
        },
        // the open list of a smart selector, row by row: the value, and what stands in front of it
        f_a_o_option() {
            return [...document.querySelectorAll('.smart-selector-popup .smart-selector-option')].map(el => ({
                s_name: el.querySelector('.smart-selector-option-value').textContent.trim(),
                b_active: el.classList.contains('active'),
                b_image: !!el.querySelector('img'),
            }));
        },
        async f_choose(s_name) {
            let el = [...document.querySelectorAll('.smart-selector-popup .smart-selector-option')].find(el => el.querySelector('.smart-selector-option-value')?.textContent.trim() === s_name);
            if(!el) throw new Error('Not in the list: ' + s_name);
            el.click();
            await f_tick();
        },
        // what the top bar shows, piece by piece: a field as [its text], a smart selector as {its value}
        f_s_bar() {
            return [...document.querySelectorAll('#toolbar-hardware .smart-selector, #toolbar-ml .ml-chip')].filter(f_b_visible).map(el => {
                if(el.classList.contains('smart-selector')) return '{' + el.querySelector('.smart-selector-value').textContent.trim() + '}';
                let el_input = el.querySelector('input');
                return el_input ? '[' + el_input.value + ']' : el.textContent.trim();
            }).join(' | ');
        },
        // a camera image of this size on the video element, as a started camera delivers it
        async f_show_camera(n_scl_x, n_scl_y) {
            let el_canvas = document.createElement('canvas');
            el_canvas.width = n_scl_x; el_canvas.height = n_scl_y;
            let o_ctx = el_canvas.getContext('2d');
            let el_video = document.querySelector('#webcamVideo');
            el_video.muted = true;
            el_video.srcObject = el_canvas.captureStream();
            el_video.play().catch(() => {});
            // frames only flow while the canvas is painted
            let n_cnt = 0;
            let n_id__interval = setInterval(() => { o_ctx.fillStyle = n_cnt++ % 2 ? '#888' : '#999'; o_ctx.fillRect(0, 0, n_scl_x, n_scl_y); }, 30);
            try { await this.f_wait(() => el_video.videoWidth === n_scl_x && el_video.videoHeight === n_scl_y, 'camera image ' + n_scl_x + ' x ' + n_scl_y); }
            finally { clearInterval(n_id__interval); }
        },
        async f_key(s_key, el = null) {
            if(!el) document.activeElement?.blur?.();
            (el || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: s_key, bubbles: true }));
            await f_tick();
        },
        // screen position of a point of the image on the stage, given normalised 0..1
        f_o_point(n_x, n_y) {
            let o_rect = document.querySelector('.ml-view').getBoundingClientRect();
            return { n_x: o_rect.left + n_x * o_rect.width, n_y: o_rect.top + n_y * o_rect.height };
        },
        // left, top, width, height of an element on the screen, rounded
        f_a_n_rect(s_selector) {
            let o_rect = document.querySelector(s_selector).getBoundingClientRect();
            return [o_rect.left, o_rect.top, o_rect.width, o_rect.height].map(n => Math.round(n));
        },
        // the same for the camera image inside the video element, which shows it with object-fit: contain
        f_a_n_rect__camera() {
            let el_video = document.querySelector('#webcamVideo');
            let o_rect = el_video.getBoundingClientRect();
            let n_scl = Math.min(o_rect.width / el_video.videoWidth, o_rect.height / el_video.videoHeight);
            return [o_rect.left + (o_rect.width - el_video.videoWidth * n_scl) / 2, o_rect.top + (o_rect.height - el_video.videoHeight * n_scl) / 2,
                el_video.videoWidth * n_scl, el_video.videoHeight * n_scl].map(n => Math.round(n));
        },
        // screen position of the middle of a button or of a tab, by its label, or of the first visible element of a selector
        f_o_point__button(s_label) {
            return f_o_point__el(f_el_button(s_label), 'the button "' + s_label + '"');
        },
        f_o_point__tab(s_label) {
            return f_o_point__el(f_el_tab(s_label), 'the tab "' + s_label + '"');
        },
        f_o_point__selector(s_selector) {
            return f_o_point__el(f_el(s_selector), s_selector);
        },
        // the boxes on the stage as their labels say it
        f_a_s_box() {
            return [...document.querySelectorAll('.ml-bbox-tag .ml-bbox-label')].map(el => el.textContent.trim());
        },
        // the tooltip as it is shown right now: [its heading, its text], null while there is none
        f_a_s_tooltip() {
            let el = document.querySelector('#omm-ui-tooltip');
            return el.hidden ? null : [el.querySelector('b')?.textContent ?? '', el.querySelector('span').textContent];
        },
        // the tabs of the window: [title, what stands below it, 'shown' for the one that is shown]
        f_a_a_s_tab() {
            return [...document.querySelectorAll('.ml-dock [role="tab"]')].map(el => [el.querySelector('.ml-tab-title').textContent.trim(), el.querySelector('.ml-tab-value')?.textContent.trim() ?? '',
                el.getAttribute('aria-selected') === 'true' && el.classList.contains('active') ? 'shown' : (el.getAttribute('aria-selected') === 'false' && !el.classList.contains('active') ? '' : 'contradictory')]);
        },
        // the head of the frame of a stored image, piece by piece; null without a frame
        f_o_head() {
            let el = f_el('.ml-viewer-head');
            let f_s_text = s_selector => el.querySelector(s_selector)?.textContent.trim() ?? '';
            return el && {
                s_name: f_s_text('.ml-viewer-name'), s_date: f_s_text('.ml-viewer-name + .cockpit-readout'), s_focus: f_s_text('.ml-viewer-focus'),
                s_status: f_s_text('.ml-viewer-status'), s_place: f_s_text('.ml-viewer-pager .cockpit-readout'),
                // the buttons of the pager that can be pressed
                a_s_pager: [...el.querySelectorAll('.ml-viewer-pager button')].filter(el => !el.disabled).map(el => el.getAttribute('aria-label')),
            };
        },
        // what an element says, change by change, from f_watch_text() until f_a_s_text__watched(); '' while it is not there
        f_watch_text(s_selector) {
            clearInterval(n_id__interval__text);
            a_s_text__watched = [];
            let f_sample = () => {
                let s_text = f_el(s_selector)?.textContent.trim() ?? '';
                if(a_s_text__watched.at(-1) !== s_text) a_s_text__watched.push(s_text);
            };
            f_sample();
            n_id__interval__text = setInterval(f_sample, 4);
        },
        f_a_s_text__watched() {
            clearInterval(n_id__interval__text);
            return a_s_text__watched;
        },
        // the list of images in the frame, tile by tile: the image, its number of boxes as the tile says it,
        // the boxes drawn on its thumbnail, and '*' for the image that is shown
        f_a_s_item() {
            return [...document.querySelectorAll('.ml-viewer-item')].map(el => el.dataset.id + ':' + el.querySelector('.ml-viewer-count').textContent.trim()
                + ':' + el.querySelectorAll('.ml-viewer-bbox rect').length + (el.classList.contains('active') ? '*' : ''));
        },
        // the tab Training as it shows a training, with the job it shows: both read at one moment, since the job
        // changes under the hands. a_a_s_metric: [label, value, trend, 'good' | 'bad' | ''] of each of the four numbers
        async f_o_training() {
            await nextTick();
            let el_train = f_el('.ml-train');
            return {
                o_job: JSON.parse(JSON.stringify(o_ml.o_job)),
                a_a_s_metric: [...document.querySelectorAll('.ml-metric')].map(el => {
                    let el_trend = el.querySelector('.ml-metric-trend');
                    return [el.querySelector('.cockpit-label').textContent.trim(), el.querySelector('.ml-metric-value').textContent.trim(), el_trend?.textContent.trim() ?? '',
                        el_trend ? ['good', 'bad'].filter(s => el_trend.classList.contains(s)).join(' ') : ''];
                }),
                s_label: el_train.getAttribute('aria-label'), s_role: el_train.getAttribute('role') ?? '', s_percent__aria: el_train.getAttribute('aria-valuenow') ?? '',
                s_percent: el_train.querySelector('.ml-train-percent')?.textContent.trim() ?? '', s_percent__style: el_train.style.getPropertyValue('--ml-progress'),
                s_status: f_el('.ml-dock .cockpit-footer > .cockpit-status')?.textContent.trim() ?? '',
            };
        },
        // the dashed lines that continue the edges of the box in edit mode: where they lie on the
        // screen, and whether each of them runs across the whole stage
        f_o_guide() {
            let o_stage = f_el('.ml-stage').getBoundingClientRect();
            let a_o_rect = [...document.querySelectorAll('.ml-guide line')].map(el => el.getBoundingClientRect());
            let a_o_rect__x = a_o_rect.filter(o => o.width < 1);
            let a_o_rect__y = a_o_rect.filter(o => o.height < 1);
            return {
                a_n_x: a_o_rect__x.map(o => o.left).sort((n_a, n_b) => n_a - n_b),
                a_n_y: a_o_rect__y.map(o => o.top).sort((n_a, n_b) => n_a - n_b),
                b_across: a_o_rect__x.every(o => o.top <= o_stage.top && o.bottom >= o_stage.bottom) && a_o_rect__y.every(o => o.left <= o_stage.left && o.right >= o_stage.right),
                s_dash: a_o_rect.length ? getComputedStyle(document.querySelector('.ml-guide line')).strokeDasharray : '',
            };
        },
        // ask the "microcontroller" for a move the way a jog, a scan or the map does
        async f_s_move(n_motor, n_step) {
            let o_index = await import('./index.js');
            try { await o_index.f_send_esp_move_step(n_motor, n_step, 5); return 'moved'; }
            catch (o_error) { return o_error.message; }
        },
    };
    document.body.setAttribute('data-ready', 'yes');
`;

Deno.test('ML Training window: from login to a trained model', { ignore: !o_checkout__server.b_found }, async () => {
    let o_server__static = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen() {} }, async o_request => {
        let s_path = new URL(o_request.url).pathname;
        if(s_path === '/') return new Response(s_page, { headers: { 'content-type': 'text/html' } });
        if(s_path === '/index.js') return f_o_response__javascript(s_index);
        if(s_path === '/o_capture.module.js') return f_o_response__javascript(s_capture);
        if(s_path === '/test.js') return f_o_response__javascript(s_test);
        try {
            return new Response(await Deno.readFile(new URL('../webserved_dir' + s_path, import.meta.url)),
                { headers: { 'content-type': s_path.endsWith('.css') ? 'text/css' : 'text/javascript' } });
        } catch { return new Response('', { status: 404 }); }
    });
    let s_url__page = 'http://127.0.0.1:' + o_server__static.addr.port;
    // the fake worker reports every detection library as installed, except this one: YOLOX-S has to be
    // installed before it is trained, which takes the fake worker 4 seconds. only the RF-DETR models
    // report a validation value. an epoch of a training takes N_SEC__EPOCH, so that the numbers of a
    // running training can be read. a training that may stop early waits one epoch for a better validation:
    // the fake worker has its best one in epoch 2 and ends after epoch 3.
    let o_server = await f_o_dataserver__start({ DATASERVER_A_S_ORIGIN__ALLOWED: s_url__page, FAKE_S_LIBRARY__MISSING: 'yolox', FAKE_N_SEC__INSTALL: '4', FAKE_N_SEC__EPOCH: String(N_SEC__EPOCH),
        DATASERVER_N_EPOCH__EARLY_STOP: '1' });
    let s_path__profile = await Deno.makeTempDir();
    let o_chrome, o_socket;
    try {
        o_chrome = new Deno.Command('/usr/bin/google-chrome', { args: [
            '--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--user-data-dir=' + s_path__profile,
            '--remote-debugging-port=0', 'about:blank',
        ], stdout: 'null', stderr: 'piped' }).spawn();
        let o_reader = o_chrome.stderr.getReader();
        let s_output = '', s_url__devtools;
        while(!s_url__devtools){
            let { value, done } = await o_reader.read();
            if(done) throw new Error('Chrome startup failed: ' + s_output);
            s_output += new TextDecoder().decode(value);
            s_url__devtools = s_output.match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
        }
        // drain Chrome diagnostics while the process runs
        (async () => { while(!(await o_reader.read()).done){} })();
        let a_o_page = await (await fetch(s_url__devtools.replace(/^ws:/, 'http:').replace(/\/devtools\/.*/, '/json/list'))).json();
        o_socket = new WebSocket(a_o_page.find(o => o.type === 'page').webSocketDebuggerUrl);
        await new Promise(f_resolve => o_socket.addEventListener('open', f_resolve, { once: true }));
        let n_id__message = 0;
        let o_pending = new Map();
        o_socket.addEventListener('message', o_evt => {
            let o_message = JSON.parse(o_evt.data);
            if(!o_pending.has(o_message.id)) return;
            let { f_resolve, f_reject } = o_pending.get(o_message.id);
            o_pending.delete(o_message.id);
            o_message.error ? f_reject(new Error(JSON.stringify(o_message.error))) : f_resolve(o_message.result);
        });
        let f_send = (s_method, o_param = {}) => new Promise((f_resolve, f_reject) => {
            let n_id = ++n_id__message;
            o_pending.set(n_id, { f_resolve, f_reject });
            o_socket.send(JSON.stringify({ id: n_id, method: s_method, params: o_param }));
        });
        // run an expression in the page; a thrown error fails the test with its message
        let f_v_page = async s_expression => {
            let o_result = await f_send('Runtime.evaluate', { expression: `(async () => { ${s_expression} })()`, awaitPromise: true, returnByValue: true });
            if(o_result.exceptionDetails) throw new Error(o_result.exceptionDetails.exception?.description || JSON.stringify(o_result.exceptionDetails));
            return o_result.result.value;
        };
        let f_screenshot = async s_name => {
            let o_shot = await f_send('Page.captureScreenshot', { format: 'png' });
            await Deno.writeFile('/tmp/omm-ml-' + s_name + '.png', Uint8Array.from(atob(o_shot.data), s => s.charCodeAt(0)));
        };
        // a real mouse drag between two positions on the screen
        let f_drag__screen = async (o_from, o_to) => {
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_from.n_x, y: o_from.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mousePressed', x: o_from.n_x, y: o_from.n_y, button: 'left', buttons: 1, clickCount: 1 });
            for(let n_it = 1; n_it <= 4; n_it++){
                await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 1,
                    x: o_from.n_x + (o_to.n_x - o_from.n_x) * n_it / 4, y: o_from.n_y + (o_to.n_y - o_from.n_y) * n_it / 4 });
            }
            await f_send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: o_to.n_x, y: o_to.n_y, button: 'left', clickCount: 1 });
            await f_v_page('await o_test.f_tick();');
        };
        // the wheel over a position on the screen; n_delta < 0 zooms in
        let f_wheel = async (o_point, n_delta) => {
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point.n_x, y: o_point.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: o_point.n_x, y: o_point.n_y, deltaX: 0, deltaY: n_delta });
            await f_v_page('await o_test.f_tick();');
        };
        // a drag with the middle button
        let f_drag__middle = async (o_from, o_to) => {
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_from.n_x, y: o_from.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mousePressed', x: o_from.n_x, y: o_from.n_y, button: 'middle', buttons: 4, clickCount: 1 });
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', buttons: 4, x: o_to.n_x, y: o_to.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: o_to.n_x, y: o_to.n_y, button: 'middle', clickCount: 1 });
            await f_v_page('await o_test.f_tick();');
        };
        // between two points of the image on the stage (normalised 0..1)
        let f_drag = async (n_x__from, n_y__from, n_x__to, n_y__to) => f_drag__screen(
            await f_v_page(`return o_test.f_o_point(${n_x__from}, ${n_y__from});`),
            await f_v_page(`return o_test.f_o_point(${n_x__to}, ${n_y__to});`));
        // a real mouse click on the middle of a button, of a tab, or of the first visible element of a selector.
        // the page refuses the click when something else lies there.
        let f_click__point = async o_point => {
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point.n_x, y: o_point.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mousePressed', x: o_point.n_x, y: o_point.n_y, button: 'left', buttons: 1, clickCount: 1 });
            await f_send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: o_point.n_x, y: o_point.n_y, button: 'left', clickCount: 1 });
            await f_v_page('await o_test.f_tick();');
        };
        let f_click__mouse = async s_label => f_click__point(await f_v_page(`return o_test.f_o_point__button(${JSON.stringify(s_label)});`));
        // what the tooltip says once the mouse has rested on a button for longer than its delay (tooltips.module.js)
        let f_a_s_tooltip__mouse = async s_label => {
            let o_point = await f_v_page(`return o_test.f_o_point__button(${JSON.stringify(s_label)});`);
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point.n_x - 3, y: o_point.n_y });
            await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point.n_x, y: o_point.n_y });
            await new Promise(f_resolve => setTimeout(f_resolve, 500));
            return await f_v_page(`return o_test.f_a_s_tooltip();`);
        };
        // no error message since the last look; the messages are read away
        let f_check_toast = async s_what => assert.deepEqual(await f_v_page(`return [o_test.o_state.a_o_toast.splice(0).filter(o => o.s_type === 'error').map(o => o.s_message), o_test.o_ml.s_error];`), [[], ''], s_what);
        let f_click__tab = async s_label => f_click__point(await f_v_page(`return o_test.f_o_point__tab(${JSON.stringify(s_label)});`));
        let f_click__selector = async s_selector => f_click__point(await f_v_page(`return o_test.f_o_point__selector(${JSON.stringify(s_selector)});`));
        let f_wait_saved = () => f_v_page(`await o_test.f_wait(() => o_test.o_ml.s_status__save === 'saved', 'boxes saved');`);
        let f_open_page = async () => {
            await f_send('Page.navigate', { url: s_url__page });
            for(let n_it = 0; n_it < 100; n_it++){
                await new Promise(f_resolve => setTimeout(f_resolve, 100));
                let o_result = await f_send('Runtime.evaluate', { expression: 'document.body?.getAttribute("data-ready")' });
                if(o_result.result.value === 'yes') return;
            }
            throw new Error('The test page did not load');
        };
        let f_near = (n_actual, n_expected, s_what) => assert.ok(Math.abs(n_actual - n_expected) < 0.01, `${s_what}: ${n_actual} is not near ${n_expected}`);

        await f_send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
        // a headless page has no focus, and without it no field would ever report focus or blur
        await f_send('Emulation.setFocusEmulationEnabled', { enabled: true });
        await f_send('Page.navigate', { url: s_url__page });
        await new Promise(f_resolve => setTimeout(f_resolve, 300));
        await f_send('Runtime.evaluate', { expression: `localStorage.setItem('omm.dataserver.s_url', ${JSON.stringify(o_server.s_url)})` });
        await f_open_page();

        // ── the smart selector on its own: objects with a name and a number ──
        await f_v_page(`o_test.f_mount_demo(); await o_test.f_tick();`);
        let f_s_demo = () => f_v_page(`return o_test.f_el('#demo .smart-selector-value').textContent.trim();`);
        // one button with the pictogram and the value; a long value shows its beginning and its ending
        assert.equal(await f_s_demo(), 'data value…long');
        assert.deepEqual(await f_v_page(`return [document.querySelectorAll('#demo button').length, !!document.querySelector('#demo .smart-selector-open svg')];`), [1, true]);
        // the popup says in its title line what it is for, and has a button that closes it
        let f_a_v_title = () => f_v_page(`let el = o_test.f_el('.smart-selector-popup .smart-selector-title');
            let o_title = el?.getBoundingClientRect(); let o_popup = o_test.f_el('.smart-selector-popup')?.getBoundingClientRect();
            return el ? [el.querySelector('span').textContent, !!el.querySelector('svg'), [o_title.top - o_popup.top, o_title.left - o_popup.left, o_popup.right - o_title.right]] : null;`);
        await f_v_page(`await o_test.f_click('Thing');`);
        assert.deepEqual(await f_a_v_title(), ['Thing list', true, [1, 1, 1]]);
        // below it the row of a new object. with more than one field "+" opens them, also before a name is typed
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-new input'); let o_new = el.closest('.smart-selector-new').getBoundingClientRect();
            let o_title = o_test.f_el('.smart-selector-title').getBoundingClientRect();
            return [el.placeholder, o_test.f_el_button('New thing').disabled, o_new.top === o_title.bottom];`), ['new thing', false, true]);
        // then every value in full, with its pictogram, edit and delete
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option();`), [
            { s_name: 'data value that is very very long', b_active: true, b_image: false },
            { s_name: 'value 1', b_active: false, b_image: false },
        ]);
        assert.deepEqual(await f_v_page(`return [document.querySelectorAll('.smart-selector-option-icon svg').length,
            [...document.querySelectorAll('.smart-selector-option')].map(el => [...el.querySelectorAll('button')].map(el => el.getAttribute('aria-label').split(' ')[0]).join(' '))];`),
            [2, ['Edit Delete', 'Edit Delete']]);
        // a row may say more below its value
        assert.deepEqual(await f_v_page(`return [...document.querySelectorAll('.smart-selector-option')].map(el => el.querySelector('.smart-selector-option-detail')?.textContent.trim() ?? null);`), ['number 0.5', null]);
        // a click on a row chooses the object and closes the popup
        await f_v_page(`await o_test.f_choose('value 1');`);
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.smart-selector-popup'), document.activeElement === o_test.f_el_button('Thing')];`), [false, true]);
        assert.equal(await f_s_demo(), 'value 1');
        await f_v_page(`await o_test.f_click('Thing'); await o_test.f_click('Close');`);
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.smart-selector-popup'), document.activeElement === o_test.f_el_button('Thing')];`), [false, true]);
        // edit: an object of more than one field shows its fields in the popup; "update" changes it and goes back to the list
        await f_v_page(`await o_test.f_click('Thing'); await o_test.f_click('Edit thing value 1');`);
        assert.deepEqual(await f_a_v_title(), ['Edit thing', true, [1, 1, 1]]);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-form');
            return [el.querySelector('input[type="text"]').value, el.querySelector('input[type="range"]').value, el.querySelector('.cockpit-readout').textContent, document.activeElement === el.querySelector('input[type="text"]')];`),
            ['value 1', '0.1', '0.1', true]);
        await f_v_page(`let el = o_test.f_el('.smart-selector-form input[type="range"]'); el.value = '0.7'; el.dispatchEvent(new Event('input', { bubbles: true })); await o_test.f_tick();`);
        assert.equal(await f_v_page(`return o_test.f_el('.smart-selector-form .cockpit-readout').textContent;`), '0.7');
        await f_v_page(`await o_test.f_type('.smart-selector-form input[type="text"]', 'value one'); await o_test.f_click('update');`);
        assert.deepEqual(await f_v_page(`return [o_test.o_demo.a_o_object[0].s_name, o_test.o_demo.a_o_object[0].n_number, !!o_test.f_el('.smart-selector-form'), !!o_test.f_el('.smart-selector-popup')];`),
            ['value one', 0.7, false, true]);
        // Escape leaves the fields without a change
        await f_v_page(`await o_test.f_click('Edit thing value one'); await o_test.f_key('Escape');`);
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.smart-selector-form'), o_test.f_a_o_option().length];`), [false, 2]);
        // create: the name of the row at the top goes into the fields. a refused value keeps them open
        await f_v_page(`await o_test.f_type('.smart-selector-new input', 'refused'); await o_test.f_click('New thing');`);
        assert.deepEqual(await f_a_v_title(), ['New thing', true, [1, 1, 1]]);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-form');
            return [el.querySelector('input[type="text"]').value, el.querySelector('input[type="range"]').value, o_test.f_el_button('create').disabled];`), ['refused', '0', false]);
        await f_v_page(`await o_test.f_click('create');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.smart-selector-form') && o_test.o_demo.a_o_object.length === 2;`), true);
        await f_v_page(`await o_test.f_type('.smart-selector-form input[type="text"]', '   ');`);
        assert.equal(await f_v_page(`return o_test.f_el_button('create').disabled;`), true);
        await f_v_page(`await o_test.f_type('.smart-selector-form input[type="text"]', '  third  '); await o_test.f_click('create');`);
        assert.deepEqual(await f_v_page(`return [o_test.o_demo.a_o_object.length, o_test.o_demo.a_o_object[2].s_name, o_test.o_demo.a_o_object[2].n_number, !!o_test.f_el('.smart-selector-form'), o_test.f_a_o_option().length];`),
            [3, 'third', 0, false, 3]);
        assert.equal(await f_s_demo(), 'third');
        // delete in the list: the list stays open
        await f_v_page(`await o_test.f_click('Delete thing third');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option().map(o => o.s_name);`), ['data value that is very very long', 'value one']);
        assert.equal(await f_s_demo(), 'no thing');
        await f_screenshot('0-smart-selector');
        await f_v_page(`await o_test.f_key('Escape'); o_test.f_unmount_demo(); await o_test.f_tick(); o_test.f_check();`);

        // ── the start without a session: the login screen; nothing docked, microscope, objective and slide in the top bar all the same ──
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.b_probed && o_test.f_el('.login'), 'login screen');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.ml-dock') || document.body.classList.contains('ml-docked');`), false);
        assert.equal(await f_v_page(`return o_test.f_s_bar();`), '{no microscope} | {no objective} | {no slide}');
        // the password is filled in; "Login" waits for the username and the EULA
        assert.deepEqual(await f_v_page(`return [o_test.f_el('.login input[type="password"]').value, o_test.f_el_button('Login').disabled, o_test.f_el('.login-version').textContent.startsWith('Alpha')];`),
            ['test1234', true, true]);
        assert.match(await f_v_page(`return o_test.f_el('.login-submit-wrap').dataset.tooltip;`), /Enter your username\.\nAccept the EULA\./);
        // "EULA" opens the agreement beside the login, × closes it
        await f_v_page(`await o_test.f_click('EULA');`);
        assert.equal(await f_v_page(`return o_test.f_el('.login-eula-panel h2').textContent;`), 'End User License Agreement');
        await f_screenshot('0-login-eula');
        await f_v_page(`await o_test.f_click('Close the EULA');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.login-eula-panel');`), false);
        // "skip": the app without the ML features; the window offers the login screen again
        await f_v_page(`await o_test.f_click('skip'); o_test.o_state.o_panel_visibility.ml_training = true;
            await o_test.f_wait(() => o_test.f_el_button('Login screen'), 'login button in the window');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.login') || !!o_test.f_el('.ml-dock .ml-dataset');`), false);
        await f_v_page(`await o_test.f_click('Login screen'); await o_test.f_wait(() => o_test.f_el('.login'), 'login screen again');
            o_test.o_state.o_panel_visibility.ml_training = false; await o_test.f_tick();`);

        // ── a wrong password is refused with an error message, the screen stays; the right one logs in, the window still closed ──
        await f_v_page(`o_test.o_state.a_o_toast.length = 0;
            await o_test.f_type('.login input[type="text"]', 'Jonas'); await o_test.f_type('.login input[type="password"]', 'wrong');
            o_test.f_el('#login-eula-accept').click(); await o_test.f_tick(); await o_test.f_click('Login');
            await o_test.f_wait(() => o_test.o_state.a_o_toast.length && o_test.o_ml.s_activity === '', 'refused');`);
        assert.deepEqual(await f_v_page(`return [o_test.o_state.a_o_toast.map(o => o.s_type + ': ' + o.s_message), !!o_test.f_el('.login'), !!o_test.f_el('.login-note')];`),
            [['error: Login failed. Unknown username or wrong password.'], true, false]);
        await f_v_page(`await o_test.f_type('.login input[type="password"]', 'test1234'); await o_test.f_click('Login');
            await o_test.f_wait(() => o_test.o_ml.o_person && !o_test.f_el('.login'), 'logged in');`);
        assert.equal(await f_v_page(`return o_test.f_s_bar();`), '{no microscope} | {no objective} | {no slide}');
        assert.deepEqual(await f_v_page(`return [o_test.f_el('.ml-account').dataset.tooltip, !!o_test.f_el_button('Log out'), !!o_test.f_el('.ml-dock')];`), ['privat1\njonas', true, false]);

        // what the data server holds, asked with a session of its own
        let { s_token } = await f_o_login(o_server, 'jonas');
        let f_a_o_image = async () => (await f_o_request(o_server, 'GET', '/api/dataset/1/image', { s_token })).v_body.a_o_image;

        // ── open: docked, the image keeps clear of top bar and dock ──
        await f_v_page(`o_test.o_state.o_panel_visibility.ml_training = true; await o_test.f_wait(() => o_test.f_el_tab('Dataset'), 'dock');`);
        let o_layout = await f_v_page(`
            let o_dock = o_test.f_el('.ml-dock').getBoundingClientRect();
            let o_video = document.querySelector('#webcamVideo').getBoundingClientRect();
            return { n_x__dock: o_dock.left, n_y__dock: o_dock.top, n_scl_y__dock: o_dock.height, n_scl_x__video: o_video.width, n_y__video: o_video.top, n_scl_y__video: o_video.height, n_x__video: o_video.left };`);
        assert.equal(o_layout.n_x__dock, 1600 - 304);
        assert.equal(o_layout.n_y__dock, 54);
        assert.equal(o_layout.n_scl_y__dock, 900 - 54);
        assert.deepEqual([o_layout.n_x__video, o_layout.n_y__video, o_layout.n_scl_x__video, o_layout.n_scl_y__video], [0, 54, 1600 - 304, 900 - 54]);

        // ── four tabs, one for each step of the work: the one that is shown is marked ──
        let f_a_a_s_tab = () => f_v_page(`return o_test.f_a_a_s_tab();`);
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', '', 'shown'], ['Annotation', '', ''], ['Training', '', ''], ['Inference', '', '']]);
        // they share the width of the window in one row below its head, and every title fits into its tab
        assert.deepEqual(await f_v_page(`let a_el = [...document.querySelectorAll('.ml-dock [role="tab"]')]; let a_o_rect = a_el.map(el => el.getBoundingClientRect());
            let o_dock = o_test.f_el('.ml-dock').getBoundingClientRect(); let o_head = o_test.f_el('.ml-dock-header').getBoundingClientRect();
            return [o_test.f_el('.ml-tab-list').getAttribute('role'), a_o_rect.map(o => Math.round(o.width)), a_o_rect.every(o => o.top === o_head.bottom && o.height === a_o_rect[0].height),
                Math.round(a_o_rect[0].left - o_dock.left), Math.round(o_dock.right - a_o_rect[3].right),
                a_el.filter(el => el.querySelector('.ml-tab-title').getBoundingClientRect().right > el.getBoundingClientRect().right - 1).map(el => el.getAttribute('aria-label'))];`),
            ['tablist', [76, 76, 76, 76], true, 1, 0, []]);
        // without a dataset the tabs Annotation and Training have nothing to work on and say so. switching is remembered.
        // (a computer with little room on its disk has a warning above it: that one is not meant here)
        let f_a_v_body = s_label => f_v_page(`let a_el = [...document.querySelectorAll('.ml-dock-body > :not(.warning)')];
            return [a_el.map(el => el.textContent.trim()).join(' | '), a_el[0]?.dataset.tooltip ?? '', !!o_test.f_el_button(${JSON.stringify(s_label)}), o_test.o_saved.o_ml_config.s_tab];`);
        await f_click__tab('Annotation');
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', '', ''], ['Annotation', '', 'shown'], ['Training', '', ''], ['Inference', '', '']]);
        assert.deepEqual(await f_a_v_body('capture'), ['no dataset', 'No dataset\nSelect or create a dataset in the tab Dataset.', false, 'annotation']);
        await f_click__tab('Training');
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', '', ''], ['Annotation', '', ''], ['Training', '', 'shown'], ['Inference', '', '']]);
        assert.deepEqual(await f_a_v_body('train'), ['no dataset', 'No dataset\nSelect or create a dataset in the tab Dataset.', false, 'training']);
        // a trained model is applied without a dataset; there is none yet
        await f_click__tab('Inference');
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', '', ''], ['Annotation', '', ''], ['Training', '', ''], ['Inference', '', 'shown']]);
        assert.deepEqual(await f_v_page(`return [o_test.f_el('.ml-model .smart-selector-value').textContent.trim(), o_test.f_el_button('detect objects').disabled, o_test.o_saved.o_ml_config.s_tab];`),
            ['no model', true, 'inference']);
        // a tab the settings name and the window does not have: the first one is shown
        await f_v_page(`o_test.o_state.o_ml_config.s_tab = 'images'; await o_test.f_tick();`);
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', '', 'shown'], ['Annotation', '', ''], ['Training', '', ''], ['Inference', '', '']]);
        await f_click__tab('Dataset');
        assert.equal(await f_v_page(`return o_test.o_saved.o_ml_config.s_tab;`), 'dataset');

        // ── tab Dataset: the dataset in a smart selector; the tab says below its title which one is chosen ──
        let f_s_dataset = () => f_v_page(`return o_test.f_el('.ml-dataset .smart-selector-value').textContent.trim();`);
        assert.equal(await f_s_dataset(), 'no dataset');
        // without a dataset there are no classes and there is nothing to export
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.ml-class-list'), !!o_test.f_el_button('export')];`), [false, false]);
        await f_v_page(`await o_test.f_create('dataset', 'Ceratium');
            await o_test.f_wait(() => o_test.o_ml.a_o_dataset.length === 1 && o_test.f_el('[aria-label="New class name"]'), 'dataset created');`);
        assert.equal(await f_s_dataset(), 'Ceratium');
        assert.deepEqual((await f_a_a_s_tab())[0], ['Dataset', 'Ceratium', 'shown']);
        await f_v_page(`await o_test.f_update('dataset', 'Ceratium Test'); await o_test.f_wait(() => o_test.o_ml.a_o_dataset[0].s_name === 'Ceratium Test' && o_test.o_ml.s_activity === '', 'dataset renamed');`);
        assert.equal(await f_s_dataset(), 'Ceratium Test');
        assert.deepEqual([(await f_a_a_s_tab())[0], await f_v_page(`return o_test.f_el_tab('Dataset').dataset.tooltip;`)],
            [['Dataset', 'Ceratium Test', 'shown'], 'Dataset\nThe dataset, its classes and its export.\nChosen: Ceratium Test']);
        // the name stays inside its tab
        assert.deepEqual(await f_v_page(`let o_tab = o_test.f_el_tab('Dataset').getBoundingClientRect(); let o_value = o_test.f_el('.ml-tab-value').getBoundingClientRect();
            return [o_value.left >= o_tab.left, o_value.right <= o_tab.right, o_value.bottom <= o_tab.bottom];`), [true, true, true]);
        // the popups of the dock hang below the selector and stay inside the window
        await f_v_page(`await o_test.f_click('Dataset');`);
        assert.deepEqual(await f_v_page(`let o_list = o_test.f_el('.smart-selector-popup').getBoundingClientRect(); let o_selector = o_test.f_el('.ml-dataset').getBoundingClientRect();
            return [o_list.top === o_selector.bottom + 4, o_list.right <= 1600, o_list.width];`), [true, true, 300]);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option();`), [{ s_name: 'Ceratium Test', b_active: true, b_image: false }]);
        await f_v_page(`await o_test.f_key('Escape');`);

        // ── "export" says how large the download is going to be: what the data server says right now ──
        // how the window writes a number of bytes
        let f_s_byte = n_byte => {
            let n_mb = n_byte / (1024 * 1024);
            return n_mb >= 1024 ? (n_mb / 1024).toFixed(1) + ' GB' : (n_mb >= 10 ? Math.round(n_mb) : n_mb.toFixed(1)) + ' MB';
        };
        // the size the window knows is the one of the data server; in the tab Dataset the button says it
        let f_check_export = async (n_cnt__image, s_what) => {
            let o_export = (await f_o_request(o_server, 'GET', '/api/dataset/1/export', { s_token })).v_body;
            assert.equal(o_export.n_cnt__image, n_cnt__image, s_what);
            await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_export?.n_byte === ${o_export.n_byte} && o_test.o_ml.o_export.n_cnt__image === ${n_cnt__image},
                ${JSON.stringify('size of the export, ' + s_what + ': ' + o_export.n_byte + ' bytes')} + ', the window has ' + JSON.stringify(o_test.o_ml.o_export));`);
            let a_s_button = await f_v_page(`let el = o_test.f_el_button('export'); return el ? [el.textContent.trim(), el.dataset.tooltip] : null;`);
            if(a_s_button) assert.deepEqual(a_s_button, [`export (${f_s_byte(o_export.n_byte)})`,
                `Export\nDownload the images of the dataset with their boxes in YOLO format (tar): ${n_cnt__image} ${n_cnt__image === 1 ? 'image' : 'images'}.`], s_what);
            return o_export;
        };
        await f_check_export(0, 'a new dataset');
        // the format of the export is chosen next to "export": YOLO, the one there is. "export" does not fill the width
        // of the window, as "capture" does at the same place of the tab Annotation: the two were taken for each other.
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-dock select[aria-label="Export format"]');
            let o_format = el.getBoundingClientRect(), o_export = o_test.f_el_button('export').getBoundingClientRect(), o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect();
            return [el.value, [...el.options].map(el => el.textContent.trim()), o_format.top === o_export.top && o_format.height === o_export.height,
                o_format.right < o_export.left, o_export.width < o_body.width * 0.75];`), ['yolo', ['YOLO'], true, true, true]);

        // ── classes ──
        for(let s_name of ['ceratium', 'Luftblase']){
            await f_v_page(`await o_test.f_type('[aria-label="New class name"]', ${JSON.stringify(s_name)}, 'Enter');
                await o_test.f_wait(() => o_test.o_ml.a_o_class.some(o => o.s_name === ${JSON.stringify(s_name)}), 'class created');`);
        }
        let f_a_s_class = () => f_v_page(`return [...document.querySelectorAll('.ml-class:not(.ml-class--new)')].map(el => el.querySelector('.ml-class-key').textContent.trim() + ' ' + el.querySelector('.ml-class-name').value);`);
        assert.deepEqual(await f_a_s_class(), ['1 ceratium', '2 Luftblase']);
        // every class says at the right of its name how many boxes it has in the dataset: none yet
        let f_a_s_count = () => f_v_page(`return [...document.querySelectorAll('.ml-class:not(.ml-class--new) .ml-class-count')].map(el => el.textContent.trim());`);
        assert.deepEqual(await f_a_s_count(), ['0', '0']);
        // the same name again is refused and nothing is added
        await f_v_page(`await o_test.f_type('[aria-label="New class name"]', 'CERATIUM', 'Enter'); await o_test.f_wait(() => o_test.o_ml.s_error.includes('exists already'), 'name refused');
            o_test.o_state.a_o_toast.length = 0; await o_test.f_type('[aria-label="New class name"]', '');`);
        assert.equal(await f_v_page(`return o_test.o_ml.a_o_class.length;`), 2);
        // leaving the field creates the class as well: a typed name is not lost without Enter
        let f_leave_class_field = s_name => f_v_page(`let el = o_test.f_el('[aria-label="New class name"]'); el.focus(); el.value = ${JSON.stringify(s_name)};
            el.dispatchEvent(new Event('input', { bubbles: true })); await o_test.f_tick(); el.dispatchEvent(new FocusEvent('blur')); await o_test.f_tick();`);
        await f_leave_class_field('rotifer');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_class.length === 3 && o_test.o_ml.s_activity === '', 'class created by leaving the field');`);
        assert.deepEqual(await f_a_s_class(), ['1 ceratium', '2 Luftblase', '3 rotifer']);
        assert.deepEqual(await f_v_page(`return [o_test.f_el('[aria-label="New class name"]').value, o_test.o_ml.a_o_class.find(o => o.n_id === o_test.o_ml.n_id__class__active).s_name];`), ['', 'rotifer']);
        let f_a_s_class__server = async () => (await f_o_request(o_server, 'GET', '/api/dataset/1', { s_token })).v_body.a_o_class.map(o => o.s_name);
        assert.deepEqual(await f_a_s_class__server(), ['ceratium', 'Luftblase', 'rotifer']);
        // a refused name stays in the field and is said once: leaving the field again does not ask for it again
        await f_leave_class_field('Rotifer');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.s_error.includes('exists already') && o_test.o_ml.s_activity === '', 'name refused on leaving');`);
        let n_cnt__toast = await f_v_page(`return o_test.o_state.a_o_toast.length;`);
        await f_v_page(`let el = o_test.f_el('[aria-label="New class name"]'); el.dispatchEvent(new FocusEvent('blur')); await o_test.f_tick(); await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`return [o_test.f_el('[aria-label="New class name"]').value, o_test.o_state.a_o_toast.length, o_test.o_ml.a_o_class.length];`), ['Rotifer', n_cnt__toast, 3]);
        await f_v_page(`o_test.o_state.a_o_toast.length = 0; await o_test.f_type('[aria-label="New class name"]', '');`);
        // a class is deleted only after a question, also one that no box uses; "no" keeps it
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.f_answer_once(false); await o_test.f_click('Delete class rotifer'); await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`return [o_test.a_s_dialog, o_test.o_ml.a_o_class.length, o_test.o_ml.s_activity];`), [['Delete the class "rotifer"?'], 3, '']);
        await f_v_page(`o_test.a_s_dialog.length = 0; await o_test.f_click('Delete class rotifer'); await o_test.f_wait(() => o_test.o_ml.a_o_class.length === 2 && o_test.o_ml.s_activity === '', 'unused class deleted');`);
        assert.deepEqual(await f_v_page(`return o_test.a_s_dialog;`), ['Delete the class "rotifer"?']);
        assert.deepEqual(await f_a_s_class(), ['1 ceratium', '2 Luftblase']);
        // key 1 makes the first class the active one
        await f_v_page(`await o_test.f_key('1');`);
        assert.equal(await f_v_page(`return document.querySelector('.ml-class.active .ml-class-name').value;`), 'ceratium');

        // ── the order of the classes: arrow keys on the handle, or dragging it. the keys 1-9 follow ──
        await f_v_page(`let el = o_test.f_el_button('Change order of class Luftblase'); el.focus(); await o_test.f_key('ArrowUp', el);
            await o_test.f_wait(() => o_test.o_ml.a_o_class[0].s_name === 'Luftblase' && o_test.o_ml.s_activity === '', 'class moved up');`);
        assert.deepEqual(await f_a_s_class(), ['1 Luftblase', '2 ceratium']);
        assert.deepEqual(await f_a_s_class__server(), ['Luftblase', 'ceratium']);
        assert.equal(await f_v_page(`return document.activeElement === o_test.f_el_button('Change order of class Luftblase');`), true);
        // the first class cannot go further up
        await f_v_page(`let el = o_test.f_el_button('Change order of class Luftblase'); await o_test.f_key('ArrowUp', el); await o_test.f_tick();`);
        assert.deepEqual(await f_a_s_class(), ['1 Luftblase', '2 ceratium']);
        // dragged down with the mouse, below the other class
        await f_drag__screen(
            await f_v_page(`return o_test.f_o_point__button('Change order of class Luftblase');`),
            await f_v_page(`return o_test.f_o_point__button('Change order of class ceratium');`));
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_class[0].s_name === 'ceratium' && o_test.o_ml.s_activity === '', 'class dragged down');`);
        assert.deepEqual(await f_a_s_class(), ['1 ceratium', '2 Luftblase']);
        assert.deepEqual(await f_a_s_class__server(), ['ceratium', 'Luftblase']);
        // dragging is no click: the active class stays
        assert.equal(await f_v_page(`return document.querySelector('.ml-class.active .ml-class-name').value;`), 'ceratium');
        // the classes are part of an export: its size follows them
        await f_check_export(0, 'two classes');
        await f_screenshot('1-tab-dataset');

        // ── tab Annotation: the image captured last with the number of images, the classes, the focus layers and "capture" ──
        await f_click__tab('Annotation');
        assert.deepEqual(await f_a_a_s_tab(), [['Dataset', 'Ceratium Test', ''], ['Annotation', '', 'shown'], ['Training', '', ''], ['Inference', '', '']]);
        // no image yet: the card has nothing to show and nothing to open
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('Images');
            return [el.disabled, !!el.querySelector('.ml-thumbnail img'), !!el.querySelector('.ml-thumbnail svg'), el.querySelector('.ml-image-count').textContent.trim()];`), [true, false, true, 'images0/0']);
        // the classes are here too, the same ones: a click on a row chooses the class of the next box
        assert.deepEqual(await f_a_s_class(), ['1 ceratium', '2 Luftblase']);
        await f_click__selector('.ml-class[data-id="2"] .ml-class-key');
        assert.deepEqual(await f_v_page(`return [document.querySelector('.ml-class.active .ml-class-name').value, o_test.o_ml.a_o_class.find(o => o.n_id === o_test.o_ml.n_id__class__active).s_name];`), ['Luftblase', 'Luftblase']);
        await f_v_page(`await o_test.f_key('1');`);
        assert.equal(await f_v_page(`return document.querySelector('.ml-class.active .ml-class-name').value;`), 'ceratium');
        // one focus layer, 20 steps: with one layer there is nothing to preview
        assert.deepEqual(await f_v_page(`return [o_test.f_el('#ml-focus-count').value, o_test.f_el('#ml-focus-step').value, o_test.f_el_button('preview').disabled, o_test.f_el_button('preview').dataset.tooltip];`),
            ['1', '20', true, 'Preview\nWith one layer the image is taken where the focus is.']);

        // ── capture is refused until camera, slide, microscope and objective are known ──
        assert.equal(await f_v_page(`return o_test.f_el_button('capture').disabled;`), true);
        let s_tooltip = await f_v_page(`return o_test.f_el_button('capture').dataset.tooltip;`);
        for(let s_reason of ['Select a camera', 'Choose the slide in the top bar', 'Choose the microscope in the top bar', 'Choose the objective in the top bar']){
            assert.ok(s_tooltip.includes(s_reason), 'tooltip names: ' + s_reason);
        }
        // a button that cannot be pressed still says why, once the mouse rests on it
        assert.deepEqual(await f_a_s_tooltip__mouse('capture'), ['Capture', s_tooltip.split('\n').slice(1).join('\n')]);
        // µm per px and px per step are nice to have, not needed: no reason against a capture, and the top bar does not show them
        assert.doesNotMatch(s_tooltip, /calibrat/i);
        assert.equal(await f_v_page(`return o_test.f_s_bar();`), '{no microscope} | {no objective} | {no slide}');
        assert.equal(await f_v_page(`return [...document.querySelectorAll('.toolbar button')].some(el => /µm|px per step/.test(el.getAttribute('aria-label') || ''));`), false);
        // nothing lies on the live image: no stage for boxes, no frame of a stored image
        assert.equal(await f_v_page(`return !!o_test.f_el('.ml-stage') || !!o_test.f_el('.ml-viewer') || document.body.classList.contains('ml-viewing');`), false);
        await f_screenshot('1-blocked');

        // ── slide in the top bar: the first slide gets a project of the slide library ──
        let f_o_library = () => f_v_page(`return { a_s_project: o_test.o_state.a_o_project.map(o => o.s_name), a_s_slide: o_test.o_state.a_o_slide.map(o => o.s_name),
            s_slide: o_test.o_state.a_o_slide.find(o => o.n_id === o_test.o_state.n_id__slide__current)?.s_name || '', s_value: o_test.f_el('.ml-slide .smart-selector-value').textContent.trim() };`);
        // without a slide the button warns; the popup opens all the same, with the cursor in the row of a new slide
        assert.deepEqual(await f_v_page(`return [o_test.f_el_button('Slide').disabled, o_test.f_el('.ml-slide').classList.contains('warning')];`), [false, true]);
        await f_v_page(`await o_test.f_click('Slide');`);
        // a slide is only a name: without one "+" cannot add it
        assert.deepEqual(await f_v_page(`return [o_test.f_a_o_option().length, document.activeElement === o_test.f_el('.smart-selector-new input'), o_test.f_el_button('New slide').disabled];`), [0, true, true]);
        await f_v_page(`await o_test.f_key('Escape');`);
        await f_v_page(`await o_test.f_create('slide', 'ceratum1'); await o_test.f_wait(() => o_test.o_state.n_id__slide__current > 0 && o_test.o_ml.s_activity === '', 'slide created');`);
        assert.deepEqual(await f_o_library(), { a_s_project: ['default'], a_s_slide: ['ceratum1'], s_slide: 'ceratum1', s_value: 'ceratum1' });
        assert.deepEqual(await f_v_page(`return [o_test.o_saved.o_library__current.n_id__project, o_test.o_saved.o_library__current.n_id__slide];`),
            await f_v_page(`return [o_test.o_state.a_o_project[0].n_id, o_test.o_state.a_o_slide[0].n_id];`));
        // edit renames it
        await f_v_page(`await o_test.f_update('slide', 'ceratium1'); await o_test.f_wait(() => o_test.o_state.a_o_slide[0].s_name === 'ceratium1' && o_test.o_ml.s_activity === '', 'slide renamed');`);
        assert.deepEqual(await f_o_library(), { a_s_project: ['default'], a_s_slide: ['ceratium1'], s_slide: 'ceratium1', s_value: 'ceratium1' });
        // edit makes the name a field in its row and the pencil a check mark. an empty name cannot be sent;
        // Escape keeps the old name, a second Escape closes the popup
        await f_v_page(`await o_test.f_click('Slide'); await o_test.f_click('Edit slide ceratium1');`);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-option.editing input'); return [el.value, document.activeElement === el, !!o_test.f_el_button('Update slide ceratium1'), !!o_test.f_el_button('Edit slide ceratium1')];`),
            ['ceratium1', true, true, false]);
        await f_v_page(`await o_test.f_type('.smart-selector-option.editing input', '   ');`);
        assert.equal(await f_v_page(`return o_test.f_el_button('Update slide ceratium1').disabled;`), true);
        await f_v_page(`await o_test.f_key('Escape');`);
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.smart-selector-option.editing'), !!o_test.f_el('.smart-selector-popup'), o_test.o_state.a_o_slide[0].s_name];`), [false, true, 'ceratium1']);
        await f_v_page(`await o_test.f_key('Escape');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.smart-selector-popup');`), false);
        // "+" creates a second slide and puts it on the stage
        await f_v_page(`await o_test.f_create('slide', 'ceratium2'); await o_test.f_wait(() => o_test.o_state.a_o_slide.length === 2 && o_test.o_ml.s_activity === '', 'second slide');`);
        assert.deepEqual(await f_o_library(), { a_s_project: ['default'], a_s_slide: ['ceratium1', 'ceratium2'], s_slide: 'ceratium2', s_value: 'ceratium2' });
        // a name that exists is not created twice: that slide is chosen
        await f_v_page(`await o_test.f_create('slide', 'CERATIUM1');
            await o_test.f_wait(() => o_test.o_state.n_id__slide__current === o_test.o_state.a_o_slide[0].n_id && o_test.o_ml.s_activity === '', 'existing slide chosen');`);
        assert.deepEqual(await f_o_library(), { a_s_project: ['default'], a_s_slide: ['ceratium1', 'ceratium2'], s_slide: 'ceratium1', s_value: 'ceratium1' });
        // renaming to the name of another slide is refused: the field stays open for another name
        await f_v_page(`await o_test.f_update('slide', 'ceratium2', true); await o_test.f_wait(() => o_test.o_ml.s_error.includes('exists already') && o_test.o_ml.s_activity === '', 'rename refused');
            o_test.o_state.a_o_toast.length = 0;`);
        assert.equal(await f_v_page(`return o_test.f_el('.smart-selector-option.editing input')?.value;`), 'ceratium2');
        await f_v_page(`await o_test.f_key('Escape'); await o_test.f_key('Escape');`);
        assert.deepEqual(await f_o_library(), { a_s_project: ['default'], a_s_slide: ['ceratium1', 'ceratium2'], s_slide: 'ceratium1', s_value: 'ceratium1' });
        // the list switches between the slides
        await f_v_page(`await o_test.f_click('Slide');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option();`), [
            { s_name: 'ceratium1', b_active: true, b_image: false },
            { s_name: 'ceratium2', b_active: false, b_image: false },
        ]);
        // it hangs below the selector and is at most 700 px high
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-popup'); let o_list = el.getBoundingClientRect(); let o_selector = o_test.f_el('.ml-slide').getBoundingClientRect();
            return [o_list.top === o_selector.bottom + 4, o_list.left === o_selector.left, el.style.maxHeight];`), [true, true, '700px']);
        await f_v_page(`await o_test.f_choose('ceratium2');`);
        assert.equal((await f_o_library()).s_value, 'ceratium2');
        assert.equal(await f_v_page(`return !!o_test.f_el('.smart-selector-popup');`), false);
        // a press anywhere else closes the list, and so does Escape
        await f_v_page(`await o_test.f_click('Slide'); document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await o_test.f_tick();`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.smart-selector-popup');`), false);
        await f_v_page(`await o_test.f_click('Slide'); await o_test.f_key('Escape');`);
        assert.equal(await f_v_page(`return !!o_test.f_el('.smart-selector-popup');`), false);
        // a long name shows its beginning and its ending in the bar, and all of it in the list
        await f_v_page(`await o_test.f_create('slide', 'A very very very long name, why');
            await o_test.f_wait(() => o_test.o_state.a_o_slide.length === 3 && o_test.o_ml.s_activity === '', 'third slide');`);
        assert.equal((await f_o_library()).s_value, 'A very ver…, why');
        assert.match(await f_v_page(`return o_test.f_el('.ml-slide').dataset.tooltip;`), /^Slide · A very very very long name, why\n/);
        await f_v_page(`await o_test.f_click('Slide');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option().map(o => o.s_name);`), ['A very very very long name, why', 'ceratium1', 'ceratium2']);
        // delete in the list, after the question
        await f_v_page(`o_test.a_s_dialog.length = 0; await o_test.f_click('Delete slide ceratium2'); await o_test.f_wait(() => o_test.o_state.a_o_slide.length === 2 && o_test.o_ml.s_activity === '', 'slide deleted');`);
        assert.match(await f_v_page(`return o_test.a_s_dialog[0];`), /Delete the slide "ceratium2"/);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option().map(o => o.s_name);`), ['A very very very long name, why', 'ceratium1']);
        await f_v_page(`await o_test.f_choose('ceratium1');`);
        assert.equal((await f_o_library()).s_value, 'ceratium1');

        // ── microscope and objective in the top bar: an objective belongs to one microscope ──
        // without a microscope there is no objective to choose
        assert.deepEqual(await f_v_page(`return [o_test.f_el_button('Objective').disabled, o_test.f_el('.hardware-objective').dataset.tooltip.includes('Choose the microscope first')];`), [true, true]);
        await f_v_page(`await o_test.f_create('microscope', 'Bresser Erudit'); await o_test.f_create('objective', '10x'); await o_test.f_create('objective', '40x');`);
        assert.equal(await f_v_page(`return o_test.f_s_bar();`), '{Bresser Erudit} | {40x} | {ceratium1}');
        // another microscope has objectives of its own: none is chosen with it
        await f_v_page(`await o_test.f_create('microscope', 'Olympus CX23');`);
        assert.equal(await f_v_page(`return o_test.f_s_bar();`), '{Olympus CX23} | {no objective} | {ceratium1}');
        await f_v_page(`await o_test.f_click('Objective');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option();`), []);
        await f_v_page(`await o_test.f_close_popup(); await o_test.f_create('objective', '4x');`);
        // a name that exists is not created twice, also in other letters: that microscope is chosen
        await f_v_page(`await o_test.f_create('microscope', 'bresser erudit');`);
        assert.deepEqual(await f_v_page(`return [o_test.f_s_bar(), o_test.o_state.o_microscope_config.a_o_microscope.length];`), ['{Bresser Erudit} | {no objective} | {ceratium1}', 2]);
        await f_v_page(`await o_test.f_click('Objective');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option().map(o => o.s_name);`), ['10x', '40x']);
        await f_v_page(`await o_test.f_choose('10x');`);
        // renaming to a name the list has already is refused with an error message, the field stays open
        await f_v_page(`o_test.o_state.a_o_toast.length = 0; await o_test.f_update('microscope', 'olympus cx23', true);`);
        assert.deepEqual(await f_v_page(`return [o_test.o_state.a_o_toast.map(o => o.s_type + ': ' + o.s_message), o_test.f_el('.smart-selector-option.editing input')?.value];`),
            [['error: Renaming the microscope failed. A microscope with this name exists already. Choose it from the list.'], 'olympus cx23']);
        await f_v_page(`o_test.o_state.a_o_toast.length = 0; await o_test.f_key('Escape'); await o_test.f_key('Escape');`);
        // a microscope goes with its objectives, after the question
        await f_v_page(`o_test.a_s_dialog.length = 0; await o_test.f_click('Microscope'); await o_test.f_click('Delete microscope Olympus CX23'); await o_test.f_key('Escape');`);
        assert.deepEqual(await f_v_page(`let o_config = o_test.o_state.o_microscope_config;
            return [o_test.a_s_dialog, o_config.a_o_microscope.map(o => o.s_name), o_config.a_o_objective.map(o => o.s_name), o_test.f_s_bar()];`),
            [['Delete the microscope "Olympus CX23" and its objective? Images taken with it stay in their datasets.'], ['Bresser Erudit'], ['10x', '40x'], '{Bresser Erudit} | {10x} | {ceratium1}']);
        // the settings of the workstation keep both lists and what is chosen
        assert.deepEqual(await f_v_page(`return o_test.o_saved.o_microscope_config;`), {
            a_o_microscope: [{ n_id: 1, s_name: 'Bresser Erudit' }],
            a_o_objective: [{ n_id: 1, n_o_microscope_n_id: 1, s_name: '10x' }, { n_id: 2, n_o_microscope_n_id: 1, s_name: '40x' }],
            n_id__microscope: 1,
            n_id__objective: 1,
        });
        await f_screenshot('1-microscope');

        // ── µm per px and px per step: stored with an image as far as they are measured, not shown in the top bar ──
        await f_v_page(`
            o_test.o_state.b_streaming__webcam = true;
            o_test.o_state.o_calibration.n_um__per_px = 0.52;
            o_test.o_state.a_n_step__per_px = [0.4, 0.5, 0];`);
        let f_a_n_calibration = () => f_v_page(`let o = o_test.f_o_calibration__local(); return [o.n_um_per_px, o.n_px_per_step_x, o.n_px_per_step_y];`);
        assert.deepEqual(await f_a_n_calibration(), [0.52, 2.5, 2]);

        // ── µm per px belongs to the camera image it was measured on ──
        // after a reload the camera has started but its image has no size yet: the stored scale is used all the same
        await f_v_page(`o_test.o_state.o_calibration.o_camera__scale = { n_width: 640, n_height: 480, n_width__sensor: 640, n_height__sensor: 480, o_hardware_crop: null }; await o_test.f_tick();`);
        assert.deepEqual(await f_a_n_calibration(), [0.52, 2.5, 2]);
        // the image arrives in the calibrated size
        await f_v_page(`await o_test.f_show_camera(640, 480);`);
        assert.deepEqual(await f_a_n_calibration(), [0.52, 2.5, 2]);
        assert.equal(await f_v_page(`return o_test.f_el_button('capture').disabled;`), false);
        // an image of another size: the scale is not used. an image can be taken all the same, it is stored without the scale.
        await f_v_page(`await o_test.f_show_camera(320, 240);`);
        assert.deepEqual(await f_a_n_calibration(), [0, 2.5, 2]);
        assert.equal(await f_v_page(`return o_test.f_el_button('capture').disabled;`), false);
        assert.doesNotMatch(await f_v_page(`return o_test.f_el_button('capture').dataset.tooltip;`), /calibrat/i);
        // the calibrated size again
        await f_v_page(`await o_test.f_show_camera(640, 480);`);
        assert.deepEqual(await f_a_n_calibration(), [0.52, 2.5, 2]);
        assert.equal(await f_v_page(`return o_test.f_el_button('capture').disabled;`), false);
        assert.deepEqual(await f_v_page(`return o_test.o_saved.o_ml_config;`),
            { n_id__dataset: 1, n_id__model: 0, n_epoch: 50, b_early_stop: false, s_name__model_base: 'rfdetr_nano', s_tab: 'annotation', n_cnt__focus_layer: 1, n_step__focus_layer: 20 });

        // ── the live image is only looked at: nothing is drawn on it, and X and Y move at any time ──
        assert.equal(await f_v_page(`return !!o_test.f_el('.ml-stage') || !!o_test.f_el('.ml-viewer');`), false);
        // a drag on the live image draws no box
        await f_drag__screen({ n_x: 400, n_y: 300 }, { n_x: 700, n_y: 500 });
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_bbox.length, !!document.querySelector('.ml-bbox, .ml-bbox-draft, .ml-crosshair')];`), [0, false]);
        // no axis is locked, and nobody is asked before the field of view is left
        assert.deepEqual(await f_v_page(`return [await o_test.f_s_move(0, 100), await o_test.f_s_move(1, -50), await o_test.f_s_move(2, 5), !!o_test.f_el('.ml-ask'), o_test.a_o_move.splice(0)];`),
            ['moved', 'moved', 'moved', false, [{ n_motor: 0, n_step: 100 }, { n_motor: 1, n_step: -50 }, { n_motor: 2, n_step: 5 }]]);
        await f_screenshot('2-tab-annotation-live');

        // ── "capture" stores the camera image as it is, and it counts at once: there is no "done" to set ──
        await f_click__mouse('capture');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 1 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'the stored image opens');`);
        let a_o_image = await f_a_o_image();
        assert.equal(a_o_image.length, 1);
        assert.deepEqual(
            [a_o_image[0].n_scl_x, a_o_image[0].n_scl_y, a_o_image[0].s_camera, a_o_image[0].n_iso, a_o_image[0].n_ms__exposure, a_o_image[0].b_done, a_o_image[0].a_o_bbox.length, a_o_image[0].n_o_focus_group_n_id],
            [640, 480, 'HY-500B (0ac8:3420)', 20, 15.7, true, 0, null]);
        assert.deepEqual([a_o_image[0].n_steps_x_rel, a_o_image[0].n_steps_y_rel, a_o_image[0].n_steps_z_rel], [722, 1740, 659]);
        let o_microscope = (await f_o_request(o_server, 'GET', '/api/microscope', { s_token })).v_body.a_o_microscope[0];
        assert.equal(o_microscope.s_name, 'Bresser Erudit');
        assert.deepEqual(o_microscope.a_o_calibration.map(o => [o.n_id, o.s_name, o.n_px_per_step_x, o.n_px_per_step_y, o.n_um_per_px]),
            [[a_o_image[0].n_o_calibration_n_id, '10x', 2.5, 2, 0.52]]);
        let a_o_slide = (await f_o_request(o_server, 'GET', '/api/slide', { s_token })).v_body.a_o_slide;
        assert.deepEqual(a_o_slide.map(o => [o.n_id, o.s_name]), [[a_o_image[0].n_o_slide_n_id, 'ceratium1']]);
        assert.equal((await f_o_request(o_server, 'GET', '/api/dataset/1/image/1/thumbnail.jpg', { s_token })).n_status, 200);

        // ── the stored image opens by itself, in a frame of its own that lies on the darkened live image ──
        let f_a_n_rect = s_selector => f_v_page(`return o_test.f_a_n_rect(${JSON.stringify(s_selector)});`);
        let f_a_v_stage = () => f_v_page(`return [o_test.o_ml.b_still, o_test.o_ml.o_image?.n_id ?? 0, !!o_test.f_el('.ml-viewer'), !!o_test.f_el('.ml-stage'), document.body.classList.contains('ml-viewing')];`);
        assert.deepEqual(await f_a_v_stage(), [true, 1, true, true, true]);
        // the live image keeps its place (0, 54, 1296 x 846) and shows around the frame, with a gap of 18 px on every side
        assert.deepEqual([await f_a_n_rect('#webcamVideo'), await f_a_n_rect('.ml-viewer-backdrop'), await f_a_n_rect('.ml-viewer')], [[0, 54, 1296, 846], [0, 54, 1296, 846], [18, 72, 1260, 810]]);
        assert.match(await f_v_page(`return getComputedStyle(o_test.f_el('.ml-viewer-backdrop')).backgroundColor;`), /^rgba\(0, 0, 0, 0\.6/);
        // inside the frame: the head at the top, the list of all images at the right, and the image in what they leave
        assert.deepEqual([await f_a_n_rect('.ml-viewer-head'), await f_a_n_rect('.ml-viewer-strip'), await f_a_n_rect('.ml-stage')], [[19, 73, 1258, 38], [1145, 111, 132, 770], [19, 111, 1126, 770]]);
        assert.deepEqual(await f_v_page(`return ['', '--live'].map(s => !!o_test.f_el('.ml-stage' + s));`), [true, false]);
        // the image is 640 x 480: it fills the height of the stage, and the boxes are placed on it, not on the bars beside it
        assert.deepEqual([await f_a_n_rect('.ml-view'), await f_a_n_rect('.ml-still')], [[69, 111, 1027, 770], [69, 111, 1027, 770]]);
        // the head says which image this is: its name as in an export, when it was taken, its boxes, its place among the images
        let f_o_head = () => f_v_page(`return o_test.f_o_head();`);
        assert.deepEqual(await f_o_head(), { s_name: '1.png', s_date: f_s_date_time(a_o_image[0].n_ts_ms__created), s_focus: '', s_status: '0 boxes', s_place: '1/1', a_s_pager: [] });
        assert.match((await f_o_head()).s_date, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
        // what stands in the head stands side by side, inside the head
        let f_b_head__in_row = () => f_v_page(`let o_head = o_test.f_el('.ml-viewer-head').getBoundingClientRect();
            let a_o_rect = [...o_test.f_el('.ml-viewer-head').children].map(el => el.getBoundingClientRect()).filter(o => o.width > 0);
            return a_o_rect.every((o, n_idx) => o.left >= o_head.left && o.right <= o_head.right && o.top >= o_head.top && o.bottom <= o_head.bottom && (n_idx === 0 || o.left >= a_o_rect[n_idx - 1].right));`);
        assert.equal(await f_b_head__in_row(), true);
        // the list marks the image that is shown; the card of the window shows it as the image captured last
        let f_a_s_item = () => f_v_page(`return o_test.f_a_s_item();`);
        await f_v_page(`await o_test.f_wait(() => o_test.f_el('.ml-viewer-item img') && o_test.f_el('.ml-thumbnail img'), 'thumbnails');`);
        assert.deepEqual(await f_a_s_item(), ['1:0:0*']);
        let f_s_card = () => f_v_page(`return o_test.f_el_button('Images').querySelector('.ml-image-count').textContent.trim();`);
        assert.equal(await f_s_card(), 'images1/1');
        // while it is shown no image is taken, and the button says why
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('capture'); return [el.disabled, el.dataset.tooltip];`),
            [true, 'Capture\nA stored image is shown. Click "done" first: an image is taken from the live image.']);
        // gone with the boxes on the live image: "live", the focus points set one by one, the window "Images"
        assert.deepEqual(await f_v_page(`return ['live', 'Focus points', 'Close images'].filter(s => o_test.f_el_button(s)).concat(['.ml-library', '.ml-focus', '.ml-image-action'].filter(s => document.querySelector(s)));`), []);
        // the frame is left with "done" and its check mark, the last thing in its head, and no longer with ×:
        // it says that the boxes are saved
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('done'); let el_head = o_test.f_el('.ml-viewer-head');
            return [el.textContent.trim(), !!el.querySelector('.ui-icon'), el.dataset.tooltip, el_head.lastElementChild === el, !!el_head.querySelector('.panel-close')];`),
            ['done', true, 'Done · draft\nThe boxes of this image are saved. Back to the live image.', true, false]);
        await f_screenshot('3-viewer');

        // ── whoever leaves a freshly captured image without a box is asked whether that is meant ──
        let f_a_v_ask = () => f_v_page(`let el = o_test.f_el('.ml-ask');
            return el ? [el.querySelector('p').textContent.trim(), el.getAttribute('role'), document.activeElement.getAttribute('aria-label'), [...el.querySelectorAll('button')].map(el => el.textContent.trim())] : null;`);
        let a_v_ask = ['Do you really want this image without annotations?', 'alertdialog', 'annotate', ['annotate', 'keep']];
        await f_click__mouse('done');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_screenshot('3-question');
        // "annotate" goes back to the image
        await f_click__mouse('annotate');
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage()], [null, [true, 1, true, true, true]]);
        // the image was not left: the next try asks again. Escape answers "annotate", and so does a press beside the question
        await f_click__mouse('done');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_v_page(`await o_test.f_key('Escape', document.activeElement);`);
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage()], [null, [true, 1, true, true, true]]);
        await f_click__mouse('done');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_click__point({ n_x: 30, n_y: 880 });
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage()], [null, [true, 1, true, true, true]]);
        // "keep": the image stays in the dataset without a box, an example without objects. "done" then does what it says: the live image is back
        await f_click__mouse('done');
        await f_click__mouse('keep');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'live image again');`);
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage(), await f_v_page(`return !!o_test.f_el('.ml-viewer-backdrop');`)], [null, [false, 0, false, false, false], false]);
        assert.deepEqual((await f_a_o_image()).map(o => [o.n_id, o.b_done, o.a_o_bbox.length]), [[1, true, 0]]);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('capture'); return [el.disabled, el.dataset.tooltip];`),
            [false, 'Capture\nStore the camera image in the dataset. It opens then, to draw its boxes.']);
        // asked once for a capture: opened again from the card of the window and closed again, nobody is asked
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 1 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'the image captured last opens');`);
        await f_click__mouse('done');
        assert.equal(await f_a_v_ask(), null);
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed without a question');`);

        // ── the pager and the list of images leave an image too ──
        await f_v_page(`await o_test.f_click('capture'); await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 2 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'second image');`);
        a_o_image = await f_a_o_image();
        assert.deepEqual(await f_o_head(), { s_name: '2.png', s_date: f_s_date_time(a_o_image[1].n_ts_ms__created), s_focus: '', s_status: '0 boxes', s_place: '2/2', a_s_pager: ['Previous image'] });
        assert.deepEqual([await f_a_s_item(), await f_s_card()], [['1:0:0', '2:0:0*'], 'images2/2']);
        await f_click__mouse('Previous image');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_click__mouse('annotate');
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage()], [null, [true, 2, true, true, true]]);
        // "keep" goes on to where the click wanted to go: the other image opens
        await f_click__mouse('Open image 1');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_click__mouse('keep');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 1 && o_test.o_ml.s_activity === '', 'image 1 from the list');`);
        assert.deepEqual([await f_a_v_ask(), await f_o_head(), await f_a_s_item()],
            [null, { s_name: '1.png', s_date: f_s_date_time(a_o_image[0].n_ts_ms__created), s_focus: '', s_status: '0 boxes', s_place: '1/2', a_s_pager: ['Next image'] }, ['1:0:0*', '2:0:0']]);
        // an older image without a box is left without a question, and so is the second one, now that it was asked about
        await f_click__mouse('Next image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 2 && o_test.o_ml.s_activity === '', 'next image');`);
        assert.deepEqual([await f_a_v_ask(), (await f_o_head()).s_place, (await f_o_head()).a_s_pager, await f_a_s_item()], [null, '2/2', ['Previous image'], ['1:0:0', '2:0:0*']]);
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 1 && o_test.o_ml.s_activity === '', 'previous image');`);
        assert.deepEqual([await f_a_v_ask(), (await f_o_head()).s_place, (await f_o_head()).a_s_pager], [null, '1/2', ['Next image']]);
        // every image is the stored one, not the one before it: the fake camera numbers its frames
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-still'); await el.decode(); return [el.naturalWidth, el.naturalHeight];`), [640, 480]);
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);

        // ── boxes are drawn on the stored image: two dashed lines follow the cursor, with the class the next box gets ──
        await f_v_page(`await o_test.f_click('capture'); await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 3 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'third image');`);
        let o_point__hover = await f_v_page(`return o_test.f_o_point(0.7, 0.2);`);
        await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point__hover.n_x, y: o_point__hover.n_y });
        await f_v_page(`await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-cursor-label'); let a_el = [...document.querySelectorAll('.ml-crosshair line')];
            return [a_el.length, Math.round(a_el[1].x1.baseVal.value), Math.round(a_el[0].y1.baseVal.value), el.textContent.trim(), getComputedStyle(el).color, getComputedStyle(a_el[0]).stroke];`),
            [2, 448, 96, '1ceratium', 'rgb(230, 25, 75)', 'rgb(230, 25, 75)']);

        // ── draw a box with the mouse: it is saved by itself, and the head says so ──
        let f_o_image__server = async n_id => (await f_a_o_image()).find(o => o.n_id === n_id);
        // the boxes of an image as [class, centre x, centre y, width, height], rounded to what the mouse can hit
        let f_a_a_n_bbox = a_o_bbox => a_o_bbox.map(o => [o.n_o_class_n_id, ...[o.n_trn_x_center_nor, o.n_trn_y_center_nor, o.n_scl_x_nor, o.n_scl_y_nor].map(n => Math.round(n * 200) / 200)]);
        let f_a_a_n_bbox__stage = async () => f_a_a_n_bbox(await f_v_page(`return o_test.o_ml.a_o_bbox.map(o => ({ ...o }));`));
        await f_v_page(`o_test.f_watch_text('.ml-viewer-status');`);
        await f_drag(0.25, 0.25, 0.5, 0.5);
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_bbox.length, o_test.o_ml.n_idx__bbox__selected, o_test.f_a_s_box()];`), [1, -1, ['1ceratium']]);
        // the class counts the box as soon as it is drawn
        assert.deepEqual(await f_a_s_count(), ['1', '0']);
        await f_wait_saved();
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_text__watched();`), ['0 boxes', '1 box · saving', '1 box · saved']);
        assert.deepEqual(f_a_a_n_bbox((await f_o_image__server(3)).a_o_bbox), [[1, 0.375, 0.375, 0.25, 0.25]]);
        // the label sits inside the box, at its top left corner
        assert.deepEqual(await f_v_page(`let o_tag = o_test.f_el('.ml-bbox-tag').getBoundingClientRect(); let o_point = o_test.f_o_point(0.25, 0.25);
            return [Math.round(o_tag.left - o_point.n_x), Math.round(o_tag.top - o_point.n_y)];`), [3, 3]);
        // the tile of the image in the list shows the box as soon as it is saved
        assert.deepEqual(await f_a_s_item(), ['1:0:0', '2:0:0', '3:1:1*']);
        // the boxes hold nothing: X and Y move while they are drawn, and nobody is asked
        assert.deepEqual(await f_v_page(`return [await o_test.f_s_move(0, 100), await o_test.f_s_move(1, -50), !!o_test.f_el('.ml-ask'), o_test.o_ml.a_o_bbox.length, o_test.a_o_move.splice(0).length];`), ['moved', 'moved', false, 1, 2]);

        // ── the wheel zooms the stored image at the cursor; the boxes, the image under them and the overview follow ──
        // the mouse reports whole pixels: the middle of the stage, and the point of the image that lies there
        let o_point__zoom = { n_x: 19 + 1126 / 2, n_y: 111 + 770 / 2 };
        let o_point__image = await f_v_page(`let o = document.querySelector('.ml-view').getBoundingClientRect(); return { n_x: (${o_point__zoom.n_x} - o.left) / o.width, n_y: (${o_point__zoom.n_y} - o.top) / o.height };`);
        await f_wheel(o_point__zoom, -400);
        let n_scl__zoom = Math.exp(400 * 0.002);
        f_near(await f_v_page(`return o_test.o_state.o_zoom__live.n_scl;`), n_scl__zoom, 'zoom after the wheel');
        // the point of the image under the cursor is still under the cursor
        let o_point__zoomed = await f_v_page(`return o_test.f_o_point(${o_point__image.n_x}, ${o_point__image.n_y});`);
        assert.ok(Math.abs(o_point__zoomed.n_x - o_point__zoom.n_x) < 0.5 && Math.abs(o_point__zoomed.n_y - o_point__zoom.n_y) < 0.5, JSON.stringify(o_point__zoomed));
        // the boxes lie on the image, which is larger than the stage now: the stage cuts it off, the frame stays as it is
        let a_n_rect__view = await f_a_n_rect('.ml-view');
        assert.deepEqual(a_n_rect__view.slice(2), [Math.round(770 * 4 / 3 * n_scl__zoom), Math.round(770 * n_scl__zoom)]);
        assert.deepEqual([await f_a_n_rect('.ml-still'), await f_a_n_rect('.ml-stage'), await f_v_page(`return getComputedStyle(o_test.f_el('.ml-stage')).overflow;`)], [a_n_rect__view, [19, 111, 1126, 770], 'hidden']);
        // the live image behind the frame is not the image that is zoomed: it keeps its place
        assert.deepEqual(await f_v_page(`let el = document.querySelector('#webcamVideo'); return [o_test.f_a_n_rect('#webcamVideo'), el.style.transform, el.style.clipPath];`), [[0, 54, 1296, 846], '', '']);
        // the overview stands in the bottom right corner of the image in the frame, and shows the stored image
        assert.deepEqual(await f_v_page(`let o = o_test.f_el('.zoom-live-minimap').getBoundingClientRect(); let o_stage = o_test.f_el('.ml-stage').getBoundingClientRect();
            return [o_stage.right - o.right, o_stage.bottom - o.bottom, o_test.f_el('.zoom-live-readout').textContent, o_test.f_el('.zoom-live-minimap-canvas').style.width, o_test.f_el('.zoom-live-minimap-canvas').style.height];`),
            [11, 11, '2.2×', '200px', '150px']);
        // the left button still draws: a box drawn while zoomed lies where it was drawn on the image
        await f_drag(0.55, 0.55, 0.6, 0.62);
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_bbox.length, o_test.o_state.o_zoom__live.n_scl > 2];`), [2, true]);
        assert.deepEqual((await f_a_a_n_bbox__stage())[1], [1, 0.575, 0.585, 0.05, 0.07]);
        await f_screenshot('4-viewer-zoom');
        await f_click__mouse('Delete box 2');
        assert.equal(await f_v_page(`return o_test.o_ml.a_o_bbox.length;`), 1);
        // the middle button pans, also over the stage that owns the left button
        await f_drag__middle({ n_x: 600, n_y: 500 }, { n_x: 500, n_y: 450 });
        let a_n_rect__panned = await f_a_n_rect('.ml-view');
        assert.deepEqual([a_n_rect__panned[0] - a_n_rect__view[0], a_n_rect__panned[1] - a_n_rect__view[1]], [-100, -50]);
        assert.deepEqual(await f_a_n_rect('.ml-still'), a_n_rect__panned);
        // "whole image" in the overview shows everything again
        await f_click__mouse('Whole image');
        assert.deepEqual([await f_a_n_rect('.ml-view'), await f_a_n_rect('.ml-still'), await f_v_page(`return !!o_test.f_el('.zoom-live-minimap');`)], [[69, 111, 1027, 770], [69, 111, 1027, 770], false]);
        await f_wait_saved();
        assert.deepEqual(f_a_a_n_bbox((await f_o_image__server(3)).a_o_bbox), [[1, 0.375, 0.375, 0.25, 0.25]]);

        // ── a box is only changed in its edit mode ──
        // a second box may begin inside the first one: the first one is not taken hold of
        await f_drag(0.4, 0.4, 0.7, 0.8);
        assert.deepEqual(await f_v_page(`return [o_test.f_a_s_box(), o_test.o_ml.n_idx__bbox__selected, document.querySelectorAll('.ml-handle').length];`), [['1ceratium', '1ceratium'], -1, 0]);
        assert.equal(await f_v_page(`return document.querySelectorAll('.ml-guide line').length;`), 0);
        // key 2 chooses the class of the next box; without a box in edit mode no box changes
        await f_v_page(`await o_test.f_key('2');`);
        assert.deepEqual(await f_v_page(`return [document.querySelector('.ml-class.active .ml-class-name').value, o_test.f_a_s_box()];`), ['Luftblase', ['1ceratium', '1ceratium']]);
        // a click on the label puts the box into edit mode
        await f_click__mouse('Edit box 1');
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.n_idx__bbox__selected, document.querySelectorAll('.ml-handle').length, o_test.o_ml.a_o_bbox.length, o_test.f_el_button('Edit box 1').getAttribute('aria-pressed')];`), [0, 4, 2, 'true']);
        // dashed lines continue its four edges across the whole stage, beyond the image
        let f_check_guide = async (n_x__min, n_y__min, n_x__max, n_y__max, s_what) => {
            let o_guide = await f_v_page(`return o_test.f_o_guide();`);
            let o_point__min = await f_v_page(`return o_test.f_o_point(${n_x__min}, ${n_y__min});`);
            let o_point__max = await f_v_page(`return o_test.f_o_point(${n_x__max}, ${n_y__max});`);
            assert.deepEqual([o_guide.a_n_x.length, o_guide.a_n_y.length, o_guide.b_across, o_guide.s_dash], [2, 2, true, '7px, 5px'], s_what);
            for(let [n, n__expected] of [[o_guide.a_n_x[0], o_point__min.n_x], [o_guide.a_n_x[1], o_point__max.n_x], [o_guide.a_n_y[0], o_point__min.n_y], [o_guide.a_n_y[1], o_point__max.n_y]]){
                assert.ok(Math.abs(n - n__expected) < 1.5, `${s_what}: ${JSON.stringify(o_guide)} for ${JSON.stringify([o_point__min, o_point__max])}`);
            }
        };
        await f_check_guide(0.25, 0.25, 0.5, 0.5, 'guides of the box in edit mode');
        // key 2 now changes its class
        await f_v_page(`await o_test.f_key('2');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_box();`), ['2Luftblase', '1ceratium']);
        // drag inside moves it
        await f_drag(0.3, 0.32, 0.35, 0.42);
        assert.deepEqual((await f_a_a_n_bbox__stage())[0], [2, 0.425, 0.475, 0.25, 0.25]);
        // drag the bottom right corner resizes it
        await f_drag(0.55, 0.6, 0.6, 0.7);
        assert.deepEqual(await f_a_a_n_bbox__stage(), [[2, 0.45, 0.525, 0.3, 0.35], [1, 0.55, 0.6, 0.3, 0.4]]);
        // the lines follow the edges
        await f_check_guide(0.3, 0.35, 0.6, 0.7, 'guides after move and resize');
        await f_screenshot('4-viewer-edit');
        // every finished change is saved: the data server has the boxes as they stand now
        await f_wait_saved();
        assert.deepEqual([f_a_a_n_bbox((await f_o_image__server(3)).a_o_bbox), (await f_o_head()).s_status], [[[2, 0.45, 0.525, 0.3, 0.35], [1, 0.55, 0.6, 0.3, 0.4]], '2 boxes · saved']);
        // a click outside the box ends the edit mode, and a slip of the hand is no box
        await f_drag(0.9, 0.1, 0.902, 0.102);
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.n_idx__bbox__selected, document.querySelectorAll('.ml-handle').length, o_test.o_ml.a_o_bbox.length, document.querySelectorAll('.ml-guide line').length];`), [-1, 0, 2, 0]);
        // out of edit mode a drag inside the box does not move it: it draws
        await f_drag(0.32, 0.45, 0.36, 0.55);
        assert.deepEqual([(await f_a_a_n_bbox__stage()).length, (await f_a_a_n_bbox__stage())[0]], [3, [2, 0.45, 0.525, 0.3, 0.35]]);
        // the trash next to the label deletes a box
        await f_click__mouse('Delete box 3');
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_box();`), ['2Luftblase', '1ceratium']);
        // Delete removes the box in edit mode, Escape ends the edit mode
        await f_v_page(`await o_test.f_click('Edit box 2'); await o_test.f_key('Delete');`);
        assert.deepEqual(await f_v_page(`return [o_test.f_a_s_box(), o_test.o_ml.n_idx__bbox__selected];`), [['2Luftblase'], -1]);
        await f_v_page(`await o_test.f_click('Edit box 1'); await o_test.f_key('Escape');`);
        assert.deepEqual(await f_v_page(`return [o_test.f_a_s_box(), o_test.o_ml.n_idx__bbox__selected];`), [['2Luftblase'], -1]);
        await f_wait_saved();
        assert.deepEqual([f_a_a_n_bbox((await f_o_image__server(3)).a_o_bbox), (await f_o_head()).s_status, await f_a_s_item()], [[[2, 0.45, 0.525, 0.3, 0.35]], '1 box · saved', ['1:0:0', '2:0:0', '3:1:1*']]);

        // ── the boxes belong to their image: closed, opened again and paged, they are there. an image that has a box is left without a question ──
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage(), await f_v_page(`return o_test.o_ml.a_o_bbox.length;`)], [null, [false, 0, false, false, false], 0]);
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 3 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-bbox-tag'), 'the image captured last, with its box');`);
        a_o_image = await f_a_o_image();
        assert.deepEqual([await f_v_page(`return o_test.f_a_s_box();`), await f_a_a_n_bbox__stage(), await f_o_head()],
            [['2Luftblase'], [[2, 0.45, 0.525, 0.3, 0.35]], { s_name: '3.png', s_date: f_s_date_time(a_o_image[2].n_ts_ms__created), s_focus: '', s_status: '1 box', s_place: '3/3', a_s_pager: ['Previous image'] }]);
        // in the middle of the dataset the pager goes both ways. the image that comes is shown whole, however far the one before was zoomed
        await f_wheel(o_point__zoom, -400);
        assert.equal(await f_v_page(`return o_test.o_state.o_zoom__live.n_scl > 2;`), true);
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 2 && o_test.o_ml.s_activity === '', 'previous image');`);
        assert.deepEqual([await f_v_page(`return o_test.o_state.o_zoom__live.n_scl;`), await f_a_n_rect('.ml-view'), await f_v_page(`return !!o_test.f_el('.zoom-live-minimap');`)], [1, [69, 111, 1027, 770], false]);
        assert.deepEqual([await f_v_page(`return o_test.f_a_s_box();`), await f_o_head(), await f_a_s_item()],
            [[], { s_name: '2.png', s_date: f_s_date_time(a_o_image[1].n_ts_ms__created), s_focus: '', s_status: '0 boxes', s_place: '2/3', a_s_pager: ['Previous image', 'Next image'] }, ['1:0:0', '2:0:0*', '3:1:1']]);
        // a box for this image too, in the class that key 1 chooses
        await f_v_page(`await o_test.f_key('1');`);
        await f_drag(0.1, 0.1, 0.3, 0.4);
        await f_wait_saved();
        await f_click__mouse('Next image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 3 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-bbox-tag'), 'next image');`);
        assert.deepEqual([await f_v_page(`return o_test.f_a_s_box();`), (await f_o_head()).s_place, await f_a_s_item()], [['2Luftblase'], '3/3', ['1:0:0', '2:1:1', '3:1:1*']]);

        // ── every tile of the list shows the boxes of its image where they lie on it, in the colour of their class ──
        await f_v_page(`await o_test.f_wait(() => document.querySelectorAll('.ml-viewer-item img').length === 3, 'thumbnails');`);
        let a_a_o_rect = await f_v_page(`return [...document.querySelectorAll('.ml-viewer-item')].map(el => {
            let o_img = el.querySelector('img').getBoundingClientRect();
            return [...el.querySelectorAll('.ml-viewer-bbox rect')].map(el_rect => {
                let o = el_rect.getBoundingClientRect();
                return { n_x: (o.left - o_img.left) / o_img.width, n_y: (o.top - o_img.top) / o_img.height, n_scl_x: o.width / o_img.width, n_scl_y: o.height / o_img.height, s_color: getComputedStyle(el_rect).color };
            });
        });`);
        assert.deepEqual(a_a_o_rect.map(a_o_rect => a_o_rect.length), [0, 1, 1]);
        let a_o_class__server = (await f_o_request(o_server, 'GET', '/api/dataset/1', { s_token })).v_body.a_o_class;
        // the tiles are in the order of the images: oldest first
        for(let [n_idx, o_image] of (await f_a_o_image()).entries()){
            for(let [n_idx__bbox, o_bbox] of o_image.a_o_bbox.entries()){
                let o_rect = a_a_o_rect[n_idx][n_idx__bbox];
                let s_what = 'box on the thumbnail of image ' + o_image.n_id;
                f_near(o_rect.n_x, o_bbox.n_trn_x_center_nor - o_bbox.n_scl_x_nor / 2, s_what + ': left');
                f_near(o_rect.n_y, o_bbox.n_trn_y_center_nor - o_bbox.n_scl_y_nor / 2, s_what + ': top');
                f_near(o_rect.n_scl_x, o_bbox.n_scl_x_nor, s_what + ': width');
                f_near(o_rect.n_scl_y, o_bbox.n_scl_y_nor, s_what + ': height');
                let s_color_hex = a_o_class__server.find(o_class => o_class.n_id === o_bbox.n_o_class_n_id).s_color_hex;
                assert.equal(o_rect.s_color, 'rgb(' + [1, 3, 5].map(n => parseInt(s_color_hex.slice(n, n + 2), 16)).join(', ') + ')', s_what + ': colour');
            }
        }
        // the tiles lie one below the other inside the list, each with its number of boxes
        assert.deepEqual(await f_v_page(`let o_strip = o_test.f_el('.ml-viewer-strip').getBoundingClientRect(); let a_o_rect = [...document.querySelectorAll('.ml-viewer-item')].map(el => el.getBoundingClientRect());
            return [a_o_rect.every((o, n_idx) => o.left >= o_strip.left && o.right <= o_strip.right && o.top >= o_strip.top && (n_idx === 0 || o.top >= a_o_rect[n_idx - 1].bottom)), a_o_rect.map(o => [Math.round(o.width), Math.round(o.height)])];`),
            [true, [[119, 89], [119, 89], [119, 89]]]);
        await f_screenshot('4-viewer-boxes');

        // ── the trash of a tile deletes its image, after a question; "no" keeps it ──
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.f_answer_once(false);`);
        await f_click__mouse('Delete image 1');
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), await f_a_s_item()], [['Delete the image 1.png and its 0 boxes?'], ['1:0:0', '2:1:1', '3:1:1*']]);
        await f_click__mouse('Delete image 1');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 2 && o_test.o_ml.s_activity === '', 'image deleted');`);
        // the image that is shown stays, and knows its new place
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), await f_a_s_item(), (await f_o_head()).s_place, (await f_o_head()).a_s_pager, await f_s_card(), (await f_a_o_image()).map(o => o.n_id)],
            [['Delete the image 1.png and its 0 boxes?'], ['2:1:1', '3:1:1*'], '2/2', ['Previous image'], 'images2/2', [2, 3]]);

        // ── focus layers: how many, and the motor steps between two of them. an entry that cannot be used falls back to one that can, and is remembered ──
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);
        // [what the field shows, what the window works with, what the settings keep]
        let f_a_v_focus = s_name => f_v_page(`let s_key = ${JSON.stringify(s_name === 'count' ? 'n_cnt__focus_layer' : 'n_step__focus_layer')};
            return [o_test.f_el('#ml-focus-${s_name}').value, o_test.o_state.o_ml_config[s_key], o_test.o_saved.o_ml_config[s_key]];`);
        for(let [s_typed, n_cnt] of [['0', 1], ['-3', 1], ['99', 9], ['2.6', 3], ['', 1], ['3', 3]]){
            await f_v_page(`await o_test.f_type('#ml-focus-count', ${JSON.stringify(s_typed)});`);
            assert.deepEqual(await f_a_v_focus('count'), [String(n_cnt), n_cnt, n_cnt], 'number of layers typed as "' + s_typed + '"');
        }
        // an emptied field is no number: the steps go back to the 20 they start with
        for(let [s_typed, n_step] of [['0', 1], ['99999', 2000], ['12.4', 12], ['', 20], ['20', 20]]){
            await f_v_page(`await o_test.f_type('#ml-focus-step', ${JSON.stringify(s_typed)});`);
            assert.deepEqual(await f_a_v_focus('step'), [String(n_step), n_step, n_step], 'steps typed as "' + s_typed + '"');
        }
        // three layers: there is something to preview, and "capture" says what it is going to take
        assert.deepEqual(await f_v_page(`return ['preview', 'capture'].map(s => [o_test.f_el_button(s).disabled, o_test.f_el_button(s).dataset.tooltip]);`), [
            [false, 'Preview\nThe focus motor stays a moment on each focus layer and comes back: the live image shows what capture would take. Nothing is stored.'],
            [false, 'Capture\nStore the camera image in the dataset, one image at each of the 3 focus layers. It opens then, to draw its boxes.'],
        ]);

        // ── "preview": the focus motor stays a moment on each layer, around the focus as it stands, and comes back. nothing is stored ──
        let a_o_move__layer = [{ n_motor: 2, n_step: -20 }, { n_motor: 2, n_step: 20 }, { n_motor: 2, n_step: 20 }, { n_motor: 2, n_step: -20 }];
        assert.equal(await f_v_page(`return o_test.o_state.a_o_motor[2].n_position;`), 659);
        await f_v_page(`o_test.a_o_move.length = 0; o_test.o_esp.a_s_command.length = 0; o_test.o_esp.n_ms__move = 150; o_test.f_watch_text('.ml-progress-text');
            await o_test.f_click('preview');
            await o_test.f_wait(() => o_test.f_el('.ml-progress-text')?.textContent.trim() === 'focus layer 1/3' && o_test.a_o_move.length === 1, 'the first focus layer');`);
        // the preview is about looking at the live image: it is not dimmed, and the message lies at its lower edge,
        // with "cancel"; the head of the window says what is running
        assert.deepEqual(await f_v_page(`let o_rect = o_test.f_el('.ml-progress').getBoundingClientRect(); let a_n_rect = o_test.f_a_n_rect__camera();
            return [Math.abs(o_rect.left + o_rect.width / 2 - (a_n_rect[0] + a_n_rect[2] / 2)) < 2, Math.abs(a_n_rect[1] + a_n_rect[3] - o_rect.bottom - 24) < 2,
                getComputedStyle(o_test.f_el('.ml-progress-backdrop')).backgroundColor,
                o_test.f_el_button('cancel').disabled, o_test.f_el('.ml-dock-header .panel-state').textContent.trim()];`), [true, true, 'rgba(0, 0, 0, 0)', false, 'preview']);
        // until the focus is back no motor is moved by hand: X, Y and Z refuse, and nobody is asked
        for(let n_motor of [0, 1, 2]) assert.match(await f_v_page(`return await o_test.f_s_move(${n_motor}, 10);`), /locked/);
        assert.deepEqual(await f_v_page(`let o_index = await import('./index.js');
            o_index.f_send_esp({ motor: 2, command: 'runContinuous', n_rpm: 5, direction: 'cw' });
            o_index.f_send_esp({ motor: 0, command: 'runContinuous', n_rpm: 5, direction: 'cw' });
            await o_test.f_tick();
            return [o_test.o_esp.a_s_command.includes('runContinuous'), !!o_test.f_el('.ml-ask'), o_test.a_o_move.length];`), [false, false, 1]);
        // nothing of the window starts something else meanwhile
        assert.deepEqual(await f_v_page(`return ['#ml-focus-count', '#ml-focus-step'].map(s => o_test.f_el(s).disabled).concat(['preview', 'capture', 'Images'].map(s => o_test.f_el_button(s).disabled));`), [true, true, true, true, true]);
        await f_screenshot('5-focus-preview');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.s_activity === '' && !o_test.f_el('.ml-progress'), 'the end of the preview', 15000);`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_text__watched();`), ['', 'focus layer 1/3', 'focus layer 2/3', 'focus layer 3/3', 'returning focus', '']);
        // before the first layer and before the way back, whatever still runs is stopped and the positions are asked for
        assert.deepEqual(await f_v_page(`return [o_test.a_o_move.splice(0), o_test.o_state.a_o_motor[2].n_position, o_test.o_esp.a_s_command.splice(0), o_test.o_ml.a_o_image.length, o_test.o_ml.b_still, o_test.o_ml.s_error];`),
            [a_o_move__layer, 659, ['stopAll', 'status', 'stopAll', 'status'], 2, false, '']);
        assert.deepEqual((await f_a_o_image()).map(o => o.n_id), [2, 3]);
        // afterwards the motors are free again
        assert.deepEqual(await f_v_page(`return [await o_test.f_s_move(0, 10), await o_test.f_s_move(2, 5), o_test.a_o_move.splice(0).length];`), ['moved', 'moved', 2]);

        // ── "capture" takes one image at each layer: they form a focus group, and the one taken where the focus stood opens ──
        await f_v_page(`o_test.f_watch_text('.ml-progress-text'); await o_test.f_click('capture');
            await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 5 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'an image for each focus layer', 15000);`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_text__watched();`), ['', 'capturing focus layer 1/3', 'capturing focus layer 2/3', 'capturing focus layer 3/3', 'returning focus', '']);
        assert.deepEqual(await f_v_page(`return [o_test.a_o_move.splice(0), o_test.o_state.a_o_motor[2].n_position, o_test.o_esp.a_s_command.splice(0), !!o_test.f_el('.ml-progress')];`),
            [a_o_move__layer, 659, ['stopAll', 'status', 'stopAll', 'status'], false]);
        a_o_image = await f_a_o_image();
        // every image says where the focus stood when it was taken; they share one focus group, the other images have none
        assert.deepEqual(a_o_image.map(o => [o.n_id, o.n_steps_z_rel, o.b_done, o.a_o_bbox.length]), [[2, 659, true, 1], [3, 659, true, 1], [4, 639, true, 0], [5, 659, true, 0], [6, 679, true, 0]]);
        let n_id__focus_group = a_o_image[2].n_o_focus_group_n_id;
        assert.ok(Number.isInteger(n_id__focus_group) && n_id__focus_group > 0, 'focus group: ' + n_id__focus_group);
        assert.deepEqual(a_o_image.map(o => o.n_o_focus_group_n_id), [null, null, n_id__focus_group, n_id__focus_group, n_id__focus_group]);
        assert.deepEqual(await f_v_page(`return o_test.o_ml.a_o_image.map(o => o.n_o_focus_group_n_id);`), [null, null, n_id__focus_group, n_id__focus_group, n_id__focus_group]);
        // the head says the place of the image in its group, and two more buttons jump from capture to capture
        assert.deepEqual([await f_a_v_stage(), await f_o_head(), await f_a_s_item(), await f_s_card(), await f_b_head__in_row()], [[true, 5, true, true, true],
            { s_name: '5.png', s_date: f_s_date_time(a_o_image[3].n_ts_ms__created), s_focus: 'focus 2/3', s_status: '0 boxes', s_place: '4/5', a_s_pager: ['Previous capture', 'Previous image', 'Next image'] },
            ['2:1:1', '3:1:1', '4:0:0', '5:0:0*', '6:0:0'], 'images5/5', true]);
        // the preview shows on the live image, which the frame covers
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('preview'); return [el.disabled, el.dataset.tooltip];`), [true, 'Preview\nA stored image is shown. Click "done" first to see the live image.']);
        // the question before such a capture is left without a box is about all its images, also on the way to another layer
        let a_v_ask__group = ['Do you really want these 3 images without annotations?', 'alertdialog', 'annotate', ['annotate', 'keep']];
        await f_click__mouse('done');
        assert.deepEqual(await f_a_v_ask(), a_v_ask__group);
        await f_click__mouse('annotate');
        await f_click__mouse('Next image');
        assert.deepEqual(await f_a_v_ask(), a_v_ask__group);
        await f_click__mouse('annotate');
        assert.deepEqual([await f_a_v_ask(), await f_a_v_stage()], [null, [true, 5, true, true, true]]);

        // ── a new box is created on every image of the group, at the same place ──
        await f_v_page(`await o_test.f_key('1');`);
        await f_drag(0.2, 0.2, 0.4, 0.5);
        await f_wait_saved();
        let f_a_a_a_n_bbox__server = async () => (await f_a_o_image()).filter(o => o.n_o_focus_group_n_id === n_id__focus_group).map(o => f_a_a_n_bbox(o.a_o_bbox));
        let f_a_a_a_n_bbox__window = async () => (await f_v_page(`return o_test.o_ml.a_o_image.filter(o => o.n_o_focus_group_n_id === ${n_id__focus_group}).map(o => o.a_o_bbox.map(o => ({ ...o })));`)).map(f_a_a_n_bbox);
        let a_n_bbox__group = [1, 0.3, 0.35, 0.2, 0.3];
        assert.deepEqual(await f_a_a_a_n_bbox__server(), [[a_n_bbox__group], [a_n_bbox__group], [a_n_bbox__group]]);
        assert.deepEqual(await f_a_a_a_n_bbox__window(), [[a_n_bbox__group], [a_n_bbox__group], [a_n_bbox__group]]);
        // each of them is a box of its own
        assert.equal(new Set((await f_a_o_image()).flatMap(o => o.a_o_bbox.map(o => o.n_id))).size, 5);
        assert.deepEqual([await f_a_s_item(), (await f_o_head()).s_status], [['2:1:1', '3:1:1', '4:1:1', '5:1:1*', '6:1:1'], '1 box · saved']);
        await f_screenshot('5-viewer-focus-group');
        // drawn and left at once, before the hand has rested: the box is saved on the way, and the next layer shows it as well
        let a_n_bbox__second = [1, 0.7, 0.7, 0.2, 0.2];
        await f_drag(0.6, 0.6, 0.8, 0.8);
        await f_click__mouse('Next image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 6 && o_test.o_ml.s_activity === '', 'the next layer');`);
        assert.deepEqual([await f_a_v_ask(), await f_a_a_n_bbox__stage(), await f_v_page(`return o_test.f_a_s_box();`), (await f_o_head()).s_focus, (await f_o_head()).a_s_pager],
            [null, [a_n_bbox__group, a_n_bbox__second], ['1ceratium', '1ceratium'], 'focus 3/3', ['Previous capture', 'Previous image']]);
        assert.deepEqual(await f_a_a_a_n_bbox__server(), [[a_n_bbox__group, a_n_bbox__second], [a_n_bbox__group, a_n_bbox__second], [a_n_bbox__group, a_n_bbox__second]]);

        // ── a change or a removal stays with the image shown: each image of the group is finished by itself ──
        await f_click__mouse('Edit box 1');
        await f_drag(0.3, 0.35, 0.4, 0.45);
        await f_wait_saved();
        let a_n_bbox__moved = [1, 0.4, 0.45, 0.2, 0.3];
        assert.deepEqual(await f_a_a_a_n_bbox__server(), [[a_n_bbox__group, a_n_bbox__second], [a_n_bbox__group, a_n_bbox__second], [a_n_bbox__moved, a_n_bbox__second]]);
        await f_click__mouse('Delete box 2');
        await f_wait_saved();
        assert.deepEqual(await f_a_a_a_n_bbox__server(), [[a_n_bbox__group, a_n_bbox__second], [a_n_bbox__group, a_n_bbox__second], [a_n_bbox__moved]]);
        assert.deepEqual(await f_a_a_a_n_bbox__window(), [[a_n_bbox__group, a_n_bbox__second], [a_n_bbox__group, a_n_bbox__second], [a_n_bbox__moved]]);
        // the layer before it shows its own boxes, as they were
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 5 && o_test.o_ml.s_activity === '', 'the layer before');`);
        assert.deepEqual([await f_a_a_n_bbox__stage(), await f_a_s_item()], [[a_n_bbox__group, a_n_bbox__second], ['2:1:1', '3:1:1', '4:2:2', '5:2:2*', '6:1:1']]);

        // ── the two "capture" buttons jump from capture to capture: the other layers are skipped, of a group the middle one opens ──
        let f_a_v_place = async () => { let o_head = await f_o_head(); return [o_head.s_name, o_head.s_focus, o_head.s_place, o_head.a_s_pager]; };
        await f_click__mouse('Previous capture');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 3 && o_test.o_ml.s_activity === '', 'the capture before');`);
        assert.deepEqual(await f_a_v_place(), ['3.png', '', '2/5', ['Previous capture', 'Previous image', 'Next image', 'Next capture']]);
        await f_click__mouse('Previous capture');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 2 && o_test.o_ml.s_activity === '', 'the first capture');`);
        assert.deepEqual(await f_a_v_place(), ['2.png', '', '1/5', ['Next image', 'Next capture']]);
        await f_click__mouse('Next capture');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 3 && o_test.o_ml.s_activity === '', 'the capture after');`);
        await f_click__mouse('Next capture');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 5 && o_test.o_ml.s_activity === '', 'the middle of the focus group');`);
        assert.deepEqual(await f_a_v_place(), ['5.png', 'focus 2/3', '4/5', ['Previous capture', 'Previous image', 'Next image']]);
        // from the first layer the way back skips nothing of another capture
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 4 && o_test.o_ml.s_activity === '', 'the first layer');`);
        assert.deepEqual(await f_a_v_place(), ['4.png', 'focus 1/3', '3/5', ['Previous capture', 'Previous image', 'Next image']]);
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);

        // ── "cancel" while the images are taken keeps none of them ──
        // the way to the second layer takes long enough to be interrupted
        await f_v_page(`o_test.o_esp.n_ms__move = 600; o_test.o_state.a_o_toast.length = 0; o_test.f_el_button('capture').click();
            await o_test.f_wait(() => o_test.f_el('.ml-progress-text')?.textContent.trim() === 'capturing focus layer 1/3' && o_test.a_o_move.length === 1, 'the first focus layer');
            o_test.o_esp.n_ms__move = 20000;`);
        await f_screenshot('5-focus-capturing');
        assert.deepEqual(await f_v_page(`let o_rect = o_test.f_el('.ml-progress').getBoundingClientRect(); let a_n_rect = o_test.f_a_n_rect__camera();
            return [Math.abs(o_rect.left + o_rect.width / 2 - (a_n_rect[0] + a_n_rect[2] / 2)) < 2, Math.abs(o_rect.top + o_rect.height / 2 - (a_n_rect[1] + a_n_rect[3] / 2)) < 2,
                o_test.f_el_button('cancel').disabled, o_test.f_el('.ml-dock-header .panel-state').textContent.trim()];`), [true, true, false, 'capture']);
        for(let n_motor of [0, 1, 2]) assert.match(await f_v_page(`return await o_test.f_s_move(${n_motor}, 10);`), /locked/);
        // cancel on the way to the second layer: its image is not taken, the first one is removed again
        await f_v_page(`await o_test.f_wait(() => o_test.f_el('.ml-progress-text')?.textContent.trim() === 'capturing focus layer 2/3' && o_test.a_o_move.length === 2, 'the second focus layer');`);
        assert.equal((await f_a_o_image()).length, 6);
        await f_v_page(`o_test.o_esp.n_ms__move = 400;`);
        await f_click__mouse('cancel');
        assert.deepEqual(await f_v_page(`return [o_test.f_el('.ml-progress-text').textContent.trim(), o_test.f_el_button('cancel').disabled];`), ['cancelling', true]);
        await f_v_page(`await o_test.f_wait(() => !o_test.f_el('.ml-progress') && o_test.o_ml.s_activity === '', 'the end of the cancelled capture');`);
        assert.deepEqual((await f_a_o_image()).map(o => o.n_id), [2, 3, 4, 5, 6]);
        // the motor was stopped halfway (649): the way back starts from there, not from where it was last heard of
        assert.deepEqual(await f_v_page(`return [o_test.a_o_move.splice(0), o_test.o_state.a_o_motor[2].n_position, o_test.o_ml.a_o_image.length, o_test.o_ml.b_still, o_test.o_ml.s_error,
            o_test.o_state.a_o_toast.map(o => o.s_type + ': ' + o.s_message), o_test.o_esp.a_s_command.splice(0)];`),
            [[{ n_motor: 2, n_step: -20 }, { n_motor: 2, n_step: 20 }, { n_motor: 2, n_step: 10 }], 659, 5, false, '',
                ['info: Capture cancelled. No image was stored.'], ['stopAll', 'status', 'stop', 'stopAll', 'status']]);
        assert.deepEqual([await f_a_v_stage(), await f_s_card()], [[false, 0, false, false, false], 'images5/5']);
        assert.equal(await f_v_page(`o_test.o_esp.n_ms__move = 10; o_test.o_state.a_o_toast.length = 0; return await o_test.f_s_move(2, 5);`), 'moved');
        await f_v_page(`o_test.a_o_move.length = 0;`);

        // ── without the Z motor a capture of several layers is refused, and the buttons say why. one layer needs no motor ──
        await f_v_page(`o_test.o_state.b_connected__esp = false; await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`return ['preview', 'capture'].map(s => [o_test.f_el_button(s).disabled, o_test.f_el_button(s).dataset.tooltip]);`), [
            [true, 'Preview\nFocus layers need the Z motor. Connect the microcontroller.'],
            [true, 'Capture\nFocus layers need the Z motor. Connect the microcontroller.'],
        ]);
        await f_v_page(`await o_test.f_type('#ml-focus-count', '1');`);
        assert.deepEqual(await f_v_page(`return ['preview', 'capture'].map(s => [o_test.f_el_button(s).disabled, o_test.f_el_button(s).dataset.tooltip]);`), [
            [true, 'Preview\nWith one layer the image is taken where the focus is.'],
            [false, 'Capture\nStore the camera image in the dataset. It opens then, to draw its boxes.'],
        ]);
        // such an image does not know where the motors stood
        await f_v_page(`await o_test.f_click('capture'); await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 6 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'image without the microcontroller');`);
        let o_image__unconnected = (await f_a_o_image()).at(-1);
        assert.deepEqual([o_image__unconnected.n_steps_x_rel, o_image__unconnected.n_steps_y_rel, o_image__unconnected.n_steps_z_rel, o_image__unconnected.n_o_focus_group_n_id, a_o_move__layer.length && await f_v_page(`return o_test.a_o_move.length;`)],
            [null, null, null, null, 0]);
        // deleted from the list while it is shown, it gives the place back to the live image; no question is left over
        assert.deepEqual([(await f_o_head()).s_name, (await f_o_head()).s_place], [o_image__unconnected.n_id + '.png', '6/6']);
        await f_v_page(`o_test.a_s_dialog.length = 0;`);
        await f_click__mouse('Delete image ' + o_image__unconnected.n_id);
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 5 && o_test.o_ml.s_activity === '', 'shown image deleted');`);
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), await f_a_v_stage(), await f_a_v_ask(), await f_s_card(), (await f_a_o_image()).map(o => o.n_id)],
            [['Delete the image ' + o_image__unconnected.n_id + '.png and its 0 boxes?'], [false, 0, false, false, false], null, 'images5/5', [2, 3, 4, 5, 6]]);
        await f_v_page(`o_test.o_state.b_connected__esp = true; await o_test.f_tick();`);
        await f_check_toast('boxes and focus layers');

        // ── tab Training: the model that is going to be trained, the epochs and "train" ──
        await f_click__tab('Training');
        assert.deepEqual([await f_a_a_s_tab(), await f_v_page(`return o_test.o_saved.o_ml_config.s_tab;`)],
            [[['Dataset', 'Ceratium Test', ''], ['Annotation', '', ''], ['Training', '', 'shown'], ['Inference', '', '']], 'training']);
        // the model is chosen among the base models, each under its own name: what is fine-tuned
        let f_s_model = () => f_v_page(`return o_test.f_el('.ml-model .smart-selector-value').textContent.trim();`);
        let f_a_a_v_model = () => f_v_page(`return [...document.querySelectorAll('.smart-selector-popup .smart-selector-option')].map(el =>
            [el.querySelector('.smart-selector-option-value').textContent.trim(), el.querySelector('.smart-selector-option-detail')?.textContent.trim() ?? '', el.classList.contains('active')]);`);
        assert.equal(await f_s_model(), 'RF-DETR-Nano');
        await f_v_page(`await o_test.f_click('Model');`);
        assert.deepEqual(await f_a_a_v_model(), [
            ['RF-DETR-Medium', 'Roboflow · 33.7 M parameters · 576 px · rfdetr 1.2.3', false],
            ['RF-DETR-Nano', 'Roboflow · 30.5 M parameters · 384 px · rfdetr 1.2.3', true],
            ['RF-DETR-Small', 'Roboflow · 32.1 M parameters · 512 px · rfdetr 1.2.3', false],
            ['YOLOX-S', 'Megvii · 9.0 M parameters · 640 px · not installed', false],
        ]);
        // this list only chooses: nothing in it is made, renamed or deleted
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-popup');
            return [!!el.querySelector('.smart-selector-new'), [...el.querySelectorAll('button')].map(el => el.getAttribute('aria-label')), !!document.querySelector('input[type="file"]')];`), [false, ['Close'], false]);
        // it hangs below the selector and stays inside the window, every row in it
        assert.deepEqual(await f_v_page(`let o_list = o_test.f_el('.smart-selector-popup').getBoundingClientRect(); let o_selector = o_test.f_el('.ml-model').getBoundingClientRect();
            let a_o_option = [...document.querySelectorAll('.smart-selector-popup .smart-selector-option')].map(el => el.getBoundingClientRect());
            return [o_list.top === o_selector.bottom + 4, o_list.right <= 1600, o_list.width, a_o_option.every(o => o.top >= o_list.top - 1 && o.bottom <= o_list.bottom + 1)];`), [true, true, 300, true]);
        await f_screenshot('6-model-list');
        // a base model that is not installed can be trained all the same: "train" says that it installs it first
        let f_a_v_train = () => f_v_page(`let el = o_test.f_el_button('train'); return [o_test.f_el('.ml-model .smart-selector-value').textContent.trim(), el.disabled, el.dataset.tooltip, o_test.o_saved.o_ml_config.s_name__model_base];`);
        await f_v_page(`await o_test.f_choose('YOLOX-S');`);
        let s_tooltip__train__yolox = 'Fine-tune YOLOX-S with the images of the dataset. Needs at least 2 of them and 1 box; a good model needs at least 20 images.'
            + ' YOLOX-S is not installed yet: it is installed first, which can be a download of a few GB.';
        assert.deepEqual(await f_a_v_train(), ['YOLOX-S', false, 'Train\n' + s_tooltip__train__yolox, 'yolox_s']);
        assert.deepEqual(await f_a_s_tooltip__mouse('train'), ['Train', s_tooltip__train__yolox]);
        // nothing of the old window is left to choose the base model with, or to bring a model file
        assert.equal(await f_v_page(`return !!document.querySelector('#ml-model-base, .ml-model-base, [aria-label="Upload model"]');`), false);
        // the tooltip of the model says exactly what is fine-tuned
        assert.equal(await f_v_page(`return o_test.f_el('.ml-model').dataset.tooltip;`),
            'Model · YOLOX-S\nyolox_s.pth · Megvii · COCO, 80 classes · 9.0 M parameters · 640 px · yolox not installed · Apache-2.0');
        // "stop early" next to the epochs: [set, can be set, what it explains]. YOLOX is not validated while it trains, so it cannot stop early
        let f_a_v_early_stop = () => f_v_page(`let el = o_test.f_el('#ml-early-stop'); return [el.checked, !el.disabled, el.closest('label').dataset.tooltip];`);
        let s_tooltip__early_stop = 'Stop early · draft\nEnd the training before its last epoch once the validation has not got better for 1 epoch. The best model up to there is kept.'
            + ' With few images it can end too early: the validation then often stays at 0 for the first epochs.';
        assert.deepEqual(await f_a_v_early_stop(), [false, false, 'Stop early · draft\nYOLOX-S is not validated while it trains: nothing says when to stop.']);
        await f_v_page(`await o_test.f_click('Model'); await o_test.f_choose('RF-DETR-Nano');`);
        // RF-DETR is: it can be set, and it is not set by itself
        assert.deepEqual(await f_a_v_early_stop(), [false, true, s_tooltip__early_stop]);
        assert.deepEqual(await f_v_page(`let o_epoch = o_test.f_el('#ml-epoch').getBoundingClientRect(); let o_label = o_test.f_el('.ml-early-stop').getBoundingClientRect(); let o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect();
            return [o_test.f_el('.ml-early-stop').textContent.trim(), o_label.left > o_epoch.right, o_label.right <= o_body.right, Math.abs(o_label.bottom - o_epoch.bottom) <= 1];`), ['stop early', true, true, true]);
        assert.deepEqual(await f_a_v_train(), ['RF-DETR-Nano', false,
            'Train\nFine-tune RF-DETR Nano with the images of the dataset. Needs at least 2 of them and 1 box; a good model needs at least 20 images.', 'rfdetr_nano']);
        assert.equal(await f_v_page(`return o_test.f_el('.ml-model').dataset.tooltip;`),
            'Model · RF-DETR-Nano\nrf-detr-nano.pth · Roboflow · COCO, 80 classes · 30.5 M parameters · 384 px · rfdetr 1.2.3 · Apache-2.0');
        // epochs: what cannot be used falls back to what can
        for(let [s_typed, n_epoch] of [['0', 1], ['5000', 1000], ['3', 3]]){
            await f_v_page(`await o_test.f_type('#ml-epoch', ${JSON.stringify(s_typed)});`);
            assert.deepEqual(await f_v_page(`return [o_test.f_el('#ml-epoch').value, o_test.o_saved.o_ml_config.n_epoch];`), [String(n_epoch), n_epoch], 'epochs typed as "' + s_typed + '"');
        }
        // "train" with its pictogram; while no training runs there are no numbers and no bar
        let f_o_training = () => f_v_page(`return await o_test.f_o_training();`);
        assert.equal(await f_v_page(`return o_test.f_el_button('train').querySelector('svg path').getAttribute('d').slice(0, 15);`), 'M12 3.5A3.2 3.2');
        assert.deepEqual(await f_o_training(), { o_job: null, a_a_s_metric: [], s_label: 'train', s_role: '', s_percent__aria: '', s_percent: '', s_percent__style: '', s_status: '' });
        // the curves of a training, chart by chart: what its head says ([title, [name of a line, its value] ..]), the lines that are drawn
        // with their number of points ('' for a dot alone), the numbers at the axis of the values and at the axis of the epochs
        let f_a_o_curve = () => f_v_page(`return [...document.querySelectorAll('.ml-dock .ml-curve')].map(el => ({
            a_v_head: [el.querySelector('.ml-curve-head .cockpit-label').textContent.trim(), ...[...el.querySelectorAll('.ml-curve-key')].map(el_key => [el_key.querySelector('.ml-curve-name')?.textContent.trim() ?? '', el_key.querySelector('.ml-curve-value').textContent.trim()])],
            a_s_line: [...el.querySelectorAll('.ml-curve-plot g[data-series]')].map(el_line => el_line.dataset.series + ':' + (el_line.querySelector('path')?.getAttribute('d').split('L').length ?? '') + ':' + el_line.querySelectorAll('circle').length),
            a_s_tick__value: [...el.querySelectorAll('.ml-curve-tick text[text-anchor="end"]')].map(el_text => el_text.textContent.trim()),
            a_s_tick__epoch: [...el.querySelectorAll('.ml-curve-tick text[text-anchor="middle"]')].map(el_text => el_text.textContent.trim()),
        }));`);
        // without a training there is none
        assert.deepEqual(await f_a_o_curve(), []);
        await f_screenshot('6-tab-training');

        // ── below 20 images "train" asks first: a model trained with fewer is rarely a good one ──
        let s_question__train = 'This dataset has 5 images. A good model needs at least 20. Train anyway?';
        let f_o_job__server = async () => (await f_o_request(o_server, 'GET', '/api/train', { s_token })).v_body.o_job;
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.f_answer_once(false);`);
        await f_click__mouse('train');
        assert.deepEqual([await f_v_page(`await o_test.f_tick(); return [o_test.a_s_dialog.splice(0), o_test.o_ml.o_job, o_test.o_ml.s_activity];`), await f_o_job__server()], [[[s_question__train], null, ''], null]);
        // "yes": the training starts. "train" is a progress bar now, and four numbers say how it goes
        await f_v_page(`o_test.f_watch_text('.ml-train-percent');`);
        await f_click__mouse('train');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job && o_test.o_ml.s_activity === '', 'training started');`);
        assert.deepEqual(await f_v_page(`return o_test.a_s_dialog.splice(0);`), [s_question__train]);
        // nothing is reported yet: every number that is not known is a dash
        let o_training = await f_o_training();
        assert.deepEqual([o_training.o_job.s_name, o_training.o_job.s_name__model_base, o_training.o_job.s_status, o_training.o_job.n_epoch__total], ['RF-DETR-Nano-Ceratium Test', 'rfdetr_nano', 'preparing', 3]);
        assert.deepEqual({ ...o_training, o_job: null }, { o_job: null, a_a_s_metric: [['epoch', '0/3', '', ''], ['iterations', '—', '', ''], ['loss', '—', '', ''], ['validation', '—', '', '']],
            s_label: 'cancel training', s_role: 'progressbar', s_percent__aria: '0', s_percent: '0% complete', s_percent__style: '0%', s_status: '' });
        // while it runs, another model cannot be chosen and the epochs stay as they are
        assert.deepEqual(await f_v_page(`return [o_test.f_el_button('Model').disabled, o_test.f_el('.ml-model').dataset.tooltip, o_test.f_el('#ml-epoch').disabled];`),
            [true, 'Model · RF-DETR-Nano\nA training is running.', true]);
        // the four numbers lie two by two between the epochs and the bar, inside the window, and nothing in them is cut off
        assert.deepEqual(await f_v_page(`let a_el = [...document.querySelectorAll('.ml-metric')]; let a_o_rect = a_el.map(el => el.getBoundingClientRect());
            let o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect(); let o_epoch = o_test.f_el('#ml-epoch').getBoundingClientRect(); let o_train = o_test.f_el('.ml-train').getBoundingClientRect();
            return [a_o_rect[0].top === a_o_rect[1].top, a_o_rect[2].top === a_o_rect[3].top, a_o_rect[0].left === a_o_rect[2].left, a_o_rect[1].left > a_o_rect[0].right, a_o_rect[2].top > a_o_rect[0].bottom,
                a_o_rect.every(o => o.left >= o_body.left && o.right <= o_body.right && o.top >= o_epoch.bottom && o.bottom <= o_train.top),
                a_el.every(el => [...el.children].every(el_child => el_child.getBoundingClientRect().right <= el.getBoundingClientRect().right))];`), [true, true, true, true, true, true, true]);

        // what the fake worker reports of a training (test/fake_yolo_worker.py of MicroMatic_Server): 4 steps in every epoch, 2.5 of
        // them per second; a loss of 1 / (finished epochs + step / 4), 1 / epoch at the end of an epoch; a validation of 1 - 1 / (epoch + 1).
        // o_training: the tab as it shows a job with n_epoch finished epochs, of n_epoch__total
        let f_n_reported = n => Math.round(n * 1e4) / 1e4;
        let f_check_training = (o_training, s_what, n_epoch__total = 3) => {
            let o_job = o_training.o_job;
            let n_epoch = o_job.n_epoch;
            let s_what__job = s_what + ': ' + JSON.stringify(o_training);
            let [a_s_epoch, a_s_iteration, a_s_loss, a_s_validation] = o_training.a_a_s_metric;
            assert.deepEqual([a_s_epoch, a_s_iteration], [['epoch', (n_epoch + 1) + '/' + n_epoch__total, '', ''], ['iterations', '2.5/second', '', '']], s_what__job);
            // the loss of the step reported last, to three places; "improving" as soon as two epochs can be compared: 1 / 2 is below 1 / 1
            let a_s_loss__possible = [0, 1, 2, 3, 4].map(n_iteration => n_epoch + n_iteration / 4).filter(n => n > 0).map(n => f_n_reported(1 / n).toFixed(3));
            assert.ok(a_s_loss__possible.includes(a_s_loss[1]), s_what__job);
            assert.deepEqual([a_s_loss[0], ...a_s_loss.slice(2)], n_epoch >= 2 ? ['loss', '↑ improving', 'good'] : ['loss', '', ''], s_what__job);
            // the validation of the epoch finished last in percent, and how far it is above the first one of this run
            let n_validation = f_n_reported(1 - 1 / (n_epoch + 1));
            assert.deepEqual(a_s_validation, n_epoch >= 1
                ? ['validation', (n_validation * 100).toFixed(1) + '%', '↑ +' + ((n_validation - 0.5) * 100).toFixed(1) + '% this run', 'good']
                : ['validation', '—', '', ''], s_what__job);
            // the bar says how far the whole training is: finished epochs and the steps of the one that runs
            let a_s_percent__possible = [0, 1, 2, 3, 4].map(n_iteration => String(Math.round((n_epoch + n_iteration / 4) / n_epoch__total * 100)));
            assert.ok(a_s_percent__possible.includes(o_training.s_percent__aria), s_what__job);
            assert.deepEqual([o_training.s_label, o_training.s_role, o_training.s_percent, o_training.s_percent__style, o_training.s_status],
                ['cancel training', 'progressbar', o_training.s_percent__aria + '% complete', o_training.s_percent__aria + '%', ''], s_what__job);
        };
        let f_o_training__in_epoch = async n_epoch => {
            await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'running' && o_test.o_ml.o_job.n_epoch === ${n_epoch} && o_test.o_ml.o_job.n_iteration__per_sec !== null,
                'the training in epoch ${n_epoch + 1}, it is at ' + JSON.stringify(o_test.o_ml.o_job), ${(N_SEC__EPOCH * 3 + 6) * 1000});`);
            return await f_o_training();
        };
        // the first epoch: no epoch is finished, so nothing is validated and nothing can be compared
        f_check_training(await f_o_training__in_epoch(0), 'first epoch');
        // and there is nothing to draw yet
        assert.deepEqual(await f_a_o_curve(), []);

        // ── a click on the bar cancels the training, after a question; "no" lets it run ──
        let s_question__cancel = 'Cancel the training? What it has learned so far is lost.';
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.f_answer_once(false);`);
        await f_click__mouse('cancel training');
        assert.deepEqual([await f_v_page(`await o_test.f_tick(); return [o_test.a_s_dialog.splice(0), o_test.o_ml.o_job.s_status, o_test.o_ml.s_activity];`), (await f_o_job__server()).s_status], [[[s_question__cancel], 'running', ''], 'running']);
        await f_click__mouse('cancel training');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'cancelled' && o_test.o_ml.s_activity === '', 'training cancelled');`);
        o_training = await f_o_training();
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), { ...o_training, o_job: null }, (await f_o_job__server()).s_status, (await f_o_request(o_server, 'GET', '/api/model', { s_token })).v_body.a_o_model.length],
            [[s_question__cancel], { o_job: null, a_a_s_metric: [], s_label: 'train', s_role: '', s_percent__aria: '', s_percent: '', s_percent__style: '', s_status: 'training cancelled' }, 'cancelled', 0]);
        assert.deepEqual(await f_v_page(`return [o_test.f_el_button('Model').disabled, o_test.f_el('#ml-epoch').disabled, o_test.f_el_button('train').disabled, o_test.o_ml.a_o_model.length, o_test.o_ml.s_error];`), [false, false, false, 0, '']);
        // as far as it came, the bar only rose
        let f_a_n_percent = async () => {
            let a_s_text = await f_v_page(`return o_test.f_a_s_text__watched();`);
            // no bar before the training and none after it
            assert.deepEqual([a_s_text[0], a_s_text.at(-1), a_s_text.slice(1, -1).every(s => /^\d+% complete$/.test(s))], ['', '', true], JSON.stringify(a_s_text));
            let a_n_percent = a_s_text.slice(1, -1).map(s => parseInt(s));
            assert.ok(a_n_percent[0] === 0 && a_n_percent.every((n, n_idx) => n <= 100 && (n_idx === 0 || n > a_n_percent[n_idx - 1])), JSON.stringify(a_s_text));
            return a_n_percent;
        };
        assert.ok((await f_a_n_percent()).length >= 2);

        // ── a training that runs to its end: the second and the third epoch have something to compare ──
        // another person of the organisation brings a model of their own meanwhile
        let o_form__model = new FormData();
        o_form__model.set('model', new Blob(['FAKEMODEL weights']), 'from elsewhere.pt');
        o_form__model.set('s_name', 'from elsewhere');
        assert.equal((await f_o_request(o_server, 'POST', '/api/model', { s_token, o_form: o_form__model })).n_status, 201);
        // this one has 5 epochs and may stop early: the fake worker ends it after the third, one epoch after its best validation
        await f_v_page(`await o_test.f_type('#ml-epoch', '5'); o_test.f_el('#ml-early-stop').click(); await o_test.f_tick();`);
        assert.deepEqual([await f_a_v_early_stop(), await f_v_page(`return o_test.o_saved.o_ml_config.b_early_stop;`)], [[true, true, s_tooltip__early_stop], true]);
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.o_state.a_o_toast.length = 0; o_test.f_watch_text('.ml-train-percent');`);
        await f_click__mouse('train');
        f_check_training(await f_o_training__in_epoch(1), 'second epoch', 5);
        // one epoch is finished: every curve has its first point, a dot. the loss on the images the model learns from and on the
        // ones it does not, in one chart; the validation, a share, in a chart of its own that starts at 0. the head of a chart says
        // the values of the epoch finished last; the axis of the epochs spans the whole training.
        assert.deepEqual(await f_a_o_curve(), [
            { a_v_head: ['loss', ['training', '1.000'], ['validation', '0.600']], a_s_line: ['training::1', 'validation::1'], a_s_tick__value: ['0.6', '0.8', '1.0'], a_s_tick__epoch: ['1', '3', '5'] },
            { a_v_head: ['validation', ['', '50.0%']], a_s_line: ['validation::1'], a_s_tick__value: ['0%', '20%', '40%', '60%'], a_s_tick__epoch: ['1', '3', '5'] },
        ]);
        // while it runs "stop early" stays as it is
        assert.deepEqual((await f_a_v_early_stop()).slice(0, 2), [true, false]);
        f_check_training(await f_o_training__in_epoch(2), 'third epoch', 5);
        // two epochs: the dots are lines now
        assert.deepEqual(await f_a_o_curve(), [
            { a_v_head: ['loss', ['training', '0.500'], ['validation', '0.500']], a_s_line: ['training:2:1', 'validation:2:1'], a_s_tick__value: ['0.4', '0.6', '0.8', '1.0'], a_s_tick__epoch: ['1', '3', '5'] },
            { a_v_head: ['validation', ['', '66.7%']], a_s_line: ['validation:2:1'], a_s_tick__value: ['0%', '50%', '100%'], a_s_tick__epoch: ['1', '3', '5'] },
        ]);
        // the charts lie below the four numbers and above the bar, one below the other, inside the window; nothing of them is cut off
        let f_a_b_curve__placed = () => f_v_page(`let a_o_rect = [...document.querySelectorAll('.ml-dock .ml-curve')].map(el => el.getBoundingClientRect());
            let a_o_plot = [...document.querySelectorAll('.ml-dock .ml-curve-plot')].map(el => el.getBoundingClientRect());
            let o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect(); let o_footer = o_test.f_el('.ml-dock .cockpit-footer').getBoundingClientRect();
            let o_above = (o_test.f_el('.ml-metric-grid') || o_test.f_el('#ml-epoch')).getBoundingClientRect();
            return [a_o_rect[0].top >= o_above.bottom, a_o_rect[1].top >= a_o_rect[0].bottom, a_o_rect[1].bottom <= o_footer.top,
                a_o_rect.concat(a_o_plot).every(o => o.left >= o_body.left && o.right <= o_body.right), a_o_plot.map(o => Math.round(o.width) + ' x ' + Math.round(o.height)).join(', '),
                o_test.f_el('.ml-dock-body').scrollHeight <= o_test.f_el('.ml-dock-body').clientHeight];`);
        assert.deepEqual(await f_a_b_curve__placed(), [true, true, true, true, '279 x 104, 279 x 104', true]);
        await f_screenshot('6-tab-training-running');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'done' && o_test.o_ml.a_o_model.length === 2, 'training done', ${(N_SEC__EPOCH * 3 + 8) * 1000});`);
        // the bar rose into the third epoch of five; with the end of the training "train" is back, and the line above it says what was
        // trained, and that the training stopped early
        let a_n_percent = await f_a_n_percent();
        assert.ok(a_n_percent.length >= 3 && a_n_percent.at(-1) >= 40 && a_n_percent.at(-1) <= 60, JSON.stringify(a_n_percent));
        o_training = await f_o_training();
        assert.deepEqual([{ ...o_training, o_job: null }, [o_training.o_job.n_progress_nor, o_training.o_job.b_early_stop, o_training.o_job.n_epoch, o_training.o_job.n_epoch__total],
            await f_v_page(`return [o_test.a_s_dialog.splice(0), o_test.o_state.a_o_toast.map(o => o.s_type + ': ' + o.s_message)];`)],
            [{ o_job: null, a_a_s_metric: [], s_label: 'train', s_role: '', s_percent__aria: '', s_percent: '', s_percent__style: '', s_status: 'trained RF-DETR-Nano-Ceratium Test · stopped early at epoch 3/5' }, [1, true, 3, 5],
                [[s_question__train], ['success: Training finished: model "RF-DETR-Nano-Ceratium Test"']]]);
        // the curves stay when the training has ended: three epochs of five. the loss on the images the model does not learn from was
        // lowest in the second epoch and rose again, while the training loss kept falling.
        let a_o_curve__done = [
            { a_v_head: ['loss', ['training', '0.333'], ['validation', '0.600']], a_s_line: ['training:3:1', 'validation:3:1'], a_s_tick__value: ['0.0', '0.5', '1.0'], a_s_tick__epoch: ['1', '3', '5'] },
            { a_v_head: ['validation', ['', '75.0%']], a_s_line: ['validation:3:1'], a_s_tick__value: ['0%', '50%', '100%'], a_s_tick__epoch: ['1', '3', '5'] },
        ];
        assert.deepEqual([await f_a_o_curve(), await f_a_b_curve__placed()], [a_o_curve__done, [true, true, true, true, '279 x 104, 279 x 104', true]]);
        // the lines end where the training ended, at the third of five epochs: in the middle of the axis. a dot ends each.
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-curve[data-curve="loss"] .ml-curve-plot'); let o_plot = el.getBoundingClientRect();
            let a_el_dot = [...el.querySelectorAll('circle')];
            // the middle of the axis of the epochs: 34 px for the numbers at its left, 9 px free at its right
            let n_x__middle = 34 + (280 - 34 - 9) / 2;
            // a colour as the screen shows it: red, green, blue
            let f_a_n_rgb = s_color => { let o_ctx = document.createElement('canvas').getContext('2d'); o_ctx.fillStyle = s_color; o_ctx.fillRect(0, 0, 1, 1); return [...o_ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
            return [a_el_dot.map(el_dot => { let o_dot = el_dot.getBoundingClientRect(); return Math.abs(o_dot.left + o_dot.width / 2 - o_plot.left - n_x__middle) < 1; }), a_el_dot.map(el_dot => el_dot.getAttribute('r')),
                [...el.querySelectorAll('g[data-series]')].map(el_line => f_a_n_rgb(getComputedStyle(el_line).color)), getComputedStyle(el.querySelector('path')).strokeWidth];`),
            // the colours of the lines are the blue of the visual identity and its orange, a little darker
            [[true, true], ['4', '4'], [[91, 141, 239], [217, 91, 45]], '2px']);
        // the numbers below a chart count epochs: the word stands in front of the first one, and does not run into it
        assert.deepEqual(await f_v_page(`return [...document.querySelectorAll('.ml-dock .ml-curve')].map(el => { let el_caption = el.querySelector('.ml-curve-caption');
            let o_caption = el_caption.getBoundingClientRect(); let o_tick = el.querySelector('.ml-curve-tick text[text-anchor="middle"]').getBoundingClientRect(); let o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect();
            return [el_caption.textContent.trim(), o_caption.right < o_tick.left, o_caption.left >= o_body.left, Math.abs(o_caption.bottom - o_tick.bottom) < 1]; });`),
            [['epoch', true, true, true], ['epoch', true, true, true]]);
        // the cursor on a chart chooses an epoch: a line marks it, and the head says its values. beside the chart again, the last epoch is back
        let f_o_point__epoch = (s_curve, n_epoch) => f_v_page(`let o_plot = o_test.f_el('.ml-curve[data-curve="${s_curve}"] .ml-curve-plot').getBoundingClientRect();
            return { n_x: o_plot.left + 34 + (${n_epoch} - 1) / 4 * (280 - 34 - 9), n_y: o_plot.top + 40 };`);
        let f_a_v_chosen = s_curve => f_v_page(`let el = o_test.f_el('.ml-curve[data-curve="${s_curve}"]');
            return [[...el.querySelectorAll('.ml-curve-value')].map(el_value => el_value.textContent.trim()), el.querySelector('.ml-curve-epoch')?.textContent.trim() ?? '', !!el.querySelector('.ml-curve-crosshair'),
                [...el.querySelectorAll('.ml-curve-tick text[text-anchor="middle"]')].map(el_text => el_text.textContent.trim())];`);
        let f_move_mouse = async o_point => { await f_send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: o_point.n_x, y: o_point.n_y }); await f_v_page('await o_test.f_tick();'); };
        assert.deepEqual(await f_a_v_chosen('loss'), [['0.333', '0.600'], '', false, ['1', '3', '5']]);
        await f_move_mouse(await f_o_point__epoch('loss', 1));
        assert.deepEqual([await f_a_v_chosen('loss'), await f_a_v_chosen('validation')], [[['1.000', '0.600'], '1', true, ['3', '5']], [['75.0%'], '', false, ['1', '3', '5']]]);
        await f_move_mouse(await f_o_point__epoch('loss', 2));
        assert.deepEqual(await f_a_v_chosen('loss'), [['0.500', '0.500'], '2', true, ['1', '3', '5']]);
        // an epoch the training never reached: the last one it finished
        await f_move_mouse(await f_o_point__epoch('loss', 5));
        assert.deepEqual(await f_a_v_chosen('loss'), [['0.333', '0.600'], '3', true, ['1', '5']]);
        await f_move_mouse(await f_o_point__epoch('validation', 1));
        assert.deepEqual([await f_a_v_chosen('loss'), await f_a_v_chosen('validation')], [[['0.333', '0.600'], '', false, ['1', '3', '5']], [['50.0%'], '1', true, ['3', '5']]]);
        await f_move_mouse({ n_x: 300, n_y: 500 });
        assert.deepEqual(await f_a_v_chosen('validation'), [['75.0%'], '', false, ['1', '3', '5']]);
        // with the keyboard on a chart the arrow keys choose the epoch; they are its own (data-key-arrow), so they jog no motor there
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-curve[data-curve="loss"] .ml-curve-plot'); el.focus();
            await o_test.f_key('ArrowLeft', el); let a_s_value__before = [...el.closest('.ml-curve').querySelectorAll('.ml-curve-value')].map(el_value => el_value.textContent.trim());
            await o_test.f_key('ArrowLeft', el); await o_test.f_key('ArrowLeft', el); await o_test.f_key('ArrowRight', el);
            let a_s_value = [...el.closest('.ml-curve').querySelectorAll('.ml-curve-value')].map(el_value => el_value.textContent.trim());
            let a_v = [a_s_value__before, a_s_value, el.hasAttribute('data-key-arrow'), el.getAttribute('role'), el.getAttribute('aria-label')];
            el.blur(); await o_test.f_tick(); return a_v;`),
            [['0.500', '0.500'], ['0.500', '0.500'], true, 'img', 'loss, epoch 2 of 5: training 0.500, validation 0.500. The arrow keys choose another epoch.']);
        assert.deepEqual(await f_a_v_chosen('loss'), [['0.333', '0.600'], '', false, ['1', '3', '5']]);
        // what a chart shows is said by the tooltip of its head
        assert.deepEqual(await f_v_page(`return [...document.querySelectorAll('.ml-dock .ml-curve-head')].map(el => el.dataset.tooltip.split('\\n')[0]);`), ['Loss · draft', 'Validation · draft']);
        await f_screenshot('6-tab-training-curve');
        // the trainings that follow have three epochs again
        await f_v_page(`await o_test.f_type('#ml-epoch', '3');`);
        // the model is named after what it was made from, the base model and the dataset, and knows both
        let a_o_model = (await f_o_request(o_server, 'GET', '/api/model', { s_token })).v_body.a_o_model;
        let o_model__trained = a_o_model.find(o => o.n_id === o_training.o_job.n_o_model_n_id);
        assert.deepEqual([a_o_model.length, o_model__trained.s_name, o_model__trained.s_name__model_base, o_model__trained.n_o_dataset_n_id, o_model__trained.n_cnt__image], [2, 'RF-DETR-Nano-Ceratium Test', 'rfdetr_nano', 1, 5]);
        // in this tab it cannot be chosen: here are the models that can be fine-tuned
        await f_v_page(`await o_test.f_click('Model');`);
        assert.deepEqual((await f_a_a_v_model()).map(a_v => a_v[0]), ['RF-DETR-Medium', 'RF-DETR-Nano', 'RF-DETR-Small', 'YOLOX-S']);

        // ── a model that is not installed is installed by "train"; what goes wrong is said in the window ──
        // the fake worker cannot install YOLOX while this file lies in its working folder
        let s_path__broken = o_server.s_path__data + '/weight/fake_broken_yolox';
        await Deno.writeTextFile(s_path__broken, '');
        await f_v_page(`await o_test.f_choose('YOLOX-S');`);
        let f_o_install = () => f_v_page(`let el = o_test.f_el('.ml-install'); let el_error = o_test.f_el('.ml-job-error');
            return { s_label: el?.querySelector('.cockpit-label').textContent.trim() ?? '', s_text: el?.querySelector('.ml-install-text').textContent.trim() ?? '', s_error: el_error?.textContent.trim() ?? '' };`);
        let f_s_version__yolox = async () => [(await f_o_request(o_server, 'GET', '/api/model_base', { s_token })).v_body.a_o_model_base.find(o => o.s_name === 'yolox_s').s_version__library,
            await f_v_page(`return o_test.o_ml.a_o_model_base.find(o => o.s_name === 'yolox_s').s_version__library;`)];
        let o_training__idle = { o_job: null, a_a_s_metric: [], s_label: 'train', s_role: '', s_percent__aria: '', s_percent: '', s_percent__style: '', s_status: '' };
        let o_install__none = { s_label: '', s_text: '', s_error: '' };
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.o_state.a_o_toast.length = 0;`);
        await f_click__mouse('train');
        // while it installs there are no numbers: the line the installation wrote last instead, and the bar says "installing"
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'installing' && o_test.o_ml.o_job.s_message !== '', 'the installation');`);
        o_training = await f_o_training();
        assert.deepEqual([o_training.o_job.s_name, o_training.o_job.s_name__model_base, { ...o_training, o_job: null }, await f_o_install()], ['YOLOX-S-Ceratium Test', 'yolox_s',
            { ...o_training__idle, s_label: 'cancel training', s_role: 'progressbar', s_percent__aria: '0', s_percent: 'installing', s_percent__style: '0%' },
            { s_label: 'installing YOLOX-S', s_text: 'Collecting loguru==0.8.0', s_error: '' }]);
        assert.deepEqual(await f_a_s_tooltip__mouse('cancel training'), ['Training', 'The bar fills up as the training goes on. A model that is not installed yet is installed first. Click to cancel.']);
        // nothing else can be chosen meanwhile
        assert.deepEqual(await f_v_page(`return [o_test.f_el_button('Model').disabled, o_test.f_el('#ml-epoch').disabled];`), [true, true]);
        await f_screenshot('6-tab-training-installing');
        // the installation fails: what pip said stays in the window, above "train", and can be read to its end
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'error' && o_test.o_state.a_o_toast.length === 1, 'the installation failed', 12000);`);
        let s_error__install = 'YOLOX-S could not be installed. pip ended with code 1: ERROR: No matching distribution found for loguru==0.8.0';
        assert.deepEqual([await f_o_training(), await f_o_install(), await f_v_page(`let a_v = [o_test.a_s_dialog.splice(0), o_test.o_state.a_o_toast.splice(0).map(o => o.s_type + ': ' + o.s_message), o_test.o_ml.s_error,
                o_test.f_el_button('train').disabled, o_test.f_el_button('Model').disabled];
            o_test.o_ml.s_error = ''; return a_v;`), await f_s_version__yolox()], [
            { ...o_training__idle, o_job: (await f_o_job__server()), s_status: 'training failed' }, { ...o_install__none, s_error: s_error__install },
            [[s_question__train], ['error: The training failed. ' + s_error__install], 'The training failed. ' + s_error__install, false, false], [null, null]]);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-job-error'); let o_rect = el.getBoundingClientRect(); let o_body = o_test.f_el('.ml-dock-body').getBoundingClientRect();
            return [el.getAttribute('role'), o_rect.left >= o_body.left && o_rect.right <= o_body.right, o_rect.bottom <= o_test.f_el_button('train').getBoundingClientRect().top,
                el.scrollWidth <= el.clientWidth, getComputedStyle(el).userSelect];`), ['alert', true, true, true, 'text']);
        await f_screenshot('6-tab-training-install-error');

        // "train" again tries again. a click on the bar cancels the installation, after a question of its own.
        await Deno.remove(s_path__broken);
        await f_click__mouse('train');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'installing' && o_test.o_ml.s_activity === '', 'the second installation');`);
        // the error of the training before is gone with it
        assert.equal((await f_o_install()).s_error, '');
        await f_v_page(`o_test.a_s_dialog.length = 0;`);
        await f_click__mouse('cancel training');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'cancelled' && o_test.o_ml.s_activity === '', 'installation cancelled');`);
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), { ...(await f_o_training()), o_job: null }, await f_o_install(), await f_s_version__yolox()],
            [['Cancel the installation? The training does not start.'], { ...o_training__idle, s_status: 'training cancelled' }, o_install__none, [null, null]]);

        // the third time it is installed, and the training starts by itself. the list says that YOLOX-S is installed now.
        await f_click__mouse('train');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'running' && o_test.o_ml.o_job.n_epoch === 1, 'the training after the installation', ${(4 + N_SEC__EPOCH * 2 + 6) * 1000});`);
        o_training = await f_o_training();
        // YOLOX is not validated while it trains: after the first epoch its validation is still a dash
        assert.deepEqual([o_training.a_a_s_metric[0], o_training.a_a_s_metric[3], o_training.s_percent.endsWith('% complete'), await f_o_install(), await f_s_version__yolox()],
            [['epoch', '2/3', '', ''], ['validation', '—', '', ''], true, o_install__none, ['1.2.3', '1.2.3']]);
        // so it has one curve, its training loss: a line alone needs no name, the title of the chart says what it is. and it
        // cannot stop early: "stop early" is still set from the training before, but not for this model, and the job was started without it
        assert.deepEqual([await f_a_o_curve(), (await f_a_v_early_stop()).slice(0, 2), await f_v_page(`return [o_test.o_state.o_ml_config.b_early_stop, o_test.o_ml.o_job.b_early_stop];`)],
            [[{ a_v_head: ['loss', ['', '1.000']], a_s_line: ['training::1'], a_s_tick__value: ['0.9', '1.0', '1.1'], a_s_tick__epoch: ['1', '3'] }], [false, false], [true, false]]);
        await f_v_page(`o_test.a_s_dialog.length = 0;`);
        await f_click__mouse('cancel training');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'cancelled' && o_test.o_ml.s_activity === '', 'training of YOLOX-S cancelled');`);
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), (await f_o_request(o_server, 'GET', '/api/model', { s_token })).v_body.a_o_model.length], [[s_question__cancel], 2]);
        // what a cancelled training has drawn stays until the next one starts
        assert.deepEqual((await f_a_o_curve()).map(o => o.a_v_head[0]), ['loss']);
        await f_v_page(`await o_test.f_click('Model');`);
        assert.deepEqual((await f_a_a_v_model()).at(-1), ['YOLOX-S', 'Megvii · 9.0 M parameters · 640 px · yolox 1.2.3', true]);
        await f_v_page(`await o_test.f_choose('RF-DETR-Nano'); o_test.a_s_dialog.length = 0;`);
        // with a model that is validated "stop early" shows again that it is set; taken away, it stays away
        assert.deepEqual((await f_a_v_early_stop()).slice(0, 2), [true, true]);
        await f_v_page(`o_test.f_el('#ml-early-stop').click(); await o_test.f_tick();`);
        assert.deepEqual([(await f_a_v_early_stop()).slice(0, 2), await f_v_page(`return o_test.o_saved.o_ml_config.b_early_stop;`)], [[false, true], false]);
        await f_check_toast('training');

        // ── tab Inference: a trained model is chosen here, applied to the image, and deleted ──
        await f_click__tab('Inference');
        assert.deepEqual([await f_a_a_s_tab(), await f_v_page(`return o_test.o_saved.o_ml_config.s_tab;`)],
            [[['Dataset', 'Ceratium Test', ''], ['Annotation', '', ''], ['Training', '', ''], ['Inference', '', 'shown']], 'inference']);
        // the model that was just trained is the chosen one
        let f_a_v_model__chosen = () => f_v_page(`return [o_test.f_el('.ml-model .smart-selector-value').textContent.trim(), o_test.o_state.o_ml_config.n_id__model, o_test.o_saved.o_ml_config.n_id__model];`);
        assert.deepEqual(await f_a_v_model__chosen(), ['RF-DETR-Nano-Ceratium Test', o_model__trained.n_id, o_model__trained.n_id]);
        let s_detail__trained = 'RF-DETR Nano · ' + f_s_date_time(o_model__trained.n_ts_ms__created) + ' · 5 images';
        assert.equal(await f_v_page(`return o_test.f_el('.ml-model').dataset.tooltip;`), 'Model · RF-DETR-Nano-Ceratium Test\n' + s_detail__trained + '\nDataset: Ceratium Test');
        // the list says of every model what it was fine-tuned from, when it was made and with how many images.
        // of a model that was brought from elsewhere that number is not known; its base model is the default of the data server.
        await f_v_page(`await o_test.f_click('Model');`);
        assert.deepEqual(await f_a_a_v_model(), [
            ['from elsewhere', 'RF-DETR Nano · ' + f_s_date_time(a_o_model.find(o => o.s_name === 'from elsewhere').n_ts_ms__created) + ' · — images', false],
            ['RF-DETR-Nano-Ceratium Test', s_detail__trained, true],
        ]);
        // a model is deleted here. it is not renamed, and no model file is uploaded
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-popup');
            return [!!el.querySelector('.smart-selector-new'), [...el.querySelectorAll('button')].map(el => el.getAttribute('aria-label')), !!document.querySelector('input[type="file"]')];`),
            [false, ['Close', 'Delete model from elsewhere', 'Delete model RF-DETR-Nano-Ceratium Test'], false]);
        assert.deepEqual(await f_v_page(`let o_list = o_test.f_el('.smart-selector-popup').getBoundingClientRect(); let o_selector = o_test.f_el('.ml-model').getBoundingClientRect();
            let a_o_option = [...document.querySelectorAll('.smart-selector-popup .smart-selector-option')].map(el => el.getBoundingClientRect());
            return [o_list.top === o_selector.bottom + 4, o_list.right <= 1600, o_list.width, a_o_option.every(o => o.top >= o_list.top - 1 && o.bottom <= o_list.bottom + 1)];`), [true, true, 300, true]);
        await f_screenshot('7-model-list');
        // a click on a row chooses the model
        let n_id__model__elsewhere = a_o_model.find(o => o.s_name === 'from elsewhere').n_id;
        await f_v_page(`await o_test.f_choose('from elsewhere');`);
        assert.deepEqual(await f_a_v_model__chosen(), ['from elsewhere', n_id__model__elsewhere, n_id__model__elsewhere]);
        // delete in the list, after the question; "no" keeps the model. the chosen one goes: the newest one takes its place
        await f_v_page(`await o_test.f_click('Model'); o_test.a_s_dialog.length = 0; o_test.f_answer_once(false); await o_test.f_click('Delete model from elsewhere'); await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`return [o_test.a_s_dialog.splice(0), o_test.o_ml.a_o_model.length, o_test.o_ml.s_activity];`), [['Delete the model "from elsewhere"?'], 2, '']);
        await f_v_page(`await o_test.f_click('Delete model from elsewhere'); await o_test.f_wait(() => o_test.o_ml.a_o_model.length === 1 && o_test.o_ml.s_activity === '', 'model deleted');`);
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), await f_a_v_model__chosen(), (await f_a_a_v_model()).map(a_v => a_v[0])],
            [['Delete the model "from elsewhere"?'], ['RF-DETR-Nano-Ceratium Test', o_model__trained.n_id, o_model__trained.n_id], ['RF-DETR-Nano-Ceratium Test']]);
        await f_v_page(`await o_test.f_key('Escape'); await o_test.f_tick();`);
        assert.deepEqual((await f_o_request(o_server, 'GET', '/api/model', { s_token })).v_body.a_o_model.map(o => o.n_id), [o_model__trained.n_id]);
        // the button says what it does: "detect objects", across the window, and its words fit
        assert.deepEqual(await f_v_page(`let el = o_test.f_el_button('detect objects'); let o_rect = el.getBoundingClientRect(); let o_model = o_test.f_el('.ml-model').getBoundingClientRect();
            return [el.textContent.trim(), !!o_test.f_el_button('infer'), el.dataset.tooltip.split('\\n')[0], el.disabled, o_rect.top > o_model.bottom, Math.round(o_rect.width) === Math.round(o_model.width), el.scrollWidth <= el.clientWidth];`),
            ['detect objects', false, 'Detect objects', false, true, true, true]);

        // ── "detect objects" on the live image: what the model finds is drawn on it, nothing is frozen, nothing stored ──
        // while the model is at work the middle of the image says so, and there is nothing to cancel
        await f_v_page(`o_test.f_watch_text('.ml-progress');`);
        await f_click__mouse('detect objects');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_prediction.length === 1 && o_test.f_el('.ml-prediction') && o_test.o_ml.s_activity === '', 'prediction');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_s_text__watched();`), ['', 'detecting objects', '']);
        assert.equal(await f_v_page(`return o_test.f_el('.ml-prediction text').textContent.trim();`), 'ceratium 90%');
        // the stage is there for what the model found only: it lies exactly on the live image, without a frame, and lets the pointer through
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-stage'); let o_style = getComputedStyle(el);
            return [el.classList.contains('ml-stage--live'), o_test.f_a_n_rect('.ml-stage'), o_test.f_a_n_rect('.ml-view'), o_style.pointerEvents, o_style.backgroundColor, !!o_test.f_el('.ml-still'), !!o_test.f_el('.ml-viewer'),
                document.body.classList.contains('ml-viewing'), o_test.o_ml.o_image, o_test.o_ml.b_still, !!document.elementFromPoint(648, 477).closest('.ml-stage')];`),
            [true, [0, 54, 1296, 846], [84, 54, 1128, 846], 'none', 'rgba(0, 0, 0, 0)', false, false, false, null, false, false]);
        // dashed, where the model says the object is (centre 0.5 / 0.5, 0.2 x 0.3 of the image), in the colour of the class with its name
        let f_check_prediction = async (a_n_rect__view, s_what) => {
            let a_v = await f_v_page(`let el = o_test.f_el('.ml-prediction rect'); let o = el.getBoundingClientRect(); let o_style = getComputedStyle(el);
                return [[o.left, o.top, o.width, o.height], o_style.stroke, o_style.strokeDasharray, o_style.fill];`);
            let [n_x, n_y, n_scl_x, n_scl_y] = a_n_rect__view;
            for(let [n_idx, n] of [n_x + 0.4 * n_scl_x, n_y + 0.35 * n_scl_y, 0.2 * n_scl_x, 0.3 * n_scl_y].entries()){
                assert.ok(Math.abs(a_v[0][n_idx] - n) < 1, `${s_what}: ${JSON.stringify(a_v[0])} for the image at ${JSON.stringify(a_n_rect__view)}`);
            }
            assert.deepEqual(a_v.slice(1), ['rgb(230, 25, 75)', '7px, 5px', 'none'], s_what);
        };
        await f_check_prediction([84, 54, 1128, 846], 'prediction on the live image');
        // the tab says how many objects were found
        let f_a_v_prediction = () => f_v_page(`return [o_test.o_ml.a_o_prediction.length, !!o_test.f_el('.ml-prediction'), o_test.f_el('.ml-dock .cockpit-footer [role="status"]')?.textContent.trim() ?? '', o_test.f_el_button('Show predictions')?.getAttribute('aria-pressed') ?? ''];`);
        assert.deepEqual(await f_a_v_prediction(), [1, true, '1 prediction', 'true']);
        assert.equal((await f_a_o_image()).length, 5);
        await f_screenshot('7-inference-live');
        // nothing is drawn by hand on the live image, also not next to a prediction
        await f_drag(0.1, 0.1, 0.3, 0.3);
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_bbox.length, !!document.querySelector('.ml-bbox, .ml-bbox-draft, .ml-crosshair, .ml-cursor-label')];`), [0, false]);
        // the button next to the number hides and shows what the model found
        await f_click__mouse('Show predictions');
        assert.deepEqual(await f_a_v_prediction(), [1, false, '1 prediction', 'false']);
        await f_click__mouse('Show predictions');
        assert.deepEqual(await f_a_v_prediction(), [1, true, '1 prediction', 'true']);

        // ── the wheel zooms the live image at the cursor, at any time: what the model found follows it, and so does the overview ──
        let o_point__live = { n_x: 648, n_y: 477 };
        await f_wheel(o_point__live, -400);
        f_near(await f_v_page(`return o_test.o_state.o_zoom__live.n_scl;`), n_scl__zoom, 'zoom of the live image');
        // the prediction lies on the image the camera layer shows, and nothing of it shows beside the stage
        a_n_rect__view = await f_a_n_rect('.ml-view');
        assert.deepEqual(a_n_rect__view, [Math.round(648 - 564 * n_scl__zoom), Math.round(477 - 423 * n_scl__zoom), Math.round(1128 * n_scl__zoom), Math.round(846 * n_scl__zoom)]);
        assert.deepEqual(await f_v_page(`return o_test.f_a_n_rect__camera();`), a_n_rect__view);
        assert.match(await f_v_page(`return getComputedStyle(document.querySelector('#webcamVideo')).clipPath;`), /^inset\(/);
        await f_check_prediction([648 - 564 * n_scl__zoom, 477 - 423 * n_scl__zoom, 1128 * n_scl__zoom, 846 * n_scl__zoom], 'prediction on the zoomed live image');
        // the overview stands in the bottom right corner of the image, clear of the docked window
        assert.deepEqual(await f_v_page(`let o = o_test.f_el('.zoom-live-minimap').getBoundingClientRect(); return [1296 - o.right, 900 - o.bottom, o_test.f_el('.zoom-live-readout').textContent];`), [16, 16, '2.2×']);
        // the middle button pans
        await f_drag__middle({ n_x: 700, n_y: 500 }, { n_x: 600, n_y: 450 });
        a_n_rect__panned = await f_a_n_rect('.ml-view');
        assert.deepEqual([a_n_rect__panned[0] - a_n_rect__view[0], a_n_rect__panned[1] - a_n_rect__view[1]], [-100, -50]);
        assert.deepEqual(await f_v_page(`return o_test.f_a_n_rect__camera();`), a_n_rect__panned);
        // "whole image" in the overview shows everything again. zooming moves neither X nor Y: the prediction is still there
        await f_v_page(`await o_test.f_click('Whole image');`);
        assert.deepEqual(await f_v_page(`return [o_test.f_a_n_rect('.ml-view'), o_test.f_a_n_rect__camera(), !!o_test.f_el('.zoom-live-minimap'), document.querySelector('#webcamVideo').style.transform];`),
            [[84, 54, 1128, 846], [84, 54, 1128, 846], false, '']);
        assert.deepEqual(await f_a_v_prediction(), [1, true, '1 prediction', 'true']);

        // ── focusing leaves the prediction where it is; X or Y takes it away at once ──
        assert.deepEqual(await f_v_page(`return [await o_test.f_s_move(2, 5), o_test.o_ml.a_o_prediction.length];`), ['moved', 1]);
        assert.deepEqual(await f_v_page(`let s_move = await o_test.f_s_move(0, 10); let n_cnt = o_test.o_ml.a_o_prediction.length; await o_test.f_tick(); return [s_move, n_cnt, !!o_test.f_el('.ml-stage')];`), ['moved', 0, false]);
        assert.deepEqual(await f_a_v_prediction(), [0, false, '', '']);
        await f_v_page(`await o_test.f_click('detect objects'); await o_test.f_wait(() => o_test.f_el('.ml-prediction'), 'prediction again');`);
        assert.deepEqual(await f_v_page(`let o_index = await import('./index.js'); o_index.f_send_esp({ motor: 1, command: 'runContinuous', n_rpm: 5, direction: 'cw' }); await o_test.f_tick();
            return [o_test.o_ml.a_o_prediction.length, !!o_test.f_el('.ml-prediction')];`), [0, false]);
        // the stage moves while the model is asked: the answer belongs to another field of view and is not shown
        await f_v_page(`o_test.f_el_button('detect objects').click(); await o_test.f_s_move(1, 10); await o_test.f_wait(() => o_test.o_ml.s_activity === '', 'the answer of the model');`);
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_prediction.length, o_test.o_ml.s_error];`), [0, '']);
        // while X or Y is moving there is nothing to detect on
        await f_v_page(`o_test.o_state.a_o_motor[1].b_running = true; await o_test.f_click('detect objects'); await o_test.f_wait(() => o_test.o_ml.s_activity === '', 'refused');`);
        assert.match(await f_v_page(`return o_test.o_ml.s_error;`), /X or Y is moving/);
        assert.equal(await f_v_page(`return o_test.o_ml.a_o_prediction.length;`), 0);
        assert.deepEqual(await f_v_page(`o_test.o_state.a_o_motor[1].b_running = false; o_test.a_o_move.length = 0; o_test.o_esp.a_s_command.length = 0; o_test.o_ml.s_error = '';
            return o_test.o_state.a_o_toast.splice(0).map(o => o.s_type + ': ' + o.s_message);`), ['error: The detection failed. X or Y is moving. Wait until the stage stands still.']);

        // ── a stored image opens while the live image shows a prediction: the stage goes into the frame, and the prediction of the live image does not come with it ──
        await f_v_page(`await o_test.f_click('detect objects'); await o_test.f_wait(() => o_test.f_el('.ml-stage--live .ml-prediction') && o_test.o_ml.s_activity === '', 'prediction on the live image');`);
        await f_click__tab('Annotation');
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 6 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-bbox-tag'), 'the image captured last');`);
        assert.deepEqual([await f_v_page(`return ['', '--live'].map(s => !!o_test.f_el('.ml-stage' + s));`), await f_a_n_rect('.ml-stage'), await f_a_n_rect('.ml-view'), await f_a_n_rect('.ml-still'), await f_v_page(`return [o_test.o_ml.a_o_prediction.length, !!o_test.f_el('.ml-prediction')];`)],
            [[true, false], [19, 111, 1126, 770], [69, 111, 1027, 770], [69, 111, 1027, 770], [0, false]]);

        // ── on a stored image what the model finds is shown in the frame and belongs to the image: the motors do not take it away ──
        // the frame stays while the tabs change
        await f_click__tab('Inference');
        assert.deepEqual(await f_a_v_stage(), [true, 6, true, true, true]);
        await f_click__mouse('detect objects');
        await f_v_page(`await o_test.f_wait(() => o_test.f_el('.ml-prediction') && o_test.o_ml.s_activity === '', 'prediction on the stored image');`);
        assert.deepEqual([await f_v_page(`return ['', '--live'].map(s => !!o_test.f_el('.ml-stage' + s));`), await f_a_n_rect('.ml-stage'), (await f_o_head()).s_status, await f_a_v_prediction(), await f_v_page(`return o_test.f_a_s_box();`)],
            [[true, false], [19, 111, 1126, 770], '1 box · 1 prediction', [1, true, '1 prediction', 'true'], ['1ceratium']]);
        await f_check_prediction([19 + (1126 - 770 * 4 / 3) / 2, 111, 770 * 4 / 3, 770], 'prediction on the stored image');
        await f_screenshot('7-inference-stored');
        assert.deepEqual(await f_v_page(`return [await o_test.f_s_move(0, 10), await o_test.f_s_move(1, 10), o_test.o_ml.a_o_prediction.length];`), ['moved', 'moved', 1]);
        // hidden and shown in the frame as on the live image
        await f_click__mouse('Show predictions');
        assert.deepEqual([await f_a_v_prediction(), (await f_o_head()).s_status], [[1, false, '1 prediction', 'false'], '1 box · 1 prediction']);
        await f_click__mouse('Show predictions');
        assert.deepEqual(await f_a_v_prediction(), [1, true, '1 prediction', 'true']);
        // it belongs to this image: the one before has none, and coming back neither
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 5 && o_test.o_ml.s_activity === '', 'the image before');`);
        assert.deepEqual([await f_a_v_prediction(), (await f_o_head()).s_status], [[0, false, '', ''], '2 boxes']);
        await f_click__mouse('Next image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 6 && o_test.o_ml.s_activity === '', 'back');`);
        assert.deepEqual([await f_a_v_prediction(), (await f_o_head()).s_status], [[0, false, '', ''], '1 box']);
        await f_v_page(`await o_test.f_click('detect objects'); await o_test.f_wait(() => o_test.f_el('.ml-prediction') && o_test.o_ml.s_activity === '', 'prediction on the stored image again');`);
        // a prediction is shown and never stored: the image has the box it had. with the frame it goes
        assert.deepEqual(f_a_a_n_bbox((await f_o_image__server(6)).a_o_bbox), [a_n_bbox__moved]);
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);
        assert.deepEqual([await f_a_v_prediction(), await f_a_v_stage()], [[0, false, '', ''], [false, 0, false, false, false]]);

        // ── the last model is deleted: nothing is left to apply ──
        await f_v_page(`o_test.a_s_dialog.length = 0; o_test.a_o_move.length = 0; await o_test.f_click('Model'); await o_test.f_click('Delete model RF-DETR-Nano-Ceratium Test');
            await o_test.f_wait(() => o_test.o_ml.a_o_model.length === 0 && o_test.o_ml.s_activity === '', 'last model deleted'); await o_test.f_key('Escape');`);
        assert.deepEqual([await f_v_page(`return o_test.a_s_dialog.splice(0);`), await f_a_v_model__chosen(), await f_v_page(`return [o_test.f_el_button('detect objects').disabled, o_test.f_el('.ml-model').dataset.tooltip];`),
            (await f_o_request(o_server, 'GET', '/api/model', { s_token })).v_body.a_o_model.length],
            [['Delete the model "RF-DETR-Nano-Ceratium Test"?'], ['no model', 0, 0], [true, 'Model\nA model appears here once it is trained.'], 0]);
        await f_check_toast('inference');

        // ── tab Dataset: "export" says how large the download is going to be, and the archive is downloaded under the name of the dataset ──
        await f_click__tab('Dataset');
        let o_export = await f_check_export(5, 'five images with their boxes');
        // the boxes of every class, over all images of the dataset; the numbers stand flush right, between name and order
        assert.deepEqual(await f_a_s_count(), ['6', '1']);
        assert.deepEqual(await f_v_page(`let a_o_row = [...document.querySelectorAll('.ml-class:not(.ml-class--new)')].map(el => ({
                o_name: el.querySelector('.ml-class-name').getBoundingClientRect(), o_count: el.querySelector('.ml-class-count').getBoundingClientRect(), o_order: el.querySelector('.ml-class-order').getBoundingClientRect() }));
            return [a_o_row.every(o => o.o_count.left >= o.o_name.right && o.o_count.right <= o.o_order.left), new Set(a_o_row.map(o => o.o_count.right)).size,
                getComputedStyle(document.querySelector('.ml-class-count')).textAlign];`), [true, 1, 'right']);
        await f_screenshot('8-tab-dataset');
        await f_v_page(`o_test.o_state.a_o_toast.length = 0; await o_test.f_click('export'); await o_test.f_wait(() => o_test.a_s_download.length === 1 && o_test.o_ml.s_activity === '', 'download');`);
        assert.deepEqual(await f_v_page(`return o_test.o_state.a_o_toast.splice(0).map(o => o.s_type + ': ' + o.s_message);`), ['success: Export of 5 images started. It appears in the downloads of the browser.']);
        // the page only opens a link; the browser itself downloads the archive, without a token
        let s_url__export = await f_v_page(`return o_test.a_s_download[0];`);
        assert.ok(s_url__export.startsWith(o_server.s_url + '/api/export/'));
        let o_response__export = await fetch(s_url__export);
        assert.equal(o_response__export.status, 200);
        assert.match(o_response__export.headers.get('content-disposition'), /filename="Ceratium_Test_\d{4}-\d{2}-\d{2}\.tar"/);
        // it is as large as the button said
        let a_n_byte__tar = new Uint8Array(await o_response__export.arrayBuffer());
        assert.equal(a_n_byte__tar.length, o_export.n_byte);
        // every image is in it with its label file, the images of the focus group in the same part
        let a_o_file = f_a_o_file__from_tar(a_n_byte__tar);
        let f_s_file = s_path => new TextDecoder().decode(a_o_file.find(o => o.s_path === s_path).a_n_byte);
        let o_s_part__by_image = Object.fromEntries(a_o_file.map(o => o.s_path.match(/^images\/(train|val)\/(\d+)\.png$/)).filter(a_s => a_s).map(a_s => [a_s[2], a_s[1]]));
        assert.deepEqual(Object.keys(o_s_part__by_image).sort(), ['2', '3', '4', '5', '6']);
        assert.deepEqual([new Set(['4', '5', '6'].map(s => o_s_part__by_image[s])).size, f_s_file('classes.txt').trim().split('\n')], [1, ['ceratium', 'Luftblase']]);
        // a label file says the boxes of its image as they were drawn with the mouse: number of the class, centre, size
        let f_a_a_n_label = n_id => f_s_file(`labels/${o_s_part__by_image[n_id]}/${n_id}.txt`).trim().split('\n')
            .map(s_line => s_line.split(' ').map(Number)).map(([n_class, ...a_n]) => [n_class, ...a_n.map(n => Math.round(n * 200) / 200)]);
        assert.deepEqual([f_a_a_n_label(2), f_a_a_n_label(3), f_a_a_n_label(5), f_a_a_n_label(6)],
            [[[0, 0.2, 0.25, 0.2, 0.3]], [[1, 0.45, 0.525, 0.3, 0.35]], [[0, ...a_n_bbox__group.slice(1)], [0, ...a_n_bbox__second.slice(1)]], [[0, ...a_n_bbox__moved.slice(1)]]]);

        // ── a class with boxes is deleted only after the question, and its boxes go with it ──
        await f_v_page(`o_test.a_s_dialog.length = 0; await o_test.f_click('Delete class Luftblase'); await o_test.f_wait(() => o_test.o_ml.a_o_class.length === 1 && o_test.o_ml.s_activity === '', 'class deleted');`);
        assert.deepEqual(await f_v_page(`return o_test.a_s_dialog.splice(0);`), ['The class "Luftblase" is used by 1 box. Delete the class and this box?']);
        assert.deepEqual([(await f_o_image__server(3)).a_o_bbox.length, await f_v_page(`return o_test.o_ml.a_o_image.map(o => o.a_o_bbox.length);`), await f_a_s_class(), await f_a_s_count()], [0, [1, 0, 2, 2, 1], ['1 ceratium'], ['6']]);
        // the export is smaller by them
        assert.ok((await f_check_export(5, 'a class and its box deleted')).n_byte < o_export.n_byte);

        // ── the list of slides shows the image taken last from a slide; a slide without an image stays empty ──
        await f_v_page(`await o_test.f_click('Slide'); await o_test.f_wait(() => o_test.f_a_o_option().some(o => o.b_image), 'image in the list');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option().map(o => [o.s_name, o.b_image]);`),
            [['A very very very long name, why', false], ['ceratium1', true]]);
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.smart-selector-popup img'); await el.decode(); let o = el.getBoundingClientRect(); return [o.width, o.height, el.naturalWidth > 0];`), [50, 50, true]);
        await f_screenshot('8-slide-list');
        await f_v_page(`await o_test.f_key('Escape');`);

        // ── renaming the slide renames it on the data server: the images keep their slide ──
        await f_v_page(`await o_test.f_update('slide', 'ceratium1b'); await o_test.f_wait(() => o_test.o_state.a_o_slide[0].s_name === 'ceratium1b' && o_test.o_ml.s_activity === '', 'slide renamed');`);
        assert.deepEqual((await f_o_request(o_server, 'GET', '/api/slide', { s_token })).v_body.a_o_slide.map(o => [o.n_id, o.s_name]), [[a_o_slide[0].n_id, 'ceratium1b']]);
        assert.deepEqual([...new Set((await f_a_o_image()).map(o => o.n_o_slide_n_id))], [a_o_slide[0].n_id]);
        await f_check_export(5, 'slide renamed');

        // ── µm per px and px per step are not measured: the image is stored all the same, without them ──
        await f_click__tab('Annotation');
        await f_v_page(`o_test.o_state.o_calibration.n_um__per_px = 0; o_test.o_state.a_n_step__per_px = [0, 0, 0]; await o_test.f_tick();`);
        assert.deepEqual(await f_v_page(`return [o_test.f_s_bar(), o_test.f_el_button('capture').disabled, !!o_test.o_ml.o_image];`),
            ['{Bresser Erudit} | {10x} | {ceratium1b}', false, false]);
        await f_v_page(`await o_test.f_click('capture'); await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 6 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'image stored without calibration');`);
        assert.equal(await f_v_page(`return o_test.o_ml.s_error;`), '');
        let o_image__unmeasured = (await f_a_o_image()).at(-1);
        let f_a_o_calibration = async () => (await f_o_request(o_server, 'GET', '/api/microscope', { s_token })).v_body.a_o_microscope.flatMap(o => o.a_o_calibration);
        let o_calibration__unmeasured = (await f_a_o_calibration()).find(o => o.n_id === o_image__unmeasured.n_o_calibration_n_id);
        // the objective is still named. what is not measured is empty, not 0.
        assert.deepEqual([o_calibration__unmeasured.s_name, o_calibration__unmeasured.n_px_per_step_x, o_calibration__unmeasured.n_px_per_step_y, o_calibration__unmeasured.n_um_per_px], ['10x', null, null, null]);

        // ── closing the window puts the frame away with it; the live image has the whole screen and zooms as always ──
        assert.deepEqual(await f_a_v_stage(), [true, o_image__unmeasured.n_id, true, true, true]);
        await f_click__mouse('Close ML Training');
        assert.deepEqual(await f_v_page(`return [!!o_test.f_el('.ml-viewer'), !!o_test.f_el('.ml-viewer-backdrop'), !!o_test.f_el('.ml-stage'), !!o_test.f_el('.ml-ask'), !!o_test.f_el('.ml-dock'),
            document.body.classList.contains('ml-viewing'), document.body.classList.contains('ml-docked'), document.querySelector('#webcamVideo').getBoundingClientRect().width];`),
            [false, false, false, false, false, false, false, 1600]);
        await f_wheel({ n_x: 800, n_y: 477 }, -400);
        assert.deepEqual(await f_v_page(`let el = document.querySelector('#webcamVideo'); return [o_test.o_state.o_zoom__live.n_scl > 2, /^translate\\(.+\\) scale\\(2\\.2/.test(el.style.transform), /^inset\\(/.test(el.style.clipPath), !!o_test.f_el('.zoom-live-minimap')];`),
            [true, true, true, true]);
        await f_v_page(`await o_test.f_click('Whole image');`);
        assert.equal(await f_v_page(`return document.querySelector('#webcamVideo').style.transform;`), '');
        // opened again, the window shows the stored image it showed
        await f_v_page(`o_test.o_state.o_panel_visibility.ml_training = true; await o_test.f_wait(() => o_test.f_el('.ml-still'), 'the frame again');`);
        assert.deepEqual([await f_a_v_stage(), await f_a_n_rect('.ml-view'), (await f_o_head()).s_name], [[true, o_image__unmeasured.n_id, true, true, true], [69, 111, 1027, 770], o_image__unmeasured.n_id + '.png']);
        await f_click__mouse('done');
        assert.deepEqual(await f_a_v_ask(), a_v_ask);
        await f_click__mouse('keep');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'live image again');`);
        // one of the two measured: the other one stays empty
        await f_v_page(`o_test.o_state.o_calibration.n_um__per_px = 0.52; await o_test.f_tick();
            await o_test.f_click('capture'); await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 7 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'image stored with one value');`);
        let o_image__half = (await f_a_o_image()).at(-1);
        let o_calibration__half = (await f_a_o_calibration()).find(o => o.n_id === o_image__half.n_o_calibration_n_id);
        assert.deepEqual([o_calibration__half.s_name, o_calibration__half.n_px_per_step_x, o_calibration__half.n_px_per_step_y, o_calibration__half.n_um_per_px], ['10x', null, null, 0.52]);
        assert.notEqual(o_calibration__half.n_id, o_calibration__unmeasured.n_id);
        // a box that was drawn and deleted again: the image was dealt with, and nobody is asked when it is left without a box
        await f_drag(0.2, 0.2, 0.4, 0.4);
        await f_click__mouse('Delete box 1');
        await f_wait_saved();
        await f_click__mouse('Previous image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === ${o_image__unmeasured.n_id} && o_test.o_ml.s_activity === '', 'the image before');`);
        assert.deepEqual([await f_a_v_ask(), (await f_o_image__server(o_image__half.n_id)).a_o_bbox.length], [null, 0]);
        // the two images go again, so that what follows finds the dataset as before. the second one is the image shown: with it the frame goes
        await f_click__mouse('Delete image ' + o_image__half.n_id);
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 6 && o_test.o_ml.s_activity === '', 'image deleted');`);
        assert.deepEqual([await f_a_v_stage(), (await f_o_head()).s_place], [[true, o_image__unmeasured.n_id, true, true, true], '6/6']);
        await f_click__mouse('Delete image ' + o_image__unmeasured.n_id);
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.a_o_image.length === 5 && o_test.o_ml.s_activity === '', 'image deleted');`);
        assert.deepEqual([await f_a_v_stage(), await f_a_v_ask(), (await f_a_o_image()).map(o => o.n_id)], [[false, 0, false, false, false], null, [2, 3, 4, 5, 6]]);
        await f_v_page(`o_test.o_state.o_calibration.n_um__per_px = 0.52; o_test.o_state.a_n_step__per_px = [0.4, 0.5, 0]; o_test.a_s_dialog.length = 0; await o_test.f_tick();`);

        // ── a second dataset: the tab names it, and the list shows the image captured last of each ──
        await f_click__tab('Dataset');
        await f_v_page(`await o_test.f_create('dataset', 'Diatomeen'); await o_test.f_wait(() => o_test.o_ml.a_o_dataset.length === 2 && o_test.o_state.o_ml_config.n_id__dataset === 2 && o_test.o_ml.s_activity === '', 'second dataset');`);
        assert.deepEqual([await f_s_dataset(), (await f_a_a_s_tab())[0], await f_v_page(`return [o_test.o_ml.a_o_class.length, o_test.o_ml.a_o_image.length];`)], ['Diatomeen', ['Dataset', 'Diatomeen', 'shown'], [0, 0]]);
        await f_v_page(`await o_test.f_click('Dataset'); await o_test.f_wait(() => o_test.f_a_o_option().some(o => o.b_image), 'image in the list of datasets');`);
        assert.deepEqual(await f_v_page(`return o_test.f_a_o_option();`), [
            { s_name: 'Ceratium Test', b_active: false, b_image: true },
            { s_name: 'Diatomeen', b_active: true, b_image: false },
        ]);
        await f_v_page(`await o_test.f_key('Escape');`);
        await f_check_toast('export, classes, slides and datasets');

        // ── a dataset without images cannot be trained: the data server says what is missing ──
        await f_click__tab('Training');
        await f_v_page(`o_test.a_s_dialog.length = 0;`);
        await f_click__mouse('train');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.s_error !== '' && o_test.o_ml.s_activity === '', 'training refused');`);
        let a_v_refused = await f_v_page(`o_test.o_ml.s_error = ''; return [o_test.a_s_dialog.splice(0), o_test.o_state.a_o_toast.splice(0).map(o => o.s_type + ': ' + o.s_message), o_test.o_ml.o_job.s_status, o_test.f_el_button('train').disabled];`);
        assert.match(a_v_refused[1][0], /^error: Starting the training failed\. A training needs at least 2 images/);
        assert.deepEqual([a_v_refused[0], a_v_refused[1].length, ...a_v_refused.slice(2)], [['This dataset has 0 images. A good model needs at least 20. Train anyway?'], 1, 'cancelled', false]);
        await f_click__tab('Dataset');

        // ── with 20 images "train" does not ask ──
        // another person of the organisation fills the dataset: a class, 20 images, a box
        let o_class__diatom = (await f_o_request(o_server, 'POST', '/api/dataset/2/class', { s_token, v_json: { s_name: 'diatom' } })).v_body;
        let o_origin = { o_slide: a_o_slide[0], o_calibration: o_microscope.a_o_calibration[0] };
        let a_n_id__image__diatom = [];
        for(let n_it = 0; n_it < 20; n_it++){
            let o_response = await f_o_request(o_server, 'POST', '/api/dataset/2/image', { s_token, o_form: f_o_form__image(o_origin, f_a_n_byte__png(64, 48), { b_done: true }) });
            assert.equal(o_response.n_status, 201);
            a_n_id__image__diatom.push(o_response.v_body.n_id);
        }
        assert.equal((await f_o_request(o_server, 'PUT', '/api/dataset/2/image/' + a_n_id__image__diatom[0], { s_token,
            v_json: { a_o_bbox: [{ n_o_class_n_id: o_class__diatom.n_id, n_trn_x_center_nor: 0.5, n_trn_y_center_nor: 0.5, n_scl_x_nor: 0.2, n_scl_y_nor: 0.2 }] } })).n_status, 200);
        // chosen again, the window knows what the dataset holds now
        let f_choose_dataset = (s_name, n_cnt__image) => f_v_page(`await o_test.f_click('Dataset'); await o_test.f_choose(${JSON.stringify(s_name)});
            await o_test.f_wait(() => o_test.o_ml.a_o_image.length === ${n_cnt__image} && o_test.o_ml.s_activity === '' && o_test.o_ml.a_o_dataset.find(o => o.n_id === o_test.o_state.o_ml_config.n_id__dataset)?.n_cnt__image__done === ${n_cnt__image}, ${JSON.stringify(s_name + ' with ' + n_cnt__image + ' images')});`);
        await f_choose_dataset('Ceratium Test', 5);
        await f_choose_dataset('Diatomeen', 20);

        // ── more images than the list of the frame has room for: it scrolls, and the image that is shown is in sight ──
        await f_click__tab('Annotation');
        assert.equal(await f_s_card(), 'images20/20');
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === ${a_n_id__image__diatom[19]} && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-viewer-item.active img'), 'the last of 20 images');`);
        // [tiles, the list scrolls, the tile of the image shown lies inside the list (the list scrolls by whole pixels, a tile may
        // lie a part of a pixel off), every tile keeps its shape of 4 : 3 beside the scrollbar]
        let f_a_v_strip = () => f_v_page(`let el = o_test.f_el('.ml-viewer-strip'); let o_strip = el.getBoundingClientRect(); let a_o_rect = [...el.querySelectorAll('.ml-viewer-item')].map(el => el.getBoundingClientRect());
            let o_active = el.querySelector('.ml-viewer-item.active').getBoundingClientRect();
            return [a_o_rect.length, el.scrollHeight > el.clientHeight, o_active.top > o_strip.top - 1 && o_active.bottom < o_strip.bottom + 1,
                a_o_rect.every(o => o.width > 100 && o.right <= o_strip.left + el.clientLeft + el.clientWidth && Math.abs(o.width / o.height - 4 / 3) < 0.02)];`);
        assert.deepEqual([await f_a_v_strip(), await f_a_v_place(), await f_a_v_ask()], [[20, true, true, true], [a_n_id__image__diatom[19] + '.png', '', '20/20', ['Previous image']], null]);
        // it scrolls like every list of the application: with the thin scrollbar in its colours
        assert.deepEqual(await f_v_page(`let el = o_test.f_el('.ml-viewer-strip'); let o_style = getComputedStyle(el); let o_style__dock = getComputedStyle(o_test.f_el('.ml-dock-body'));
            return [o_style.overflowY, o_style.scrollbarWidth, o_style.scrollbarColor === o_style__dock.scrollbarColor, o_style__dock.scrollbarWidth];`), ['auto', 'thin', true, 'thin']);
        // a thumbnail is fetched when its tile comes into sight, not for the whole dataset at once: the first tile is far above
        assert.equal(await f_v_page(`return !!document.querySelector('.ml-viewer-item img') && !document.querySelector('.ml-viewer-item:first-child img');`), true);
        await f_screenshot('8-viewer-many-images');
        // scrolled to the top, the first image is opened there; scrolled away again, the pager brings the tile of its image back into sight
        await f_v_page(`o_test.f_el('.ml-viewer-strip').scrollTop = 0; await o_test.f_wait(() => o_test.f_el('.ml-viewer-item:first-child img'), 'the first tile in sight');`);
        await f_click__mouse('Open image ' + a_n_id__image__diatom[0]);
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === ${a_n_id__image__diatom[0]} && o_test.o_ml.s_activity === '', 'the first image');
            let el = o_test.f_el('.ml-viewer-strip'); el.scrollTop = el.scrollHeight; await o_test.f_tick();`);
        assert.deepEqual([(await f_a_v_strip())[2], await f_a_v_place(), await f_v_page(`return o_test.f_a_s_box();`)], [false, [a_n_id__image__diatom[0] + '.png', '', '1/20', ['Next image']], ['1diatom']]);
        await f_click__mouse('Next image');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === ${a_n_id__image__diatom[1]} && o_test.o_ml.s_activity === '', 'the second image');`);
        assert.deepEqual([await f_a_v_strip(), await f_a_v_place()], [[20, true, true, true], [a_n_id__image__diatom[1] + '.png', '', '2/20', ['Previous image', 'Next image']]]);
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);
        assert.equal(await f_a_v_ask(), null);

        await f_click__tab('Training');
        assert.equal(await f_s_model(), 'RF-DETR-Nano');
        await f_v_page(`o_test.a_s_dialog.length = 0;`);
        await f_click__mouse('train');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.n_o_dataset_n_id === 2 && ['preparing', 'running'].includes(o_test.o_ml.o_job.s_status) && o_test.o_ml.s_activity === '', 'training without a question');`);
        assert.deepEqual(await f_v_page(`return [o_test.a_s_dialog.splice(0), o_test.o_ml.o_job.s_name];`), [[], 'RF-DETR-Nano-Diatomeen']);
        await f_click__mouse('cancel training');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_job?.s_status === 'cancelled' && o_test.o_ml.s_activity === '', 'training cancelled');`);
        assert.deepEqual(await f_v_page(`return o_test.a_s_dialog.splice(0);`), [s_question__cancel]);
        // with one image less it asks
        assert.equal((await f_o_request(o_server, 'DELETE', '/api/dataset/2/image/' + a_n_id__image__diatom[19], { s_token })).n_status, 204);
        await f_click__tab('Dataset');
        await f_choose_dataset('Ceratium Test', 5);
        await f_choose_dataset('Diatomeen', 19);
        await f_click__tab('Training');
        await f_v_page(`o_test.f_answer_once(false);`);
        await f_click__mouse('train');
        assert.deepEqual(await f_v_page(`await o_test.f_tick(); return [o_test.a_s_dialog.splice(0), o_test.o_ml.o_job.s_status, o_test.o_ml.s_activity];`),
            [['This dataset has 19 images. A good model needs at least 20. Train anyway?'], 'cancelled', '']);

        // ── boxes that cannot be saved stay on the image, and the head says so; "retry" sends them again ──
        // another person of the organisation deletes the class meanwhile: the window still offers it, the data server refuses its boxes
        assert.equal((await f_o_request(o_server, 'DELETE', `/api/dataset/2/class/${o_class__diatom.n_id}?b_confirm=true`, { s_token })).n_status, 204);
        await f_click__tab('Annotation');
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === ${a_n_id__image__diatom[18]} && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-still'), 'the last of 19 images');`);
        await f_drag(0.3, 0.3, 0.5, 0.5);
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.s_status__save === 'error', 'saving refused');`);
        let f_a_v_refused = async () => [(await f_o_head()).s_status, await f_v_page(`return [!!o_test.f_el_button('retry'), o_test.f_a_s_box(), o_test.o_state.a_o_toast.splice(0).map(o => o.s_type + ': ' + o.s_message)];`), await f_b_head__in_row()];
        let a_v_refused__save = ['1 box · error', [true, ['1diatom'], ['error: Saving the boxes failed. A box refers to a class that is not in this dataset.']], true];
        assert.deepEqual(await f_a_v_refused(), a_v_refused__save);
        await f_screenshot('8-viewer-save-error');
        await f_click__mouse('retry');
        await f_v_page(`await o_test.f_wait(() => o_test.o_state.a_o_toast.length === 1 && o_test.o_ml.s_status__save === 'error', 'refused again');`);
        assert.deepEqual(await f_a_v_refused(), a_v_refused__save);
        // without the box there is nothing to refuse
        await f_click__mouse('Delete box 1');
        await f_wait_saved();
        assert.deepEqual([(await f_o_head()).s_status, await f_v_page(`o_test.o_ml.s_error = ''; return !!o_test.f_el_button('retry');`)], ['0 boxes · saved', false]);
        await f_click__mouse('done');
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.b_still && o_test.o_ml.s_activity === '', 'closed');`);

        // ── a dataset is deleted in the list, after its name is typed; a wrong name deletes nothing ──
        await f_click__tab('Dataset');
        await f_v_page(`window.s_answer__prompt = 'diatomeen'; await o_test.f_click('Dataset'); await o_test.f_click('Delete dataset Diatomeen'); await o_test.f_tick();`);
        assert.match(await f_v_page(`return o_test.a_s_dialog.splice(0).join(' | ');`), /^Delete the dataset "Diatomeen" with its 19 images\? .*Type the name of the dataset to delete it: \| The name does not match/s);
        assert.equal(await f_v_page(`return o_test.o_ml.a_o_dataset.length;`), 2);
        await f_v_page(`window.s_answer__prompt = 'Diatomeen'; await o_test.f_click('Delete dataset Diatomeen'); await o_test.f_wait(() => o_test.o_ml.a_o_dataset.length === 1 && o_test.o_ml.s_activity === '', 'dataset deleted');
            window.s_answer__prompt = undefined; await o_test.f_key('Escape');`);
        // it was the chosen one: the dataset that is left takes its place, with its classes, its images and the size of its export
        assert.deepEqual([await f_s_dataset(), (await f_a_a_s_tab())[0], await f_a_s_class(), await f_v_page(`return [o_test.o_ml.a_o_image.length, o_test.o_saved.o_ml_config.n_id__dataset];`)],
            ['Ceratium Test', ['Dataset', 'Ceratium Test', 'shown'], ['1 ceratium'], [5, 1]]);
        await f_check_export(5, 'the dataset that is left');
        assert.deepEqual((await f_o_request(o_server, 'GET', '/api/dataset', { s_token })).v_body.a_o_dataset.map(o => o.s_name), ['Ceratium Test']);

        await f_check_toast('the second dataset');

        // ── reload: the session is restored and shown in the top bar, no login screen, the window closed ──
        await f_open_page();
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_person && o_test.o_ml.a_o_image.length === 5, 'session restored');`);
        assert.equal(await f_v_page(`return o_test.f_el('.ml-account').dataset.tooltip;`), 'privat1\njonas');
        assert.equal(await f_v_page(`return !!o_test.f_el('.login') || !!o_test.f_el('.ml-dock') || !!o_test.f_el('.ml-stage') || !!o_test.f_el('.ml-viewer');`), false);

        // ── the session ends on the server (restart, idle time): the login screen is back ──
        let s_token__page = await f_v_page(`return localStorage.getItem('omm.dataserver.s_token');`);
        assert.equal((await f_o_request(o_server, 'POST', '/api/logout', { s_token: s_token__page })).n_status, 204);
        await f_v_page(`await (await import('./o_ml.module.js')).f_refresh_status();
            await o_test.f_wait(() => !o_test.o_ml.o_person && o_test.f_el('.login'), 'login is back');`);
        assert.equal(await f_v_page(`return localStorage.getItem('omm.dataserver.s_token');`), null);
        assert.match(await f_v_page(`return o_test.o_state.a_o_toast.map(o => o.s_message).join();`), /session of the data server has ended/);

        // ── login again: the window opens with the tab it showed last ──
        await f_v_page(`o_test.o_state.a_o_toast.length = 0; o_test.o_state.o_ml_config.s_tab = 'annotation';
            await o_test.f_type('.login input[type="text"]', 'jonas'); o_test.f_el('#login-eula-accept').click(); await o_test.f_tick(); await o_test.f_click('Login');
            await o_test.f_wait(() => o_test.o_ml.o_person && o_test.o_ml.a_o_image.length === 5, 'logged in again');
            o_test.o_state.o_panel_visibility.ml_training = true; await o_test.f_wait(() => o_test.f_el_button('Images') && o_test.f_el('.ml-thumbnail img'), 'dock');`);
        assert.deepEqual([await f_a_a_s_tab(), await f_s_card()], [[['Dataset', 'Ceratium Test', ''], ['Annotation', '', 'shown'], ['Training', '', ''], ['Inference', '', '']], 'images5/5']);

        // ── logout with its own button: a box that is not saved yet is saved first, then nothing of the session is left ──
        await f_click__mouse('Images');
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.o_image?.n_id === 6 && o_test.o_ml.s_activity === '' && o_test.f_el('.ml-bbox-tag'), 'the image captured last');`);
        await f_drag(0.6, 0.1, 0.8, 0.3);
        // the click comes before the hand has rested long enough for the box to be saved by itself
        assert.deepEqual(await f_v_page(`o_test.a_s_dialog.length = 0; let a_v = [o_test.o_ml.a_o_bbox.length, o_test.o_ml.s_status__save]; o_test.f_el_button('Log out').click(); return a_v;`), [2, 'saving']);
        await f_v_page(`await o_test.f_wait(() => !o_test.o_ml.o_person && o_test.f_el('.login'), 'logged out');`);
        assert.deepEqual(await f_v_page(`return o_test.a_s_dialog.splice(0);`), ['Log out jonas?']);
        assert.deepEqual(f_a_a_n_bbox((await f_o_image__server(6)).a_o_bbox), [a_n_bbox__moved, [1, 0.7, 0.2, 0.2, 0.2]]);
        assert.deepEqual(await f_v_page(`let o_ml = o_test.o_ml;
            return [localStorage.getItem('omm.dataserver.s_token'), o_ml.o_organisation, o_ml.a_o_dataset.length, o_ml.a_o_class.length, o_ml.a_o_image.length, o_ml.a_o_model.length, o_ml.a_o_model_base.length,
                o_ml.o_image, o_ml.b_still, o_ml.a_o_bbox.length, o_ml.a_o_prediction.length, o_ml.o_export, o_ml.o_job, Object.keys(o_ml.o_s_url__thumbnail).length,
                !!o_test.f_el('.ml-viewer'), !!o_test.f_el('.ml-stage'), document.body.classList.contains('ml-viewing'), !!o_test.f_el('.ml-account')];`),
            [null, null, 0, 0, 0, 0, 0, null, false, 0, 0, null, null, 0, false, false, false, false]);
        // the next login starts empty and asks for the EULA again
        assert.deepEqual(await f_v_page(`return [o_test.f_el('.login input[type="text"]').value, o_test.f_el('#login-eula-accept').checked];`), ['', false]);
        // skipped, the window has nothing to show but the way to the login screen: no tab, no dataset, no image
        await f_v_page(`await o_test.f_click('skip');`);
        assert.equal(await f_v_page(`return !!o_test.f_el_button('Login screen') && !document.querySelector('.ml-dock [role="tab"]') && !o_test.f_el('.ml-dock .ml-dataset') && !o_test.f_el_button('capture') && !o_test.f_el('.ml-stage');`), true);

        // ── closing the window gives the whole screen back to the image ──
        await f_v_page(`await o_test.f_click('Close ML Training');`);
        assert.equal(await f_v_page(`return document.body.classList.contains('ml-docked') || !!o_test.f_el('.ml-dock');`), false);
        assert.equal(await f_v_page(`return document.querySelector('#webcamVideo').getBoundingClientRect().width;`), 1600);

        // ── every start without a session shows the login screen, also after "skip" ──
        await f_open_page();
        await f_v_page(`await o_test.f_wait(() => o_test.o_ml.b_probed && o_test.f_el('.login'), 'login screen at the start');`);
        await f_screenshot('9-login-screen');
        // another account: the data server knows its organisation, nothing of privat1 is in it
        await f_v_page(`await o_test.f_type('.login input[type="text"]', 'anna'); o_test.f_el('#login-eula-accept').click(); await o_test.f_tick(); await o_test.f_click('Login');
            await o_test.f_wait(() => o_test.o_ml.o_person && !o_test.f_el('.login') && o_test.o_ml.s_activity === '', 'logged in as anna');`);
        assert.equal(await f_v_page(`return o_test.f_el('.ml-account').dataset.tooltip;`), 'privat2\nanna');
        assert.deepEqual(await f_v_page(`return [o_test.o_ml.a_o_dataset.length, o_test.o_ml.a_o_model.length, o_test.o_ml.a_o_image.length, o_test.o_ml.o_job];`), [0, 0, 0, null]);
        await f_v_page(`o_test.f_check();`);
        await f_send('Browser.close');
    } finally {
        try { o_socket?.close(); } catch { /* closed already */ }
        try { o_chrome?.kill('SIGKILL'); } catch { /* ended already */ }
        await o_chrome?.status;
        await o_server__static.shutdown();
        await o_server.f_stop();
        await Deno.remove(s_path__profile, { recursive: true }).catch(() => {});
    }
});
