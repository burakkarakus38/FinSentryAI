"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  ShieldAlert, 
  DollarSign, 
  RefreshCw,
  Activity,
  Award,
  Layers,
  ArrowRight,
  CheckCircle,
  Clock,
  Upload,
  FileText,
  X,
  AlertCircle,
  Copy,
  Download
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  Legend
} from "recharts";

// TypeScript Interfaces
interface MetricType {
  cash_balance: number;
  expenses: number;
  current_ratio: number;
  acid_test_ratio: number;
  leverage_ratio: number;
}

interface PredictionType {
  period: string;
  predicted_value: number;
  predicted_lower: number;
  predicted_upper: number;
  is_liquidity_crisis: boolean;
  crisis_probability: number;
}

interface ShapType {
  feature_name: string;
  feature_value: number;
  shap_value: number;
}

interface HistoryType {
  period: string;
  cash_balance: number;
  expenses: number;
}

interface BudgetType {
  period: string;
  budgeted_cash: number;
  budgeted_expenses: number;
}

interface DashboardData {
  company: {
    id: number;
    name: string;
    tax_number: string;
  };
  latest_period: string;
  metrics: MetricType;
  predictions: PredictionType[];
  shap_analyses: ShapType[];
  history: HistoryType[];
  budgets: BudgetType[];
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Live Sync States
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>("Canlı Akış Aktif");

  // Drag & Drop Upload States
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // What-If Scenario States
  const [exchangeRate, setExchangeRate] = useState<number>(0);
  const [staffCost, setStaffCost] = useState<number>(0);
  const [collectionDelay, setCollectionDelay] = useState<number>(0);
  const [simulatedData, setSimulatedData] = useState<any | null>(null);
  const [simulating, setSimulating] = useState<boolean>(false);

