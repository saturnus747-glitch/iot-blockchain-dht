// GET /api/data?n=50
// Dipakai dashboard untuk mengambil data terbaru + hasil AI langsung dari smart contract.
import { getReadContract, toReading } from "./_contract.js";
import { MODEL, modelHash } from "./_ai.js";

export default async function handler(req, res) {
  try {
    const n = Math.min(Math.max(parseInt(req.query.n || "50", 10) || 50, 1), 200);
    const contract = getReadContract();

    const [count, anomalies, latest, onChainHash] = await Promise.all([
      contract.getCount(),
      contract.anomalyCount(),
      contract.getLatest(n),
      contract.modelHashes(MODEL.version),
    ]);

    const localHash = modelHash();

    res.setHeader("Cache-Control", "s-maxage=5, stale-while-revalidate=10");
    return res.status(200).json({
      ok: true,
      contract: process.env.CONTRACT_ADDRESS,
      network: "sepolia",
      total: Number(count),
      anomalyCount: Number(anomalies),
      model: {
        name: MODEL.name,
        version: MODEL.version,
        horizonMinutes: MODEL.horizonSeconds / 60,
        hash: localHash,
        onChainHash,
        verified: onChainHash.toLowerCase() === localHash.toLowerCase(),
      },
      readings: latest.map(toReading),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: err.shortMessage || err.message });
  }
}
