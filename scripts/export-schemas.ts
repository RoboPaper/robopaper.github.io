import { writeFileSync } from 'node:fs';
import { z } from 'zod';
import { editableSchema, indexes } from '../src/services/model.ts';

for (const [name, schema] of Object.entries({ ...indexes, editable: editableSchema })) {
  writeFileSync(new URL(`../../paper-library/schemas/${name}.schema.json`, import.meta.url), JSON.stringify(z.toJSONSchema(schema), null, 2) + '\n');
}
