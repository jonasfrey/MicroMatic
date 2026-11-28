import { o_state, f_save_setting__debounced } from './index.js';
import { o_component__icon } from './o_component__icon.js';
import { o_about_info, f_load_about_info } from './about_info.module.js';

// The window Credits, opened from "open source software" in the window About,
// after the drawing of Jonas in docs/features/hgc_ui/overlay_windows/about/: one row per
// component with a link to it, "license" opens what it is used for and its
// licence. The rows come from the tables of THIRD-PARTY-NOTICES.md of MicroMatic
// and of MicroMatic Server (credit.module.js); the notes between the tables
// stay in those files.

let o_component__credit = {
    name: 'component-credit',
    components: { ui_icon: o_component__icon },
    template: `
        <div class="overlay-panel panel-credit" :class="{ visible: o_state.o_panel_visibility.credit }" aria-label="Credits">
            <div class="panel-header">
                <h2>Credits</h2>
                <button class="panel-close" @click="f_close" aria-label="Close Credits">&times;</button>
            </div>
            <div class="panel-body">
                <p class="cockpit-status warning" role="status" v-if="o_about_info.s_error__server" :data-tooltip="'MicroMatic Server offline\\nThe components it uses are missing below.\\n' + o_about_info.s_error__server">MicroMatic Server offline</p>
                <ul class="credit-list">
                    <li v-for="o_credit in o_about_info.a_o_credit" :key="o_credit.s_name">
                        <div class="credit-row">
                            <a v-if="o_credit.s_url" :href="o_credit.s_url" target="_blank" rel="noopener noreferrer">{{ o_credit.s_name }}</a>
                            <span v-else>{{ o_credit.s_name }}</span>
                            <button class="credit-toggle" :aria-expanded="a_s_name__open.includes(o_credit.s_name)" @click="f_toggle(o_credit.s_name)"
                                :aria-label="'License of ' + o_credit.s_name">license <ui_icon s_name="chevron" /></button>
                        </div>
                        <div class="credit-detail" v-if="a_s_name__open.includes(o_credit.s_name)">
                            <p v-if="o_credit.s_use">{{ o_credit.s_use }}</p>
                            <p><a v-if="o_credit.s_url__license" :href="o_credit.s_url__license" target="_blank" rel="noopener noreferrer">{{ o_credit.s_license }}</a>
                                <span v-else>{{ o_credit.s_license }}</span></p>
                        </div>
                    </li>
                </ul>
            </div>
        </div>
    `,
    data: function() {
        return {
            o_state: o_state,
            o_about_info: o_about_info,
            // the components whose licence is open
            a_s_name__open: [],
        };
    },
    watch: {
        'o_state.o_panel_visibility.credit': {
            handler: function(b_visible) {
                if (b_visible) f_load_about_info();
            },
            immediate: true,
        },
    },
    methods: {
        f_close: function() {
            o_state.o_panel_visibility.credit = false;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        },
        f_toggle: function(s_name) {
            let n_idx = this.a_s_name__open.indexOf(s_name);
            if (n_idx >= 0) this.a_s_name__open.splice(n_idx, 1);
            else this.a_s_name__open.push(s_name);
        },
    },
};

export { o_component__credit };
