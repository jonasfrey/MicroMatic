import { f_set_camera_crop_provider, f_s_camera_crop_key } from './camera_frame.module.js';
import { f_o_motion_config } from './motion_detection.module.js';
import { o_component__motion_detection } from './o_component__motion_detection.js';
import { f_o_manual_speed } from './manual_speed.module.js';
import { o_component__manual_speed } from './o_component__manual_speed.js';
import { o_component__motor_readout } from './o_component__motor_readout.js';
import { o_component__hardware } from './o_component__hardware.js';
import { o_component__actions } from './o_component__actions.js';
import { f_install_control_catalog } from './control_catalog.module.js';
import { f_a_control_effects } from './control_effects.module.js';
import { f_wait_for_esp_status } from './serial_handshake.module.js';
import { f_s_hint__port_not_chosen, f_s_error__serial_connect } from './serial_hint.module.js';
import { f_o_hardware_led_config } from './hardware_led.module.js';
import { f_o_size__default, f_o_size } from './scale_calibration.module.js';
import { f_b_command__refused } from './view_hold.module.js';
import { o_promise__identity, f_end_loading_screen } from './loading_screen.module.js';
import { createApp, reactive, watch, markRaw } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import {
    a_o_model,
    f_o_toast,
    f_s_name_table__from_o_model,
    o_sfunexposed__f_v_crud__indb,
    a_o_sfunexposed,
    f_o_wsmsg
} from './constructors.module.js';

import { o_component__toolbar } from './o_component__toolbar.js';
import { o_component__webcam } from './o_component__webcam.js';
import { o_component__jog } from './o_component__jog.js';
import { o_component__map } from './o_component__map.js';
import { o_component__gamepad } from './o_component__gamepad.js';
import { o_component__scan } from './o_component__scan.js';
import { o_component__camera_setting } from './o_component__camera_setting.js';
import { o_component__led_setting } from './o_component__led_setting.js';
import { o_component__macro } from './o_component__macro.js';
import { o_component__auto_move } from './o_component__auto_move.js';
import { o_component__autostitch } from './o_component__autostitch.js';
import { f_o_filter__default } from './o_component__filter.js';
import { o_component__calibration_overlay } from './o_component__calibration_overlay.js';
import { o_component__scale } from './o_component__scale.js';
import { o_component__focus_step } from './o_component__focus_step.js';
import { o_component__focus } from './o_component__focus.js';
import { o_component__focus_stack } from './o_component__focus_stack.js';
import { o_component__zoom_live } from './o_component__zoom_live.js';
import { f_o_zoom_live__fit } from './zoom_live.module.js';
import { o_component__record } from './o_component__record.js';
import { o_component__recording_library } from './o_component__recording_library.js';
import { o_component__video } from './o_component__video.js';
import { f_o_config__default, f_b_recording__server } from './o_recording.module.js';
import { f_o_video_config__default } from './o_video.module.js';
import { o_component__backlash } from './o_component__backlash.js';
import { o_component__slide_library } from './o_component__slide_library.js';
import { o_component__setup } from './o_component__setup.js';
import { o_component__hardware_led } from './o_component__hardware_led.js';
import { o_component__page_control } from './o_component__page_control.js';
import { o_component__stats } from './o_component__stats.js';
import { o_component__about } from './o_component__about.js';
import { o_component__credit } from './o_component__credit.js';
import { o_component__ml_training } from './o_component__ml_training.js';

// ─── Statistics (client-side, derived from the ESP status stream) ──

let f_o_motor__stat = function() {
    return {
        n_step__since_halt: 0,   // steps driven since the motor last halted (trip odometer)
        n_step__last_run: 0,     // steps driven in the most recently completed run
        n_step__session: 0,      // total steps driven since connect
        n_ms__run_since_halt: 0, // motor on-time since the last halt
        n_ms__run_session: 0,    // total motor on-time since connect
        n_cnt__halt: 0,          // number of halts (stop / move complete)
        n_cnt__reversal: 0,      // number of direction reversals
        n_rpm__max: 0,           // peak rpm observed
        n_position__prev: 0,     // previous position (for step-delta tracking)
        n_ts_ms__run_start: 0,   // timestamp when the current run started
        s_direction__prev: '',   // previous direction (for reversal detection)
        b_running__prev: false,  // previous running state (for halt detection)
        b_position__init: false, // first position sample must not count as steps
    };
};

// ─── Global reactive state ─────────────────────────────────────────

