// Refreshes src/data/champions.json from Riot's Data Dragon: npm run champions
import { writeFile } from 'node:fs/promises'

const HOST = 'https://ddragon.leagueoflegends.com'

async function getJson(path) {
  const response = await fetch(HOST + path)
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response.json()
}

const [version] = await getJson('/api/versions.json')
const { data } = await getJson(`/cdn/${version}/data/en_US/champion.json`)

const champions = Object.values(data)
  .map(({ id, name, tags }) => ({ id, name, tags }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
if (champions.length < 160) throw new Error(`Only ${champions.length} champions came back`)

const lines = champions.map((champion) => `    ${JSON.stringify(champion)}`).join(',\n')
await writeFile(
  new URL('../src/data/champions.json', import.meta.url),
  `{\n  "version": ${JSON.stringify(version)},\n  "champions": [\n${lines}\n  ]\n}\n`,
)
console.log(`${champions.length} champions from patch data ${version}`)
