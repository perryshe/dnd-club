import Link from "next/link"
import { ArrowLeft, Dices } from "lucide-react"
import CollapsibleCard from "@/components/collapsible-card"
import GuideTrainer from "./guide-trainer"

export const metadata = {
  title: "Гайд для новичков — d21 Club",
  description: "Как кидать кубики, что прибавлять и как читать лист персонажа.",
}

const card = "bg-slate-900 rounded-xl p-4 border border-slate-800"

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
          <CollapsibleCard title="1. База: бросок d20" className={card} defaultOpen>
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

          <CollapsibleCard title="2. Три типа бросков" className={card} defaultOpen>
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

          <CollapsibleCard title="10. Мини-тренажёр" className={card} defaultOpen>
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
