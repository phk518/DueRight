import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { SEED_INVOICES_CSV } from "../data/seedInvoices";
import {
  buildCsvTemplate,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  parseInvoicesCsvText,
  type CsvParseResult,
} from "../lib/csv";

export const ImportPage: React.FC = () => {
  const { importInvoices } = useApp();
  const navigate = useNavigate();

  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [parseResult, setParseResult] = useState<CsvParseResult | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [importedFlash, setImportedFlash] = useState<string | null>(null);

  const handleDownloadTemplate = () => {
    const csv = buildCsvTemplate();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dueright-invoices-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSample = () => {
    const blob = new Blob([SEED_INVOICES_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dueright-sample-20-invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setParseResult(null);
    setImportedFlash(null);

    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_CSV_BYTES) {
      setFileError(
        `File is ${(file.size / 1024).toFixed(0)} KB; maximum allowed size is ${Math.round(MAX_CSV_BYTES / 1024)} KB.`,
      );
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      setParseResult(parseInvoicesCsvText(text));
    };
    reader.onerror = () => {
      setFileError("Could not read the selected file.");
    };
    reader.readAsText(file);
  };

  const handleCommitImport = () => {
    if (!parseResult || parseResult.invoices.length === 0) return;
    importInvoices(parseResult.invoices, mode);
    setImportedFlash(
      `Imported ${parseResult.invoices.length} invoice${parseResult.invoices.length === 1 ? "" : "s"} (${mode}).`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Import Invoices (CSV)</h1>
          <p className="text-sm text-slate-600 mt-1">
            Upload a CSV up to 1 MB ({MAX_CSV_ROWS} rows max). Valid rows are previewed before saving to browser storage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Blank template CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Sample 20-row CSV
          </button>
        </div>
      </div>

      {/* Upload Box */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <label
          htmlFor="csv-file-input"
          className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-8 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition-colors"
        >
          <Upload className="h-8 w-8 text-indigo-600" aria-hidden="true" />
          <span className="mt-2 text-sm font-medium text-slate-900">
            {fileName ? `Selected: ${fileName}` : "Choose a CSV file to validate"}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            UTF-8 CSV with the 19 required DueRight columns
          </span>
          <input
            id="csv-file-input"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {fileError && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 text-rose-800 rounded-md px-4 py-2.5 text-sm"
          >
            {fileError}
          </div>
        )}
      </section>

      {/* Validation Results */}
      {parseResult && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Validation summary</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Read {parseResult.totalRowsRead} row{parseResult.totalRowsRead === 1 ? "" : "s"}:{" "}
                <strong className="text-emerald-700">{parseResult.invoices.length} valid</strong>,{" "}
                <strong className="text-rose-700">{parseResult.errors.length} error{parseResult.errors.length === 1 ? "" : "s"}</strong>,{" "}
                <strong className="text-amber-700">{parseResult.warnings.length} warning{parseResult.warnings.length === 1 ? "" : "s"}</strong>.
              </p>
            </div>

            {parseResult.invoices.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="import-mode"
                      value="merge"
                      checked={mode === "merge"}
                      onChange={() => setMode("merge")}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Merge by invoice_id
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="import-mode"
                      value="replace"
                      checked={mode === "replace"}
                      onChange={() => setMode("replace")}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    Replace all
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleCommitImport}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Import {parseResult.invoices.length} valid row{parseResult.invoices.length === 1 ? "" : "s"}
                </button>
              </div>
            )}
          </div>

          {importedFlash && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-md px-4 py-2.5 text-sm flex flex-wrap items-center justify-between gap-2">
              <span>{importedFlash}</span>
              <button
                type="button"
                onClick={() => navigate("/invoices")}
                className="text-xs font-semibold underline hover:text-emerald-700"
              >
                Go to Invoices
              </button>
            </div>
          )}

          {parseResult.errors.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Row errors (skipped)
              </h3>
              <div className="max-h-48 overflow-y-auto border border-rose-200 rounded-md divide-y divide-rose-100 text-xs">
                {parseResult.errors.map((err, idx) => (
                  <div key={idx} className="px-3 py-2 bg-rose-50/50 text-rose-900">
                    Row {err.rowNumber} ({err.invoiceId}) &middot; <strong>{err.field}</strong>: {err.message}
                  </div>
                ))}
              </div>
            </div>
          )}

          {parseResult.warnings.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-amber-700">
                Warnings (imported with note)
              </h3>
              <div className="max-h-40 overflow-y-auto border border-amber-200 rounded-md divide-y divide-amber-100 text-xs">
                {parseResult.warnings.map((warn, idx) => (
                  <div key={idx} className="px-3 py-2 bg-amber-50/50 text-amber-900">
                    Row {warn.rowNumber} ({warn.invoiceId}) &middot; <strong>{warn.field}</strong>: {warn.message}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};