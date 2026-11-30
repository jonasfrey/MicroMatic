import { o_state, f_save_setting__debounced } from './index.js';
import { o_component__icon } from './o_component__icon.js';
import { o_component__ml_stage } from './o_component__ml_stage.js';
import { o_component__ml_viewer } from './o_component__ml_viewer.js';
import { o_component__ml_class_list } from './o_component__ml_class_list.js';
import { o_component__smart_selector } from './o_component__smart_selector.js';
import { o_component__login } from './o_component__login.js';
import { o_component__ml_curve } from './o_component__ml_curve.js';
import { f_a_o_point } from './ml_curve.module.js';
import { f_s_date_time } from './smart_selector.module.js';
import { N_CNT__FOCUS_LAYER_MAX, N_STEP__FOCUS_LAYER_MAX, f_n_cnt__focus_layer, f_n_step__focus_layer } from './ml_focus_layer.module.js';
import {
    o_ml,
    N_BYTE__FREE_WARN,
    f_save_config,
    f_camera_changed,
    f_o_dataset__current,
    f_a_s_reason__capture,
    f_logout,
    f_select_dataset,
    f_refresh_dataset_list__quiet,
    f_create_dataset,
    f_rename_dataset,
    f_delete_dataset,
    f_n_step__focus,
    f_preview_focus_layer,
    f_cancel_focus,
    f_capture,
    f_open_image,
    f_s_url__thumbnail,
    A_O_FORMAT__EXPORT,
    f_export,
    f_b_job__active,
    f_o_model_base,
    f_b_early_stop,
    f_train,
    f_cancel_train,
    f_select_model,
    f_delete_model,
    f_detect,
    f_watch_session,
} from './o_ml.module.js';

// ML Training: collect images, draw the boxes on them, train a model and apply
// it. Unlike every other window this one is docked to the right edge: the
// image keeps the rest of the screen and nothing lies on it.
//
// Layout after the drawing 2026-11-29-pda_ui_mockup_ml_training_v2: the window
// has tabs, one for each step.
//   Dataset     the dataset, its classes with the keys 1-9, export with its format and its size
//   Annotation  the image captured last and how many there are, the classes,
//               the focus layers (how many, steps between them, preview), capture
//   Training    the model that is trained, epochs, train. while a training runs:
//               epoch, iterations, loss and validation, and "train" fills up as
//               a progress bar
//   Inference   draft, not in the drawing: a trained model is chosen, applied
//               to the image and deleted. it cannot be changed.
// Boxes are drawn on a stored image only, never on the live image: "capture"
// stores the camera image and opens it in a frame of its own
// (o_component__ml_viewer.js, the boxes: o_component__ml_stage.js). The images
// of several focus layers form a focus group: a new box is created on all of
// them, and each can then be changed by itself.
// Microscope, objective and slide are in the middle of the top bar
// (o_component__hardware.js), who is logged in at its right end; the login
// screen is o_component__login.js.
// Draft, not in a drawing: the message in the middle of the image while the
// focus layers are visited or a detection is running, the line below
// "train" that says how the last training ended, and the format of the
// export next to "export" (user test 2026-11-30: "export" was taken for
// "capture", both were a wide button at the same place of their tab).
// Draft as well, after the same user test: in the tab Training the curves of
// a training, epoch by epoch (o_component__ml_curve.js), which stay until the
// next training starts, and "stop early" next to the epochs.

// below this number of images "train" asks first: a model trained with fewer is rarely a good one
let N_CNT__IMAGE_GOOD = 20;

