import type { Tab } from "../types";
import { useTheme } from "../hooks/useTheme";

type Props = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
};

// Customer pages and supplier pages each sit on their own tinted background.
const groups: { kind: string; items: { tab: Tab; label: string }[] }[] = [
  {
    kind: "customer",
    items: [
      { tab: "bills", label: "บิล" },
      { tab: "payments", label: "รับชำระเงิน" },
      { tab: "prices", label: "ราคาขาย" },
      { tab: "customers", label: "ลูกค้า" },
    ],
  },
  {
    kind: "supplier",
    items: [
      { tab: "purchases", label: "นำเข้า" },
      { tab: "supplier-payments", label: "การจ่ายเงิน" },
      { tab: "costs", label: "ราคาทุน" },
      { tab: "suppliers", label: "ซัพพลายเออร์" },
    ],
  },
  {
    kind: "shared",
    items: [
      { tab: "products", label: "สินค้า" },
      { tab: "chat", label: "แชท" },
    ],
  },
];

export default function Sidebar({ activeTab, onTabChange }: Props) {
  const { theme, toggle } = useTheme();

  return (
    <nav className="sidebar">
      <div className="logo">vissava</div>
      {groups.map(({ kind, items }) => (
        <div key={kind} className={`sidebar-group ${kind}`}>
          {items.map(({ tab, label }) => (
            <button
              key={tab}
              className={`sidebar-item ${activeTab === tab ? "active" : ""}`}
              onClick={() => onTabChange(tab)}
            >
              {label}
            </button>
          ))}
        </div>
      ))}
      <button className="sidebar-item theme-toggle" onClick={toggle} aria-pressed={theme === "dark"}>
        {theme === "dark" ? "☀️ โหมดสว่าง" : "🌙 โหมดมืด"}
      </button>
    </nav>
  );
}
