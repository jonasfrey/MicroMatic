// The logo of the visual identity as the text of its SVG, to be drawn inline:
// it strokes with currentColor and so takes the colour of the text around it.
// Fetched once for everything that shows it.

let o_promise__svg = null;

// '' when it cannot be fetched: the name stands alone
let f_s_svg__logo = function(){
    if(!o_promise__svg){
        o_promise__svg = fetch('/visual_identity/logo/micromatic.svg')
            .then(function(o_response){ return o_response.ok ? o_response.text() : ''; })
            .catch(function(){ return ''; });
    }
    return o_promise__svg;
};

export { f_s_svg__logo };
