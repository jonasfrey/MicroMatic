import { o_component__icon } from './o_component__icon.js';
import { f_a_v__moved } from './smart_selector.module.js';
import {
    o_ml,
    f_create_class,
    f_update_class,
    f_delete_class,
    f_n_cnt__bbox__of_class,
    f_reorder_class,
} from './o_ml.module.js';

// The classes of the dataset, after the drawing
// 2026-11-29-pda_ui_mockup_ml_training_v2: key, colour, name, order and delete
// of every class, and below them the row that makes a new one. The tabs
// Dataset and Annotation of the ML Training window both show it: a click on a
// row, or its key 1 to 9, chooses the class of the next box.
// Draft, not in the drawing: the number of boxes a class has in the dataset,
// at the right of its name (user test 2026-11-30).

let o_component__ml_class_list = {
    name: 'component-ml-class-list',
    components: { ui_icon: o_component__icon },
    template: `
        <div class="cockpit-section">
            <div class="cockpit-section-head">
                <span class="cockpit-label">classes</span>
                <span class="ui-info" tabindex="0" role="note" data-tooltip="Classes&#10;Keys 1 to 9 choose the class of the next box and change the class of the box in edit mode."></span>
            </div>
            <div ref="el_class_list" class="ml-class-list cockpit-list">
                <div class="ml-class" v-for="(o_class, n_idx) in o_ml.a_o_class" :key="o_class.n_id" :data-id="o_class.n_id"
                    :class="{ active: o_class.n_id === o_ml.n_id__class__active, moving: o_class.n_id === n_id__class__moving }" @click="o_ml.n_id__class__active = o_class.n_id">
                    <span class="ml-class-key">{{ n_idx < 9 ? n_idx + 1 : '' }}</span>
                    <input class="ml-class-color" type="color" data-control-skip :value="o_class.s_color_hex" :aria-label="'Colour of ' + o_class.s_name"
                        @change="f_on_class_color(o_class, $event)" />
                    <input class="ml-class-name" type="text" data-control-skip :value="o_class.s_name" :aria-label="'Name of class ' + (n_idx + 1)" maxlength="50"
                        @change="f_on_class_name(o_class, $event)" @keydown.enter="$event.target.blur()" />
                    <span class="ml-class-count" data-tooltip="Boxes · draft&#10;How many boxes of this class the images of the dataset have.">{{ f_n_cnt__bbox__of_class(o_class) }}</span>
                    <button class="cockpit-icon-button ml-class-order" data-control-skip data-key-arrow @click.stop @pointerdown.stop.prevent="f_on_order_down(o_class, $event)"
                        @keydown.up.prevent="f_move_class(o_class, -1)" @keydown.down.prevent="f_move_class(o_class, 1)"
                        :aria-label="'Change order of class ' + o_class.s_name"
                        data-tooltip="Change order&#10;Drag up or down, or press the arrow keys. The keys 1 to 9 follow the order."><ui_icon s_name="order" /></button>
                    <button class="cockpit-icon-button danger" @click.stop="f_delete_class(o_class)" :aria-label="'Delete class ' + o_class.s_name" data-tooltip="Delete this class"><ui_icon s_name="trash" /></button>
                </div>
                <div class="ml-class ml-class--new">
                    <span class="ml-class-key">{{ o_ml.a_o_class.length < 9 ? o_ml.a_o_class.length + 1 : '' }}</span>
                    <input class="ml-class-name" type="text" data-control-skip aria-label="New class name" placeholder="new class" maxlength="50"
                        v-model="s_name__class__new" @keyup.enter="f_create_class" @blur="f_create_class" />
                </div>
            </div>
        </div>
    `,
    data: function() {
        return {
            o_ml: o_ml,
            b_class__creating: false,
            s_name__class__refused: '',
            s_name__class__new: '',
            // the class whose order handle is dragged, 0 for none
            n_id__class__moving: 0,
        };
    },
    methods: {
        f_n_cnt__bbox__of_class,
        // Enter creates the class, and so does leaving the field: a typed name is not lost
        f_create_class: async function(o_evt) {
            let s_name = this.s_name__class__new.trim();
            if(!s_name || this.b_class__creating) return;
            // a name that was refused stays in the field. leaving the field does not ask for it again.
            if(o_evt && o_evt.type === 'blur' && s_name === this.s_name__class__refused) return;
            this.b_class__creating = true;
            try {
                if(await f_create_class(s_name)) this.s_name__class__new = '';
                else this.s_name__class__refused = s_name;
            } finally {
                this.b_class__creating = false;
            }
        },
        f_on_class_name: async function(o_class, o_evt) {
            let s_name = o_evt.target.value.trim();
            if(s_name === '' || s_name === o_class.s_name || !await f_update_class(o_class, { s_name })){
                // an empty or refused name falls back to the stored one
                o_evt.target.value = o_class.s_name;
            }
        },
        f_on_class_color: function(o_class, o_evt) {
            f_update_class(o_class, { s_color_hex: o_evt.target.value });
        },
        // asked every time: one click on the wrong row must not take a class away
        f_delete_class: function(o_class) {
            let f_s_question = function(n_cnt__bbox) {
                if(n_cnt__bbox === 0) return 'Delete the class "' + o_class.s_name + '"?';
                return 'The class "' + o_class.s_name + '" is used by ' + n_cnt__bbox + (n_cnt__bbox === 1 ? ' box. Delete the class and this box?' : ' boxes. Delete the class and these boxes?');
            };
            let n_cnt__bbox = f_n_cnt__bbox__of_class(o_class);
            if(!confirm(f_s_question(n_cnt__bbox))) return;
            // the data server counts the stored boxes itself: it is asked again only when it knows of more
            f_delete_class(o_class, function(n_cnt__bbox__stored) {
                return n_cnt__bbox__stored <= n_cnt__bbox || confirm(f_s_question(n_cnt__bbox__stored));
            });
        },
        // the order handle of a class is dragged: the class follows the pointer row by row
        f_on_order_down: function(o_class, o_evt) {
            if(o_evt.button !== 0 || o_ml.s_activity !== '') return;
            let o_self = this;
            let a_o_class__start = o_ml.a_o_class;
            o_self.n_id__class__moving = o_class.n_id;
            let f_on_move = function(o_evt__move) {
                let a_el = [...o_self.$refs.el_class_list.querySelectorAll('.ml-class:not(.ml-class--new)')];
                let n_idx__to = a_el.findIndex(function(el){ return o_evt__move.clientY < el.getBoundingClientRect().bottom; });
                if(n_idx__to === -1) n_idx__to = a_el.length - 1;
                let n_idx__from = o_ml.a_o_class.findIndex(function(o){ return o.n_id === o_class.n_id; });
                if(n_idx__from !== -1 && n_idx__to !== n_idx__from) o_ml.a_o_class = f_a_v__moved(o_ml.a_o_class, n_idx__from, n_idx__to);
            };
            let f_on_end = function(o_evt__end) {
                window.removeEventListener('pointermove', f_on_move);
                window.removeEventListener('pointerup', f_on_end);
                window.removeEventListener('pointercancel', f_on_end);
                o_self.n_id__class__moving = 0;
                let a_o_class = o_ml.a_o_class;
                // the data server decides: until it has answered the old order is the true one
                o_ml.a_o_class = a_o_class__start;
                let b_changed = a_o_class.some(function(o, n_idx){ return o.n_id !== a_o_class__start[n_idx].n_id; });
                if(b_changed && o_evt__end.type === 'pointerup') f_reorder_class(a_o_class);
            };
            window.addEventListener('pointermove', f_on_move);
            window.addEventListener('pointerup', f_on_end);
            window.addEventListener('pointercancel', f_on_end);
        },
        // arrow keys on the order handle: one place up or down
        f_move_class: async function(o_class, n_step) {
            let n_idx = o_ml.a_o_class.findIndex(function(o){ return o.n_id === o_class.n_id; });
            let n_idx__to = n_idx + n_step;
            if(n_idx === -1 || n_idx__to < 0 || n_idx__to >= o_ml.a_o_class.length || o_ml.s_activity !== '') return;
            await f_reorder_class(f_a_v__moved(o_ml.a_o_class, n_idx, n_idx__to));
            // the row was moved, and with it the handle lost the cursor
            let el_list = this.$refs.el_class_list;
            let el_handle = el_list && el_list.querySelector('.ml-class[data-id="' + o_class.n_id + '"] .ml-class-order');
            if(el_handle) el_handle.focus();
        },
    },
};

export { o_component__ml_class_list };
