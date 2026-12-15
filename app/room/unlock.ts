/**
 * The hidden unlock on /room: typing "studio" anywhere, or the Konami
 * sequence. Pure, so it is testable: feed it every key, it answers whether
 * the sequence just completed.
 */
const WORD = "studio";
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

export function unlockMatcher() {
  let keys: string[] = [];
  return (key: string): boolean => {
    keys = [...keys, key.length === 1 ? key.toLowerCase() : key].slice(-KONAMI.length);
    const word = keys.slice(-WORD.length).join("") === WORD;
    const konami = keys.join(",") === KONAMI.join(",");
    if (word || konami) keys = [];
    return word || konami;
  };
}

/** The board's lines: trimmed, non-empty, at most five, each short. */
export function boardLines(raw: { title?: unknown; items?: unknown }) {
  const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 40) : "This week";
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((i): i is string => typeof i === "string" && i.trim() !== "")
        .map((i) => i.trim().slice(0, 48))
        .slice(0, 5)
    : [];
  return { title, items };
}
