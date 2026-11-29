// Server of the page that edits the visual identity, while developing:
//   deno task visual_identity   ->   http://127.0.0.1:8765/visual_identity/
// Serves webserved_dir as it is, read only, like the app server does. Writes
// two kinds of file, and only for the page itself (the Host must be this server):
//   PUT /visual_identity/visual_identity.json    the visual identity
//   PUT /visual_identity/logo/<name>.svg         replaces an existing logo; the
//       version before goes to logo/archive/<name>_v<n>.svg
// It listens on 127.0.0.1 only: no other computer can write the files.
// See webserved_dir/visual_identity/readme_mgc.md.

let s_path__repository = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');

let o_s_content_type = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.md': 'text/markdown; charset=utf-8',
};

let f_s_content_type = function(s_path){
    let s_extension = s_path.slice(s_path.lastIndexOf('.'));
    return o_s_content_type[s_extension] || 'application/octet-stream';
};

let f_o_response = function(n_status, v_body = null, s_content_type = 'text/plain; charset=utf-8'){
    return new Response(v_body, { status: n_status, headers: { 'content-type': s_content_type, 'cache-control': 'no-store' } });
};

// the checks of a visual identity before it is written: the parts the app reads
let f_b_identity = function(o_identity){
    return !!o_identity
        && typeof o_identity.s_name === 'string'
        && Array.isArray(o_identity.a_o_color) && o_identity.a_o_color.length > 0
        && o_identity.a_o_color.every(function(o){ return typeof o.s_name === 'string' && /^#[0-9A-Fa-f]{6}$/.test(o.s_hex); })
        && !!o_identity.o_font?.o_heading && !!o_identity.o_font?.o_body && !!o_identity.o_font?.o_mono
        && !!o_identity.o_ui?.o_role && !!o_identity.o_ui?.o_s_hex__function
        && !!o_identity.o_shader;
};

// the handler for a checkout at s_path__root (tests pass a temporary copy)
let f_f_handler = function(s_path__root, n_port){
    let s_path__served = s_path__root + '/webserved_dir';
    let s_path__identity = s_path__served + '/visual_identity';
    let a_s_host = [`127.0.0.1:${n_port}`, `localhost:${n_port}`];

    return async function(o_request){
        let s_path = decodeURIComponent(new URL(o_request.url).pathname);
        // URL already removed '..'; whatever still tries to leave the folder is refused
        if(s_path.includes('..') || s_path.includes('\0')) return f_o_response(400);

        if(o_request.method === 'GET'){
            if(s_path === '/') return Response.redirect(new URL('/visual_identity/', o_request.url), 302);
            if(s_path.endsWith('/')) s_path += 'index.html';
            try {
                let a_n_byte = await Deno.readFile(s_path__served + s_path);
                return f_o_response(200, a_n_byte, f_s_content_type(s_path));
            } catch {
                return f_o_response(404);
            }
        }

        if(o_request.method !== 'PUT') return f_o_response(405);
        // only the page of this server writes, no other website open in the same browser
        if(!a_s_host.includes(o_request.headers.get('host'))) return f_o_response(403);
        let s_origin = o_request.headers.get('origin');
        if(s_origin && !a_s_host.some(function(s_host){ return s_origin === 'http://' + s_host; })) return f_o_response(403);

        if(s_path === '/visual_identity/visual_identity.json'){
            let o_identity;
            try {
                o_identity = JSON.parse(await o_request.text());
            } catch {
                return f_o_response(400, 'Not JSON.');
            }
            if(!f_b_identity(o_identity)) return f_o_response(400, 'Not a visual identity.');
            await Deno.writeTextFile(s_path__identity + '/visual_identity.json', JSON.stringify(o_identity, null, 2) + '\n');
            return f_o_response(200);
        }

        let a_s_match = s_path.match(/^\/visual_identity\/logo\/([a-z0-9_]+)\.svg$/);
        if(a_s_match){
            let s_name = a_s_match[1];
            let s_path__logo = `${s_path__identity}/logo/${s_name}.svg`;
            let s_svg__old;
            try {
                s_svg__old = await Deno.readTextFile(s_path__logo);
            } catch {
                // only an existing logo is replaced
                return f_o_response(404);
            }
            let s_svg = await o_request.text();
            if(!s_svg.trimStart().startsWith('<svg')) return f_o_response(400, 'Not an SVG file.');
            if(s_svg !== s_svg__old){
                await Deno.mkdir(`${s_path__identity}/logo/archive`, { recursive: true });
                let n_version = 1;
                let f_s_path__archive = function(){ return `${s_path__identity}/logo/archive/${s_name}_v${n_version}.svg`; };
                while(await Deno.stat(f_s_path__archive()).then(function(){ return true; }, function(){ return false; })) n_version++;
                await Deno.rename(s_path__logo, f_s_path__archive());
                await Deno.writeTextFile(s_path__logo, s_svg);
            }
            return f_o_response(200);
        }
        return f_o_response(403);
    };
};

if(import.meta.main){
    let n_port = 8765;
    let n_idx__port = Deno.args.indexOf('--port');
    if(n_idx__port >= 0) n_port = parseInt(Deno.args[n_idx__port + 1], 10);
    Deno.serve({
        hostname: '127.0.0.1',
        port: n_port,
        onListen: function(){
            console.log(`visual identity: http://127.0.0.1:${n_port}/visual_identity/`);
        },
    }, f_f_handler(s_path__repository, n_port));
}

export {
    f_b_identity,
    f_f_handler,
};
