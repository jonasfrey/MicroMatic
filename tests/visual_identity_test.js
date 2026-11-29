// The visual identity: the CSS variables made from visual_identity.json, and
// the server of its page (visual_identity_denojs.js), which writes only the
// visual identity and the logos, and only for its own page. The server runs
// on a temporary copy of the folder; no browser is opened.
import assert from 'node:assert/strict';
import {
    a_o_role, a_o_color__function, f_s_hex__role, f_n_contrast, f_o_n_px__size, f_o_s_css__from_identity,
} from '../webserved_dir/visual_identity/visual_identity.module.js';
import { f_b_identity, f_f_handler } from '../visual_identity_denojs.js';

let s_path__repository = decodeURIComponent(new URL('..', import.meta.url).pathname).replace(/\/$/, '');
let o_identity = JSON.parse(await Deno.readTextFile(s_path__repository + '/webserved_dir/visual_identity/visual_identity.json'));

Deno.test('a role is its share of a palette colour, the rest white', () => {
    let o_identity__test = { a_o_color: [{ s_name: 'ink', s_hex: '#000000' }, { s_name: 'blue', s_hex: '#2040FF' }] };
    assert.equal(f_s_hex__role(o_identity__test, { s_name__color: 'ink', n_tint: 100 }), '#000000');
    assert.equal(f_s_hex__role(o_identity__test, { s_name__color: 'ink', n_tint: 0 }), '#FFFFFF');
    assert.equal(f_s_hex__role(o_identity__test, { s_name__color: 'ink', n_tint: 50 }), '#808080');
    assert.equal(f_s_hex__role(o_identity__test, { s_name__color: 'blue', n_tint: 100 }), '#2040FF');
    // a colour that is gone: the first of the palette
    assert.equal(f_s_hex__role(o_identity__test, { s_name__color: 'gone', n_tint: 100 }), '#000000');
});

Deno.test('contrast after WCAG 2: black on white is 21, a colour on itself 1', () => {
    assert.equal(f_n_contrast('#000000', '#FFFFFF'), 21);
    assert.equal(f_n_contrast('#FFFFFF', '#000000'), 21);
    assert.equal(f_n_contrast('#2A2A2A', '#2A2A2A'), 1);
});

Deno.test('the type scale grows by n_scale per step from the body size', () => {
    let o_n_px = f_o_n_px__size({ o_font: { o_body: { n_px__size: 16 }, n_scale: 1.25 } });
    assert.deepEqual(o_n_px, { h1: 31.3, h2: 25, h3: 20, body: 16, small: 12.8 });
});

