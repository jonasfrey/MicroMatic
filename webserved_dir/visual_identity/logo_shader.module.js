// Shader animation of a logo, made from its SVG. Shown on the loading screen
// of the app (loading_screen.module.js) and on the page of the visual identity.
// No SDF formula of the shape: the lines of the SVG are read as straight line
// segments, and for every pixel the shader measures the shortest distance to
// all of them. The stroke and the isolines are drawn from that one distance.
//
//   let o_logo_shader = f_o_logo_shader(el_canvas, el_svg, 'draw', o_identity.o_shader);
//   o_logo_shader.f_restart();            // play from the beginning
//   o_logo_shader.f_set_option(o_option); // other isolines, while it runs
//   o_logo_shader.f_freeze(1.2);          // stop and show the frame 1.2 s after the start
//   o_logo_shader.f_stop();               // end it for good
//
// el_svg has to be in the document. The color is the CSS color of the canvas
// and follows it, the background stays transparent. Nothing is drawn while
// the canvas is not shown.
// s_name__animation:
//   'isoline'  endless: isolines travel outwards from the logo
//   'focus'    once: the logo comes into focus, the isolines contract onto it and fade
//   'draw'     once: every stroke grows from its start, then it goes on like 'isoline'
// o_option (all optional, the o_shader of visual_identity.json):
//   n_width__isoline  width of an isoline in stroke widths (at least 1.5 px)
//   n_shade__isoline  0..1, the shade behind each isoline, towards the logo
//   n_gap__isoline    distance between two isolines in stroke widths
//   n_nor__size       part of the canvas the viewBox of the SVG takes

// seconds the one-time part of an animation takes
let N_SEC__FOCUS = 2.6;
let N_SEC__DRAW = 1.8;

let o_option__default = {
    n_width__isoline: .12,
    n_shade__isoline: .5,
    n_gap__isoline: 1.25,
    n_nor__size: .5,
};

let o_n_animation = { isoline: 0, focus: 1, draw: 2 };

let f_n_distance__to_line = function(o_point, o_a, o_b) {
    let n_x = o_b.x - o_a.x;
    let n_y = o_b.y - o_a.y;
    let n_nor = ((o_point.x - o_a.x) * n_x + (o_point.y - o_a.y) * n_y) / (n_x * n_x + n_y * n_y || 1);
    n_nor = Math.max(0, Math.min(1, n_nor));
    return Math.hypot(o_point.x - o_a.x - n_nor * n_x, o_point.y - o_a.y - n_nor * n_y);
};

// Ramer-Douglas-Peucker: indexes of the points from n_idx__from up to (not including)
// n_idx__to that are needed to stay within n_tolerance of the sampled line
let f_a_n_idx__needed = function(a_o_point, n_idx__from, n_idx__to, n_tolerance) {
    let n_idx__far = -1;
    let n_distance__far = n_tolerance;
    for (let n_idx = n_idx__from + 1; n_idx < n_idx__to; n_idx++) {
        let n_distance = f_n_distance__to_line(a_o_point[n_idx], a_o_point[n_idx__from], a_o_point[n_idx__to]);
        if (n_distance > n_distance__far) {
            n_distance__far = n_distance;
            n_idx__far = n_idx;
        }
    }
    if (n_idx__far < 0) return [n_idx__from];
    return [
        ...f_a_n_idx__needed(a_o_point, n_idx__from, n_idx__far, n_tolerance),
        ...f_a_n_idx__needed(a_o_point, n_idx__far, n_idx__to, n_tolerance),
    ];
};

// the transform attributes of a shape and of the groups around it, as one matrix
let f_o_matrix__to_svg = function(el_shape, el_svg) {
    let o_matrix = el_svg.createSVGMatrix();
    for (let el = el_shape; el !== el_svg; el = el.parentNode) {
        let o_matrix__el = el_svg.createSVGMatrix();
        let o_list = el.transform.baseVal;
        for (let n_idx = 0; n_idx < o_list.numberOfItems; n_idx++) {
            o_matrix__el = o_matrix__el.multiply(o_list.getItem(n_idx).matrix);
        }
        o_matrix = o_matrix__el.multiply(o_matrix);
    }
    return o_matrix;
};

