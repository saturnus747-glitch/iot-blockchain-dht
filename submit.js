// POST /api/submit
// Dipanggil oleh ESP32. Body JSON: { "deviceId": "esp32-01", "temperature": 27.35, "humidity": 65.2 }
// Header wajib: x-api-key: <DEVICE_API_KEY>
import { getWriteContract } from "./_contract.js";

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

    // Dikali 100 supaya desimal tetap tersimpan (blockchain tidak punya float)
    const t = Math.round(temperature * 100);
    const h = Math.round(humidity * 100);

    const contract = getWriteContract();
    const tx = await contract.addReading(deviceId, t, h);

    // Tidak menunggu konfirmasi blok biar request ESP32 cepat selesai.
    // Transaksi tetap diproses jaringan, cek statusnya di Etherscan.
    return res.status(200).json({
      ok: true,
      txHash: tx.hash,
      explorer: `https://sepolia.etherscan.io/tx/${tx.hash}`,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.shortMessage || err.message });
  }
}
