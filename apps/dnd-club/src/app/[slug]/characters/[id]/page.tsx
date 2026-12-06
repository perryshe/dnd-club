import CharacterSheet from "@/components/character-sheet"

export default function Page({ params }: { params: { id: string } }) {
  return <CharacterSheet characterId={params.id} accentColor="amber-500" accentBorder="border-amber-500/30" />
}
