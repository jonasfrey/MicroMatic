import { o_state } from './index.js';
import { o_component__smart_selector } from './o_component__smart_selector.js';
import { o_component__ml_slide } from './o_component__ml_slide.js';
import {
    f_o_microscope__current,
    f_a_o_objective__of_microscope,
    f_select_microscope,
    f_b_create_microscope,
    f_b_rename_microscope,
    f_delete_microscope,
    f_select_objective,
    f_b_create_objective,
    f_b_rename_objective,
    f_delete_objective,
} from './microscope.module.js';

// The hardware in the middle of the top bar, after the drawing
// 2026-11-29-pda_ui_topbar_jonas_frey (docs/features/hgc_ui/overlay_windows/general/):
// microscope, objective and the slide on the stage, each a smart select. They
// are general settings, at hand at all times, also without ML Training.
// The top bar only holds the place for them (#toolbar-hardware).

let o_component__hardware = {
    name: 'component-hardware',
    components: { smart_selector: o_component__smart_selector, ml_slide: o_component__ml_slide },
    template: `
        <teleport to="#toolbar-hardware" defer>
            <smart_selector class="hardware-microscope" s_name__kind="microscope" s_icon="microscope" s_icon__option="microscope" b_warning
                :a_o_object="o_config.a_o_microscope" :n_id="o_config.n_id__microscope" :a_o_field="a_o_field"
                s_tooltip="Manufacturer and model. Stored with every image of ML Training."
                :f_select="f_select_microscope" :f_b_create="f_b_create_microscope" :f_b_update="f_b_update_microscope" :f_delete="f_delete_microscope" />
            <smart_selector class="hardware-objective" s_name__kind="objective" s_icon="objective" s_icon__option="objective" b_warning
                :a_o_object="a_o_objective" :n_id="o_config.n_id__objective" :a_o_field="a_o_field" :n_len__max="10"
                :s_disabled="o_microscope ? '' : 'Choose the microscope first: an objective belongs to one microscope.'"
                s_tooltip="The objective of the microscope, for example 10x. Stored with every image of ML Training."
                :f_select="f_select_objective" :f_b_create="f_b_create_objective" :f_b_update="f_b_update_objective" :f_delete="f_delete_objective" />
            <ml_slide />
        </teleport>
    `,
    data: function() {
        return {
            o_config: o_state.o_microscope_config,
            a_o_field: [{ s_key: 's_name', s_label: 'name', n_len__max: 100 }],
        };
    },
    computed: {
        o_microscope: function() {
            return f_o_microscope__current();
        },
        // the objectives of the chosen microscope
        a_o_objective: function() {
            return this.o_microscope ? f_a_o_objective__of_microscope(this.o_microscope.n_id) : [];
        },
    },
    methods: {
        f_select_microscope: function(o_microscope) {
            f_select_microscope(o_microscope.n_id);
        },
        f_b_create_microscope: function(o_value) {
            return f_b_create_microscope(o_value.s_name);
        },
        f_b_update_microscope: function(o_microscope, o_value) {
            return f_b_rename_microscope(o_microscope, o_value.s_name);
        },
        f_delete_microscope: function(o_microscope) {
            let n_cnt = f_a_o_objective__of_microscope(o_microscope.n_id).length;
            let s_objective = n_cnt === 0 ? '' : ' and its ' + (n_cnt === 1 ? 'objective' : n_cnt + ' objectives');
            if(confirm('Delete the microscope "' + o_microscope.s_name + '"' + s_objective + '? Images taken with it stay in their datasets.')) f_delete_microscope(o_microscope);
        },
        f_select_objective: function(o_objective) {
            f_select_objective(o_objective.n_id);
        },
        f_b_create_objective: function(o_value) {
            return f_b_create_objective(o_value.s_name);
        },
        f_b_update_objective: function(o_objective, o_value) {
            return f_b_rename_objective(o_objective, o_value.s_name);
        },
        f_delete_objective: function(o_objective) {
            if(confirm('Delete the objective "' + o_objective.s_name + '"? Images taken with it stay in their datasets.')) f_delete_objective(o_objective);
        },
    },
};

export { o_component__hardware };
