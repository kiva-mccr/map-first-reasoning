// MCTest: short stories written by ordinary people for Richardson and others (2013), four questions each, four choices.
// The files stay outside the repository.
import { readFileSync } from 'node:fs';
export function stories(folder, part) {
  const lines = name => readFileSync(`${folder}/${name}`, 'utf8').trimEnd().split('\n').map(l => l.replace(/\r$/, '').split('\t'));
  const answers = lines(`${part}.ans`);
  return lines(`${part}.tsv`).map((row, i) => ({
    id: row[0],
    text: row[2].replaceAll('\\newline', '\n').replaceAll('\\tab', ' ').replace(/\n\s*\n+/g, '\n').trim(),
    questions: [0, 1, 2, 3].map(q => {
      const [ask, ...choices] = row.slice(3 + q * 5, 8 + q * 5);
      return { several: ask.startsWith('multiple:'), ask: ask.replace(/^(one|multiple): */, ''), choices, right: answers[i][q] };
    }),
  }));
}
