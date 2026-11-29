import { f_o_camera_geometry, f_el_camera_frame, f_o_box__layout } from './camera_frame.module.js';
import { f_action } from './o_actions.js';
import { o_state } from './index.js';
import { o_ml } from './o_ml.module.js';
import { o_component__icon } from './o_component__icon.js';
import {
    f_o_zoom_live__fit, f_b_zoom_live, f_o_rect__zoom_live, f_n_scl__max, f_o_zoom_live__clamped,
    f_o_zoom_live__at, f_o_zoom_live__panned, f_o_zoom_live__centered,
    f_o_rect_nor__visible, f_s_transform__zoom_live, f_s_clip__zoom_live,
} from './zoom_live.module.js';

// zoom into the live image at any time (drawing: docs/features/hgc_diplomarbeit/
// hgc_image_zoom).  the wheel over the image zooms at the cursor; while zoomed a
// left drag on the bare image (or a middle drag anywhere on it) pans, and an
// overview in the bottom-right corner shows the whole frame with the zoomed part
// framed.
//
// the live image layers below get one CSS transform, and are cut off at the box
// they share: the window, or what the docked ML Training window leaves of it.
// overlays that map camera pixels through the #webcamVideo box (size, motion
// detection) follow by themselves; a computed that caches that box has to read
// o_state.o_zoom__live.  the stage of the ML Training window places its boxes
// with f_o_rect__zoomed, and a stored image it shows is zoomed in the same way:
// by the stage alone, in its frame. the live image layers behind the frame keep
// their place meanwhile.

let S_SELECTOR__LAYER = '#webcamVideo, #webcamFrame, .filter-canvas, .auto-move-overlay';
// the wheel and the middle button belong to these, not to the image
let S_SELECTOR__UI = '.overlay-panel, .toolbar, .action-backdrop, .zoom-live-minimap, .smart-selector-popup, .ml-ask-backdrop, .ml-progress, .ml-viewer, .ml-viewer-backdrop';
// how fast one wheel notch zooms
let N_WHEEL__ZOOM_RATE = 0.002;
// zoom step of the zoom in / out actions
let N_SCL__STEP = 1.5;
// overview size limit (CSS px)
let N_PX__MINIMAP_X = 200;
let N_PX__MINIMAP_Y = 160;

