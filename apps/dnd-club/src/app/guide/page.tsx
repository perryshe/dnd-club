import Link from "next/link"
import { ArrowLeft, Dices } from "lucide-react"
import CollapsibleCard from "@/components/collapsible-card"
import GuideTrainer from "./guide-trainer"

export const metadata = {
  title: "Гайд для новичков — d21 Club",
  description: "Как кидать кубики, что прибавлять и как читать лист персонажа.",
}

const card = "bg-slate-900 rounded-xl p-4 border border-slate-800"

type CellTone = "empty" | "start" | "move" | "dash" | "pit" | "mud" | "land" | "fall"
type GridCell = { label?: string; tone?: CellTone }

const toneStyles: Record<CellTone, string> = {
  empty: "border-slate-700/70 bg-slate-900 text-slate-600",
  start: "border-amber-400/70 bg-amber-500/20 text-amber-200",
  move: "border-emerald-500/60 bg-emerald-500/20 text-emerald-200",
  dash: "border-cyan-500/60 bg-cyan-500/20 text-cyan-200",
  pit: "border-red-900/70 bg-red-950/60 text-red-400",
  mud: "border-yellow-800/70 bg-yellow-950/60 text-yellow-500",
  land: "border-emerald-400/80 bg-emerald-500/30 text-emerald-100",
  fall: "border-orange-800/70 bg-orange-950/60 text-orange-300",
}

function repeatCell(count: number, tone: CellTone, label?: string): GridCell[] {
  return Array.from({ length: count }, () => (label ? { label, tone } : { tone }))
}

