// THIRD-PARTY-NOTICES.md as HTML for the window About: headings, paragraphs and
// tables, with **bold**, *italic*, `code` and [links](https://...) inside. Only what those
// files use; everything else stays plain text. All text is escaped first, so
// the HTML can go into v-html.

let f_s_escaped = function(s){
    return s.replace(/[&<>"]/g, function(s_sign){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[s_sign]; });
};

let f_s_html__inline = function(s_text){
    return f_s_escaped(s_text)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>')
        // only web addresses become links, they open outside the app
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
};

let f_a_s_cell = function(s_line){
    return s_line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function(s){ return s.trim(); });
};

let f_s_html__from_markdown = function(s_markdown){
    let a_s_html = [];
    let a_s_line__paragraph = [];
    let a_s_line__table = [];
    let f_end_paragraph = function(){
        if(a_s_line__paragraph.length) a_s_html.push('<p>' + f_s_html__inline(a_s_line__paragraph.join(' ')) + '</p>');
        a_s_line__paragraph = [];
    };
    let f_end_table = function(){
        if(a_s_line__table.length){
            // the second line only separates the head from the rows
            let [s_line__head, , ...a_s_line__row] = a_s_line__table;
            let f_s_row = function(s_line, s_tag){
                return '<tr>' + f_a_s_cell(s_line).map(function(s){ return `<${s_tag}>${f_s_html__inline(s)}</${s_tag}>`; }).join('') + '</tr>';
            };
            a_s_html.push('<table><thead>' + f_s_row(s_line__head, 'th') + '</thead><tbody>'
                + a_s_line__row.map(function(s_line){ return f_s_row(s_line, 'td'); }).join('') + '</tbody></table>');
        }
        a_s_line__table = [];
    };
    for(let s_line of s_markdown.split(/\r?\n/)){
        let a_s_match = s_line.match(/^(#{1,3})\s+(.*)$/);
        if(s_line.trim().startsWith('|')){
            f_end_paragraph();
            a_s_line__table.push(s_line);
        } else if(a_s_match){
            f_end_paragraph();
            f_end_table();
            // the window has its own title: # becomes h3, ## h4
            let n_level = a_s_match[1].length + 2;
            a_s_html.push(`<h${n_level}>${f_s_html__inline(a_s_match[2])}</h${n_level}>`);
        } else if(s_line.trim() === ''){
            f_end_paragraph();
            f_end_table();
        } else {
            f_end_table();
            a_s_line__paragraph.push(s_line.trim());
        }
    }
    f_end_paragraph();
    f_end_table();
    return a_s_html.join('\n');
};

export {
    f_s_html__from_markdown,
};
