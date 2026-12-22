import { readdirSync, readFileSync } from 'node:fs';

const dir = new URL('../src/content/principles/', import.meta.url);

/** Essential principles from the content files, sorted the way the audit pages sort them. */
export const essentialPrinciples = readdirSync(dir)
  .filter((file) => file.endsWith('.md'))
  .map((file) => ({ id: file.replace('.md', ''), text: readFileSync(new URL(file, dir), 'utf8') }))
  .filter(({ text }) => /^essential: true$/m.test(text))
  .map(({ id, text }) => {
    const field = (name: string) => text.match(new RegExp(`^${name}: "(.*)"$`, 'm'))![1];
    return { id, title: field('title'), category: field('category') as any, summary: field('summary') };
  })
  .sort((a, b) => a.title.localeCompare(b.title));
