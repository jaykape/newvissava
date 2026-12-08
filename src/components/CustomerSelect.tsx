import type { Customer } from "../types";
import SearchSelect from "./SearchSelect";

type Props = {
  id: string; // must be unique on the page
  customers: Customer[];
  onChange: (customer: Customer | null) => void; // null while the user is typing
  defaultText?: string;
};

// Customer search, used by several pages: matches the name or any alias.
export default function CustomerSelect({ id, customers, onChange, defaultText }: Props) {
  return (
    <SearchSelect
      id={id}
      items={customers}
      getKey={(c) => c.id}
      getLabel={(c) => c.name}
      getSearchText={(c) => [c.name, ...c.aliases].join(" ")}
      onPick={onChange}
      onTextChange={() => onChange(null)}
      defaultText={defaultText}
      placeholder="ค้นหาชื่อลูกค้า"
    />
  );
}
