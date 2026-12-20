import React from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AppProvider } from "./context/AppContext";
import { BuyerPayPage } from "./pages/BuyerPayPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ImportPage } from "./pages/ImportPage";
import { InvoiceDetailPage } from "./pages/InvoiceDetailPage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { SettingsPage } from "./pages/SettingsPage";

const PageStub: React.FC<{ title: string }> = ({ title }) => (
  <div className="bg-white border border-slate-200 rounded-lg p-6">
    <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
    <p className="text-sm text-slate-600 mt-1">Module loading in upcoming turn.</p>
  </div>
);

export const App: React.FC = () => {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route path="/pay/:invoiceId" element={<BuyerPayPage />} />
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/:invoiceId" element={<InvoiceDetailPage />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/roi" element={<PageStub title="ROI Calculator" />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AppProvider>
  );
};

export default App;