let o_component__ml_training = {
    name: 'component-ml-training',
    components: {
        ui_icon: o_component__icon,
        ml_stage: o_component__ml_stage,
        ml_viewer: o_component__ml_viewer,
        ml_class_list: o_component__ml_class_list,
        smart_selector: o_component__smart_selector,
        ml_login: o_component__login,
        ml_curve: o_component__ml_curve,
    },
    template: `
        <ml_login />
        <teleport to="#toolbar-ml" defer>
            <span class="ml-chip warning" v-if="o_ml.b_probed && !o_ml.b_reachable" data-tooltip="Data server offline&#10;Start it in a terminal with: deno task launch">
                <ui_icon s_name="database" /><span>offline</span></span>
            <!-- drawing 2026-11-29-pda_ui_login_jonas_frey: who is logged in shows in the tooltip of the pictogram -->
            <template v-if="o_ml.o_person">
                <span class="ml-account" tabindex="0" role="img" :aria-label="'Logged in: ' + o_ml.o_person.s_name + ', ' + o_ml.o_organisation.s_name"
                    :data-tooltip="o_ml.o_organisation.s_name + '\\n' + o_ml.o_person.s_name"><ui_icon s_name="user" /></span>
                <button class="toolbar-toggle toolbar-icon" data-control-skip @click="f_logout" aria-label="Log out" data-tooltip="Log out&#10;Back to the login screen."><ui_icon s_name="logout" /></button>
            </template>
        </teleport>

        <section class="overlay-panel ml-dock" :class="{ visible: o_state.o_panel_visibility.ml_training }" aria-label="ML Training">
            <div class="ml-dock-header">
                <h2><ui_icon s_name="ml" /> ML Training</h2>
                <span class="panel-state running" v-if="o_ml.s_activity !== ''">{{ o_ml.s_activity }}</span>
                <button class="panel-close" @click="f_close" aria-label="Close ML Training">&times;</button>
            </div>
            <div class="ml-tab-list" role="tablist" aria-label="ML Training" v-if="o_ml.o_person">
                <button class="ml-tab" v-for="o_tab in a_o_tab" :key="o_tab.s_name" :class="{ active: s_tab === o_tab.s_name }" type="button" role="tab" data-control-skip
                    :aria-selected="s_tab === o_tab.s_name" :aria-label="o_tab.s_label" :data-tooltip="o_tab.s_tooltip" @click="f_set_tab(o_tab.s_name)">
                    <span class="ml-tab-title">{{ o_tab.s_label }}</span>
                    <span class="ml-tab-value" v-if="o_tab.s_value">{{ o_tab.s_value }}</span>
                </button>
            </div>
            <div class="ml-dock-body">
                <p class="cockpit-status error" role="alert" v-if="o_ml.b_probed && !o_ml.b_reachable"
                    data-tooltip="Data server offline&#10;Start it in a terminal with: deno task launch">data server offline</p>
                <button class="btn-small ml-login-open" v-else-if="o_ml.b_probed && !o_ml.o_person" @click="o_ml.b_skip__login = false" aria-label="Login screen"
                    data-tooltip="Login&#10;The ML features need an account. Opens the login screen."><ui_icon s_name="user" /> Login</button>
                <p class="cockpit-status warning" role="status" v-else-if="b_disk_low"
                    data-tooltip="Disk space&#10;Below 1 GB the data server accepts no new image.">{{ s_byte__free }} free</p>

                <template v-if="o_ml.o_person && s_tab === 'dataset'">
                    <div class="cockpit-section ml-section--first">
                        <div class="cockpit-section-head">
                            <span class="cockpit-label ml-label"><ui_icon s_name="dataset" /> dataset</span>
                        </div>
                        <smart_selector class="ml-dataset" s_name__kind="dataset" :a_o_object="o_ml.a_o_dataset" :n_id="o_state.o_ml_config.n_id__dataset"
                            :a_o_field="a_o_field__name" :n_len__max="34" :s_tooltip="s_tooltip__dataset" :f_s_url__thumbnail="f_s_url__thumbnail__dataset"
                            :f_select="f_select_dataset" :f_b_create="f_b_create_dataset" :f_b_update="f_b_update_dataset" :f_delete="f_delete_dataset"
                            :f_refresh="f_refresh_dataset_list__quiet" />
                    </div>
                    <ml_class_list v-if="o_dataset" />
                    <div class="cockpit-footer" v-if="o_dataset">
                        <div class="cockpit-row ml-export-row">
                            <select class="ml-export-format" data-control-skip v-model="s_format__export" :disabled="o_ml.s_activity !== ''" aria-label="Export format"
                                data-tooltip="Export format · draft&#10;How the images and their boxes are written into the export.">
                                <option v-for="o_format in A_O_FORMAT__EXPORT" :key="o_format.s_name" :value="o_format.s_name">{{ o_format.s_label }}</option>
                            </select>
                            <button class="btn-small ml-export" @click="f_export" :disabled="o_ml.s_activity !== ''" aria-label="export"
                                :data-tooltip="s_tooltip__export"><ui_icon s_name="download" /> export<template v-if="s_byte__export"> ({{ s_byte__export }})</template></button>
                        </div>
                    </div>
                </template>

                <p class="cockpit-status ml-section--first" role="status" v-else-if="o_ml.o_person && !o_dataset && s_tab !== 'inference'"
                    data-tooltip="No dataset&#10;Select or create a dataset in the tab Dataset.">no dataset</p>

                <template v-else-if="o_ml.o_person && s_tab === 'annotation'">
                    <div class="cockpit-section ml-section--first">
                        <button class="ml-image-card" type="button" @click="f_open_image__last" :disabled="!o_image__last || o_ml.s_activity !== ''" aria-label="Images"
                            data-tooltip="Images&#10;The image captured last, and how many images the dataset has. Click to see the stored images and to draw their boxes.">
                            <span class="ml-thumbnail">
                                <img v-if="s_url__thumbnail" :src="s_url__thumbnail" alt="" draggable="false" />
                                <ui_icon v-else s_name="image" />
                            </span>
                            <span class="ml-image-count">
                                <span class="cockpit-label">images</span>
                                <span class="cockpit-readout">{{ o_dataset.n_cnt__image__done }}/{{ o_dataset.n_cnt__image }}</span>
                            </span>
                        </button>
                    </div>
                    <ml_class_list />
                    <div class="cockpit-footer">
                        <div class="cockpit-section-head">
                            <span class="cockpit-label">focus layers</span>
                            <span class="ui-info" tabindex="0" role="note" data-tooltip="Focus layers&#10;With more than one, capture takes one image at each of them: the focus motor moves the given number of steps from layer to layer, around the focus as it is. A new box is then created on all these images."></span>
                        </div>
                        <div class="cockpit-row ml-focus-row">
                            <label for="ml-focus-count" class="cockpit-label">n</label>
                            <input id="ml-focus-count" type="number" data-control-skip min="1" :max="N_CNT__FOCUS_LAYER_MAX" step="1" aria-label="Number of focus layers"
                                v-model.number="o_state.o_ml_config.n_cnt__focus_layer" @change="f_on_focus_change" :disabled="o_ml.s_activity !== ''" />
                            <label for="ml-focus-step" class="cockpit-label">steps</label>
                            <input id="ml-focus-step" type="number" data-control-skip min="1" :max="N_STEP__FOCUS_LAYER_MAX" step="1" aria-label="Steps between two focus layers"
                                v-model.number="o_state.o_ml_config.n_step__focus_layer" @change="f_on_focus_change" :disabled="o_ml.s_activity !== ''" />
                            <button class="btn-small" @click="f_preview_focus_layer" :disabled="s_reason__preview !== ''" aria-label="preview" :data-tooltip="s_tooltip__preview">preview</button>
                        </div>
                        <button class="btn-small ml-wide ml-capture" @click="f_capture" :disabled="b_capture_blocked" aria-label="capture" :data-tooltip="s_tooltip__capture"><ui_icon s_name="capture_image" /> capture</button>
                    </div>
                </template>

                <template v-else-if="o_ml.o_person && s_tab === 'training'">
                    <div class="cockpit-section ml-section--first">
                        <div class="cockpit-section-head">
                            <span class="cockpit-label ml-label"><ui_icon s_name="brain" /> model</span>
                        </div>
                        <smart_selector class="ml-model" s_name__kind="model" s_icon="brain" s_icon__option="brain" :a_o_object="a_o_model__new" :n_id="n_id__model__new"
                            :a_o_field="a_o_field__name" :n_len__max="34" :s_tooltip="s_tooltip__model__new" :s_disabled="b_job_active ? 'A training is running.' : ''"
                            :f_s_detail="f_s_detail__model__new" :f_select="f_select_model__new" />
                    </div>
                    <div class="cockpit-section">
                        <div class="cockpit-row ml-epoch-row">
                            <div class="cockpit-field ml-field--epoch" data-tooltip="Epochs&#10;How many times the training goes through all images.">
                                <label for="ml-epoch">epochs</label>
                                <input id="ml-epoch" type="number" data-control-skip min="1" max="1000" step="1" :disabled="b_job_active"
                                    v-model.number="o_state.o_ml_config.n_epoch" @change="f_on_epoch_change" />
                            </div>
                            <label class="cockpit-check ml-early-stop" :class="{ disabled: b_job_active || !b_validation }" :data-tooltip="s_tooltip__early_stop">
                                <input id="ml-early-stop" type="checkbox" data-control-skip :checked="b_early_stop" :disabled="b_job_active || !b_validation" @change="f_on_early_stop_change" /> stop early</label>
                        </div>
                    </div>
                    <div class="ml-install" role="status" v-if="b_job_installing"
                        data-tooltip="Installing · draft&#10;The model is not installed yet: its library is downloaded and installed, then the training starts. The line below is what the installation says.">
                        <span class="cockpit-label">installing {{ o_model_base__job ? o_model_base__job.s_label : '' }}</span>
                        <span class="ml-install-text">{{ o_ml.o_job.s_message || 'starting' }}</span>
                    </div>
                    <div class="ml-metric-grid" role="group" aria-label="Training progress" v-else-if="b_job_active">
                        <div class="ml-metric" v-for="o_metric in a_o_metric" :key="o_metric.s_label" :data-tooltip="o_metric.s_tooltip">
                            <span class="cockpit-label">{{ o_metric.s_label }}</span>
                            <span class="ml-metric-value">{{ o_metric.s_value }}</span>
                            <span class="ml-metric-trend" :class="{ good: o_metric.b_good, bad: !o_metric.b_good }" v-if="o_metric.s_trend">{{ o_metric.s_trend }}</span>
                        </div>
                    </div>
                    <ml_curve v-for="o_curve in a_o_curve" :key="o_curve.s_title" v-bind="o_curve" />
                    <div class="cockpit-footer">
                        <div class="cockpit-status" :class="{ error: o_ml.o_job.s_status === 'error' }" role="status" v-if="s_status__job">{{ s_status__job }}</div>
                        <div class="ml-job-error" role="alert" v-if="s_error__job">{{ s_error__job }}</div>
                        <button class="btn-small ml-wide ml-train" v-if="!b_job_active" @click="f_train" :disabled="o_ml.s_activity !== '' || !o_model_base" aria-label="train"
                            :data-tooltip="s_tooltip__train"><ui_icon s_name="ml_brain_gear" /> train</button>
                        <button class="btn-small ml-wide ml-train ml-train--running" v-else @click="f_cancel_train" :disabled="o_ml.s_activity !== ''" aria-label="cancel training"
                            :style="{ '--ml-progress': n_percent__job + '%' }" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="n_percent__job"
                            data-tooltip="Training&#10;The bar fills up as the training goes on. A model that is not installed yet is installed first. Click to cancel."><ui_icon s_name="ml_brain_gear" /> train<span class="ml-train-percent">{{ b_job_installing ? 'installing' : n_percent__job + '% complete' }}</span></button>
                    </div>
                </template>

                <template v-else-if="o_ml.o_person && s_tab === 'inference'">
                    <div class="cockpit-section ml-section--first">
                        <div class="cockpit-section-head">
                            <span class="cockpit-label ml-label"><ui_icon s_name="brain" /> model</span>
                            <span class="cockpit-readout dim" data-tooltip="Draft&#10;This tab is not drawn yet.">draft</span>
                        </div>
                        <smart_selector class="ml-model" s_name__kind="model" s_icon="brain" s_icon__option="brain" :a_o_object="o_ml.a_o_model" :n_id="o_state.o_ml_config.n_id__model"
                            :a_o_field="a_o_field__name" :n_len__max="34" :s_tooltip="s_tooltip__model" :f_s_detail="f_s_detail__model"
                            :f_select="f_select_model" :f_delete="f_delete_model" />
                    </div>
                    <div class="cockpit-footer">
                        <div class="cockpit-row" v-if="o_ml.a_o_prediction.length">
                            <span class="cockpit-status cockpit-grow" role="status">{{ o_ml.a_o_prediction.length }}{{ o_ml.a_o_prediction.length === 1 ? ' prediction' : ' predictions' }}</span>
                            <button class="cockpit-icon-button" :class="{ active: o_ml.b_prediction }" @click="o_ml.b_prediction = !o_ml.b_prediction"
                                aria-label="Show predictions" :aria-pressed="o_ml.b_prediction" data-tooltip="Show or hide the predictions"><ui_icon s_name="detection" /></button>
                        </div>
                        <button class="btn-small ml-wide" @click="f_detect" :disabled="!o_state.o_ml_config.n_id__model || o_ml.s_activity !== ''" aria-label="detect objects"
                            data-tooltip="Detect objects&#10;Apply the chosen model to the image. What it finds is shown dashed and is never saved. On the live image it goes as soon as X or Y moves."><ui_icon s_name="detection" /> detect objects</button>
                    </div>
                </template>
            </div>
        </section>

        <teleport to="body">
            <div class="ml-progress-backdrop" :class="{ 'ml-progress-backdrop--preview': o_ml.o_progress__focus && o_ml.o_progress__focus.b_preview }" v-if="o_progress__stage">
                <div class="ml-progress" role="status" :data-tooltip="o_progress__stage.s_tooltip">
                    <span class="ml-progress-spinner" aria-hidden="true"></span>
                    <span class="ml-progress-text" :class="{ 'ml-progress-text--capture': o_ml.o_progress__focus }">{{ o_progress__stage.s_text }}</span>
                    <button class="btn-small" v-if="o_ml.o_progress__focus" data-control-skip @click="f_cancel_focus" :disabled="o_ml.o_progress__focus.b_cancel || o_ml.o_progress__focus.b_return" aria-label="cancel"
                        data-tooltip="Cancel&#10;Stop the focus motor. No image of this capture is kept.">cancel</button>
                </div>
            </div>
        </teleport>

        <ml_viewer />
        <ml_stage />
    `,
    data: function() {
        return {
            o_state: o_state,
            o_ml: o_ml,
            N_CNT__FOCUS_LAYER_MAX: N_CNT__FOCUS_LAYER_MAX,
            N_STEP__FOCUS_LAYER_MAX: N_STEP__FOCUS_LAYER_MAX,
            a_o_field__name: [{ s_key: 's_name', s_label: 'name', n_len__max: 100 }],
            A_O_FORMAT__EXPORT: A_O_FORMAT__EXPORT,
            // s_name of the format "export" is asked for
            s_format__export: A_O_FORMAT__EXPORT[0].s_name,
        };
    },
    computed: {
        o_dataset: function() {
            return f_o_dataset__current();
        },
        // the tabs in the order of the work; s_value: what a tab says below its title
        a_o_tab: function() {
            let o_dataset = this.o_dataset;
            return [
                { s_name: 'dataset', s_label: 'Dataset', s_value: o_dataset ? o_dataset.s_name : '', s_tooltip: 'Dataset\nThe dataset, its classes and its export.' + (o_dataset ? '\nChosen: ' + o_dataset.s_name : '') },
                { s_name: 'annotation', s_label: 'Annotation', s_value: '', s_tooltip: 'Annotation\nCapture images and draw the boxes on them.' },
                { s_name: 'training', s_label: 'Training', s_value: '', s_tooltip: 'Training\nTrain a model with the images of the dataset.' },
                { s_name: 'inference', s_label: 'Inference', s_value: '', s_tooltip: 'Inference · draft\nApply a trained model to the image. This tab is not drawn yet.' },
            ];
        },
        s_tab: function() {
            let s_tab = o_state.o_ml_config.s_tab;
            return this.a_o_tab.some(function(o_tab){ return o_tab.s_name === s_tab; }) ? s_tab : 'dataset';
        },
        b_disk_low: function() {
            return o_ml.n_byte__free !== null && o_ml.n_byte__free < N_BYTE__FREE_WARN;
        },
        s_byte__free: function() {
            return (o_ml.n_byte__free / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
        },
        s_tooltip__dataset: function() {
            let o_dataset = this.o_dataset;
            if(!o_dataset) return 'Every image and every class belongs to a dataset.';
            return 'Created by ' + o_dataset.s_name__person + ' · ' + o_dataset.n_cnt__image + (o_dataset.n_cnt__image === 1 ? ' image' : ' images');
        },
        // the size of the export, '' while the data server has not said it
        s_byte__export: function() {
            let o_export = o_ml.o_export;
            if(!o_export || !Number.isFinite(o_export.n_byte)) return '';
            let n_mb = o_export.n_byte / (1024 * 1024);
            if(n_mb >= 1024) return (n_mb / 1024).toFixed(1) + ' GB';
            return (n_mb >= 10 ? Math.round(n_mb) : n_mb.toFixed(1)) + ' MB';
        },
        s_tooltip__export: function() {
            let o_export = o_ml.o_export;
            let s_format__export = this.s_format__export;
            let o_format = A_O_FORMAT__EXPORT.find(function(o){ return o.s_name === s_format__export; });
            return 'Export\nDownload the images of the dataset with their boxes in ' + o_format.s_label + ' format (tar)'
                + (o_export ? ': ' + o_export.n_cnt__image + (o_export.n_cnt__image === 1 ? ' image.' : ' images.') : '.');
        },
        b_capture_blocked: function() {
            return o_ml.s_activity !== '' || f_a_s_reason__capture().length > 0;
        },
        n_cnt__focus_layer: function() {
            return f_n_cnt__focus_layer(o_state.o_ml_config.n_cnt__focus_layer);
        },
        s_tooltip__capture: function() {
            let a_s_reason = f_a_s_reason__capture();
            if(a_s_reason.length) return 'Capture\n' + a_s_reason.join('\n');
            return 'Capture\nStore the camera image in the dataset'
                + (this.n_cnt__focus_layer > 1 ? ', one image at each of the ' + this.n_cnt__focus_layer + ' focus layers' : '')
                + '. It opens then, to draw its boxes.';
        },
        // why the focus layers cannot be previewed right now, '' when they can
        s_reason__preview: function() {
            if(o_ml.s_activity !== '') return 'Wait until "' + o_ml.s_activity + '" has finished.';
            if(this.n_cnt__focus_layer < 2) return 'With one layer the image is taken where the focus is.';
            if(o_ml.o_image) return 'A stored image is shown. Click "done" first to see the live image.';
            if(f_n_step__focus() === null) return 'Focus layers need the Z motor. Connect the microcontroller.';
            return '';
        },
        s_tooltip__preview: function() {
            return 'Preview\n' + (this.s_reason__preview || 'The focus motor stays a moment on each focus layer and comes back: the live image shows what capture would take. Nothing is stored.');
        },
        // what the middle of the image says while the application is at work on it: { s_text, s_tooltip }, null otherwise
        o_progress__stage: function() {
            let o_progress = o_ml.o_progress__focus;
            if(o_progress){
                let s_text = (o_progress.b_preview ? 'focus layer ' : 'capturing focus layer ') + (o_progress.n_idx + 1) + '/' + o_progress.n_cnt;
                if(o_progress.b_cancel) s_text = 'cancelling';
                else if(o_progress.b_return) s_text = 'returning focus';
                return {
                    s_text,
                    s_tooltip: o_progress.b_preview
                        ? 'Preview · draft\nThe focus motor visits every focus layer. Until it is back no motor can be moved.'
                        : 'Capture · draft\nOne image is taken at each focus layer. Until the last one is stored no motor can be moved.',
                };
            }
            if(o_ml.s_activity === 'detect') return {
                s_text: 'detecting objects',
                s_tooltip: 'Detect objects · draft\nThe model looks for objects on the image. On the live image nothing is shown when X or Y moves meanwhile.',
            };
            return null;
        },
        // the image captured last
        o_image__last: function() {
            return o_ml.a_o_image.length ? o_ml.a_o_image[o_ml.a_o_image.length - 1] : null;
        },
        s_url__thumbnail: function() {
            return f_s_url__thumbnail(this.o_image__last);
        },
        b_job_active: function() {
            return f_b_job__active();
        },
        // the base model "train" fine-tunes, null until the data server has listed them
        o_model_base: function() {
            return f_o_model_base(o_state.o_ml_config.s_name__model_base);
        },
        // the data server installs the base model of the running job before it trains it
        b_job_installing: function() {
            return this.b_job_active && o_ml.o_job.s_status === 'installing';
        },
        o_model_base__job: function() {
            return o_ml.o_job ? f_o_model_base(o_ml.o_job.s_name__model_base) : null;
        },
        // what "train" can fine-tune: the base models, each under its own name.
        // a model that is trained already is not among them: it is applied in the tab Inference.
        a_o_model__new: function() {
            return o_ml.a_o_model_base.map(function(o_model_base, n_idx){
                return { n_id: n_idx + 1, s_name: o_model_base.s_label.replaceAll(' ', '-'), o_model_base };
            });
        },
        n_id__model__new: function() {
            let o_model__new = this.a_o_model__new.find(function(o){ return o.o_model_base.s_name === o_state.o_ml_config.s_name__model_base; });
            return o_model__new ? o_model__new.n_id : 0;
        },
        // exactly what is fine-tuned: the weights, who published them, what they were trained on,
        // how large the network is, the image it is trained with, and the library that trains it
        s_tooltip__model__new: function() {
            let o_model_base = this.o_model_base;
            if(!o_model_base) return 'The model a training fine-tunes.';
            return [
                o_model_base.s_name_file__weight,
                o_model_base.s_publisher,
                o_model_base.s_pretrained,
                (o_model_base.n_cnt__parameter / 1e6).toFixed(1) + ' M parameters',
                o_model_base.n_px__image + ' px',
                o_model_base.s_library + ' ' + (o_model_base.s_version__library || 'not installed'),
                o_model_base.s_license,
            ].join(' · ');
        },
        s_tooltip__train: function() {
            let o_model_base = this.o_model_base;
            return 'Train\nFine-tune ' + (o_model_base ? o_model_base.s_label : 'the chosen model')
                + ' with the images of the dataset. Needs at least 2 of them and 1 box; a good model needs at least ' + N_CNT__IMAGE_GOOD + ' images.'
                + (o_model_base && !o_model_base.s_version__library ? ' ' + o_model_base.s_label + ' is not installed yet: it is installed first, which can be a download of a few GB.' : '');
        },
        // how far the training is, in percent
        n_percent__job: function() {
            let o_job = o_ml.o_job;
            if(!o_job) return 0;
            let n_nor = Number.isFinite(o_job.n_progress_nor) ? o_job.n_progress_nor : o_job.n_epoch / o_job.n_epoch__total;
            return Math.min(Math.max(Math.round(n_nor * 100), 0), 100);
        },
        // what a running training says about itself: [{ s_label, s_value, s_trend, b_good, s_tooltip }].
        // a value the data server has not reported yet is a dash.
        a_o_metric: function() {
            let o_job = o_ml.o_job;
            if(!o_job) return [];
            let f_b_number = function(v){ return typeof v === 'number' && Number.isFinite(v); };
            let o_loss = { s_label: 'loss', s_value: '—', s_trend: '', b_good: true,
                s_tooltip: 'Loss\nHow far the model is off on the images it learns from. Lower is better.' };
            if(f_b_number(o_job.n_loss)) o_loss.s_value = o_job.n_loss.toFixed(3);
            if(f_b_number(o_job.n_loss__epoch) && f_b_number(o_job.n_loss__before)){
                o_loss.b_good = o_job.n_loss__epoch < o_job.n_loss__before;
                o_loss.s_trend = o_loss.b_good ? '↑ improving' : '↓ not improving';
            }
            let o_validation = { s_label: 'validation', s_value: '—', s_trend: '', b_good: true,
                s_tooltip: 'Validation\nHow well the model finds the objects on images it does not learn from (mAP at IoU 0.5). Higher is better. A dash: this kind of model is not validated while it trains.' };
            if(f_b_number(o_job.n_validation)){
                o_validation.s_value = (o_job.n_validation * 100).toFixed(1) + '%';
                if(f_b_number(o_job.n_validation__first)){
                    let n_percent = (o_job.n_validation - o_job.n_validation__first) * 100;
                    o_validation.b_good = n_percent >= 0;
                    o_validation.s_trend = (o_validation.b_good ? '↑ +' : '↓ −') + Math.abs(n_percent).toFixed(1) + '% this run';
                }
            }
            return [
                { s_label: 'epoch', s_value: Math.min(o_job.n_epoch + (o_job.s_status === 'running' ? 1 : 0), o_job.n_epoch__total) + '/' + o_job.n_epoch__total, s_trend: '', b_good: true,
                    s_tooltip: 'Epoch\nThe training goes through all images once per epoch: the one it is in, of how many.' },
                { s_label: 'iterations', s_value: f_b_number(o_job.n_iteration__per_sec) ? o_job.n_iteration__per_sec.toFixed(1) + '/second' : '—', s_trend: '', b_good: true,
                    s_tooltip: 'Iterations\nBatches of images the training works through per second.' },
                o_loss,
                o_validation,
            ];
        },
        // the chosen base model is validated while it trains: there is a validation to stop early by
        b_validation: function() {
            return !!this.o_model_base && !!this.o_model_base.b_validation;
        },
        // "stop early" as the box shows it: never set for a model that cannot stop early
        b_early_stop: function() {
            return f_b_early_stop();
        },
        s_tooltip__early_stop: function() {
            let o_model_base = this.o_model_base;
            if(o_model_base && !this.b_validation) return 'Stop early · draft\n' + o_model_base.s_label + ' is not validated while it trains: nothing says when to stop.';
            let n_epoch = o_ml.n_epoch__early_stop;
            return 'Stop early · draft\nEnd the training before its last epoch once the validation has not got better for '
                + (n_epoch === null ? 'some epochs' : (n_epoch === 1 ? '1 epoch' : n_epoch + ' epochs')) + '. The best model up to there is kept.'
                + ' With few images it can end too early: the validation then often stays at 0 for the first epochs.';
        },
        // the curves of the training that runs, or of the one that ran last: the props of each chart
        // (o_component__ml_curve.js). none before the first epoch is finished.
        a_o_curve: function() {
            let o_job = o_ml.o_job;
            let a_o_epoch = o_job && Array.isArray(o_job.a_o_epoch) ? o_job.a_o_epoch : [];
            if(!a_o_epoch.length) return [];
            let a_o_series__loss = [
                { s_name: 'training', s_label: 'training', n_slot: 1, a_o_point: f_a_o_point(a_o_epoch, 'n_loss') },
                { s_name: 'validation', s_label: 'validation', n_slot: 2, a_o_point: f_a_o_point(a_o_epoch, 'n_loss__validation') },
            ];
            return [
                { s_title: 'loss', a_o_series: a_o_series__loss, b_percent: false, b_zero: false,
                    s_tooltip: 'Loss · draft\nHow far the model is off, epoch by epoch: on the images it learns from (training) and on images it does not learn from (validation). Lower is better.'
                        + ' Where the training loss keeps falling while the validation loss rises, the model learns its images by heart.' },
                // the validation is about the same images as the validation loss: the same colour
                { s_title: 'validation', a_o_series: [{ s_name: 'validation', s_label: 'validation', n_slot: 2, a_o_point: f_a_o_point(a_o_epoch, 'n_validation') }], b_percent: true, b_zero: true,
                    s_tooltip: 'Validation · draft\nHow well the model finds the objects on images it does not learn from (mAP at IoU 0.5), epoch by epoch. Higher is better.' },
            ].map(function(o_curve){
                // a kind of model that does not report a value has no line for it, and no chart without a line
                return { ...o_curve, n_epoch__total: o_job.n_epoch__total, a_o_series: o_curve.a_o_series.filter(function(o_series){ return o_series.a_o_point.length > 0; }) };
            }).filter(function(o_curve){ return o_curve.a_o_series.length > 0; });
        },
        // how the last training ended; a running one shows its numbers instead
        s_status__job: function() {
            let o_job = o_ml.o_job;
            if(!o_job || this.b_job_active) return '';
            // a training that stopped early is done before its last epoch
            if(o_job.s_status === 'done' && o_job.b_early_stop && o_job.n_epoch < o_job.n_epoch__total){
                return 'trained ' + o_job.s_name + ' · stopped early at epoch ' + o_job.n_epoch + '/' + o_job.n_epoch__total;
            }
            if(o_job.s_status === 'done') return 'trained ' + o_job.s_name;
            if(o_job.s_status === 'cancelled') return 'training cancelled';
            return 'training failed';
        },
        // why the last training failed, as the data server says it: it stays until the next one starts
        s_error__job: function() {
            let o_job = o_ml.o_job;
            return o_job && o_job.s_status === 'error' ? o_job.s_message : '';
        },
        // below the name of the chosen model, which the element says itself
        s_tooltip__model: function() {
            let o_model = o_ml.a_o_model.find(function(o){ return o.n_id === o_state.o_ml_config.n_id__model; });
            if(!o_model) return 'A model appears here once it is trained.';
            let o_dataset = o_ml.a_o_dataset.find(function(o){ return o.n_id === o_model.n_o_dataset_n_id; });
            return this.f_s_detail__model(o_model)
                + '\nDataset: ' + (o_dataset ? o_dataset.s_name : (o_model.n_o_dataset_n_id ? 'another one' : 'deleted or none'));
        },
    },
    methods: {
        f_refresh_dataset_list__quiet,
        f_preview_focus_layer,
        f_cancel_focus,
        f_capture,
        f_export,
        f_detect,
        f_close: function() {
            o_state.o_panel_visibility.ml_training = false;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        },
        f_set_tab: function(s_tab) {
            o_state.o_ml_config.s_tab = s_tab;
            f_save_config();
        },
        f_logout: function() {
            if(confirm('Log out ' + o_ml.o_person.s_name + '?')) f_logout();
        },
        f_select_dataset: function(o_dataset) {
            if(o_dataset.n_id !== o_state.o_ml_config.n_id__dataset) f_select_dataset(o_dataset.n_id);
        },
        f_b_create_dataset: function(o_value) {
            return f_create_dataset(o_value.s_name);
        },
        f_b_update_dataset: function(o_dataset, o_value) {
            return f_rename_dataset(o_dataset, o_value.s_name);
        },
        f_s_url__thumbnail__dataset: function(o_dataset) {
            return f_s_url__thumbnail(o_dataset.o_image__last || null);
        },
        // deleting a dataset cannot be undone: the name has to be typed
        f_delete_dataset: function(o_dataset) {
            let s_name = prompt('Delete the dataset "' + o_dataset.s_name + '" with its ' + o_dataset.n_cnt__image
                + ' images? This cannot be undone. Export it first.\n\nType the name of the dataset to delete it:');
            if(s_name === null) return;
            if(s_name.trim() !== o_dataset.s_name){
                alert('The name does not match. Nothing was deleted.');
                return;
            }
            f_delete_dataset(o_dataset);
        },
        f_open_image__last: function() {
            if(this.o_image__last) f_open_image(this.o_image__last);
        },
        // an entry that cannot be used falls back to one that can
        f_on_focus_change: function() {
            o_state.o_ml_config.n_cnt__focus_layer = f_n_cnt__focus_layer(o_state.o_ml_config.n_cnt__focus_layer);
            o_state.o_ml_config.n_step__focus_layer = f_n_step__focus_layer(o_state.o_ml_config.n_step__focus_layer);
            f_save_config();
        },
        f_on_epoch_change: function() {
            let n_epoch = Math.round(Number(o_state.o_ml_config.n_epoch));
            o_state.o_ml_config.n_epoch = Math.min(Math.max(n_epoch || 1, 1), 1000);
            f_save_config();
        },
        f_on_early_stop_change: function(o_evt) {
            o_state.o_ml_config.b_early_stop = o_evt.target.checked;
            f_save_config();
        },
        // how the window names a base model; a name the data server does not list stands for itself
        f_s_label__model_base: function(s_name) {
            let o_model_base = f_o_model_base(s_name);
            return o_model_base ? o_model_base.s_label : s_name;
        },
        // the name of the model a training makes from a base model: "RF-DETR-Nano-" and the name of the dataset.
        // it is the name the model has in the tab Inference.
        f_s_name__model: function(o_model_base) {
            let o_dataset = this.o_dataset;
            return (o_model_base.s_label.replaceAll(' ', '-') + (o_dataset ? '-' + o_dataset.s_name : '')).slice(0, 100);
        },
        f_s_detail__model__new: function(o_model__new) {
            let o_model_base = o_model__new.o_model_base;
            return [
                o_model_base.s_publisher,
                (o_model_base.n_cnt__parameter / 1e6).toFixed(1) + ' M parameters',
                o_model_base.n_px__image + ' px',
                o_model_base.s_version__library ? o_model_base.s_library + ' ' + o_model_base.s_version__library : 'not installed',
            ].join(' · ');
        },
        f_select_model__new: function(o_model__new) {
            o_state.o_ml_config.s_name__model_base = o_model__new.o_model_base.s_name;
            f_save_config();
        },
        f_train: function() {
            let n_cnt = this.o_dataset.n_cnt__image__done;
            if(n_cnt < N_CNT__IMAGE_GOOD && !confirm('This dataset has ' + n_cnt + (n_cnt === 1 ? ' image.' : ' images.')
                + ' A good model needs at least ' + N_CNT__IMAGE_GOOD + '. Train anyway?')) return;
            f_train(this.f_s_name__model(this.o_model_base));
        },
        f_cancel_train: function() {
            if(confirm(this.b_job_installing ? 'Cancel the installation? The training does not start.' : 'Cancel the training? What it has learned so far is lost.')) f_cancel_train();
        },
        // the second line of a model in its list: what it was fine-tuned from, when it was made,
        // and with how many images it was trained
        f_s_detail__model: function(o_model) {
            let n_cnt = o_model.n_cnt__image;
            // a model that was trained before the number was stored
            let b_known = Number.isInteger(n_cnt);
            return (o_model.s_name__model_base ? this.f_s_label__model_base(o_model.s_name__model_base) + ' · ' : '')
                + f_s_date_time(o_model.n_ts_ms__created) + ' · ' + (b_known ? n_cnt : '—') + (n_cnt === 1 ? ' image' : ' images');
        },
        f_select_model: function(o_model) {
            f_select_model(o_model.n_id);
        },
        f_delete_model: function(o_model) {
            if(confirm('Delete the model "' + o_model.s_name + '"?')) f_delete_model(o_model);
        },
        f_on_video_size: function(o_evt) {
            if(o_evt.target && o_evt.target.id === 'webcamVideo') f_camera_changed();
        },
        // the image keeps clear of the dock; everything that measures the image has to measure again
        f_apply_open: function(b_open) {
            document.body.classList.toggle('ml-docked', b_open);
            this.$nextTick(function(){ window.dispatchEvent(new Event('resize')); });
        },
    },
    watch: {
        'o_state.o_panel_visibility.ml_training': function(b_open) {
            this.f_apply_open(!!b_open);
        },
        // the session of the data server needs the stored settings: the dataset chosen last time
        'o_state.b_applied__setting': {
            handler: function(b_applied) {
                if(b_applied) f_watch_session(true);
            },
            immediate: true,
        },
    },
    mounted: function() {
        this.f_apply_open(!!o_state.o_panel_visibility.ml_training);
        // the video element says when the camera image gets its size and when
        // the size changes. these events do not bubble, so they are caught on the way down.
        document.addEventListener('loadedmetadata', this.f_on_video_size, true);
        document.addEventListener('resize', this.f_on_video_size, true);
    },
    beforeUnmount: function() {
        document.body.classList.remove('ml-docked');
        document.removeEventListener('loadedmetadata', this.f_on_video_size, true);
        document.removeEventListener('resize', this.f_on_video_size, true);
        f_watch_session(false);
    },
};

export { o_component__ml_training };