function CellBoard({ cols, cells }: { cols: number; cells: GridCell[] }) {
  return (
    <div
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${cols}, 1.75rem)` }}
      aria-hidden="true"
    >
      {cells.map((cell, index) => (
        <div
          key={index}
          className={`flex h-7 w-7 items-center justify-center rounded border font-mono text-[10px] ${
            toneStyles[cell.tone ?? "empty"]
          }`}
        >
          {cell.label}
        </div>
      ))}
    </div>
  )
}

export default function GuidePage() {
  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="container mx-auto max-w-3xl px-4 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition text-sm"
        >
          <ArrowLeft size={18} />
          На главную
        </Link>

        <div className="flex items-start gap-3 mb-2">
          <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-800/40 text-amber-400">
            <Dices size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black">Как играть</h1>
            <p className="text-slate-400 mt-1 text-sm sm:text-base">
              Короткий гайд: какой кубик брать, что прибавлять и что значит число на листе.
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 mb-6">
          Страница открыта без входа. Примеры общие для D&amp;D и похожих систем.
        </p>

        <div className="space-y-3">
          <CollapsibleCard title="0. Движение: клетки, прыжки, падение" className={card}>
            <p className="text-sm text-slate-300">
              Бой и погони удобно считать <b>клетками</b>. Одна клетка — <b>5 футов</b> (≈1,5 м).
              Скорость 30 футов = <b>6 клеток</b> за ход. Движение можно разбивать: подойти,
              ударить, отойти. Выход из зоны досягаемости врага даёт ему атаку по возможности.
            </p>

            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-slate-950/60 text-xs font-mono uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-left">Что делает герой</th>
                    <th className="px-3 py-2 text-left">Цена</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Обычная клетка", "5 фт"],
                    ["Труднопроходимая: грязь, обломки, лестница", "10 фт за клетку"],
                    ["Ползком, лазание, плавание", "10 фт за клетку"],
                    ["Встать из положения лёжа", "половина скорости"],
                    ["Рывок (Dash)", "+ вся скорость ещё раз"],
                    ["Прыжок в длину с разбега (≥10 фт)", "до СИЛ футов"],
                    ["Прыжок в длину с места", "половина от прыжка с разбега"],
                    ["Прыжок в высоту с разбега", "3 + мод. СИЛ футов"],
                    ["Падение", "1d6 за 10 фт, максимум 20d6"],
                  ].map(([action, cost]) => (
                    <tr key={action} className="border-t border-slate-800/70">
                      <td className="px-3 py-1.5 text-slate-300">{action}</td>
                      <td className="px-3 py-1.5 font-mono text-amber-300">{cost}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 space-y-6">
              <div>
                <div className="text-sm font-semibold text-slate-100">Ход и рывок</div>
                <p className="text-xs text-slate-500">
                  Зелёные клетки — обычный ход, голубые — рывок. «Т» — герой.
                </p>
                <div className="mt-2 space-y-2 overflow-x-auto pb-1">
                  <div>
                    <CellBoard
                      cols={10}
                      cells={[{ label: "Т", tone: "start" }, ...repeatCell(6, "move"), ...repeatCell(3, "empty")]}
                    />
                    <p className="mt-1 text-xs text-slate-500">30 футов = 6 клеток.</p>
                  </div>
                  <div>
                    <CellBoard
                      cols={13}
                      cells={[{ label: "Т", tone: "start" }, ...repeatCell(12, "dash")]}
                    />
                    <p className="mt-1 text-xs text-slate-500">Рывок: 30 + 30 = 60 футов = 12 клеток.</p>
                  </div>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-100">Труднопроходимая местность</div>
                <div className="mt-2 overflow-x-auto pb-1">
                  <CellBoard
                    cols={9}
                    cells={[
                      { label: "Т", tone: "start" },
                      ...repeatCell(2, "move"),
                      ...repeatCell(2, "mud", "≈"),
                      ...repeatCell(4, "empty"),
                    ]}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Каждая клетка грязи (жёлтая) съедает 10 футов: 2 обычные + 2 грязевые = 30 футов.
                </p>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-100">Прыжок в длину через яму</div>
                <div className="mt-2 overflow-x-auto pb-1">
                  <CellBoard
                    cols={9}
                    cells={[
                      { label: "Т", tone: "start" },
                      ...repeatCell(2, "move"),
                      ...repeatCell(3, "pit", "×"),
                      { label: "!", tone: "land" },
                      ...repeatCell(2, "empty"),
                    ]}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Разбег 10 футов (2 клетки) обязателен. СИЛ 16 → 16 футов ≈ 3 клетки: яма
                  перелетается, приземление — на зелёной клетке. Без разбега прыжок вдвое короче
                  (≈1,5 клетки), до противоположного края можно не дотянуть.
                </p>
                <p className="mt-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 font-mono text-xs text-amber-300">
                  Прыжок в высоту = 3 + мод. СИЛ футов. СИЛ 16 (+3) → 6 футов ≈ 1 клетка.
                </p>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-100">Падение</div>
                <div className="mt-2 flex flex-wrap items-start gap-4">
                  <div className="overflow-x-auto pb-1">
                    <CellBoard
                      cols={1}
                      cells={[
                        { label: "Т", tone: "start" },
                        { label: "↓", tone: "fall" },
                        { label: "↓", tone: "fall" },
                        { label: "↓", tone: "fall" },
                        { label: "!", tone: "land" },
                      ]}
                    />
                  </div>
                  <p className="max-w-sm text-xs text-slate-500">
                    Каждые 10 футов — 1d6 урона (максимум 20d6). Падение с 20 футов — это 4 клетки
                    вниз и <b className="text-slate-300">2d6</b> урона. После приземления герой
                    сбит с ног; встать стоит половину скорости.
                  </p>
                </div>
              </div>
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="1. База: бросок d20" className={card}>
            <p className="text-sm text-slate-300">
              Почти всё в игре решает <b>d20</b> — двадцатигранный кубик. Ты кидаешь его,
              прибавляешь модификатор и сравниваешь результат с числом, которое назначил
              ведущий (КС) или КД противника.
            </p>
            <div className="mt-3 rounded-lg bg-slate-950/70 border border-slate-800 p-3 font-mono text-sm text-amber-300">
              d20 + модификатор + мастерство = итог
            </div>
            <p className="mt-2 text-sm text-slate-400">
              Например: выпало 14, модификатор +2, владение даёт +2. Итог 18.
            </p>
          </CollapsibleCard>

          <CollapsibleCard title="2. Три типа бросков" className={card}>
            <div className="space-y-3 text-sm">
              <div>
                <div className="font-semibold text-slate-100">Проверка характеристики</div>
                <p className="text-slate-400">
                  d20 + модификатор (+ мастерство, если есть навык) против КС. Пример: убедить
                  стражника (ХАР), заметить засаду (МДР), перелезть стену (СИЛ).
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-100">Спасбросок</div>
                <p className="text-slate-400">
                  То же самое, но ты сопротивляешься эффекту: огонь, яд, магия. КС называет
                  ведущий. Пример: увернуться от огня — спасбросок ЛВК.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-100">Бросок атаки</div>
                <p className="text-slate-400">
                  d20 + модификатор (+ мастерство) против КД цели. Попал — кидаешь урон.
                  Пример: меч — d20 + СИЛ против КД, затем 1d8 + СИЛ.
                </p>
              </div>
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="3. Откуда берётся модификатор" className={card}>
            <p className="text-sm text-slate-300">
              Модификатор считается из характеристики:
            </p>
            <div className="mt-2 rounded-lg bg-slate-950/70 border border-slate-800 p-3 font-mono text-sm text-amber-300">
              модификатор = (характеристика − 10) / 2, округляя вниз
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
              {[
                ["8–9", "−1"],
                ["10–11", "0"],
                ["12–13", "+1"],
                ["14–15", "+2"],
                ["16–17", "+3"],
                ["18–19", "+4"],
              ].map(([score, mod]) => (
                <div key={score} className="rounded bg-slate-800/60 px-2 py-1 flex justify-between">
                  <span className="text-slate-400">{score}</span>
                  <span className="font-mono text-slate-200">{mod}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-slate-400">
              <b>Бонус мастерства</b> прибавляется, если персонаж владеет навыком или оружием.
              На низких уровнях это обычно +2.
            </p>
          </CollapsibleCard>

          <CollapsibleCard title="4. КС и КД: насколько сложно" className={card}>
            <p className="text-sm text-slate-300 mb-2">
              КС — сложность проверки или спасброска. КД — насколько трудно попасть по цели.
            </p>
            <div className="space-y-1 text-sm">
              {[
                ["5", "очень легко", "заметить слона в комнате"],
                ["10", "легко", "перепрыгнуть лужу"],
                ["15", "средне", "убедить недоверчивого стражника"],
                ["20", "сложно", "взобраться по мокрой стене"],
                ["25", "очень сложно", "украсть ключ у бодрствующего стража"],
                ["30", "почти невозможно", "сделать невозможное"],
              ].map(([dc, label, example]) => (
                <div key={dc} className="flex gap-3 rounded bg-slate-800/40 px-2 py-1.5">
                  <span className="font-mono font-bold text-amber-400 w-7 shrink-0">{dc}</span>
                  <span className="text-slate-300 w-32 shrink-0">{label}</span>
                  <span className="text-slate-500">{example}</span>
                </div>
              ))}
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="5. Кубики урона" className={card}>
            <p className="text-sm text-slate-300">
              Запись <b>2d6+3</b> значит: кинуть два шестигранника, сложить и прибавить 3.
            </p>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
              {[
                ["d4", "мелкое оружие, магия"],
                ["d6", "кинжал, короткий меч"],
                ["d8", "длинный меч, лук"],
                ["d10", "двуручное оружие"],
                ["d12", "тяжёлое оружие, варвар"],
                ["d100", "проценты, таблицы"],
              ].map(([die, use]) => (
                <div key={die} className="rounded bg-slate-800/60 px-2 py-1">
                  <span className="font-mono text-amber-300">{die}</span>
                  <span className="text-slate-500"> — {use}</span>
                </div>
              ))}
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="6. Преимущество и помеха" className={card}>
            <p className="text-sm text-slate-300">
              <b>Преимущество</b> — кидаешь 2d20 и берёшь лучший результат.{" "}
              <b>Помеха</b> — кидаешь 2d20 и берёшь худший. Два преимущества не складываются:
              либо есть, либо нет.
            </p>
          </CollapsibleCard>

          <CollapsibleCard title="7. Что где на листе персонажа" className={card}>
            <div className="space-y-2 text-sm">
              <div><b className="text-slate-100">HP</b> <span className="text-slate-400">— здоровье. 0 HP — персонаж падает без сознания.</span></div>
              <div><b className="text-slate-100">КД (AC)</b> <span className="text-slate-400">— насколько трудно по тебе попасть. Чем выше, тем лучше.</span></div>
              <div><b className="text-slate-100">Инициатива</b> <span className="text-slate-400">— порядок хода в бою, обычно модификатор ЛВК.</span></div>
              <div><b className="text-slate-100">Кость хитов</b> <span className="text-slate-400">— сколько HP восстанавливается на отдыхе (d8, d10…).</span></div>
              <div><b className="text-slate-100">Бонус мастерства</b> <span className="text-slate-400">— прибавка к тому, чем персонаж владеет.</span></div>
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="8. Действия в бою" className={card}>
            <ul className="text-sm text-slate-300 space-y-1 list-disc list-inside">
              <li><b>Действие</b> — атака, заклинание, помощь, уклонение.</li>
              <li><b>Бонусное действие</b> — быстрое: второе оружие, некоторые заклинания.</li>
              <li><b>Реакция</b> — вне своего хода: например, ответная атака.</li>
              <li><b>Перемещение</b> — сколько метров/клеток можно пройти за ход.</li>
            </ul>
            <p className="mt-2 text-sm text-slate-400">
              В свой ход обычно можно: переместиться, сделать одно действие и иногда бонусное.
            </p>
          </CollapsibleCard>

          <CollapsibleCard title="9. Заклинания" className={card}>
            <p className="text-sm text-slate-300">
              У заклинателя есть <b>КС спасброска</b> (сложность для цели) и{" "}
              <b>бонус атаки заклинанием</b> (прибавляется к d20, если заклинание требует
              броска атаки). Оба значения считаются от характеристики заклинаний и уровня.
            </p>
          </CollapsibleCard>

          <CollapsibleCard title="10. Мини-тренажёр" className={card}>
            <p className="text-sm text-slate-400 mb-3">
              Выбери ситуацию, поменяй характеристику и нажми «Бросить». Покажет формулу
              пошагово — как за столом.
            </p>
            <GuideTrainer />
          </CollapsibleCard>

          <CollapsibleCard title="11. Мини-словарь RU / EN" className={card}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {[
                ["STR", "Сила (СИЛ)"],
                ["DEX", "Ловкость (ЛВК)"],
                ["CON", "Выносливость (ВЫН)"],
                ["INT", "Интеллект (ИНТ)"],
                ["WIS", "Мудрость (МДР)"],
                ["CHA", "Харизма (ХАР)"],
                ["AC", "КД — класс брони"],
                ["DC", "КС — сложность"],
                ["HP", "хиты"],
                ["saving throw", "спасбросок"],
                ["advantage", "преимущество"],
                ["disadvantage", "помеха"],
              ].map(([en, ru]) => (
                <div key={en} className="flex justify-between gap-2 border-b border-slate-800/60 py-1">
                  <span className="font-mono text-slate-400">{en}</span>
                  <span className="text-slate-300 text-right">{ru}</span>
                </div>
              ))}
            </div>
          </CollapsibleCard>
        </div>

        <p className="mt-8 text-xs text-slate-500">
          Не хватает чего-то? Спроси ведущего — гайд не заменяет правила и решения мастера.
        </p>
      </div>
    </main>
  )
}
