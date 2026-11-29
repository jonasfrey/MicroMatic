// The window About: the version of a checkout after its git tags
// (about.module.js) and the components of THIRD-PARTY-NOTICES.md as credits (credit.module.js).
// The checkout is a temporary git repository.
import assert from 'node:assert/strict';
import { f_o_version, f_o_about } from '../about.module.js';
import { f_s_url__license, f_a_o_credit__from_markdown, f_a_o_credit__merged } from '../webserved_dir/credit.module.js';

let f_git = async function(s_path, ...a_s_arg){
    let o_output = await new Deno.Command('git', { args: ['-C', s_path, ...a_s_arg], stdout: 'null', stderr: 'piped',
        env: { GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@example.com' } }).output();
    assert.ok(o_output.success, new TextDecoder().decode(o_output.stderr));
};

Deno.test('the version follows the last tag, the commits after it and changes not committed', async () => {
    let s_path = await Deno.makeTempDir({ prefix: 'about_test_' });
    try {
        await f_git(s_path, 'init', '-q', '-b', 'main');
        await Deno.writeTextFile(s_path + '/THIRD-PARTY-NOTICES.md', '# Notices\n');
        await f_git(s_path, 'add', '.');
        await f_git(s_path, 'commit', '-q', '-m', 'first');
        await f_git(s_path, 'tag', '-a', '0.1.0', '-m', 'release 0.1.0');
        let o_version = await f_o_version(s_path);
        assert.equal(o_version.s_version, '0.1.0');
        assert.equal(o_version.s_branch, 'main');
        assert.match(o_version.s_hash, /^[0-9a-f]{40}$/);
        assert.match(o_version.s_ts__commit, /^\d{4}-\d{2}-\d{2}T/);
        assert.equal(o_version.b_dirty, false);

        await Deno.writeTextFile(s_path + '/THIRD-PARTY-NOTICES.md', '# Notices\n\nmore\n');
        await f_git(s_path, 'commit', '-q', '-am', 'second');
        await f_git(s_path, 'switch', '-q', '-c', 'feature/about_window');
        await Deno.writeTextFile(s_path + '/THIRD-PARTY-NOTICES.md', '# Notices\n\nchanged\n');
        let o_about = await f_o_about(s_path);
        assert.match(o_about.o_version.s_version, /^0\.1\.0-1-g[0-9a-f]{7,}-dirty$/);
        assert.equal(o_about.o_version.s_branch, 'feature/about_window');
        assert.equal(o_about.o_version.b_dirty, true);
        assert.equal(o_about.s_markdown__notice, '# Notices\n\nchanged\n');
        assert.equal(o_about.s_license, 'GPL-3.0-or-later');
    } finally {
        await Deno.remove(s_path, { recursive: true });
    }
});

Deno.test('without git history the version is empty, not an error', async () => {
    let s_path = await Deno.makeTempDir({ prefix: 'about_test_' });
    try {
        let o_about = await f_o_about(s_path);
        assert.deepEqual(o_about.o_version, { s_version: '', s_hash: '', s_branch: '', s_ts__commit: '', b_dirty: false });
        assert.equal(o_about.s_markdown__notice, '');
    } finally {
        await Deno.remove(s_path, { recursive: true });
    }
});

Deno.test('every row of a table in the notices is one credit: name and link, use, licence and its text', () => {
    let a_o_credit = f_a_o_credit__from_markdown([
        '# Third-party components',
        '',
        'A paragraph with | a bar is no table.',
        '',
        '| component | use | licence |',
        '| --- | --- | --- |',
        '| [Vue 3](https://github.com/vuejs/core) | UI framework, vendored at `lib/vue.js` | MIT |',
        '| [PyTorch](https://pytorch.org/) / torchvision | inference | BSD-3-Clause |',
        '| Python packages | transitive dependencies | BSD / MIT / Apache-2.0 |',
        '',
        '| component | licence |',
        '| --- | --- |',
        '| [IBM Plex](https://github.com/IBM/plex) | SIL Open Font License 1.1 |',
        '| esptool | GPL-2.0-or-later |',
    ].join('\n'));
    assert.deepEqual(a_o_credit, [
        { s_name: 'Vue 3', s_url: 'https://github.com/vuejs/core', s_use: 'UI framework, vendored at lib/vue.js', s_license: 'MIT', s_url__license: 'https://spdx.org/licenses/MIT.html' },
        { s_name: 'PyTorch / torchvision', s_url: 'https://pytorch.org/', s_use: 'inference', s_license: 'BSD-3-Clause', s_url__license: 'https://spdx.org/licenses/BSD-3-Clause.html' },
        { s_name: 'Python packages', s_url: '', s_use: 'transitive dependencies', s_license: 'BSD / MIT / Apache-2.0', s_url__license: '' },
        { s_name: 'IBM Plex', s_url: 'https://github.com/IBM/plex', s_use: '', s_license: 'SIL Open Font License 1.1', s_url__license: 'https://spdx.org/licenses/OFL-1.1.html' },
        { s_name: 'esptool', s_url: '', s_use: '', s_license: 'GPL-2.0-or-later', s_url__license: 'https://spdx.org/licenses/GPL-2.0-or-later.html' },
    ]);
    // MIT-CMU is a licence of its own, not MIT
    assert.equal(f_s_url__license('MIT-CMU'), 'https://spdx.org/licenses/MIT-CMU.html');
    assert.equal(f_s_url__license('PSF-based, BSD-compatible'), '');
});

Deno.test('a component named by both servers is listed once', () => {
    let o_credit__torch = { s_name: 'PyTorch', s_url: '', s_use: 'a', s_license: 'BSD-3-Clause', s_url__license: '' };
    let a_o_credit = f_a_o_credit__merged([[o_credit__torch], [{ ...o_credit__torch, s_use: 'b' }, { ...o_credit__torch, s_name: 'RF-DETR' }]]);
    assert.deepEqual(a_o_credit.map(function(o){ return o.s_name + ' ' + o.s_use; }), ['PyTorch a', 'RF-DETR a']);
});

Deno.test('THIRD-PARTY-NOTICES.md of this repository names the components of the drawing: web APIs and V4L2', async () => {
    let s_markdown = await Deno.readTextFile(new URL('../THIRD-PARTY-NOTICES.md', import.meta.url));
    let a_o_credit = f_a_o_credit__from_markdown(s_markdown);
    assert.ok(a_o_credit.length >= 20, String(a_o_credit.length));
    assert.ok(a_o_credit.some(function(o){ return o.s_name.startsWith('Web APIs') && o.s_url.startsWith('https://developer.mozilla.org/'); }));
    assert.ok(a_o_credit.some(function(o){ return o.s_name.startsWith('V4L2') && o.s_license === 'GPL-2.0-or-later'; }));
    assert.ok(a_o_credit.some(function(o){ return o.s_name.startsWith('esptool-js'); }));
    assert.ok(a_o_credit.every(function(o){ return o.s_name !== '' && o.s_license !== '' && !o.s_name.includes('---'); }));
});
