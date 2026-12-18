// POST /api/submit
// Dipanggil oleh ESP32. Body JSON: { "deviceId": "esp32-01", "temperature": 27.35, "humidity": 65.2 }
// Header wajib: x-api-key: <DEVICE_API_KEY>
// Alur: validasi -> ambil riwayat dari blockchain -> AI cek anomali & prediksi -> simpan ke contract
import { getWriteContract, getReadContract, toReading } from "./_contract.js";
import { analyze, MODEL } from "./_ai.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Pakai method POST" });
  }

  // Cek API key supaya cuma ESP32 kita yang bisa kirim data
  if (req.headers["x-api-key"] !== process.env.DEVICE_API_KEY) {
    return res.status(401).json({ ok: false, error: "API key salah" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const deviceId = String(body.deviceId || "esp32-01").slice(0, 32);
    const temperature = Number(body.temperature);
    const humidity = Number(body.humidity);

    if (!Number.isFinite(temperature) || !Number.isFinite(humidity)) {
      return res.status(400).json({ ok: false, error: "temperature/humidity harus angka" });
    }
    if (humidity < 0 || humidity > 100 || temperature < -40 || temperature > 80) {
      return res.status(400).json({ ok: false, error: "Nilai sensor di luar range wajar" });
    }

    // 1) Ambil riwayat terakhir dari blockchain sebagai bahan AI
    const history = (await getReadContract().getLatest(MODEL.windowSize + 10)).map(toReading);

    // 2) Jalankan AI
    const ai = analyze(history, temperature, humidity);

    // 3) Simpan data + hasil AI ke smart contract (semua dikali 100)
    const contract = getWriteContract();
    const tx = await contract.addReading(
      deviceId,
      Math.round(temperature * 100),
      Math.round(humidity * 100),
      Math.round(ai.predictedTemp * 100),
      Math.round(ai.anomalyScore * 100),
      ai.status,
      MODEL.version
    );

    // Tidak menunggu konfirmasi blok biar request ESP32 cepat selesai.
    return res.status(200).json({
      ok: true,
      txHash: tx.hash,
      ai: {
        status: ai.status === 1 ? "ANOMALI" : "NORMAL",
        anomalyScore: ai.anomalyScore,
        predictedTemp: ai.predictedTemp,
        reason: ai.reason,
        modelVersion: MODEL.version,
      },
      explorer: `https://sepolia.etherscan.io/tx/${tx.hash}`,
    });
  } catch (err) {
    console.error(err);
    // Ambil alasan revert dari smart contract kalau ada (misal "Model belum terdaftar")
    const reason = err.reason || err.info?.error?.message || err.shortMessage || err.message;
    return res.status(500).json({ ok: false, error: reason });
  }
}
