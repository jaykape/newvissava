import { useState, type ReactNode } from "react";
import type { Tab } from "./types";
import { CUSTOMER_SIDE, SUPPLIER_SIDE } from "./sides";
import Sidebar from "./components/Sidebar";
import Bills from "./pages/bills/Bills";
import Payments from "./pages/Payments";
import Prices from "./pages/Prices";
import Parties from "./pages/Parties";
import Products from "./pages/Products";
import Chat from "./pages/Chat";

// All pages stay mounted, so unsaved typing survives a tab switch.
// isActive tells a page it's visible, so it reloads its data.
// The customer and supplier pages are the same pages with a different side (src/sides.ts).
export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("bills");
  const page = (tab: Tab, render: (isActive: boolean) => ReactNode) => (
    <div hidden={activeTab !== tab}>{render(activeTab === tab)}</div>
  );

  return (
    <div className="app">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main>
        {page("bills", (a) => <Bills side={CUSTOMER_SIDE} isActive={a} />)}
        {page("payments", (a) => <Payments side={CUSTOMER_SIDE} isActive={a} />)}
        {page("prices", (a) => <Prices side={CUSTOMER_SIDE} isActive={a} />)}
        {page("customers", (a) => <Parties side={CUSTOMER_SIDE} isActive={a} />)}

        {page("purchases", (a) => <Bills side={SUPPLIER_SIDE} isActive={a} />)}
        {page("supplier-payments", (a) => <Payments side={SUPPLIER_SIDE} isActive={a} />)}
        {page("costs", (a) => <Prices side={SUPPLIER_SIDE} isActive={a} />)}
        {page("suppliers", (a) => <Parties side={SUPPLIER_SIDE} isActive={a} />)}

        {page("products", (a) => <Products isActive={a} />)}
        {page("chat", (a) => <Chat isActive={a} />)}
      </main>
    </div>
  );
}
