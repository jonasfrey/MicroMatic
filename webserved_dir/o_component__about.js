import { o_state, f_save_setting__debounced } from './index.js';
import { o_component__icon } from './o_component__icon.js';
import { o_s_url__about, o_about_info, f_load_about_info } from './about_info.module.js';

// The window About, after the drawing of Jonas
// docs/features/hgc_ui/overlay_windows/about/2026-11-29-pda_ui_about_jonas_frey.png: logo and name, the
// version, three links out, and the legal lines at the bottom; "open source
// software" opens the window Credits (o_component__credit.js).
// The version is git describe --tags of the checkout (docs/versioning_mgc.md);
// the tooltip says branch and commit of MicroMatic and the version of MicroMatic Server.
// Differs from the drawing: "All rights reserved" would deny what the GPL of
// MicroMatic grants; the line names the GPL and that there is no warranty,
// as the GPL asks of a program with a user interface (section 0, 5 d).

let o_component__about = {
    name: 'component-about',
    components: { ui_icon: o_component__icon },
    template: `
        <div class="overlay-panel panel-about" :class="{ visible: o_state.o_panel_visibility.about }" aria-label="About">
            <div class="panel-header">
                <h2><ui_icon s_name="info" /> About</h2>
                <button class="panel-close" @click="f_close" aria-label="Close About">&times;</button>
            </div>
            <div class="panel-body">
                <div class="about-name">
                    <span class="about-logo" aria-hidden="true" v-html="s_svg__logo"></span>
                    <h3>MicroMatic</h3>
                </div>
                <p class="about-version" :data-tooltip="s_tooltip__version">Version: <span>{{ s_version }}</span></p>
                <nav class="about-link-list" aria-label="Links">
                    <a :href="o_s_url__about.help" target="_blank" rel="noopener noreferrer">Get help with MicroMatic <ui_icon s_name="external" /></a>
                    <a :href="o_s_url__about.issue" target="_blank" rel="noopener noreferrer">Report an Issue <ui_icon s_name="external" /></a>
                    <a v-if="o_s_url__about.privacy" :href="o_s_url__about.privacy" target="_blank" rel="noopener noreferrer">Privacy Policy <ui_icon s_name="external" /></a>
                    <span v-else class="about-link--missing" data-tooltip="Privacy Policy&#10;Not written yet.">Privacy Policy <ui_icon s_name="external" /></span>
                </nav>
                <footer class="about-legal">
                    <p>MicroMatic</p>
                    <p>Copyright 2026 Lux. Free software under the <a :href="o_s_url__about.license" target="_blank" rel="noopener noreferrer">GNU GPL 3.0 or later</a>, without any warranty.</p>
                    <p>MicroMatic is made possible by the <a :href="o_s_url__about.omm" target="_blank" rel="noopener noreferrer">OMM</a> open source project and other
                        <button class="about-credit-link" @click="f_open_credit" :aria-pressed="o_state.o_panel_visibility.credit">open source software</button>.</p>
                </footer>
            </div>
        </div>
    `,
    data: function() {
        return {
            o_state: o_state,
            o_s_url__about: o_s_url__about,
            o_about_info: o_about_info,
            s_svg__logo: '',
        };
    },
    computed: {
        s_version: function() {
            if (o_about_info.o_about__app) return o_about_info.o_about__app.o_version.s_version || 'unknown';
            return o_about_info.s_error__app ? 'app server not reachable' : '…';
        },
        s_tooltip__version: function() {
            let a_s_line = ['Version', 'The last release tag; after it how many commits follow, and the commit (g…). "dirty": changed files not committed.'];
            let o_version = o_about_info.o_about__app?.o_version;
            if (o_version?.s_hash) a_s_line.push(`Branch ${o_version.s_branch} · commit ${o_version.s_hash.slice(0, 7)} · ${o_version.s_ts__commit.slice(0, 10)}`);
            let o_version__server = o_about_info.o_about__server?.o_version;
            a_s_line.push('MicroMatic Server ' + (o_version__server ? (o_version__server.s_version || 'unknown') : 'offline'));
            return a_s_line.join('\n');
        },
    },
    watch: {
        'o_state.o_panel_visibility.about': {
            handler: function(b_visible) {
                if (b_visible) f_load_about_info();
            },
            immediate: true,
        },
    },
    mounted: async function() {
        // the logo of the visual identity, drawn in the colour of the text
        try {
            let o_response = await fetch('/visual_identity/logo/micromatic.svg');
            if (o_response.ok) this.s_svg__logo = await o_response.text();
        } catch { /* the name stands alone */ }
    },
    methods: {
        f_close: function() {
            o_state.o_panel_visibility.about = false;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        },
        f_open_credit: function() {
            o_state.o_panel_visibility.credit = !o_state.o_panel_visibility.credit;
            f_save_setting__debounced('o_panel_visibility', o_state.o_panel_visibility);
        },
    },
};

export { o_component__about };
