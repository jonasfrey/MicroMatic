import assert from 'node:assert/strict';
import { f_o_action_system, f_o_keymap__migrated, O_S_KEY__ARROW__JOG, f_b_key_arrow__claimed } from '../webserved_dir/actions.module.js';
let f_fixture = () => {
    let a = [], o = f_o_action_system(e => { throw e; });
    o.f_register({ id: 'image.capture', name: 'Capture Image', bindings: [{ source: 'keyboard', keys: ['Ctrl', 'Shift', 'I'] }], invoke: (v, phase) => a.push([v, phase]) });
    return { o, a };
};
Deno.test('chords require simultaneous keys and ignore operating-system repeat', () => {
    let { o, a } = f_fixture();
    for(let s of ['Ctrl', 'Shift', 'I']) o.f_tick(new Set([s]), null, 0);
    assert.equal(a.length, 0);
    o.f_tick(new Set(['Ctrl', 'Shift', 'I']), null, 1);
    o.f_tick(new Set(['Ctrl', 'Shift', 'I']), null, 100);
    assert.deepEqual(a, [[1, 'press']]);
    o.f_tick(new Set(['Ctrl', 'I']), null, 101);
    assert.deepEqual(a.at(-1), [0, 'release']);
});
Deno.test('auto-repeat waits 500 ms then repeats every 100 ms and stops on release', () => {
    let { o, a } = f_fixture();
    o.f_set('image.capture', { ...o.f_config('image.capture'), repeat: 'auto-repeat' });
    let k = new Set(['Ctrl', 'Shift', 'I']);
    for(let t of [0, 499]) o.f_tick(k, null, t);
    assert.equal(a.length, 0);
    for(let t of [500, 550, 600, 700]) o.f_tick(k, null, t);
    assert.deepEqual(a, [[1, 'repeat'], [1, 'repeat'], [1, 'repeat']]);
    o.f_tick(new Set(), null, 701); o.f_tick(new Set(), null, 900);
    assert.equal(a.length, 4);
});
Deno.test('conflicts cancel atomically or override only overlapping bindings', () => {
    let { o } = f_fixture();
    o.f_register({ id: 'other', invoke() {}, bindings: [{ source: 'keyboard', keys: ['X'] }] });
    let c = { ...o.f_config('other'), bindings: [{ source: 'keyboard', keys: ['I', 'Shift', 'Control'] }] };
    assert.equal(o.f_set('other', c).length, 1);
    assert.equal(o.f_config('other').bindings[0].keys[0], 'X');
    o.f_set('other', c, true);
    assert.deepEqual(o.f_config('image.capture').bindings, []);
    let saved = o.f_export(); o.f_import(JSON.parse(JSON.stringify(saved))); assert.deepEqual(o.f_export(), saved);
    assert.throws(() => o.f_import({ version: 1, actions: { other: { ...c, interval: 0 } } }));
    assert.deepEqual(o.f_export(), saved);
});
Deno.test('analog throttle and digital capture work simultaneously, normalize and release', () => {
    let { o, a } = f_fixture(), v = [];
    o.f_set('image.capture', { ...o.f_config('image.capture'), bindings: [{ source: 'button', index: 0 }] });
    o.f_register({ id: 'throttle', type: 'analog', bindings: [{ source: 'button', index: 7 }], invoke: n => v.push(n) });
    let pad = { buttons: Array.from({ length: 8 }, () => ({ value: 0 })) };
    pad.buttons[7].value = 0.7; o.f_tick(new Set(), pad, 0);
    pad.buttons[0].value = 1; o.f_tick(new Set(), pad, 1);
    assert.deepEqual(v, [0.7]); assert.deepEqual(a, [[1, 'press']]);
    pad.buttons[7].value = 5; o.f_tick(new Set(), pad, 2); assert.equal(v.at(-1), 1);
    o.f_tick(new Set(), null, 3); assert.equal(v.at(-1), 0);
});
Deno.test('axis deadzone, curve, sensitivity and threshold are configurable', () => {
    let { o, a } = f_fixture();
    o.f_set('image.capture', { ...o.f_config('image.capture'), bindings: [{ source: 'axis', index: 0, direction: -1 }], threshold: 0.7 });
    for(let v of [0.9, -0.1, -0.6]) o.f_tick(new Set(), { axes: [v] }, 0);
    assert.equal(a.length, 0);
    o.f_tick(new Set(), { axes: [-0.8] }, 1); assert.equal(a.length, 1);
    let n; o.f_register({ id: 'axis', type: 'analog', bindings: [{ source: 'axis', index: 1 }], invoke: v => n = v });
    o.f_set('axis', { ...o.f_config('axis'), curve: 2, sensitivity: 2 });
    o.f_tick(new Set(), { axes: [0, -0.5] }, 2); assert.equal(n, -0.5);
});
Deno.test('future contexts isolate bindings and leaving a context releases input', () => {
    let { o } = f_fixture(), a = [];
    o.f_register({ id: 'local', context: 'editor', bindings: [{ source: 'keyboard', keys: ['X'] }], invoke: v => a.push(v) });
    o.f_tick(new Set(['X']), null, 0); assert.deepEqual(a, []);
    o.f_context(['editor']); o.f_tick(new Set(['X']), null, 1); assert.deepEqual(a, [1]);
    o.f_context([]); assert.deepEqual(a, [1, 0]);
});
Deno.test('release from inside an action cancels the remaining input tick', () => {
    let o = f_o_action_system(), n = 0;
    o.f_register({ id: 'search', bindings: [{ source: 'keyboard', keys: ['F3'] }], invoke: (_, phase) => { if(phase !== 'release') o.f_release(); } });
    o.f_register({ id: 'move', type: 'analog', bindings: [{ source: 'axis', index: 0 }], invoke: () => n++ });
    o.f_tick(new Set(['F3']), { axes: [1] }, 0); assert.equal(n, 0);
});

