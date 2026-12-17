import { writeFile } from 'node:fs/promises';

const SOURCE = 'https://www.datos.gov.co/resource/gdxc-w37w.json?$limit=5000&$order=cod_mpio';
const OUTPUT = new URL('../src/locations/divipola.data.ts', import.meta.url);
const LOWERCASE_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e']);

const titleCase = (value) =>
  value
    .toLocaleLowerCase('es-CO')
    .split(' ')
    .map((word, index) =>
      index > 0 && LOWERCASE_WORDS.has(word)
        ? word
        : word.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase('es-CO')),
    )
    .join(' ')
    .replace('D.c.', 'D.C.');

const byName = (left, right) => left.name.localeCompare(right.name, 'es-CO');

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`DIVIPOLA request failed with ${response.status}`);
const rows = await response.json();

const departments = new Map();
for (const row of rows) {
  const department = departments.get(row.cod_dpto) ?? {
    code: row.cod_dpto,
    name: titleCase(row.dpto),
    municipalities: [],
  };
  department.municipalities.push({ code: row.cod_mpio, name: titleCase(row.nom_mpio) });
  departments.set(row.cod_dpto, department);
}

const sorted = [...departments.values()].sort(byName);
const lines = sorted.map((department) => {
  const municipalities = department.municipalities
    .sort(byName)
    .map(({ code, name }) => `      ['${code}', '${name}'],`)
    .join('\n');
  return `  {\n    code: '${department.code}',\n    name: '${department.name}',\n    municipalities: [\n${municipalities}\n    ],\n  },`;
});

await writeFile(
  OUTPUT,
  `import type { DepartmentData } from './location';\n\nexport const DIVIPOLA: readonly DepartmentData[] = [\n${lines.join('\n')}\n];\n`,
);
console.log(`Wrote ${rows.length} municipalities in ${sorted.length} departments`);
