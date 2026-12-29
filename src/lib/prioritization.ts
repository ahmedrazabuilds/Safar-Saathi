import {
  PrioritizedRequest,
  PriorityBreakdown,
  PriorityTier,
  RationRequest,
  ScoringWeights,
  UrgencyLevel,
} from "./types";

const URGENCY_MULTIPLIER: Record<UrgencyLevel, number> = {
  Critical: 1.0,
  High: 0.7,
  Medium: 0.4,
  Low: 0.2,
};

export function getDaysWaiting(createdAt: string, now = new Date()): number {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return 0;
  const diffMs = Math.max(0, now.getTime() - created);
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getPriorityTier(score: number): PriorityTier {
  if (score >= 78) return "Critical";
  if (score >= 58) return "High";
  if (score >= 38) return "Medium";
  return "Low";
}

/**
 * Transparent rule-based heuristic scoring (0–100).
 * NOT a trained machine learning model.
 * Combines urgency level, household size (capped at 10), and waiting days (capped at 10).
 */
export function calculatePriority(
  request: RationRequest,
  weights: ScoringWeights,
  now = new Date()
): PriorityBreakdown {
  const weightSum = weights.urgency + weights.familySize + weights.waitingTime;
  const safeSum = weightSum > 0 ? weightSum : 1;

  // Normalize weights to total 100 so scores are always readable on a 0–100 scale
  const normalizedUrgency = (weights.urgency / safeSum) * 100;
  const normalizedFamily = (weights.familySize / safeSum) * 100;
  const normalizedWaiting = (weights.waitingTime / safeSum) * 100;

  const urgencyFactor = URGENCY_MULTIPLIER[request.urgency];
  const familyFactor = Math.min(Math.max(request.familySize, 1), 10) / 10;
  const daysWaiting =
    request.status === "Completed" && request.completedAt
      ? getDaysWaiting(request.createdAt, new Date(request.completedAt))
      : getDaysWaiting(request.createdAt, now);
  const waitingFactor = Math.min(daysWaiting, 10) / 10;

  const urgencyPoints = Number((normalizedUrgency * urgencyFactor).toFixed(1));
  const familySizePoints = Number((normalizedFamily * familyFactor).toFixed(1));
  const waitingPoints = Number((normalizedWaiting * waitingFactor).toFixed(1));
  const totalScore = Math.min(
    100,
    Math.round(urgencyPoints + familySizePoints + waitingPoints)
  );
  const tier = getPriorityTier(totalScore);

  const reasons: string[] = [];
  if (request.urgency === "Critical") {
    reasons.push("flagged as Critical urgency");
  } else if (request.urgency === "High") {
    reasons.push("marked High urgency");
  } else {
    reasons.push(`${request.urgency.toLowerCase()} urgency level`);
  }

  if (request.familySize >= 7) {
    reasons.push(`large household (${request.familySize} members)`);
  } else if (request.familySize >= 5) {
    reasons.push(`medium-large family (${request.familySize} members)`);
  } else {
    reasons.push(`${request.familySize}-member household`);
  }

  if (request.status === "Completed") {
    reasons.push(`fulfilled after ${daysWaiting} day${daysWaiting === 1 ? "" : "s"}`);
  } else if (daysWaiting >= 7) {
    reasons.push(`waiting ${daysWaiting} days (extended delay)`);
  } else {
    reasons.push(`waiting ${daysWaiting} day${daysWaiting === 1 ? "" : "s"}`);
  }

  const explanation = `Scored ${totalScore}/100 because this request is ${reasons[0]}, supports a ${reasons[1]}, and has been ${reasons[2]}.`;

  return {
    totalScore,
    urgencyPoints,
    familySizePoints,
    waitingPoints,
    daysWaiting,
    tier,
    explanation,
  };
}

export function rankRequestsByPriority(
  requests: RationRequest[],
  weights: ScoringWeights
): PrioritizedRequest[] {
  const now = new Date();
  return requests
    .map((request) => ({
      request,
      breakdown: calculatePriority(request, weights, now),
      rank: 0,
    }))
    .sort((a, b) => {
      if (b.breakdown.totalScore !== a.breakdown.totalScore) {
        return b.breakdown.totalScore - a.breakdown.totalScore;
      }
      if (b.breakdown.daysWaiting !== a.breakdown.daysWaiting) {
        return b.breakdown.daysWaiting - a.breakdown.daysWaiting;
      }
      return b.request.familySize - a.request.familySize;
    })
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));
}
