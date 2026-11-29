// Turns a DXF or SVG file into a logo in the format of ./logo:
// viewBox 0 0 24 24, lines only, stroke 1.5 in currentColor, the drawing
// centred and fitted into 20 units.
//
//   f_o_logo__from_dxf(s_text, s_title, s_desc)   only computes, the coordinates end up in the grid itself
//   f_o_logo__from_svg(s_text, s_title, s_desc)   needs the document to measure, the shapes stay as
//                                                 they are and are fitted as one group
//
// Both return { s_svg, o_n_cnt__skipped }: per kind, how much was not taken over.
// DXF: LINE, ARC, CIRCLE, LWPOLYLINE and POLYLINE (with arcs). No SPLINE, no ELLIPSE, no blocks.

let N_SCL = 24;
let N_SCL__FIT = 20;
let N_WIDTH__STROKE = 1.5;
let S_NS = 'http://www.w3.org/2000/svg';
let N_TAU = 2 * Math.PI;

let f_n_round = function(n){
    return +n.toFixed(3);
};
let f_s_escaped = function(s){
    return s.replace(/[&<>]/g, function(s_sign){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[s_sign]; });
};

let f_s_svg = function(s_title, s_desc, a_s_line__body){
    return `<svg xmlns="${S_NS}" width="${N_SCL}" height="${N_SCL}" viewBox="0 0 ${N_SCL} ${N_SCL}" fill="none" stroke="currentColor" stroke-width="${N_WIDTH__STROKE}" stroke-linecap="round" stroke-linejoin="round">
  <title>${f_s_escaped(s_title)}</title>
  <desc>${f_s_escaped(s_desc)}</desc>
${a_s_line__body.map(function(s_line){ return '  ' + s_line; }).join('\n')}
</svg>
`;
};

// translation and scale that bring a box centred onto N_SCL__FIT units
let f_o_fit = function(n_x, n_y, n_scl_x, n_scl_y){
    if(!(Math.max(n_scl_x, n_scl_y) > 0)) throw new Error('No lines found.');
    let n_scl = N_SCL__FIT / Math.max(n_scl_x, n_scl_y);
    return {
        n_scl,
        n_x: N_SCL / 2 - n_scl * (n_x + n_scl_x / 2),
        n_y: N_SCL / 2 - n_scl * (n_y + n_scl_y / 2),
    };
};

// ---------- DXF ----------

// The elements of the section ENTITIES. A DXF file is made of pairs: one line group code, one line value.
let f_a_o_entity = function(s_text){
    let a_s_line = s_text.split(/\r\n|\r|\n/);
    let a_o_entity = [];
    let s_section = '';
    for(let n_idx = 0; n_idx + 1 < a_s_line.length; n_idx += 2){
        let n_code = +a_s_line[n_idx];
        let s_val = a_s_line[n_idx + 1].trim();
        if(n_code === 0 && s_val === 'SECTION') s_section = a_s_line[n_idx + 3]?.trim();
        else if(n_code === 0 && s_val === 'ENDSEC') s_section = '';
        else if(s_section !== 'ENTITIES') continue;
        else if(n_code === 0) a_o_entity.push({ s_type: s_val, a_a_v_pair: [] });
        else a_o_entity.at(-1)?.a_a_v_pair.push([n_code, s_val]);
    }
    return a_o_entity;
};

