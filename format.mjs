// Lays out the code the same way everywhere: npm run format. With "check" it changes nothing and fails if a file is not
// laid out yet.
// A part named inside an expression, like const PACK = 0 ;, is no JavaScript by itself, so it gets a name while the
// file is laid out.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';

const LOOK = {
  printWidth: 120,
  singleQuote: true,
  arrowParens: 'avoid',
  trailingComma: 'none',
  objectWrap: 'collapse'
};
const SKIP = /\.min\.js$|webllm\.js$|fonts\.css$/; // built, or data
const check = process.argv[2] === 'check';

const files = ['.', 'src', 'views', 'test', 'packs']
  .flatMap(dir => readdirSync(dir, { recursive: dir !== '.' }).map(f => `${dir}/${f}`))
  .filter(f => /\.(js|mjs|cjs|css)$/.test(f) && !SKIP.test(f));
const late = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const parts = [];
  const named = text.replace(/(?<=\S[^\n]*)\/\*\{\{.+?\}\}\*\//g, (part, at) =>
    /\.(js|css)\}/.test(part) || /\/\/|\/\*(?!\{)/.test(text.slice(text.lastIndexOf('\n', at) + 1, at))
      ? part
      : `PART_${parts.push(part)}_`
  );
  const laid = (await format(named, { ...LOOK, filepath: file })).replace(/PART_(\d+)_/g, (_, n) => parts[n - 1]);
  if (laid === text) continue;
  late.push(file);
  if (!check) writeFileSync(file, laid);
}
if (check && late.length) {
  console.log(`Not laid out yet, so run npm run format: ${late.join(', ')}`);
  process.exit(1);
}
console.log(check ? `All ${files.length} files are laid out.` : `${late.length} of ${files.length} files changed.`);
