import { o_component__icon } from './o_component__icon.js';
import { f_s_text__short, f_a_o_object__sorted } from './smart_selector.module.js';

// Smart select v2, after the drawing 2026-11-29-pda_ui_smart_select_v2_jonas_frey
// (docs/features/hgc_ui/input_elements/smart_select/) and its readme_hgc.md
// (04_Entwicklung/Konzept/UI/smartselector of the diploma): one simple button
// opens a popup, the popup is the create / read / update / delete for the
// objects of one kind with all functions in one.
//
//   [pictogram] value…ong
//
// button  the chosen object. a long value shows its beginning and its ending.
// popup   a title line with the pictogram of a list and × to close it. at the
//         top a new object: its value and "+", it is added to the list. below
//         it all objects: thumbnail, pictogram or nothing, the full value,
//         below it a line with details where the kind has some, edit and
//         delete. a click on a row chooses the object and closes the popup.
// edit    the value becomes a field in its row and the pencil a check mark
//         that stores it. an object of more than one field shows all its
//         fields in the popup instead, and so does "+".
//         a kind that is not made of fields (a file) says itself what "+" does.
//
// The first version had edit, list and new as three buttons beside the value:
// too complicated, too many pictograms that confused (Jonas, 2026-11-29).
//
// The element knows nothing about what the objects are: the objects, their
// fields and what create, update, delete and choose do are handed to it.

let N_PX__POPUP = 300;
let N_PX__POPUP__MAX = 700;
// with less room than this below the element the popup opens above it
let N_PX__POPUP__ROOM = 240;
let N_PX__GAP = 4;

// every element needs ids of its own for its fields
let n_cnt__selector = 0;

