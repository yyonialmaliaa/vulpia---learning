import { Check, MessageSquareText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { QuestionType } from "@/generated/prisma/enums";
import { QUESTION_TYPE } from "@/lib/assessments";
import { cn, formatDecimal } from "@/lib/utils";

const LETTERS = "ABCDEF";

type Option = { id: string; text: string; isCorrect: boolean };

function OptionRow({ option, index, trueFalse, selected, showKey }: { option: Option; index: number; trueFalse: boolean; selected: boolean; showKey: boolean }) {
  const correct = showKey && option.isCorrect;
  return (
    <li className={cn("flex items-start gap-3 rounded-2xl p-3", correct ? "bg-secondary-100" : selected ? "bg-red-50" : "bg-canvas")}>
      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full font-display text-xs font-bold", correct ? "bg-secondary-400 text-secondary-950" : selected ? "bg-red-200 text-red-900" : "bg-white text-ink-soft")}>
        {trueFalse ? (index === 0 ? "B" : "S") : LETTERS[index]}
      </span>
      <span className="min-w-0 flex-1 pt-0.5 text-sm whitespace-pre-line">{option.text}</span>
      {selected && <span className="shrink-0 pt-0.5 text-xs font-semibold text-ink-soft">Jawaban siswa</span>}
      {correct && <Check className="mt-0.5 size-4 shrink-0 text-secondary-800" aria-label="Kunci jawaban" />}
    </li>
  );
}

export function QuestionPreview({ type, prompt, options, explanation }: { type: QuestionType; prompt: string; options: Option[]; explanation: string | null }) {
  return (
    <div>
      <p className="text-[15px] leading-relaxed whitespace-pre-line">{prompt}</p>
      {type !== "ESSAY" && (
        <ol className="mt-4 space-y-2">
          {options.map((option, i) => (
            <OptionRow key={option.id} option={option} index={i} trueFalse={type === "TRUE_FALSE"} selected={false} showKey />
          ))}
        </ol>
      )}
      {explanation && (
        <div className="mt-4 rounded-2xl bg-primary-50 p-4 text-sm">
          <p className="font-display font-bold text-primary-800">{type === "ESSAY" ? "Pedoman koreksi" : "Pembahasan"}</p>
          <p className="mt-1 leading-relaxed whitespace-pre-line text-ink-soft">{explanation}</p>
        </div>
      )}
    </div>
  );
}

export type ReviewItem = {
  questionId: string;
  number: number;
  type: QuestionType;
  prompt: string;
  points: number;
  explanation: string | null;
  options: Option[];
  selectedOptionId: string | null;
  essayAnswer: string | null;
  score: number | null;
  feedback: string | null;
};

function verdict(item: ReviewItem) {
  if (item.type === "ESSAY") {
    if (!item.essayAnswer?.trim()) return <Badge tone="slate">Tidak dijawab</Badge>;
    if (item.score === null) return <Badge tone="peach">Menunggu koreksi</Badge>;
    return (
      <Badge tone="lime">
        {formatDecimal(item.score)}/{formatDecimal(item.points)} poin
      </Badge>
    );
  }
  if (!item.selectedOptionId) return <Badge tone="slate">Tidak dijawab</Badge>;
  return item.options.find((o) => o.id === item.selectedOptionId)?.isCorrect ? (
    <Badge tone="lime">
      <Check aria-hidden />
      Benar
    </Badge>
  ) : (
    <Badge tone="red">
      <X aria-hidden />
      Salah
    </Badge>
  );
}

/** Jawaban per soal beserta kunci dan pembahasan */
export function AttemptReview({ items }: { items: ReviewItem[] }) {
  return (
    <ol className="space-y-4">
      {items.map((item) => (
        <li key={item.questionId} className="rounded-2xl bg-white p-5 shadow-card sm:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="font-display text-sm font-bold text-primary-700">Soal {item.number}</span>
            <Badge tone="outline">{QUESTION_TYPE[item.type].label}</Badge>
            <span className="flex-1" />
            {verdict(item)}
          </div>
          <p className="text-[15px] leading-relaxed whitespace-pre-line">{item.prompt}</p>
          {item.type === "ESSAY" ? (
            <div className="mt-4 rounded-2xl bg-canvas p-4 text-sm leading-relaxed whitespace-pre-line">{item.essayAnswer?.trim() || <span className="text-ink-muted">Tidak ada jawaban.</span>}</div>
          ) : (
            <ol className="mt-4 space-y-2">
              {item.options.map((option, i) => (
                <OptionRow key={option.id} option={option} index={i} trueFalse={item.type === "TRUE_FALSE"} selected={option.id === item.selectedOptionId} showKey />
              ))}
            </ol>
          )}
          {item.feedback && (
            <div className="mt-3 rounded-2xl bg-secondary-50 p-4 text-sm">
              <p className="flex items-center gap-1.5 font-display font-bold">
                <MessageSquareText className="size-4" aria-hidden />
                Komentar guru
              </p>
              <p className="mt-1 leading-relaxed whitespace-pre-line text-ink-soft">{item.feedback}</p>
            </div>
          )}
          {item.explanation && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-primary-700">{item.type === "ESSAY" ? "Pedoman jawaban" : "Pembahasan"}</summary>
              <p className="mt-1 leading-relaxed whitespace-pre-line text-ink-soft">{item.explanation}</p>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
