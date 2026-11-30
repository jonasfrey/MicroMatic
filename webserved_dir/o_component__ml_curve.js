import { f_a_n_tick, f_s_tick, f_s_value, f_n_epoch__at, f_n_nor__epoch, f_o_point__at } from './ml_curve.module.js';

// One chart of a training in the tab Training of the ML Training window: one or
// two values of every finished epoch, as lines over the epochs. The axis of the
// epochs spans the whole training, so the lines grow to the right as it goes on.
// Draft, not in a drawing (user test 2026-11-30: a plot per epoch was asked for,
// to see whether a model overfits).
//
//   LOSS   — training 0.284   — validation 0.310      the values of the epoch shown
//   0.6 ┤ ╲                                           about three lines with round numbers
//   0.4 ┤  ╲___
//   0.2 ┤      ╲____●                                 a dot ends every line
// epoch 1          25          50                     what the numbers below the chart count
//
// The head says the values as text, of the epoch finished last. The cursor on
// the chart, or the arrow keys while it has the keyboard, choose another epoch:
// a line marks it, and the head says its values.
// One chart has one axis: values of another kind (loss, share of found objects)
// get a chart of their own. A colour belongs to what a line is about, in every
// chart: training (slot 1) or validation (slot 2). The two colours are told apart
// with a colour vision deficiency too, on the surface of a window (index.css).
//
// props
//   s_title         what the chart is about, in a word
//   s_tooltip       what its head explains
//   a_o_series      [{ s_name, s_label, n_slot, a_o_point }], a_o_point: [{ n_epoch, n_value }] (ml_curve.module.js).
//                   n_slot 1 | 2: the colour. a series without a point is left out by whoever hands them over.
//   n_epoch__total  how many epochs the training has
//   b_percent       the values are shares from 0 to 1 and are said in percent
//   b_zero          the axis of the values starts at 0

// the drawing in px. the window has a fixed width: the drawing is shown as large as it is, to a pixel.
let N_SCL_X = 280;
let N_SCL_Y = 104;
let O_PAD = { n_left: 34, n_right: 9, n_top: 7, n_bottom: 18 };
// two numbers below the axis that are nearer than this run into each other
let N_PX__LABEL = 22;

