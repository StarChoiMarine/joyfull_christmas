"use client";

import { useState } from "react";
import { verseRecommendations } from "../lib/verse-recommendations";

export default function VerseCardPicker({ selected, onSelect }: {
  selected: string;
  onSelect: (reference: string, body: string) => void;
}) {
  const [index, setIndex] = useState(() => {
    const existing = verseRecommendations.findIndex(({ verses }) => verses.some(([reference]) => reference === selected));
    return Math.max(0, existing);
  });
  const category = verseRecommendations[index];
  return (
    <fieldset className="verse-picker">
      <legend>상황별 말씀 추천</legend>
      <div className="verse-themes">
        {verseRecommendations.map((entry, position) => (
          <button type="button" key={entry.label} aria-pressed={index === position} onClick={() => setIndex(position)}>{entry.label}</button>
        ))}
      </div>
      <p className="verse-situation">{category.situation}</p>
      <div className="verse-card-options" aria-label={category.situation}>
        {category.verses.map(([reference, body]) => (
          <button type="button" key={reference} aria-pressed={selected === reference} onClick={() => onSelect(reference, body)}>
            <strong>{reference}</strong><span>{body}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
