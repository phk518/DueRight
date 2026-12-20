import React from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  BarChart3,
  Calculator,
  FileSpreadsheet,
  FileText,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { isValidIsoDate } from "../lib/dates";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: BarChart3, end: true },
  { to: "/invoices", label: "Invoices", icon: FileText, end: false },
  { to: "/import", label: "Import CSV", icon: FileSpreadsheet, end: false },
  { to: "/roi", label: "ROI", icon: Calculator, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false },
] as const;

export const PROTOTYPE_DISCLAIMER =
  "Prototype. Messaging and payments are simulated. Demo data. Not legal or tax advice.";

export const Layout: React.FC = () => {
  const { state, setAsOf, storageBanner, resetDemoData } = useApp();

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    if (isValidIsoDate(next)) {
      setAsOf(next);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <div className="bg-amber-100 border-b border-amber-300 text-amber-950 text-xs font-medium px-4 py-1.5 text-center">
        {PROTOTYPE_DISCLAIMER}
      </div>

      {storageBanner && (
        <div
          role="alert"
          className="bg-rose-50 border-b border-rose-200 text-rose-900 text-xs px-4 py-2 flex flex-wrap items-center justify-center gap-3"
        >
          <span>{storageBanner}</span>
          <button
            type="button"
            onClick={resetDemoData}
            className="underline font-semibold hover:text-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 rounded px-1"
          >
            Reset demo data
          </button>
        </div>
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base font-bold leading-tight text-slate-900">DueRight</div>
              <div className="text-xs text-slate-500">{state.supplier.name}</div>
            </div>
          </div>

          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isActive
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <label htmlFor="demo-as-of" className="text-xs font-medium text-slate-600">
              Demo date (simulated):
            </label>
            <input
              id="demo-as-of"
              type="date"
              value={state.asOf}
              onChange={handleDateChange}
              className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>

      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-600">
        {PROTOTYPE_DISCLAIMER}
      </footer>
    </div>
  );
};