let o_state = reactive({
    // app server connection
    b_connected__server: false,

    // DB-backed data
    a_o_setting: [],
    // true once the stored settings have arrived and are applied to this state
    b_applied__setting: false,
    a_o_wsclient: [],
    a_o_model,

    // project / slide library (current selection, in-memory)
    n_id__project__current: 0,
    n_id__slide__current: 0,

    // ESP32 connection
    b_connected__esp: false,
    b_connecting__esp_serial: false,
    s_error__esp_serial: '',
    // what to check when the list of USB devices was closed without a choice
    s_hint__esp_serial: '',
    b_available__serial: (typeof navigator !== 'undefined') && ('serial' in navigator),
    s_port__esp: '',            // USB serial port path/name when connected via Web Serial

    // motor state from ESP32 status messages
    a_o_motor: [
        { n_rpm: 0, s_direction: 'cw', b_running: false, n_position: 0, s_mode: 'idle', n_step__remaining: 0, n_step__backlash: 0, b_compensating: false },
        { n_rpm: 0, s_direction: 'cw', b_running: false, n_position: 0, s_mode: 'idle', n_step__remaining: 0, n_step__backlash: 0, b_compensating: false },
        { n_rpm: 0, s_direction: 'cw', b_running: false, n_position: 0, s_mode: 'idle', n_step__remaining: 0, n_step__backlash: 0, b_compensating: false },
        { n_rpm: 0, s_direction: 'cw', b_running: false, n_position: 0, s_mode: 'idle', n_step__remaining: 0, n_step__backlash: 0, b_compensating: false },
    ],

    // statistics overlay (per-motor odometer / run-time counters)
    a_o_motor__stat: [
        f_o_motor__stat(),
        f_o_motor__stat(),
        f_o_motor__stat(),
    ],
    o_stat__session: {
        n_ts_ms__start: Date.now(),
        n_step__session: 0,
        n_ms__run_session: 0,
        n_cnt__halt: 0,
    },

    b_axis_assignment__circle: false,
    o_motor__axis: { x: 0, y: 1, z: 2 },
    o_focus__probe: null,

    // jog settings
    n_rpm__jog: 5.0,
    n_rpm__focus_jog: 0.5,
    o_mapping__w: { s_motor: '1', s_dir: 'cw' },
    o_mapping__s: { s_motor: '1', s_dir: 'ccw' },
    o_mapping__a: { s_motor: '0', s_dir: 'ccw' },
    o_mapping__d: { s_motor: '0', s_dir: 'cw' },
    o_mapping__q: { s_motor: '2', s_dir: 'ccw' },
    o_mapping__e: { s_motor: '2', s_dir: 'cw' },
    // right mouse button: z axis, s_dir is the direction above the image center
    o_mapping__mouse_right: { s_motor: '2', s_dir: 'cw' },

    // mouse jog (on by default, motors only run while the left button is held)
    b_enabled__mouse_jog: true,

    // Pixel rectangles keyed by USB device and native capture resolution.
    o_hardware_crop: {},

    // image filter (webgl processing of the webcam image)
    o_filter: f_o_filter__default(),

    // flat-field ("dust remove") correction — metadata only; the heavy pixel
    // buffers live in o_flatfield.module.js outside the reactive proxy.
    o_flat_field: {
        b_active: false,
        b_loaded: false,
        s_path_flat: '',
        n_scl_x: 0,
        n_scl_y: 0,
        a_n_mean__channel: [0, 0, 0],
        n_ms__created: 0,
        o_camera__flat: null,
    },

    // zoom of the live image itself (wheel on the image, see zoom_live.module.js).
    // view state only: not saved, a reload shows the whole image again
    o_zoom__live: f_o_zoom_live__fit(),

    // recording (time-lapse / video).  the engine in o_recording.module.js
    // keeps this live for the panel, the toolbar badge and the sessions library.
    o_record: {
        b_running: false,
        b_pause: false,
        b_encoding: false,
        s_status: 'idle',
        s_message: '',
        s_error: '',
        s_path_folder: '',
        s_path_media: '',
        n_its__frame: 0,
        n_its__frame__done: 0,
        n_its__position: 0,
        n_idx__position: 0,
        n_ts_ms__start: 0,
        n_ts_ms__next: 0,
        n_free__byte: null,
        n_sz__est__byte: 0,
        o_frame__last: null,
        a_s_warn: [],
        a_o_recording: [],
        o_camera__probe: null,
        b_wake_lock: false,
    },
    o_record_config: f_o_config__default(),

    // real-time video (MediaRecorder): record / burst / pre-roll
    o_video: {
        b_recording: false,
        b_preroll: false,
        b_burst: false,
        s_status: 'idle',
        s_message: '',
        s_error: '',
        s_path_folder: '',
        s_path_media: '',
        s_mime: '',
        n_sec__elapsed: 0,
        n_sec__buffered: 0,
        n_sz__byte: 0,
        n_chunk: 0,
        n_chunk__uploaded: 0,
    },
    o_video_config: f_o_video_config__default(),

    // calibration profile: timestamps + recorded results per step. a single
    // profile (single objective for now) — staleness is derived from these
    // timestamps and the camera snapshot they were taken under.
    o_calibration: {
        n_ts_ms__camera: 0,
        a_n_ts_ms__backlash: [0, 0, 0],  // per motor
        n_ts_ms__flat: 0,
        n_ts_ms__focus: 0,              // focus step / DoF (tool pending)
        n_ts_ms__scale: 0,              // µm/px (Size window)
        o_camera__baseline: null,
        o_camera__scale: null,          // camera image size the µm/px value was stored for
        o_scale__record: null,          // how µm/px was measured: points, known distance, snapshot path
        n_step__focus: 0,
        n_um__per_px: 0,
    },

    // Size window: remembered known distance and the reference overlays (grid,
    // ruler, object) drawn over the live image
    o_size: f_o_size__default(),

    // live slide-map localizer
    b_running__locate: false,
    // selected map for localization, shared between the Map panel and the toolbar
    s_path_map__current: '',
    // scanned map files listed by the server (locate_list_maps), merged with the
    // DB-linked maps for the current slide
    a_o_map__scanned: [],

    // UI
    o_motion_detection: f_o_motion_config(),
    o_panel_visibility: { motion_detection: false, setup: false, map: false, gamepad: false, slide_library: false, scan: false, camera_setting: false, led_setting: false, macro: false, auto_move: false, autostitch: false, calibration: false, focus: false, focus_step: false, focus_stack: false, scale: false, stats: false, record: false, recording_library: false, video: false, ml_training: false, about: false, credit: false },
    o_key_held: {},

    // ML Training window: what the workstation remembers between sessions.
    // the data itself lives on the data server (o_ml.module.js)
    o_ml_config: {
        n_id__dataset: 0,
        n_id__model: 0,
        n_epoch: 50,
        // "stop early": a training ends before its last epoch once the validation no longer gets better.
        // off unless it is set: with few images the validation often stays at 0 for the first epochs,
        // and a training that waits for a better one would end before the model has learned anything.
        b_early_stop: false,
        // the base model "train" fine-tunes; '' until the data server has listed them
        s_name__model_base: '',
        // the tab of the window that is shown: 'dataset' | 'annotation' | 'training' | 'inference'
        s_tab: 'dataset',
        // focus layers of a capture (ml_focus_layer.module.js): how many, and the motor steps between two of them
        n_cnt__focus_layer: 1,
        n_step__focus_layer: 20,
    },

    // microscope and objective in the top bar, the chosen one of each
    // (microscope.module.js); an objective has n_o_microscope_n_id
    o_microscope_config: {
        a_o_microscope: [],
        a_o_objective: [],
        n_id__microscope: 0,
        n_id__objective: 0,
    },

    // scan
    b_scanning: false,

    // backlash compensation (per motor)
    a_n_step__backlash: [0, 0, 0],
    // calibrated steps per camera pixel (per motor), written by the backlash run
    a_n_step__per_px: [0, 0, 0],

    // webcam
    s_id__webcam_device: '',
    a_o_device__webcam: [],
    b_streaming__webcam: false,
    // { s_title, s_detail } while no camera image can be shown and the reason is known, else null
    o_error__webcam: null,
    // why WebGL cannot draw on the live image right now, '' while it can (o_component__filter.js)
    s_error__gpu: '',

    // USB (UVC) camera hardware settings — one shared object so the toolbar
    // quick bar and the Camera panel always show the same numbers.
    // o_capability mirrors track.getCapabilities(), the rest mirror track.getSettings().
    o_camera: {
        s_device_id: '',
        n_width: 0,
        n_height: 0,
        n_frame_rate: 0,
        // what the server knows about this camera through v4l2 (linux), see f_o_camera_device
        s_path__device: '',
        a_o_mode: [],
        a_o_control: [],
        b_applying_resolution: false,
        s_error__resolution: '',
        s_error__setting: '',
        b_active: false,
        b_loaded: false,
        n_ts_ms__apply: 0,
        o_capability: {},
        s_mode__exposure: 'manual',
        s_mode__white_balance: 'continuous',
        n_time__exposure: 0,
        n_temperature__color: 4000,
    },
    // capture feedback: bumped each time a frame is grabbed so the live
    // preview can show a short, subtle flash
    n_cnt__capture_flash: 0,

    // gamepad
    a_o_gamepad: [],
    n_index__gamepad: -1,
    o_input__gamepad: null,
    b_enabled__gamepad: true,
    b_armed__gamepad: false,
    s_error__gamepad: '',
    s_status__gamepad: 'Waiting for controller',
    s_name__gamepad: '',
    b_connected__gamepad: false,

    // toast
    a_o_toast: [],
    n_ts_ms_now: Date.now(),

    // macro recording/playback
    b_recording__macro: false,
    b_playing__macro: false,
    b_loop__macro: false,
    a_o_command__macro: [],
    n_ts_ms__macro_last: 0,

    // Setup overlay state
    o_config__hardware_led: f_o_hardware_led_config(),
    o_hardware_led: null,
    s_error__hardware_led: '',
    a_o_pin_config: [
        { s_name: 'Motor 1', n_pin1: 4, n_pin2: 5, n_pin3: 6, n_pin4: 7 },
        { s_name: 'Motor 2', n_pin1: 15, n_pin2: 16, n_pin3: 17, n_pin4: 18 },
        { s_name: 'Motor 3', n_pin1: 8, n_pin2: 3, n_pin3: 46, n_pin4: 9 },
    ],
    b_flashing: false,
    s_flash_output: '',
    s_flash_status: 'idle',
    b_detected__esp_usb: false,
    s_port__esp_usb: '',
});

