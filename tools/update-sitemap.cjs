const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

// Use the page's commit date, never the build date. Skip artificial shallow roots.
function updateDates(xml, log, shallow = []) {
  const changed = new Map();
  let date;
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) {
      const [sha, iso] = line.slice(1).split(' ');
      date = shallow.includes(sha) ? null : iso.slice(0, 10);
    } else if (line && date && !changed.has(line)) {
      changed.set(line, date);
    }
  }
  return xml.replace(/(<loc>https:\/\/www\.ehiv3\.de\/([^<]*)<\/loc>\s*<lastmod>)(\d{4}-\d{2}-\d{2})(<\/lastmod>)/g,
    (match, prefix, file, previous, suffix) => {
      const latest = changed.get(file || 'index.html');
      return latest > previous ? prefix + latest + suffix : match;
    });
}
if (require.main === module) {
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trim();
  const shallow = path.resolve(root, git('rev-parse', '--git-path', 'shallow'));
  const log = git('log', '--first-parent', '--no-renames', '--format=@%H %cI', '--name-only', '--', ':(top,glob)*.html');
  const file = path.join(root, 'sitemap.xml');
  const original = fs.readFileSync(file, 'utf8');
  const output = updateDates(original, log, fs.existsSync(shallow) ? fs.readFileSync(shallow,'utf8').trim().split('\n') : []);
  if (original !== output) fs.writeFileSync(file, output);
}
module.exports = { updateDates };
