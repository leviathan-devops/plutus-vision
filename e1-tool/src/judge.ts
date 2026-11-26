/**
 * judge.ts - the System One judge (imajev-4b on the host GPU) as one instrument per question.
 * noul: one yes/no claim -> a probability. choice: one question -> one of the listed options.
 * A judge that is down, refuses the request, or abstains is a named refusal. The acceptance
 * threshold of every question family is derived from that run's control pair, never picked.
 */
import { JUDGE_SEPARATION } from "./constants.ts";
import { booleanField, finiteProbabilities, isRecord, numberField, recordField, stringField } from "./json.ts";
import { Refusal, refuse } from "./refusal.ts";

export type Question =
  | { readonly type: "noul"; readonly instructions: string; readonly criteria: { readonly true: string; readonly false: string } }
  | { readonly type: "choice"; readonly instructions: string; readonly criteria: Readonly<Record<string, string>> };

export interface NoulCriteria {
  readonly true: string;
  readonly false: string;
}

export interface JudgeAnswer {
  readonly type: "noul" | "choice";
  /** noul: the probability of the claim. choice: the probability of the chosen option. */
  readonly p: number;
  /** choice: every option's probability. noul: empty. */
  readonly probabilities: Readonly<Record<string, number>>;
}

/** The limit on the state a question reads, measured on this server (24,000 characters). */
const STATE_CAP = 24_000;
/** Criteria of a noul claim about a text. */
export const STATED: NoulCriteria = { true: "the text states exactly that, as a fact about the US dollar index", false: "the text does not state that" };

/** Narrow one answer of the judge response, or refuse by name. */
function parseAnswer(id: string, question: Question, answer: unknown): JudgeAnswer {
  if (!isRecord(answer)) refuse("JUDGE_RESPONSE_UNREADABLE", `question ${id} has no answer`, "the adapter dropped a question; re-measure its contract");
  if (booleanField(answer, "abstained") === true) {
    refuse("JUDGE_ABSTAINED", `question ${id} returned no verdict (${JSON.stringify(answer).slice(0, 160)})`, `restate it as one claim or re-crop the image; the value behind ${id} is NOT confirmed`);
  }
  if (question.type === "noul") {
    const p = numberField(answer, "noul");
    if (p === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `noul question ${id} answered without a probability`, "the adapter changed; re-measure its contract");
    return { type: "noul", p, probabilities: {} };
  }
  const choice = stringField(answer, "choice");
  if (choice === undefined) refuse("JUDGE_CHOICE_MISSING", `choice question ${id} answered without a choice`, "the adapter changed; re-measure its contract");
  const probabilities = finiteProbabilities(answer.probabilities);
  const p = probabilities[choice];
  if (p === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `choice question ${id} picked ${choice}, which carries no probability`, "the adapter changed; re-measure its contract");
  return { type: "choice", p, probabilities };
}

export interface ControlPair {
  readonly pTrue: number;
  readonly pFalse: number;
}

export class Judge {
  constructor(readonly url: string) {}

  /**
   * One request: N questions over ONE state and at most ONE image. The adapter's two-image form is a
   * reference/target pair that every question reads (measured 2026-11-24: two different cells gave both
   * questions the same hedged distribution), so a second image is never sent.
   */
  async ask(questions: Readonly<Record<string, Question>>, image?: Uint8Array, state = ""): Promise<Record<string, JudgeAnswer>> {
    if (state.length > STATE_CAP) refuse("JUDGE_STATE_TOO_LONG", `state of ${state.length} characters exceeds ${STATE_CAP}`, "split the text into smaller units, one question per unit");
    const ids = Object.keys(questions);
    if (ids.length === 0) refuse("JUDGE_REQUEST_REFUSED", "a request carries no question", "every request names at least one question");
    const boundary = "----e1judge" + Math.random().toString(16).slice(2);
    const head = (name: string, type: string, filename?: string) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"${filename === undefined ? "" : `; filename="${filename}"`}\r\nContent-Type: ${type}\r\n\r\n`;
    const enc = new TextEncoder();
    const parts: BlobPart[] = [enc.encode(head("request", "application/json")), enc.encode(JSON.stringify({ state, questions })), enc.encode("\r\n")];
    if (image !== undefined) {
      // a copy with its own ArrayBuffer: a view over a shared buffer is not a BlobPart to the type checker
      parts.push(enc.encode(head("image", "image/png", "cell.png")), new Uint8Array(image), enc.encode("\r\n"));
    }
    parts.push(enc.encode(`--${boundary}--\r\n`));
    let res: Response;
    try {
      res = await fetch(this.url, { method: "POST", headers: { "Content-Type": `multipart/form-data; boundary=${boundary}` }, body: new Blob(parts) });
    } catch (e) {
      throw new Refusal("JUDGE_UNAVAILABLE", `no answer from the System One judge at ${this.url}: ${e instanceof Error ? e.message : String(e)}`, "start the imajev server on the GPU (model-power) and re-run the stage");
    }
    if (!res.ok) {
      throw new Refusal("JUDGE_REQUEST_REFUSED", `${this.url} answered HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`, "correct the request shape (one image per request; choice criteria is option -> description) and resend");
    }
    const raw: unknown = await res.json();
    const answers = recordField(isRecord(raw) ? raw : {}, "answers");
    if (answers === undefined) refuse("JUDGE_RESPONSE_UNREADABLE", `the judge answered without an answers object: ${JSON.stringify(raw).slice(0, 200)}`, "the adapter changed; re-measure its contract");
    const out: Record<string, JudgeAnswer> = {};
    for (const id of ids) {
      if (!(id in answers)) refuse("JUDGE_RESPONSE_UNREADABLE", `question ${id} has no answer`, "the adapter dropped a question; re-measure its contract");
      out[id] = parseAnswer(id, questions[id], answers[id]);
    }
    return out;
  }

  /** One yes/no claim about one bounded text. */
  async noul(state: string, claim: string, criteria: NoulCriteria = STATED): Promise<number> {
    const answers = await this.ask({ q: { type: "noul", instructions: claim, criteria } }, undefined, state);
    return answers.q.p;
  }

  /** Control pair of the stated-level family: the probabilities of the true and the false statement. */
  async statedPair(trueState: string, falseState: string, claim: (state: string) => string, criteria: NoulCriteria = STATED): Promise<ControlPair> {
    const pTrue = await this.noul(trueState, claim(trueState), criteria);
    const pFalse = await this.noul(falseState, claim(falseState), criteria);
    return { pTrue, pFalse };
  }

  /** Control pair of a closed-choice family on one labelled image: the probabilities of the truth and of its distractor. */
  async imagePair(image: Uint8Array, question: Question, truth: string, distractor: string): Promise<ControlPair> {
    const answers = await this.ask({ q: question }, image);
    if (answers.q.type !== "choice") refuse("JUDGE_RESPONSE_UNREADABLE", "a choice control was not answered as a choice", "the adapter changed; re-measure its contract");
    return { pTrue: answers.q.probabilities[truth] ?? 0, pFalse: answers.q.probabilities[distractor] ?? 0 };
  }
}
