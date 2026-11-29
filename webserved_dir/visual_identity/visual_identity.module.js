// The visual identity of Lux and MicroMatic: palette, type, form of the UI,
// the colours with a function in the app and the logo animation.
// Its source of truth is visual_identity.json in this folder. It is edited on
// the page index.html of this folder (deno task visual_identity), see readme_mgc.md.
// The app and that page both turn it into the CSS variables --vi-* with the
// functions here, so a value changed on the page looks the same in the app.

let s_url__visual_identity = new URL('./visual_identity.json', import.meta.url).href;
let s_url__logo = new URL('./logo/', import.meta.url).href;

// the logos, their files in ./logo
let a_o_logo = [
    { s_name: 'Lux', s_name_file: 'lux.svg', s_text: 'the company' },
    { s_name: 'MicroMatic', s_name_file: 'micromatic.svg', s_text: 'the software' },
];

// The roles of the UI. Each takes a colour of the palette and a share of it
// in percent (n_tint), the rest is white: the palette needs no greys of its own.
let a_o_role = [
    { s_key: 'background', s_label: 'background' },
    { s_key: 'surface', s_label: 'surface' },
    { s_key: 'text', s_label: 'text' },
    { s_key: 'muted', s_label: 'muted text' },
    { s_key: 'border', s_label: 'border' },
    { s_key: 'primary', s_label: 'primary' },
    { s_key: 'on_primary', s_label: 'text on primary' },
];

// Colours that say something in the app, apart from the brand: the motor axes
// (X, Y, Z in cards, mouse jog, readouts), a warning, a danger.
// Y also marks what is active or connected, Z what has the focus.
let a_o_color__function = [
    { s_key: 'axis_x', s_label: 'X axis' },
    { s_key: 'axis_y', s_label: 'Y axis, active' },
    { s_key: 'axis_z', s_label: 'Z axis, focus' },
    { s_key: 'warning', s_label: 'warning' },
    { s_key: 'danger', s_label: 'danger' },
];

// the pairs of roles whose contrast is shown on the page
let a_o_pair__contrast = [
    { s_label: 'text on background', s_key__foreground: 'text', s_key__background: 'background' },
    { s_label: 'text on surface', s_key__foreground: 'text', s_key__background: 'surface' },
    { s_label: 'muted text on surface', s_key__foreground: 'muted', s_key__background: 'surface' },
    { s_label: 'primary on background', s_key__foreground: 'primary', s_key__background: 'background' },
    { s_label: 'text on primary', s_key__foreground: 'on_primary', s_key__background: 'primary' },
];

// names of the logo animations, see logo_shader.module.js
let a_s_name__animation = ['draw', 'focus', 'isoline'];

let f_a_n_rgb = function(s_hex){
    return [1, 3, 5].map(function(n_idx){ return parseInt(s_hex.slice(n_idx, n_idx + 2), 16); });
};

// a role -> HEX: its share of the palette colour, the rest white
let f_s_hex__role = function(o_identity, o_role){
    let o_color = o_identity.a_o_color.find(function(o){ return o.s_name === o_role.s_name__color; }) || o_identity.a_o_color[0];
    return '#' + f_a_n_rgb(o_color.s_hex).map(function(n){
        return Math.round(255 + (n - 255) * o_role.n_tint / 100).toString(16).padStart(2, '0');
    }).join('').toUpperCase();
};

let f_o_s_hex__role = function(o_identity){
    let o_s_hex = {};
    for(let o_role of a_o_role){
        o_s_hex[o_role.s_key] = f_s_hex__role(o_identity, o_identity.o_ui.o_role[o_role.s_key]);
    }
    return o_s_hex;
};

// contrast after WCAG 2, from 1 to 21
let f_n_contrast = function(s_hex__a, s_hex__b){
    let a_n_luminance = [s_hex__a, s_hex__b].map(function(s_hex){
        let [n_r, n_g, n_b] = f_a_n_rgb(s_hex).map(function(n){
            n /= 255;
            return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
        });
        return .2126 * n_r + .7152 * n_g + .0722 * n_b;
    }).sort(function(n_a, n_b){ return n_b - n_a; });
    return (a_n_luminance[0] + .05) / (a_n_luminance[1] + .05);
};

