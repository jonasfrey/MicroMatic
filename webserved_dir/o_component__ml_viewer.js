import { o_state } from './index.js';
import {
    o_ml,
    f_o_class,
    f_save_bbox__now,
    f_keep_empty,
    f_annotate,
    f_n_idx__image,
    f_open_image,
    f_step_image,
    f_step_capture,
    f_close_image,
    f_delete_image,
    f_load_thumbnail,
} from './o_ml.module.js';
import { o_component__icon } from './o_component__icon.js';
import { f_o_edge } from './ml_bbox.module.js';
import { f_s_date_time } from './smart_selector.module.js';
import { f_o_place__focus_group } from './ml_focus_layer.module.js';

// A stored image of the dataset, after the drawing
// 2026-11-29-pda_ui_ml_training_captured_image: it must never be taken for the
// live image, so it has a frame of its own that lies on the live image, with a
// head that says which image it is (name as in the export, date, its place
// among the images of the dataset) and a button that brings the live image
// back. At the right all images of the dataset, newest last, each with
// its boxes; a click opens it.
// The image itself with its boxes is o_component__ml_stage.js, which lies in
// the frame.
// Draft, not in the drawing: the place of an image in its focus group with the
// two buttons that jump from capture to capture, the number of boxes with the
// state of saving, the question before an image is left without a box, and
// "done" with a check mark where the drawing has the close button × (user
// test 2026-11-30: with × it was not clear that the boxes are saved).

// a thumbnail is fetched when its tile scrolls into view, not for the whole dataset at once
let o_observer = null;
let f_o_observer = function() {
    if(!o_observer){
        o_observer = new IntersectionObserver(function(a_o_entry) {
            for(let o_entry of a_o_entry){
                if(!o_entry.isIntersecting) continue;
                o_observer.unobserve(o_entry.target);
                if(o_entry.target.o_image__thumbnail) f_load_thumbnail(o_entry.target.o_image__thumbnail);
            }
        });
    }
    return o_observer;
};

// v-visible="o_image": loads the thumbnail of the image once the element is seen
let o_directive__visible = {
    mounted: function(el, o_binding) {
        el.o_image__thumbnail = o_binding.value;
        f_o_observer().observe(el);
    },
    updated: function(el, o_binding) {
        let n_id = o_binding.value ? o_binding.value.n_id : 0;
        let n_id__old = o_binding.oldValue ? o_binding.oldValue.n_id : 0;
        if(n_id === n_id__old) return;
        el.o_image__thumbnail = o_binding.value;
        // observing again reports at once whether the element is seen
        f_o_observer().unobserve(el);
        f_o_observer().observe(el);
    },
    unmounted: function(el) {
        f_o_observer().unobserve(el);
    },
};

