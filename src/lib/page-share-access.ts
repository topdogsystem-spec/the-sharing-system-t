/**
 * Who can use the Pages library today: admins and the members granted the
 * contributor role — the same group that has early access to the calculator.
 * Every other member gets pages once the calculator opens to everyone.
 *
 * Shared by the client (to show or hide the Pages library) and the server (to
 * refuse minting a page bundle for anyone outside that group), so the rule
 * lives in one place.
 */

export type PageShareRoles = {
  isAdmin: boolean;
  isContributor: boolean;
};

export const canSharePages = ({ isAdmin, isContributor }: PageShareRoles) =>
  isAdmin || isContributor;

/** Thrown by the server when a caller outside the group tries to share a page. */
export const PAGES_NOT_ELIGIBLE = "PAGES_NOT_ELIGIBLE";