// sizes of the type scale in px: each step is n_scale times the one below
let f_o_n_px__size = function(o_identity){
    let o_font = o_identity.o_font;
    let o_n_px = {};
    for(let [s_key, n_step] of Object.entries({ h1: 3, h2: 2, h3: 1, body: 0, small: -1 })){
        o_n_px[s_key] = +(o_font.o_body.n_px__size * o_font.n_scale ** n_step).toFixed(1);
    }
    return o_n_px;
};

let f_s_kebab = function(s_key){
    return s_key.replaceAll('_', '-');
};

// the CSS variables of a visual identity: name -> value
let f_o_s_css__from_identity = function(o_identity){
    let o_font = o_identity.o_font;
    let o_ui = o_identity.o_ui;
    let o_s_css = {};
    let o_s_hex = f_o_s_hex__role(o_identity);
    for(let s_key in o_s_hex) o_s_css['--vi-' + f_s_kebab(s_key)] = o_s_hex[s_key];
    for(let o_color of a_o_color__function){
        o_s_css['--vi-' + f_s_kebab(o_color.s_key)] = o_ui.o_s_hex__function[o_color.s_key];
    }
    let o_n_px = f_o_n_px__size(o_identity);
    for(let s_key in o_n_px) o_s_css['--vi-size-' + s_key] = o_n_px[s_key] + 'px';
    Object.assign(o_s_css, {
        '--vi-font-heading': `"${o_font.o_heading.s_family}", system-ui, sans-serif`,
        '--vi-font-body': `"${o_font.o_body.s_family}", system-ui, sans-serif`,
        '--vi-font-mono': `"${o_font.o_mono.s_family}", ui-monospace, monospace`,
        '--vi-weight-heading': String(o_font.o_heading.n_weight),
        '--vi-weight-body': String(o_font.o_body.n_weight),
        '--vi-weight-mono': String(o_font.o_mono.n_weight),
        '--vi-tracking': o_font.o_heading.n_em__tracking + 'em',
        '--vi-leading': String(o_font.o_body.n_leading),
        '--vi-radius': o_ui.n_px__radius + 'px',
        '--vi-border-width': o_ui.n_px__border + 'px',
        '--vi-padding': o_ui.n_px__padding + 'px',
    });
    return o_s_css;
};

// family -> Promise, fulfilled once Google Fonts has answered (also when it failed)
let o_promise__font = new Map();
let f_promise__font = function(s_family){
    if(!o_promise__font.has(s_family)){
        o_promise__font.set(s_family, new Promise(function(f_resolve){
            let el_link = document.createElement('link');
            el_link.rel = 'stylesheet';
            el_link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(s_family)}:wght@300;400;500;600;700&display=swap`;
            el_link.onload = el_link.onerror = f_resolve;
            document.head.append(el_link);
        }));
    }
    return o_promise__font.get(s_family);
};

// sets the variables on el (the whole page: document.documentElement) and
// asks for the fonts. Resolves once the fonts are there or could not be had.
let f_apply_identity = async function(o_identity, el){
    let o_s_css = f_o_s_css__from_identity(o_identity);
    for(let s_name in o_s_css) el.style.setProperty(s_name, o_s_css[s_name]);
    let o_font = o_identity.o_font;
    await Promise.all([o_font.o_heading, o_font.o_body, o_font.o_mono].map(async function(o){
        await f_promise__font(o.s_family);
        await document.fonts.load(`${o.n_weight} 16px "${o.s_family}"`).catch(function(){});
    }));
};

let f_o_identity__fetched = async function(){
    let o_response = await fetch(s_url__visual_identity, { cache: 'no-store' });
    if(!o_response.ok) throw new Error('visual_identity.json: ' + o_response.status);
    return await o_response.json();
};

// the logo as an <svg> element of this document, read from its file
let f_el_svg__logo = async function(s_name_file){
    let o_response = await fetch(s_url__logo + s_name_file, { cache: 'no-store' });
    if(!o_response.ok) throw new Error(s_name_file + ': ' + o_response.status);
    let el_svg = new DOMParser().parseFromString(await o_response.text(), 'image/svg+xml').documentElement;
    return document.importNode(el_svg, true);
};

export {
    s_url__visual_identity,
    s_url__logo,
    a_o_logo,
    a_o_role,
    a_o_color__function,
    a_o_pair__contrast,
    a_s_name__animation,
    f_a_n_rgb,
    f_s_hex__role,
    f_o_s_hex__role,
    f_n_contrast,
    f_o_n_px__size,
    f_o_s_css__from_identity,
    f_promise__font,
    f_apply_identity,
    f_o_identity__fetched,
    f_el_svg__logo,
};
