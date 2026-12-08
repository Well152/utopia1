/**
 * Português do Brasil → fonemas no formato que o Kokoro aprendeu (o mesmo jeito do eSpeak NG "pt-br").
 * Regras de pronúncia (sem dicionário): dígrafos, nasais, "ti/di" → tʃ/dʒ, r forte/fraco, s entre vogais,
 * l no fim de sílaba → w, vogais átonas finais (e → i, o → ʊ, a → ɐ) e sílaba tônica pelas regras de acento.
 */

const UNIDADES = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function numero(n: number): string {
  if (n < 20) return UNIDADES[n];
  if (n < 100) return DEZENAS[Math.floor(n / 10)] + (n % 10 ? " e " + UNIDADES[n % 10] : "");
  if (n === 100) return "cem";
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? " e " + numero(n % 100) : "");
  if (n < 1_000_000) {
    const m = Math.floor(n / 1000), r = n % 1000;
    return (m === 1 ? "mil" : numero(m) + " mil") + (r ? (r < 100 || r % 100 === 0 ? " e " : " ") + numero(r) : "");
  }
  if (n < 1_000_000_000) {
    const m = Math.floor(n / 1_000_000), r = n % 1_000_000;
    return (m === 1 ? "um milhão" : numero(m) + " milhões") + (r ? " e " + numero(r) : "");
  }
  return String(n).split("").map((d) => UNIDADES[+d]).join(" ");
}

const ABREV: Record<string, string> = { vc: "você", vcs: "vocês", pq: "porque", tb: "também", tbm: "também", hj: "hoje", q: "que", d: "de", n: "não", blz: "beleza", obg: "obrigado", msg: "mensagem", lvl: "level", xp: "xis pê", gm: "gê eme", pvp: "pê vê pê", hp: "agá pê", mp: "eme pê" };

/** palavras átonas (sem acento tônico na frase) */
const ATONAS = new Set(["o", "a", "os", "as", "um", "uma", "de", "da", "do", "das", "dos", "e", "em", "no", "na", "nos", "nas", "que", "se", "me", "te", "lhe", "nos", "por", "pra", "pro", "com", "sem", "ao", "à", "mas", "ou", "num", "numa"]);

const V = "aeiouáéíóúâêôãõàü";
const isV = (c: string | undefined) => !!c && V.includes(c);
const ACC = /[áéíóúâêôãõ]/;

function stressIndex(w: string): number {
  // índice (na palavra) da vogal tônica
  const vowelsAt: number[] = [];
  for (let i = 0; i < w.length; i++) {
    if (!isV(w[i])) continue;
    // ditongos: a vogal i/u depois de outra vogal (sem acento) é semivogal
    if ((w[i] === "i" || w[i] === "u") && isV(w[i - 1]) && !/[iu]/.test(w[i - 1]) ) continue;
    // "qu"/"gu" + vogal: o u não conta
    if (w[i] === "u" && (w[i - 1] === "q" || w[i - 1] === "g") && isV(w[i + 1])) continue;
    vowelsAt.push(i);
  }
  if (!vowelsAt.length) return -1;
  const acc = vowelsAt.find((i) => ACC.test(w[i]));
  if (acc !== undefined && !/[ãõ]/.test(w[acc])) return acc;
  if (acc !== undefined) {
    // ã/õ são tônicas, a não ser que haja outro acento agudo/circunflexo
    const other = vowelsAt.find((i) => /[áéíóúâêô]/.test(w[i]));
    return other ?? acc;
  }
  // paroxítona se termina em a/e/o (+s), em, ens, am; senão oxítona
  if (/([aeo]s?|em|ens|am)$/.test(w) && vowelsAt.length > 1) return vowelsAt[vowelsAt.length - 2];
  return vowelsAt[vowelsAt.length - 1];
}

const NAS: Record<string, string> = { a: "ɐ̃", e: "ẽ", i: "ĩ", o: "õ", u: "ũ", "â": "ɐ̃", "ê": "ẽ", "ô": "õ", "á": "ɐ̃", "é": "ẽ", "í": "ĩ", "ó": "õ", "ú": "ũ" };