let o_component__smart_selector = {
    name: 'component-smart-selector',
    components: { ui_icon: o_component__icon },
    props: {
        // 'slide', 'dataset': names the button and the popup
        s_name__kind: { type: String, required: true },
        s_icon: { type: String, default: '' },
        // the objects to choose from, each with n_id. n_id: the chosen one, 0 for none
        a_o_object: { type: Array, required: true },
        n_id: { type: Number, default: 0 },
        // what an object is made of: [{ s_key, s_label, s_type, n_len__max, n_min, n_max, n_step }]
        // s_type 'text' (default) or 'number'. the first field is the value the element shows.
        a_o_field: { type: Array, required: true },
        // characters of the value the button shows
        n_len__max: { type: Number, default: 16 },
        // the tooltip below its first line
        s_tooltip: { type: String, default: '' },
        // why the popup cannot be opened now, '' when it can
        s_disabled: { type: String, default: '' },
        // no chosen object is something to act on
        b_warning: { type: Boolean, default: false },
        // (o_object) => address of its thumbnail, '' while there is none.
        // without it a row shows s_icon__option, without that nothing.
        f_s_url__thumbnail: { type: Function, default: null },
        s_icon__option: { type: String, default: '' },
        // (o_object) => what a row says below the value, '' for nothing
        f_s_detail: { type: Function, default: null },
        // (o_object): it was chosen from the list
        f_select: { type: Function, required: true },
        // async (o_value) => true when the object is created; o_value: { [s_key]: value }
        f_b_create: { type: Function, default: null },
        // (): what "+" does instead of creating from a value
        f_create: { type: Function, default: null },
        // what the row of "+" says when f_create is used, and the tooltip of "+" below its first line
        s_label__create: { type: String, default: '' },
        s_tooltip__create: { type: String, default: '' },
        // async (o_object, o_value) => true when the object is changed; without it the rows have no edit
        f_b_update: { type: Function, default: null },
        // (o_object); without it the rows have no delete
        f_delete: { type: Function, default: null },
        // called when the popup opens
        f_refresh: { type: Function, default: null },
    },
    template: `
        <div ref="el_root" class="smart-selector" :class="{ warning: b_warning && !o_object, open: b_open }" :data-tooltip="s_tooltip__value">
            <button ref="el_button" type="button" class="smart-selector-open" data-control-skip @click="f_toggle" :disabled="s_disabled !== ''"
                :aria-label="s_name__kind__capital" aria-haspopup="dialog" :aria-expanded="b_open">
                <ui_icon v-if="s_icon" :s_name="s_icon" />
                <span class="smart-selector-value" :class="{ empty: !o_object }">{{ o_object ? s_value__short : 'no ' + s_name__kind }}</span>
            </button>
            <teleport to="body">
                <div ref="el_popup" class="smart-selector-popup" v-if="b_open" role="dialog" data-key-arrow="page" :aria-label="s_title__popup" :style="o_style__popup">
                    <div class="smart-selector-title">
                        <ui_icon :s_name="s_form === '' ? 'list' : (s_form === 'create' ? 'plus' : 'edit')" /><span>{{ s_title__popup }}</span>
                        <button type="button" class="smart-selector-close" data-control-skip @click="f_close_popup" aria-label="Close" data-tooltip="Close · Esc">&times;</button>
                    </div>
                    <form class="smart-selector-form" v-if="s_form !== ''" @submit.prevent="f_submit_form">
                        <div class="cockpit-field" v-for="o_field in a_o_field" :key="o_field.s_key">
                            <label :for="s_id + o_field.s_key">{{ o_field.s_label }}</label>
                            <div class="smart-selector-number" v-if="o_field.s_type === 'number'">
                                <span class="cockpit-readout">{{ o_value[o_field.s_key] }}</span>
                                <input :id="s_id + o_field.s_key" type="range" data-control-skip :min="o_field.n_min" :max="o_field.n_max" :step="o_field.n_step"
                                    v-model.number="o_value[o_field.s_key]" />
                            </div>
                            <input v-else :id="s_id + o_field.s_key" class="smart-selector-field" type="text" data-control-skip autocomplete="off" spellcheck="false"
                                :maxlength="o_field.n_len__max || 100" v-model="o_value[o_field.s_key]" />
                        </div>
                        <button class="btn-small" type="submit" data-control-skip :disabled="b_busy || !b_valid">{{ s_form }}</button>
                    </form>
                    <template v-else>
                        <form class="smart-selector-new" v-if="b_create" @submit.prevent="f_submit_new">
                            <span class="smart-selector-thumbnail" v-if="b_column"></span>
                            <span class="smart-selector-new-text" v-if="f_create">{{ s_label__create }}</span>
                            <input v-else class="smart-selector-field" type="text" data-control-skip autocomplete="off" spellcheck="false"
                                :maxlength="a_o_field[0].n_len__max || 100" :placeholder="'new ' + s_name__kind" :aria-label="'Name of the new ' + s_name__kind"
                                v-model="s_value__new" />
                            <button type="submit" class="cockpit-icon-button" data-control-skip :disabled="b_busy || !b_valid__new"
                                :aria-label="'New ' + s_name__kind" :data-tooltip="s_tooltip__new"><ui_icon s_name="plus" /></button>
                        </form>
                        <div role="listbox" :aria-label="s_name__kind__capital + ' list'">
                            <div class="smart-selector-option" v-for="o_option in a_o_option" :key="o_option.o_object.n_id" :data-id="o_option.o_object.n_id" role="option" tabindex="0"
                                :class="{ active: o_option.o_object.n_id === n_id, editing: o_option.o_object.n_id === n_id__edit }" :aria-selected="o_option.o_object.n_id === n_id"
                                @click="f_choose(o_option.o_object)" @keydown.enter.self.prevent="f_choose(o_option.o_object)" @keydown.space.self.prevent="f_choose(o_option.o_object)">
                                <span class="smart-selector-thumbnail" v-if="f_s_url__thumbnail">
                                    <img v-if="o_option.s_url" :src="o_option.s_url" alt="" draggable="false" />
                                </span>
                                <span class="smart-selector-option-icon" v-else-if="s_icon__option"><ui_icon :s_name="s_icon__option" /></span>
                                <span class="smart-selector-option-text">
                                    <input v-if="o_option.o_object.n_id === n_id__edit" class="smart-selector-field" type="text" data-control-skip autocomplete="off" spellcheck="false"
                                        :maxlength="a_o_field[0].n_len__max || 100" :aria-label="'New name of ' + s_name__kind + ' ' + o_option.s_value" v-model="s_value__edit"
                                        @click.stop @keydown.enter.stop.prevent="f_submit_edit" @keydown.space.stop />
                                    <template v-else>
                                        <span class="smart-selector-option-value">{{ o_option.s_value }}</span>
                                        <span class="smart-selector-option-detail" v-if="o_option.s_detail">{{ o_option.s_detail }}</span>
                                    </template>
                                </span>
                                <button type="button" class="cockpit-icon-button" v-if="o_option.o_object.n_id === n_id__edit" data-control-skip
                                    @click.stop="f_submit_edit" @keydown.enter.stop @keydown.space.stop :disabled="b_busy || !s_value__edit.trim()"
                                    :aria-label="'Update ' + s_name__kind + ' ' + o_option.s_value" data-tooltip="Update&#10;Store the new name. Esc keeps the old one."><ui_icon s_name="check" /></button>
                                <button type="button" class="cockpit-icon-button" v-else-if="f_b_update" data-control-skip
                                    @click.stop="f_edit(o_option.o_object)" @keydown.enter.stop @keydown.space.stop
                                    :aria-label="'Edit ' + s_name__kind + ' ' + o_option.s_value" :data-tooltip="'Edit this ' + s_name__kind"><ui_icon s_name="edit" /></button>
                                <button type="button" class="cockpit-icon-button danger" v-if="f_delete" data-control-skip
                                    @click.stop="f_delete(o_option.o_object)" @keydown.enter.stop @keydown.space.stop
                                    :aria-label="'Delete ' + s_name__kind + ' ' + o_option.s_value" :data-tooltip="'Delete this ' + s_name__kind"><ui_icon s_name="trash" /></button>
                            </div>
                        </div>
                    </template>
                </div>
            </teleport>
        </div>
    `,
    data: function() {
        return {
            b_open: false,
            o_style__popup: {},
            // what the field of the new object holds
            s_value__new: '',
            // the object whose value is a field in its row, 0 for none, and what that field holds
            n_id__edit: 0,
            s_value__edit: '',
            // '' | 'create' | 'update': the popup shows the fields of one object instead of the list,
            // n_id__form: the object that is updated
            s_form: '',
            n_id__form: 0,
            // what the fields of the form hold
            o_value: {},
            b_busy: false,
            s_id: 'smart-selector-' + (++n_cnt__selector) + '-',
        };
    },
    computed: {
        s_name__kind__capital: function() {
            return this.s_name__kind.charAt(0).toUpperCase() + this.s_name__kind.slice(1);
        },
        o_object: function() {
            let n_id = this.n_id;
            return this.a_o_object.find(function(o_object){ return o_object.n_id === n_id; }) || null;
        },
        // the first field names an object
        s_key: function() {
            return this.a_o_field[0].s_key;
        },
        // an object of one field is edited in its row, one of more fields in a form
        b_inline: function() {
            return this.a_o_field.length === 1;
        },
        b_create: function() {
            return !!(this.f_b_create || this.f_create);
        },
        // the rows have a column in front of the value: the row of "+" keeps it free
        b_column: function() {
            return !!(this.f_s_url__thumbnail || this.s_icon__option);
        },
        s_value: function() {
            return this.o_object ? String(this.o_object[this.s_key]) : '';
        },
        s_value__short: function() {
            return f_s_text__short(this.s_value, this.n_len__max);
        },
        s_tooltip__value: function() {
            let s_title = this.s_name__kind__capital + (this.o_object ? ' · ' + this.s_value : '');
            let s_text = this.s_disabled || this.s_tooltip;
            return s_text ? s_title + '\n' + s_text : s_title;
        },
        // only read while the popup is open: that is when the thumbnails are asked for
        a_o_option: function() {
            let o_self = this;
            return f_a_o_object__sorted(o_self.a_o_object, o_self.s_key).map(function(o_object) {
                return {
                    o_object,
                    s_value: String(o_object[o_self.s_key]),
                    s_detail: o_self.f_s_detail ? o_self.f_s_detail(o_object) : '',
                    s_url: o_self.f_s_url__thumbnail ? o_self.f_s_url__thumbnail(o_object) : '',
                };
            });
        },
        b_valid__new: function() {
            return !!this.f_create || !this.b_inline || this.s_value__new.trim() !== '';
        },
        s_tooltip__new: function() {
            return 'New ' + this.s_name__kind + (this.s_tooltip__create ? '\n' + this.s_tooltip__create : '');
        },
        b_valid: function() {
            return String(this.o_value[this.s_key] ?? '').trim() !== '';
        },
        // what the popup is for, as its title line says it
        s_title__popup: function() {
            if(this.s_form === 'create') return 'New ' + this.s_name__kind;
            if(this.s_form === 'update') return 'Edit ' + this.s_name__kind;
            return this.s_name__kind__capital + ' list';
        },
    },
    methods: {
        f_toggle: function() {
            if(this.b_open) this.f_close();
            else this.f_open();
        },
        f_open: function() {
            let o_self = this;
            let o_rect = o_self.$refs.el_root.getBoundingClientRect();
            let n_px__below = window.innerHeight - o_rect.bottom - 3 * N_PX__GAP;
            let n_px__above = o_rect.top - 3 * N_PX__GAP;
            // below the element as far as the window allows. an element at the
            // lower edge of the window opens its popup upwards.
            let b_above = n_px__below < N_PX__POPUP__ROOM && n_px__above > n_px__below;
            let n_px__width = Math.max(N_PX__POPUP, Math.round(o_rect.width));
            o_self.o_style__popup = {
                left: Math.max(N_PX__GAP, Math.min(o_rect.left, window.innerWidth - n_px__width - N_PX__GAP)) + 'px',
                width: n_px__width + 'px',
                maxHeight: Math.max(120, Math.min(N_PX__POPUP__MAX, b_above ? n_px__above : n_px__below)) + 'px',
            };
            if(b_above) o_self.o_style__popup.bottom = (window.innerHeight - o_rect.top + N_PX__GAP) + 'px';
            else o_self.o_style__popup.top = (o_rect.bottom + N_PX__GAP) + 'px';
            o_self.s_value__new = '';
            o_self.n_id__edit = 0;
            o_self.s_form = '';
            o_self.b_open = true;
            if(o_self.f_refresh) o_self.f_refresh();
            document.addEventListener('pointerdown', o_self.f_on_pointer, true);
            document.addEventListener('keydown', o_self.f_on_key, true);
            window.addEventListener('resize', o_self.f_close);
            o_self.$nextTick(function() {
                let el_popup = o_self.$refs.el_popup;
                if(!el_popup) return;
                let el_active = el_popup.querySelector('.smart-selector-option.active');
                if(el_active) el_active.scrollIntoView({ block: 'nearest' });
                // nothing to choose from yet: the new object is what comes next
                else el_popup.querySelector('.smart-selector-new input')?.focus();
            });
        },
        f_close: function() {
            if(!this.b_open) return;
            this.b_open = false;
            this.n_id__edit = 0;
            this.s_form = '';
            document.removeEventListener('pointerdown', this.f_on_pointer, true);
            document.removeEventListener('keydown', this.f_on_key, true);
            window.removeEventListener('resize', this.f_close);
        },
        // the close button of the title line: like Escape, the focus goes back to the button
        f_close_popup: function() {
            this.f_close();
            this.$refs.el_button.focus();
        },
        f_choose: function(o_object) {
            // a click into the row that is being edited only edits
            if(o_object.n_id === this.n_id__edit) return;
            this.f_select(o_object);
            this.f_close();
            this.$refs.el_button.focus();
        },
        // runs create or update; false keeps what was typed, so it can be corrected
        f_b_run: async function(f_b) {
            this.b_busy = true;
            try {
                return await f_b();
            } finally {
                this.b_busy = false;
            }
        },
        f_submit_new: async function() {
            let o_self = this;
            if(o_self.b_busy || !o_self.b_valid__new) return;
            if(o_self.f_create){
                o_self.f_close();
                o_self.f_create();
                return;
            }
            if(!o_self.b_inline){
                o_self.f_open_form('create');
                return;
            }
            let s_value = o_self.s_value__new.trim();
            if(!await o_self.f_b_run(function(){ return o_self.f_b_create({ [o_self.s_key]: s_value }); })) return;
            o_self.s_value__new = '';
            o_self.$nextTick(function() {
                o_self.$refs.el_popup?.querySelector('.smart-selector-option.active')?.scrollIntoView({ block: 'nearest' });
            });
        },
        f_edit: function(o_object) {
            let o_self = this;
            if(!o_self.b_inline){
                o_self.f_open_form('update', o_object);
                return;
            }
            o_self.n_id__edit = o_object.n_id;
            o_self.s_value__edit = String(o_object[o_self.s_key]);
            o_self.$nextTick(function() {
                let el_field = o_self.$refs.el_popup?.querySelector('.smart-selector-option.editing input');
                if(!el_field) return;
                el_field.focus();
                el_field.select();
            });
        },
        f_end_edit: function() {
            let o_self = this;
            let n_id__edit = o_self.n_id__edit;
            o_self.n_id__edit = 0;
            o_self.$nextTick(function() {
                // the row keeps the focus, the arrow keys go on from there
                o_self.$refs.el_popup?.querySelector('.smart-selector-option[data-id="' + n_id__edit + '"]')?.focus();
            });
        },
        f_submit_edit: async function() {
            let o_self = this;
            if(o_self.b_busy) return;
            let s_value = o_self.s_value__edit.trim();
            let o_object = o_self.a_o_object.find(function(o){ return o.n_id === o_self.n_id__edit; });
            // the object went away while it was edited
            if(!o_object) return o_self.f_end_edit();
            if(s_value === '') return;
            if(s_value !== String(o_object[o_self.s_key])){
                if(!await o_self.f_b_run(function(){ return o_self.f_b_update(o_object, { [o_self.s_key]: s_value }); })) return;
            }
            o_self.f_end_edit();
        },
        // the fields of one object instead of the list: created with what the row of "+" holds, or updated
        f_open_form: function(s_form, o_object) {
            let o_self = this;
            let o_value = {};
            for(let o_field of o_self.a_o_field){
                if(s_form === 'update') o_value[o_field.s_key] = o_object[o_field.s_key];
                else o_value[o_field.s_key] = o_field.s_type === 'number' ? (o_field.n_min ?? 0) : '';
            }
            if(s_form === 'create') o_value[o_self.s_key] = o_self.s_value__new.trim();
            o_self.o_value = o_value;
            o_self.n_id__form = o_object ? o_object.n_id : 0;
            o_self.s_form = s_form;
            o_self.$nextTick(function() {
                let el_field = o_self.$refs.el_popup?.querySelector('.smart-selector-form input');
                if(!el_field) return;
                el_field.focus();
                if(el_field.type === 'text') el_field.select();
            });
        },
        f_submit_form: async function() {
            let o_self = this;
            if(o_self.b_busy || !o_self.b_valid) return;
            let s_form = o_self.s_form;
            let o_object = o_self.a_o_object.find(function(o){ return o.n_id === o_self.n_id__form; });
            // the object went away while its fields were open
            if(s_form === 'update' && !o_object){
                o_self.s_form = '';
                return;
            }
            let o_value = {};
            let b_changed = false;
            for(let o_field of o_self.a_o_field){
                let v = o_self.o_value[o_field.s_key];
                o_value[o_field.s_key] = o_field.s_type === 'number' ? Number(v) : String(v).trim();
                if(s_form === 'update' && o_value[o_field.s_key] !== o_object[o_field.s_key]) b_changed = true;
            }
            if(s_form === 'create' || b_changed){
                let b_done = await o_self.f_b_run(function(){
                    return s_form === 'create' ? o_self.f_b_create(o_value) : o_self.f_b_update(o_object, o_value);
                });
                if(!b_done) return;
            }
            // back to the list, where the object stands now
            if(o_self.s_form !== s_form) return;
            o_self.s_form = '';
            o_self.s_value__new = '';
        },
        // a press anywhere else closes the popup
        f_on_pointer: function(o_evt) {
            let el_popup = this.$refs.el_popup;
            if(el_popup && el_popup.contains(o_evt.target)) return;
            if(this.$refs.el_root.contains(o_evt.target)) return;
            this.f_close();
        },
        // Escape ends editing, else it leaves the form, else it closes the popup (and still reaches
        // "stop all motors"); the arrow keys walk through the list
        f_on_key: function(o_evt) {
            if(o_evt.key === 'Escape'){
                if(this.n_id__edit) this.f_end_edit();
                else if(this.s_form !== '') this.s_form = '';
                else this.f_close_popup();
                return;
            }
            if(this.s_form !== '' || (o_evt.key !== 'ArrowDown' && o_evt.key !== 'ArrowUp')) return;
            // in a field the arrow keys stay with the text
            if(document.activeElement?.matches('.smart-selector-option input')) return;
            let a_el = [...this.$refs.el_popup.querySelectorAll('.smart-selector-option')];
            if(!a_el.length) return;
            let n_idx = a_el.findIndex(function(el){ return el === document.activeElement; });
            if(n_idx === -1) n_idx = Math.max(0, a_el.findIndex(function(el){ return el.classList.contains('active'); }));
            else n_idx += o_evt.key === 'ArrowDown' ? 1 : -1;
            a_el[Math.min(Math.max(n_idx, 0), a_el.length - 1)].focus();
            o_evt.preventDefault();
            o_evt.stopPropagation();
        },
    },
    beforeUnmount: function() {
        this.f_close();
    },
};

export { o_component__smart_selector };
