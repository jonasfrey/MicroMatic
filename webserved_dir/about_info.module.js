// What the windows About and Credits show, read from the two servers
// (GET /api/about, about.module.js of each): version and commit of MicroMatic
// and of MicroMatic Server, and the components of their THIRD-PARTY-NOTICES.md.
// Read again whenever one of the windows opens: the checkout may be on another
// commit by now.

import { reactive } from 'vue';
import { f_s_url__dataserver } from './dataserver_client.module.js';
import { f_a_o_credit__from_markdown, f_a_o_credit__merged } from './credit.module.js';

// the links of the window About
let o_s_url__about = {
    help: 'https://github.com/jonasfrey/MicroMatic#readme',
    issue: 'https://github.com/jonasfrey/MicroMatic/issues/new',
    // not written yet
    privacy: '',
    omm: 'https://github.com/veryos-git/OpenMicroscopeMotorization',
    license: 'https://www.gnu.org/licenses/gpl-3.0.html',
};

let o_about_info = reactive({
    o_about__app: null,
    o_about__server: null,
    s_error__app: '',
    s_error__server: '',
    a_o_credit: [],
});

let f_o_about__fetched = async function(s_url){
    let o_response = await fetch(s_url, { cache: 'no-store' });
    if(!o_response.ok) throw new Error(s_url + ': ' + o_response.status);
    return await o_response.json();
};

let f_load_about_info = async function(){
    let [o_result__app, o_result__server] = await Promise.allSettled([
        f_o_about__fetched('/api/about'),
        f_o_about__fetched(f_s_url__dataserver() + '/api/about'),
    ]);
    o_about_info.o_about__app = o_result__app.value || null;
    o_about_info.s_error__app = o_result__app.reason ? String(o_result__app.reason.message || o_result__app.reason) : '';
    o_about_info.o_about__server = o_result__server.value || null;
    o_about_info.s_error__server = o_result__server.reason ? String(o_result__server.reason.message || o_result__server.reason) : '';
    o_about_info.a_o_credit = f_a_o_credit__merged([o_about_info.o_about__app, o_about_info.o_about__server]
        .filter(Boolean)
        .map(function(o_about){ return f_a_o_credit__from_markdown(o_about.s_markdown__notice || ''); }));
};

export {
    o_s_url__about,
    o_about_info,
    f_load_about_info,
};