let o_component__zoom_live = {
    name: 'component-zoom-live',
    components: { ui_icon: o_component__icon },
    template: `
        <div v-if="b_zoomed" class="zoom-live-pan-layer" :class="{ panning: b_panning }"></div>
        <div v-if="b_zoomed" class="zoom-live-minimap">
            <canvas
                ref="el_minimap"
                class="zoom-live-minimap-canvas"
                data-tooltip="Overview&#10;The frame marks the zoomed part. Click or drag here to move it. Scroll on the live image to zoom, drag it to pan: with the middle button while a tool uses the left one."
                @pointerdown="f_on_minimap_down"
            ></canvas>
            <div class="zoom-live-minimap-bar">
                <span class="zoom-live-readout" data-tooltip="Zoom of the live image">{{ s_zoom }}</span>
                <button class="cockpit-icon-button" @click="f_reset" aria-label="Whole image" data-tooltip="Whole image&#10;Zoom out to the full camera image."><ui_icon s_name="fullscreen" /></button>
            </div>
        </div>
    `,
    data: function() {
        return {
            o_state: o_state,
            o_ml: o_ml,
            b_panning: false,
            b_dragging__minimap: false,
            o_pan: { n_x: 0, n_y: 0 },
            // size of the box of the image layers, as f_o_layout found it last
            n_scl_x__box: window.innerWidth,
            n_scl_y__box: window.innerHeight,
            n_id__frame: 0,
        };
    },
    computed: {
        b_zoomed: function() {
            return f_b_zoom_live(o_state.o_zoom__live);
        },
        s_zoom: function() {
            return o_state.o_zoom__live.n_scl.toFixed(1) + '×';
        },
        // what the zoom does to a layer that fills the box
        o_style__layer: function() {
            // a stored image lies in a frame of its own and is zoomed by the stage of the ML Training
            // window: the live image shows around the frame and keeps its place
            if(o_state.o_panel_visibility.ml_training && o_ml.b_still) return { s_transform: '', s_clip: '' };
            let o_box = { n_scl_x: this.n_scl_x__box, n_scl_y: this.n_scl_y__box };
            return {
                s_transform: f_s_transform__zoom_live(o_state.o_zoom__live, o_box),
                s_clip: f_s_clip__zoom_live(o_state.o_zoom__live, o_box),
            };
        },
    },
    watch: {
        // synchronous, so a computed that reads the video box right after a zoom
        // change already sees the new transform
        o_style__layer: { handler: 'f_apply_transform', flush: 'sync' },
        'o_state.b_streaming__webcam': function(b_streaming) {
            if(!b_streaming) this.f_reset();
        },
        // another image is on screen: a stored image, the next one, or the live image again
        'o_ml.s_url__still': function() {
            this.f_reset();
        },
        b_zoomed: function() {
            this.f_sync_frame();
        },
    },
    mounted: function() {
        let o_self = this;
        o_self._f_on_wheel = function(o_evt){ o_self.f_on_wheel(o_evt); };
        o_self._f_on_pointer_down = function(o_evt){ o_self.f_on_pointer_down(o_evt); };
        o_self._f_on_resize = function(){ o_self.f_on_resize(); };
        o_self._f_on_blur = function(){ o_self.f_end_drag(); };
        window.addEventListener('wheel', o_self._f_on_wheel, { passive: false });
        window.addEventListener('pointerdown', o_self._f_on_pointer_down);
        window.addEventListener('resize', o_self._f_on_resize);
        window.addEventListener('toolbar-resize', o_self._f_on_resize);
        window.addEventListener('blur', o_self._f_on_blur);
        f_action({ id: 'zoom_live.reset', name: 'Show Whole Image', description: 'Zoom the live image out to the full camera frame', category: 'Image', keywords: ['zoom', 'fit', 'overview'] }, () => { o_self.f_reset(); });
        f_action({ id: 'zoom_live.in', name: 'Zoom In Live Image', description: 'Zoom into the centre of the live image', category: 'Image', keywords: ['zoom', 'magnify'] }, () => { o_self.f_zoom_step(N_SCL__STEP); });
        f_action({ id: 'zoom_live.out', name: 'Zoom Out Live Image', description: 'Zoom out of the live image', category: 'Image', keywords: ['zoom'] }, () => { o_self.f_zoom_step(1 / N_SCL__STEP); });
        o_self.f_apply_transform();
    },
    beforeUnmount: function() {
        let o_self = this;
        window.removeEventListener('wheel', o_self._f_on_wheel);
        window.removeEventListener('pointerdown', o_self._f_on_pointer_down);
        window.removeEventListener('resize', o_self._f_on_resize);
        window.removeEventListener('toolbar-resize', o_self._f_on_resize);
        window.removeEventListener('blur', o_self._f_on_blur);
        o_self.f_end_drag();
        o_self.f_stop_frame();
        Object.assign(o_state.o_zoom__live, f_o_zoom_live__fit());
        o_self.f_apply_transform();
    },
    methods: {
        // the image on screen, its pixel size and the box it is shown in: a stored image that the
        // ML Training window shows in place of the live image, else the live image; null without one
        f_o_image: function() {
            let el_still = o_ml.b_still ? document.querySelector('.ml-still') : null;
            if(el_still){
                let o_box = f_o_box__layout(document.querySelector('.ml-stage'));
                return o_box ? { el: el_still, o_box: o_box, n_scl_x: o_ml.n_scl_x__still, n_scl_y: o_ml.n_scl_y__still } : null;
            }
            let el_video = document.getElementById('webcamVideo');
            let o_box = o_state.b_streaming__webcam ? f_o_box__layout(el_video) : null;
            if(!o_box) return null;
            let o_geometry = f_o_camera_geometry(el_video);
            return { el: el_video, o_box: o_box, n_scl_x: o_geometry.n_scl_x, n_scl_y: o_geometry.n_scl_y };
        },
        // the image, its box at zoom 1 and the zoom limit; null without an image.
        // keeps the size of the box: the transform of the layers is made from it
        f_o_layout: function() {
            let o_image = this.f_o_image();
            let o_rect = o_image ? f_o_rect__zoom_live(o_image.o_box, o_image.n_scl_x, o_image.n_scl_y) : null;
            if(!o_rect) return null;
            this.n_scl_x__box = o_image.o_box.n_scl_x;
            this.n_scl_y__box = o_image.o_box.n_scl_y;
            return { o_image: o_image, o_box: o_image.o_box, o_rect: o_rect, n_scl__max: f_n_scl__max(o_rect, o_image.n_scl_x) };
        },
        f_set: function(o_zoom) {
            Object.assign(o_state.o_zoom__live, o_zoom);
        },
        f_reset: function() {
            this.f_set(f_o_zoom_live__fit());
        },
        f_apply_transform: function() {
            let o_style = this.o_style__layer;
            for(let el of document.querySelectorAll(S_SELECTOR__LAYER)){
                el.style.transformOrigin = '0 0';
                el.style.transform = o_style.s_transform;
                el.style.clipPath = o_style.s_clip;
            }
        },
        // the window, the top bar or a docked window has changed the box
        f_on_resize: function() {
            let o_layout = this.f_o_layout();
            if(o_layout) this.f_set(f_o_zoom_live__clamped(o_state.o_zoom__live, o_layout.o_box, o_layout.o_rect, o_layout.n_scl__max));
        },
        f_b_ui: function(o_evt) {
            return !!(o_evt.target && o_evt.target.closest && o_evt.target.closest(S_SELECTOR__UI));
        },

        // ─── zoom ───────────────────────────────────────────────────

        f_on_wheel: function(o_evt) {
            let o_self = this;
            if(o_self.f_b_ui(o_evt)) return;
            let o_layout = o_self.f_o_layout();
            if(!o_layout) return;
            let n_delta = o_evt.deltaY;
            if(o_evt.deltaMode === 1) n_delta *= 16;
            else if(o_evt.deltaMode === 2) n_delta *= 120;
            if(!n_delta) return;
            // also keeps Ctrl + wheel (and pinch) from zooming the whole page
            o_evt.preventDefault();
            let n_scl = o_state.o_zoom__live.n_scl * Math.exp(-n_delta * N_WHEEL__ZOOM_RATE);
            o_self.f_set(f_o_zoom_live__at(o_state.o_zoom__live, n_scl, o_evt.clientX - o_layout.o_box.n_x, o_evt.clientY - o_layout.o_box.n_y,
                o_layout.o_box, o_layout.o_rect, o_layout.n_scl__max));
        },
        f_zoom_step: function(n_factor) {
            let o_layout = this.f_o_layout();
            if(!o_layout) return;
            this.f_set(f_o_zoom_live__at(o_state.o_zoom__live, o_state.o_zoom__live.n_scl * n_factor,
                o_layout.o_box.n_scl_x / 2, o_layout.o_box.n_scl_y / 2, o_layout.o_box, o_layout.o_rect, o_layout.n_scl__max));
        },

        // ─── pan ────────────────────────────────────────────────────

        // left button: only on the bare image (the pan layer), so every tool that
        // owns the left button keeps it.  middle button: anywhere on the image.
        f_on_pointer_down: function(o_evt) {
            let o_self = this;
            if(!o_self.b_zoomed || o_self.b_panning || o_self.f_b_ui(o_evt)) return;
            let b_pan = o_evt.button === 1
                || (o_evt.button === 0 && o_evt.target.classList && o_evt.target.classList.contains('zoom-live-pan-layer'));
            if(!b_pan) return;
            o_self.o_pan = { n_x: o_evt.clientX, n_y: o_evt.clientY };
            o_self.b_panning = true;
            o_self._f_on_pan_move = function(o_evt2){ o_self.f_on_pan_move(o_evt2); };
            o_self._f_on_pan_up = function(){ o_self.f_end_drag(); };
            window.addEventListener('pointermove', o_self._f_on_pan_move);
            window.addEventListener('pointerup', o_self._f_on_pan_up);
            window.addEventListener('pointercancel', o_self._f_on_pan_up);
            o_evt.preventDefault();
        },
        f_on_pan_move: function(o_evt) {
            let o_self = this;
            let o_layout = o_self.f_o_layout();
            if(!o_self.b_panning || !o_layout) return;
            let n_dx = o_evt.clientX - o_self.o_pan.n_x;
            let n_dy = o_evt.clientY - o_self.o_pan.n_y;
            o_self.o_pan = { n_x: o_evt.clientX, n_y: o_evt.clientY };
            o_self.f_set(f_o_zoom_live__panned(o_state.o_zoom__live, n_dx, n_dy, o_layout.o_box, o_layout.o_rect, o_layout.n_scl__max));
        },

        // ─── overview ───────────────────────────────────────────────

        f_on_minimap_down: function(o_evt) {
            let o_self = this;
            if(o_evt.button !== 0) return;
            o_self.b_dragging__minimap = true;
            o_self._f_on_pan_move = function(o_evt2){ o_self.f_on_minimap_move(o_evt2); };
            o_self._f_on_pan_up = function(){ o_self.f_end_drag(); };
            window.addEventListener('pointermove', o_self._f_on_pan_move);
            window.addEventListener('pointerup', o_self._f_on_pan_up);
            window.addEventListener('pointercancel', o_self._f_on_pan_up);
            o_self.f_on_minimap_move(o_evt);
            o_evt.preventDefault();
        },
        // the view centre follows the pointer on the overview
        f_on_minimap_move: function(o_evt) {
            let o_self = this;
            let el_canvas = o_self.$refs.el_minimap;
            let o_layout = o_self.f_o_layout();
            if(!o_self.b_dragging__minimap || !el_canvas || !o_layout) return;
            let o_rect__canvas = el_canvas.getBoundingClientRect();
            let n_x_nor = (o_evt.clientX - o_rect__canvas.left) / o_rect__canvas.width;
            let n_y_nor = (o_evt.clientY - o_rect__canvas.top) / o_rect__canvas.height;
            o_self.f_set(f_o_zoom_live__centered(o_state.o_zoom__live, n_x_nor, n_y_nor, o_layout.o_box, o_layout.o_rect, o_layout.n_scl__max));
        },
        f_end_drag: function() {
            let o_self = this;
            o_self.b_panning = false;
            o_self.b_dragging__minimap = false;
            if(o_self._f_on_pan_move) window.removeEventListener('pointermove', o_self._f_on_pan_move);
            if(o_self._f_on_pan_up){
                window.removeEventListener('pointerup', o_self._f_on_pan_up);
                window.removeEventListener('pointercancel', o_self._f_on_pan_up);
            }
            o_self._f_on_pan_move = null;
            o_self._f_on_pan_up = null;
        },
        f_sync_frame: function() {
            let o_self = this;
            if(!o_self.b_zoomed){
                o_self.f_end_drag();
                o_self.f_stop_frame();
                return;
            }
            if(o_self.n_id__frame) return;
            let f_step = function() {
                o_self.f_draw_minimap();
                o_self.n_id__frame = requestAnimationFrame(f_step);
            };
            o_self.n_id__frame = requestAnimationFrame(f_step);
        },
        f_stop_frame: function() {
            if(this.n_id__frame) cancelAnimationFrame(this.n_id__frame);
            this.n_id__frame = 0;
        },
        f_draw_minimap: function() {
            let o_self = this;
            let el_canvas = o_self.$refs.el_minimap;
            let o_layout = o_self.f_o_layout();
            if(!el_canvas || !o_layout) return;
            let o_image = o_layout.o_image;
            // the live image is drawn from the camera frame, a stored image as it is
            let b_video = o_image.el instanceof HTMLVideoElement;
            if(b_video ? o_image.el.readyState < 2 : !(o_image.el.complete && o_image.el.naturalWidth > 0)) return;
            let n_scl = Math.min(N_PX__MINIMAP_X / o_image.n_scl_x, N_PX__MINIMAP_Y / o_image.n_scl_y);
            let n_scl_x = Math.max(1, Math.round(o_image.n_scl_x * n_scl));
            let n_scl_y = Math.max(1, Math.round(o_image.n_scl_y * n_scl));
            let n_dpr = window.devicePixelRatio || 1;
            if(el_canvas.width !== Math.round(n_scl_x * n_dpr) || el_canvas.height !== Math.round(n_scl_y * n_dpr)){
                el_canvas.width = Math.round(n_scl_x * n_dpr);
                el_canvas.height = Math.round(n_scl_y * n_dpr);
                el_canvas.style.width = n_scl_x + 'px';
                el_canvas.style.height = n_scl_y + 'px';
            }
            let o_ctx = el_canvas.getContext('2d');
            o_ctx.setTransform(n_dpr, 0, 0, n_dpr, 0, 0);
            o_ctx.drawImage(b_video ? f_el_camera_frame(o_image.el) : o_image.el, 0, 0, n_scl_x, n_scl_y);

            let o_nor = f_o_rect_nor__visible(o_state.o_zoom__live, o_layout.o_box, o_layout.o_rect);
            let n_x = o_nor.n_x * n_scl_x;
            let n_y = o_nor.n_y * n_scl_y;
            let n_scl_x__view = o_nor.n_scl_x * n_scl_x;
            let n_scl_y__view = o_nor.n_scl_y * n_scl_y;
            // dim what is outside the window, then frame what is inside
            o_ctx.fillStyle = 'rgba(0,0,0,0.45)';
            o_ctx.beginPath();
            o_ctx.rect(0, 0, n_scl_x, n_scl_y);
            o_ctx.rect(n_x, n_y, n_scl_x__view, n_scl_y__view);
            o_ctx.fill('evenodd');
            o_ctx.strokeStyle = '#00d4aa';
            o_ctx.lineWidth = 1.5;
            o_ctx.strokeRect(n_x + 0.75, n_y + 0.75, Math.max(1, n_scl_x__view - 1.5), Math.max(1, n_scl_y__view - 1.5));
        },
    },
};

export { o_component__zoom_live };