f_set_camera_crop_provider((n_scl_x, n_scl_y) => o_state.o_hardware_crop?.[
    f_s_camera_crop_key(o_state.s_id__webcam_device || o_state.o_camera?.s_device_id, n_scl_x, n_scl_y)
]);

// ─── App server WebSocket (template pattern) ────────────────────────

let o_socket = null;
let a_f_handler = [];

let f_register_handler = function(f_handler) {
    a_f_handler.push(f_handler);
    return function() {
        let n_idx = a_f_handler.indexOf(f_handler);
        if (n_idx !== -1) a_f_handler.splice(n_idx, 1);
    };
};

let f_send_wsmsg_with_response = async function(o_wsmsg, n_ms_timeout = 0){
    return new Promise(function(resolve, reject) {
        let o_request_socket = o_socket;
        let n_timer;
        let f_cleanup = function() {
            f_unregister();
            clearTimeout(n_timer);
            o_request_socket.removeEventListener('close', f_closed);
        };
        let f_closed = function() {
            f_cleanup();
            reject(new Error('Server connection closed. Reconnect and try again.'));
        };
        let f_unregister = f_register_handler(function(o_wsmsg2){
            if(o_wsmsg2.s_uuid === o_wsmsg.s_uuid){
                f_cleanup();
                resolve(o_wsmsg2);
            }
        });
        o_request_socket.addEventListener('close', f_closed);
        if (n_ms_timeout) n_timer = setTimeout(function() {
            f_cleanup();
            reject(new Error('Server request timed out. Try again when the firmware build finishes.'));
        }, n_ms_timeout);
        try { o_request_socket.send(JSON.stringify(o_wsmsg)); }
        catch (o_error) { f_cleanup(); reject(o_error); }
    });
};

// ─── One page at a time ─────────────────────────────────────────────
// the camera and the serial port of the microscope serve one page of the
// application. the app server says whether another page runs it already
// (page_running.module.js): 'asking' until it has answered, then 'running' or 'blocked'.
let s_state__page = 'asking';
// an app server that does not know the question never answers it: the page runs, as it always did
let N_MS__PAGE_ANSWER = 1000;

// in place of the application, over the whole page. draft: Jonas asked for it (29.11.2026), it is not drawn.
let f_show_page_blocked = async function(){
    // the colours and fonts of the visual identity are on the page before the message shows
    await o_promise__identity;
    let el = document.createElement('div');
    el.className = 'page-blocked';
    el.setAttribute('role', 'alert');
    el.innerHTML = `
        <h1>The app is already running in a different tab or browser.</h1>
        <p>Close it there, then reload this page.</p>
        <button class="btn-small" type="button">reload</button>
        <p class="page-blocked-draft">draft</p>`;
    el.querySelector('button').addEventListener('click', function(){ window.location.reload(); });
    document.body.append(el);
    f_end_loading_screen();
};

let f_connect = async function() {
    return new Promise(function(resolve, reject) {
        try {
            let s_protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            o_socket = new WebSocket(s_protocol + '//' + window.location.host);

            o_socket.onopen = async function() {
                o_state.b_connected__server = true;
                console.log('app server websocket connected');

                let o_resp = await f_send_wsmsg_with_response(
                    f_o_wsmsg(
                        'hello_from_client',
                        { s_message: 'Hello from client!' }
                    )
                )
                console.log(o_resp)
                // a page that is blocked stays so until it is loaded again
                if(s_state__page !== 'blocked'){
                    try {
                        let o_resp__page = await f_send_wsmsg_with_response(f_o_wsmsg('page', { s_state: s_state__page }), N_MS__PAGE_ANSWER);
                        s_state__page = o_resp__page.v_data.b_running ? 'running' : 'blocked';
                    } catch {
                        s_state__page = 'running';
                    }
                }
                resolve();
            };

            o_socket.onmessage = function(o_evt) {
                let o_data = JSON.parse(o_evt.data);

                // init message
                if(o_data.s_type === 'init'){
                    return;
                }

                // model data broadcast
                if(o_data?.o_model){
                    let s_name_table = f_s_name_table__from_o_model(o_data.o_model);
                    o_state[s_name_table] = o_data.v_data;
                    // when settings arrive, apply them to reactive state
                    if(s_name_table === 'a_o_setting'){
                        f_apply_setting_from_db();
                    }
                    if(s_name_table === 'a_o_slide'){
                        f_apply_library_current_from_db();
                    }
                    return;
                }

                // toast
                if(o_data.s_type === 'toast'){
                    o_state.a_o_toast.push(o_data.v_data);
                    return;
                }

                // handler registry (for f_send_wsmsg_with_response)
                for (let f_handler of a_f_handler) {
                    f_handler(o_data);
                }
            };

            o_socket.onclose = function() {
                o_state.b_connected__server = false;
                console.log('app server websocket disconnected, reconnecting...');
                setTimeout(f_connect, 2000);
            };

        } catch (error) {
            reject(error);
        }
    });
};

// ─── Settings load/save via DB ──────────────────────────────────────

let f_v_setting = function(s_key){
    let o_setting = o_state.a_o_setting.find(function(o){ return o.s_key === s_key; });
    if(!o_setting) return undefined;
    return o_setting.s_value;
}

