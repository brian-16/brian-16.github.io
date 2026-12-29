/**
 * Generated from last-apothecary/data/recipes.json + data/config.json (commit 1ec29a2).
 * Only the brewing numbers are copied: no art.
 * Refresh with: python scripts/sync-apothecary-data.py <path to last-apothecary>
 */

export const HERBS = ["Mint", "Root", "Bloom", "Lavender", "Ginger", "Raspberry", "Tea", "Coffee", "Grape", "Hops", "Pineapple", "Rhubarb", "Tulip"] as const;
export type Herb = (typeof HERBS)[number];

export interface Recipe {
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
}

export const RECIPES: Recipe[] = [
  {
    "id": "healing_draught",
    "name": "Healing Draught",
    "inputs": {
      "Mint": 1,
      "Bloom": 1
    },
    "time": 5.0,
    "price": 14,
    "tier": 1,
    "icon": "potion_red"
  },
  {
    "id": "strength_tonic",
    "name": "Strength Tonic",
    "inputs": {
      "Root": 2
    },
    "time": 5.0,
    "price": 18,
    "tier": 1,
    "icon": "potion_orange"
  },
  {
    "id": "basic_sludge",
    "name": "Basic Sludge",
    "inputs": {
      "Mint": 1
    },
    "time": 5.0,
    "price": 6,
    "tier": 1,
    "icon": "potion_green"
  },
  {
    "id": "calming_draught",
    "name": "Calming Draught",
    "inputs": {
      "Lavender": 2
    },
    "time": 5.0,
    "price": 22,
    "tier": 1,
    "icon": "potion_purple"
  },
  {
    "id": "fire_tonic",
    "name": "Fire Tonic",
    "inputs": {
      "Ginger": 1,
      "Root": 1
    },
    "time": 5.0,
    "price": 26,
    "tier": 1,
    "icon": "potion_yellow"
  },
  {
    "id": "berry_elixir",
    "name": "Berry Elixir",
    "inputs": {
      "Raspberry": 1,
      "Bloom": 1
    },
    "time": 5.0,
    "price": 30,
    "tier": 1,
    "icon": "potion_pink"
  },
  {
    "id": "tea_cordial",
    "name": "Tea Cordial",
    "inputs": {
      "Tea": 1,
      "Mint": 1
    },
    "time": 5.0,
    "price": 28,
    "tier": 1,
    "icon": "potion_teal"
  },
  {
    "id": "phoenix_draught",
    "name": "Phoenix Draught",
    "inputs": {
      "Pineapple": 1,
      "Ginger": 1,
      "Bloom": 1
    },
    "time": 8.0,
    "price": 58,
    "tier": 2,
    "icon": "phoenix_draught"
  },
  {
    "id": "midnight_brew",
    "name": "Midnight Brew",
    "inputs": {
      "Grape": 1,
      "Lavender": 1,
      "Tea": 1
    },
    "time": 8.0,
    "price": 60,
    "tier": 2,
    "icon": "midnight_brew"
  },
  {
    "id": "vigor_vial",
    "name": "Vigor Vial",
    "inputs": {
      "Coffee": 1,
      "Mint": 1,
      "Root": 1
    },
    "time": 8.0,
    "price": 52,
    "tier": 2,
    "icon": "vigor_vial"
  },
  {
    "id": "duality_tonic",
    "name": "Duality Tonic",
    "inputs": {
      "Rhubarb": 1,
      "Raspberry": 1,
      "Tea": 1
    },
    "time": 8.0,
    "price": 62,
    "tier": 2,
    "icon": "duality_tonic"
  },
  {
    "id": "tulip_charm",
    "name": "Tulip Charm",
    "inputs": {
      "Tulip": 1,
      "Bloom": 1,
      "Mint": 1
    },
    "time": 8.0,
    "price": 55,
    "tier": 2,
    "icon": "tulip_charm"
  },
  {
    "id": "vintners_philter",
    "name": "Vintner's Philter",
    "inputs": {
      "Grape": 1,
      "Hops": 1,
      "Lavender": 1
    },
    "time": 8.0,
    "price": 66,
    "tier": 2,
    "icon": "vintners_philter"
  },
  {
    "id": "golden_ale",
    "name": "Golden Ale",
    "inputs": {
      "Hops": 1,
      "Coffee": 1,
      "Root": 1
    },
    "time": 8.0,
    "price": 64,
    "tier": 2,
    "icon": "golden_ale"
  }
];

/** Worker traits (config.json → worker.traits[].brew_speed_multiplier) */
export const BREW_SPEED = { none: 1, fast: 1.75, lucky: 1.0 } as const;

/** config.json → lucky */
export const LUCKY = { brewChance: 0.35, luckyPotionShare: 0.5, priceMultiplier: 1.75 } as const;

/** config.json → inventory.herb_cap */
export const HERB_CAP = 50;
