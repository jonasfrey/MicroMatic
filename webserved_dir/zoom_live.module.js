// Zoom of the live image itself.
// The live image layers share one box and show the camera frame in it with
// object-fit: contain.  The box is the window, or what the docked ML Training
// window leaves of it.  Zooming scales that whole plane with one CSS
// transform, so every overlay that maps camera pixels through the video box
// follows without knowing about the zoom.
//
// o_zoom__live:
//   n_scl            1 = whole image, 2 = twice as large, ...
//   n_x_nor__center  point of the unzoomed box (0..1) that is shown in the
//   n_y_nor__center  centre of the box
//
// o_box  = size of the box { n_scl_x, n_scl_y }; screen positions count from its top left corner
// o_rect = image box in the unzoomed box { n_x, n_y, n_scl_x, n_scl_y }
// Kept free of Vue and DOM so it can be tested alone.

import { f_o_video_rect } from './camera_frame.module.js';

// strongest zoom: one camera pixel covers this many screen pixels
let N_PX__SCREEN_PER_CAMERA_PX__MAX = 16;
// a zoom this close to 1 snaps back to the whole image
let N_SCL__SNAP = 1.01;

let f_o_zoom_live__fit = function() {
    return { n_scl: 1, n_x_nor__center: 0.5, n_y_nor__center: 0.5 };
};

let f_b_zoom_live = function(o_zoom) {
    return o_zoom.n_scl > 1;
};

// image box at zoom 1: the camera frame contained in the window; null without a frame
let f_o_rect__zoom_live = function(o_box, n_scl_x__camera, n_scl_y__camera) {
    return f_o_video_rect({ left: 0, top: 0, width: o_box.n_scl_x, height: o_box.n_scl_y }, n_scl_x__camera, n_scl_y__camera);
};

let f_n_scl__max = function(o_rect, n_scl_x__camera) {
    if (!(o_rect?.n_scl_x > 0) || !(n_scl_x__camera > 0)) return 1;
    return Math.max(1, N_PX__SCREEN_PER_CAMERA_PX__MAX * n_scl_x__camera / o_rect.n_scl_x);
};

// screen position -> unzoomed window position, one axis
let f_n_plane = function(n_screen, n_nor__center, n_scl, n_scl__box) {
    return n_nor__center * n_scl__box + (n_screen - n_scl__box / 2) / n_scl;
};

// one axis: the zoomed image keeps covering the window, or stays centred while
// it is smaller than the window
let f_n_nor__center_clamped = function(n_nor, n_scl, n_scl__box, n_pos__image, n_scl__image) {
    if (n_scl__image * n_scl <= n_scl__box) return (n_pos__image + n_scl__image / 2) / n_scl__box;
    let n_half = n_scl__box / 2 / n_scl;
    let n_min = (n_pos__image + n_half) / n_scl__box;
    let n_max = (n_pos__image + n_scl__image - n_half) / n_scl__box;
    return Math.min(Math.max(Number.isFinite(n_nor) ? n_nor : 0.5, n_min), n_max);
};

let f_o_zoom_live__clamped = function(o_zoom, o_box, o_rect, n_scl__max) {
    let n_scl = Math.min(Math.max(Number(o_zoom.n_scl) || 1, 1), Math.max(1, n_scl__max));
    if (!o_rect || n_scl < N_SCL__SNAP) return f_o_zoom_live__fit();
    return {
        n_scl: n_scl,
        n_x_nor__center: f_n_nor__center_clamped(o_zoom.n_x_nor__center, n_scl, o_box.n_scl_x, o_rect.n_x, o_rect.n_scl_x),
        n_y_nor__center: f_n_nor__center_clamped(o_zoom.n_y_nor__center, n_scl, o_box.n_scl_y, o_rect.n_y, o_rect.n_scl_y),
    };
};

// new zoom, the image point under the cursor stays under the cursor
let f_o_zoom_live__at = function(o_zoom, n_scl__new, n_x__screen, n_y__screen, o_box, o_rect, n_scl__max) {
    let n_scl = Math.min(Math.max(n_scl__new, 1), Math.max(1, n_scl__max));
    let n_x__plane = f_n_plane(n_x__screen, o_zoom.n_x_nor__center, o_zoom.n_scl, o_box.n_scl_x);
    let n_y__plane = f_n_plane(n_y__screen, o_zoom.n_y_nor__center, o_zoom.n_scl, o_box.n_scl_y);
    return f_o_zoom_live__clamped({
        n_scl: n_scl,
        n_x_nor__center: (n_x__plane - (n_x__screen - o_box.n_scl_x / 2) / n_scl) / o_box.n_scl_x,
        n_y_nor__center: (n_y__plane - (n_y__screen - o_box.n_scl_y / 2) / n_scl) / o_box.n_scl_y,
    }, o_box, o_rect, n_scl__max);
};

// drag by n_dx, n_dy screen pixels: the image follows the pointer
let f_o_zoom_live__panned = function(o_zoom, n_dx, n_dy, o_box, o_rect, n_scl__max) {
    return f_o_zoom_live__clamped({
        n_scl: o_zoom.n_scl,
        n_x_nor__center: o_zoom.n_x_nor__center - n_dx / (o_box.n_scl_x * o_zoom.n_scl),
        n_y_nor__center: o_zoom.n_y_nor__center - n_dy / (o_box.n_scl_y * o_zoom.n_scl),
    }, o_box, o_rect, n_scl__max);
};

