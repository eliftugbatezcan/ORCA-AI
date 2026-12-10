// URETILMIS DOSYA - elle duzenleme. Kaynak: scripts/build_fixtures.py
// Veri build'e gomulur; file:// altinda fetch gerekmez (K-1 / K-4).
import bundle from './bundle.json'
import type { Manifest, Scenario, SeriesFile } from '../types/schema'

export const manifest = bundle.manifest as unknown as Manifest
export const scenarios = bundle.scenarios as unknown as Record<string, Scenario>
export const series = bundle.series as unknown as Record<string, Record<string, SeriesFile | null>>