let f_apply_setting_from_db = function(){
    let f_get = function(s_key, v_default){
        let s_val = f_v_setting(s_key);
        if(s_val === undefined || s_val === '') return v_default;
        return s_val;
    };
    let f_get_json = function(s_key, v_default){
        let s_val = f_v_setting(s_key);
        if(s_val === undefined || s_val === '') return v_default;
        try { return JSON.parse(s_val); } catch(e) { return v_default; }
    };

    const o_manual_speed = f_o_manual_speed(f_get_json('o_rpm__manual', null), f_get('n_rpm__jog', '5.0'));
    o_state.n_rpm__jog = o_manual_speed.xy;
    o_state.n_rpm__focus_jog = o_manual_speed.z;
    o_state.s_id__webcam_device = f_get('s_id__webcam_device', '');

    let o_vis = f_get_json('o_panel_visibility', { map: false, gamepad: false, scan: false, camera_setting: false, stats: false });
    o_state.o_panel_visibility.setup = o_state.o_panel_visibility.setup || o_vis.setup || false;
    o_state.o_panel_visibility.map = o_vis.map || false;
    o_state.o_panel_visibility.motion_detection = o_vis.motion_detection || false;
    Object.assign(o_state.o_motion_detection, f_o_motion_config(f_get_json('o_motion_detection', {})));
    o_state.o_panel_visibility.gamepad = o_vis.gamepad || false;
    o_state.o_panel_visibility.slide_library = o_vis.slide_library || false;
    o_state.o_panel_visibility.scan = o_vis.scan || false;
    o_state.o_panel_visibility.camera_setting = o_vis.camera_setting || false;
    o_state.o_panel_visibility.led_setting = o_vis.led_setting || false;
    o_state.o_panel_visibility.macro = o_vis.macro || false;
    o_state.o_panel_visibility.auto_move = o_vis.auto_move || false;
    o_state.o_panel_visibility.autostitch = o_vis.autostitch || false;
    o_state.o_panel_visibility.calibration = o_vis.calibration || false;
    o_state.o_panel_visibility.focus = o_vis.focus || false;
    o_state.o_panel_visibility.focus_step = o_vis.focus_step || false;
    o_state.o_panel_visibility.focus_stack = o_vis.focus_stack || false;
    if(o_vis.backlash) o_state.o_panel_visibility.setup = true;
    o_state.o_panel_visibility.scale = o_vis.scale || false;
    o_state.o_panel_visibility.stats = o_vis.stats || false;
    o_state.o_panel_visibility.record = o_vis.record || false;
    o_state.o_panel_visibility.recording_library = o_vis.recording_library || false;
    o_state.o_panel_visibility.video = o_vis.video || false;
    o_state.o_panel_visibility.ml_training = o_vis.ml_training || false;
    Object.assign(o_state.o_ml_config, f_get_json('o_ml_config', {}));
    Object.assign(o_state.o_microscope_config, f_get_json('o_microscope_config', {}));
    // until 2026-11-29 the window ML Training had a field for the microscope and
    // one for the objective: what they held becomes the first entry of each list
    let o_ml_config = o_state.o_ml_config;
    if('s_name__microscope' in o_ml_config || 's_name__calibration' in o_ml_config){
        let s_name__microscope = String(o_ml_config.s_name__microscope || '').trim();
        let s_name__objective = String(o_ml_config.s_name__calibration || '').trim();
        let o_microscope_config = o_state.o_microscope_config;
        if(s_name__microscope && !o_microscope_config.a_o_microscope.length){
            o_microscope_config.a_o_microscope.push({ n_id: 1, s_name: s_name__microscope });
            o_microscope_config.n_id__microscope = 1;
            if(s_name__objective){
                o_microscope_config.a_o_objective.push({ n_id: 1, n_o_microscope_n_id: 1, s_name: s_name__objective });
                o_microscope_config.n_id__objective = 1;
            }
            f_save_setting__debounced('o_microscope_config', o_microscope_config);
        }
        delete o_ml_config.s_name__microscope;
        delete o_ml_config.s_name__calibration;
        f_save_setting__debounced('o_ml_config', o_ml_config);
    }

    // recording setup (interval, positions, autofocus, format …)
    Object.assign(o_state.o_record_config, f_get_json('o_record_config', {}));
    if(!Array.isArray(o_state.o_record_config.a_o_position)) o_state.o_record_config.a_o_position = [];
    Object.assign(o_state.o_video_config, f_get_json('o_video_config', {}));

    o_state.o_hardware_crop = f_get_json('o_hardware_crop', {}) || {};

    // keep unknown/missing filter keys on their defaults
    Object.assign(o_state.o_filter, f_get_json('o_filter', {}));

    // flat-field metadata (the pixel data is re-loaded from s_path_flat on the
    // control page once the flat-field component mounts)
    Object.assign(o_state.o_flat_field, f_get_json('o_flat_field', {}));

    // calibration profile (timestamps + recorded results per step)
    Object.assign(o_state.o_calibration, f_get_json('o_calibration', {}));

    Object.assign(o_state.o_size, f_o_size(f_get_json('o_size', {})));

    o_state.o_mapping__w = f_get_json('o_mapping__w', o_state.o_mapping__w);
    o_state.o_mapping__s = f_get_json('o_mapping__s', o_state.o_mapping__s);
    o_state.o_mapping__a = f_get_json('o_mapping__a', o_state.o_mapping__a);
    o_state.o_mapping__d = f_get_json('o_mapping__d', o_state.o_mapping__d);
    o_state.o_mapping__q = f_get_json('o_mapping__q', o_state.o_mapping__q);
    o_state.o_mapping__e = f_get_json('o_mapping__e', o_state.o_mapping__e);
    o_state.o_mapping__mouse_right = f_get_json('o_mapping__mouse_right', o_state.o_mapping__mouse_right);

    o_state.b_enabled__mouse_jog = f_get('b_enabled__mouse_jog', 'true') === 'true';

    o_state.o_motor__axis = f_get_json('o_motor__axis', o_state.o_motor__axis);
    o_state.o_focus__probe = f_get_json('o_focus__probe', null);

    // backlash (per motor)
    o_state.a_n_step__backlash = f_get_json('a_n_step__backlash', o_state.a_n_step__backlash);
    // steps per pixel (per motor), used by the scan auto-grid
    o_state.a_n_step__per_px = f_get_json('a_n_step__per_px', o_state.a_n_step__per_px);

    // Setup overlay settings
    o_state.o_config__hardware_led = f_o_hardware_led_config(f_get_json('o_config__hardware_led', {}));
    o_state.a_o_pin_config = f_get_json('a_o_pin_config', o_state.a_o_pin_config)
        .map((o_pin, n_idx) => ({ ...o_pin, s_name: 'Motor ' + (n_idx + 1) }));

    o_state.b_applied__setting = true;

    // auto-redirect: if ESP IP is known, try to connect and go to control page
    f_try_open_setup();
};

