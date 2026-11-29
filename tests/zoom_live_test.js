import assert from 'node:assert/strict';
import {
    f_o_zoom_live__fit, f_b_zoom_live, f_n_scl__max, f_o_zoom_live__clamped,
    f_o_zoom_live__at, f_o_zoom_live__panned, f_o_zoom_live__centered,
    f_o_rect_nor__visible, f_o_roi__zoom_live, f_s_transform__zoom_live, f_s_clip__zoom_live, f_o_rect__zoomed,
} from '../webserved_dir/zoom_live.module.js';

// a 1600 x 1200 camera in a 1000 x 500 window: shown 666.7 x 500, centred
let o_box = { n_scl_x: 1000, n_scl_y: 500 };
let n_scl_x__image = 500 * 1600 / 1200;
let o_rect = { n_x: (1000 - n_scl_x__image) / 2, n_y: 0, n_scl_x: n_scl_x__image, n_scl_y: 500 };
let n_scl__max = f_n_scl__max(o_rect, 1600);

let f_near = (n_a, n_b, s) => assert.ok(Math.abs(n_a - n_b) < 1e-6, s + ': ' + n_a + ' != ' + n_b);
// screen position of an unzoomed window point, the same mapping the CSS transform makes
let f_n_screen = (n_plane, n_nor__center, n_scl, n_scl__box) => n_scl__box / 2 + (n_plane - n_nor__center * n_scl__box) * n_scl;

Deno.test('zoom live: whole image is the identity, no transform', () => {
    let o_zoom = f_o_zoom_live__fit();
    assert.equal(f_b_zoom_live(o_zoom), false);
    assert.equal(f_s_transform__zoom_live(o_zoom, o_box), '');
    assert.deepEqual(f_o_rect_nor__visible(o_zoom, o_box, o_rect), { n_x: 0, n_y: 0, n_scl_x: 1, n_scl_y: 1 });
    // zooming out below 1 or almost to 1 snaps back
    assert.deepEqual(f_o_zoom_live__at(o_zoom, 0.5, 100, 100, o_box, o_rect, n_scl__max), f_o_zoom_live__fit());
    assert.deepEqual(f_o_zoom_live__clamped({ n_scl: 1.005, n_x_nor__center: 0.1, n_y_nor__center: 0.9 }, o_box, o_rect, n_scl__max), f_o_zoom_live__fit());
});

Deno.test('zoom live: the point under the cursor stays under the cursor', () => {
    let o_zoom = f_o_zoom_live__at(f_o_zoom_live__fit(), 3, 600, 200, o_box, o_rect, n_scl__max);
    assert.equal(o_zoom.n_scl, 3);
    f_near(f_n_screen(600, o_zoom.n_x_nor__center, 3, o_box.n_scl_x), 600, 'x');
    f_near(f_n_screen(200, o_zoom.n_y_nor__center, 3, o_box.n_scl_y), 200, 'y');
    // a second step keeps the same image point there
    let n_x__plane = o_zoom.n_x_nor__center * 1000 + (650 - 500) / 3;
    let o_zoom__more = f_o_zoom_live__at(o_zoom, 6, 650, 250, o_box, o_rect, n_scl__max);
    f_near(f_n_screen(n_x__plane, o_zoom__more.n_x_nor__center, 6, o_box.n_scl_x), 650, 'x after a second step');
    // the CSS transform maps the same way: translate + scale with origin 0 0
    let a_n = f_s_transform__zoom_live(o_zoom, o_box).match(/-?\d+(\.\d+)?(e-?\d+)?/g).map(Number);
    f_near(a_n[0] + 600 * a_n[2], 600, 'transform x');
    f_near(a_n[1] + 200 * a_n[2], 200, 'transform y');
});

Deno.test('zoom live: the image keeps covering the window, no black border while zoomed', () => {
    // zoom at the very left edge of the black bar: the image edge is pulled to the window edge
    let o_zoom = f_o_zoom_live__at(f_o_zoom_live__fit(), 2, 0, 250, o_box, o_rect, n_scl__max);
    f_near(f_n_screen(o_rect.n_x, o_zoom.n_x_nor__center, 2, 1000), 0, 'left image edge on the window edge');
    // 2x: 1333 px wide image > 1000 px window -> covered; height 1000 > 500 -> covered
    let o_nor = f_o_rect_nor__visible(o_zoom, o_box, o_rect);
    f_near(o_nor.n_x, 0, 'starts at the left image edge');
    f_near(o_nor.n_scl_x, 1000 / (n_scl_x__image * 2), 'visible width');
    f_near(o_nor.n_scl_y, 0.5, 'visible height');
    // 1.2x: the image (800 px) is still narrower than the window -> centred horizontally
    let o_zoom__small = f_o_zoom_live__at(f_o_zoom_live__fit(), 1.2, 0, 0, o_box, o_rect, n_scl__max);
    f_near(o_zoom__small.n_x_nor__center, 0.5, 'centred while narrower than the window');
    // panning far past the edge stops at the edge
    let o_zoom__panned = f_o_zoom_live__panned(o_zoom, -100000, -100000, o_box, o_rect, n_scl__max);
    f_near(f_n_screen(o_rect.n_x + o_rect.n_scl_x, o_zoom__panned.n_x_nor__center, 2, 1000), 1000, 'right image edge on the window edge');
    f_near(f_n_screen(500, o_zoom__panned.n_y_nor__center, 2, 500), 500, 'bottom image edge on the window edge');
});

