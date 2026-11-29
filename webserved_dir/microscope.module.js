import { o_state, f_save_setting__debounced } from './index.js';
import { f_o_toast } from './constructors.module.js';

// Microscope and objective, in the top bar after the drawing
// 2026-11-29-pda_ui_topbar_jonas_frey: the hardware the camera looks through.
// Like the slide they are general settings of the workstation, at hand at all
// times; until 2026-11-29 they were two fields of the window ML Training.
// The lists live in the settings of the local application
// (o_state.o_microscope_config); an objective belongs to one microscope.
// A capture of ML Training stores both names with the image: the data server
// keeps its own microscopes and calibrations under these names (o_ml.module.js).

let f_o_config = function(){
    return o_state.o_microscope_config;
};

let f_save = function(){
    f_save_setting__debounced('o_microscope_config', o_state.o_microscope_config);
};

// names are compared without case: "Bresser Trino" and "bresser trino" are one microscope
let f_o_named = function(a_o, s_name){
    let s_name__lower = s_name.toLowerCase();
    return a_o.find(function(o){ return o.s_name.toLowerCase() === s_name__lower; }) || null;
};

let f_n_id__next = function(a_o){
    return a_o.reduce(function(n_id, o){ return Math.max(n_id, o.n_id); }, 0) + 1;
};

let f_refuse = function(s_action, s_message){
    o_state.a_o_toast.push(f_o_toast(s_action + ' failed. ' + s_message, 'error', Date.now(), 8000));
    return false;
};

let f_o_microscope__current = function(){
    let o_config = f_o_config();
    return o_config.a_o_microscope.find(function(o){ return o.n_id === o_config.n_id__microscope; }) || null;
};

let f_a_o_objective__of_microscope = function(n_id__microscope){
    return f_o_config().a_o_objective.filter(function(o){ return o.n_o_microscope_n_id === n_id__microscope; });
};

let f_o_objective__current = function(){
    let o_config = f_o_config();
    return f_a_o_objective__of_microscope(o_config.n_id__microscope).find(function(o){ return o.n_id === o_config.n_id__objective; }) || null;
};

// what a capture stores: the names, '' while none is chosen
let f_s_name__microscope = function(){
    return f_o_microscope__current()?.s_name || '';
};

let f_s_name__objective = function(){
    return f_o_objective__current()?.s_name || '';
};

// ─── Microscope ─────────────────────────────────────────────────────

let f_select_microscope = function(n_id__microscope){
    let o_config = f_o_config();
    o_config.n_id__microscope = n_id__microscope;
    // an objective of another microscope is not on this one
    if(!f_o_objective__current()) o_config.n_id__objective = 0;
    f_save();
};

// a name that exists already is not created twice: that microscope is chosen
let f_b_create_microscope = function(s_name){
    let o_config = f_o_config();
    let o_microscope = f_o_named(o_config.a_o_microscope, s_name);
    if(!o_microscope){
        o_microscope = { n_id: f_n_id__next(o_config.a_o_microscope), s_name };
        o_config.a_o_microscope.push(o_microscope);
    }
    f_select_microscope(o_microscope.n_id);
    return true;
};

let f_b_rename_microscope = function(o_microscope, s_name){
    let o_named = f_o_named(f_o_config().a_o_microscope, s_name);
    if(o_named && o_named.n_id !== o_microscope.n_id) return f_refuse('Renaming the microscope', 'A microscope with this name exists already. Choose it from the list.');
    o_microscope.s_name = s_name;
    f_save();
    return true;
};

// its objectives go with it
let f_delete_microscope = function(o_microscope){
    let o_config = f_o_config();
    o_config.a_o_microscope = o_config.a_o_microscope.filter(function(o){ return o.n_id !== o_microscope.n_id; });
    o_config.a_o_objective = o_config.a_o_objective.filter(function(o){ return o.n_o_microscope_n_id !== o_microscope.n_id; });
    if(o_config.n_id__microscope === o_microscope.n_id){
        o_config.n_id__microscope = 0;
        o_config.n_id__objective = 0;
    }
    f_save();
};

// ─── Objective ──────────────────────────────────────────────────────

let f_select_objective = function(n_id__objective){
    f_o_config().n_id__objective = n_id__objective;
    f_save();
};

// an objective of the chosen microscope; a name it has already is chosen
let f_b_create_objective = function(s_name){
    let o_config = f_o_config();
    let o_microscope = f_o_microscope__current();
    if(!o_microscope) return f_refuse('Creating the objective', 'Choose the microscope first.');
    let o_objective = f_o_named(f_a_o_objective__of_microscope(o_microscope.n_id), s_name);
    if(!o_objective){
        o_objective = { n_id: f_n_id__next(o_config.a_o_objective), n_o_microscope_n_id: o_microscope.n_id, s_name };
        o_config.a_o_objective.push(o_objective);
    }
    f_select_objective(o_objective.n_id);
    return true;
};

let f_b_rename_objective = function(o_objective, s_name){
    let o_named = f_o_named(f_a_o_objective__of_microscope(o_objective.n_o_microscope_n_id), s_name);
    if(o_named && o_named.n_id !== o_objective.n_id) return f_refuse('Renaming the objective', 'This microscope has an objective with this name already. Choose it from the list.');
    o_objective.s_name = s_name;
    f_save();
    return true;
};

let f_delete_objective = function(o_objective){
    let o_config = f_o_config();
    o_config.a_o_objective = o_config.a_o_objective.filter(function(o){ return o.n_id !== o_objective.n_id; });
    if(o_config.n_id__objective === o_objective.n_id) o_config.n_id__objective = 0;
    f_save();
};

export {
    f_o_microscope__current,
    f_o_objective__current,
    f_a_o_objective__of_microscope,
    f_s_name__microscope,
    f_s_name__objective,
    f_select_microscope,
    f_b_create_microscope,
    f_b_rename_microscope,
    f_delete_microscope,
    f_select_objective,
    f_b_create_objective,
    f_b_rename_objective,
    f_delete_objective,
};
