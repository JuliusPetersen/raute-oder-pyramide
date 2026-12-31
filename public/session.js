// Ablauf für die Person, die durch die Sitzung führt. Die Reihenfolge folgt dem Geld, das an einer Frage hängt.
import { QUESTIONS } from "./answers.js";
const join = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a.at(-1) : a[0]);
const plain = (name) => name.replace(/^(Test|Beispiel) /, "");
const verb = (list, one, many) => (list.length > 1 ? many : one);

// Mit Antworten: Wer am niedrigsten und wer am höchsten liegt, erklärt sich zuerst.
export function sheetWithAnswers({ plan, voices, names, talk, rest, mio, close }) {
  const step = (s) => {
    const i = QUESTIONS.findIndex((q) => q.key === s.key), q = QUESTIONS[i];
    const said = voices.map((v, k) => ({ value: v.values[i], who: plain(names[k]), sure: v.sure?.includes(i) })).filter((x) => x.value !== null);
    const at = (value) => said.filter((x) => x.value === value).map((x) => x.who), all = said.map((x) => x.value), low = Math.min(...all), high = Math.max(...all);
    const has = said.filter((x) => x.sure).map((x) => x.who), l = at(low), h = at(high);
    return [`${q.name}, daran hängen bis zu ${mio(s.cost)}`, `${join(l)} ${verb(l, "sagt", "sagen")} ${q.say(low)}, ${join(h)} ${verb(h, "sagt", "sagen")} ${q.say(high)}. ${has.length ? `Eigene Zahlen ${verb(has, "hat", "haben")} ${join(has)}.` : "Eigene Zahlen hat bisher niemand. Klärt zuerst, wer sie besorgt."}`];
  };
  const names_ = rest.map((s) => QUESTIONS.find((q) => q.key === s.key).name);
  return [["Zahl und Spanne zeigen", `${plan} ${talk.length ? "Danach erklären bei jedem Punkt zuerst die mit der niedrigsten und der höchsten Zahl, woher sie kommt." : "Die Antworten liegen so nah beieinander, dass keine lange Debatte nötig ist."}`], ...talk.slice(0, 3).map(step),
    ...(rest.length ? [[`${join(names_)} nur vorlesen`, `Ein Irrtum kostet hier ${rest.length > 1 ? "jeweils " : ""}weniger als ${mio(close)}. Das kommt Mitte 2027 wieder dran.`]] : []),
    ["Beschluss vorlesen", "Für jeden offenen Wert trägt die Runde einen Namen und ein Datum ein."]];
}

export function sheetWithoutAnswers({ plan, first, later, mio }) {
  return [["Zahl und Spanne zeigen", `${plan} Noch nicht darüber reden.`],
    [`Mit ${first.name} anfangen`, `Hier kostet ein Irrtum am meisten, bis zu ${mio(first.cost)}. Danach sagt bei jedem der übrigen Werte die zuständige Person, welche Zahl sie hat.`],
    later ? ["Die Raute vertagen", "Ob sie bis 2031 kommt, ändert die Zahl für 2027 hier nicht. Kommt die Frage auf, steht sie Mitte 2027 wieder auf der Liste."] : ["KI bis 2031 besprechen", "Bei diesen Annahmen zählt das schon für 2027."],
    ["Beschluss vorlesen", "Für jeden offenen Wert trägt die Runde einen Namen und ein Datum ein."]];
}

export const mailText = (link) => `Betreff: Fünf Fragen vor unserer Sitzung zu den Einstellungen 2027

Hallo zusammen,

bevor wir über die Einstellungen 2027 sprechen, brauche ich von allen eine eigene Einschätzung. Es sind fünf Fragen. Was ihr nicht wisst, lasst ihr aus.

${link}

Bitte füllt den Fragebogen allein aus und sprecht euch vorher nicht ab. Am Ende steht ein kurzer Text. Den schickt ihr mir bis [Datum] zurück.

In der Sitzung fangen wir mit der Frage an, an der am meisten Geld hängt.

Viele Grüße`;
