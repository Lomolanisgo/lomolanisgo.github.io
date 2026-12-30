import { useEffect, useRef } from "react";
import type { RecordEntry, Status, Word } from "./model";
import { statusNames } from "./model";
export function Icon({ name }: { name: "book" | "moon" | "sun" | "search" }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "book" ? (
        <>
          <path d="M12 6c-3-2-6-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Z" />
          <path d="M12 6v15" />
        </>
      ) : name === "moon" ? (
        <path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z" />
      ) : name === "search" ? (
        <>
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
        </>
      )}
    </svg>
  );
}
export function WordActions({
  word,
  record,
  onChange,
}: {
  word: Word;
  record?: RecordEntry;
  onChange: (id: string, patch: Partial<RecordEntry>) => void;
}) {
  return (
    <div className="word-actions">
      <button
        className={"favorite " + (record?.favorite ? "selected" : "")}
        aria-label={`${record?.favorite ? "取消收藏" : "收藏"} ${word.Dutch}`}
        aria-pressed={!!record?.favorite}
        onClick={() => onChange(word.ID, { favorite: !record?.favorite })}
      >
        {record?.favorite ? "★" : "☆"}
      </button>
      <select
        aria-label={`${word.Dutch} 学习状态`}
        value={record?.status || "new"}
        onChange={(e) =>
          onChange(word.ID, { status: e.target.value as Status })
        }
      >
        {Object.entries(statusNames).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
export function Details({
  word,
  record,
  onChange,
  onClose,
}: {
  word: Word;
  record?: RecordEntry;
  onChange: (id: string, patch: Partial<RecordEntry>) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => previous?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="word-title"
    >
      <div className="dialog-header">
        <span className="eyebrow">词汇详情 · {word.ID}</span>
        <button onClick={onClose} aria-label="关闭词汇详情">
          ✕
        </button>
      </div>
      <h2 id="word-title" lang="nl">
        {word.Dutch}
      </h2>
      {word.Article && <p className="hanja">{word.Article}</p>}
      <div className="meta">
        {word.POS} · {word.Level} · {word.Word_Type}
      </div>
      <Listen word={word} />
      <WordActions word={word} record={record} onChange={onChange} />
      <dl>
        <dt>中文释义</dt>
        <dd>{word.Chinese || "未提供"}</dd>
        <dt>英文释义</dt>
        <dd>{word.English || "未提供"}</dd>
        {word.Plural && (
          <>
            <dt>复数</dt>
            <dd>{word.Plural}</dd>
          </>
        )}
      </dl>
      {word.POS !== "表达" && (
        <a
          target="_blank"
          rel="noreferrer"
          href={`https://en.wiktionary.org/wiki/${encodeURIComponent(word.Dutch)}#Dutch`}
        >
          Wiktionary ↗
        </a>
      )}
    </dialog>
  );
}
export function Listen({ word }: { word: Word }) {
  if (!("speechSynthesis" in window)) return null;
  return (
    <button
      className="text-button"
      onClick={() => {
        const utterance = new SpeechSynthesisUtterance(
          [word.Article, word.Dutch].filter(Boolean).join(" "),
        );
        utterance.lang = "nl-NL";
        utterance.rate = 0.9;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      }}
    >
      ▷ 朗读
    </button>
  );
}
