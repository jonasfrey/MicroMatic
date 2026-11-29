// Focus layers of a capture and the focus groups their images form (webserved_dir/ml_focus_layer.module.js)
import assert from 'node:assert/strict';
import {
    N_CNT__FOCUS_LAYER_MAX,
    N_STEP__FOCUS_LAYER_MAX,
    f_n_cnt__focus_layer,
    f_n_step__focus_layer,
    f_n_idx__focus_layer__center,
    f_a_n_step__focus_layer,
    f_a_a_o_image__capture,
    f_o_place__focus_group,
    f_o_image__of_capture,
} from '../webserved_dir/ml_focus_layer.module.js';

Deno.test('one layer lies where the focus stands; several lie the steps apart, around the focus', () => {
    assert.deepEqual(f_a_n_step__focus_layer(1, 20), [0]);
    assert.deepEqual(f_a_n_step__focus_layer(3, 20), [-20, 0, 20]);
    assert.deepEqual(f_a_n_step__focus_layer(5, 7), [-14, -7, 0, 7, 14]);
    // an even number: the focus as it stands is still one of the layers, one more lies below it
    assert.deepEqual(f_a_n_step__focus_layer(2, 20), [-20, 0]);
    assert.deepEqual(f_a_n_step__focus_layer(4, 10), [-20, -10, 0, 10]);
    for(let n_cnt = 1; n_cnt <= N_CNT__FOCUS_LAYER_MAX; n_cnt++){
        assert.equal(f_a_n_step__focus_layer(n_cnt, 20)[f_n_idx__focus_layer__center(n_cnt)], 0);
    }
});

Deno.test('what is typed into the fields becomes a number that can be used', () => {
    assert.deepEqual(['3', 0, -2, 99, 2.6, '', 'x', null].map(f_n_cnt__focus_layer), [3, 1, 1, N_CNT__FOCUS_LAYER_MAX, 3, 1, 1, 1]);
    assert.deepEqual(['20', 0, 1e9, 12.4, 'x'].map(f_n_step__focus_layer), [20, 1, N_STEP__FOCUS_LAYER_MAX, 12, 20]);
    // an emptied field is no number: it does not count as 0, which would become one step
    assert.deepEqual(['', ' ', null, undefined].map(f_n_step__focus_layer), [20, 20, 20, 20]);
});

// images 1 and 5 on their own, 2 to 4 one focus group, 6 and 7 another
let a_o_image = [
    { n_id: 1, n_o_focus_group_n_id: null },
    { n_id: 2, n_o_focus_group_n_id: 8 },
    { n_id: 3, n_o_focus_group_n_id: 8 },
    { n_id: 4, n_o_focus_group_n_id: 8 },
    { n_id: 5, n_o_focus_group_n_id: null },
    { n_id: 6, n_o_focus_group_n_id: 9 },
    { n_id: 7, n_o_focus_group_n_id: 9 },
];
let f_a_n_id = a_o_image => a_o_image.map(o_image => o_image.n_id);

Deno.test('the images of a focus group are one capture, every other image is a capture of its own', () => {
    assert.deepEqual(f_a_a_o_image__capture(a_o_image).map(f_a_n_id), [[1], [2, 3, 4], [5], [6, 7]]);
    assert.deepEqual(f_a_a_o_image__capture([]), []);
    // an image without the property, as an older data server sends it
    assert.deepEqual(f_a_a_o_image__capture([{ n_id: 1 }, { n_id: 2 }]).map(f_a_n_id), [[1], [2]]);
});

Deno.test('an image knows its place in its focus group', () => {
    assert.deepEqual(f_o_place__focus_group(a_o_image, a_o_image[2]), { n_idx: 1, n_cnt: 3 });
    assert.deepEqual(f_o_place__focus_group(a_o_image, a_o_image[6]), { n_idx: 1, n_cnt: 2 });
    assert.equal(f_o_place__focus_group(a_o_image, a_o_image[0]), null);
    assert.equal(f_o_place__focus_group(a_o_image, null), null);
});

Deno.test('from capture to capture: the other layers are skipped, the image in the middle opens', () => {
    let f_n_id = (n_idx, n_step) => f_o_image__of_capture(a_o_image, a_o_image[n_idx], n_step)?.n_id ?? null;
    // from the single image 1 on to the group 2-4: its middle
    assert.equal(f_n_id(0, 1), 3);
    // from any image of the group on to image 5, back to image 1
    assert.deepEqual([f_n_id(1, 1), f_n_id(2, 1), f_n_id(3, 1)], [5, 5, 5]);
    assert.deepEqual([f_n_id(1, -1), f_n_id(3, -1)], [1, 1]);
    // of two layers the one where the focus stood: the second
    assert.equal(f_n_id(4, 1), 7);
    // the ends of the dataset
    assert.equal(f_n_id(0, -1), null);
    assert.equal(f_n_id(6, 1), null);
    assert.equal(f_o_image__of_capture(a_o_image, null, 1), null);
});