function word(w0: string, phraseStress: boolean): string {
  const w = w0.toLowerCase();
  if (!/[a-zà-ü]/.test(w)) return "";
  const st = phraseStress && !ATONAS.has(w) ? stressIndex(w) : -1;
  let out = "";
  const n = w.length;
  for (let i = 0; i < n; i++) {
    const c = w[i], nx = w[i + 1], nx2 = w[i + 2], pv = w[i - 1];
    const stressed = i === st;
    const mark = stressed ? "ˈ" : "";
    const fim = i === n - 1 || (i === n - 2 && w[n - 1] === "s");
    // ---------- vogais ----------
    if (isV(c)) {
      // semivogais de ditongo
      if ((c === "i" || c === "u") && isV(pv) && !/[iu]/.test(pv ?? "") && i !== st) { out += c === "i" ? (nx === "m" || nx === "n" ? "ɪ̃" : "j") : "w"; continue; }
      if (c === "u" && (pv === "q" || pv === "g") && isV(nx)) { if (/[aoáóâô]/.test(nx ?? "") || /quen|guen/.test(w.slice(i - 1, i + 3)) && /cinqu|frequ|tranqu|ungu/.test(w)) out += "w"; continue; }
      // nasais: ão, ãe, õe, am/em/en/im/om/um/an... antes de consoante ou no fim
      if (c === "ã" && nx === "o") { out += mark + "ɐ̃ʊ̃"; i++; continue; }
      if (c === "ã" && nx === "e") { out += mark + "ɐ̃ɪ̃"; i++; continue; }
      if (c === "õ" && nx === "e") { out += mark + "õɪ̃"; i++; continue; }
      if (c === "ã" || c === "õ") { out += mark + NAS[c === "ã" ? "a" : "o"]; continue; }
      if ((nx === "m" || nx === "n") && (!isV(nx2) && nx2 !== "h")) {
        if (nx === "m" && c === "a" && !nx2 && i !== st) { out += mark + "ɐ̃ʊ̃"; i++; continue; } // falam
        if (/[eéê]/.test(c) && (nx2 === undefined || (nx2 === "s" && i + 3 === n))) { out += mark + "ẽɪ̃"; i += nx2 ? 2 : 1; if (nx2) out += "s"; continue; } // bem, também, tens
        out += mark + (NAS[c] ?? c); i++; continue;
      }
      let v: string;
      switch (c) {
        case "á": case "à": v = "a"; break;
        case "â": v = "ɐ"; break;
        case "é": v = "ɛ"; break;
        case "ê": v = "e"; break;
        case "í": v = "i"; break;
        case "ó": v = "ɔ"; break;
        case "ô": v = "o"; break;
        case "ú": case "ü": v = "u"; break;
        case "a": v = !stressed && fim && n > 1 ? "ɐ" : "a"; break;
        case "e": v = !stressed && (fim || (i === 0 && n > 1 && w === "e")) && n > 1 ? "i" : stressed ? "e" : "e"; if (w === "e") v = "i"; break;
        case "o": v = !stressed && fim && n > 1 ? "ʊ" : "o"; if (w === "o" || w === "os") v = "ʊ"; break;
        default: v = c;
      }
      out += mark + v;
      continue;
    }
    // ---------- consoantes ----------
    const frontNext = (() => {
      // vai soar como "i"? (i, ou e átono no fim)
      if (nx === "i" || nx === "í") return true;
      if (nx === "e" && (i + 2 === n || (i + 3 === n && w[n - 1] === "s")) && st !== i + 1) return true;
      return false;
    })();
    switch (c) {
      case "c":
        if (nx === "h") { out += "ʃ"; i++; }
        else if (/[eiéêí]/.test(nx ?? "")) out += "s";
        else out += "k";
        break;
      case "ç": out += "s"; break;
      case "q": out += "k"; break;
      case "g":
        if (/[eiéêí]/.test(nx ?? "")) out += "ʒ";
        else out += "g";
        break;
      case "j": out += "ʒ"; break;
      case "h": break;
      case "l":
        if (nx === "h") { out += "ʎ"; i++; }
        else if (!isV(nx)) out += "w";
        else out += "l";
        break;
      case "n":
        if (nx === "h") { out += "ɲ"; i++; }
        else out += "n";
        break;
      case "t": out += frontNext ? "tʃ" : "t"; break;
      case "d": out += frontNext ? "dʒ" : "d"; break;
      case "r":
        if (nx === "r") { out += "x"; i++; }
        else if (i === 0 || /[nls]/.test(pv ?? "")) out += "x";
        else if (i === n - 1) out += "ɾ";
        else if (!isV(nx)) out += "x";
        else out += "ɾ";
        break;
      case "s":
        if (nx === "s") { out += "s"; i++; }
        else if (nx === "c" && /[ei]/.test(nx2 ?? "")) { out += "s"; i++; }
        else if (isV(pv) && isV(nx)) out += "z";
        else if (i > 0 && nx && /[bdgvzmnlrj]/.test(nx)) out += "z";
        else out += "s";
        break;
      case "z": out += i === n - 1 ? "s" : "z"; break;
      case "x":
        if (i === 1 && pv === "e" && isV(nx)) out += "z";
        else if (pv === "e" && !isV(nx)) out += "s";
        else out += "ʃ";
        break;
      case "w": out += "w"; break;
      case "y": out += "i"; break;
      case "k": out += "k"; break;
      default:
        if (/[bfmpv]/.test(c)) out += c;
    }
  }
  // tônica marcada antes da sílaba: o eSpeak coloca o ˈ antes da vogal; mantém assim
  return out;
}

const PUNCT = /([;:,.!?¡¿—…"«»“”()])/;

/** frase em português → fonemas para o Kokoro */
export function ptPhonemes(text: string): string {
  let t = text
    .replace(/(\d+)%/g, "$1 por cento")
    .replace(/R\$\s?(\d+)/g, "$1 reais")
    .replace(/(\d)\.(\d{3})/g, "$1$2")
    .replace(/\d+/g, (m) => numero(parseInt(m, 10)))
    .replace(/[“”"]/g, "")
    .replace(/&/g, " e ");
  t = t.replace(/[A-Za-zÀ-ÿ]+/g, (w) => ABREV[w.toLowerCase()] ?? w);
  const parts = t.split(PUNCT);
  const out: string[] = [];
  for (const p of parts) {
    if (!p) continue;
    if (PUNCT.test(p) && p.length === 1) { out.push(p); continue; }
    const words = p.split(/[\s\-–/]+/).filter(Boolean).map((w) => word(w.replace(/[^a-zA-ZÀ-ÿ]/g, ""), true)).filter(Boolean);
    if (words.length) out.push((out.length ? " " : "") + words.join(" "));
  }
  return out.join("").replace(/\s+([;:,.!?…])/g, "$1").replace(/\s+/g, " ").trim();
}
