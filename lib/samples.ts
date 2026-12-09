import type { LetterResult } from "./types";

/**
 * Sample letters from a made-up city (星野市, "Hoshino City").
 * They are not real documents. Facts are tied to <mark data-k="..."> in the letter HTML,
 * so tapping a fact highlights the matching words.
 */
export type Sample = { id: string; label: string; html: string; result: LetterResult };

const base = { source: "sample" as const, isLetter: true, needsPro: false, proReason: "", unreadable: [] as string[] };

export const SAMPLES: Sample[] = [
  {
    id: "tax",
    label: "Resident tax bill",
    result: {
      ...base,
      type: "Resident tax bill", jpTitle: "住民税 納税通知書", from: "Hoshino City tax office",
      plain: "Resident tax is the yearly local tax on last year’s income. You pay it in four parts; this is the last part.",
      action: true, verdict: "Pay ¥18,600 by December 28.", deadline: "2026-12-28", amountYen: 18600,
      steps: [
        "Take the payment slip (納付書) to any convenience store, bank or post office.",
        "Pay ¥18,600 at the counter, or scan the slip’s barcode in a payment app.",
        "Keep the stamped receipt until next year."
      ],
      ifMissed: "A late fee (延滞金) is added for every day after the deadline.",
      facts: [
        { key: "kind", label: "What it is", value: "Resident tax bill, 4th part" },
        { key: "deadline", label: "Deadline", value: "December 28, 2026" },
        { key: "amount", label: "Amount", value: "¥18,600" },
        { key: "paid", label: "Already paid", value: "Parts 1 to 3" },
        { key: "from", label: "From", value: "Hoshino City tax office" }
      ]
    },
    html: `<div class="ref">通知書番号　0012-3456<br>令和8年11月20日</div>
<div class="to">アルジュン・シャルマ　様</div>
<div class="ttl"><mark data-k="kind">令和8年度　市民税・県民税　納税通知書（普通徴収）</mark></div>
<p>あなたの令和8年度の市民税・県民税の額は下記のとおりです。納期限までに納付してください。</p>
<table><tr><th>年税額</th><td>74,400円</td></tr></table>
<table><tr><th>期別</th><th>納期限</th><th>金額</th><th>状況</th></tr>
<tr><td>第1期</td><td>令和8年6月30日</td><td>18,600円</td><td><mark data-k="paid">納付済</mark></td></tr>
<tr><td>第2期</td><td>令和8年8月31日</td><td>18,600円</td><td><mark data-k="paid">納付済</mark></td></tr>
<tr><td>第3期</td><td>令和8年10月31日</td><td>18,600円</td><td><mark data-k="paid">納付済</mark></td></tr>
<tr><td>第4期</td><td><mark data-k="deadline">令和8年12月28日</mark></td><td><mark data-k="amount">18,600円</mark></td><td>未納</td></tr></table>
<p>納付場所：金融機関、ゆうちょ銀行、コンビニエンスストア、スマートフォン決済アプリ</p>
<p>納期限を過ぎると、延滞金がかかる場合があります。</p>
<div class="from"><mark data-k="from">星野市長　星野 太郎</mark><br>問い合わせ　星野市役所 税務課 市民税係</div>
<div class="stamp">星野市<br>長之印</div>`
  },
  {
    id: "nhi",
    label: "Health insurance reminder",
    result: {
      ...base,
      type: "Health insurance payment reminder", jpTitle: "国民健康保険税 督促状", from: "Hoshino City tax collection office",
      plain: "You are in the city’s health insurance and one monthly payment was missed. This is a formal reminder, not a fine yet.",
      action: true, verdict: "Pay ¥12,450 by December 18. This is a reminder.", deadline: "2026-12-18", amountYen: 12450,
      steps: [
        "Pay ¥12,450 with the enclosed slip at a convenience store before December 18.",
        "If you can’t pay in full, call the office on the letter before the deadline and ask about paying in parts (分割納付).",
        "If you already paid, keep your receipt; letters can cross in the post."
      ],
      ifMissed: "If you don’t pay or call, the city can take money from your bank account or salary (差押え).",
      facts: [
        { key: "kind", label: "What it is", value: "Reminder for an unpaid health insurance payment" },
        { key: "deadline", label: "Deadline", value: "December 18, 2026" },
        { key: "amount", label: "Amount", value: "¥12,450 (incl. ¥100 fee)" },
        { key: "period", label: "Missed payment", value: "October, part 4" },
        { key: "from", label: "From", value: "Hoshino City tax collection office" }
      ]
    },
    html: `<div class="ref">令和8年12月4日</div>
<div class="to">アルジュン・シャルマ　様</div>
<div class="ttl"><mark data-k="kind">督　促　状</mark></div>
<p>下記の<mark data-k="kind">国民健康保険税</mark>が納期限までに納付されていません。指定期限までに納付してください。</p>
<table><tr><th>税目</th><td>国民健康保険税</td></tr>
<tr><th>期別</th><td><mark data-k="period">令和8年度　第4期（10月分）</mark></td></tr>
<tr><th>本税</th><td>12,350円</td></tr>
<tr><th>督促手数料</th><td>100円</td></tr>
<tr><th>合計</th><td><mark data-k="amount">12,450円</mark></td></tr>
<tr><th>指定期限</th><td><mark data-k="deadline">令和8年12月18日</mark></td></tr></table>
<p>指定期限までに納付がない場合は、地方税法に基づき滞納処分（財産の差押え）を行うことがあります。</p>
<p>行き違いで納付済みの場合はご容赦ください。納付が困難な場合は、指定期限までにご相談ください。</p>
<div class="from"><mark data-k="from">星野市長　星野 太郎</mark><br>問い合わせ　星野市役所 収納課</div>
<div class="stamp">星野市<br>長之印</div>`
  },
  {
    id: "check",
    label: "Health check invitation",
    result: {
      ...base,
      type: "Free health check invitation", jpTitle: "特定健康診査 受診券", from: "Hoshino City health center",
      plain: "The city offers a free yearly health check to people in its health insurance. Going is optional.",
      action: false, verdict: "You’re fine. Optional free health check until February 28.", deadline: "2027-02-28", amountYen: 0,
      steps: [
        "If you want the check, call one of the listed clinics and book a time.",
        "Bring this ticket (受診券) and your insurance card on the day.",
        "If you don’t want it, you can ignore this letter."
      ],
      ifMissed: "Nothing happens if you don’t go. The ticket simply expires.",
      facts: [
        { key: "kind", label: "What it is", value: "Ticket for a free health check" },
        { key: "deadline", label: "Use by", value: "February 28, 2027" },
        { key: "amount", label: "Cost", value: "Free" },
        { key: "optional", label: "Must you go?", value: "No, it’s optional" },
        { key: "from", label: "From", value: "Hoshino City health center" }
      ]
    },
    html: `<div class="ref">令和8年11月28日</div>
<div class="to">アルジュン・シャルマ　様</div>
<div class="ttl"><mark data-k="kind">特定健康診査のご案内（受診券在中）</mark></div>
<p>星野市国民健康保険にご加入の方を対象に、特定健康診査を実施します。<mark data-k="optional">ご希望の方は</mark>、下記の医療機関に予約のうえ受診してください。</p>
<table><tr><th>有効期限</th><td><mark data-k="deadline">令和9年2月28日</mark></td></tr>
<tr><th>自己負担額</th><td><mark data-k="amount">無料</mark></td></tr>
<tr><th>持ち物</th><td>受診券、保険証（資格確認書）</td></tr>
<tr><th>実施医療機関</th><td>同封の一覧をご覧ください</td></tr></table>
<p>受診を希望されない場合は、手続きは不要です。</p>
<div class="from"><mark data-k="from">星野市　保健センター</mark></div>`
  },
  {
    id: "card",
    label: "New insurance document",
    result: {
      ...base,
      type: "New health insurance document", jpTitle: "資格確認書 送付のお知らせ", from: "Hoshino City health insurance section",
      plain: "Paper insurance documents replaced the old plastic cards. This is your new one; you show it at clinics and hospitals.",
      action: true, verdict: "Your new insurance document arrived. Swap it for the old card.", deadline: null, amountYen: null,
      steps: [
        "Check that your name and birth date on the new 資格確認書 are correct.",
        "Put it in your wallet and show it at clinics, hospitals and pharmacies.",
        "Cut up your old plastic insurance card and throw it away.",
        "If anything is wrong, call the insurance section on the letter."
      ],
      ifMissed: "",
      facts: [
        { key: "kind", label: "What it is", value: "Your new health insurance document" },
        { key: "old", label: "Old card", value: "No longer valid; destroy it" },
        { key: "from", label: "From", value: "Hoshino City health insurance section" }
      ]
    },
    html: `<div class="ref">令和8年11月25日</div>
<div class="to">アルジュン・シャルマ　様</div>
<div class="ttl"><mark data-k="kind">国民健康保険　資格確認書の送付について</mark></div>
<p>国民健康保険の資格確認書を送付します。医療機関を受診する際は、窓口でこの資格確認書を提示してください。</p>
<table><tr><th>同封物</th><td><mark data-k="kind">資格確認書　1枚</mark></td></tr>
<tr><th>有効期限</th><td>令和9年7月31日</td></tr></table>
<p>お手元の<mark data-k="old">旧保険証は使用できなくなりますので、細かく切断して破棄してください。</mark></p>
<p>記載内容に誤りがある場合は、下記までご連絡ください。</p>
<div class="from"><mark data-k="from">星野市　保険年金課　国民健康保険係</mark></div>`
  }
];
