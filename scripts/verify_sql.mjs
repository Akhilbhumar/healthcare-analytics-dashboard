import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '..');
const DB_PATH = path.join(ROOT, 'data', 'healthcare.db');
const SQL_DIR = path.join(ROOT, 'sql');

const db = new DatabaseSync(DB_PATH, { readOnly: true });

function parseQueries(sqlText) {
  const blocks = sqlText.split(/(?=-- Q\d+:)/g);
  const queries = [];
  for (const block of blocks) {
    const match = block.match(/^(-- Q\d+:[^\n]+)/);
    if (!match) continue;
    const title = match[1].replace(/^--\s*/, '').trim();
    const sql = block.replace(/^--.*$/gm, '').trim().replace(/;$/, '');
    if (sql.length > 0) queries.push({ title, sql });
  }
  return queries;
}

function toMarkdownTable(rows) {
  if (!rows.length) return '_No rows returned._';
  const cols = Object.keys(rows[0]);
  const header = `| ${cols.join(' | ')} |`;
  const sep = `| ${cols.map(() => '---').join(' | ')} |`;
  const body = rows.slice(0, 12).map(
    (r) => `| ${cols.map((c) => (r[c] === null || r[c] === undefined ? 'NULL' : r[c])).join(' | ')} |`,
  );
  const suffix = rows.length > 12 ? `\n\n_Showing first 12 of ${rows.length} rows._` : '';
  return [header, sep, ...body].join('\n') + suffix;
}

const files = [
  '02_admissions_discharges.sql',
  '03_department_analysis.sql',
  '04_readmission_insights.sql',
];

let out = `# Verified SQL Query Outputs\n\nExecuted directly against [\`data/healthcare.db\`](../data/healthcare.db) using SQLite.\n\n`;
let totalQueries = 0;

for (const file of files) {
  const sqlText = fs.readFileSync(path.join(SQL_DIR, file), 'utf8');
  const queries = parseQueries(sqlText);
  out += `## \`${file}\`\n\n`;
  for (const q of queries) {
    totalQueries++;
    try {
      const rows = db.prepare(q.sql).all();
      out += `### ${q.title}\n\n${toMarkdownTable(rows)}\n\n`;
      console.log(`PASS [${file}] ${q.title} -> ${rows.length} row(s)`);
    } catch (err) {
      console.error(`FAIL [${file}] ${q.title}: ${err.message}`);
      process.exitCode = 1;
    }
  }
}

db.close();
fs.writeFileSync(path.join(SQL_DIR, 'verified_outputs.md'), out, 'utf8');
console.log(`\nVerified ${totalQueries} SQL queries. Output saved to sql/verified_outputs.md`);