// restore the persisted project/slide selection once the slide data has arrived
// (a_o_slide is broadcast after a_o_project, so both are present here)
let f_apply_library_current_from_db = function() {
    let o_cur = null;
    let s_val = f_v_setting('o_library__current');
    if(s_val){
        try { o_cur = JSON.parse(s_val); } catch(e) { o_cur = null; }
    }
    if(!o_cur) return;
    if(typeof o_cur.n_id__project === 'number'){
        let o_project = (o_state.a_o_project || []).find(function(o){ return o.n_id === o_cur.n_id__project; });
        if(o_project) o_state.n_id__project__current = o_cur.n_id__project;
    }
    if(typeof o_cur.n_id__slide === 'number'){
        let o_slide = (o_state.a_o_slide || []).find(function(o){ return o.n_id === o_cur.n_id__slide; });
        if(o_slide) o_state.n_id__slide__current = o_cur.n_id__slide;
    }
};

let o_save_timeouts = new Map();

let f_save_setting = async function(s_key, v_value) {
    let s_value = typeof v_value === 'string' ? v_value : JSON.stringify(v_value);
    let o_existing = o_state.a_o_setting.find(function(o){ return o.s_key === s_key; });
    if (o_existing) {
        let o_resp = await f_send_wsmsg_with_response(
            f_o_wsmsg(o_sfunexposed__f_v_crud__indb.s_name,
                ['update', 'a_o_setting', o_existing, { s_value: s_value }]
            )
        );
        if(o_resp.v_result){
            o_existing.s_value = s_value;
            o_existing.n_ts_ms_updated = o_resp.v_result.n_ts_ms_updated;
        }
    } else {
        let o_resp = await f_send_wsmsg_with_response(
            f_o_wsmsg(o_sfunexposed__f_v_crud__indb.s_name,
                ['create', 'a_o_setting', { s_key: s_key, s_value: s_value }]
            )
        );
        if(o_resp.v_result){
            o_state.a_o_setting.push(o_resp.v_result);
        }
    }
};

let f_save_library_current = function() {
    f_save_setting('o_library__current', {
        n_id__project: o_state.n_id__project__current,
        n_id__slide: o_state.n_id__slide__current,
    });
};

// create an o_map row for the current slide (and make it primary).
// o_map_data: { s_kind, s_path_map, s_path_preview, s_path_folder, n_scl_x, n_scl_y }
let f_o_map__link = async function(o_map_data) {
    let n_id__slide = o_state.n_id__slide__current;
    if(!n_id__slide || !o_map_data || !o_map_data.s_path_map) return null;
    // unset b_primary on the slide's existing maps
    let a_o_map__slide = (o_state.a_o_map || []).filter(function(o){ return o.n_o_slide_n_id === n_id__slide; });
    for(let o_map of a_o_map__slide){
        if(o_map.b_primary){
            await f_send_wsmsg_with_response(
                f_o_wsmsg(o_sfunexposed__f_v_crud__indb.s_name, ['update', 'a_o_map', o_map, { b_primary: false }])
            );
        }
    }
    let o_resp = await f_send_wsmsg_with_response(
        f_o_wsmsg(o_sfunexposed__f_v_crud__indb.s_name, ['create', 'a_o_map', {
            n_o_slide_n_id: n_id__slide,
            s_kind: o_map_data.s_kind || '',
            s_path_map: o_map_data.s_path_map,
            s_path_preview: o_map_data.s_path_preview || '',
            s_path_folder: o_map_data.s_path_folder || '',
            n_scl_x: o_map_data.n_scl_x || 0,
            n_scl_y: o_map_data.n_scl_y || 0,
            b_primary: true,
        }])
    );
    if(o_resp.v_result){
        o_state.a_o_map.push(o_resp.v_result);
        for(let o_map of o_state.a_o_map){
            if(o_map.n_o_slide_n_id === n_id__slide && o_map.n_id !== o_resp.v_result.n_id){
                o_map.b_primary = false;
            }
        }
    }
    return o_resp.v_result;
};

// refresh the list of scanned map files the server can localize against
let f_refresh_maps = async function() {
    try {
        let o_resp = await f_send_wsmsg_with_response(f_o_wsmsg('locate_list_maps', {}));
        let o_result = o_resp.v_result;
        if(o_result && Array.isArray(o_result.a_o_map)){
            o_state.a_o_map__scanned = o_result.a_o_map;
        }
    } catch(o_error) { /* socket not ready yet */ }
};

let f_set_mouse_jog = function(b_enabled) {
    o_state.b_enabled__mouse_jog = b_enabled;
    f_save_setting('b_enabled__mouse_jog', String(b_enabled));
};

let f_toggle_mouse_jog = function() {
    f_set_mouse_jog(!o_state.b_enabled__mouse_jog);
};

let f_save_setting__debounced = function(s_key, v_value) {
    // Calibration saves scale, backlash and timestamps together. Debounce each
    // setting independently so a later key cannot cancel another key's save.
    clearTimeout(o_save_timeouts.get(s_key));
    o_save_timeouts.set(s_key, setTimeout(function(){
        o_save_timeouts.delete(s_key);
        f_save_setting(s_key, v_value);
    }, 300));
};

// persist the flat-field metadata (never the pixel buffers — those stay in the
// non-reactive module cache and are re-loaded from s_path_flat on startup).
let f_save_flat_field = function() {
    let o_flat = o_state.o_flat_field;
    f_save_setting__debounced('o_flat_field', {
        b_active: o_flat.b_active,
        s_path_flat: o_flat.s_path_flat,
        n_scl_x: o_flat.n_scl_x,
        n_scl_y: o_flat.n_scl_y,
        a_n_mean__channel: o_flat.a_n_mean__channel,
        n_ms__created: o_flat.n_ms__created,
        o_camera__flat: o_flat.o_camera__flat,
    });
};

// persist the calibration profile (timestamps + recorded results).
let f_save_calibration = function() {
    f_save_setting__debounced('o_calibration', o_state.o_calibration);
};

// Open hardware setup on first use without leaving the microscope view.
let b_setup_prompt_attempted = false;
let f_try_open_setup = async function() {
    if (b_setup_prompt_attempted) return;
    b_setup_prompt_attempted = true;
    if (o_state.b_available__serial) {
        try {
            if ((await navigator.serial.getPorts()).length > 0) return;
        } catch {}
    }
    o_state.o_panel_visibility.setup = true;
};

// ─── ESP32 connection (Web Serial over USB) ─────────────────────────

let o_serial__esp = null;
let o_reader__serial = null;
let o_writer__serial = null;
let n_id__esp_status_poll = 0;

// message handlers (used by move/step + circle promise wrappers)
let a_f_handler__esp = [];
let a_f_on_disconnect__esp = [];

let f_register_esp_handler = function(f_handler) {
    a_f_handler__esp.push(f_handler);
    return function() {
        let n_idx = a_f_handler__esp.indexOf(f_handler);
        if (n_idx !== -1) a_f_handler__esp.splice(n_idx, 1);
    };
};

let f_register_esp_disconnect = function(f_handler) {
    a_f_on_disconnect__esp.push(f_handler);
    return function() {
        let n_idx = a_f_on_disconnect__esp.indexOf(f_handler);
        if (n_idx !== -1) a_f_on_disconnect__esp.splice(n_idx, 1);
    };
};

