import { useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import {
  ELYRIAN_ALPHABET,
  ELYRIAN_GRAMMAR_NOTES,
} from "../data/elyrianScript";
import { ELYRIAN_LEXICON } from "../data/lore";
import type { LearnedWordRecord } from "../db/eternityDb";
import { ElyrianWord } from "./ElyrianGlyph";

interface ElyrianDecoderViewProps {
  words: LearnedWordRecord[];
  onDecodeWord: (word: string, glyph: string, meaning: string) => void;
}

const DECODER_OPTIONS = ELYRIAN_LEXICON.map((entry) => entry.meaning);

export function ElyrianDecoderView({ words, onDecodeWord }: ElyrianDecoderViewProps) {
  const learnedMap = new Map(words.map((w) => [w.word, w]));
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [wrongGuess, setWrongGuess] = useState<string | null>(null);
  const [composerText, setComposerText] = useState("Aethera Angela Bilal Eternis");
  const [showAlphabet, setShowAlphabet] = useState(false);

  const activeEntry = ELYRIAN_LEXICON.find((w) => w.word === selectedWord) ?? null;

  const handleGuess = (meaning: string) => {
    if (!activeEntry) return;
    if (meaning === activeEntry.meaning) {
      onDecodeWord(activeEntry.word, activeEntry.glyph, activeEntry.meaning);
      setWrongGuess(null);
      setSelectedWord(null);
    } else {
      setWrongGuess(meaning);
    }
  };

  return (
    <div className="menu-stack">
      <div className="elyrian-hero-banner">
        <div>
          <h3>The Elyrian Script &amp; Language</h3>
          <p className="menu-lead">
            Ancient calligraphic language of the Seven Realms ({words.length}/{ELYRIAN_LEXICON.length} words deciphered).
            Select any undeciphered tablet below to match its meaning from context, or write your own phrase in live Elyrian calligraphy.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setShowAlphabet((prev) => !prev)}
        >
          {showAlphabet ? "Hide 30-Glyph Alphabet" : "View 30-Glyph Alphabet"}
        </button>
      </div>

      {/* Live Elyrian Calligraphic Translator */}
      <div className="elyrian-translator-box">
        <label htmlFor="elyrian-input" className="elyrian-label">
          Live Elyrian Calligraphy Renderer (SOV Sacred Script)
        </label>
        <input
          id="elyrian-input"
          type="text"
          className="elyrian-input"
          value={composerText}
          onChange={(e) => setComposerText(e.target.value)}
          placeholder="Type any name or Elyrian phrase (e.g. Aethera Angela Eternis)..."
        />
        <div className="elyrian-render-stage">
          <ElyrianWord text={composerText || "Eternis"} size={42} color="#f6d687" />
        </div>
        <div className="elyrian-grammar-strip">
          {ELYRIAN_GRAMMAR_NOTES.map((note) => (
            <span key={note} className="grammar-chip">
              {note}
            </span>
          ))}
        </div>
      </div>

      {showAlphabet && (
        <div className="elyrian-alphabet-grid">
          {ELYRIAN_ALPHABET.map((g) => (
            <div key={g.token} className="alphabet-tile">
              <ElyrianWord text={g.token} size={30} color="#f4cf7a" />
              <strong>{g.token.toUpperCase()}</strong>
              <span>{g.ipa}</span>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Chants-of-Sennaar Style Decoder Panel */}
      {activeEntry && (
        <div className="decoder-puzzle-card">
          <div className="decoder-puzzle-head">
            <ElyrianWord text={activeEntry.word} size={44} color="#ffe39a" />
            <div>
              <div className="decoder-word-roman">{activeEntry.word}</div>
              <p className="decoder-hint">Context Clue: &ldquo;{activeEntry.hint}&rdquo;</p>
            </div>
          </div>
          <div className="decoder-options-grid">
            {DECODER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                className={`decoder-opt-btn ${wrongGuess === opt ? "wrong" : ""}`}
                onClick={() => handleGuess(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
          {wrongGuess && (
            <div className="decoder-feedback">
              Not quite — re-read the context clue from the realm tablet and try another meaning.
            </div>
          )}
        </div>
      )}

      {/* Lexicon Cards */}
      <div className="list-cards">
        {ELYRIAN_LEXICON.map((entry) => {
          const learned = learnedMap.get(entry.word);
          return (
            <div key={entry.word} className={`lore-card ${learned ? "unlocked" : ""}`}>
              <div className="lore-title-row">
                <ElyrianWord text={entry.word} size={28} color={learned ? "#f6d687" : "#96a6c9"} />
                <strong>{entry.word}</strong>
                {learned ? (
                  <span className="lore-badge">
                    <CheckCircle2 size={13} /> {entry.meaning}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-decode-mini"
                    onClick={() => {
                      setWrongGuess(null);
                      setSelectedWord(entry.word);
                    }}
                  >
                    <Sparkles size={13} /> Decode
                  </button>
                )}
              </div>
              <p>{entry.hint}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