Deno.test('zoom live: drag pans 1:1 with the pointer, overview centres a point', () => {
    let o_zoom = f_o_zoom_live__centered({ n_scl: 4 }, 0.5, 0.5, o_box, o_rect, n_scl__max);
    f_near(o_zoom.n_x_nor__center, 0.5, 'image centre');
    let o_zoom__panned = f_o_zoom_live__panned(o_zoom, 40, -30, o_box, o_rect, n_scl__max);
    // the image point that was at (500, 250) is now at (540, 220)
    f_near(f_n_screen(500, o_zoom__panned.n_x_nor__center, 4, 1000), 540, 'x follows the pointer');
    f_near(f_n_screen(250, o_zoom__panned.n_y_nor__center, 4, 500), 220, 'y follows the pointer');
    // centring on an image corner stays inside the image
    let o_nor = f_o_rect_nor__visible(f_o_zoom_live__centered(o_zoom, 1, 1, o_box, o_rect, n_scl__max), o_box, o_rect);
    f_near(o_nor.n_x + o_nor.n_scl_x, 1, 'right edge');
    f_near(o_nor.n_y + o_nor.n_scl_y, 1, 'bottom edge');
});

Deno.test('zoom live: strongest zoom shows one camera pixel as 16 screen pixels', () => {
    // 1600 camera px on 666.7 screen px -> 0.4167 screen px per camera px -> 38.4x
    f_near(n_scl__max, 16 * 1600 / n_scl_x__image, 'limit');
    assert.equal(f_o_zoom_live__at(f_o_zoom_live__fit(), 1000, 500, 250, o_box, o_rect, n_scl__max).n_scl, n_scl__max);
    // a 4000 px camera shown 1000 px wide
    assert.equal(f_n_scl__max({ n_x: 0, n_y: 0, n_scl_x: 1000, n_scl_y: 500 }, 4000), 64);
    assert.equal(f_n_scl__max(null, 1600), 1);
});

Deno.test('zoom live: recording crop is the zoomed view in whole camera pixels', () => {
    assert.equal(f_o_roi__zoom_live(f_o_zoom_live__fit(), o_box, 1600, 1200), null);
    // 4x on the image centre
    let o_zoom = f_o_zoom_live__centered({ n_scl: 4 }, 0.5, 0.5, o_box, o_rect, n_scl__max);
    let o_roi = f_o_roi__zoom_live(o_zoom, o_box, 1600, 1200);
    // window 1000 x 500 at 4x shows 250 x 125 unzoomed px = 600 x 300 camera px (2.4 camera px per window px)
    assert.deepEqual(o_roi, { n_x: 500, n_y: 450, n_scl_x: 600, n_scl_y: 300 });
    // at an image corner the crop stays inside the frame
    let o_roi__corner = f_o_roi__zoom_live(f_o_zoom_live__centered(o_zoom, 1, 1, o_box, o_rect, n_scl__max), o_box, 1600, 1200);
    assert.equal(o_roi__corner.n_x + o_roi__corner.n_scl_x, 1600);
    assert.equal(o_roi__corner.n_y + o_roi__corner.n_scl_y, 1200);
    assert.equal(f_o_roi__zoom_live(o_zoom, o_box, 0, 0), null);
});

Deno.test('zoom live: a box drawn on the image lies where the transform shows the image', () => {
    assert.equal(f_o_rect__zoomed(f_o_zoom_live__fit(), o_box, o_rect), o_rect);
    let o_zoom = f_o_zoom_live__at(f_o_zoom_live__fit(), 3, 600, 200, o_box, o_rect, n_scl__max);
    let o_rect__zoomed = f_o_rect__zoomed(o_zoom, o_box, o_rect);
    let a_n = f_s_transform__zoom_live(o_zoom, o_box).match(/-?\d+(\.\d+)?(e-?\d+)?/g).map(Number);
    f_near(o_rect__zoomed.n_x, a_n[0] + o_rect.n_x * a_n[2], 'left');
    f_near(o_rect__zoomed.n_y, a_n[1] + o_rect.n_y * a_n[2], 'top');
    f_near(o_rect__zoomed.n_scl_x, o_rect.n_scl_x * 3, 'width');
    f_near(o_rect__zoomed.n_scl_y, o_rect.n_scl_y * 3, 'height');
    // the image point under the cursor is the same before and after
    f_near(o_rect__zoomed.n_x + (600 - o_rect.n_x) / o_rect.n_scl_x * o_rect__zoomed.n_scl_x, 600, 'point under the cursor');
});

Deno.test('zoom live: the zoomed layer is cut off at its box', () => {
    assert.equal(f_s_clip__zoom_live(f_o_zoom_live__fit(), o_box), '');
    let o_zoom = f_o_zoom_live__at(f_o_zoom_live__fit(), 4, 700, 100, o_box, o_rect, n_scl__max);
    // inset(top right bottom left) in pixels of the layer before the transform
    let [n_top, n_right, n_bottom, n_left] = f_s_clip__zoom_live(o_zoom, o_box).match(/-?\d+(\.\d+)?(e-?\d+)?/g).map(Number);
    let a_n = f_s_transform__zoom_live(o_zoom, o_box).match(/-?\d+(\.\d+)?(e-?\d+)?/g).map(Number);
    // what is left of the layer covers the box exactly once the transform is applied
    f_near(a_n[0] + n_left * a_n[2], 0, 'left edge of the box');
    f_near(a_n[1] + n_top * a_n[2], 0, 'top edge of the box');
    f_near(a_n[0] + (o_box.n_scl_x - n_right) * a_n[2], o_box.n_scl_x, 'right edge of the box');
    f_near(a_n[1] + (o_box.n_scl_y - n_bottom) * a_n[2], o_box.n_scl_y, 'bottom edge of the box');
});