// The strokes: commands as in an SVG path, but in the coordinates of the DXF file (y up).
// ['M', x, y] | ['L', x, y] | ['A', radius, large, counterclockwise, x, y] | ['Z'].
// a_a_n_point__extent collects how far the drawing reaches.
let f_o_stroke = function(a_o_entity){
    let a_a_a_v_command = [];
    let a_a_n_point__extent = [];
    let o_n_cnt__skipped = {};
    let f_a_n_point = function(n_x, n_y){
        a_a_n_point__extent.push([n_x, n_y]);
        return [n_x, n_y];
    };
    // arc around (n_x__center, n_y__center) counterclockwise from n_rad__from to n_rad__to:
    // its outermost points lie on the axes
    let f_reach = function(n_x__center, n_y__center, n_radius, n_rad__from, n_rad__to){
        for(let n_rad = Math.ceil(n_rad__from / (N_TAU / 4)) * (N_TAU / 4); n_rad <= n_rad__to; n_rad += N_TAU / 4){
            f_a_n_point(n_x__center + n_radius * Math.cos(n_rad), n_y__center + n_radius * Math.sin(n_rad));
        }
    };
    // a circular arc as two strokes that both start in its middle: so it grows to both sides in the animation
    let f_arc = function(n_x__center, n_y__center, n_radius, n_rad__from, n_rad__to){
        if(n_rad__to <= n_rad__from) n_rad__to += N_TAU;
        let f_a_n_point__at = function(n_rad){
            return f_a_n_point(n_x__center + n_radius * Math.cos(n_rad), n_y__center + n_radius * Math.sin(n_rad));
        };
        let a_n_point__middle = f_a_n_point__at((n_rad__from + n_rad__to) / 2);
        f_reach(n_x__center, n_y__center, n_radius, n_rad__from, n_rad__to);
        a_a_a_v_command.push([
            ['M', ...a_n_point__middle], ['A', n_radius, 0, 1, ...f_a_n_point__at(n_rad__to)],
            ['M', ...a_n_point__middle], ['A', n_radius, 0, 0, ...f_a_n_point__at(n_rad__from)],
        ]);
    };
    // polyline of points [x, y, bulge]. bulge = tan(angle / 4) of the arc to the next point,
    // 0 = straight, positive = counterclockwise
    let f_polyline = function(a_a_n_vertex, b_closed){
        if(a_a_n_vertex.length < 2) return;
        let a_a_v_command = [['M', ...f_a_n_point(a_a_n_vertex[0][0], a_a_n_vertex[0][1])]];
        for(let n_idx = 0; n_idx < a_a_n_vertex.length - !b_closed; n_idx++){
            let [n_x1, n_y1, n_bulge] = a_a_n_vertex[n_idx];
            let [n_x2, n_y2] = a_a_n_vertex[(n_idx + 1) % a_a_n_vertex.length];
            if(n_bulge){
                // from the middle of the chord to the centre, in chord lengths
                let n_off = (1 - n_bulge * n_bulge) / (4 * n_bulge);
                let n_x__center = (n_x1 + n_x2) / 2 - (n_y2 - n_y1) * n_off;
                let n_y__center = (n_y1 + n_y2) / 2 + (n_x2 - n_x1) * n_off;
                let n_radius = Math.hypot(n_x1 - n_x__center, n_y1 - n_y__center);
                let n_rad__from = Math.atan2(n_y1 - n_y__center, n_x1 - n_x__center);
                let n_rad__to = Math.atan2(n_y2 - n_y__center, n_x2 - n_x__center);
                if(n_bulge < 0) [n_rad__from, n_rad__to] = [n_rad__to, n_rad__from];
                f_reach(n_x__center, n_y__center, n_radius, n_rad__from, n_rad__to <= n_rad__from ? n_rad__to + N_TAU : n_rad__to);
                a_a_v_command.push(['A', n_radius, +(Math.abs(n_bulge) > 1), +(n_bulge > 0), ...f_a_n_point(n_x2, n_y2)]);
            } else {
                a_a_v_command.push(['L', ...f_a_n_point(n_x2, n_y2)]);
            }
        }
        if(b_closed) a_a_v_command.push(['Z']);
        a_a_a_v_command.push(a_a_v_command);
    };

    // after POLYLINE its points follow as elements VERTEX of their own, up to SEQEND
    let a_a_n_vertex = null;
    let b_closed = false;
    for(let o_entity of a_o_entity){
        let f_n_get = function(n_code){
            return parseFloat(o_entity.a_a_v_pair.find(function(a_v){ return a_v[0] === n_code; })?.[1] ?? 0);
        };
        let s_type = o_entity.s_type;
        if(s_type === 'LINE'){
            a_a_a_v_command.push([['M', ...f_a_n_point(f_n_get(10), f_n_get(20))], ['L', ...f_a_n_point(f_n_get(11), f_n_get(21))]]);
        } else if(s_type === 'ARC'){
            f_arc(f_n_get(10), f_n_get(20), f_n_get(40), f_n_get(50) * N_TAU / 360, f_n_get(51) * N_TAU / 360);
        } else if(s_type === 'CIRCLE'){
            f_arc(f_n_get(10), f_n_get(20), f_n_get(40), -N_TAU / 4, N_TAU * 3 / 4);
        } else if(s_type === 'LWPOLYLINE'){
            let a_a_n_point = [];
            for(let [n_code, s_val] of o_entity.a_a_v_pair){
                if(n_code === 10) a_a_n_point.push([+s_val, 0, 0]);
                else if(n_code === 20) a_a_n_point.at(-1)[1] = +s_val;
                else if(n_code === 42) a_a_n_point.at(-1)[2] = +s_val;
            }
            f_polyline(a_a_n_point, f_n_get(70) & 1);
        } else if(s_type === 'POLYLINE'){
            a_a_n_vertex = [];
            b_closed = !!(f_n_get(70) & 1);
        } else if(s_type === 'VERTEX' && a_a_n_vertex){
            a_a_n_vertex.push([f_n_get(10), f_n_get(20), f_n_get(42)]);
        } else if(s_type === 'SEQEND' && a_a_n_vertex){
            f_polyline(a_a_n_vertex, b_closed);
            a_a_n_vertex = null;
        } else {
            o_n_cnt__skipped[s_type] = (o_n_cnt__skipped[s_type] ?? 0) + 1;
        }
    }
    return { a_a_a_v_command, a_a_n_point__extent, o_n_cnt__skipped };
};

