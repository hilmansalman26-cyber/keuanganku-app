import React, { useState, useEffect, useMemo } from "react";
import { db } from "./firebase";
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  deleteDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import {
  Wallet,
  Briefcase,
  TrendingUp,
  TrendingDown,
  Sparkles,
  PlusCircle,
  Trash2,
  Calendar,
  Download,
  Printer,
  Lock,
  KeyRound,
  Delete,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const PIN_STORAGE_KEY = "keuanganku_pin_v1";
const LOCAL_TX_STORAGE_KEY = "keuanganku_local_tx_v1";
const DEFAULT_PIN = "123456";

const INITIAL_TRANSACTIONS = [
  {
    id: "demo-1",
    workspace: "personal",
    type: "income",
    amount: 7500000,
    category: "Gaji / Honor",
    note: "Gaji bulanan",
    date: "2026-11-01",
    monthYear: "2026-11",
  },
  {
    id: "demo-2",
    workspace: "personal",
    type: "expense",
    amount: 5200000,
    category: "Belanja Harian",
    note: "Belanja bulanan & kebutuhan rumah",
    date: "2026-11-12",
    monthYear: "2026-11",
  },
  {
    id: "demo-3",
    workspace: "personal",
    type: "expense",
    amount: 3100000,
    category: "Hiburan",
    note: "Jalan-jalan & makan di luar",
    date: "2026-11-24",
    monthYear: "2026-11",
  },
  {
    id: "demo-4",
    workspace: "business",
    type: "income",
    amount: 14500000,
    category: "Penjualan Produk",
    note: "Penjualan mingguan toko",
    date: "2026-11-18",
    monthYear: "2026-11",
  },
  {
    id: "demo-5",
    workspace: "business",
    type: "expense",
    amount: 9200000,
    category: "Belanja Stok / Bahan",
    note: "Restock barang dagangan",
    date: "2026-11-20",
    monthYear: "2026-11",
  },
];

const CATEGORIES = {
  personal: {
    income: ["Gaji / Honor", "Bonus", "Hasil Investasi", "Lainnya"],
    expense: [
      "Makan & Minum",
      "Transportasi & BBM",
      "Tagihan & Listrik",
      "Belanja Harian",
      "Hiburan",
      "Lainnya",
    ],
  },
  business: {
    income: ["Penjualan Produk", "Jasa / Layanan", "Komisi / Fee", "Modal Masuk"],
    expense: [
      "Belanja Stok / Bahan",
      "Operasional & Listrik",
      "Gaji Karyawan",
      "Packing & Ongkir",
      "Marketing",
      "Lainnya",
    ],
  },
};

function BrandLogoK() {
  return (
    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7CA083] via-[#5B7D62] to-[#3F5C46] text-white flex items-center justify-center shadow-md border border-[#3B5642] shrink-0 relative overflow-hidden">
      <svg
        viewBox="0 0 36 36"
        width="26"
        height="26"
        className="w-6 h-6 relative z-10"
        fill="none"
      >
        <path
          d="M9.5 7V29"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d="M25.5 8L13.5 18L25.5 28"
          stroke="currentColor"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26.5" cy="18" r="2.3" fill="#DCEEE1" />
      </svg>
    </div>
  );
}

function buildLocalAiAdvice({ workspace, monthYear, income, expense, categoryBreakdown }) {
  const balance = income - expense;
  const ratio = income > 0 ? ((expense / income) * 100).toFixed(1) : expense > 0 ? "100.0" : "0.0";
  const contextLabel = workspace === "personal" ? "keuangan pribadi" : "keuangan bisnis";
  const topCat = Object.entries(categoryBreakdown).sort((a, b) => b[1] - a[1])[0];
  const topCatText = topCat
    ? `Pos terbesar ada di "${topCat[0]}" sebesar Rp ${topCat[1].toLocaleString("id-ID")}.`
    : "Belum ada rincian pengeluaran tercatat pada periode ini.";

  if (income === 0 && expense === 0) {
    return `• Status Kas (${monthYear}): Belum ada transaksi ${contextLabel} yang dicatat.\n• Sorotan Kategori: ${topCatText}\n• Langkah Berikutnya: Catat pemasukan dan pengeluaran rutin agar evaluasi bulanan lebih akurat.`;
  }
  if (expense > income) {
    return `• Defisit / Membengkak (${ratio}%): Pengeluaran ${contextLabel} pada ${monthYear} melampaui pemasukan sebesar Rp ${Math.abs(balance).toLocaleString("id-ID")}.\n• Sorotan Kategori: ${topCatText}\n• Langkah Berikutnya: Pangkas pos non-esensial minimal 15–20% bulan depan dan tahan pembelian baru sampai arus kas kembali positif.`;
  }
  if (Number(ratio) >= 80) {
    return `• Waspada Kas Menipis (${ratio}%): Pengeluaran menyerap porsi besar dari pemasukan (sisa kas Rp ${balance.toLocaleString("id-ID")}).\n• Sorotan Kategori: ${topCatText}\n• Langkah Berikutnya: Tetapkan batas anggaran harian/mingguan sejak awal bulan agar ruang cadangan tetap aman.`;
  }
  return `• Arus Kas Sehat (${ratio}%): Kamu membukukan surplus Rp ${balance.toLocaleString("id-ID")} pada ${monthYear}.\n• Sorotan Kategori: ${topCatText}\n• Langkah Berikutnya: Sisihkan sebagian surplus ke dana darurat pribadi atau modal putar bisnis.`;
}

export default function App() {
  const [savedPin, setSavedPin] = useState(() => {
    if (typeof window === "undefined") return DEFAULT_PIN;
    return localStorage.getItem(PIN_STORAGE_KEY) || DEFAULT_PIN;
  });
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPinInput, setNewPinInput] = useState("");
  const [pinNotice, setPinNotice] = useState("");
  const [txNotice, setTxNotice] = useState("");

  const [workspace, setWorkspace] = useState("personal");
  const [monthYear, setMonthYear] = useState(() => new Date().toISOString().slice(0, 7));
  const [firestoreTx, setFirestoreTx] = useState([]);
  const [firestoreReady, setFirestoreReady] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [savingTx, setSavingTx] = useState(false);

  const [localDemoTx, setLocalDemoTx] = useState(() => {
    if (typeof window === "undefined") return INITIAL_TRANSACTIONS;
    try {
      const saved = localStorage.getItem(LOCAL_TX_STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
    } catch {
      return INITIAL_TRANSACTIONS;
    }
  });

  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.personal.expense[0]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [aiAdvice, setAiAdvice] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_TX_STORAGE_KEY, JSON.stringify(localDemoTx));
    } catch {
      // abaikan jika storage penuh
    }
  }, [localDemoTx]);

  useEffect(() => {
    setCategory(CATEGORIES[workspace][type][0]);
    setAiAdvice("");
  }, [workspace, type]);

  useEffect(() => {
    setSyncError("");
    try {
      const q = query(
        collection(db, "transactions"),
        where("workspace", "==", workspace),
        where("monthYear", "==", monthYear)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          rows.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
          setFirestoreTx(rows);
          setFirestoreReady(true);
          setSyncError("");
        },
        (err) => {
          console.error("Firestore onSnapshot error:", err);
          setFirestoreReady(false);
          setSyncError(`Firestore: ${err.code || err.message}`);
        }
      );
      return () => unsub();
    } catch (err) {
      setFirestoreReady(false);
      setSyncError(err?.message || "Gagal inisialisasi Firestore");
    }
  }, [workspace, monthYear]);

  const transactions = useMemo(() => {
    if (firestoreReady) return firestoreTx;
    return localDemoTx
      .filter((t) => t.workspace === workspace && t.monthYear === monthYear)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [firestoreReady, firestoreTx, localDemoTx, workspace, monthYear]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const categoryBreakdown = {};

    transactions.forEach((t) => {
      const val = Number(t.amount) || 0;
      if (t.type === "income") {
        income += val;
      } else {
        expense += val;
        categoryBreakdown[t.category] = (categoryBreakdown[t.category] || 0) + val;
      }
    });

    return { income, expense, balance: income - expense, categoryBreakdown };
  }, [transactions]);

  const handlePinDigit = (digit) => {
    setPinError("");
    if (pinInput.length >= 6) return;
    const next = pinInput + digit;
    setPinInput(next);
    if (next.length === 6) {
      if (next === savedPin) {
        setIsUnlocked(true);
        setPinInput("");
      } else {
        setPinError("PIN 6 digit salah. Coba lagi.");
        setTimeout(() => setPinInput(""), 350);
      }
    }
  };

  const handleSaveNewPin = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(newPinInput)) {
      setPinNotice("PIN harus tepat 6 angka.");
      return;
    }
    setSavedPin(newPinInput);
    localStorage.setItem(PIN_STORAGE_KEY, newPinInput);
    setNewPinInput("");
    setShowChangePin(false);
    setPinNotice("PIN 6 digit berhasil diperbarui.");
    setTimeout(() => setPinNotice(""), 2500);
  };

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0 || savingTx) return;

    const cleanDate = date || new Date().toISOString().slice(0, 10);
    const cleanMonthYear = cleanDate.slice(0, 7);
    const cleanCategory = (category || "Lainnya").trim().slice(0, 50);
    const cleanNote = (note.trim() || cleanCategory).slice(0, 200);

    const payload = {
      workspace,
      type,
      amount: numAmount,
      category: cleanCategory,
      note: cleanNote,
      date: cleanDate,
      monthYear: cleanMonthYear,
    };

    setSavingTx(true);
    setSyncError("");
    setTxNotice("");

    try {
      await addDoc(collection(db, "transactions"), {
        ...payload,
        createdAt: serverTimestamp(),
      });
      setFirestoreReady(true);
      if (cleanMonthYear !== monthYear) {
        setMonthYear(cleanMonthYear);
      }
      setAmount("");
      setNote("");
      setTxNotice("Transaksi tersimpan ke Firestore.");
      setTimeout(() => setTxNotice(""), 2500);
    } catch (err) {
      console.error("Gagal menyimpan transaksi ke Firestore:", err);
      const localItem = { id: `local-${Date.now()}`, ...payload };
      setLocalDemoTx((prev) => [localItem, ...prev]);
      if (cleanMonthYear !== monthYear) {
        setMonthYear(cleanMonthYear);
      }
      setAmount("");
      setNote("");
      setSyncError(
        `Tersimpan lokal saja (Firestore ditolak: ${err.code || err.message}). Periksa Rules Firestore.`
      );
    } finally {
      setSavingTx(false);
    }
  };

  const handleDelete = async (id) => {
    if (!id.startsWith("local-")) {
      try {
        await deleteDoc(doc(db, "transactions", id));
        return;
      } catch (err) {
        console.error("Gagal hapus di Firestore:", err);
        setSyncError(`Gagal hapus di Firestore: ${err.code || err.message}`);
      }
    }
    setLocalDemoTx((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRunAiAnalysis = async () => {
    setLoadingAi(true);
    const localSummary = buildLocalAiAdvice({
      workspace,
      monthYear,
      income: summary.income,
      expense: summary.expense,
      categoryBreakdown: summary.categoryBreakdown,
    });

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
      setAiAdvice(localSummary);
      setLoadingAi(false);
      return;
    }

    try {
      const prompt = `Analisis keuangan ${workspace === "personal" ? "pribadi" : "bisnis"} periode ${monthYear}. Pemasukan: Rp ${summary.income.toLocaleString("id-ID")}, Pengeluaran: Rp ${summary.expense.toLocaleString("id-ID")}, Selisih: Rp ${summary.balance.toLocaleString("id-ID")}, Kategori pengeluaran: ${JSON.stringify(summary.categoryBreakdown)}. Berikan 3 poin singkat (status kas, kategori terbesar, saran aksi bulan depan) dalam bahasa Indonesia.`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      setAiAdvice(text ? text.trim() : localSummary);
    } catch {
      setAiAdvice(localSummary);
    }
    setLoadingAi(false);
  };

  const handleExportCsv = () => {
    const header = ["Tanggal", "Workspace", "Tipe", "Kategori", "Catatan", "Nominal"];
    const rows = transactions.map((t) => [
      t.date,
      t.workspace,
      t.type === "income" ? "Pemasukan" : "Pengeluaran",
      `"${(t.category || "").replace(/"/g, '""')}"`,
      `"${(t.note || "").replace(/"/g, '""')}"`,
      t.amount,
    ]);
    const csvContent = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `KEUANGANKU-${workspace}-${monthYear}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatRp = (num) => "Rp " + Number(num || 0).toLocaleString("id-ID");

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-[#EDF3EE] text-slate-800 flex items-center justify-center p-4">
        <div className="w-full max-w-xs bg-white/95 backdrop-blur rounded-3xl p-6 shadow-sm border border-[#D4E2D7] text-center">
          <div className="flex justify-center mb-3">
            <BrandLogoK />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-[#2F4535]">KEUANGANKU</h1>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">Masukkan PIN 6 digit (awal: {DEFAULT_PIN})</p>

          <div className="flex justify-center gap-2.5 mb-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full transition ${
                  idx < pinInput.length ? "bg-[#5E7D65] scale-110" : "bg-[#DCE7DE]"
                }`}
              />
            ))}
          </div>

          {pinError ? (
            <p className="text-xs text-rose-600 mb-3">{pinError}</p>
          ) : (
            <div className="h-4 mb-3 flex items-center justify-center gap-1 text-[11px] text-[#5E7D65]">
              <Lock size={12} /> Terkunci
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handlePinDigit(d)}
                className="h-12 rounded-2xl bg-[#F4F8F5] hover:bg-[#E2EDE4] active:scale-95 font-semibold text-sm text-[#2F4535] border border-[#DCE7DE] transition"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPinInput("");
                setPinError("");
              }}
              className="h-12 rounded-2xl text-xs font-medium text-slate-500 hover:bg-slate-100"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => handlePinDigit("0")}
              className="h-12 rounded-2xl bg-[#F4F8F5] hover:bg-[#E2EDE4] active:scale-95 font-semibold text-sm text-[#2F4535] border border-[#DCE7DE] transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPinInput((p) => p.slice(0, -1))}
              className="h-12 rounded-2xl flex items-center justify-center text-slate-600 hover:bg-slate-100"
              aria-label="Hapus digit"
            >
              <Delete size={18} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EDF3EE] text-slate-800 pb-14">
      <div className="max-w-md mx-auto px-4 pt-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <BrandLogoK />
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-[#2A3F30] leading-none">
                KEUANGANKU
              </h1>
              <p className="text-[11px] text-[#5B7462] mt-1">
                {firestoreReady ? "Firestore Terhubung" : "Mode Pratinjau Lokal"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 no-print">
            <button
              type="button"
              onClick={() => setShowChangePin((s) => !s)}
              className="p-2 rounded-xl bg-white border border-[#D4E2D7] text-[#47614E] hover:bg-[#E4EFE6]"
              title="Ubah PIN"
            >
              <KeyRound size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsUnlocked(false)}
              className="p-2 rounded-xl bg-white border border-[#D4E2D7] text-[#47614E] hover:bg-[#E4EFE6]"
              title="Kunci Aplikasi"
            >
              <Lock size={15} />
            </button>
          </div>
        </div>

        {syncError && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-start gap-1.5">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{syncError}</span>
          </div>
        )}

        {txNotice && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#DCEBE0] text-[#28422F] text-xs flex items-center gap-1.5">
            <CheckCircle2 size={14} /> {txNotice}
          </div>
        )}

        {pinNotice && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#DCEBE0] text-[#28422F] text-xs flex items-center gap-1.5">
            <CheckCircle2 size={14} /> {pinNotice}
          </div>
        )}

        {showChangePin && (
          <form
            onSubmit={handleSaveNewPin}
            className="mb-4 bg-white rounded-2xl p-3.5 border border-[#D4E2D7] flex items-center gap-2 no-print"
          >
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              placeholder="PIN baru (6 angka)"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ""))}
              className="flex-1 bg-[#F5F9F6] border border-[#D4E2D7] rounded-xl px-3 py-2 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-[#5E7D65] text-white text-xs font-semibold"
            >
              Simpan
            </button>
          </form>
        )}

        {/* Switcher Pribadi / Bisnis */}
        <div className="grid grid-cols-2 gap-2 bg-white p-1 rounded-2xl border border-[#D4E2D7] mb-3 no-print">
          <button
            type="button"
            onClick={() => setWorkspace("personal")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
              workspace === "personal"
                ? "bg-[#6A8A71] text-white shadow-xs"
                : "text-[#546D5B] hover:bg-[#F3F8F4]"
            }`}
          >
            <Wallet size={14} /> Pribadi
          </button>
          <button
            type="button"
            onClick={() => setWorkspace("business")}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
              workspace === "business"
                ? "bg-[#4E7059] text-white shadow-xs"
                : "text-[#546D5B] hover:bg-[#F3F8F4]"
            }`}
          >
            <Briefcase size={14} /> Bisnis
          </button>
        </div>

        {/* Filter Bulan & Export */}
        <div className="flex items-center justify-between gap-2 bg-white border border-[#D4E2D7] rounded-2xl px-3 py-2 mb-4 no-print">
          <div className="flex items-center gap-1.5">
            <Calendar size={14} className="text-[#5E7D65]" />
            <input
              type="month"
              value={monthYear}
              onChange={(e) => setMonthYear(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#2A3F30] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E7F0E9] hover:bg-[#D7E6DA] text-[#2F4936] text-[11px] font-semibold"
            >
              <Download size={12} /> CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E7F0E9] hover:bg-[#D7E6DA] text-[#2F4936] text-[11px] font-semibold"
            >
              <Printer size={12} /> Cetak
            </button>
          </div>
        </div>

        {/* Kartu Saldo */}
        <div className="rounded-3xl p-5 mb-4 bg-gradient-to-br from-[#6B8C72] to-[#526F58] text-white shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-[#E3EFE6] mb-1">
            Sisa Kas {workspace === "personal" ? "Pribadi" : "Bisnis"} • {monthYear}
          </p>
          <h2 className="text-2xl font-extrabold mb-4">{formatRp(summary.balance)}</h2>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/20">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-white/15">
                <TrendingUp size={15} />
              </div>
              <div>
                <p className="text-[11px] text-[#E3EFE6]">Pemasukan</p>
                <p className="text-xs font-bold">{formatRp(summary.income)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-white/15">
                <TrendingDown size={15} />
              </div>
              <div>
                <p className="text-[11px] text-[#E3EFE6]">Pengeluaran</p>
                <p className="text-xs font-bold">{formatRp(summary.expense)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Evaluasi & Saran AI */}
        <div className="bg-white border border-[#D4E2D7] rounded-3xl p-4 mb-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <Sparkles size={15} className="text-[#5E7D65]" />
              <h3 className="text-xs font-bold text-[#2A3F30]">Evaluasi & Saran AI</h3>
            </div>
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={loadingAi}
              className="px-3 py-1.5 rounded-xl bg-[#E4EFE6] hover:bg-[#D5E5D8] text-[#2B4432] text-[11px] font-semibold no-print"
            >
              {loadingAi ? "Menganalisis..." : "Analisis Bulan Ini"}
            </button>
          </div>
          {aiAdvice ? (
            <div className="text-xs text-slate-700 bg-[#F5F9F6] border border-[#DCE7DE] rounded-2xl p-3 whitespace-pre-line leading-relaxed">
              {aiAdvice}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Tekan &ldquo;Analisis Bulan Ini&rdquo; untuk mengevaluasi arus kas dan mendeteksi pengeluaran berlebih.
            </p>
          )}
        </div>

        {/* Form Transaksi */}
        <form
          onSubmit={handleAddTransaction}
          className="bg-white border border-[#D4E2D7] rounded-3xl p-4 mb-5 space-y-2.5 no-print"
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("expense")}
              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                type === "expense"
                  ? "bg-rose-50 border-rose-300 text-rose-700"
                  : "bg-[#F7FAF8] border-[#DCE7DE] text-slate-500"
              }`}
            >
              - Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setType("income")}
              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                type === "income"
                  ? "bg-[#E4EFE6] border-[#6A8A71] text-[#2A4231]"
                  : "bg-[#F7FAF8] border-[#DCE7DE] text-slate-500"
              }`}
            >
              + Pemasukan
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="1"
              placeholder="Nominal (Rp)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="bg-[#F5F9F6] border border-[#D4E2D7] rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#6A8A71]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-[#F5F9F6] border border-[#D4E2D7] rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#6A8A71]"
            >
              {CATEGORIES[workspace][type].map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Catatan singkat..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="col-span-2 bg-[#F5F9F6] border border-[#D4E2D7] rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-[#6A8A71]"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-[#F5F9F6] border border-[#D4E2D7] rounded-xl px-2 py-2 text-xs text-slate-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingTx}
            className="w-full py-2.5 rounded-xl bg-[#5E7D65] hover:bg-[#4F6B55] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <PlusCircle size={15} /> {savingTx ? "Menyimpan..." : "Simpan Transaksi"}
          </button>
        </form>

        {/* Riwayat Transaksi */}
        <div>
          <h3 className="text-xs font-bold text-[#496250] uppercase tracking-wider mb-2.5">
            Riwayat Transaksi ({transactions.length})
          </h3>
          <div className="space-y-2">
            {transactions.length === 0 ? (
              <div className="bg-white/70 border border-[#D4E2D7] rounded-2xl py-6 text-center text-xs text-slate-500">
                Belum ada transaksi pada periode {monthYear}.
              </div>
            ) : (
              transactions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between bg-white border border-[#D4E2D7] rounded-2xl px-3.5 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-800">{item.note}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.category} • {item.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-xs font-bold ${
                        item.type === "income" ? "text-[#3B6E4C]" : "text-rose-600"
                      }`}
                    >
                      {item.type === "income" ? "+" : "-"}
                      {formatRp(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="text-slate-400 hover:text-rose-600 no-print"
                      aria-label="Hapus transaksi"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}