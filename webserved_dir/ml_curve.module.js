// The curves of a training (o_component__ml_curve.js): the parts that need no page around them.
// A curve is a list of points { n_epoch, n_value }, one per finished epoch.

// the points of one value of the epochs of a training job, without the epochs that do not report it
// a_o_epoch: a_o_epoch of the job, as the data server keeps it. s_name: 'n_loss' | 'n_loss__validation' | 'n_validation'
let f_a_o_point = function(a_o_epoch, s_name){
    return (a_o_epoch || [])
        .filter(function(o_epoch){ return typeof o_epoch[s_name] === 'number' && Number.isFinite(o_epoch[s_name]); })
        .map(function(o_epoch){ return { n_epoch: o_epoch.n_epoch, n_value: o_epoch[s_name] }; });
};

// a step for the lines of an axis that reads easily: 1, 2 or 5 times a power of ten, at least n_span / n_cnt
let f_n_step__nice = function(n_span, n_cnt){
    let n_step = n_span / n_cnt;
    let n_power = Math.pow(10, Math.floor(Math.log10(n_step)));
    let n_nor = n_step / n_power;
    return (n_nor <= 1 ? 1 : (n_nor <= 2 ? 2 : (n_nor <= 5 ? 5 : 10))) * n_power;
};

// the values at which an axis from n_min to n_max gets a line: round numbers, the first at or below n_min,
// the last at or above n_max, about n_cnt steps apart. they are the ends of the axis as well.
// b_zero: the axis starts at 0 whatever the smallest value is
let f_a_n_tick = function(n_min, n_max, n_cnt, b_zero){
    if(b_zero) n_min = Math.min(n_min, 0);
    // all values the same: an axis around them
    if(n_max - n_min < 1e-12){
        let n_pad = Math.abs(n_max) > 1e-12 ? Math.abs(n_max) * 0.1 : 1;
        n_max += n_pad;
        if(!b_zero || n_min < 0) n_min -= n_pad;
    }
    let n_step = f_n_step__nice(n_max - n_min, n_cnt);
    let n_idx__start = Math.floor(n_min / n_step + 1e-9);
    let n_idx__end = Math.ceil(n_max / n_step - 1e-9);
    let a_n_tick = [];
    // from whole numbers of steps, so that 0.1 + 0.2 does not show
    for(let n_idx = n_idx__start; n_idx <= n_idx__end; n_idx++) a_n_tick.push(Number((n_idx * n_step).toPrecision(12)));
    return a_n_tick;
};

// a number at an axis: as short as it can be told apart from its neighbours (n_step apart)
let f_s_tick = function(n_tick, n_step, b_percent){
    if(b_percent){
        n_tick *= 100;
        n_step *= 100;
    }
    let n_cnt__decimal = Math.min(Math.max(-Math.floor(Math.log10(n_step) + 1e-9), 0), 6);
    return n_tick.toFixed(n_cnt__decimal) + (b_percent ? '%' : '');
};

// a value as the read-out of a curve says it: a loss to three places, a share as percent to one
let f_s_value = function(n_value, b_percent){
    return b_percent ? (n_value * 100).toFixed(1) + '%' : n_value.toFixed(3);
};

// the epoch of a training with n_epoch__total epochs that lies nearest to a place of the axis, n_nor from 0 (epoch 1) to 1 (the last one)
let f_n_epoch__at = function(n_nor, n_epoch__total){
    if(n_epoch__total <= 1) return 1;
    return Math.min(Math.max(Math.round(1 + n_nor * (n_epoch__total - 1)), 1), n_epoch__total);
};

// where an epoch lies on the axis, 0 (epoch 1) to 1 (the last one). a training of one epoch has it in the middle.
let f_n_nor__epoch = function(n_epoch, n_epoch__total){
    return n_epoch__total <= 1 ? 0.5 : (n_epoch - 1) / (n_epoch__total - 1);
};

// the point of a curve at an epoch, null where the curve has none
let f_o_point__at = function(a_o_point, n_epoch){
    return a_o_point.find(function(o_point){ return o_point.n_epoch === n_epoch; }) || null;
};

export {
    f_a_o_point,
    f_n_step__nice,
    f_a_n_tick,
    f_s_tick,
    f_s_value,
    f_n_epoch__at,
    f_n_nor__epoch,
    f_o_point__at,
};