let f_notify_esp_disconnect = function() {
    o_state.o_hardware_led = null;
    o_state.s_error__hardware_led = '';
    let a_f = a_f_on_disconnect__esp;
    a_f_on_disconnect__esp = [];
    for (let f_handler of a_f) f_handler();
};

let f_reset_stat__session = function() {
    for (let n_idx = 0; n_idx < o_state.a_o_motor__stat.length; n_idx++) {
        o_state.a_o_motor__stat[n_idx] = f_o_motor__stat();
    }
    o_state.o_stat__session = {
        n_ts_ms__start: Date.now(),
        n_step__session: 0,
        n_ms__run_session: 0,
        n_cnt__halt: 0,
    };
};

let f_update_stat__motor = function() {
    let n_ts_ms_now = Date.now();
    for (let n_idx = 0; n_idx < o_state.a_o_motor.length; n_idx++) {
        let o_motor = o_state.a_o_motor[n_idx];
        let o_stat = o_state.a_o_motor__stat[n_idx];
        if (!o_stat) continue;

        // steps driven since the last sample (stage movement, direction-agnostic)
        let n_step__delta = 0;
        if (!o_stat.b_position__init) {
            o_stat.n_position__prev = o_motor.n_position;
            o_stat.b_position__init = true;
        } else {
            n_step__delta = Math.abs(o_motor.n_position - o_stat.n_position__prev);
            o_stat.n_position__prev = o_motor.n_position;
        }

        // direction reversal
        if (o_stat.s_direction__prev !== '' && o_motor.s_direction !== o_stat.s_direction__prev) {
            o_stat.n_cnt__reversal++;
        }
        o_stat.s_direction__prev = o_motor.s_direction;

        // peak rpm
        if (o_motor.n_rpm > o_stat.n_rpm__max) {
            o_stat.n_rpm__max = o_motor.n_rpm;
        }

        // session odometer: every stage step counts, whatever the state
        if (n_step__delta > 0) {
            o_stat.n_step__session += n_step__delta;
            o_state.o_stat__session.n_step__session += n_step__delta;
        }

        if (o_motor.b_running) {
            if (!o_stat.b_running__prev) {
                // a new run just started
                o_stat.n_ts_ms__run_start = n_ts_ms_now;
                o_stat.n_step__since_halt = 0;
                o_stat.n_ms__run_since_halt = 0;
            }
            o_stat.n_step__since_halt += n_step__delta;
            o_stat.n_ms__run_since_halt = n_ts_ms_now - o_stat.n_ts_ms__run_start;
        } else {
            if (o_stat.b_running__prev) {
                // the motor halted: close out this run
                o_stat.n_cnt__halt++;
                o_state.o_stat__session.n_cnt__halt++;
                let n_ms__run = n_ts_ms_now - o_stat.n_ts_ms__run_start;
                o_stat.n_ms__run_session += n_ms__run;
                o_state.o_stat__session.n_ms__run_session += n_ms__run;
                // capture the run that just ended, then reset the trip:
                // steps are reset when the motors are halted
                o_stat.n_step__last_run = o_stat.n_step__since_halt + n_step__delta;
                o_stat.n_step__since_halt = 0;
                o_stat.n_ms__run_since_halt = 0;
            }
        }
        o_stat.b_running__prev = o_motor.b_running;
    }
};

let f_handle_esp_message = function(o_data) {
    if (o_data.type === 'status') o_state.o_hardware_led = o_data.o_hardware_led || null;
    if (o_data.type === 'hardwareLedError') o_state.s_error__hardware_led = o_data.error;
    if (o_data.type === 'status' && o_data.a_o_motor) {
        o_state.b_axis_assignment__circle = o_data.b_axis_assignment__circle === true;
        for (let n_idx = 0; n_idx < o_data.a_o_motor.length && n_idx < o_state.a_o_motor.length; n_idx++) {
            let o_src = o_data.a_o_motor[n_idx];
            o_state.a_o_motor[n_idx].n_rpm = o_src.n_rpm;
            o_state.a_o_motor[n_idx].s_direction = o_src.s_direction;
            o_state.a_o_motor[n_idx].b_running = o_src.b_running;
            o_state.a_o_motor[n_idx].n_position = o_src.n_position;
            o_state.a_o_motor[n_idx].s_mode = o_src.s_mode;
            o_state.a_o_motor[n_idx].n_step__remaining = o_src.n_step__remaining;
            o_state.a_o_motor[n_idx].n_step__backlash = o_src.n_step__backlash;
            o_state.a_o_motor[n_idx].b_compensating = o_src.b_compensating;
        }
        f_update_stat__motor();
    }
    for (let f_handler of a_f_handler__esp) {
        f_handler(o_data);
    }
};

let f_start_esp_status_poll = function() {
    clearInterval(n_id__esp_status_poll);
    n_id__esp_status_poll = setInterval(function() {
        f_send_esp({ command: 'status' });
    }, 1000);
};

let f_push_esp_config = function() {
    f_reset_stat__session();
    f_send_esp({ command: 'status' });
    // push backlash config to ESP32 on connect
    for (let n_idx = 0; n_idx < o_state.a_n_step__backlash.length; n_idx++) {
        if (o_state.a_n_step__backlash[n_idx] > 0) {
            f_send_esp({ motor: n_idx, command: 'setBacklash', n_step__backlash: o_state.a_n_step__backlash[n_idx] });
        }
    }
    f_start_esp_status_poll();
};

let f_b_esp_connected = function() {
    return o_state.b_connected__esp && !!o_writer__serial;
};

let f_close_esp_serial = async function() {
    let o_port = o_serial__esp;
    let o_reader = o_reader__serial;
    let o_writer = o_writer__serial;
    o_serial__esp = o_reader__serial = o_writer__serial = null;
    o_state.s_port__esp = '';
    o_state.b_connected__esp = false;
    if (o_writer) { try { o_writer.releaseLock(); } catch {} }
    if (o_reader) { try { await o_reader.cancel(); } catch {} }
    if (o_port) { try { await o_port.close(); } catch {} }
};

let f_disconnect_esp = function() {
    clearInterval(n_id__esp_status_poll);
    let o_closed = f_close_esp_serial();
    f_notify_esp_disconnect();
    o_state.b_connected__esp = false;
    return o_closed;
};

let f_read_esp_serial = async function(o_port) {
    let o_reader = o_port.readable.getReader();
    o_reader__serial = o_reader;
    let o_decoder = new TextDecoder();
    let s_buffer = '';
    try {
        while (true) {
            let { done, value } = await o_reader.read();
            if (done) break;
            s_buffer += o_decoder.decode(value, { stream: true });
            let a_s_line = s_buffer.split('\n');
            s_buffer = a_s_line.pop();
            for (let s_line of a_s_line) {
                let s_trim = s_line.trim();
                if (!s_trim) continue;
                try {
                    f_handle_esp_message(JSON.parse(s_trim));
                } catch { /* boot log or partial garbage — ignore */ }
            }
        }
    } catch (o_err) {
        // reader cancelled (intentional disconnect) or device unplugged
    }
    o_reader.releaseLock();
    // only clean up if this port is still the active one (device unplugged)
    if (o_serial__esp === o_port) {
        f_notify_esp_disconnect();
        f_close_esp_serial();
    }
};

