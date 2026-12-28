/** Query prefixes whose server answers depend on the current plan. */
export const PLAN_CHANGE_QUERY_KEYS = [
  ['voiceAgentEnabled'],
  ['voiceAccess'],
  ['myPlan'],
  ['myPlanVoiceRouting'],
  ['myProTrial'],
  ['credits'],
  ['receiptCap'],
  ['attachmentCap'],
  ['photoGate'],
  ['is-paid-storage'],
  ['storage-usage'],
] as const;