// The lines of an SVG as straight line segments, in units of its viewBox.
// Every shape is sampled along its length. Where the samples jump (a new M in
// a path) a new stroke begins. n_nor__start and n_nor__end say where on its
// stroke a segment lies (0 = start of the stroke, 1 = end).
let f_a_o_line__from_svg = function(el_svg) {
    let o_viewbox = el_svg.viewBox.baseVal;
    let n_step = Math.hypot(o_viewbox.width, o_viewbox.height) / 2000;
    let a_o_line = [];
    for (let el_shape of el_svg.querySelectorAll('path, line, polyline, polygon, rect, circle, ellipse')) {
        let o_matrix = f_o_matrix__to_svg(el_shape, el_svg);
        // the step is meant in viewBox units, the length of the shape is in its own
        let n_scl = Math.sqrt(Math.abs(o_matrix.a * o_matrix.d - o_matrix.b * o_matrix.c));
        let n_length = el_shape.getTotalLength();
        if (!(n_length * n_scl > 0)) continue;
        let n_cnt = Math.ceil(n_length * n_scl / n_step);
        let a_a_o_point = [];   // the points of one stroke each
        for (let n_idx = 0; n_idx <= n_cnt; n_idx++) {
            let o_point = el_shape.getPointAtLength(n_length * n_idx / n_cnt).matrixTransform(o_matrix);
            let o_point__last = a_a_o_point.at(-1)?.at(-1);
            let b_jump = !o_point__last || Math.hypot(o_point.x - o_point__last.x, o_point.y - o_point__last.y) > 1.5 * n_step;
            if (b_jump) a_a_o_point.push([]);
            a_a_o_point.at(-1).push(o_point);
        }
        for (let a_o_point of a_a_o_point) {
            let n_idx__last = a_o_point.length - 1;
            if (n_idx__last < 1) continue;
            let a_n_idx = [...f_a_n_idx__needed(a_o_point, 0, n_idx__last, n_step), n_idx__last];
            for (let n_idx = 1; n_idx < a_n_idx.length; n_idx++) {
                let o_a = a_o_point[a_n_idx[n_idx - 1]];
                let o_b = a_o_point[a_n_idx[n_idx]];
                a_o_line.push({
                    n_x__a: o_a.x, n_y__a: o_a.y,
                    n_x__b: o_b.x, n_y__b: o_b.y,
                    n_nor__start: a_n_idx[n_idx - 1] / n_idx__last,
                    n_nor__end: a_n_idx[n_idx] / n_idx__last,
                });
            }
        }
    }
    return a_o_line;
};

// one triangle that covers the whole canvas
let s_shader__vertex = `#version 300 es
void main() {
    gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.);
}`;

