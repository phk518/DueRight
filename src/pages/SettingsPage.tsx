import React, { useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { useApp } from "../context/AppContext";
import { badge } from "../data/facts";
import { isValidIsoDate } from "../lib/dates";
import { getOrderedStages, validateStageOffsets } from "../lib/stages";
import type {
  MessageChannel,
  SupplierActivity,
  SupplierProfile,
  SupplierTier,
  WorkflowStageConfig,
} from "../types";

const TIERS: SupplierTier[] = ["Micro", "Small", "Medium"];
const ACTIVITIES: SupplierActivity[] = ["Manufacturing", "Service", "Trading"];
const CHANNELS: MessageChannel[] = ["WhatsApp", "Email"];

export const SettingsPage: React.FC = () => {
  const { state, facts, setAsOf, updateSupplier, updateStages, resetDemoData } = useApp();

  const [supplierDraft, setSupplierDraft] = useState<SupplierProfile>({ ...state.supplier });
  const [stagesDraft, setStagesDraft] = useState<WorkflowStageConfig[]>(() =>
    getOrderedStages(state.settings.stages).map((s) => ({ ...s, channels: [...s.channels] })),
  );
  const [supplierSaved, setSupplierSaved] = useState(false);
  const [stagesError, setStagesError] = useState<string | null>(null);
  const [stagesSaved, setStagesSaved] = useState(false);

  const handleSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSupplier(supplierDraft);
    setSupplierSaved(true);
    setTimeout(() => setSupplierSaved(false), 2500);
  };

  const handleStageOffsetChange = (index: number, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    setStagesDraft((prev) =>
      prev.map((st, idx) => (idx === index ? { ...st, offsetDays: Math.trunc(num) } : st)),
    );
    setStagesError(null);
    setStagesSaved(false);
  };

  const handleStageToggle = (index: number) => {
    setStagesDraft((prev) =>
      prev.map((st, idx) => (idx === index ? { ...st, enabled: !st.enabled } : st)),
    );
    setStagesSaved(false);
  };

  const handleStageChannelToggle = (index: number, channel: MessageChannel) => {
    setStagesDraft((prev) =>
      prev.map((st, idx) => {
        if (idx !== index) return st;
        const exists = st.channels.includes(channel);
        const nextChannels = exists
          ? st.channels.filter((c) => c !== channel)
          : [...st.channels, channel];
        return { ...st, channels: nextChannels };
      }),
    );
    setStagesSaved(false);
  };

  const handleStagesSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStageOffsets(stagesDraft);
    if (!validation.valid) {
      setStagesError(validation.error);
      setStagesSaved(false);
      return;
    }
    setStagesError(null);
    updateStages(stagesDraft);
    setStagesSaved(true);
    setTimeout(() => setStagesSaved(false), 2500);
  };

  const handleReset = () => {
    resetDemoData();
    setSupplierDraft({ ...state.supplier });
    setStagesError(null);
    setStagesSaved(false);
  };

  const factList = Array.from(facts.values());

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure demo supplier profile, follow-up stages, simulated date, and inspect the fact register.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset demo data
        </button>
      </div>

      {/* Demo Date */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900">Demo date (simulated)</h2>
        <p className="text-xs text-slate-600 mt-1">
          All ageing, risk scores, DSO, and statutory due-date checks calculate relative to this date.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label htmlFor="settings-as-of" className="text-sm font-medium text-slate-700">
            As-of date (ISO):
          </label>
          <input
            id="settings-as-of"
            type="date"
            value={state.asOf}
            onChange={(e) => {
              if (isValidIsoDate(e.target.value)) setAsOf(e.target.value);
            }}
            className="border border-slate-300 rounded-md px-3 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={() => setAsOf("2026-12-30")}
            className="text-xs font-medium text-indigo-700 hover:underline focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded px-1"
          >
            Reset to 2026-12-30
          </button>
        </div>
      </section>

      {/* Supplier Profile */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900">Supplier profile (demo identifiers only)</h2>
        <p className="text-xs text-slate-600 mt-1">
          Changing Udyam tier, activity, or registration date updates statutory compliance gates immediately.
        </p>
        <form onSubmit={handleSupplierSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="sup-name" className="block text-xs font-medium text-slate-700">
              Business name
            </label>
            <input
              id="sup-name"
              type="text"
              value={supplierDraft.name}
              onChange={(e) => setSupplierDraft({ ...supplierDraft, name: e.target.value })}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="sup-tier" className="block text-xs font-medium text-slate-700">
              Udyam tier
            </label>
            <select
              id="sup-tier"
              value={supplierDraft.udyamTier}
              onChange={(e) =>
                setSupplierDraft({ ...supplierDraft, udyamTier: e.target.value as SupplierTier })
              }
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sup-activity" className="block text-xs font-medium text-slate-700">
              Activity
            </label>
            <select
              id="sup-activity"
              value={supplierDraft.activity}
              onChange={(e) =>
                setSupplierDraft({
                  ...supplierDraft,
                  activity: e.target.value as SupplierActivity,
                })
              }
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {ACTIVITIES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sup-urn" className="block text-xs font-medium text-slate-700">
              Udyam number (fake demo)
            </label>
            <input
              id="sup-urn"
              type="text"
              value={supplierDraft.udyamNumber}
              onChange={(e) => setSupplierDraft({ ...supplierDraft, udyamNumber: e.target.value })}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="sup-urn-date" className="block text-xs font-medium text-slate-700">
              Udyam registration date
            </label>
            <input
              id="sup-urn-date"
              type="date"
              value={supplierDraft.udyamRegistrationDate}
              onChange={(e) =>
                setSupplierDraft({ ...supplierDraft, udyamRegistrationDate: e.target.value })
              }
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="sup-vpa" className="block text-xs font-medium text-slate-700">
              Demo UPI VPA (fake)
            </label>
            <input
              id="sup-vpa"
              type="text"
              value={supplierDraft.demoVpa}
              onChange={(e) => setSupplierDraft({ ...supplierDraft, demoVpa: e.target.value })}
              className="mt-1 w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save supplier profile
            </button>
            {supplierSaved && (
              <span className="text-xs font-medium text-emerald-700">Supplier profile saved.</span>
            )}
          </div>
        </form>
      </section>

      {/* Workflow Stages */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900">Follow-up workflow stages</h2>
        <p className="text-xs text-slate-600 mt-1">
          Offsets (days from due date) must be strictly increasing. Saved to browser storage.
        </p>

        <form onSubmit={handleStagesSubmit} className="mt-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4">Stage</th>
                  <th className="py-2 pr-4">Enabled</th>
                  <th className="py-2 pr-4">Offset (days)</th>
                  <th className="py-2 pr-4">Channels</th>
                  <th className="py-2">Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stagesDraft.map((stage, idx) => (
                  <tr key={stage.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{stage.id}</td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="checkbox"
                        aria-label={`Enable ${stage.id}`}
                        checked={stage.enabled}
                        onChange={() => handleStageToggle(idx)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      <input
                        type="number"
                        aria-label={`${stage.id} offset days`}
                        value={stage.offsetDays}
                        onChange={(e) => handleStageOffsetChange(idx, e.target.value)}
                        className="w-24 border border-slate-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-3">
                        {CHANNELS.map((ch) => (
                          <label key={ch} className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={stage.channels.includes(ch)}
                              onChange={() => handleStageChannelToggle(idx, ch)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            {ch}
                          </label>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 text-xs text-slate-600">
                      {stage.highRiskOnly ? "High risk only" : "All eligible open invoices"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {stagesError && (
            <div role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
              {stagesError}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save workflow stages
            </button>
            {stagesSaved && (
              <span className="text-xs font-medium text-emerald-700">Workflow stages saved.</span>
            )}
          </div>
        </form>
      </section>

      {/* Fact Register Viewer */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900">Fact register (src/data/facts.json)</h2>
        <p className="text-xs text-slate-600 mt-1">
          Every statutory number, rate, and limit shown in DueRight comes from this register. Unverified facts disable dependent features.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-left uppercase text-slate-500">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Value</th>
                <th className="py-2 pr-3">Statement</th>
                <th className="py-2">Checked</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {factList.map((f) => {
                const label = badge(f.id, facts);
                const badgeClass =
                  label === "Primary"
                    ? "bg-emerald-100 text-emerald-800"
                    : label === "Secondary"
                      ? "bg-sky-100 text-sky-800"
                      : "bg-slate-200 text-slate-700";

                return (
                  <tr key={f.id}>
                    <td className="py-2 pr-3 font-mono text-slate-800 whitespace-nowrap">{f.id}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <span className={`inline-block px-2 py-0.5 rounded font-semibold ${badgeClass}`}>
                        {label === "Unverified" ? "Unverified, confirm before use" : label}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-slate-900 whitespace-nowrap">
                      {String(f.value)}
                    </td>
                    <td className="py-2 pr-3 text-slate-700">{f.statement}</td>
                    <td className="py-2 text-slate-500 whitespace-nowrap">{f.checked_on ?? "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};