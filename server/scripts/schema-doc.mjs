// Writes docs/planning/2-database-schema.md from cloud/schema.js
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { classes } = createRequire(import.meta.url)('../../cloud/schema.js');
const type = (t) => (t[0] === '*' ? `Pointer → ${t.slice(1)}` : t);
let md = `# 2. Database schema (Back4App)

Generated from \`cloud/schema.js\` with \`npm run schema-doc\`. Do not edit by hand.
Every class also has \`objectId\`, \`createdAt\`, \`updatedAt\` and \`ACL\`.

\`\`\`mermaid
erDiagram
  _User ||--|| UserPreferences : has
  _User ||--o{ Trip : owns
  _User ||--o{ TripMember : "is member"
  _User ||--o{ Favorite : saves
  _User ||--o{ Notification : receives
  _User ||--o{ DeviceToken : registers
  Destination ||--o{ Attraction : contains
  Destination ||--o{ Trip : "is visited in"
  Destination ||--o{ Favorite : "saved as"
  Attraction ||--o{ Favorite : "saved as"
  Attraction ||--o{ Activity : "is stop in"
  Trip ||--o{ TripMember : has
  Trip ||--o{ ItineraryDay : has
  ItineraryDay ||--o{ Activity : has
  Trip ||--o{ Expense : has
  Trip ||--o{ PackingItem : has
  Trip ||--o{ Notification : about
\`\`\`
`;
for (const [name, c] of Object.entries(classes)) {
  md += `\n## ${name}\n${c.about}  \n**Row access:** ${c.access}. **Client writes:** ${name === '_User' ? 'own row only' : 'none'}.\n\n| Field | Type | Notes |\n|---|---|---|\n`;
  for (const [f, [t, d]] of Object.entries(c.fields)) md += `| ${f} | ${type(t)} | ${d} |\n`;
  if (c.indexes) md += `\nIndexes: ${Object.values(c.indexes).map((i) => `\`${JSON.stringify(i).replace(/"/g, '')}\``).join(', ')}\n`;
}
writeFileSync(new URL('../../docs/planning/2-database-schema.md', import.meta.url), md);
console.log('Wrote schema doc:', Object.keys(classes).length, 'classes');
