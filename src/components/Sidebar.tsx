import type { Tab } from "../types";
import { useTheme } from "../hooks/useTheme";

type Props = {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
};

const items: { tab: Tab; label: string }[] = [
  { tab: "bills", label: "บิล" },
  { tab: "payments", label: "การชำระเงิน" },
  { tab: "prices", label: "ราคา" },
  { tab: "customers", label: "ลูกค้า" },
  { tab: "products", label: "สินค้า" },
  { tab: "chat", label: "แชท" },
];

export default function Sidebar({ activeTab, onTabChange }: Props) {
  const { theme, toggle } = useTheme();

  return (
    <nav className="sidebar">
      <div className="logo">vissava</div>
      {items.map(({ tab, label }) => (
        <button
          key={tab}
          className={`sidebar-item ${activeTab === tab ? "active" : ""}`}
          onClick={() => onTabChange(tab)}
        >
          {label}
        </button>
      ))}
      <button className="sidebar-item theme-toggle" onClick={toggle} aria-pressed={theme === "dark"}>
        {theme === "dark" ? "☀️ โหมดสว่าง" : "🌙 โหมดมืด"}
      </button>
    </nav>
  );
}
