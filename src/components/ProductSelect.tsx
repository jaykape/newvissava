import type { Product } from "../types";
import ProductName from "./ProductName";
import SearchSelect from "./SearchSelect";
import { productSearchText } from "../utils";

type Props = {
  id: string; // must be unique on the page
  products: Product[];
  onPick: (product: Product) => void;
  onTextChange?: () => void;
  clearOnPick?: boolean;
  placeholder?: string;
};

// Product search, used by several pages: matches the name, the SKU or the other names.
export default function ProductSelect({ id, products, onPick, onTextChange, clearOnPick, placeholder }: Props) {
  return (
    <SearchSelect
      id={id}
      items={products}
      getKey={(p) => p.id}
      getLabel={(p) => p.name_th} // the text box after a pick stays plain text
      renderLabel={(p) => <ProductName name={p.name_th} />}
      getSearchText={productSearchText}
      onPick={onPick}
      onTextChange={onTextChange}
      clearOnPick={clearOnPick}
      placeholder={placeholder ?? "ค้นหาสินค้า (ชื่อหรือรหัส)"}
    />
  );
}
