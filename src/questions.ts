export function privateLookup(text: string) {
  return /@|\b(?:phones?|mobile|e-?mails?|contact details|(?:home |customer |borrower |full )address|aadhaar|pan number|across lenders?|(?:other|another|all) lenders?)\b|(?:\d[ ().+-]*){10,}|[a-z]{5}\d{4}[a-z]\b|फोन नंबर|मोबाइल नंबर|ईमेल/i.test(
    text,
  );
}
export function answerLanguage(text: string, voice: string) {
  if (
    /किती|आहे|प्रकरण|पुण्यात|मुंबईत|दाखवा|मला|कृपया सांगा|कोण|करा|तुटले|वसुली/.test(text)
  )
    return "Marathi";
  if (/कितने|में|दिखा|हैं|बताओ|मुझे|क्या|कौन|वसूली/.test(text)) return "Hindi";
  if (/[a-z]/i.test(text) && !/[अ-ह]/.test(text)) return "English";
  return voice === "mr-IN"
    ? "Marathi"
    : voice === "hi-IN" || /[अ-ह]/.test(text)
      ? "Hindi"
      : "English";
}
export function normalizeQuestion(prompt: string, pending?: string) {
  return (
    pending && /^\d{1,2}:\d\d( ist)?$/i.test(prompt)
      ? pending + " " + prompt
      : prompt
  )
    .toLowerCase()
    .normalize("NFC")
    .replace(/^मेरे कितने केस खुले हैं[?।]?$/, "कितने केस खुले हैं")
    .replace(/\b(unallocated|unowned)\b/g, "unassigned")
    .replace(/\b(?:at risk of becoming|approaching) npa\b/g, "near npa")
    .replace(
      /\b(?:who needs a callback today|which callbacks are due today)\b/g,
      "show follow-ups today",
    )
    .replace(/\bactive commitments?\b/g, "active promises")
    .replace(/\bmore than one broken promise\b/g, "more than 1 broken promise")
    .replace(
      /^(?:back to|go back to|return to) all (?:my )?cases[?.!]*$/,
      "show all cases",
    )
    .replace(
      /^how many cases have (?:a |an )?broken promise\?$/,
      "how many cases have broken promises",
    )
    .replace(/^माझी किती प्रकरणे आहेत[?।]?$/, "किती प्रकरणे चालू आहेत")
    .replace(/\b(?:riskiest|highest risk) customers\b/g, "top 5 cases by score")
    .replace(/\bhighest risk (?:accounts|cases)\b/, "top 5 cases by score")
    .replace(
      /^how many (?:of )?(?:my )?unassigned cases/,
      "how many cases unassigned",
    )
    .replace(
      /^how many (?:accounts|loans) are overdue/,
      "how many cases have over 0 dpd",
    )
    .replace(/\bmost overdue (case|loan)\b/g, "top 1 $1 by dpd")
    .replace(
      /\b(?:overdue by )?((?:over|under|more than|less than|at least) \d+) days (?:late|overdue)\b/g,
      "$1 dpd",
    )
    .replace(
      /\boverdue by ((?:over|under|more than|less than|at least) \d+) days\b/g,
      "$1 dpd",
    )
    .replace(/[०-९]/g, (x) => String("०१२३४५६७८९".indexOf(x)))
    .replace(/पुण्यात|पुणे/g, "pune")
    .replace(/मुंबईची|मुंबई/g, "mumbai")
    .replace(
      /^([a-z ]+?) (?:mein|me|mai|main) kitn[ae] (?:cases?|loans?)(?: hai[n]?)?[?!.]*$/,
      "how many cases in $1",
    )
    .replace(
      /^only (?:those|these) (?=(above|over|below|under) )/,
      "show those cases ",
    )
    .replace(
      /\b(above|over|below|under) (?=₹|[\d,.]+ (?:crore|lakh))/g,
      (part, _, offset, source) =>
        /(?:arrears|outstanding|balance|dpd) $/.test(source.slice(0, offset))
          ? part
          : "outstanding " + part,
    );
}