let o_component__ml_viewer = {
    name: 'component-ml-viewer',
    components: { ui_icon: o_component__icon },
    directives: { visible: o_directive__visible },
    template: `
        <teleport to="body">
            <div class="ml-viewer-backdrop" v-if="b_open"></div>
            <section class="ml-viewer" v-if="b_open" aria-label="Stored image">
                <div class="ml-viewer-head">
                    <span class="ml-viewer-name" data-tooltip="Stored image&#10;Its name in an export. This is not the live image: &quot;done&quot; brings the live image back."><ui_icon s_name="image" />{{ o_ml.o_image.n_id }}.png</span>
                    <span class="cockpit-readout dim">{{ s_date }}</span>
                    <span class="ml-viewer-focus" v-if="o_place" data-tooltip="Focus group · draft&#10;This image is one of several focus layers of one capture. A new box is created on all of them, a change or a removal stays with this image.">focus {{ o_place.n_idx + 1 }}/{{ o_place.n_cnt }}</span>
                    <span class="cockpit-status ml-viewer-status" :class="{ running: o_ml.s_status__save === 'saving', error: o_ml.s_status__save === 'error' }" role="status">{{ s_status }}</span>
                    <button class="btn-small" v-if="o_ml.s_status__save === 'error'" @click="f_save_bbox__now" aria-label="retry">retry</button>
                    <div class="ml-viewer-pager">
                        <button class="cockpit-icon-button" v-if="b_focus_group" @click="f_step_capture(-1)" :disabled="b_busy || !b_capture__before" aria-label="Previous capture"
                            data-tooltip="Previous capture · draft&#10;Skips the other focus layers of a capture."><ui_icon s_name="rewind" /></button>
                        <button class="cockpit-icon-button ml-viewer-previous" @click="f_step_image(-1)" :disabled="b_busy || n_idx <= 0" aria-label="Previous image" data-tooltip="Previous image"><ui_icon s_name="chevron" /></button>
                        <span class="cockpit-readout" data-tooltip="Image&#10;Its place among the images of the dataset, in the order they were taken.">{{ n_idx + 1 }}/{{ o_ml.a_o_image.length }}</span>
                        <button class="cockpit-icon-button ml-viewer-next" @click="f_step_image(1)" :disabled="b_busy || n_idx >= o_ml.a_o_image.length - 1" aria-label="Next image" data-tooltip="Next image"><ui_icon s_name="chevron" /></button>
                        <button class="cockpit-icon-button ml-viewer-flip" v-if="b_focus_group" @click="f_step_capture(1)" :disabled="b_busy || !b_capture__after" aria-label="Next capture"
                            data-tooltip="Next capture · draft&#10;Skips the other focus layers of a capture."><ui_icon s_name="rewind" /></button>
                    </div>
                    <button class="btn-small ml-viewer-done" @click="f_close_image" :disabled="b_busy" aria-label="done"
                        data-tooltip="Done · draft&#10;The boxes of this image are saved. Back to the live image."><ui_icon s_name="check" /> done</button>
                </div>
                <div ref="el_strip" class="ml-viewer-strip cockpit-list" role="group" aria-label="Images of the dataset">
                    <div class="ml-viewer-item" v-for="o_image in o_ml.a_o_image" :key="o_image.n_id" :data-id="o_image.n_id"
                        :class="{ active: o_ml.o_image.n_id === o_image.n_id }" v-visible="o_image">
                        <button class="ml-viewer-open" data-control-skip @click="f_open_image(o_image)" :disabled="b_busy" :aria-label="'Open image ' + o_image.n_id"
                            :data-tooltip="f_s_tooltip(o_image)">
                            <img v-if="o_ml.o_s_url__thumbnail[o_image.n_id]" :src="o_ml.o_s_url__thumbnail[o_image.n_id]" alt="" draggable="false" />
                            <ui_icon v-else s_name="image" />
                        </button>
                        <svg class="ml-viewer-bbox" v-if="o_ml.o_s_url__thumbnail[o_image.n_id] && o_image.a_o_bbox.length"
                            :viewBox="'0 0 ' + o_image.n_scl_x + ' ' + o_image.n_scl_y" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                            <rect v-for="(o_bbox, n_idx__bbox) in o_image.a_o_bbox" :key="n_idx__bbox" v-bind="f_o_rect(o_image, o_bbox)" :style="{ color: f_s_color(o_bbox) }" />
                        </svg>
                        <span class="ml-viewer-count">{{ o_image.a_o_bbox.length }}</span>
                        <button class="cockpit-icon-button danger ml-viewer-delete" data-control-skip @click="f_delete(o_image)" :disabled="b_busy"
                            :aria-label="'Delete image ' + o_image.n_id" data-tooltip="Delete this image and its boxes"><ui_icon s_name="trash" /></button>
                    </div>
                </div>
            </section>
            <div class="ml-ask-backdrop" v-if="b_open && o_ml.b_ask__empty" @pointerdown.self="f_annotate">
                <div class="ml-ask" role="alertdialog" aria-modal="true" aria-labelledby="ml-ask-text" @keydown.escape="f_annotate">
                    <p id="ml-ask-text">{{ s_question }}</p>
                    <div class="ml-ask-row">
                        <button ref="el_annotate" class="btn-small" data-control-skip @click="f_annotate" aria-label="annotate"
                            data-tooltip="Annotate&#10;Back to the image, to draw its boxes.">annotate</button>
                        <button class="btn-small" data-control-skip @click="f_keep_empty" aria-label="keep"
                            data-tooltip="Keep&#10;The image stays in the dataset without a box: an example without objects.">keep</button>
                    </div>
                </div>
            </div>
        </teleport>
    `,
    data: function() {
        return {
            o_state: o_state,
            o_ml: o_ml,
        };
    },
    computed: {
        b_open: function() {
            return !!o_state.o_panel_visibility.ml_training && o_ml.b_still && !!o_ml.o_image;
        },
        b_busy: function() {
            return o_ml.s_activity !== '';
        },
        n_idx: function() {
            return f_n_idx__image();
        },
        s_date: function() {
            return f_s_date_time(o_ml.o_image.n_ts_ms__created);
        },
        // { n_idx, n_cnt } of the image in its focus group, null for an image on its own
        o_place: function() {
            return f_o_place__focus_group(o_ml.a_o_image, o_ml.o_image);
        },
        // the dataset has captures of several focus layers: there is something to skip
        b_focus_group: function() {
            return o_ml.a_o_image.some(function(o_image){ return !!o_image.n_o_focus_group_n_id; });
        },
        // an image of another capture lies before / after the image on the stage
        b_capture__before: function() {
            return this.f_b_capture(o_ml.a_o_image.slice(0, Math.max(this.n_idx, 0)));
        },
        b_capture__after: function() {
            return this.f_b_capture(o_ml.a_o_image.slice(this.n_idx + 1));
        },
        s_status: function() {
            let n_cnt = o_ml.a_o_bbox.length;
            let n_cnt__prediction = o_ml.a_o_prediction.length;
            let a_s_part = [n_cnt + (n_cnt === 1 ? ' box' : ' boxes')];
            if(n_cnt__prediction > 0) a_s_part.push(n_cnt__prediction + (n_cnt__prediction === 1 ? ' prediction' : ' predictions'));
            if(o_ml.s_status__save) a_s_part.push(o_ml.s_status__save);
            return a_s_part.join(' · ');
        },
        s_question: function() {
            let n_cnt = o_ml.a_n_id__image__fresh.length;
            return n_cnt > 1
                ? 'Do you really want these ' + n_cnt + ' images without annotations?'
                : 'Do you really want this image without annotations?';
        },
    },
    methods: {
        f_save_bbox__now,
        f_keep_empty,
        f_annotate,
        f_open_image,
        f_step_image,
        f_step_capture,
        f_close_image,
        // one of these images belongs to another capture than the image on the stage
        f_b_capture: function(a_o_image) {
            let n_id__group = o_ml.o_image.n_o_focus_group_n_id;
            return a_o_image.some(function(o_image){ return !n_id__group || o_image.n_o_focus_group_n_id !== n_id__group; });
        },
        // svg attributes of a box, in the pixels of its image
        f_o_rect: function(o_image, o_bbox) {
            let o_edge = f_o_edge(o_bbox);
            return {
                x: o_edge.n_x__min * o_image.n_scl_x,
                y: o_edge.n_y__min * o_image.n_scl_y,
                width: o_bbox.n_scl_x_nor * o_image.n_scl_x,
                height: o_bbox.n_scl_y_nor * o_image.n_scl_y,
            };
        },
        f_s_color: function(o_bbox) {
            let o_class = f_o_class(o_bbox.n_o_class_n_id);
            return o_class ? o_class.s_color_hex : '#ffffff';
        },
        f_s_tooltip: function(o_image) {
            let o_place = f_o_place__focus_group(o_ml.a_o_image, o_image);
            return o_image.n_id + '.png · ' + f_s_date_time(o_image.n_ts_ms__created) + '\n'
                + o_image.a_o_bbox.length + (o_image.a_o_bbox.length === 1 ? ' box' : ' boxes')
                + (o_place ? ' · focus ' + (o_place.n_idx + 1) + '/' + o_place.n_cnt : '') + '\n'
                + o_image.n_scl_x + ' × ' + o_image.n_scl_y + ' px';
        },
        f_delete: function(o_image) {
            let n_cnt = o_image.a_o_bbox.length;
            if(!confirm('Delete the image ' + o_image.n_id + '.png and its ' + n_cnt + (n_cnt === 1 ? ' box?' : ' boxes?'))) return;
            f_delete_image(o_image);
        },
        // the tile of the image on the stage is in sight
        f_show_active: function() {
            let o_self = this;
            o_self.$nextTick(function(){
                let el = o_self.$refs.el_strip && o_self.$refs.el_strip.querySelector('.ml-viewer-item.active');
                if(el) el.scrollIntoView({ block: 'nearest' });
            });
        },
    },
    watch: {
        // the live image lies behind the frame: what belongs to it keeps out of the way
        b_open: {
            handler: function(b_open) {
                document.body.classList.toggle('ml-viewing', b_open);
            },
            immediate: true,
        },
        'o_ml.o_image': function() {
            this.f_show_active();
        },
        // the question opens under the hands of whoever leaves the image: the safe answer gets the cursor
        'o_ml.b_ask__empty': function(b_ask) {
            let o_self = this;
            if(b_ask) o_self.$nextTick(function(){ if(o_self.$refs.el_annotate) o_self.$refs.el_annotate.focus(); });
        },
    },
    beforeUnmount: function() {
        document.body.classList.remove('ml-viewing');
    },
};

export { o_component__ml_viewer };
