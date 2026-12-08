"use client"

import CharacterForm from "@/components/character-form"
import type { CatalogItem, CatalogSpell } from "@/lib/catalog-types"

export default function CreateCharacterForm({
  catalogItems,
  catalogSpells,
}: {
  catalogItems: CatalogItem[]
  catalogSpells: CatalogSpell[]
}) {
  return (
    <CharacterForm
      slug="dead-band"
      catalogItems={catalogItems}
      catalogSpells={catalogSpells}
      inputClass="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:border-red-500 outline-none"
      btnClass="bg-red-600"
      btnHoverClass="hover:bg-red-700"
    />
  )
}
