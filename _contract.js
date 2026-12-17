// Helper bersama untuk semua API route (file diawali "_" tidak jadi endpoint di Vercel)
import { ethers } from "ethers";

export const ABI = [
  "function addReading(string deviceId, int32 temperature, uint32 humidity) returns (uint256)",
  "function getCount() view returns (uint256)",
  "function getLatest(uint256 n) view returns (tuple(int32 temperature, uint32 humidity, uint64 timestamp, string deviceId)[])",
  "event NewReading(uint256 indexed id, string deviceId, int32 temperature, uint32 humidity, uint64 timestamp)",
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
