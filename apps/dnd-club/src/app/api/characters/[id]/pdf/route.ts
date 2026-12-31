import fs from "fs"
import path from "path"
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { generateCharacterPdf } from "@/lib/pdf-generator"
import { deriveCharacterSnapshot } from "@/lib/character-derivation"

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params

    const character = await prisma.character.findUnique({ where: { id } })
    if (!character) {
      return new NextResponse("Character not found", { status: 404 })
    }

    const publicDir = path.join(process.cwd(), "public")
    const pdfTemplatePath = path.join(publicDir, "5E_CharacterSheet_Fillable.pdf")
    const fontPath = path.join(publicDir, "NotoSans-Regular.ttf")
    if (!fs.existsSync(pdfTemplatePath)) {
      return new NextResponse(
        `Template not found at: ${pdfTemplatePath}`,
        { status: 500 }
      )
    }

    const derived = deriveCharacterSnapshot(character)
    const sheet = (character.sheet ?? {}) as Record<string, any>
    const pdfBytes = await generateCharacterPdf(
      {
        name: character.name,
        race: character.race,
        class: character.class,
        level: character.level,
        background: character.background,
        alignment: character.alignment,
        experiencePoints: character.experiencePoints,
        hp: character.hp,
        maxHp: character.maxHp,
        tempHp: character.tempHp,
        ac: derived.ac,
        initiative: character.initiative,
        speed: character.speed,
        proficiencyBonus: derived.pb,
        inspiration: character.inspiration,
        hitDice: character.hitDice,
        hitDiceTotal: character.hitDiceTotal,
        equipment: character.equipment,
        gold: character.gold,
        backstory: character.backstory,
        notes: character.notes,
        stats: derived.effectiveStats,
        sheet: {
          ...sheet,
          attacks: derived.weaponAttacks.map((a) => ({ name: a.name, atkBonus: a.atkBonus, damage: a.damage, type: a.type })),
          spellcastingAbility: derived.spellcastingAbility,
          spellSaveDc: derived.spellSaveDc,
          spellAttackBonus: derived.spellAttackBonus,
        },
      },
      pdfTemplatePath,
      fontPath,
    )

    const safeName = character.name.replace(/[^a-zA-Z0-9]/g, "_")
    const utf8Name = encodeURIComponent(character.name).replace(/%20/g, "_")
    return new NextResponse(pdfBytes as any, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}.pdf"; filename*=UTF-8''${utf8Name}.pdf`,
      },
    })
  } catch (error) {
    console.error("PDF generation error:", error)
    return new NextResponse(
      `PDF generation failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      { status: 500 },
    )
  }
}
