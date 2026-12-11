import type { Party } from "../types";
import SearchSelect from "./SearchSelect";

type Props = {
  id: string; // must be unique on the page
  parties: Party[];
  word: string; // ลูกค้า or ซัพพลายเออร์, for the placeholder
  onChange: (party: Party | null) => void; // null while the user is typing
  defaultText?: string;
};

// Customer or supplier search, used by several pages: matches the name or any alias.
export default function PartySelect({ id, parties, word, onChange, defaultText }: Props) {
  return (
    <SearchSelect
      id={id}
      items={parties}
      getKey={(p) => p.id}
      getLabel={(p) => p.name}
      getSearchText={(p) => [p.name, ...p.aliases].join(" ")}
      onPick={onChange}
      onTextChange={() => onChange(null)}
      defaultText={defaultText}
      placeholder={`ค้นหาชื่อ${word}`}
    />
  );
}