let f_o_logo__from_dxf = function(s_text, s_title, s_desc){
    let { a_a_a_v_command, a_a_n_point__extent, o_n_cnt__skipped } = f_o_stroke(f_a_o_entity(s_text));
    if(!a_a_a_v_command.length) throw new Error('No lines found.');
    let a_n_x = a_a_n_point__extent.map(function(a_n){ return a_n[0]; });
    // y points down in SVG
    let a_n_y = a_a_n_point__extent.map(function(a_n){ return -a_n[1]; });
    let n_x__left = Math.min(...a_n_x);
    let n_y__top = Math.min(...a_n_y);
    let o_fit = f_o_fit(n_x__left, n_y__top, Math.max(...a_n_x) - n_x__left, Math.max(...a_n_y) - n_y__top);
    let a_s_line__body = a_a_a_v_command.map(function(a_a_v_command){
        let s_d = a_a_v_command.map(function([s_command, ...a_v]){
            let a_n_to = a_v.splice(-2);
            // counterclockwise is sweep 0 in SVG
            if(s_command === 'A') a_v = [f_n_round(a_v[0] * o_fit.n_scl), f_n_round(a_v[0] * o_fit.n_scl), 0, a_v[1], +!a_v[2]];
            if(s_command !== 'Z') a_v.push(f_n_round(o_fit.n_x + o_fit.n_scl * a_n_to[0]), f_n_round(o_fit.n_y - o_fit.n_scl * a_n_to[1]));
            return s_command + a_v.join(' ');
        }).join('');
        return `<path d="${s_d}"/>`;
    });
    return { s_svg: f_s_svg(s_title, s_desc, a_s_line__body), o_n_cnt__skipped };
};

// ---------- SVG ----------

let A_S_NAME__SHAPE = ['path', 'line', 'polyline', 'polygon', 'rect', 'circle', 'ellipse'];
let A_S_NAME__GEOMETRY = ['d', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'transform'];
// draws something, but is not taken over
let A_S_NAME__DRAWN = ['text', 'image', 'use', 'svg', 'foreignObject'];

let f_o_logo__from_svg = function(s_text, s_title, s_desc){
    let el_source = new DOMParser().parseFromString(s_text, 'image/svg+xml').documentElement;
    if(el_source.localName !== 'svg') throw new Error('Not an SVG file.');
    let o_n_cnt__skipped = {};
    // only groups and shapes with their geometry. Colours, styles, scripts and hidden parts go.
    let f_el_copy = function(el){
        let b_hidden = el.getAttribute('display') === 'none' || /display\s*:\s*none/.test(el.getAttribute('style') ?? '');
        let b_shape = A_S_NAME__SHAPE.includes(el.localName);
        if(A_S_NAME__DRAWN.includes(el.localName) && el !== el_source && !b_hidden){
            o_n_cnt__skipped[el.localName] = (o_n_cnt__skipped[el.localName] ?? 0) + 1;
        }
        if(b_hidden || !(b_shape || el.localName === 'g' || el === el_source)) return null;
        let el_clone = document.createElementNS(S_NS, el === el_source ? 'g' : el.localName);
        if(el !== el_source){
            for(let s_name of A_S_NAME__GEOMETRY) if(el.hasAttribute(s_name)) el_clone.setAttribute(s_name, el.getAttribute(s_name));
        }
        for(let el_child of el.children){
            let el_kept = f_el_copy(el_child);
            if(el_kept) el_clone.append(el_kept);
        }
        return b_shape || el_clone.children.length ? el_clone : null;
    };
    let el_group = f_el_copy(el_source);
    if(!el_group) throw new Error('No lines found.');

    // measuring works only in the document
    let el_probe = document.createElementNS(S_NS, 'svg');
    el_probe.style.cssText = 'position: absolute; visibility: hidden; width: 1px; height: 1px';
    el_probe.append(el_group);
    document.body.append(el_probe);
    let o_box = el_group.getBBox();
    el_probe.remove();

    let o_fit = f_o_fit(o_box.x, o_box.y, o_box.width, o_box.height);
    // already in the format
    let b_placed = Math.abs(o_fit.n_scl - 1) < 1e-3 && Math.abs(o_fit.n_x) < 1e-3 && Math.abs(o_fit.n_y) < 1e-3;
    if(!b_placed){
        el_group.setAttribute('transform', `translate(${+o_fit.n_x.toFixed(4)} ${+o_fit.n_y.toFixed(4)}) scale(${+o_fit.n_scl.toPrecision(6)})`);
        // the scale acts on the stroke too
        el_group.setAttribute('stroke-width', +(N_WIDTH__STROKE / o_fit.n_scl).toPrecision(6));
    }
    let a_s_line__body = [...(b_placed ? el_group.children : [el_group])].map(function(el){
        return new XMLSerializer().serializeToString(el).replaceAll(` xmlns="${S_NS}"`, '');
    });
    let s_title__own = el_source.querySelector(':scope > title')?.textContent.trim();
    return { s_svg: f_s_svg(s_title__own || s_title, s_desc, a_s_line__body), o_n_cnt__skipped };
};

export {
    f_o_logo__from_dxf,
    f_o_logo__from_svg,
};