let o_component__ml_curve = {
    name: 'component-ml-curve',
    props: {
        s_title: { type: String, required: true },
        s_tooltip: { type: String, default: '' },
        a_o_series: { type: Array, required: true },
        n_epoch__total: { type: Number, required: true },
        b_percent: { type: Boolean, default: false },
        b_zero: { type: Boolean, default: false },
    },
    template: `
        <div class="ml-curve" :data-curve="s_title">
            <div class="ml-curve-head" :data-tooltip="s_tooltip">
                <span class="cockpit-label">{{ s_title }}</span>
                <span class="ml-curve-key" v-for="o_readout in a_o_readout" :key="o_readout.s_name" :data-series="o_readout.s_name">
                    <svg class="ml-curve-swatch" :class="'ml-curve-slot--' + o_readout.n_slot" v-if="a_o_readout.length > 1" viewBox="0 0 12 6" aria-hidden="true"><line x1="1" y1="3" x2="11" y2="3" /></svg>
                    <span class="ml-curve-name" v-if="a_o_readout.length > 1">{{ o_readout.s_label }}</span>
                    <span class="ml-curve-value">{{ o_readout.s_value }}</span>
                </span>
            </div>
            <svg ref="el_plot" class="ml-curve-plot" :viewBox="'0 0 ' + N_SCL_X + ' ' + N_SCL_Y" :width="N_SCL_X" :height="N_SCL_Y" tabindex="0" role="img" data-key-arrow :aria-label="s_label__plot"
                @pointermove="f_on_pointer" @pointerleave="n_epoch__chosen = 0" @blur="n_epoch__chosen = 0"
                @keydown.left.prevent="f_step(-1)" @keydown.right.prevent="f_step(1)" @keydown.escape="n_epoch__chosen = 0">
                <g class="ml-curve-grid">
                    <line v-for="o_tick in a_o_tick__value" :key="o_tick.s_text" :x1="O_PAD.n_left" :x2="N_SCL_X - O_PAD.n_right" :y1="o_tick.n_y" :y2="o_tick.n_y" />
                </g>
                <g class="ml-curve-tick">
                    <text v-for="o_tick in a_o_tick__value" :key="o_tick.s_text" :x="O_PAD.n_left - 6" :y="o_tick.n_y" text-anchor="end" dominant-baseline="central">{{ o_tick.s_text }}</text>
                    <text v-for="o_tick in a_o_tick__epoch" :key="o_tick.n_epoch" :x="o_tick.n_x" :y="N_SCL_Y - 4" text-anchor="middle">{{ o_tick.n_epoch }}</text>
                </g>
                <text class="ml-curve-caption" :x="O_PAD.n_left - 6" :y="N_SCL_Y - 4" text-anchor="end">epoch</text>
                <template v-if="n_epoch__chosen">
                    <line class="ml-curve-crosshair" :x1="n_x__chosen" :x2="n_x__chosen" :y1="O_PAD.n_top" :y2="N_SCL_Y - O_PAD.n_bottom" />
                    <text class="ml-curve-epoch" :x="n_x__chosen" :y="N_SCL_Y - 4" text-anchor="middle">{{ n_epoch__chosen }}</text>
                </template>
                <g v-for="o_line in a_o_line" :key="o_line.s_name" :class="'ml-curve-slot--' + o_line.n_slot" :data-series="o_line.s_name">
                    <path class="ml-curve-line" v-if="o_line.s_path" :d="o_line.s_path" />
                    <circle class="ml-curve-dot" :cx="o_line.o_dot.n_x" :cy="o_line.o_dot.n_y" r="4" />
                </g>
            </svg>
        </div>
    `,
    data: function() {
        return {
            N_SCL_X: N_SCL_X,
            N_SCL_Y: N_SCL_Y,
            O_PAD: O_PAD,
            // the epoch the cursor or the arrow keys chose, 0 for none: the epoch finished last is shown then
            n_epoch__chosen: 0,
        };
    },
    computed: {
        // the epoch finished last that a line has a point for, 0 without one
        n_epoch__last: function() {
            return Math.max(0, ...this.a_o_series.flatMap(function(o_series){ return o_series.a_o_point.map(function(o_point){ return o_point.n_epoch; }); }));
        },
        // the epoch whose values the head says
        n_epoch__shown: function() {
            return this.n_epoch__chosen || this.n_epoch__last;
        },
        // the numbers at the lines of the axis of the values, the lowest first; its first and its last are the ends of the axis
        a_n_tick: function() {
            let a_n_value = this.a_o_series.flatMap(function(o_series){ return o_series.a_o_point.map(function(o_point){ return o_point.n_value; }); });
            if(!a_n_value.length) return [0, 1];
            return f_a_n_tick(Math.min(...a_n_value), Math.max(...a_n_value), 3, this.b_zero);
        },
        a_o_tick__value: function() {
            let o_self = this;
            let n_step = o_self.a_n_tick[1] - o_self.a_n_tick[0];
            return o_self.a_n_tick.map(function(n_tick){ return { s_text: f_s_tick(n_tick, n_step, o_self.b_percent), n_y: o_self.f_n_y(n_tick) }; });
        },
        // the first epoch, the last one and, where there is room, the one in the middle. a number the chosen epoch would run into makes way for it.
        a_o_tick__epoch: function() {
            let o_self = this;
            let n_total = o_self.n_epoch__total;
            let a_n_epoch = [...new Set([1, n_total >= 5 ? Math.round((1 + n_total) / 2) : 1, n_total])];
            return a_n_epoch.map(function(n_epoch){ return { n_epoch, n_x: o_self.f_n_x(n_epoch) }; })
                .filter(function(o_tick){ return !o_self.n_epoch__chosen || Math.abs(o_tick.n_x - o_self.n_x__chosen) >= N_PX__LABEL; });
        },
        n_x__chosen: function() {
            return this.f_n_x(this.n_epoch__chosen);
        },
        // every series as it is drawn: its line through the epochs it has a value for, and a dot. the dot marks the epoch
        // whose values the head says; a line that has no value there keeps it at its end.
        a_o_line: function() {
            let o_self = this;
            return o_self.a_o_series.map(function(o_series){
                let a_o_place = o_series.a_o_point.map(function(o_point){ return { n_x: o_self.f_n_x(o_point.n_epoch), n_y: o_self.f_n_y(o_point.n_value) }; });
                let n_idx__dot = o_series.a_o_point.findIndex(function(o_point){ return o_point.n_epoch === o_self.n_epoch__shown; });
                return {
                    s_name: o_series.s_name,
                    n_slot: o_series.n_slot,
                    // one point alone is a dot, not a line
                    s_path: a_o_place.length > 1 ? a_o_place.map(function(o_place, n_idx){ return (n_idx ? 'L' : 'M') + o_self.f_s_px(o_place.n_x) + ' ' + o_self.f_s_px(o_place.n_y); }).join(' ') : '',
                    o_dot: a_o_place[n_idx__dot === -1 ? a_o_place.length - 1 : n_idx__dot],
                };
            });
        },
        // what the head says of every series: its value in the epoch shown, a dash where it has none
        a_o_readout: function() {
            let o_self = this;
            return o_self.a_o_series.map(function(o_series){
                let o_point = f_o_point__at(o_series.a_o_point, o_self.n_epoch__shown);
                return { s_name: o_series.s_name, s_label: o_series.s_label, n_slot: o_series.n_slot, s_value: o_point ? f_s_value(o_point.n_value, o_self.b_percent) : '—' };
            });
        },
        // the chart in words, for who cannot see it
        s_label__plot: function() {
            return this.s_title + ', epoch ' + this.n_epoch__shown + ' of ' + this.n_epoch__total + ': '
                + this.a_o_readout.map(function(o_readout){ return o_readout.s_label + ' ' + o_readout.s_value; }).join(', ')
                + '. The arrow keys choose another epoch.';
        },
    },
    methods: {
        // where an epoch lies in the drawing, from left to right
        f_n_x: function(n_epoch) {
            return O_PAD.n_left + f_n_nor__epoch(n_epoch, this.n_epoch__total) * (N_SCL_X - O_PAD.n_left - O_PAD.n_right);
        },
        // where a value lies in the drawing: the highest number of the axis at the top
        f_n_y: function(n_value) {
            let n_min = this.a_n_tick[0];
            let n_max = this.a_n_tick[this.a_n_tick.length - 1];
            return O_PAD.n_top + (1 - (n_value - n_min) / (n_max - n_min)) * (N_SCL_Y - O_PAD.n_top - O_PAD.n_bottom);
        },
        f_s_px: function(n_px) {
            return String(Math.round(n_px * 10) / 10);
        },
        // the cursor chooses the epoch it is nearest to, among the finished ones
        f_on_pointer: function(o_evt) {
            let o_rect = this.$refs.el_plot.getBoundingClientRect();
            if(!this.n_epoch__last || o_rect.width <= 0) return;
            let n_x = (o_evt.clientX - o_rect.left) / o_rect.width * N_SCL_X;
            let n_nor = (n_x - O_PAD.n_left) / (N_SCL_X - O_PAD.n_left - O_PAD.n_right);
            this.n_epoch__chosen = Math.min(f_n_epoch__at(n_nor, this.n_epoch__total), this.n_epoch__last);
        },
        // the arrow keys: one epoch back or on
        f_step: function(n_step) {
            if(!this.n_epoch__last) return;
            this.n_epoch__chosen = Math.min(Math.max(this.n_epoch__shown + n_step, 1), this.n_epoch__last);
        },
    },
};

export { o_component__ml_curve };