// GLSL reserves names with two underscores, so the names in the shader have only one
let s_shader__fragment = `#version 300 es
precision highp float;

uniform sampler2D u_o_texture_line;    // row 0: segment (x a, y a, x b, y b), row 1: (start, end) on its stroke, 0..1
uniform int u_n_cnt_line;
uniform vec4 u_o_viewbox;              // viewBox of the SVG: x, y, width, height
uniform float u_n_width;               // stroke width in viewBox units
uniform vec2 u_o_scl;                  // canvas in pixels
uniform float u_n_sec;                 // time since the start
uniform int u_n_animation;
uniform vec3 u_o_color;
uniform float u_n_width_isoline;       // in stroke widths
uniform float u_n_shade_isoline;       // 0..1
uniform float u_n_gap_isoline;         // in stroke widths
uniform float u_n_nor_size;            // part of the canvas the viewBox takes
out vec4 o_color_out;

// shortest distance from o_point to the line segments of the SVG, in viewBox units
// n_nor_drawn 0..1: only this much of every stroke is there yet
float f_n_distance(vec2 o_point, float n_nor_drawn) {
    float n_distance_squared = 1e9;
    for (int n_idx = 0; n_idx < u_n_cnt_line; n_idx++) {
        vec2 o_nor = texelFetch(u_o_texture_line, ivec2(n_idx, 1), 0).xy;
        if (n_nor_drawn <= o_nor.x) continue;
        vec4 o_line = texelFetch(u_o_texture_line, ivec2(n_idx, 0), 0);
        vec2 o_ab = o_line.zw - o_line.xy;
        vec2 o_ap = o_point - o_line.xy;
        float n_nor_end = min((n_nor_drawn - o_nor.x) / (o_nor.y - o_nor.x), 1.);
        vec2 o_delta = o_ap - o_ab * clamp(dot(o_ap, o_ab) / dot(o_ab, o_ab), 0., n_nor_end);
        n_distance_squared = min(n_distance_squared, dot(o_delta, o_delta));
    }
    return sqrt(n_distance_squared);
}

// Isolines wherever the distance n_edge is a multiple of n_gap; n_shift moves them outwards.
// Behind every line, towards the logo, a shade fades out over the gap: the lines
// look like wave fronts travelling outwards.
float f_n_isoline(float n_edge, float n_gap, float n_shift, float n_unit_per_px) {
    // 0 on a line, rising outwards to 1 just before the next line
    float n_phase = fract(n_edge / n_gap - n_shift);
    float n_distance = min(n_phase, 1. - n_phase) * n_gap;
    float n_px_width = max(1.5, u_n_width_isoline * u_n_width / n_unit_per_px);
    float n_line = clamp(.5 + .5 * n_px_width - n_distance / n_unit_per_px, 0., 1.);
    float n_shade = u_n_shade_isoline * n_phase * n_phase * n_phase;
    return max(n_line, n_shade);
}

void main() {
    float n_unit_per_px = max(u_o_viewbox.z / u_o_scl.x, u_o_viewbox.w / u_o_scl.y) / u_n_nor_size;
    vec2 o_point = u_o_viewbox.xy + .5 * u_o_viewbox.zw
        + (gl_FragCoord.xy - .5 * u_o_scl) * vec2(1., -1.) * n_unit_per_px;

    // what the animations change
    float n_nor_drawn = 1.;                         // how much of every stroke is drawn
    float n_blur = 0.;                              // defocus in viewBox units
    float n_gap = u_n_gap_isoline * u_n_width;      // distance between two isolines
    float n_shift = .3 * u_n_sec;                   // isolines travel outwards
    float n_reach = 6. * u_n_width;                 // isolines fade out over this distance
    float n_alpha_isoline = .6;

    if (u_n_animation == ${o_n_animation.focus}) {
        float n_nor_focus = 1. - pow(1. - clamp(u_n_sec / ${N_SEC__FOCUS.toFixed(3)}, 0., 1.), 3.);
        n_blur = (1. - n_nor_focus) * 4. * u_n_width;
        n_gap = mix(2.5, .5, n_nor_focus) * u_n_width;
        n_shift = 0.;
        n_reach = 3. * n_gap;
        n_alpha_isoline = .6 * (1. - n_nor_focus);
    }
    if (u_n_animation == ${o_n_animation.draw}) {
        float n_nor = clamp(u_n_sec / ${N_SEC__DRAW.toFixed(3)}, 0., 1.);
        n_nor_drawn = n_nor * n_nor * (3. - 2. * n_nor);
        n_reach *= n_nor_drawn;
    }

    // a stroke starts as a point and gets its width over the first tenth
    float n_width = u_n_width * smoothstep(0., .1, n_nor_drawn);
    // distance to the edge of the stroke: negative inside
    float n_edge = f_n_distance(o_point, n_nor_drawn) - .5 * n_width;
    float n_alpha_stroke = smoothstep(0., 1., .5 - n_edge / (n_unit_per_px + n_blur));
    float n_alpha = n_alpha_isoline
        * f_n_isoline(n_edge, n_gap, n_shift, n_unit_per_px)
        * exp(-n_edge / max(n_reach, 1e-4))
        * step(0., n_edge);
    n_alpha = max(n_alpha, n_alpha_stroke);
    o_color_out = vec4(u_o_color * n_alpha, n_alpha);
}`;

