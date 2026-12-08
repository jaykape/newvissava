import { useState } from "react";
import type { Tab } from "./types";
import Sidebar from "./components/Sidebar";
import Bills from "./pages/bills/Bills";
import Payments from "./pages/Payments";
import Prices from "./pages/Prices";
import Customers from "./pages/Customers";
import Products from "./pages/Products";
import Chat from "./pages/Chat";

// All pages stay mounted, so unsaved typing survives a tab switch.
// isActive tells a page it's visible, so it reloads its data.
export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("bills");

  return (
    <div className="app">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      <main>
        <div hidden={activeTab !== "bills"}>
          <Bills isActive={activeTab === "bills"} />
        </div>
        <div hidden={activeTab !== "payments"}>
          <Payments isActive={activeTab === "payments"} />
        </div>
        <div hidden={activeTab !== "prices"}>
          <Prices isActive={activeTab === "prices"} />
        </div>
        <div hidden={activeTab !== "customers"}>
          <Customers isActive={activeTab === "customers"} />
        </div>
        <div hidden={activeTab !== "products"}>
          <Products isActive={activeTab === "products"} />
        </div>
        <div hidden={activeTab !== "chat"}>
          <Chat isActive={activeTab === "chat"} />
        </div>
      </main>
    </div>
  );
}
