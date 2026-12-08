/**
 * Capture the live fee pages back to plain text fixtures.
 *
 * The live fee checker (server/lib/universityFees.js) parses text, not HTML, so
 * re-baselining a university means saving its current page text and pointing the
 * parser tests at it. Run this when a source changes its layout:
 *
 *   node scripts/capture-fees.mjs            # every source
 *   node scripts/capture-fees.mjs aiub ewu   # only some
 *
 * Output: server/lib/__fixtures__/fees/<id>.txt (checked in, so tests never hit
 * the network).
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FEE_SOURCES } from '../server/lib/universityFees.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'server', 'lib', '__fixtures__', 'fees')

const wanted = process.argv.slice(2)
const ids = Object.keys(FEE_SOURCES).filter(
  (id) => (wanted.length === 0 || wanted.includes(id)) && FEE_SOURCES[id].parser
)

await mkdir(OUT, { recursive: true })

for (const id of ids) {
  const source = FEE_SOURCES[id]
  try {
    const { text, via } = await source.fetchPage()
    await writeFile(join(OUT, `${id}.txt`), text, 'utf8')
    console.log(`${id}: ${text.length} chars via ${via}`)
  } catch (err) {
    console.error(`${id}: FAILED — ${err.message}`)
  }
}
