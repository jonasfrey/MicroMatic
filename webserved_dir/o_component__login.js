import { o_component__icon } from './o_component__icon.js';
import { o_ml, f_login } from './o_ml.module.js';
import { o_about_info, f_load_about_info } from './about_info.module.js';
import { s_date__eula, a_o_section__eula } from './eula.module.js';
import { f_s_svg__logo } from './logo.module.js';

// The login screen, after the drawing of Jonas
// docs/features/hgc_ui/overlay_windows/login/2026-11-29-pda_ui_login_jonas_frey.png:
// logo and name, username, password, the EULA to accept and "Login"; at the
// bottom the version and "skip" for all who use MicroMatic without the ML
// features. "EULA" opens the agreement in a panel beside it, × closes it.
// It appears at every start without a session of the data server, after a
// logout and from the button "Login" of the window ML Training.
// Draft, not in the drawing: the text of the EULA (eula.module.js) and the line
// that says the data server is offline. A refused login is an error message at
// the top in the middle, like every error (a_o_toast in index.js).

// alpha: every account has this one password (s_password in config.module.js
// of MicroMatic_Server), so the field is filled in
let S_PASSWORD__PRESET = 'test1234';

let o_component__login = {
    name: 'component-login',
    components: { ui_icon: o_component__icon },
    template: `
        <teleport to="body">
            <div class="login-backdrop" v-if="b_visible">
                <div class="login" role="dialog" aria-modal="true" aria-labelledby="login-title">
                    <form class="login-card" autocomplete="off" @submit.prevent="f_submit">
                        <div class="login-name">
                            <span class="login-logo" aria-hidden="true" v-html="s_svg__logo"></span>
                            <h1 id="login-title">MicroMatic</h1>
                        </div>
                        <!-- no tooltip here: the field gets the cursor when the screen opens, a tooltip would cover the password -->
                        <label class="login-field">
                            <ui_icon s_name="user" />
                            <input ref="el_name" type="text" data-control-skip aria-label="Username" placeholder="username"
                                v-model.trim="s_name__person" autocomplete="off" spellcheck="false" maxlength="40" />
                        </label>
                        <label class="login-field" data-tooltip="Password&#10;Alpha test: filled in, the same for every account.">
                            <ui_icon s_name="lock" />
                            <input type="password" data-control-skip aria-label="Password" v-model="s_password" autocomplete="off" />
                        </label>
                        <div class="login-eula">
                            <input id="login-eula-accept" type="checkbox" data-control-skip v-model="b_eula" aria-label="Accept the EULA" />
                            <button type="button" class="login-link" :aria-expanded="b_eula__open" aria-controls="login-eula-panel"
                                @click="b_eula__open = !b_eula__open" data-tooltip="End User License Agreement&#10;Opens it beside the login.">EULA</button>
                        </div>
                        <p class="login-note" role="alert" v-if="!o_ml.b_reachable"
                            data-tooltip="Data server offline&#10;Start it in a terminal with: deno task launch">data server offline</p>
                        <span class="login-submit-wrap" :data-tooltip="s_tooltip__submit">
                            <button type="submit" class="login-submit" :disabled="a_s_reason.length > 0">{{ o_ml.s_activity === 'login' ? 'Logging in…' : 'Login' }}</button>
                        </span>
                        <div class="login-foot">
                            <span class="login-version" :data-tooltip="'Version\\n' + s_version">Alpha {{ s_version }}</span>
                            <button type="button" class="login-link" @click="f_skip"
                                data-tooltip="Skip&#10;Use MicroMatic without the ML features. Log in later in the window ML Training.">skip</button>
                        </div>
                    </form>
                    <aside id="login-eula-panel" class="login-eula-panel" v-if="b_eula__open" aria-labelledby="login-eula-title">
                        <div class="login-eula-head">
                            <h2 id="login-eula-title">End User License Agreement</h2>
                            <span class="login-draft" data-tooltip="Draft&#10;Not checked by a lawyer yet.">draft</span>
                            <button type="button" class="panel-close" @click="b_eula__open = false" aria-label="Close the EULA">&times;</button>
                        </div>
                        <div class="login-eula-text">
                            <section v-for="o_section in a_o_section__eula" :key="o_section.s_title">
                                <h3>{{ o_section.s_title }}</h3>
                                <p>{{ o_section.s_text }}</p>
                            </section>
                            <p class="login-eula-date">{{ s_date__eula }}</p>
                        </div>
                    </aside>
                </div>
            </div>
        </teleport>
    `,
    data: function() {
        return {
            o_ml: o_ml,
            a_o_section__eula: a_o_section__eula,
            s_date__eula: s_date__eula,
            s_name__person: '',
            s_password: S_PASSWORD__PRESET,
            b_eula: false,
            b_eula__open: false,
            s_svg__logo: '',
        };
    },
    computed: {
        // known whether there is a session: the data server was asked once
        b_visible: function() {
            return o_ml.b_probed && !o_ml.o_person && !o_ml.b_skip__login;
        },
        s_version: function() {
            return o_about_info.o_about__app?.o_version.s_version || '';
        },
        // why "Login" cannot be pressed yet
        a_s_reason: function() {
            let a_s_reason = [];
            if(!o_ml.b_reachable) a_s_reason.push('The data server is offline.');
            if(!this.s_name__person) a_s_reason.push('Enter your username.');
            if(!this.s_password) a_s_reason.push('Enter the password.');
            if(!this.b_eula) a_s_reason.push('Accept the EULA.');
            if(o_ml.s_activity !== '') a_s_reason.push('Busy: ' + o_ml.s_activity + '.');
            return a_s_reason;
        },
        s_tooltip__submit: function() {
            return ['Login', ...this.a_s_reason].join('\n');
        },
    },
    watch: {
        b_visible: {
            handler: function(b_visible) {
                if(!b_visible) return;
                let o_self = this;
                f_load_about_info();
                o_self.$nextTick(function(){ o_self.$refs.el_name?.focus(); });
            },
            immediate: true,
        },
    },
    mounted: async function() {
        // the logo of the visual identity, drawn in the colour of the text
        this.s_svg__logo = await f_s_svg__logo();
    },
    methods: {
        f_submit: async function() {
            if(this.a_s_reason.length) return;
            if(await f_login(this.s_name__person, this.s_password)){
                // the next login starts empty, the EULA is asked for again
                this.s_name__person = '';
                this.s_password = S_PASSWORD__PRESET;
                this.b_eula = false;
                this.b_eula__open = false;
            }
        },
        f_skip: function() {
            this.b_eula__open = false;
            o_ml.b_skip__login = true;
        },
    },
};

export { o_component__login };
