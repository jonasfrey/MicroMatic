import assert from 'node:assert/strict';
import { f_o_page_registry } from '../page_running.module.js';

// readyState 1: the connection is open
let f_o_socket = () => ({ readyState: 1 });

Deno.test('one page at a time: the first page that asks runs, a page that loads next to it does not', () => {
    let o_registry = f_o_page_registry();
    let o_socket__first = f_o_socket();
    let o_socket__second = f_o_socket();
    assert.equal(o_registry.f_b_running(o_socket__first, 'asking'), true);
    assert.equal(o_registry.f_b_running(o_socket__second, 'asking'), false);
    // asking again changes nothing, for neither of them
    assert.equal(o_registry.f_b_running(o_socket__second, 'asking'), false);
    assert.equal(o_registry.f_b_running(o_socket__first, 'asking'), true);
    // the page that runs is gone: the next page that asks runs
    o_registry.f_remove(o_socket__first);
    assert.equal(o_registry.f_b_running(o_socket__second, 'asking'), true);
    assert.equal(o_registry.f_b_running(f_o_socket(), 'asking'), false);
});

Deno.test('one page at a time: a page that runs says so after it lost the connection, and keeps running', () => {
    // the app server was started again: it knows no page. the page that was blocked is the first to come back, and it does not ask.
    let o_registry = f_o_page_registry();
    let o_socket__running = f_o_socket();
    assert.equal(o_registry.f_b_running(o_socket__running, 'running'), true);
    assert.equal(o_registry.f_b_running(f_o_socket(), 'asking'), false);
    // also when a page that has just loaded was quicker: the page that runs holds the camera and the serial port
    let o_registry__other = f_o_page_registry();
    assert.equal(o_registry__other.f_b_running(f_o_socket(), 'asking'), true);
    assert.equal(o_registry__other.f_b_running(o_socket__running, 'running'), true);
});

Deno.test('one page at a time: a connection that is no longer open blocks nobody', () => {
    let o_registry = f_o_page_registry();
    let o_socket__lost = f_o_socket();
    assert.equal(o_registry.f_b_running(o_socket__lost, 'asking'), true);
    // closing, or closed without the server having been told yet
    o_socket__lost.readyState = 3;
    assert.equal(o_registry.f_b_running(f_o_socket(), 'asking'), true);
});
