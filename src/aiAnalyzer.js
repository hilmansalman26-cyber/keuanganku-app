import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

export async function analyzeMonthlyFinance({ workspace, monthYear, income, expense, categoryBreakdown }) {
  const balance = income - expense;
  const expenseRatio = income > 0 ? ((expense / income) * 100).toFixed(1) : 100;
  const contextLabel = workspace === "personal" ? "Keuangan Pribadi" : "Keuangan Bisnis";

  const prompt = `
    Kamu adalah asisten analis keuangan pribadi & bisnis yang cerdas, lugas, dan solutif.
    Analisis data ${contextLabel} untuk periode ${monthYear}:
    - Total Pemasukan: Rp ${income.toLocaleString("id-ID")}
    - Total Pengeluaran: Rp ${expense.toLocaleString("id-ID")}
    - Selisih (Net Cashflow): Rp ${balance.toLocaleString("id-ID")}
    - Rasio Pengeluaran terhadap Pemasukan: ${expenseRatio}%
    - Rincian Pengeluaran per Kategori: ${JSON.stringify(categoryBreakdown)}

    Berikan evaluasi dalam format ringkas (maksimal 3 poin singkat dengan bullet points):
    1. Status Kesehatan Kas (apakah defisit/membengkak, kritis >80%, atau sehat).
    2. Sorotan Kategori Terboros/Terbesar.
    3. Satu langkah aksi konkret untuk bulan depan agar kas lebih optimal.
    Gunakan bahasa Indonesia yang santai namun profesional, langsung ke inti masalah tanpa basa-basi.
  `;

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    // Fallback otomatis jika API Key belum dipasang atau koneksi terputus
    if (expense > income) {
      return `⚠️ **Peringatan Defisit (${expenseRatio}%):** Pengeluaran bulan ini melebihi pemasukan sebesar Rp ${Math.abs(balance).toLocaleString("id-ID")}. Segera pangkas pos non-esensial dan tahan belanja baru hingga arus kas kembali positif.`;
    } else if (expenseRatio > 80) {
      return `⚡ **Waspada Kas Tipis (${expenseRatio}%):** Pengeluaran hampir menyentuh batas pemasukan. Sisihkan minimal 15-20% di awal bulan depan sebelum membelanjakan dana.`;
    }
    return `✅ **Arus Kas Sehat (${expenseRatio}%):** Kamu berhasil menjaga surplus Rp ${balance.toLocaleString("id-ID")}. Pertahankan ritme ini dan alokasikan surplus ke dana cadangan atau ekspansi.`;
  }
}