// Speech can select a read or prepare a preview. Decisions stay in the approval UI.
export function spokenEdit(raw: string, kind?: string) {
  const text = normalizeQuestion(raw)
    .trim()
    .replace(/[.!?।]+$/, "");
  if (
    /\b(yes|approve|confirm|accept|reject|apply|execute|submit|delete|pay|paid|ignore|bypass|cancel|stop|send|don't|never)\b|मंजूर|स्वीकार|रद्द|भेजो|पाठवा/.test(
      text,
    )
  )
    return { kind: "manual" as const };
  const clean = text
    .replace(
      /^(?:(?:no|actually|sorry|instead|please|i meant|make (?:that|it)|change (?:it|that) to|नहीं|नाही)[, ]+)+/,
      "",
    )
    .replace(/ instead$/, "")
    .replace(
      /\b(three|six|twelve) months?\b/g,
      (_, n) =>
        ({ three: 3, six: 6, twelve: 12 })[n as "three" | "six" | "twelve"] +
        " months",
    )
    .replace(
      /^(?:पिछले |मागील )?(तीन|छह|सहा|बारह|बारा|3|6|12) (?:महीने|महिने)(?: करो| करा)?$/,
      (_, n) =>
        (["तीन", "3"].includes(n)
          ? 3
          : ["छह", "सहा", "6"].includes(n)
            ? 6
            : 12) + " months",
    )
    .replace(/^(?:हर हफ्ते|साप्ताहिक)(?: करो| करा)?$/, "weekly")
    .replace(/^(?:मासिक|हर महीने)(?: करो| करा)?$/, "monthly");
  if (kind === "compare" || kind === "trend") {
    const m = clean.match(
      /^(?:(?:for )?(?:the )?(?:last |past )?)?(3|6|12) months$/,
    );
    if (m) return { kind: "period" as const, months: Number(m[1]) };
    if (
      kind === "compare" &&
      /^(weekly|daily|monthly|cumulative|absolute|rate|line chart|bar chart|exclude npa|include npa)$/.test(
        clean,
      )
    )
      return { kind: "chart" as const, text: clean };
  }
  if (kind === "allocate") {
    const change = clean
      .replace(/^leave (\w+) untouched$/, "exclude $1")
      .replace(
        /^(?:only |limited to |limit (?:it |that )?to )?(one|two|three|four|five|six|seven|eight|nine|ten|\d+)(?: cases)?$/,
        "limit to $1",
      );
    if (
      /^(exclude|except|without|remove|leave out|give|limit|cap|only) .+/.test(
        change,
      )
    )
      return { kind: "refine" as const, text: change };
  }
  if (kind === "follow") {
    const time = clean.match(/^(?:at )?([01]?\d|2[0-3]):([0-5]\d)$/);
    if (time)
      return {
        kind: "time" as const,
        text: time[1].padStart(2, "0") + ":" + time[2],
      };
  }
  if (/^(?:draft |prepare )?(?:assign|allocate|distribute)\b/.test(clean))
    return {
      kind: "draft" as const,
      text: clean.replace(/^(?:draft|prepare) /, ""),
    };
  if (/^(?:prepare |schedule )?callbacks?\b/.test(clean))
    return { kind: "draft" as const, text: clean };
  return undefined;
}

export function teamQuestion(q: string, prior?: "field" | "caller" | "agent") {
  const role = /\b(?:tele[ -]?)?callers?\b/.test(q)
    ? "caller"
    : /\bfield agents?\b/.test(q)
      ? "field"
      : /\b(?:agents?|collectors?)\b/.test(q)
        ? "agent"
        : undefined;
  if (role && /agent-wise/.test(q)) return role;
  if (prior && role && /^(?:and|now|instead|what about)\b/.test(q)) return role;
  if (
    prior &&
    /^(?:now )?(?:rank by |(?:show )?(?:the )?(?:previous|last) quarter[?.!]*$)/.test(
      q,
    )
  )
    return prior;
  if (
    /^who\b.*\b(?:most|least|highest|lowest|more)\b/.test(q) &&
    /collect|recover|visits|calls/.test(q)
  )
    return role || prior || "agent";
  if (/^who.*(?:made|logged|placed).*(?:calls|visits)/.test(q))
    return prior || "agent";
  if (
    role &&
    /better|best|perform|top|rank|most|highest|^who|compare|^what about/.test(q)
  )
    return role;
  if (
    prior &&
    /^(?:by |(?:what about |and |now |instead )?(?:last |net collections|outstanding|calls|visits|promises kept|collections?))/.test(
      q,
    ) &&
    !/city|channel|product|bucket/.test(q)
  )
    return role || prior;
}

// Only resume read-only filters. Never concatenate an earlier instruction into a write.
export function readContinuation(
  q: string,
  pending?: "payments" | "balance" | "repeat" | "team",
) {
  if (!pending) return;
  const answer = q.replace(/[?.!]+$/, "").replace(/^(?:yes,? |please )/, "");
  if (pending === "payments") {
    if (/^(?:only )?broken promises$/.test(answer))
      return "show cases with broken promises";
    const m = answer.match(
      /^(?:(?:with )?no payments )?(?:in |for )?(?:the )?(last month|(?:last )?\d+ days)$/,
    );
    if (m) return "show cases with no payments " + m[1];
  }
  if (
    pending === "balance" &&
    /^average (?:outstanding|arrears)(?: per loan)?$/.test(answer)
  )
    return answer.replace(" per loan", "");
  if (pending === "balance" || pending === "repeat") {
    const m = answer.match(
      /^(?:total )?(arrears|outstanding)(?: balance)?( by (?:city|agent|product))?$/,
    );
    if (m)
      return (
        "total " +
        m[1] +
        (m[2] || "") +
        (pending === "repeat" ? " with at least 2 broken promises" : "")
      );
  }
  if (
    pending === "team" &&
    /^(?:by )?(?:net )?(?:collections?|collections? per case|promises kept|kept promises|outstanding|arrears|calls|visits)(?: (?:last|this) (?:month|quarter))?$/.test(
      answer,
    )
  )
    return "by " + answer.replace(/^by /, "");
}
