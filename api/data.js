// GET /api/data?n=50
// Dipakai dashboard untuk mengambil data terbaru langsung dari smart contract.
import { getReadContract } from "./_contract.js";

export default async function handler(req, res) {
  try {
    const n = Math.min(Math.max(parseInt(req.query.n || "50", 10) || 50, 1), 200);
    const contract = getReadContract();

    const [count, latest] = await Promise.all([contract.getCount(), contract.getLatest(n)]);

    const readings = latest.map((r) => ({
      deviceId: r.deviceId,
      temperature: Number(r.temperature) / 100,
      humidity: Number(r.humidity) / 100,
      timestamp: Number(r.timestamp),
    }));

    res.setHeader("Cache-Control", "s-maxage=5, stale-while-revalidate=10");
    return res.status(200).json({
      ok: true,
      contract: process.env.CONTRACT_ADDRESS,
      network: "sepolia",
      total: Number(count),
      readings,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.shortMessage || err.message });
  }
}
