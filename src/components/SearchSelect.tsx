import "./SearchSelect.css";
import { useEffect, useState, type ReactNode } from "react";
import { searchRank, searchTokens } from "../utils";

type Props<T> = {
  id: string; // also used by a <label htmlFor> outside
  items: T[];
  getKey: (item: T) => number | string;
  getLabel: (item: T) => string; // shown in the list, and in the box after picking
  renderLabel?: (item: T) => ReactNode; // how a row looks in the list, if not plain getLabel text
  getSearchText: (item: T) => string; // what typing is matched against: every space-separated word must appear in it
  onPick: (item: T) => void;
  onTextChange?: (text: string) => void; // called on every keystroke
  clearOnPick?: boolean; // empty the box after a pick (e.g. "add product")
  placeholder?: string;
  defaultText?: string; // text shown at first, e.g. the current choice when editing
};

export default function SearchSelect<T>({
  id,
  items,
  getKey,
  getLabel,
  renderLabel,
  getSearchText,
  onPick,
  onTextChange,
  clearOnPick = false,
  placeholder,
  defaultText = "",
}: Props<T>) {
  const [text, setText] = useState(defaultText);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0); // index of the row Enter would pick
  // false right after clicking in or picking: show every item, even if the box holds the last pick
  const [typed, setTyped] = useState(false);

  const tokens = typed ? searchTokens(text) : [];
  // Every match, best first (no cap: a cap hid real matches, e.g. "6" matches 67 products).
  const matches = searchRank(items, getSearchText, tokens);
  const showList = open && matches.length > 0;
  const optionId = (i: number) => `${id}-option-${i}`;

  // Keep the highlighted row visible when moving with the arrow keys.
  useEffect(() => {
    if (showList) document.getElementById(optionId(highlight))?.scrollIntoView({ block: "nearest" });
  });

  function pick(item: T) {
    setText(clearOnPick ? "" : getLabel(item));
    setOpen(false);
    setTyped(false);
    onPick(item);
  }

  // Clicking in (or tabbing in) opens the full list, with the text selected so typing replaces it.
  // Selecting happens on click too: a mouse click's mouseup would undo a select done on focus.
  function openAll(e: React.SyntheticEvent<HTMLInputElement>) {
    if (open && typed) return; // mid-search: a click only moves the cursor
    if (!open) {
      setOpen(true);
      setTyped(false);
      setHighlight(0);
    }
    e.currentTarget.select();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return; // a Thai IME is still composing
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setHighlight((h) => Math.min(h + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter" && showList) {
      e.preventDefault();
      pick(matches[highlight]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="search-select">
      <input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-activedescendant={showList ? optionId(highlight) : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setTyped(true);
          setHighlight(0);
          onTextChange?.(e.target.value);
        }}
        onFocus={openAll}
        onClick={openAll} // also when the box already has focus, e.g. right after a pick
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />

      {showList && (
        <ul className="search-options" id={`${id}-list`} role="listbox">
          {matches.map((item, i) => (
            <li
              key={getKey(item)}
              id={optionId(i)}
              role="option"
              aria-selected={i === highlight}
              className={i === highlight ? "highlighted" : ""}
              // preventDefault keeps focus in the input, so onBlur doesn't close the list first
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(item)}
            >
              {renderLabel ? renderLabel(item) : getLabel(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
