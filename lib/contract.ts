import { baseQuestLiteAbi } from "./baseQuestLiteAbi";

export const contractAddress = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS?.trim() || "0xd328D88BF4Cc32A698A3026Aa7Ee13243e0Edd98") as `0x${string}`;
export const questAbi = baseQuestLiteAbi;

export type Quest = {
  id: bigint;
  creator: `0x${string}`;
  title: string;
  pointsPerComplete: bigint;
  active: boolean;
};
