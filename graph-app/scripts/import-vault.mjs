#!/usr/bin/env node
import { readdir, readFile } from 'node:fs/promises';
import { join, extname, relative, basename } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';

const vaultPath = process.argv[2];
if (!vaultPath) {
  console.error('usage: node scripts/import-vault.mjs <vault-path>');
  process.exit(1);
}

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false },
});

async function walkMarkdown(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walkMarkdown(full)));
    } else if (entry.isFile() && extname(entry.name).toLowerCase() === '.md') {
      out.push(full);
    }
  }
  return out;
}

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return { tags: [], body: text };
  const end = text.indexOf('\n---', 4);
  if (end === -1) return { tags: [], body: text };
  const fm = text.slice(4, end);
  const body = text.slice(end + 4).replace(/^\n/, '');
  const tags = new Set();
  const tagsLine = fm.match(/^tags:\s*(.+)$/m);
  if (tagsLine) {
    const raw = tagsLine[1].trim();
    if (raw.startsWith('[')) {
      raw
        .slice(1, -1)
        .split(',')
        .map((t) => t.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
        .forEach((t) => tags.add(t));
    } else {
      raw
        .split(',')
        .map((t) => t.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean)
        .forEach((t) => tags.add(t));
    }
  }
  const listBlock = fm.match(/^tags:\s*\n((?:\s*-\s*.+\n?)+)/m);
  if (listBlock) {
    listBlock[1]
      .split('\n')
      .map((l) => l.replace(/^\s*-\s*/, '').trim().replace(/^["']|["']$/g, ''))
      .filter(Boolean)
      .forEach((t) => tags.add(t));
  }
  return { tags: [...tags], body };
}

function inlineTags(body) {
  const out = new Set();
  for (const m of body.matchAll(/(^|\s)#([A-Za-z0-9_\-/]+)/g)) {
    out.add(m[2]);
  }
  return [...out];
}

function extractWikiLinks(body) {
  const out = new Set();
  for (const m of body.matchAll(/\[\[([^\]|#]+?)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g)) {
    const target = m[1].trim();
    if (target) out.add(target);
  }
  return [...out];
}

async function main() {
  const files = await walkMarkdown(vaultPath);
  if (files.length === 0) {
    console.error(`no .md files found under ${vaultPath}`);
    process.exit(1);
  }
  console.log(`parsing ${files.length} markdown files...`);

  const parsed = [];
  for (const file of files) {
    const raw = await readFile(file, 'utf8');
    const { tags: fmTags, body } = parseFrontmatter(raw);
    const tags = [...new Set([...fmTags, ...inlineTags(body)])];
    const title = basename(file, '.md');
    const targets = extractWikiLinks(body);
    parsed.push({ title, tags, content: body.trim(), targets, file: relative(vaultPath, file) });
  }

  const titles = [...new Set(parsed.map((p) => p.title))];
  if (titles.length !== parsed.length) {
    console.warn('duplicate titles detected — later files will overwrite earlier ones via upsert');
  }

  console.log(`upserting ${parsed.length} notes...`);
  const { error: noteErr } = await supabase
    .from('notes')
    .upsert(
      parsed.map((p) => ({ title: p.title, tags: p.tags, content: p.content })),
      { onConflict: 'title' }
    );
  if (noteErr) throw noteErr;

  const { data: idRows, error: idErr } = await supabase.from('notes').select('id, title');
  if (idErr) throw idErr;
  const idByTitle = new Map(idRows.map((r) => [r.title, r.id]));

  const edges = [];
  let dangling = 0;
  for (const p of parsed) {
    const srcId = idByTitle.get(p.title);
    if (!srcId) continue;
    for (const target of p.targets) {
      const dstId = idByTitle.get(target);
      if (!dstId) {
        dangling += 1;
        continue;
      }
      if (srcId === dstId) continue;
      edges.push({ src: srcId, dst: dstId });
    }
  }

  console.log(`clearing existing links and inserting ${edges.length} (${dangling} dangling skipped)`);
  const { error: delErr } = await supabase.from('links').delete().neq('src', '00000000-0000-0000-0000-000000000000');
  if (delErr) throw delErr;
  if (edges.length > 0) {
    const { error: linkErr } = await supabase.from('links').upsert(edges, { onConflict: 'src,dst' });
    if (linkErr) throw linkErr;
  }

  console.log('import complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