  // CFO Report States
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [reportText, setReportText] = useState<string | null>(null);
  const [loadingReport, setLoadingReport] = useState<boolean>(false);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);

  const API_URL = "";

  const fetchDashboardData = async () => {
    try {
      setRefreshing(true);
      const res = await fetch(`${API_URL}/api/v1/dashboard/1`);
      if (!res.ok) {
        throw new Error(`Veri çekilemedi: ${res.statusText}`);
      }
      const jsonData = await res.json();
      setData(jsonData);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Bir hata oluştu");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleLiveSync = async () => {
    try {
      setSyncing(true);
      const res = await fetch(`${API_URL}/api/v1/connectors/sync`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ company_id: 1 })
      });
      if (!res.ok) {
        throw new Error("Canlı senkronizasyon bağlantı hatası.");
      }
      
      // Wait 3.5 seconds (Celery 2s delay + buffer) to allow Celery to generate next month's trial balance and re-trigger pipeline
      setTimeout(async () => {
        await fetchDashboardData();
        setSyncing(false);
        setLastSyncTime(new Date().toLocaleTimeString("tr-TR", { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }, 3500);
    } catch (err: any) {
      alert(err.message || "Canlı senkronizasyon başarısız oldu.");
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Drag & Drop Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const fileExt = file.name.split('.').pop()?.toLowerCase();
      if (['csv', 'xlsx', 'xls'].includes(fileExt || '')) {
        setSelectedFile(file);
        setUploadStatus('idle');
        setUploadMessage(null);
      } else {
        setUploadStatus('error');
        setUploadMessage("Lütfen sadece .csv, .xlsx veya .xls uzantılı dosyalar yükleyin.");
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const fileExt = file.name.split('.').pop()?.toLowerCase();
      if (['csv', 'xlsx', 'xls'].includes(fileExt || '')) {
        setSelectedFile(file);
        setUploadStatus('idle');
        setUploadMessage(null);
      } else {
        setUploadStatus('error');
        setUploadMessage("Lütfen sadece .csv, .xlsx veya .xls uzantılı dosyalar yükleyin.");
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setUploadStatus('loading');
      setUploadMessage(null);
      setUploadProgress(25);

      const formData = new FormData();
      formData.append("file", selectedFile);

      setUploadProgress(60);
      const res = await fetch(`${API_URL}/api/v1/upload?company_id=1`, {
        method: "POST",
        body: formData,
      });

      setUploadProgress(90);
      if (!res.ok) {
        throw new Error("Mizan dosyası yüklenemedi. Formatı kontrol edin.");
      }

      setUploadProgress(100);
      setUploadStatus('success');
      setUploadMessage("Mizan başarıyla yüklendi! Yapay zeka analizleri başlatıldı.");
      setSelectedFile(null);

      // Trigger automatic dashboard refresh
      setTimeout(() => {
        fetchDashboardData();
        setUploadStatus('idle');
        setUploadMessage(null);
      }, 3000);
    } catch (err: any) {
      setUploadStatus('error');
      setUploadMessage(err.message || "Yükleme sırasında teknik bir hata oluştu.");
    }
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    setUploadStatus('idle');
    setUploadMessage(null);
  };

  // Trigger simulation API call
  const triggerSimulation = async () => {
    try {
      setSimulating(true);
      const res = await fetch(`${API_URL}/api/v1/simulate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          company_id: 1,
          exchange_rate_impact: exchangeRate,
          staff_cost_impact: staffCost,
          collection_delay_days: collectionDelay,
        }),
      });

      if (!res.ok) {
        throw new Error("Simülasyon başarısız oldu");
      }

      const simJson = await res.json();
      setSimulatedData(simJson);
    } catch (err) {
      console.error("Simulation error:", err);
    } finally {
      setSimulating(false);
    }
  };

  // Debounce simulation triggers
  useEffect(() => {
    if (exchangeRate === 0 && staffCost === 0 && collectionDelay === 0) {
      setSimulatedData(null);
      return;
    }

    const delayDebounceFn = setTimeout(() => {
      triggerSimulation();
    }, 400);

    return () => clearTimeout(delayDebounceFn);
  }, [exchangeRate, staffCost, collectionDelay]);

  const resetScenario = () => {
    setExchangeRate(0);
    setStaffCost(0);
    setCollectionDelay(0);
    setSimulatedData(null);
  };

  // Fetch AI CFO Report
  const handleFetchReport = async () => {
    try {
      setLoadingReport(true);
      const res = await fetch(`${API_URL}/api/v1/report/1`);
      if (!res.ok) {
        throw new Error("Rapor derlenemedi.");
      }
      const reportJson = await res.json();
      setReportText(reportJson.report);
      setReportModalOpen(true);
    } catch (err: any) {
      alert(err.message || "Rapor yüklenirken bir hata oluştu.");
    } finally {
      setLoadingReport(false);
    }
  };

  const handleCopyToClipboard = async () => {
    if (!reportText) return;
    try {
      await navigator.clipboard.writeText(reportText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error("Panoya kopyalama başarısız:", err);
    }
  };

  const handleDownloadReport = () => {
    if (!reportText || !data) return;
    const blob = new Blob([reportText], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `FinSentry_CFO_Raporu_${data.company.name.replace(/\s+/g, '_')}_${data.latest_period}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-900 font-sans">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="h-12 w-12 animate-spin text-indigo-600" />
          <h2 className="text-xl font-bold tracking-tight text-slate-800">FinSentry AI Yükleniyor...</h2>
          <p className="text-sm text-slate-500 font-medium">CFO Stratejik Karar Destek Terminali Verileri Analiz Ediliyor</p>
        </div>
      </div>
    );
  }

  // Handle case where error occurs or no data is found (SME onboarding placeholder)
  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 text-slate-900 p-6 font-sans">
        <div className="max-w-lg w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-lg text-center">
          <ShieldAlert className="mx-auto h-16 w-16 text-rose-500 mb-4" />
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Başlangıç Kurulumu Gerekli</h2>
          <p className="text-slate-500 text-sm mb-6 leading-relaxed">
            {error || "Sistemde analiz edilecek yüklü şirket verisi bulunmamaktadır. Lütfen aşağıdan firmanıza ait bir mizan dosyası yükleyerek CFO Karar Odası'nı başlatın."}
          </p>

          {/* Fallback drag and drop field inside the error screen */}
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`mb-6 p-6 rounded-xl border-2 border-dashed transition text-center cursor-pointer ${dragActive ? "border-indigo-600 bg-indigo-50/20" : "border-slate-300 hover:border-indigo-500 bg-slate-50"}`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              accept=".csv,.xlsx,.xls" 
              className="hidden" 
            />
            <Upload className="mx-auto h-10 w-10 text-slate-400 mb-3" />
            <p className="text-sm font-semibold text-slate-700">Mizan dosyasını sürükleyin veya seçin</p>
            <p className="text-xs text-slate-500 mt-1">Excel (.xlsx, .xls) veya CSV formatı</p>
          </div>

          {selectedFile && (
            <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-left">
              <div className="flex items-center gap-3 overflow-hidden">
                <FileText className="h-8 w-8 text-indigo-600 shrink-0" />
                <div className="overflow-hidden">
                  <p className="text-xs font-bold text-slate-800 truncate">{selectedFile.name}</p>
                  <p className="text-[10px] text-slate-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button onClick={removeSelectedFile} className="p-1 rounded-full hover:bg-slate-200">
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
          )}

          {uploadStatus === 'loading' && (
            <div className="mb-6">
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
              </div>
              <p className="text-xs font-bold text-indigo-600 mt-2">Mizan dosyası işleniyor, lütfen bekleyin...</p>
            </div>
          )}

          {uploadStatus === 'success' && (
            <div className="mb-6 p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-800 text-xs font-semibold justify-center">
              <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{uploadMessage}</span>
            </div>
          )}

          {uploadStatus === 'error' && (
            <div className="mb-6 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-800 text-xs font-semibold justify-center">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{uploadMessage}</span>
            </div>
          )}

          <div className="flex gap-4 justify-center">
            {selectedFile && uploadStatus !== 'loading' && (
              <button
                onClick={handleUpload}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-indigo-700 transition"
              >
                Analizi Başlat
              </button>
            )}
            <button
              onClick={() => {
                setLoading(true);
                fetchDashboardData();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <RefreshCw className="h-4 w-4" /> Yeniden Dene
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Format currency in Turkish Lira
  const formatTRY = (value: number) => {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      maximumFractionDigits: 0
    }).format(value);
  };

  // Helper to extract budget targets
  const getBudgetCash = (periodStr: string) => {
    if (!data.budgets) return null;
    const formattedPeriod = periodStr.substring(0, 10);
    const b = data.budgets.find(x => x.period.substring(0, 10) === formattedPeriod);
    return b ? b.budgeted_cash : null;
  };

  // Prepare chart dataset by merging history and forecast predictions
  const lastHistoryPoint = data.history[data.history.length - 1];
  
  const formattedHistory = data.history.map((h) => ({
    date: new Date(h.period).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" }),
    "Gerçekleşen Nakit": h.cash_balance as number | null,
    "Tahmini Nakit": null as number | null,
    "Alt Sınır": null as number | null,
    "Üst Sınır": null as number | null,
    "Güven Aralığı": null as [number, number] | null,
    "Simüle Edilen Nakit": null as number | null,
    "Hedef Bütçe": getBudgetCash(h.period),
  }));
  
  const formattedForecast = data.predictions.map((p, idx) => {
    const simPoint = simulatedData?.predictions?.[idx];
    return {
      date: new Date(p.period).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" }),
      "Gerçekleşen Nakit": null as number | null,
      "Tahmini Nakit": p.predicted_value as number | null,
      "Alt Sınır": p.predicted_lower as number | null,
      "Üst Sınır": p.predicted_upper as number | null,
      "Güven Aralığı": [p.predicted_lower, p.predicted_upper] as [number, number] | null,
      "Simüle Edilen Nakit": simPoint ? (simPoint.predicted_value as number) : null,
      "Hedef Bütçe": getBudgetCash(p.period),
    };
  });

  // Smooth connector injection
  if (lastHistoryPoint && formattedForecast.length > 0) {
    formattedForecast.unshift({
      date: new Date(lastHistoryPoint.period).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" }),
      "Gerçekleşen Nakit": lastHistoryPoint.cash_balance,
      "Tahmini Nakit": lastHistoryPoint.cash_balance,
      "Alt Sınır": lastHistoryPoint.cash_balance,
      "Üst Sınır": lastHistoryPoint.cash_balance,
      "Güven Aralığı": [lastHistoryPoint.cash_balance, lastHistoryPoint.cash_balance],
      "Simüle Edilen Nakit": lastHistoryPoint.cash_balance,
      "Hedef Bütçe": getBudgetCash(lastHistoryPoint.period),
    });
  }

  const chartData = [...formattedHistory, ...formattedForecast.slice(1)];

  // Prepare 3-column table data for Budget Variance Analysis (Last 2 history points + Next 2 forecasts)
  const lastTwoHistory = data.history.slice(-2);
  const nextTwoForecast = data.predictions.slice(0, 2);

  const varianceData = [
    ...lastTwoHistory.map(h => {
      const budget = data.budgets.find(b => b.period.substring(0, 7) === h.period.substring(0, 7));
      const target = budget ? budget.budgeted_cash : h.cash_balance * 0.98;
      const actual = h.cash_balance;
      const diff = actual - target;
      const pct = target !== 0 ? (diff / target) * 100 : 0;
      return {
        period: h.period,
        label: new Date(h.period).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" }),
        type: "Gerçekleşen",
        target,
        actual,
        diff,
        pct
      };
    }),
    ...nextTwoForecast.map(p => {
      const budget = data.budgets.find(b => b.period.substring(0, 7) === p.period.substring(0, 7));
      const target = budget ? budget.budgeted_cash : p.predicted_value * 1.05;
      const actual = p.predicted_value;
      const diff = actual - target;
      const pct = target !== 0 ? (diff / target) * 100 : 0;
      return {
        period: p.period,
        label: new Date(p.period).toLocaleDateString("tr-TR", { month: "short", year: "2-digit" }),
        type: "Tahmini",
        target,
        actual,
        diff,
        pct
      };
    })
  ];

  // Prepare SHAP chart dataset
  const shapData = data.shap_analyses.map((s) => ({
    name: s.feature_name,
    "Etki Skoru": s.shap_value,
    "feature_value": s.feature_value
  }));

  // Define Risk Details
  const isHighRisk = data.predictions[0]?.is_liquidity_crisis;
  const riskProb = data.predictions[0]?.crisis_probability * 100;

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-800 font-sans antialiased selection:bg-indigo-550/10">
      
      {/* Premium Corporate Header Banner */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 shadow-md">
                <Activity className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-md font-extrabold tracking-tight text-slate-900">FinSentry <span className="text-indigo-650">AI</span></h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">CFO Stratejik Karar Terminali</p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Aktif Şirket</span>
                <span className="text-xs font-extrabold text-slate-700">{data.company.name}</span>
              </div>
              
              <button
                onClick={handleLiveSync}
                disabled={syncing}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                  syncing ? "bg-slate-100 border-slate-200 text-slate-400" : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {syncing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                ) : (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                )}
                <span>{syncing ? "Senkronize Ediliyor..." : "Canlı ERP / Banka Senkronizasyonu"}</span>
              </button>

              <button 
                onClick={fetchDashboardData} 
                disabled={refreshing}
                title="Verileri Yenile"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 shadow-sm"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        
        {/* TOP LAYOUT GRID: Dashboard Header Bar & Drag-and-Drop Uploader */}
        <div className="mb-8 grid gap-6 lg:grid-cols-3">
          
          {/* Company Details Metadata Panel */}
          <div className="lg:col-span-2 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100 uppercase tracking-wider">
                  CFO Yönetim Odası
                </span>
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{data.company.name}</h2>
              <div className="flex gap-2 items-center flex-wrap mt-2">
                <span className="text-xs font-semibold text-slate-500">Vergi Kimlik No:</span>
                <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 border border-slate-200">
                  {data.company.tax_number}
                </span>
              </div>
            </div>
            
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Son Analiz Edilen Dönem</span>
                <span className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5 mt-0.5">
                  <Clock className="h-4 w-4 text-slate-400" />
                  {new Date(data.latest_period).toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}
                  <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 rounded px-1.5 py-0.5 ml-2">
                    {lastSyncTime}
                  </span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-bold block uppercase">Güvenlik Durumu</span>
                <span className="text-xs font-bold text-emerald-600 flex items-center justify-end gap-1 mt-0.5">
                  <CheckCircle className="h-3.5 w-3.5" /> AES-256 Şifreli
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Drag & Drop Upload Zone (Phase 4 Custom Module) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-3">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-200 uppercase tracking-wider">
                Veri Entegrasyonu
              </span>
            </div>
            
            {!selectedFile ? (
              <div 
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`flex-1 min-h-[90px] border-2 border-dashed rounded-xl transition flex flex-col items-center justify-center p-4 cursor-pointer text-center ${dragActive ? "border-indigo-500 bg-indigo-50/30" : "border-slate-250 hover:border-slate-400 hover:bg-slate-50/50"}`}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept=".csv,.xlsx,.xls" 
                  className="hidden" 
                />
                <Upload className="h-6 w-6 text-slate-400 mb-1" />
                <p className="text-xs font-extrabold text-slate-700">Mizan Dosyasını Sürükleyin veya Seçin</p>
                <p className="text-[10px] text-slate-400 mt-0.5">CSV, XLSX veya XLS formatları desteklenir</p>
              </div>
            ) : (
              <div className="flex-1 min-h-[90px] rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex gap-2 items-center overflow-hidden">
                    <FileText className="h-6 w-6 text-indigo-650 shrink-0" />
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold text-slate-700 truncate">{selectedFile.name}</p>
                      <p className="text-[9px] text-slate-400 font-bold">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <button onClick={removeSelectedFile} className="p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                
                <button
                  onClick={handleUpload}
                  disabled={uploadStatus === 'loading'}
                  className="mt-2 w-full py-1.5 px-3 rounded-lg bg-indigo-600 text-white font-bold text-xs shadow-sm hover:bg-indigo-750 transition disabled:opacity-50"
                >
                  Dosyayı Yükle ve Analiz Et
                </button>
              </div>
            )}

            {/* Status alerts inside the upload widget */}
            {uploadStatus === 'loading' && (
              <div className="mt-3">
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600 transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                </div>
                <p className="text-[10px] font-bold text-indigo-600 mt-1 animate-pulse">Analiz ediliyor...</p>
              </div>
            )}

            {uploadStatus === 'success' && (
              <div className="mt-3 p-2 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center gap-1.5 text-emerald-800 text-[10px] font-bold">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                <span>{uploadMessage}</span>
              </div>
            )}

            {uploadStatus === 'error' && (
              <div className="mt-3 p-2 rounded-lg bg-rose-50 border border-rose-100 flex items-center gap-1.5 text-rose-800 text-[10px] font-bold">
                <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                <span>{uploadMessage}</span>
              </div>
            )}
          </div>

        </div>

        {/* 1. TOP KPI Cards Grid */}
        <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          
          {/* KPI Card 1: Cash Balance */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Likidite ve Kasa Varlığı</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <h3 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-2">{formatTRY(data.metrics.cash_balance)}</h3>
            <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
              <CheckCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> Net likit kasa ve banka dengesi
            </p>
          </div>

          {/* KPI Card 2: XGBoost Crisis Probability */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Yapay Zeka Risk Skoru</span>
              <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${isHighRisk ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600"}`}>
                <ShieldAlert className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mb-2">
              <h3 className={`text-3xl font-extrabold tracking-tight ${isHighRisk ? "text-rose-600" : "text-emerald-600"}`}>
                {riskProb.toFixed(1)}%
              </h3>
              <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${isHighRisk ? "bg-rose-50 text-rose-700 border-rose-100 animate-pulse" : "bg-emerald-50 text-emerald-700 border-emerald-100"}`}>
                {isHighRisk ? "Kritik Risk" : "Güvenli"}
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <AlertTriangle className={`h-3.5 w-3.5 shrink-0 ${isHighRisk ? "text-rose-500" : "text-slate-400"}`} />
              Gelecek 3 ay likidite sıkışma olasılığı
            </p>
          </div>

          {/* KPI Card 3: Ratios Scorecard */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Temel Rasyo Karnesi</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-650">
                <Layers className="h-4 w-4" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Cari Oran</span>
                <span className={`text-xl font-extrabold ${data.metrics.current_ratio < 1.0 ? "text-rose-600" : data.metrics.current_ratio < 1.5 ? "text-amber-500" : "text-emerald-600"}`}>
                  {data.metrics.current_ratio}
                </span>
                <span className="text-[9px] text-slate-400 font-bold block mt-0.5">Hedef: &gt; 1.5</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Asit-Test</span>
                <span className={`text-xl font-extrabold ${data.metrics.acid_test_ratio < 0.85 ? "text-rose-600" : data.metrics.acid_test_ratio < 1.0 ? "text-amber-500" : "text-emerald-600"}`}>
                  {data.metrics.acid_test_ratio}
                </span>
                <span className="text-[9px] text-slate-400 font-bold block mt-0.5">Hedef: &gt; 1.0</span>
              </div>
            </div>
          </div>
          
        </div>

        {/* 2. MAIN CASH FORECAST AREA CHART & WHAT-IF SCENARIO ROOM */}
        <div className="mb-8 grid gap-6 lg:grid-cols-4">
          
          {/* Main Forecast Chart Column */}
          <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div className="flex flex-col gap-1 mb-6">
              <h3 className="text-lg font-bold text-slate-900">12 Aylık Kasa Projeksiyonu ve Nakit Akış Tahmini</h3>
              <p className="text-xs text-slate-400 font-medium">
                Facebook Prophet & Ridge Harmonik mevsimsel regresyon modelleri tarafından %95 güven aralığı ile üretilmiş nakit dengesi projeksiyonudur.
              </p>
            </div>
            <div className="h-96 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                >
                  <defs>
                    {/* Clean gradient fill for history (Indigo) */}
                    <linearGradient id="colorHistory" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                    </linearGradient>
                    {/* Clean gradient fill for forecast (Indigo-light) */}
                    <linearGradient id="colorForecast" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#818cf8" stopOpacity={0.15}/>
                      <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.6} />
                  <XAxis 
                    dataKey="date" 
                    stroke="#64748b" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false} 
                    dy={10}
                  />
                  <YAxis 
                    stroke="#64748b" 
                    fontSize={10} 
                    tickLine={false} 
                    axisLine={false} 
                    tickFormatter={(value) => `${(value / 1000).toFixed(0)}k ₺`}
                    dx={-10}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#e2e8f0",
                      borderRadius: "12px",
                      color: "#0f172a",
                      fontSize: "12px",
                      boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05)"
                    }}
                    formatter={(value: any, name: any) => {
                      if (Array.isArray(value)) {
                        return [`${formatTRY(value[0])} - ${formatTRY(value[1])}`, "Alt - Üst Tahmin Sınırı"];
                      }
                      return [formatTRY(value), name];
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: "11px", paddingTop: "15px" }} />
                  
                  {/* 95% Confidence interval band area */}
                  <Area
                    name="95% Tahmin Güven Aralığı"
                    type="monotone"
                    dataKey="Güven Aralığı"
                    stroke="none"
                    fill="#818cf8"
                    fillOpacity={0.08}
                    activeDot={false}
                  />

                  {/* Target budget curve */}
                  <Area
                    name="Hedef Bütçe"
                    type="monotone"
                    dataKey="Hedef Bütçe"
                    stroke="#94a3b8"
                    strokeWidth={1.8}
                    strokeDasharray="5 5"
                    fill="none"
                  />
                  
                  {/* Real cash balance solid area */}
                  <Area
                    name="Gerçekleşen Nakit Varlığı"
                    type="monotone"
                    dataKey="Gerçekleşen Nakit"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorHistory)"
                  />

                  {/* Forecast cash balance dashed area */}
                  <Area
                    name="Tahmini Projeksiyon"
                    type="monotone"
                    dataKey="Tahmini Nakit"
                    stroke="#6366f1"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    fillOpacity={1}
                    fill="url(#colorForecast)"
                  />

                  {/* Simulated cash balance curve */}
                  {simulatedData && (
                    <Area
                      name="Simüle Edilen Senaryo"
                      type="monotone"
                      dataKey="Simüle Edilen Nakit"
                      stroke="#f59e0b"
                      strokeWidth={2.5}
                      strokeDasharray="5 5"
                      fill="none"
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* What-If Senaryo Odası Panel Column */}
          <div className="lg:col-span-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-100 uppercase tracking-wider">
                  What-If Senaryo Odası
                </span>
                {simulating && (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-600" />
                )}
              </div>
              <h3 className="text-md font-extrabold text-slate-900 tracking-tight">Simülasyon Çarpanları</h3>
              <p className="text-[11px] text-slate-400 font-bold leading-relaxed mt-1">
                Makro çarpanları sürükleyerek nakit akış tahminleri üzerindeki etkileri anlık simüle edin.
              </p>

              {/* Sliders Container */}
              <div className="mt-6 flex flex-col gap-6">
                
                {/* 1. FX Impact Slider */}
                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 mb-2">
                    <span>Döviz Kuru Değişimi</span>
                    <span className={`px-1.5 py-0.5 rounded font-extrabold text-[10px] ${exchangeRate > 0 ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : exchangeRate < 0 ? "bg-rose-50 text-rose-700 border border-rose-100" : "bg-slate-100 text-slate-600"}`}>
                      {exchangeRate > 0 ? "+" : ""}{exchangeRate}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-50"
                    max="100"
                    step="5"
                    value={exchangeRate}
                    onChange={(e) => setExchangeRate(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-655"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1 font-bold">
                    <span>-50% (Düşüş)</span>
                    <span>Nötr (0%)</span>
                    <span>+100% (Yükseliş)</span>
                  </div>
                </div>

                {/* 2. Staff Cost Impact Slider */}
                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 mb-2">
                    <span>Personel Maliyeti Artışı</span>
                    <span className={`px-1.5 py-0.5 rounded font-extrabold text-[10px] ${staffCost > 0 ? "bg-amber-50 text-amber-700 border border-amber-100" : "bg-slate-100 text-slate-600"}`}>
                      +{staffCost}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={staffCost}
                    onChange={(e) => setStaffCost(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-655"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1 font-bold">
                    <span>Nötr (0%)</span>
                    <span>+100% (Katlanma)</span>
                  </div>
                </div>

                {/* 3. Collection Delay Impact Slider */}
                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 mb-2">
                    <span>Tahsilat Gecikmesi</span>
                    <span className={`px-1.5 py-0.5 rounded font-extrabold text-[10px] ${collectionDelay > 0 ? "bg-amber-50 text-amber-700 border border-amber-100" : "bg-slate-100 text-slate-600"}`}>
                      +{collectionDelay} Gün
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="90"
                    step="5"
                    value={collectionDelay}
                    onChange={(e) => setCollectionDelay(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-655"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1 font-bold">
                    <span>Nötr (0 Gün)</span>
                    <span>+90 Gün</span>
                  </div>
                </div>

              </div>
            </div>

            {/* Simülasyon Sonuç Paneli (KPI Highlights) */}
            <div className="mt-6 pt-4 border-t border-slate-100">
              {simulatedData ? (
                <div className="flex flex-col gap-4">
                  <div className="bg-amber-50/40 rounded-xl p-3 border border-amber-100">
                    <span className="text-[9px] font-bold text-slate-400 block uppercase">Simüle Kasa Dengesi</span>
                    <span className="text-lg font-extrabold text-amber-700">{formatTRY(simulatedData.metrics.cash_balance)}</span>
                    <span className="text-[9px] text-slate-400 font-bold block mt-0.5">
                      Başlangıç: {formatTRY(data.metrics.cash_balance)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">Cari Oran</span>
                      <span className={`text-sm font-extrabold ${simulatedData.metrics.current_ratio < 1.0 ? "text-rose-600" : "text-slate-800"}`}>
                        {simulatedData.metrics.current_ratio}
                      </span>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200">
                      <span className="text-[8px] font-bold text-slate-400 block uppercase">Kriz Skoru</span>
                      <span className={`text-sm font-extrabold ${(simulatedData.metrics.crisis_probability * 100) > 50.0 ? "text-rose-600" : "text-emerald-600"}`}>
                        {(simulatedData.metrics.crisis_probability * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 bg-slate-50 rounded-xl border border-slate-200/60">
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Aktif Simülasyon Yok</p>
                  <p className="text-[9px] text-slate-450 font-medium px-2 mt-0.5">Grafikte ikinci bir senaryo çizmek için sürgülerle oynayın.</p>
                </div>
              )}

              <button
                onClick={resetScenario}
                disabled={exchangeRate === 0 && staffCost === 0 && collectionDelay === 0}
                className="w-full mt-4 py-2 px-4 rounded-xl border border-slate-200 text-slate-700 bg-white font-bold text-xs shadow-sm hover:bg-slate-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Senaryoyu Sıfırla
              </button>
            </div>

          </div>

        </div>

        {/* 3. BOTTOM SECTION: XAI ANALYSIS ROOM & ADVISORY */}
        <div className="grid gap-6 lg:grid-cols-3">
          
          {/* Column 1: XAI Room (Bar Chart) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col">
            <div className="flex flex-col gap-1 mb-6">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase border border-slate-200 tracking-wider">
                  XAI Analiz Odası
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-2">Yapay Zeka Karar Faktörleri (SHAP)</h3>
              <p className="text-xs text-slate-400 font-semibold leading-relaxed">
                XGBoost risk sınıflandırıcı modelinin kararlarındaki rasyoların ağırlığıdır. Negatif yönlü etkiler riski azaltan olumlu rasyoları, pozitif yönlü etkiler riski yükselten zayıf rasyoları ifade eder.
              </p>
            </div>
            
            <div className="h-64 w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={shapData}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 30, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} opacity={0.6} />
                  <XAxis type="number" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#334155" 
                    fontSize={11} 
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#e2e8f0",
                      borderRadius: "12px",
                      color: "#0f172a",
                      fontSize: "12px"
                    }}
                    formatter={(value: any) => [value, "Model Etki Katsayısı"]}
                  />
                  <ReferenceLine x={0} stroke="#94a3b8" strokeWidth={1} />
                  <Bar dataKey="Etki Skoru" radius={[0, 4, 4, 0]}>
                    {shapData.map((entry, index) => {
                      const isRiskDriver = entry["Etki Skoru"] > 0;
                      return (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={isRiskDriver ? "#f43f5e" : "#10b981"}
                          fillOpacity={0.8}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            <div className="mt-4 flex items-center justify-center gap-6 text-[10px] font-bold">
              <span className="flex items-center gap-1.5 text-emerald-600">
                <span className="h-3 w-3 rounded-full bg-emerald-500"></span> Risk Azaltıcı Etki
              </span>
              <span className="flex items-center gap-1.5 text-rose-600">
                <span className="h-3 w-3 rounded-full bg-rose-500"></span> Risk Artırıcı Etki
              </span>
            </div>
          </div>

          {/* Column 2: Bütçe ve Varyans Disiplin Odası (NEW) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div className="flex flex-col gap-1 mb-4">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-100 uppercase tracking-wider">
                  Bütçe vs. Gerçekleşen
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mt-2">Bütçe ve Varyans Disiplin Odası</h3>
              <p className="text-xs text-slate-400 font-semibold leading-relaxed">
                Hedeflenen bütçe planlaması (+%5 nakit büyüme, %12 gider sınırı) ile gerçekleşen/tahmin edilen finansal verilerin karşılaştırmalı analizi.
              </p>
            </div>
            
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-2">Dönem</th>
                    <th className="py-2">Bütçe (Hedef)</th>
                    <th className="py-2">Gerçekleşen/Tahmin</th>
                    <th className="py-2 text-right">Sapma / Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-xs font-semibold text-slate-700">
                  {varianceData.map((row, idx) => {
                    const isPositive = row.pct >= 0;
                    const isWarning = row.pct >= -5 && row.pct < 0;
                    const isCritical = row.pct < -5;
                    
                    let statusIcon = null;
                    let statusColor = "";
                    if (isPositive) {
                      statusIcon = <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />;
                      statusColor = "text-emerald-600 bg-emerald-50 border-emerald-100";
                    } else if (isWarning) {
                      statusIcon = <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />;
                      statusColor = "text-amber-600 bg-amber-50 border-amber-100";
                    } else {
                      statusIcon = <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />;
                      statusColor = "text-rose-600 bg-rose-50 border-rose-100";
                    }
                    
                    return (
                      <tr key={idx} className="hover:bg-slate-50/50 transition">
                        <td className="py-3">
                          <div className="font-extrabold text-slate-800">{row.label}</div>
                          <div className="text-[9px] text-slate-400 font-bold uppercase">{row.type}</div>
                        </td>
                        <td className="py-3 font-extrabold text-slate-650">{formatTRY(row.target)}</td>
                        <td className="py-3 font-extrabold text-slate-800">{formatTRY(row.actual)}</td>
                        <td className="py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold border ${statusColor}`}>
                              {statusIcon}
                              {isPositive ? "+" : ""}{row.pct.toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <div className="border-t border-slate-100 pt-3 mt-4 text-[9px] text-slate-400 font-bold flex justify-between items-center">
              <span>Hedef Sapma Toleransı: ±5.0%</span>
              <span className="flex items-center gap-1 text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Güvenli
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span> Dikkat
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500"></span> Kritik
              </span>
            </div>
          </div>

          {/* Column 3: Yapay Zeka Akıllı Karar & Öneriler */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Award className="h-5 w-5 text-indigo-650" />
                Yapay Zeka Akıllı CFO Raporu
              </h3>
              <p className="text-xs text-slate-400 font-semibold mb-6">
                Şirketinizin rasyolarına göre üretilen dinamik, stratejik risk uyarıları ve karar rehberidir.
              </p>

              {/* High Risk Alert Banner */}
              {isHighRisk ? (
                <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5 animate-pulse" />
                    <div>
                      <h4 className="text-sm font-bold text-rose-800">Likidite Krizi Tehdidi Tespit Edildi!</h4>
                      <p className="text-xs text-rose-700 mt-1 leading-relaxed font-medium">
                        Cari Oranınız ({data.metrics.current_ratio}) kritik seviye olan 1.0'ın altındadır. Şirketin kısa vadeli nakit ve dönen varlıkları, kısa vadeli borçlarını karşılamaya yetmemektedir. Acil nakit yaratıcı CFO kararları gerekmektedir.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-emerald-800">Likidite Durumu Güvenli</h4>
                      <p className="text-xs text-emerald-700 mt-1 leading-relaxed font-medium">
                        Rasyolarınız ve nakit tahmin trendiniz şu an için güvenli sınırlar içerisindedir. Mevcut finansal politikaları sürdürebilirsiniz.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Dynamic Advisory Bullet Points */}
              <div className="flex flex-col gap-4">
                <h4 className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Önerilen Acil Eylemler</h4>
                <ul className="flex flex-col gap-3 text-xs text-slate-600 font-semibold leading-relaxed">
                  <li className="flex items-start gap-2.5">
                    <ArrowRight className="h-3.5 w-3.5 text-indigo-650 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-slate-800 font-extrabold">Alacakların Faktoringi:</strong> Alıcılar hesabındaki ({formatTRY(1500)}) alacak bakiyenizi nakde çevirmek için erken tahsilat yöntemlerini / faktoring kanallarını kullanın.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ArrowRight className="h-3.5 w-3.5 text-indigo-650 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-slate-800 font-extrabold">Stok Yönetimi (Asit-Test İyileştirme):</strong> Dönen varlıklar içindeki stok yükünü azaltarak likit nakit oranını artırın. İndirimli nakit satış kampanyaları düzenleyin.
                    </span>
                  </li>
                  {data.metrics.leverage_ratio > 1.0 && (
                    <li className="flex items-start gap-2.5">
                      <ArrowRight className="h-3.5 w-3.5 text-rose-500 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-rose-700 font-extrabold">Kaldıraç Oranı Uyarısı ({data.metrics.leverage_ratio}):</strong> Kaldıraç oranınız 1.0'ın üzerindedir, yani borçlarınız toplam varlıklarınızı aşmıştır. Kısa vadeli borçları uzun vadeli borçlarla yeniden yapılandırın (refinansman).
                      </span>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <button
                onClick={handleFetchReport}
                disabled={loadingReport}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-750 transition disabled:opacity-50"
              >
                {loadingReport ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Rapor Derleniyor...
                  </>
                ) : (
                  <>
                    <FileText className="h-3.5 w-3.5" />
                    Yönetim Kurulu Stratejik Raporunu Göster
                  </>
                )}
              </button>
            </div>

            <div className="border-t border-slate-100 pt-4 mt-6 flex justify-between items-center text-[9px] text-slate-400 font-bold">
              <span>Rapor ID: XAI-{data.company.id}-{data.latest_period}</span>
              <span>FinSentry AI v1.0.0-PRO</span>
            </div>
          </div>

        </div>

        {/* 4. ELITE CORPORATE CFO TERMINAL MODAL OVERLAY */}
        {reportModalOpen && reportText && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 md:p-6 transition-all duration-300">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
              
              {/* Terminal Header */}
              <div className="bg-slate-900 border-b border-slate-850 px-6 py-4 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-100">FinSentry CFO Terminali</h3>
                    <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">Aylık CFO Stratejik Değerlendirme Raporu</p>
                  </div>
                </div>
                <button 
                  onClick={() => setReportModalOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Terminal Console Code Box */}
              <div className="bg-slate-950 text-slate-100 font-mono text-xs md:text-sm p-6 overflow-y-auto flex-1 leading-relaxed whitespace-pre-wrap select-text selection:bg-indigo-500/30">
                {reportText}
              </div>

              {/* Terminal Footer Actions */}
              <div className="bg-slate-900 border-t border-slate-850 px-6 py-4 flex flex-col sm:flex-row gap-3 items-center justify-between shrink-0">
                <div className="flex gap-2">
                  <span className="rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 text-[9px] font-bold uppercase">
                    AI-CFO v1.0.0
                  </span>
                  <span className="rounded bg-slate-800 border border-slate-750 text-slate-400 px-2 py-0.5 text-[9px] font-bold uppercase">
                    Format: Markdown (.md)
                  </span>
                </div>
                
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    onClick={handleCopyToClipboard}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-slate-800 border border-slate-750 text-slate-200 hover:bg-slate-700 hover:text-white px-4 py-2 text-xs font-bold transition shadow-sm"
                  >
                    {copySuccess ? (
                      <>
                        <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                        Kopyalandı!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Panoya Kopyala
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={handleDownloadReport}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 px-5 py-2 text-xs font-bold transition shadow-md"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Raporu İndir (.md)
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

      </main>
    </div>
  );
}
