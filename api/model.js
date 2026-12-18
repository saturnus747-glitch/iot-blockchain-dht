// GET /api/model
// Menampilkan parameter model AI dan hash-nya. Hash ini harus sama dengan
// modelHashes(versi) di smart contract, itulah bukti (proof) model yang dipakai.
import { MODEL, modelHash } from "./_ai.js";

export default function handler(req, res) {
  return res.status(200).json({
    ok: true,
    model: MODEL,
    hash: modelHash(),
    howToVerify:
      "Hitung keccak256 dari JSON 'model' di atas, lalu cocokkan dengan modelHashes(" +
      MODEL.version +
      ") di smart contract.",
  });
}
