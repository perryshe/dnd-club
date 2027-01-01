"use client"

import CharacterForm from "@/components/character-form"
import type {
  CatalogAbility,
  CatalogBackground,
  CatalogClass,
  CatalogFeature,
  CatalogItem,
  CatalogRace,
  CatalogSpell,
  CatalogSubclass,
} from "@/lib/catalog-types"

export default function CreateCharacterForm({
  catalogItems,
  catalogSpells,
  catalogAbilities,
  catalogRaces,
  catalogClasses,
  backgrounds = [],
  subclasses = [],
  features = [],
}: {
  catalogItems: CatalogItem[]
  catalogSpells: CatalogSpell[]
  catalogAbilities: CatalogAbility[]
  catalogRaces?: CatalogRace[]
  catalogClasses?: CatalogClass[]
  backgrounds?: CatalogBackground[]
  subclasses?: CatalogSubclass[]
  features?: CatalogFeature[]
}) {
  return (
    <CharacterForm
      slug="shards"
      catalogItems={catalogItems}
      catalogSpells={catalogSpells}
      catalogAbilities={catalogAbilities}
      catalogRaces={catalogRaces}
      catalogClasses={catalogClasses}
      catalogBackgrounds={backgrounds}
      catalogSubclasses={subclasses}
      catalogFeatures={features}
      inputClass="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-purple-500 outline-none"
      btnClass="bg-purple-600"
      btnHoverClass="hover:bg-purple-700"
    />
  )
}
