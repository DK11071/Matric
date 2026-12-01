/** Public business details used on the policy pages. */
export const SITE = {
  name: "Matric",
  operator: "Drew Keyser",
  /** Set SUPPORT_EMAIL in Vercel; it's shown publicly on the contact and policy pages. */
  supportEmail: process.env.SUPPORT_EMAIL || null,
  /** Flip to true once the policy wording has been reviewed and approved. */
  policiesApproved: false,
  policiesUpdated: "December 1, 2026",
};
