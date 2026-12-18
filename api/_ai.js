// Modul AI ringan untuk data sensor.
// 1) Deteksi anomali: z-score terhadap data-data terakhir + cek lonjakan mendadak.
// 2) Prediksi: regresi linear suhu terhadap waktu, diproyeksikan 10 menit ke depan.
// Parameter model di bawah ini di-hash (keccak256) dan hash-nya dicatat di smart contract,
// jadi siapa pun bisa membuktikan model mana yang dipakai.
import { ethers } from "ethers";

export const MODEL = {
  name: "zscore-linreg",
  version: 1,
  windowSize: 20,          // jumlah data terakhir yang dipakai
  minHistory: 5,           // minimal data sebelum AI aktif
  zThreshold: 3,           // |z| di atas ini = anomali
  minStdTemp: 0.3,         // batas bawah standar deviasi suhu (°C)
  minStdHum: 1.5,          // batas bawah standar deviasi kelembapan (%)
  maxJumpTemp: 5,          // lonjakan suhu maksimum dari data sebelumnya (°C)
  maxJumpHum: 15,          // lonjakan kelembapan maksimum (%)
  horizonSeconds: 600,     // prediksi 10 menit ke depan
};

// Hash model: keccak256 dari JSON parameter (urutan kunci tetap)
export function modelHash() {
  return ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(MODEL)));
}

function mean(arr) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function std(arr, m) {
  return Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / arr.length);
}

// Regresi linear y = a + b*x (x dalam detik relatif)
function linearRegression(xs, ys) {
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  return { slope, intercept: my - slope * mx };
}

/**
 * @param history array data lama dari blockchain [{temperature, humidity, timestamp}] (lama -> baru)
 * @param temperature suhu baru (°C)
 * @param humidity kelembapan baru (%)
 * @param now waktu sekarang (unix detik)
 */
export function analyze(history, temperature, humidity, now = Math.floor(Date.now() / 1000)) {
  // Data yang dulu ditandai anomali tidak dipakai sebagai patokan
  const window = history.filter((r) => r.status !== 1).slice(-MODEL.windowSize);

  // Belum cukup data: anggap normal, prediksi = nilai sekarang
  if (window.length < MODEL.minHistory) {
    return {
      status: 0,
      anomalyScore: 0,
      predictedTemp: temperature,
      reason: `AI belum aktif, butuh minimal ${MODEL.minHistory} data (sekarang ${window.length})`,
    };
  }

  const temps = window.map((r) => r.temperature);
  const hums = window.map((r) => r.humidity);

  const mT = mean(temps);
  const mH = mean(hums);
  const sT = Math.max(std(temps, mT), MODEL.minStdTemp);
  const sH = Math.max(std(hums, mH), MODEL.minStdHum);

  const zT = Math.abs(temperature - mT) / sT;
  const zH = Math.abs(humidity - mH) / sH;
  const z = Math.max(zT, zH);

  const last = window[window.length - 1];
  const jumpT = Math.abs(temperature - last.temperature);
  const jumpH = Math.abs(humidity - last.humidity);

  const reasons = [];
  if (zT > MODEL.zThreshold) reasons.push(`suhu menyimpang (z=${zT.toFixed(2)})`);
  if (zH > MODEL.zThreshold) reasons.push(`kelembapan menyimpang (z=${zH.toFixed(2)})`);
  if (jumpT > MODEL.maxJumpTemp) reasons.push(`suhu melonjak ${jumpT.toFixed(1)}°C`);
  if (jumpH > MODEL.maxJumpHum) reasons.push(`kelembapan melonjak ${jumpH.toFixed(1)}%`);

  const status = reasons.length > 0 ? 1 : 0;

  // Prediksi: regresi linear pada data normal + data baru
  const xs = [...window.map((r) => r.timestamp), now];
  const ys = [...temps, temperature];
  const x0 = xs[0];
  const { slope, intercept } = linearRegression(xs.map((x) => x - x0), ys);
  let predictedTemp = intercept + slope * (now + MODEL.horizonSeconds - x0);

  // Kalau data baru anomali, prediksi pakai data lama saja biar tidak ikut "rusak"
  if (status === 1) {
    const reg = linearRegression(window.map((r) => r.timestamp - x0), temps);
    predictedTemp = reg.intercept + reg.slope * (now + MODEL.horizonSeconds - x0);
  }

  // Batasi agar tetap masuk akal untuk DHT22
  predictedTemp = Math.min(80, Math.max(-40, predictedTemp));

  return {
    status,
    anomalyScore: Number(z.toFixed(2)),
    predictedTemp: Number(predictedTemp.toFixed(2)),
    reason: status ? reasons.join(", ") : "normal",
  };
}
