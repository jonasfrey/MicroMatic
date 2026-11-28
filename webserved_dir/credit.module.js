// The components named in THIRD-PARTY-NOTICES.md as entries of the window
// Credits (o_component__credit.js): every row of a table is one entry.
// First column: the component, with a link to it; last column: its licence;
// the columns between: what it is used for. Text outside the tables stays in
// the file.

// the licences whose full text spdx.org has, by how a licence cell begins
let a_o_license__spdx = [
    { o_regex: /^SIL Open Font License 1\.1/, s_id: 'OFL-1.1' },
    { o_regex: /^(MIT-CMU|MIT|BSD-3-Clause|BSD-2-Clause|Apache-2\.0|GPL-3\.0-or-later|GPL-3\.0|GPL-2\.0-or-later|GPL-2\.0|LGPL-2\.1|0BSD|Zlib)(?![\w.-])/ },
];

// markdown of a cell as plain text: links keep their text, code and bold their content
let f_s_text__plain = function(s_markdown){
    return s_markdown
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .trim();
};

// the first web address of a cell, '' without one
let f_s_url__first = function(s_markdown){
    return s_markdown.match(/\]\((https?:\/\/[^)\s]+)\)/)?.[1] || '';
};

// the full text of a licence on spdx.org, '' when the cell names none of them first
let f_s_url__license = function(s_license){
    for(let o_license of a_o_license__spdx){
        let a_s_match = s_license.match(o_license.o_regex);
        if(a_s_match) return `https://spdx.org/licenses/${o_license.s_id || a_s_match[1]}.html`;
    }
    return '';
};

let f_a_s_cell = function(s_line){
    return s_line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function(s){ return s.trim(); });
};

let f_a_o_credit__from_markdown = function(s_markdown){
    let a_o_credit = [];
    let n_idx__table_line = -1;
    for(let s_line of s_markdown.split(/\r?\n/)){
        if(!s_line.trim().startsWith('|')){
            n_idx__table_line = -1;
            continue;
        }
        n_idx__table_line++;
        // the first line names the columns, the second separates them from the rows
        if(n_idx__table_line < 2) continue;
        let a_s_cell = f_a_s_cell(s_line);
        let s_license = f_s_text__plain(a_s_cell.at(-1));
        a_o_credit.push({
            s_name: f_s_text__plain(a_s_cell[0]),
            s_url: f_s_url__first(a_s_cell[0]),
            s_use: a_s_cell.length > 2 ? a_s_cell.slice(1, -1).map(f_s_text__plain).join(' · ') : '',
            s_license,
            s_url__license: f_s_url__license(s_license),
        });
    }
    return a_o_credit;
};

// the entries of several files, each component once (the first time it is named)
let f_a_o_credit__merged = function(a_a_o_credit){
    let a_o_credit = [];
    for(let o_credit of a_a_o_credit.flat()){
        if(!a_o_credit.some(function(o){ return o.s_name === o_credit.s_name; })) a_o_credit.push(o_credit);
    }
    return a_o_credit;
};

export {
    f_s_url__license,
    f_a_o_credit__from_markdown,
    f_a_o_credit__merged,
};
