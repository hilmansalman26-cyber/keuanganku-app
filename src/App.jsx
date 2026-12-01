import React, { useState, useEffect, useMemo } from "react";
import { db } from "./firebase";
import { collection, addDoc, query, where, onSnapshot, deleteDoc, doc, serverTimestamp } from "firebase/firestore";
import { analyzeMonthlyFinance } from "./aiAnalyzer";
import { Wallet, Briefcase, TrendingUp, TrendingDown, Sparkles, PlusCircle, Trash2, Calendar } from "lucide-react";

const CATEGORIES = {
  personal: {
    income: ["Gaji / Honor", "Bonus", "Hasil Investasi", "Lainnya"],
    expense: ["Makan & Minum", "Transportasi & BBM", "Tagihan & Listrik", "Belanja Harian", "Hiburan", "Lainnya"]
  },
  business: {
    income: ["Penjualan Produk", "Jasa / Layanan", "Komisi / Fee", "Modal Masuk"],
    expense: ["Belanja Stok / Bahan", "Operasional & Listrik", "Gaji Karyawan", "Packing & Ongkir", "Marketing", "Lainnya"]
  }
};

export default function App() {
  const [workspace, setWorkspace] = useState("personal"); // 'personal' | 'business'
  const [monthYear, setMonthYear] = useState(() => new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [transactions, setTransactions] = useState([]);
  
  // Form State
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(CATEGORIES.personal.expense[0]);
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  // AI State
  const [aiAdvice, setAiAdvice] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);

  // Sinkronisasi kategori saat ganti workspace atau tipe transaksi
  useEffect(() => {
    setCategory(CATEGORIES[workspace][type][0]);
    setAiAdvice("");
  }, [workspace, type]);

  // Real-time listener Firestore berdasarkan Workspace & Bulan
  useEffect(() => {
    const q = query(
      collection(db, "transactions"),
      where("workspace", "==", workspace),
      where("monthYear", "==", monthYear)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => b.date.localeCompare(a.date));
      setTransactions(data);
    });

    return () => unsubscribe();
  }, [workspace, monthYear]);

  // Kalkulasi Rekapitulasi Bulanan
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

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    await addDoc(collection(db, "transactions"), {
      workspace,
      type,
      amount: Number(amount),
      category,
      note: note.trim() || category,
      date,
      monthYear: date.slice(0, 7),
      createdAt: serverTimestamp()
    });

    setAmount("");
    setNote("");
  };

  const handleDelete = async (id) => {
    await deleteDoc(doc(db, "transactions", id));
  };

  const handleRunAiAnalysis = async () => {
    setLoadingAi(true);
    const result = await analyzeMonthlyFinance({
      workspace,
      monthYear,
      income: summary.income,
      expense: summary.expense,
      categoryBreakdown: summary.categoryBreakdown
    });
    setAiAdvice(result);
    setLoadingAi(false);
  };

  const formatRp = (num) => "Rp " + num.toLocaleString("id-ID");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-20 font-sans">
      <div className="max-w-md mx-auto px-4 pt-6">
        
        {/* Header & Switcher Pribadi / Bisnis */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">FinTrack Pro</h1>
            <p className="text-xs text-slate-400">Halo Den, kelola arus kasmu</p>
          </div>
          <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setWorkspace("personal")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                workspace === "personal" ? "bg-indigo-600 text-white shadow" : "text-slate-400"
              }`}
            >
              <Wallet size={14} /> Pribadi
            </button>
            <button
              onClick={() => setWorkspace("business")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                workspace === "business" ? "bg-emerald-600 text-white shadow" : "text-slate-400"
              }`}
            >
              <Briefcase size={14} /> Bisnis
            </button>
          </div>
        </div>

        {/* Filter Bulan */}
        <div className="flex items-center justify-between bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 mb-4">
          <span className="text-xs text-slate-400 flex items-center gap-1.5">
            <Calendar size={14} className="text-indigo-400" /> Periode Rekap
          </span>
          <input
            type="month"
            value={monthYear}
            onChange={(e) => setMonthYear(e.target.value)}
            className="bg-transparent text-sm font-semibold text-white focus:outline-none"
          />
        </div>

        {/* Kartu Ringkasan Saldo */}
        <div className={`rounded-2xl p-5 mb-5 shadow-lg border ${
          workspace === "personal" 
            ? "bg-gradient-to-br from-indigo-900/60 to-slate-900 border-indigo-500/30" 
            : "bg-gradient-to-br from-emerald-900/60 to-slate-900 border-emerald-500/30"
        }`}>
          <p className="text-xs text-slate-300 uppercase tracking-wider mb-1">
            Sisa Kas {workspace === "personal" ? "Pribadi" : "Bisnis"}
          </p>
          <h2 className={`text-2xl font-extrabold mb-4 ${summary.balance < 0 ? "text-rose-400" : "text-white"}`}>
            {formatRp(summary.balance)}
          </h2>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                <TrendingUp size={16} />
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Pemasukan</p>
                <p className="text-xs font-bold text-emerald-300">{formatRp(summary.income)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-rose-500/20 text-rose-400">
                <TrendingDown size={16} />
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Pengeluaran</p>
                <p className="text-xs font-bold text-rose-300">{formatRp(summary.expense)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Model Analisis AI */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Evaluasi & Saran AI</h3>
            </div>
            <button
              onClick={handleRunAiAnalysis}
              disabled={loadingAi}
              className="text-xs bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 px-3 py-1.5 rounded-lg font-medium transition"
            >
              {loadingAi ? "Menganalisis..." : "Analisis Bulan Ini"}
            </button>
          </div>
          {aiAdvice ? (
            <div className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800/80 whitespace-pre-line">
              {aiAdvice}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Klik "Analisis Bulan Ini" untuk mendeteksi pembengkakan pengeluaran dan saran penghematan otomatis.
            </p>
          )}
        </div>

        {/* Form Input Transaksi Cepat */}
        <form onSubmit={handleAddTransaction} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-6 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("expense")}
              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                type === "expense" ? "bg-rose-500/20 border-rose-500 text-rose-300" : "border-slate-800 text-slate-400"
              }`}
            >
              - Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setType("income")}
              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                type === "income" ? "bg-emerald-500/20 border-emerald-500 text-emerald-300" : "border-slate-800 text-slate-400"
              }`}
            >
              + Pemasukan
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="Nominal (Rp)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            >
              {CATEGORIES[workspace][type].map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Catatan singkat..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="col-span-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-2 text-xs text-slate-300 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            <PlusCircle size={15} /> Simpan Transaksi
          </button>
        </form>

        {/* Riwayat Transaksi Bulan Ini */}
        <div>
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Riwayat Transaksi ({transactions.length})
          </h3>
          <div className="space-y-2">
            {transactions.length === 0 ? (
              <p className="text-center text-xs text-slate-600 py-6">Belum ada catatan di periode ini.</p>
            ) : (
              transactions.map((item) => (
                <div key={item.id} className="flex items-center justify-between bg-slate-900/70 border border-slate-800/80 px-3.5 py-3 rounded-xl">
                  <div>
                    <p className="text-xs font-semibold text-white">{item.note}</p>
                    <p className="text-[11px] text-slate-400">{item.category} • {item.date}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold ${item.type === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                      {item.type === "income" ? "+" : "-"}{formatRp(item.amount)}
                    </span>
                    <button onClick={() => handleDelete(item.id)} className="text-slate-600 hover:text-rose-400 transition">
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