Deno.test('visual_identity.json gives every variable that index.css and the loading screen use', async () => {
    assert.ok(f_b_identity(o_identity), 'visual_identity.json is a whole visual identity');
    let o_s_css = f_o_s_css__from_identity(o_identity);
    for(let [s_name, s_val] of Object.entries(o_s_css)){
        assert.ok(typeof s_val === 'string' && s_val !== '' && !s_val.includes('undefined'), `${s_name}: ${s_val}`);
    }
    let s_css = await Deno.readTextFile(s_path__repository + '/webserved_dir/index.css')
        + await Deno.readTextFile(s_path__repository + '/webserved_dir/loading_screen.css');
    let a_s_name__used = [...new Set(s_css.match(/--vi-[a-z0-9-]+/g))];
    for(let s_name of a_s_name__used) assert.ok(s_name in o_s_css, `${s_name} is set by the visual identity`);
    for(let o_role of a_o_role) assert.match(o_s_css['--vi-' + o_role.s_key.replaceAll('_', '-')], /^#[0-9A-F]{6}$/);
    for(let o_color of a_o_color__function) assert.match(o_s_css['--vi-' + o_color.s_key.replaceAll('_', '-')], /^#[0-9A-Fa-f]{6}$/);
});

Deno.test('index.css holds no colour of its own besides black and white on the camera image and the measuring line', async () => {
    let s_css = await Deno.readTextFile(s_path__repository + '/webserved_dir/index.css');
    let a_s_hex = [...new Set((s_css.match(/#[0-9a-fA-F]{3,8}\b/g) || []).map(function(s){ return s.toLowerCase(); }))];
    let a_s_hex__allowed = ['#000', '#000c', '#0009', '#0008', '#0006', '#0004', '#fff', '#ff3b6b'];
    assert.deepEqual(a_s_hex.filter(function(s){ return !a_s_hex__allowed.includes(s); }), []);
    assert.doesNotMatch(s_css, /Space Grotesk|JetBrains Mono/);
});

// a temporary checkout with the folder of the visual identity, and the handler of its server
let f_o_server = async function(){
    let s_path__root = await Deno.makeTempDir({ prefix: 'visual_identity_test_' });
    let s_path__identity = s_path__root + '/webserved_dir/visual_identity';
    await Deno.mkdir(s_path__identity + '/logo', { recursive: true });
    await Deno.writeTextFile(s_path__identity + '/visual_identity.json', JSON.stringify(o_identity));
    await Deno.writeTextFile(s_path__identity + '/index.html', '<!doctype html><title>page</title>');
    await Deno.writeTextFile(s_path__identity + '/logo/lux.svg', '<svg><title>old</title></svg>');
    await Deno.writeTextFile(s_path__root + '/webserved_dir/index.css', 'body {}');
    let f_handler = f_f_handler(s_path__root, 8765);
    let f_o_response = function(s_method, s_path, o_option = {}){
        let o_header = { host: '127.0.0.1:8765', ...o_option.o_header };
        return f_handler(new Request('http://127.0.0.1:8765' + s_path, { method: s_method, headers: o_header, body: o_option.s_body }));
    };
    return { s_path__root, s_path__identity, f_o_response };
};

Deno.test('the server serves the page and the files next to it, and nothing outside webserved_dir', async () => {
    let { s_path__root, f_o_response } = await f_o_server();
    try {
        let o_response = await f_o_response('GET', '/');
        assert.equal(o_response.status, 302);
        assert.equal(new URL(o_response.headers.get('location')).pathname, '/visual_identity/');
        o_response = await f_o_response('GET', '/visual_identity/');
        assert.equal(o_response.status, 200);
        assert.match(o_response.headers.get('content-type'), /text\/html/);
        assert.match(await o_response.text(), /<title>page<\/title>/);
        o_response = await f_o_response('GET', '/index.css');
        assert.equal(o_response.status, 200);
        await o_response.body?.cancel();
        o_response = await f_o_response('GET', '/visual_identity/..%2f..%2fdeno.json');
        assert.equal(o_response.status, 400);
        await o_response.body?.cancel();
    } finally {
        await Deno.remove(s_path__root, { recursive: true });
    }
});

Deno.test('the server writes the visual identity only for its own page and only when it is one', async () => {
    let { s_path__root, s_path__identity, f_o_response } = await f_o_server();
    let s_path__json = s_path__identity + '/visual_identity.json';
    let o_identity__new = { ...o_identity, s_name: 'Lux test' };
    try {
        // another host, or a page of another origin in the same browser
        for(let o_header of [{ host: 'evil.example:8765' }, { origin: 'http://evil.example' }]){
            let o_response = await f_o_response('PUT', '/visual_identity/visual_identity.json', { o_header, s_body: JSON.stringify(o_identity__new) });
            assert.equal(o_response.status, 403);
            await o_response.body?.cancel();
        }
        for(let s_body of ['not json', JSON.stringify({ s_name: 'half' })]){
            let o_response = await f_o_response('PUT', '/visual_identity/visual_identity.json', { s_body });
            assert.equal(o_response.status, 400);
            await o_response.body?.cancel();
        }
        assert.equal(JSON.parse(await Deno.readTextFile(s_path__json)).s_name, o_identity.s_name);
        // other files cannot be written
        let o_response = await f_o_response('PUT', '/index.css', { s_body: 'body { color: red }' });
        assert.equal(o_response.status, 403);
        await o_response.body?.cancel();

        o_response = await f_o_response('PUT', '/visual_identity/visual_identity.json', { o_header: { origin: 'http://127.0.0.1:8765' }, s_body: JSON.stringify(o_identity__new) });
        assert.equal(o_response.status, 200);
        await o_response.body?.cancel();
        assert.equal(JSON.parse(await Deno.readTextFile(s_path__json)).s_name, 'Lux test');
    } finally {
        await Deno.remove(s_path__root, { recursive: true });
    }
});

Deno.test('replacing a logo keeps the version before in logo/archive; only existing logos are replaced', async () => {
    let { s_path__root, s_path__identity, f_o_response } = await f_o_server();
    try {
        let o_response = await f_o_response('PUT', '/visual_identity/logo/lux.svg', { s_body: '<svg><title>new</title></svg>' });
        assert.equal(o_response.status, 200);
        await o_response.body?.cancel();
        o_response = await f_o_response('PUT', '/visual_identity/logo/lux.svg', { s_body: '<svg><title>newer</title></svg>' });
        await o_response.body?.cancel();
        assert.match(await Deno.readTextFile(s_path__identity + '/logo/lux.svg'), /newer/);
        assert.match(await Deno.readTextFile(s_path__identity + '/logo/archive/lux_v1.svg'), /old/);
        assert.match(await Deno.readTextFile(s_path__identity + '/logo/archive/lux_v2.svg'), /<title>new</);

        o_response = await f_o_response('PUT', '/visual_identity/logo/other.svg', { s_body: '<svg></svg>' });
        assert.equal(o_response.status, 404);
        await o_response.body?.cancel();
        o_response = await f_o_response('PUT', '/visual_identity/logo/lux.svg', { s_body: '<html></html>' });
        assert.equal(o_response.status, 400);
        await o_response.body?.cancel();
    } finally {
        await Deno.remove(s_path__root, { recursive: true });
    }
});