// null if the browser has no WebGL 2
let f_o_logo_shader = function(el_canvas, el_svg, s_name__animation, o_option = {}) {
    let o_gl = el_canvas.getContext('webgl2', { antialias: false });
    if (!o_gl) return null;

    let o_program = o_gl.createProgram();
    for (let [n_type, s_shader] of [[o_gl.VERTEX_SHADER, s_shader__vertex], [o_gl.FRAGMENT_SHADER, s_shader__fragment]]) {
        let o_shader = o_gl.createShader(n_type);
        o_gl.shaderSource(o_shader, s_shader);
        o_gl.compileShader(o_shader);
        if (!o_gl.getShaderParameter(o_shader, o_gl.COMPILE_STATUS)) throw new Error(o_gl.getShaderInfoLog(o_shader));
        o_gl.attachShader(o_program, o_shader);
    }
    o_gl.linkProgram(o_program);
    o_gl.useProgram(o_program);
    let f_o_location = function(s_name) {
        return o_gl.getUniformLocation(o_program, s_name);
    };

    // the segments go to the shader as a float texture, one segment per column
    let a_o_line = f_a_o_line__from_svg(el_svg);
    let a_n_texel = new Float32Array(a_o_line.length * 2 * 4);
    a_o_line.forEach(function(o_line, n_idx) {
        a_n_texel.set([o_line.n_x__a, o_line.n_y__a, o_line.n_x__b, o_line.n_y__b], n_idx * 4);
        a_n_texel.set([o_line.n_nor__start, o_line.n_nor__end], (a_o_line.length + n_idx) * 4);
    });
    o_gl.bindTexture(o_gl.TEXTURE_2D, o_gl.createTexture());
    o_gl.texImage2D(o_gl.TEXTURE_2D, 0, o_gl.RGBA32F, a_o_line.length, 2, 0, o_gl.RGBA, o_gl.FLOAT, a_n_texel);
    o_gl.texParameteri(o_gl.TEXTURE_2D, o_gl.TEXTURE_MIN_FILTER, o_gl.NEAREST);
    o_gl.texParameteri(o_gl.TEXTURE_2D, o_gl.TEXTURE_MAG_FILTER, o_gl.NEAREST);

    let o_viewbox = el_svg.viewBox.baseVal;
    o_gl.uniform1i(f_o_location('u_n_cnt_line'), a_o_line.length);
    o_gl.uniform4f(f_o_location('u_o_viewbox'), o_viewbox.x, o_viewbox.y, o_viewbox.width, o_viewbox.height);
    o_gl.uniform1f(f_o_location('u_n_width'), parseFloat(getComputedStyle(el_svg).strokeWidth));
    o_gl.uniform1i(f_o_location('u_n_animation'), o_n_animation[s_name__animation]);
    let o_location__color = f_o_location('u_o_color');
    let o_location__scl = f_o_location('u_o_scl');
    let o_location__sec = f_o_location('u_n_sec');
    let s_color = '';

    let f_set_option = function(o_option__new) {
        let o = { ...o_option__default, ...o_option__new };
        o_gl.uniform1f(f_o_location('u_n_width_isoline'), o.n_width__isoline);
        o_gl.uniform1f(f_o_location('u_n_shade_isoline'), o.n_shade__isoline);
        o_gl.uniform1f(f_o_location('u_n_gap_isoline'), o.n_gap__isoline);
        o_gl.uniform1f(f_o_location('u_n_nor_size'), o.n_nor__size);
    };
    f_set_option(o_option);

    // one frame, n_sec seconds after the start
    let f_draw = function(n_sec) {
        let n_px__per_css_px = Math.min(devicePixelRatio, 2);
        let n_scl_x = Math.round(el_canvas.clientWidth * n_px__per_css_px);
        let n_scl_y = Math.round(el_canvas.clientHeight * n_px__per_css_px);
        if (!n_scl_x || !n_scl_y) return;
        if (el_canvas.width !== n_scl_x || el_canvas.height !== n_scl_y) {
            el_canvas.width = n_scl_x;
            el_canvas.height = n_scl_y;
        }
        let s_color__css = getComputedStyle(el_canvas).color;
        if (s_color__css !== s_color) {
            s_color = s_color__css;
            let a_n_color = s_color.match(/[\d.]+/g).slice(0, 3).map(function(n) { return n / 255; });
            o_gl.uniform3f(o_location__color, ...a_n_color);
        }
        o_gl.viewport(0, 0, n_scl_x, n_scl_y);
        o_gl.uniform2f(o_location__scl, n_scl_x, n_scl_y);
        o_gl.uniform1f(o_location__sec, n_sec);
        o_gl.drawArrays(o_gl.TRIANGLES, 0, 3);
    };

    let n_ms__start = performance.now();
    let n_id__frame = 0;
    let f_loop = function(n_ms) {
        f_draw(Math.max(0, n_ms - n_ms__start) / 1000);
        n_id__frame = requestAnimationFrame(f_loop);
    };
    n_id__frame = requestAnimationFrame(f_loop);

    return {
        f_draw,
        f_set_option,
        f_restart: function() {
            n_ms__start = performance.now();
            if (!n_id__frame) n_id__frame = requestAnimationFrame(f_loop);
        },
        // stops the animation on the frame n_sec seconds after the start; f_restart plays again
        f_freeze: function(n_sec) {
            cancelAnimationFrame(n_id__frame);
            n_id__frame = 0;
            f_draw(n_sec);
        },
        // ends the animation for good and gives the WebGL context back
        f_stop: function() {
            cancelAnimationFrame(n_id__frame);
            n_id__frame = 0;
            o_gl.getExtension('WEBGL_lose_context')?.loseContext();
        },
    };
};

export {
    N_SEC__FOCUS,
    N_SEC__DRAW,
    f_a_o_line__from_svg,
    f_o_logo_shader,
};
