import { o_state, f_save_setting__debounced } from './index.js';
import { o_component__icon } from './o_component__icon.js';
import { f_s_url__dataserver } from './dataserver_client.module.js';
import { f_s_html__from_markdown } from './notice_markdown.module.js';

// The window About: version and commit of MicroMatic and of MicroMatic Server,
// their licences and the licences of the components they use, as their
// THIRD-PARTY-NOTICES.md say (GET /api/about of each server, about.module.js).
// Opened from All tools → Workspace. Draft: there is no hand drawing of it yet.
// Versions follow the git tags, see docs/versioning_mgc.md.

let o_component__about = {
    name: 'component-about',
    components: { ui_icon: o_component__icon },
    template: `
        <div class="overlay-panel panel-about" :class="{ visible: o_state.o_panel_visibility.about }" aria-label="About">
            <div class="panel-header">
                <h2><ui_icon s_name="info" /> About</h2>
                <span class="panel-state" data-tooltip="Draft&#10;This window is not drawn yet.">draft</span>
                <button class="panel-close" @click="f_close" aria-label="Close About">&times;</button>
            </div>
            <div class="panel-body">
                <section class="about-program" v-for="o_program in a_o_program" :key="o_program.s_key">
                    <h3>{{ o_program.s_name }}</h3>
                    <p class="cockpit-status" v-if="o_program.s_error" :data-tooltip="o_program.s_error">{{ o_program.s_state }}</p>
                    <dl class="about-version" v-else-if="o_program.o_about">
                        <dt>version</dt>
                        <dd :data-tooltip="s_tooltip__version">{{ o_program.o_about.o_version.s_version || 'unknown' }}</dd>
                        <dt>branch</dt>
                        <dd>{{ o_program.o_about.o_version.s_branch || '—' }}</dd>
                        <dt>commit</dt>
                        <dd :data-tooltip="o_program.o_about.o_version.s_hash">{{ f_s_commit(o_program.o_about.o_version) }}</dd>
                        <dt>licence</dt>
                        <dd>{{ o_program.o_about.s_license }}</dd>
                    </dl>
                    <p class="cockpit-status" v-else>loading</p>
                    <div class="about-notice" v-if="o_program.o_about" v-html="o_program.s_html__notice"></div>
                </section>
            </div>
        </div>
    `,
    data: function() {
        return {
            o_state: o_state,
            a_o_program: [
                { s_key: 'app', s_name: 'MicroMatic', o_about: null, s_html__notice: '', s_state: '', s_error: '' },
                { s_key: 'server', s_name: 'MicroMatic Server', o_about: null, s_html__notice: '', s_state: '', s_error: '' },
            ],
            s_tooltip__version: 'Version\nThe last release tag; after it, how many commits follow and the commit (g…). "dirty": files are changed and not committed.',
        };
    },
    watch: {
        'o_state.o_panel_visibility.about': {
            handler: function(b_visible) {
                if (b_visible) this.f_load();
            },
            immediate: true,
        },
    },
    methods: {
        f_close: function() {
            o_state.o_panel_visibility.about = false;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        },
        // read again on every opening: the checkout may be on another commit by now
        f_load: function() {
            let [o_program__app, o_program__server] = this.a_o_program;
            this.f_load_program(o_program__app, '/api/about', 'app server not reachable');
            this.f_load_program(o_program__server, f_s_url__dataserver() + '/api/about', 'offline');
        },
        f_load_program: async function(o_program, s_url, s_state__error) {
            try {
                let o_response = await fetch(s_url, { cache: 'no-store' });
                if (!o_response.ok) throw new Error(s_url + ': ' + o_response.status);
                let o_about = await o_response.json();
                o_program.s_html__notice = f_s_html__from_markdown(o_about.s_markdown__notice || '');
                o_program.o_about = o_about;
                o_program.s_error = '';
            } catch (o_error) {
                o_program.o_about = null;
                o_program.s_state = s_state__error;
                o_program.s_error = String(o_error.message || o_error);
            }
        },
        // short hash and date of the commit, '—' without git
        f_s_commit: function(o_version) {
            if (!o_version.s_hash) return '—';
            return o_version.s_hash.slice(0, 7) + (o_version.s_ts__commit ? ' · ' + o_version.s_ts__commit.slice(0, 10) : '');
        },
    },
};

export { o_component__about };
