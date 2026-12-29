"""Regenerate src/components/previews/apothecary/data.ts from the game's JSON.

Usage:  python scripts/sync-apothecary-data.py <path to last-apothecary>
Copies only the brewing numbers (recipes, prices, times, trait/luck settings), never art.
"""
import json, pathlib, subprocess, sys

game = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '../last-apothecary')
d = json.loads((game / 'data/recipes.json').read_text(encoding='utf-8'))
c = json.loads((game / 'data/config.json').read_text(encoding='utf-8'))
try:
    rev = subprocess.run(['git', '-C', str(game), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip() or '?'
except OSError:
    rev = '?'

potions = {p['id']: p for p in d['potions']}
recipes = [{
    'id': r['id'], 'name': potions[r['id']]['name'], 'inputs': r['inputs'], 'time': r['job_time'],
    'price': potions[r['id']]['price'], 'tier': 2 if r['job_time'] > 5 else 1,
    'icon': potions[r['id']]['icon'].split('/')[-1].removesuffix('.png'),
} for r in d['recipes']['cauldron']]
traits = {t['id']: t['brew_speed_multiplier'] for t in c['worker']['traits']}
lk = c['lucky']

out = f'''/**
 * Generated from last-apothecary/data/recipes.json + data/config.json (commit {rev}).
 * Only the brewing numbers are copied: no art.
 * Refresh with: python scripts/sync-apothecary-data.py <path to last-apothecary>
 */

export const HERBS = {json.dumps([h['id'] for h in d['herbs']])} as const;
export type Herb = (typeof HERBS)[number];

export interface Recipe {{
  id: string;
  name: string;
  inputs: Partial<Record<Herb, number>>;
  /** seconds at the Cauldron, before trait speed-ups */
  time: number;
  /** base sale price in gold */
  price: number;
  tier: 1 | 2;
  /** the game's potion icon name; only used here to pick a liquid colour */
  icon: string;
}}

export const RECIPES: Recipe[] = {json.dumps(recipes, indent=2)};

/** Worker traits (config.json → worker.traits[].brew_speed_multiplier) */
export const BREW_SPEED = {{ none: 1, fast: {traits['fast']}, lucky: {traits['lucky']} }} as const;

/** config.json → lucky */
export const LUCKY = {{ brewChance: {lk['brew_chance']}, luckyPotionShare: {lk['lucky_potion_share']}, priceMultiplier: {lk['potion_price_multiplier']} }} as const;

/** config.json → inventory.herb_cap */
export const HERB_CAP = {c['inventory']['herb_cap']};
'''
dest = pathlib.Path(__file__).resolve().parent.parent / 'src/components/previews/apothecary/data.ts'
dest.write_text(out, encoding='utf-8')
print(f'wrote {dest} ({len(recipes)} recipes, commit {rev})')