// ─── Web Serial transport ───────────────────────────────────────────

let f_connect_esp_serial = async function(b_request_if_none, o_selected_port = null) {
    if (!o_state.b_available__serial || o_state.b_flashing || o_state.b_connecting__esp_serial) return false;
    o_state.b_connecting__esp_serial = true;
    o_state.s_error__esp_serial = '';
    o_state.s_hint__esp_serial = '';
    try {
        let o_port = o_selected_port;
        let a_o_port = o_port ? [o_port] : await navigator.serial.getPorts();
        if (a_o_port.length > 0) {
            o_port = a_o_port[0];
        } else if (b_request_if_none !== false) {
            o_port = await navigator.serial.requestPort();
        }
        if (!o_port) return false;

        await f_disconnect_esp();
        await o_port.open({ baudRate: 115200 });

        o_serial__esp = o_port;
        o_state.s_port__esp = 'USB (Web Serial)';
        o_state.b_connected__esp = false;
        // Release boot/reset lines left by flashing or the USB-UART driver.
        await o_port.setSignals({ dataTerminalReady: false, requestToSend: false });
        o_writer__serial = o_port.writable.getWriter();
        let o_writer = o_writer__serial;
        f_read_esp_serial(o_port);
        await f_wait_for_esp_status(f_register_esp_handler, o_msg =>
            o_writer.write(new TextEncoder().encode(JSON.stringify(o_msg) + '\n'))
        );
        if (o_serial__esp !== o_port) throw new Error('USB disconnected during connection.');
        o_state.b_connected__esp = true;
        console.log('ESP32 motor firmware replied over serial');
        f_push_esp_config();
        return true;
    } catch (o_err) {
        // NotFoundError = user cancelled the port picker. that is also all there is
        // to do when the ESP32 is not in its list, so it is said what to check.
        if (o_err && o_err.name === 'NotFoundError') {
            o_state.s_hint__esp_serial = f_s_hint__port_not_chosen();
        } else if (o_err) {
            o_state.s_error__esp_serial = f_s_error__serial_connect(o_err);
            console.warn('Serial connect error:', o_err);
            await f_disconnect_esp();
        }
        return false;
    } finally {
        o_state.b_connecting__esp_serial = false;
    }
};

// Auto-connect only re-opens an already-authorized port (no user gesture).
let f_connect_esp__auto = async function() {
    if (o_state.b_available__serial) {
        try {
            let a_o_port = await navigator.serial.getPorts();
            if (a_o_port.length > 0) {
                return await f_connect_esp_serial(false);
            }
        } catch {}
    }
    return false;
};

// ─── Send ───────────────────────────────────────────────────────────

let f_send_esp = function(o_msg) {
    // X and Y stay where they are while a tool holds the field of view, every motor while it takes its images
    if (f_b_command__refused(o_msg, o_state.o_motor__axis)) return;

    // record macro commands (skip status polls)
    if (o_state.b_recording__macro && o_msg.command !== 'status' && o_msg.command !== 'setBacklash') {
        let n_ts_ms_now = Date.now();
        let n_ms__delta = o_state.n_ts_ms__macro_last ? n_ts_ms_now - o_state.n_ts_ms__macro_last : 0;
        o_state.n_ts_ms__macro_last = n_ts_ms_now;
        o_state.a_o_command__macro.push({ n_ms__delta, o_msg: JSON.parse(JSON.stringify(o_msg)) });
    }

    if (o_writer__serial && o_state.b_connected__esp) {
        o_writer__serial.write(new TextEncoder().encode(JSON.stringify(o_msg) + '\n')).catch(function(){});
    }
};

// ─── ESP32 motor command helpers ─────────────────────────────────────

// Axis assignments resolve to physical motor indices; calibration stays per motor.
let f_n_motor__axis = (s_axis, b_allow_unresponsive = false) => {
    let n_motor = o_state.o_motor__axis[s_axis];
    let o_probe = o_state.o_focus__probe;
    if(s_axis === 'z' && !b_allow_unresponsive && o_probe?.n_motor === n_motor && o_probe.s_status === 'no_response') return null;
    return Number.isInteger(n_motor) && n_motor >= 0 && n_motor < 3 ? n_motor : null;
};

let f_send_esp_run_continuous = function(n_motor, n_rpm, s_direction) {
    f_send_esp({ motor: n_motor, command: 'runContinuous', n_rpm: n_rpm, direction: s_direction });
};

let f_send_esp_move_step = function(n_motor, n_step, n_rpm) {
    if(!Number.isInteger(n_motor) || n_motor < 0 || n_motor > 2) return Promise.reject(new Error('No motor assigned to this axis'));
    // a refused move never reports its end: say so instead of waiting for it
    if(f_b_command__refused({ motor: n_motor, command: 'moveSteps' }, o_state.o_motor__axis)){
        return Promise.reject(new Error('This motor is locked while the field of view is held'));
    }
    return new Promise(function(resolve) {
        if (!f_b_esp_connected()) {
            resolve(0);
            return;
        }
        let f_unregister_msg = function() {};
        let f_unregister_disc = function() {};
        let f_cleanup = function() { f_unregister_msg(); f_unregister_disc(); };

        f_unregister_msg = f_register_esp_handler(function(o_data) {
            if ((o_data.type === 'moveComplete' || o_data.type === 'moveCancelled') && o_data.motor === n_motor) {
                f_cleanup();
                resolve(o_data.n_position);
            }
        });
        f_unregister_disc = f_register_esp_disconnect(function() {
            f_cleanup();
            resolve(0);
        });
        f_send_esp({ motor: n_motor, command: 'moveSteps', n_step: n_step, n_rpm: n_rpm });
    });
};

let f_send_esp_stop = function(n_motor) {
    if(!Number.isInteger(n_motor) || n_motor < 0 || n_motor > 2) return;
    f_send_esp({ motor: n_motor, command: 'stop' });
};

let f_send_esp_stop_all = function() {
    o_state.n_cnt__stop_all = (o_state.n_cnt__stop_all || 0) + 1;
    o_state.b_armed__gamepad = false;
    f_send_esp({ command: 'stopAll' });
};

let f_send_esp_set_backlash = function(n_motor, n_step__backlash) {
    f_send_esp({ motor: n_motor, command: 'setBacklash', n_step__backlash: n_step__backlash });
};

