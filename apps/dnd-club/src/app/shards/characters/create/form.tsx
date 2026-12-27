"use client"

import CharacterForm from "@/components/character-form"
import type { CatalogAbility, CatalogItem, CatalogSpell } from "@/lib/catalog-types"

export default function CreateCharacterForm({
  catalogItems,
  catalogSpells,
  catalogAbilities,
}: {
  catalogItems: CatalogItem[]
  catalogSpells: CatalogSpell[]
  catalogAbilities: CatalogAbility[]
}) {
  return (
    <CharacterForm
      slug="shards"
      catalogItems={catalogItems}
      catalogSpells={catalogSpells}
      catalogAbilities={catalogAbilities}
      inputClass="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-purple-500 outline-none"
      btnClass="bg-purple-600"
      btnHoverClass="hover:bg-purple-700"
    />
  )
}
