// What the window About shows of this checkout (GET /api/about of
// webserver_denojs.js): the version after the git tags, the commit, and the
// licences of the components it uses, read from THIRD-PARTY-NOTICES.md.
// Versions and tags: docs/versioning_mgc.md.

let s_path__repository = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');

// the output of git in the checkout; '' when git or the checkout (.git) is missing
let f_s_git = async function(a_s_arg, s_path){
    try {
        let o_output = await new Deno.Command('git', { args: ['-C', s_path, ...a_s_arg], stdin: 'null', stdout: 'piped', stderr: 'null' }).output();
        return o_output.success ? new TextDecoder().decode(o_output.stdout).trim() : '';
    } catch {
        return '';
    }
};

// s_version after the last tag: '0.2.0' on the tagged commit, '0.2.0-3-g4548d3c'
// three commits after it, with '-dirty' when files are changed and not committed
let f_o_version = async function(s_path = s_path__repository){
    let [s_version, s_hash, s_branch, s_ts__commit] = await Promise.all([
        f_s_git(['describe', '--tags', '--always', '--dirty'], s_path),
        f_s_git(['rev-parse', 'HEAD'], s_path),
        f_s_git(['rev-parse', '--abbrev-ref', 'HEAD'], s_path),
        f_s_git(['log', '-1', '--format=%cI'], s_path),
    ]);
    return { s_version, s_hash, s_branch, s_ts__commit, b_dirty: s_version.endsWith('-dirty') };
};

let f_o_about = async function(s_path = s_path__repository){
    return {
        s_name: 'MicroMatic',
        s_license: 'GPL-3.0-or-later',
        o_version: await f_o_version(s_path),
        s_markdown__notice: await Deno.readTextFile(s_path + '/THIRD-PARTY-NOTICES.md').catch(function(){ return ''; }),
    };
};

export {
    f_o_version,
    f_o_about,
};
