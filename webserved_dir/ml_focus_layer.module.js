// Focus layers: "capture" takes one image at each of them, on one field of
// view. The layers lie a number of motor steps apart. One of them is where the
// focus stands when "capture" is pressed: its image is the one that is shown
// for annotation. With an even number of layers one more lies below it than
// above it.
// The images of one such capture form a focus group on the data server.
// No DOM and no Vue in here, so it can be tested on its own.

let N_CNT__FOCUS_LAYER_MAX = 9;
let N_STEP__FOCUS_LAYER_MAX = 2000;

// what was typed into a field becomes a whole number from n_min to n_max, n_default for what is no number
let f_n_int__clamped = function(v, n_min, n_max, n_default){
    // an emptied field is no number, though Number('') is 0
    let n = v === null || String(v).trim() === '' ? NaN : Math.round(Number(v));
    if(!Number.isFinite(n)) n = n_default;
    return Math.min(Math.max(n, n_min), n_max);
};

let f_n_cnt__focus_layer = function(v){
    return f_n_int__clamped(v, 1, N_CNT__FOCUS_LAYER_MAX, 1);
};

let f_n_step__focus_layer = function(v){
    return f_n_int__clamped(v, 1, N_STEP__FOCUS_LAYER_MAX, 20);
};

// the layer that lies where the focus stands
let f_n_idx__focus_layer__center = function(n_cnt){
    return Math.floor(n_cnt / 2);
};

// where each layer lies, in motor steps relative to where the focus stands
let f_a_n_step__focus_layer = function(n_cnt, n_step){
    let n_idx__center = f_n_idx__focus_layer__center(n_cnt);
    // "|| 0": the layer at the focus is 0, not -0
    return Array.from({ length: n_cnt }, function(_v, n_idx){ return (n_idx - n_idx__center) * n_step || 0; });
};

// the images of a dataset as captures, in the order they were taken: [[o_image, ...], ...].
// the images of one focus group are one capture, every other image is a capture of its own.
let f_a_a_o_image__capture = function(a_o_image){
    let a_a_o_image = [];
    let o_a_o_image__by_group = {};
    for(let o_image of a_o_image){
        let n_id__group = o_image.n_o_focus_group_n_id;
        if(n_id__group && o_a_o_image__by_group[n_id__group]){
            o_a_o_image__by_group[n_id__group].push(o_image);
            continue;
        }
        let a_o_image__capture = [o_image];
        if(n_id__group) o_a_o_image__by_group[n_id__group] = a_o_image__capture;
        a_a_o_image.push(a_o_image__capture);
    }
    return a_a_o_image;
};

// { n_idx, n_cnt }: the place of an image among the images of its focus group, null for an image without one
let f_o_place__focus_group = function(a_o_image, o_image){
    if(!o_image || !o_image.n_o_focus_group_n_id) return null;
    let a_o_image__group = a_o_image.filter(function(o){ return o.n_o_focus_group_n_id === o_image.n_o_focus_group_n_id; });
    let n_idx = a_o_image__group.findIndex(function(o){ return o.n_id === o_image.n_id; });
    return n_idx === -1 ? null : { n_idx, n_cnt: a_o_image__group.length };
};

// the image to show of the capture before (n_step -1) or after (n_step 1) the capture of o_image:
// the one in the middle of its focus group. null at the end of the dataset.
let f_o_image__of_capture = function(a_o_image, o_image, n_step){
    if(!o_image) return null;
    let a_a_o_image = f_a_a_o_image__capture(a_o_image);
    let n_idx = a_a_o_image.findIndex(function(a_o_image__capture){
        return a_o_image__capture.some(function(o){ return o.n_id === o_image.n_id; });
    });
    let a_o_image__capture = n_idx === -1 ? null : a_a_o_image[n_idx + n_step];
    return a_o_image__capture ? a_o_image__capture[f_n_idx__focus_layer__center(a_o_image__capture.length)] : null;
};

export {
    N_CNT__FOCUS_LAYER_MAX,
    N_STEP__FOCUS_LAYER_MAX,
    f_n_cnt__focus_layer,
    f_n_step__focus_layer,
    f_n_idx__focus_layer__center,
    f_a_n_step__focus_layer,
    f_a_a_o_image__capture,
    f_o_place__focus_group,
    f_o_image__of_capture,
};
