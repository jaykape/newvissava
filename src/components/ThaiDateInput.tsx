import { useEffect, useRef, useState } from "react";
import { dateLabel, parseThaiDate } from "../utils";

type Props = {
  id?: string;
  value: string; // "YYYY-MM-DD", or "" for no date when optional
  onChange: (date: string) => void; // called only with a real date, or "" when an optional box is emptied
  optional?: boolean; // an empty box is allowed (e.g. a filter), and means no date
};

// A date box shown and typed as day/month/Buddhist year ("28/11/2569").
// The browser's own date input can't do that (it follows the browser's locale and Western years),
// so this is a text box, plus a button that opens the browser's calendar.
export default function ThaiDateInput({ id, value, onChange, optional = false }: Props) {
  const label = (date: string) => (date ? dateLabel(date) : "");
  const [text, setText] = useState(() => label(value));
  const [focused, setFocused] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  // Follow outside changes (a reset form, the calendar), but never rewrite what is being typed.
  useEffect(() => {
    if (!focused) setText(label(value));
  }, [value, focused]);

  const empty = optional && text.trim() === "";
  const invalid = !empty && parseThaiDate(text) === null;

  function type(next: string) {
    setText(next);
    if (optional && next.trim() === "") return onChange("");
    const date = parseThaiDate(next);
    if (date) onChange(date);
  }

  function openCalendar() {
    const input = picker.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus(); // older browsers without showPicker
    }
  }

  return (
    <span className="thai-date">
      <input
        id={id}
        className="thai-date-text"
        inputMode="numeric"
        placeholder="วว/ดด/ปปปป"
        value={text}
        aria-invalid={invalid}
        onChange={(e) => type(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)} // the effect then shows the last good date, tidied up
      />
      <button type="button" className="icon" aria-label="เลือกจากปฏิทิน" onClick={openCalendar}>📅</button>
      <input
        ref={picker}
        type="date"
        className="thai-date-picker"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </span>
  );
}
