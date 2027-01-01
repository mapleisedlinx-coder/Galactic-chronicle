/** Pure catalog identifier rule. Safe to use in low-level eligibility without
 * importing the company simulation or the catalog index. */
export function getBusinessTierFromJobId(jobId: string | null | undefined): number {
  if (!jobId) return 0;
  if (/_civ_business_owner$/i.test(jobId)) return 1;
  const match = jobId.match(/_civ_business_owner_t(\d+)$/i);
  if (!match) return 0;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? Math.max(1,Math.min(20,parsed)) : 0;
}