let f_send_esp_circle_start = function(n_step__radius, n_rpm, b_loop) {
    return new Promise(function(resolve) {
        if (!f_b_esp_connected() || f_b_command__refused({ command: 'circleStart' }, o_state.o_motor__axis)) {
            resolve('error');
            return;
        }
        let f_unregister_msg = function() {};
        let f_unregister_disc = function() {};
        let f_cleanup = function() { f_unregister_msg(); f_unregister_disc(); };

        f_unregister_msg = f_register_esp_handler(function(o_data) {
            if (o_data.type === 'circleComplete' || o_data.type === 'circleStopped') {
                f_cleanup();
                resolve(o_data.type);
            }
        });
        f_unregister_disc = f_register_esp_disconnect(function() {
            f_cleanup();
            resolve('disconnected');
        });
        f_send_esp({
            command: 'circleStart',
            n_motor__x: f_n_motor__axis('x'),
            n_motor__y: f_n_motor__axis('y'),
            n_step__radius: n_step__radius,
            n_rpm: n_rpm,
            b_loop: b_loop,
        });
    });
};

let f_send_esp_circle_stop = function() {
    f_send_esp({ command: 'circleStop' });
};

// ─── Vue Router ─────────────────────────────────────────────────────

let a_o_route = [
    { path: '/', redirect: '/control' },
    { path: '/setup', redirect: () => { o_state.o_panel_visibility.setup = true; return '/control'; } },
    { path: '/control', component: o_component__page_control },
];

let o_router = createRouter({
    history: createWebHistory(),
    routes: a_o_route,
});

// ─── Connect to app server ──────────────────────────────────────────

await f_connect();

if(s_state__page === 'blocked'){
    await f_show_page_blocked();
    // the application does not start on this page: nothing below runs
    await new Promise(function(){});
}

// ─── Timestamp ticker ───────────────────────────────────────────────

setInterval(function(){ o_state.n_ts_ms_now = Date.now(); }, 1000);

// ─── Mount Vue app ──────────────────────────────────────────────────

globalThis.o_state = o_state;

let o_app = createApp({
    data: function() {
        return o_state;
    },
    template: `
        <router-view />
        <!-- errors at the top in the middle, above everything, also above the login screen; the other messages at the bottom right -->
        <div class="a_o_toast a_o_toast--error" role="alert">
            <div
                v-for="o_toast in f_a_o_toast__shown(true)"
                class="o_toast"
                :class="[o_toast.s_type, { expired: n_ts_ms_now > o_toast.n_ts_ms_created + o_toast.n_ttl_ms }]"
            >{{ o_toast.s_message }}</div>
        </div>
        <div class="a_o_toast">
            <div
                v-for="o_toast in f_a_o_toast__shown(false)"
                class="o_toast"
                :class="[o_toast.s_type, { expired: n_ts_ms_now > o_toast.n_ts_ms_created + o_toast.n_ttl_ms }]"
            >{{ o_toast.s_message }}</div>
        </div>
    `,
    methods: {
        // the errors or the other messages. An expired one stays a second while
        // it fades out, then it leaves its place to the next.
        f_a_o_toast__shown: function(b_error){
            let o_self = this;
            return o_self.a_o_toast.filter(function(o_toast){
                return (o_toast.s_type === 'error') === b_error
                    && o_self.n_ts_ms_now <= o_toast.n_ts_ms_created + o_toast.n_ttl_ms + 1000;
            });
        },
    },
});

o_app.component('o_component__setup', o_component__setup);
o_app.component('o_component__hardware_led', o_component__hardware_led);
o_app.component('o_component__actions', o_component__actions);
o_app.component('o_component__toolbar', o_component__toolbar);
o_app.component('o_component__webcam', o_component__webcam);
o_app.component('o_component__jog', o_component__jog);
o_app.component('o_component__map', o_component__map);
o_app.component('o_component__gamepad', o_component__gamepad);
o_app.component('o_component__scan', o_component__scan);
o_app.component('o_component__camera_setting', o_component__camera_setting);
o_app.component('o_component__led_setting', o_component__led_setting);
o_app.component('o_component__macro', o_component__macro);
o_app.component('o_component__auto_move', o_component__auto_move);
o_app.component('o_component__autostitch', o_component__autostitch);
o_app.component('o_component__calibration_overlay', o_component__calibration_overlay);
o_app.component('o_component__scale', o_component__scale);
o_app.component('o_component__focus_step', o_component__focus_step);
o_app.component('o_component__focus', o_component__focus);
o_app.component('o_component__focus_stack', o_component__focus_stack);
o_app.component('o_component__zoom_live', o_component__zoom_live);
o_app.component('o_component__record', o_component__record);
o_app.component('o_component__recording_library', o_component__recording_library);
o_app.component('o_component__video', o_component__video);
o_app.component('o_component__backlash', o_component__backlash);
o_app.component('o_component__slide_library', o_component__slide_library);
o_app.component('o_component__motion_detection', o_component__motion_detection);
o_app.component('o_component__stats', o_component__stats);
o_app.component('o_component__about', o_component__about);
o_app.component('o_component__credit', o_component__credit);
o_app.component('o_component__ml_training', o_component__ml_training);

o_app.component('o_component__manual_speed', o_component__manual_speed);
o_app.component('o_component__motor_readout', o_component__motor_readout);
o_app.component('o_component__hardware', o_component__hardware);
f_install_control_catalog(o_app, {
    components: o_app._context.components,
    openPanel(panel) {
        if (panel && panel in o_state.o_panel_visibility) {
            o_state.o_panel_visibility[panel] = true;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        }
    },
    effects: f_a_control_effects(o_state, f_o_filter__default(), f_save_setting__debounced, f_save_flat_field),
});
o_app.use(o_router);

globalThis.o_app = o_app;
// the colours and fonts of the visual identity are on the page before the app shows
await o_promise__identity;
o_app.mount('#app');
f_end_loading_screen();

// recording needs a server build that knows the recording messages; say so once
// instead of letting the first Record click time out with no explanation
f_b_recording__server().then(function(b_ready){
    if(b_ready) return;
    o_state.a_o_toast.push(f_o_toast(
        'Recording is unavailable: restart the app server (deno task server) to load the recording build',
        'error',
        Date.now(),
        20000
    ));
});

export {
    o_state,
    o_socket,
    o_router,
    f_send_wsmsg_with_response,
    f_register_handler,
    f_connect_esp_serial,
    f_connect_esp__auto,
    f_disconnect_esp,
    f_send_esp,
    f_register_esp_handler,
    f_register_esp_disconnect,
    f_n_motor__axis,
    f_send_esp_run_continuous,
    f_send_esp_move_step,
    f_send_esp_stop,
    f_send_esp_stop_all,
    f_send_esp_set_backlash,
    f_send_esp_circle_start,
    f_send_esp_circle_stop,
    f_save_setting,
    f_save_setting__debounced,
    f_save_flat_field,
    f_save_calibration,
    f_save_library_current,
    f_o_map__link,
    f_set_mouse_jog,
    f_toggle_mouse_jog,
    f_reset_stat__session,
    f_refresh_maps,
}
