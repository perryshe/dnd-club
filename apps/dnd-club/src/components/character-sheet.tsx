import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Trash2, Pencil, ArrowRightLeft, FileDown, Copy } from "lucide-react"
import { deleteCharacter, transferCharacter } from "@/lib/character-actions"
import { copyCharacterToCampaign } from "@/lib/oneshot-actions"
import { abilityModifier, formatMod, ABILITY_NAMES, ABILITY_FULL_NAMES, SKILL_LABELS, SKILL_ABILITY } from "@/lib/character-utils"
import MobileCharacterSheet from "@/components/character-sheet-mobile"
import CollapsibleCard from "@/components/collapsible-card"
import {
  normalizeInventory,
  inventoryWeight,
  itemWeight,
  formatWeight,
} from "@/lib/inventory"
import {
  legacySpellsToEntries,
  normalizeSpellEntries,
  groupSpellsByLevel,
  spellLevelLabel,
} from "@/lib/dnd-spells"
import HeroStars from "@/components/hero-stars"
import { getRecentSessions, heroStarInfo } from "@/lib/hero-stars"
import { getCatalogItems, getCatalogSpells } from "@/lib/catalog"

export default async function CharacterSheet({
  characterId,
  accentColor = "red-500",
  accentBorder = "border-red-500/30",
}: {
  characterId: string
  accentColor?: string
  accentBorder?: string
}) {
  const session = await auth()
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true, user: true },
  })
  if (!character) notFound()

  const isSAdmin = session?.user?.role === "sadmin"
  const users = isSAdmin ? await prisma.user.findMany({ orderBy: { name: "asc" } }) : []

  const recentSessions = await getRecentSessions(character.campaignId)
  const heroStars = heroStarInfo(character, recentSessions)

  const headersList = await headers()
  const ua = headersList.get("user-agent") || ""
  const isMobile = /mobile|android|iphone|ipad|ipod|webos|blackberry|iemobile|opera mini/i.test(ua)
  if (isMobile) {
    const [catalogItems, catalogSpells] = await Promise.all([
      getCatalogItems(),
      getCatalogSpells(),
    ])
    return (
      <MobileCharacterSheet
        character={character}
        currentUserId={session?.user?.id}
        isOwner={session?.user?.id === character.userId}
        isAdmin={!!session && (session.user.role === "admin" || session.user.role === "sadmin")}
        accentColor={accentColor}
        accentBorder={accentBorder}
        heroStars={heroStars}
        catalogItems={catalogItems}
        catalogSpells={catalogSpells}
      />
    )
  }

  const stats = character.stats as Record<string, number>
  const sheet = character.sheet as Record<string, any>
  const pb = character.proficiencyBonus

  const savingThrows = (sheet?.savingThrows || {}) as Record<string, boolean>
  const skillProfs = (sheet?.skills || {}) as Record<string, boolean>
  const attacks = (sheet?.attacks || []) as { name: string; atkBonus: string; damage: string; type: string }[]
  const storedSpells = normalizeSpellEntries(sheet?.spellEntries)
  const spellEntries = storedSpells.length > 0 ? storedSpells : legacySpellsToEntries(sheet?.spells)
  const canDelete = session?.user?.role === "admin" || session?.user?.role === "sadmin" || session?.user?.id === character.userId
  const equipment = character.equipment ? character.equipment.split("\n").filter(Boolean) : []
  const inventory = normalizeInventory(character.inventory)
  const gold = character.gold ?? 0

  const canCopy = canDelete
  const copyTargets = canCopy
    ? await prisma.campaign.findMany({
        where: {
          id: { not: character.campaignId },
          OR: [{ kind: "campaign" }, { kind: "oneshot", status: "approved" }],
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, kind: true },
      })
    : []

  const sectionCard = `bg-slate-800 rounded-xl p-6 border ${accentBorder}`

  return (
    <>
      <header className="container mx-auto px-4 py-8">
        <Link
          href={`/${character.campaign.slug}`}
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition"
        >
          <ArrowLeft size={20} />
          К персонажам
        </Link>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {character.avatarUrl ? (
              <img src={character.avatarUrl} alt="" className="w-16 h-16 rounded-full object-cover bg-slate-700" />
            ) : (
              <div className="w-16 h-16 rounded-full bg-slate-700 flex items-center justify-center text-slate-400 text-2xl font-bold shrink-0">
                {character.name[0]}
              </div>
            )}
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-4xl font-bold">{character.name}</h1>
                <HeroStars stars={heroStars.stars} active={heroStars.active} />
              </div>
            <p className="text-slate-400 text-lg">
              {character.race} {character.class} • Уровень {character.level}
              {character.background && ` • ${character.background}`}
              {character.alignment && ` • ${character.alignment}`}
            </p>
            {character.experiencePoints > 0 && (
              <p className="text-sm text-slate-500">Опыт: {character.experiencePoints}</p>
            )}
          </div>
        </div>
        {(canDelete || character.userId === session?.user?.id) && (
          <div className="flex items-center gap-3">
            <Link
              href="/guide"
              className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg transition"
            >
              Гайд
            </Link>
            <a
              href={`/api/characters/${character.id}/pdf`}
              download={`${character.name}.pdf`}
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-600 px-4 py-2 rounded-lg transition"
            >
              <FileDown size={18} />
              PDF
            </a>
            <Link
              href={`/${character.campaign.slug}/characters/${character.id}/edit`}
              className="flex items-center gap-2 bg-slate-600 hover:bg-slate-500 px-4 py-2 rounded-lg transition"
            >
              <Pencil size={18} />
              Редактировать
            </Link>
            {canDelete && (
              <form
                action={async () => {
                  "use server"
                  await deleteCharacter(character.id)
                }}
              >
                <button className="flex items-center gap-2 bg-red-800 hover:bg-red-700 px-4 py-2 rounded-lg transition">
                  <Trash2 size={18} />
                  Удалить
                </button>
              </form>
            )}
          </div>
        )}
      </div>
      {isSAdmin && (
        <div className="pt-4 border-t border-amber-600/30">
          <form
            action={transferCharacter.bind(null, character.id)}
            className="flex items-end gap-3 flex-wrap"
          >
            <div>
              <label className="block text-xs text-slate-400 mb-1">Передать персонажа</label>
              <select
                name="userId"
                defaultValue={character.userId}
                className="bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white min-w-[200px]"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.schoolNick || u.email})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 bg-amber-700 hover:bg-amber-600 px-4 py-2 rounded-lg transition text-sm"
            >
                <ArrowRightLeft size={16} />
              Передать
            </button>
          </form>
        </div>
      )}
      {canCopy && copyTargets.length > 0 && (
        <div className="mt-4 border-t border-slate-700/50 pt-4">
          <form
            action={copyCharacterToCampaign.bind(null, character.id)}
            className="flex flex-wrap items-end gap-3"
          >
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Скопировать героя в кампанию
              </label>
              <select
                name="targetCampaignId"
                required
                defaultValue=""
                className="min-w-[220px] rounded-lg border border-slate-600 bg-slate-700 px-3 py-2 text-sm text-white"
              >
                <option value="" disabled>Выберите кампанию</option>
                {copyTargets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}{target.kind === "oneshot" ? " (вылазка)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-slate-600 px-4 py-2 text-sm transition hover:bg-slate-500"
            >
              <Copy size={16} />
              Скопировать
            </button>
          </form>
          <p className="mt-1 text-xs text-slate-500">
            Создастся отдельная копия героя, оригинал останется в этой кампании.
          </p>
        </div>
      )}
    </header>

      <main className="container mx-auto px-4 pb-16 space-y-6">
        <div className="grid lg:grid-cols-5 gap-4">
          <div className={`${sectionCard} text-center`}>
            <div className="text-xs text-slate-400 uppercase">КД</div>
            <div className={`text-3xl font-bold ${accentColor.replace("500", "400")}`}>{character.ac}</div>
          </div>
          <div className={`${sectionCard} text-center`}>
            <div className="text-xs text-slate-400 uppercase">HP</div>
            <div className={character.hp >= character.maxHp ? "text-3xl font-bold text-green-400" : character.hp <= character.maxHp * 0.3 ? "text-3xl font-bold text-red-400" : "text-3xl font-bold text-yellow-400"}>{character.hp}</div>
            <div className="text-xs text-slate-500">/ {character.maxHp}</div>
          </div>
          <div className={`${sectionCard} text-center`}>
            <div className="text-xs text-slate-400 uppercase">Врем. HP</div>
            <div className="text-3xl font-bold text-slate-300">{character.tempHp || 0}</div>
          </div>
          <div className={`${sectionCard} text-center`}>
            <div className="text-xs text-slate-400 uppercase">Инициатива</div>
            <div className="text-3xl font-bold text-slate-300">
              {formatMod(character.initiative || abilityModifier(stats.dex ?? 10))}
            </div>
          </div>
          <div className={`${sectionCard} text-center`}>
            <div className="text-xs text-slate-400 uppercase">Скорость</div>
            <div className="text-3xl font-bold text-slate-300">{character.speed}</div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-6">
            <CollapsibleCard title="Характеристики" className={sectionCard}>
              <div className="space-y-2">
                {["str", "dex", "con", "int", "wis", "cha"].map((key) => {
                  const score = stats[key] ?? 10
                  const mod = abilityModifier(score)
                  return (
                    <div key={key} className="flex items-center justify-between p-2 rounded-lg bg-slate-900/50">
                      <span className="font-semibold text-slate-300 w-12">{ABILITY_NAMES[key]}</span>
                      <span className="text-2xl font-bold text-white w-10 text-center">{score}</span>
                      <span className={`text-lg font-bold w-8 text-center ${mod >= 0 ? "text-green-400" : "text-red-400"}`}>{formatMod(mod)}</span>
                    </div>
                  )
                })}
              </div>
            </CollapsibleCard>

            <CollapsibleCard title="Спасброски" className={sectionCard}>
              <div className="space-y-1">
                {["str", "dex", "con", "int", "wis", "cha"].map((key) => {
                  const score = stats[key] ?? 10
                  const mod = abilityModifier(score)
                  const proficient = savingThrows[key]
                  const total = proficient ? mod + pb : mod
                  return (
                    <div key={key} className="flex items-center gap-3 py-1">
                      {proficient ? (
                        <span className="w-5 h-5 rounded-full bg-amber-600 flex items-center justify-center text-xs font-bold">В</span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-xs text-slate-500">-</span>
                      )}
                      <span className={`w-8 text-center font-mono text-sm font-bold ${total >= 0 ? "text-green-400" : "text-red-400"}`}>{formatMod(total)}</span>
                      <span className="text-sm text-slate-300">{ABILITY_FULL_NAMES[key]}</span>
                    </div>
                  )
                })}
              </div>
            </CollapsibleCard>

            <CollapsibleCard title="Навыки" className={sectionCard}>
              <div className="space-y-1">
                {Object.entries(SKILL_LABELS).map(([key, label]) => {
                  const score = stats[SKILL_ABILITY[key]] ?? 10
                  const mod = abilityModifier(score)
                  const proficient = skillProfs[key]
                  const total = proficient ? mod + pb : mod
                  return (
                    <div key={key} className="flex items-center gap-3 py-0.5">
                      {proficient ? (
                        <span className="w-4 h-4 rounded-full bg-amber-600 flex items-center justify-center text-[10px] font-bold">В</span>
                      ) : (
                        <span className="w-4 h-4 rounded-full bg-slate-700" />
                      )}
                      <span className={`w-8 text-center font-mono text-sm ${total >= 0 ? "text-green-400" : "text-red-400"}`}>{formatMod(total)}</span>
                      <span className="text-sm text-slate-300">{label}</span>
                    </div>
                  )
                })}
              </div>
              <div className="mt-4 pt-3 border-t border-slate-700">
                <span className="text-sm text-slate-400">Пассивная Внимательность: </span>
                <span className="font-bold text-amber-400">{sheet?.passivePerception ?? (10 + abilityModifier(stats.wis ?? 10))}</span>
              </div>
            </CollapsibleCard>
          </div>

          <div className="space-y-6">
            <CollapsibleCard title="Боевые х-ки" className={sectionCard}>
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-slate-400">HP</span><span className={character.hp >= character.maxHp ? "font-bold text-green-400" : character.hp <= character.maxHp * 0.3 ? "font-bold text-red-400" : "font-bold text-yellow-400"}>{character.hp} / {character.maxHp}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Временные HP</span><span className="font-bold">{character.tempHp || 0}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Кость хитов</span><span className="font-bold">{character.hitDice} ({character.hitDiceTotal})</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Бонус мастерства</span><span className="font-bold text-amber-400">{formatMod(pb)}</span></div>
                <div className="flex justify-between"><span className="text-slate-400">Вдохновение</span><span className="font-bold">{character.inspiration ? "✓ Есть" : "—"}</span></div>
                {character.alignment && <div className="flex justify-between"><span className="text-slate-400">Мировоззрение</span><span className="font-bold">{character.alignment}</span></div>}
              </div>
            </CollapsibleCard>

            <CollapsibleCard title="Спасброски от смерти" className={sectionCard}>
              <div className="flex gap-8">
                <div><span className="text-sm text-slate-400">Успехи: </span>{[0, 1, 2].map((i) => (<span key={i} className={`inline-block w-5 h-5 rounded-full mx-1 ${i < (sheet?.deathSaveSuccesses ?? 0) ? "bg-green-600" : "border border-slate-600"}`} />))}</div>
                <div><span className="text-sm text-slate-400">Провалы: </span>{[0, 1, 2].map((i) => (<span key={i} className={`inline-block w-5 h-5 rounded-full mx-1 ${i < (sheet?.deathSaveFailures ?? 0) ? "bg-red-600" : "border border-slate-600"}`} />))}</div>
              </div>
            </CollapsibleCard>

            {attacks.length > 0 && (
              <CollapsibleCard title="Атаки" className={sectionCard}>
                <div className="space-y-2">
                  {attacks.map((atk, i) => (
                    <div key={i} className="flex justify-between items-center p-2 bg-slate-900/50 rounded-lg">
                      <div><div className="font-semibold">{atk.name}</div><div className="text-xs text-slate-400">{atk.type}</div></div>
                      <div className="text-right"><div className="text-sm font-mono text-green-400">{atk.atkBonus}</div><div className="text-xs text-slate-400">{atk.damage}</div></div>
                    </div>
                  ))}
                </div>
              </CollapsibleCard>
            )}

            {(sheet?.featuresAndTraits) && (
              <CollapsibleCard title="Особенности и черты" className={sectionCard}>
                <p className="text-slate-300 whitespace-pre-wrap">{sheet.featuresAndTraits}</p>
              </CollapsibleCard>
            )}

            {spellEntries.length > 0 && (
              <CollapsibleCard title="Магия" className={sectionCard}>
                {sheet?.spellcastingAbility && (
                  <div className="grid grid-cols-3 gap-2 mb-4 text-sm">
                    <div><span className="text-slate-400">Х-ка: </span>{sheet.spellcastingAbility}</div>
                    <div><span className="text-slate-400">DC: </span>{sheet.spellSaveDc}</div>
                    <div><span className="text-slate-400">Бонус: </span>{sheet.spellAttackBonus}</div>
                  </div>
                )}
                <div className="space-y-4">
                  {groupSpellsByLevel(spellEntries).map((group) => (
                    <div key={group.level}>
                      <h3 className="text-sm font-semibold text-slate-400 mb-1">
                        {spellLevelLabel(group.level)}
                      </h3>
                      <div className="space-y-2">
                        {group.spells.map((spell) => (
                          <div key={spell.id} className="rounded-lg bg-slate-900/50 p-2">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-semibold text-slate-200">{spell.name}</span>
                              {spell.school && (
                                <span className="text-xs text-slate-500">{spell.school}</span>
                              )}
                              {spell.url && (
                                <a
                                  href={spell.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-cyan-300 hover:text-cyan-200"
                                >
                                  ссылка
                                </a>
                              )}
                            </div>
                            {spell.description && (
                              <p className="mt-1 text-xs text-slate-400 whitespace-pre-wrap">
                                {spell.description}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </CollapsibleCard>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2 lg:col-span-2 items-start">
            <CollapsibleCard title="Золото и инвентарь" className={sectionCard}>
              <div className="mb-3 flex items-center justify-between rounded-lg bg-amber-950/30 border border-amber-800/30 px-3 py-2">
                <span className="text-sm text-slate-400">Золото</span>
                <span className="text-lg font-bold text-amber-400">{gold} зм</span>
              </div>

              {inventory.length > 0 ? (
                <ul className="space-y-1">
                  {inventory.map((item) => (
                    <li key={item.id} className="text-sm text-slate-300">
                      <span className="font-semibold">{item.name}</span>
                      {item.qty > 1 && <span className="text-slate-500"> ×{item.qty}</span>}
                      {item.weight > 0 && (
                        <span className="text-slate-500"> · {formatWeight(itemWeight(item))}</span>
                      )}
                      {item.note && <span className="text-slate-500"> — {item.note}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500 text-sm">Инвентарь пуст</p>
              )}
              <p className="mt-3 text-right text-sm text-slate-300">
                Общий вес:{" "}
                <span className="font-bold text-amber-300">
                  {formatWeight(inventoryWeight(inventory, gold))}
                </span>
              </p>
            </CollapsibleCard>

            <CollapsibleCard title="Снаряжение" className={sectionCard}>
              {equipment.length > 0 ? (
                <ul className="list-disc list-inside text-sm text-slate-300 space-y-1">{equipment.map((item, i) => <li key={i}>{item}</li>)}</ul>
              ) : (
                <p className="text-slate-500 text-sm">Нет снаряжения</p>
              )}
            </CollapsibleCard>

            {character.notes && (
              <CollapsibleCard title="Заметки" className={sectionCard}>
                <p className="text-slate-300 whitespace-pre-wrap text-sm">{character.notes}</p>
              </CollapsibleCard>
            )}

            <CollapsibleCard title="Характер" className={sectionCard}>
              <div className="space-y-4">
                {sheet?.personalityTraits && <div><h3 className="text-xs font-semibold text-slate-500 uppercase">Черты характера</h3><p className="text-sm text-slate-300 whitespace-pre-wrap">{sheet.personalityTraits}</p></div>}
                {sheet?.ideals && <div><h3 className="text-xs font-semibold text-slate-500 uppercase">Идеалы</h3><p className="text-sm text-slate-300 whitespace-pre-wrap">{sheet.ideals}</p></div>}
                {sheet?.bonds && <div><h3 className="text-xs font-semibold text-slate-500 uppercase">Привязанности</h3><p className="text-sm text-slate-300 whitespace-pre-wrap">{sheet.bonds}</p></div>}
                {sheet?.flaws && <div><h3 className="text-xs font-semibold text-slate-500 uppercase">Слабости</h3><p className="text-sm text-slate-300 whitespace-pre-wrap">{sheet.flaws}</p></div>}
                {!sheet?.personalityTraits && !sheet?.ideals && !sheet?.bonds && !sheet?.flaws && <p className="text-slate-500 text-sm">Не указано</p>}
              </div>
            </CollapsibleCard>

            {character.backstory && (
              <CollapsibleCard title="Предыстория" className={sectionCard}>
                <p className="text-slate-300 whitespace-pre-wrap text-sm">{character.backstory}</p>
              </CollapsibleCard>
            )}
          </div>
        </div>
      </main>
    </>
  )
}