Deno.test('whole-axis bindings conflict with directional bindings', () => {
    let { o } = f_fixture();
    o.f_register({ id: 'move', type: 'analog', bindings: [{ source: 'axis', index: 0 }], invoke() {} });
    const c = { ...o.f_config('image.capture'), bindings: [{ source: 'axis', index: 0, direction: 1 }] };
    assert.equal(o.f_set('image.capture', c).length, 1);
    o.f_set('image.capture', c, true);
    assert.deepEqual(o.f_config('move').bindings, []);
});
Deno.test('zero-delay auto-repeat waits an interval after its initial invocation', () => {
    let { o, a } = f_fixture();
    o.f_set('image.capture', { ...o.f_config('image.capture'), repeat: 'auto-repeat', delay: 0 });
    for(let t of [0, 16, 99]) o.f_tick(new Set(['Ctrl', 'Shift', 'I']), null, t);
    assert.equal(a.length, 1);
    o.f_tick(new Set(['Ctrl', 'Shift', 'I']), null, 100); assert.equal(a.length, 2);
});

Deno.test('search default migration preserves customized and conflicting shortcuts', () => {
    const old = { version: 1, actions: { 'actions.search': { bindings: [{ source: 'keyboard', keys: ['Ctrl', 'Shift', 'P'] }, { source: 'keyboard', keys: ['F3'] }] } } };
    const migrated = f_o_keymap__migrated(old);
    assert.deepEqual(migrated.actions['actions.search'].bindings.map(b => b.keys), [['Ctrl', 'Shift', 'P'], ['Ctrl', 'F'], ['F3']]);
    assert.deepEqual(old.actions['actions.search'].bindings[0].keys, ['Ctrl', 'Shift', 'P']);
    assert.deepEqual(f_o_keymap__migrated(migrated), migrated);
    // what is left as it was still becomes a keymap of version 2
    old.actions.custom = { bindings: [{ source: 'keyboard', keys: ['Ctrl', 'F'] }] };
    assert.deepEqual(f_o_keymap__migrated(old), { ...old, version: 2 });
    delete old.actions.custom;
    old.actions['actions.search'].bindings = [];
    assert.deepEqual(f_o_keymap__migrated(old), { ...old, version: 2 });
});

Deno.test('migration drops removed manual stitch actions from saved profiles', () => {
    const profile = { version: 1, actions: { 'stitch.capture': { bindings: [] }, 'stitch.run': { bindings: [{ source: 'keyboard', keys: ['R'] }] } } };
    assert.deepEqual(f_o_keymap__migrated(profile).actions, {});
});

Deno.test('Ctrl+F profiles gain Ctrl+Shift+P unless another action owns it', () => {
    const profile = { version: 1, actions: { 'actions.search': { bindings: [{ source: 'keyboard', keys: ['Ctrl', 'F'] }, { source: 'keyboard', keys: ['F3'] }] } } };
    assert.equal(f_o_keymap__migrated(profile).actions['actions.search'].bindings.length, 3);
    profile.actions.custom = { bindings: [{ source: 'keyboard', keys: ['Ctrl', 'Shift', 'P'] }] };
    assert.deepEqual(f_o_keymap__migrated(profile), { ...profile, version: 2 });
});

// the jog actions as o_component__jog.js registers them: a letter each, X and Y with their arrow key as well
let f_o_fixture__jog = () => {
    let a = [], o = f_o_action_system(e => { throw e; });
    for(let s_key of ['w', 'a', 's', 'd', 'q', 'e']) o.f_register({
        id: 'motion.key.' + s_key, repeat: 'none', invoke: (v, phase) => a.push(s_key + ' ' + phase),
        bindings: [s_key, O_S_KEY__ARROW__JOG[s_key]].filter(Boolean).map(s => ({ source: 'keyboard', keys: [s] })),
    });
    return { o, a };
};

