// The curves of a training: the points of a value, the axis of the values, the axis of the epochs.
import assert from 'node:assert/strict';
import { f_a_o_point, f_n_step__nice, f_a_n_tick, f_s_tick, f_s_value, f_n_epoch__at, f_n_nor__epoch, f_o_point__at } from '../webserved_dir/ml_curve.module.js';

Deno.test('a curve has a point for every epoch that reports its value', () => {
    let a_o_epoch = [
        { n_epoch: 1, n_loss: 1, n_loss__validation: 0.6, n_validation: 0.5 },
        { n_epoch: 2, n_loss: 0.5, n_loss__validation: null, n_validation: 0.6667 },
        { n_epoch: 3, n_loss: 0.3333, n_loss__validation: 0.6, n_validation: 0 },
    ];
    assert.deepEqual(f_a_o_point(a_o_epoch, 'n_loss'), [{ n_epoch: 1, n_value: 1 }, { n_epoch: 2, n_value: 0.5 }, { n_epoch: 3, n_value: 0.3333 }]);
    // an epoch without the value is left out; a value of 0 is a value
    assert.deepEqual(f_a_o_point(a_o_epoch, 'n_loss__validation').map(o => o.n_epoch), [1, 3]);
    assert.deepEqual(f_a_o_point(a_o_epoch, 'n_validation').map(o => o.n_value), [0.5, 0.6667, 0]);
    // a model that is not validated, a job of a data server that keeps no epochs
    assert.deepEqual(f_a_o_point([{ n_epoch: 1, n_loss: 1, n_loss__validation: null, n_validation: null }], 'n_validation'), []);
    assert.deepEqual(f_a_o_point(undefined, 'n_loss'), []);
    assert.deepEqual(f_o_point__at(f_a_o_point(a_o_epoch, 'n_loss__validation'), 3), { n_epoch: 3, n_value: 0.6 });
    assert.equal(f_o_point__at(f_a_o_point(a_o_epoch, 'n_loss__validation'), 2), null);
});

Deno.test('the lines of the axis of the values lie at round numbers and enclose every value', () => {
    assert.deepEqual([f_n_step__nice(0.67, 3), f_n_step__nice(3, 3), f_n_step__nice(4.2, 3), f_n_step__nice(27, 3), f_n_step__nice(0.02, 3)], [0.5, 1, 2, 10, 0.01]);
    assert.deepEqual(f_a_n_tick(0.3333, 1, 3, false), [0, 0.5, 1]);
    assert.deepEqual(f_a_n_tick(4.75, 5.14, 3, false), [4.6, 4.8, 5, 5.2]);
    // rather a line less than one more: the steps are never smaller than a third of what the values span
    assert.deepEqual(f_a_n_tick(2.1, 8.7, 3, false), [0, 5, 10]);
    assert.deepEqual(f_a_n_tick(2.1, 7.9, 3, false), [2, 4, 6, 8]);
    // a share starts at 0 whatever its smallest value is
    assert.deepEqual(f_a_n_tick(0.5, 0.75, 3, true), [0, 0.5, 1]);
    assert.deepEqual(f_a_n_tick(0.5, 0.75, 3, false), [0.5, 0.6, 0.7, 0.8]);
    assert.deepEqual(f_a_n_tick(0.02, 0.11, 3, true), [0, 0.05, 0.1, 0.15]);
    // one value alone, or always the same one: an axis around it, never one without a height
    for(let [n_value, b_zero] of [[0.5, false], [0.5, true], [0, true], [0, false], [12, false]]){
        let a_n_tick = f_a_n_tick(n_value, n_value, 3, b_zero);
        assert.ok(a_n_tick.length >= 2 && a_n_tick[0] <= n_value && a_n_tick.at(-1) >= n_value && a_n_tick.at(-1) > a_n_tick[0], n_value + ': ' + a_n_tick);
        if(b_zero) assert.equal(a_n_tick[0], 0, n_value + ': ' + a_n_tick);
    }
    // no number shows how a computer counts: 0.1 + 0.2 is 0.3
    assert.deepEqual(f_a_n_tick(0.12, 0.38, 3, false), [0.1, 0.2, 0.3, 0.4]);
});

Deno.test('a number at the axis is as short as it can be told apart from the next one', () => {
    assert.deepEqual([0, 0.5, 1].map(n => f_s_tick(n, 0.5, false)), ['0.0', '0.5', '1.0']);
    assert.deepEqual([4.6, 4.8].map(n => f_s_tick(n, 0.2, false)), ['4.6', '4.8']);
    assert.deepEqual([2, 10].map(n => f_s_tick(n, 2, false)), ['2', '10']);
    assert.deepEqual([0.01, 0.02].map(n => f_s_tick(n, 0.01, false)), ['0.01', '0.02']);
    // a share is said in percent
    assert.deepEqual([0, 0.5, 1].map(n => f_s_tick(n, 0.5, true)), ['0%', '50%', '100%']);
    assert.deepEqual([0, 0.05].map(n => f_s_tick(n, 0.05, true)), ['0%', '5%']);
    assert.deepEqual([0.005, 0.01].map(n => f_s_tick(n, 0.005, true)), ['0.5%', '1.0%']);
    // the value of an epoch, as the head of a chart says it
    assert.deepEqual([f_s_value(0.3333, false), f_s_value(4.75369, false), f_s_value(0.75, true), f_s_value(0.6667, true), f_s_value(0, true)], ['0.333', '4.754', '75.0%', '66.7%', '0.0%']);
});

Deno.test('the axis of the epochs spans the whole training; a place on it finds the nearest epoch', () => {
    assert.deepEqual([1, 25.5, 50].map(n => f_n_nor__epoch(n, 50)), [0, 0.5, 1]);
    assert.deepEqual([1, 2, 3].map(n => f_n_nor__epoch(n, 3)), [0, 0.5, 1]);
    // a training of one epoch has it in the middle
    assert.equal(f_n_nor__epoch(1, 1), 0.5);
    assert.deepEqual([0, 0.24, 0.26, 0.5, 0.99, 1].map(n => f_n_epoch__at(n, 3)), [1, 1, 2, 2, 3, 3]);
    // beside the axis: its first and its last epoch
    assert.deepEqual([-0.4, 1.7].map(n => f_n_epoch__at(n, 50)), [1, 50]);
    assert.deepEqual([0, 0.5, 1].map(n => f_n_epoch__at(n, 1)), [1, 1, 1]);
    // there and back
    for(let n_epoch = 1; n_epoch <= 50; n_epoch++) assert.equal(f_n_epoch__at(f_n_nor__epoch(n_epoch, 50), 50), n_epoch);
});
