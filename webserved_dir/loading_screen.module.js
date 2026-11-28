// The loading screen of the app: while the app starts, the logo of MicroMatic
// draws itself with the shader of the visual identity, the isolines keep
// travelling outwards until the app is there. A click ends it early.
// Draft: Jonas described it (28.11.2026), there is no hand drawing of it yet.
//
// index.html loads this module before index.js, so the screen comes first.
// It also applies the visual identity to the page (the --vi-* variables of
// index.css); index.js waits for that with o_promise__identity before it
// mounts, and ends the screen with f_end_loading_screen once it has mounted.
// The page of the visual identity shows the same screen with f_o_loading_screen.

import { f_o_identity__fetched, f_apply_identity, f_el_svg__logo } from './visual_identity/visual_identity.module.js';
import { f_o_logo_shader, N_SEC__DRAW, N_SEC__FOCUS } from './visual_identity/logo_shader.module.js';

// part of the shorter side of the screen the logo takes
let N_NOR__SIZE = .26;
// the screen stays at least this long after its start, so the logo has drawn itself
let N_MS__HOLD = 400;
let N_MS__FADE = 450;

// Builds the screen inside el (empty) and starts the animation.
// el_svg: the logo as an element, not yet in the document.
let f_o_loading_screen = function(el, o_identity, el_svg){
    el.classList.add('loading-screen');
    el.innerHTML = `
        <canvas class="loading-screen-mark" aria-hidden="true"></canvas>
        <div class="loading-screen-word">
            <h1>MicroMatic</h1>
            <p></p>
        </div>
        <p class="loading-screen-draft">draft</p>`;
    // the company under the name of the software
    el.querySelector('.loading-screen-word p').textContent = o_identity.s_name;
    el.style.setProperty('--loading-screen-size', N_NOR__SIZE);
    // the shader reads the lines from the logo in the document; it stays there, unseen
    el_svg.classList.add('loading-screen-svg');
    el_svg.setAttribute('aria-hidden', 'true');
    el.append(el_svg);
    let s_name__animation = o_identity.o_shader.s_name__animation__loading;
    let o_shader = f_o_logo_shader(el.querySelector('canvas'), el_svg, s_name__animation, { ...o_identity.o_shader, n_nor__size: N_NOR__SIZE });
    let n_ms__start = performance.now();
    // the one-time part of the animation, in ms; 'isoline' has none
    let n_ms__once = { draw: N_SEC__DRAW, focus: N_SEC__FOCUS }[s_name__animation] * 1000 || 0;
    let b_ended = false;

    let f_end = async function(b_now = false){
        if(b_ended) return;
        b_ended = true;
        let n_ms__left = n_ms__start + n_ms__once + N_MS__HOLD - performance.now();
        if(!b_now && n_ms__left > 0) await new Promise(function(f_resolve){ setTimeout(f_resolve, n_ms__left); });
        el.classList.add('loading-screen--end');
        await new Promise(function(f_resolve){ setTimeout(f_resolve, N_MS__FADE); });
        o_shader?.f_stop();
        el.remove();
    };
    el.addEventListener('click', function(){ f_end(true); });

    return {
        o_shader,
        f_end,
        f_restart: function(){
            n_ms__start = performance.now();
            o_shader?.f_restart();
        },
    };
};

// ---------- the start of the app ----------
// only on the page of the app: the page of the visual identity has no #loading_screen

let el_loading_screen = document.getElementById('loading_screen');
let o_loading_screen = null;
let b_end__asked = false;

// resolves once the visual identity is on the page; also when it could not be
// read: then the app starts in the browser's own colours rather than not at all
let o_promise__identity = !el_loading_screen ? Promise.resolve(null) : (async function(){
    try {
        let o_identity = await f_o_identity__fetched();
        let [el_svg] = await Promise.all([
            f_el_svg__logo('micromatic.svg'),
            f_apply_identity(o_identity, document.documentElement),
        ]);
        if(!b_end__asked){
            o_loading_screen = f_o_loading_screen(el_loading_screen, o_identity, el_svg);
            el_loading_screen.classList.add('loading-screen--shown');
        }
        return o_identity;
    } catch (o_error) {
        console.error('visual identity not applied:', o_error);
        el_loading_screen.remove();
        return null;
    }
})();

let f_end_loading_screen = async function(){
    b_end__asked = true;
    await o_promise__identity;
    if(o_loading_screen) await o_loading_screen.f_end();
    else el_loading_screen?.remove();
};

export {
    o_promise__identity,
    f_o_loading_screen,
    f_end_loading_screen,
};