Deno.test('the arrow keys jog X and Y like W A S D; the third motor has Q and E only', () => {
    let { o, a } = f_o_fixture__jog();
    assert.deepEqual(['w', 'a', 's', 'd', 'q', 'e'].map(s => o.f_config('motion.key.' + s).bindings.map(b => b.keys.join('+'))),
        [['W', 'ArrowUp'], ['A', 'ArrowLeft'], ['S', 'ArrowDown'], ['D', 'ArrowRight'], ['Q'], ['E']]);
    o.f_tick(new Set(['ArrowLeft']), null, 0);
    o.f_tick(new Set(['ArrowLeft', 'ArrowUp']), null, 1);
    assert.deepEqual(a.splice(0), ['a press', 'w press']);
    o.f_tick(new Set(['ArrowUp']), null, 2);
    o.f_tick(new Set(), null, 3);
    assert.deepEqual(a.splice(0), ['a release', 'w release']);
    // letter and arrow of one direction are one action: it runs until both are up
    o.f_tick(new Set(['D']), null, 4);
    o.f_tick(new Set(['D', 'ArrowRight']), null, 5);
    o.f_tick(new Set(['ArrowRight']), null, 6);
    assert.deepEqual(a.splice(0), ['d press']);
    o.f_tick(new Set(), null, 7);
    assert.deepEqual(a.splice(0), ['d release']);
    // a keymap that is exported is of version 2 and comes back as it was
    let o_keymap = o.f_export();
    assert.equal(o_keymap.version, 2);
    o.f_import(JSON.parse(JSON.stringify(o_keymap)));
    assert.deepEqual(o.f_export(), o_keymap);
    assert.throws(() => o.f_import({ version: 3, actions: {} }), /version 1 or 2/);
});

Deno.test('a keymap stored before the arrow keys gains them where a jog key is untouched and the arrow is free', () => {
    let f_o_binding__key = s => ({ source: 'keyboard', keys: [s] });
    let f_o_keymap = () => ({ version: 1, actions: Object.fromEntries(['w', 'a', 's', 'd', 'q', 'e'].map(s => ['motion.key.' + s, { bindings: [f_o_binding__key(s.toUpperCase())] }])) });
    let f_a_a_s_key = o => ['w', 'a', 's', 'd', 'q', 'e'].map(s => o.actions['motion.key.' + s].bindings.map(b => b.keys.join('+')));
    let o_keymap = f_o_keymap();
    let o_migrated = f_o_keymap__migrated(o_keymap);
    assert.equal(o_migrated.version, 2);
    assert.deepEqual(f_a_a_s_key(o_migrated), [['W', 'ArrowUp'], ['A', 'ArrowLeft'], ['S', 'ArrowDown'], ['D', 'ArrowRight'], ['Q'], ['E']]);
    // the keymap that was handed over is not touched
    assert.deepEqual(o_keymap, f_o_keymap());
    // a jog key that was changed stays as it is, and an arrow key another action owns stays with it
    o_keymap.actions['motion.key.w'].bindings = [f_o_binding__key('I')];
    o_keymap.actions['motion.key.a'].bindings = [];
    o_keymap.actions.custom = { bindings: [f_o_binding__key('ArrowDown')] };
    assert.deepEqual(f_a_a_s_key(f_o_keymap__migrated(o_keymap)), [['I'], [], ['S'], ['D', 'ArrowRight'], ['Q'], ['E']]);
    // version 2 is from after the arrow keys: whoever took one away there keeps it away
    o_migrated.actions['motion.key.w'].bindings.pop();
    assert.deepEqual(f_o_keymap__migrated(o_migrated), o_migrated);
    // a keymap as the application stored it before: loaded as it is the arrow keys are gone, migrated they are there
    let { o } = f_o_fixture__jog();
    let o_keymap__stored = { ...o.f_export(), version: 1 };
    for(let s_key of ['w', 'a', 's', 'd']) o_keymap__stored.actions['motion.key.' + s_key].bindings.pop();
    o.f_import(o_keymap__stored);
    assert.deepEqual(o.f_config('motion.key.s').bindings.map(b => b.keys), [['S']]);
    o.f_import(f_o_keymap__migrated(o_keymap__stored));
    assert.deepEqual(o.f_config('motion.key.s').bindings.map(b => b.keys), [['S'], ['ArrowDown']]);
});

Deno.test('an arrow key belongs to the element that uses it, not to a jog action', () => {
    // what the test needs of an element: closest() finds the element that claims the arrow keys, and the document can be asked
    let f_o_evt = (s_key, b_inside, b_page) => ({ key: s_key, target: {
        closest: s_selector => (s_selector === '[data-key-arrow]' && b_inside ? {} : null),
        ownerDocument: { querySelector: s_selector => (s_selector === '[data-key-arrow="page"]' && b_page ? {} : null) },
    } });
    assert.equal(f_b_key_arrow__claimed(f_o_evt('ArrowUp', false, false)), false);
    // on the handle that orders the classes, or in a strip of tabs
    assert.equal(f_b_key_arrow__claimed(f_o_evt('ArrowUp', true, false)), true);
    // while a list is open, wherever the key is pressed
    assert.equal(f_b_key_arrow__claimed(f_o_evt('ArrowLeft', false, true)), true);
    // only the arrow keys: a letter jogs there as everywhere
    assert.equal(f_b_key_arrow__claimed(f_o_evt('w', true, true)), false);
    // an event without an element, as an action invoked from the search
    assert.equal(f_b_key_arrow__claimed({ key: 'ArrowUp' }), false);
});