// show the image point n_x_nor__image, n_y_nor__image (0..1) in the window centre
let f_o_zoom_live__centered = function(o_zoom, n_x_nor__image, n_y_nor__image, o_box, o_rect, n_scl__max) {
    return f_o_zoom_live__clamped({
        n_scl: o_zoom.n_scl,
        n_x_nor__center: (o_rect.n_x + n_x_nor__image * o_rect.n_scl_x) / o_box.n_scl_x,
        n_y_nor__center: (o_rect.n_y + n_y_nor__image * o_rect.n_scl_y) / o_box.n_scl_y,
    }, o_box, o_rect, n_scl__max);
};

// the part of the image inside the window, normalized to the image (0..1)
let f_o_rect_nor__visible = function(o_zoom, o_box, o_rect) {
    let f_n_nor = function(n_screen, n_nor__center, n_scl__box, n_pos__image, n_scl__image) {
        let n_plane = f_n_plane(n_screen, n_nor__center, o_zoom.n_scl, n_scl__box);
        return Math.min(Math.max((n_plane - n_pos__image) / n_scl__image, 0), 1);
    };
    let n_x0 = f_n_nor(0, o_zoom.n_x_nor__center, o_box.n_scl_x, o_rect.n_x, o_rect.n_scl_x);
    let n_x1 = f_n_nor(o_box.n_scl_x, o_zoom.n_x_nor__center, o_box.n_scl_x, o_rect.n_x, o_rect.n_scl_x);
    let n_y0 = f_n_nor(0, o_zoom.n_y_nor__center, o_box.n_scl_y, o_rect.n_y, o_rect.n_scl_y);
    let n_y1 = f_n_nor(o_box.n_scl_y, o_zoom.n_y_nor__center, o_box.n_scl_y, o_rect.n_y, o_rect.n_scl_y);
    return { n_x: n_x0, n_y: n_y0, n_scl_x: n_x1 - n_x0, n_scl_y: n_y1 - n_y0 };
};

// the zoomed view in whole camera pixels; null while the whole image is shown
let f_o_roi__zoom_live = function(o_zoom, o_box, n_scl_x__camera, n_scl_y__camera) {
    let o_rect = f_o_rect__zoom_live(o_box, n_scl_x__camera, n_scl_y__camera);
    if (!f_b_zoom_live(o_zoom) || !o_rect) return null;
    let o_nor = f_o_rect_nor__visible(o_zoom, o_box, o_rect);
    let n_x = Math.floor(o_nor.n_x * n_scl_x__camera);
    let n_y = Math.floor(o_nor.n_y * n_scl_y__camera);
    return {
        n_x: n_x,
        n_y: n_y,
        n_scl_x: Math.max(1, Math.min(n_scl_x__camera, Math.ceil((o_nor.n_x + o_nor.n_scl_x) * n_scl_x__camera)) - n_x),
        n_scl_y: Math.max(1, Math.min(n_scl_y__camera, Math.ceil((o_nor.n_y + o_nor.n_scl_y) * n_scl_y__camera)) - n_y),
    };
};

// CSS transform for a layer that fills the box, with transform-origin 0 0
let f_s_transform__zoom_live = function(o_zoom, o_box) {
    if (!f_b_zoom_live(o_zoom)) return '';
    let n_x = o_box.n_scl_x / 2 - o_zoom.n_x_nor__center * o_box.n_scl_x * o_zoom.n_scl;
    let n_y = o_box.n_scl_y / 2 - o_zoom.n_y_nor__center * o_box.n_scl_y * o_zoom.n_scl;
    return 'translate(' + n_x + 'px, ' + n_y + 'px) scale(' + o_zoom.n_scl + ')';
};

// CSS clip-path for the same layer: the zoomed layer is larger than the box and
// must not show beside it, where the top bar and a docked window are
let f_s_clip__zoom_live = function(o_zoom, o_box) {
    if (!f_b_zoom_live(o_zoom)) return '';
    let n_x__min = Math.max(0, f_n_plane(0, o_zoom.n_x_nor__center, o_zoom.n_scl, o_box.n_scl_x));
    let n_y__min = Math.max(0, f_n_plane(0, o_zoom.n_y_nor__center, o_zoom.n_scl, o_box.n_scl_y));
    let n_x__max = Math.min(o_box.n_scl_x, f_n_plane(o_box.n_scl_x, o_zoom.n_x_nor__center, o_zoom.n_scl, o_box.n_scl_x));
    let n_y__max = Math.min(o_box.n_scl_y, f_n_plane(o_box.n_scl_y, o_zoom.n_y_nor__center, o_zoom.n_scl, o_box.n_scl_y));
    return 'inset(' + n_y__min + 'px ' + (o_box.n_scl_x - n_x__max) + 'px ' + (o_box.n_scl_y - n_y__max) + 'px ' + n_x__min + 'px)';
};

// where a box of the unzoomed plane lies once zoomed: for what is drawn on the image without the CSS transform
let f_o_rect__zoomed = function(o_zoom, o_box, o_rect) {
    if (!f_b_zoom_live(o_zoom)) return o_rect;
    return {
        n_x: o_box.n_scl_x / 2 + (o_rect.n_x - o_zoom.n_x_nor__center * o_box.n_scl_x) * o_zoom.n_scl,
        n_y: o_box.n_scl_y / 2 + (o_rect.n_y - o_zoom.n_y_nor__center * o_box.n_scl_y) * o_zoom.n_scl,
        n_scl_x: o_rect.n_scl_x * o_zoom.n_scl,
        n_scl_y: o_rect.n_scl_y * o_zoom.n_scl,
    };
};

export {
    f_o_zoom_live__fit, f_b_zoom_live, f_o_rect__zoom_live, f_n_scl__max, f_o_zoom_live__clamped,
    f_o_zoom_live__at, f_o_zoom_live__panned, f_o_zoom_live__centered,
    f_o_rect_nor__visible, f_o_roi__zoom_live, f_s_transform__zoom_live, f_s_clip__zoom_live, f_o_rect__zoomed,
};
