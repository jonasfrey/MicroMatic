// The window About: the version of a checkout after its git tags
// (about.module.js) and THIRD-PARTY-NOTICES.md as HTML (notice_markdown.module.js).
// The checkout is a temporary git repository.
import assert from 'node:assert/strict';
import { f_o_version, f_o_about } from '../about.module.js';
import { f_s_html__from_markdown } from '../webserved_dir/notice_markdown.module.js';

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

Deno.test('the notices become headings, paragraphs and tables; links only to the web; everything escaped', () => {
    let s_html = f_s_html__from_markdown([
        '# Third-party components',
        '',
        'Uses **Vue**, *only* and `deno`,',
        'see [Vue](https://vuejs.org/) or [file](file:///etc/passwd).',
        '',
        '## Fonts',
        '| component | licence |',
        '| --- | --- |',
        '| <script>alert(1)</script> | MIT |',
    ].join('\n'));
    assert.equal(s_html, [
        '<h3>Third-party components</h3>',
        '<p>Uses <b>Vue</b>, <i>only</i> and <code>deno</code>, see <a href="https://vuejs.org/" target="_blank" rel="noopener noreferrer">Vue</a> or [file](file:///etc/passwd).</p>',
        '<h4>Fonts</h4>',
        '<table><thead><tr><th>component</th><th>licence</th></tr></thead><tbody><tr><td>&lt;script&gt;alert(1)&lt;/script&gt;</td><td>MIT</td></tr></tbody></table>',
    ].join('\n'));
});

Deno.test('THIRD-PARTY-NOTICES.md of this repository has a table for every component section', async () => {
    let s_markdown = await Deno.readTextFile(new URL('../THIRD-PARTY-NOTICES.md', import.meta.url));
    let s_html = f_s_html__from_markdown(s_markdown);
    assert.ok((s_html.match(/<table>/g) || []).length >= 5);
    assert.match(s_html, /<td>[^<]*<a href="https:\/\/github.com\/vuejs\/core"/);
    assert.doesNotMatch(s_html, /\| ---/);
});
