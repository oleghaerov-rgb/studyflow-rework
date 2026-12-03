import { readFile, writeFile } from 'node:fs/promises'
import { compile } from 'json-schema-to-typescript'

const source = new URL('../../docs/openapi.json', import.meta.url)
const output = new URL('../src/api/schema.generated.ts', import.meta.url)
const { components: { schemas } } = JSON.parse(await readFile(source, 'utf8'))
const names = Object.keys(schemas)
const definitions = JSON.parse(JSON.stringify(schemas, (key, value) =>
  key === '$ref' ? value.replace(/^#\/components\/schemas\//, '#/definitions/') : value,
))
const result = await compile({
  type: 'object',
  properties: Object.fromEntries(names.map((name) => [name, { $ref: `#/definitions/${name}` }])),
  required: names,
  additionalProperties: false,
  definitions,
}, 'ApiSchemas', {
  bannerComment: '// Сгенерировано из docs/openapi.json командой npm run api:generate.',
  style: { singleQuote: true, semi: false },
})
await writeFile(output, result)
