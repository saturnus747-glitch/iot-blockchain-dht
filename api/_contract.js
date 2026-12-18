// Helper bersama untuk semua API route (file diawali "_" tidak jadi endpoint di Vercel)
import { ethers } from "ethers";

const READING =
  "tuple(int32 temperature, uint32 humidity, uint64 timestamp, int32 predictedTemp, uint32 anomalyScore, uint8 status, uint16 modelVersion, string deviceId)";

export const ABI = [
  "function addReading(string deviceId, int32 temperature, uint32 humidity, int32 predictedTemp, uint32 anomalyScore, uint8 status, uint16 modelVersion) returns (uint256)",
  "function getCount() view returns (uint256)",
  "function anomalyCount() view returns (uint256)",
  "function modelHashes(uint16) view returns (bytes32)",
  `function getLatest(uint256 n) view returns (${READING}[])`,
];

export function getProvider() {
  const url = process.env.RPC_URL;
  if (!url) throw new Error("RPC_URL belum di-set di Environment Variables");
  return new ethers.JsonRpcProvider(url);
}

export function getReadContract() {
  const addr = process.env.CONTRACT_ADDRESS;
  if (!addr) throw new Error("CONTRACT_ADDRESS belum di-set");
  return new ethers.Contract(addr, ABI, getProvider());
}

export function getWriteContract() {
  const pk = process.env.PRIVATE_KEY;
  if (!pk) throw new Error("PRIVATE_KEY belum di-set");
  const wallet = new ethers.Wallet(pk, getProvider());
  return new ethers.Contract(process.env.CONTRACT_ADDRESS, ABI, wallet);
}

// Ubah data mentah dari contract (x100) jadi angka biasa
export function toReading(r) {
  return {
    deviceId: r.deviceId,
    temperature: Number(r.temperature) / 100,
    humidity: Number(r.humidity) / 100,
    timestamp: Number(r.timestamp),
    predictedTemp: Number(r.predictedTemp) / 100,
    anomalyScore: Number(r.anomalyScore) / 100,
    status: Number(r.status),
    modelVersion: Number(r.modelVersion),
  };
}
