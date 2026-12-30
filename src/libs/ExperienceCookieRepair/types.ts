/**
 * Marks that this tab opened Classic to repair the cookie. Returns false when a repair already ran in this tab or the mark can't be stored,
 * because Classic and New Expensify could disagree about the account and send the tab back and forth.
 */
type ClaimRepairInThisTab = () => boolean;

/** A start that keeps the user in New Expensify ends any back and forth, so the next mismatch in this tab can be repaired again */
type ReleaseRepairInThisTab = () => void;

export type {ClaimRepairInThisTab, ReleaseRepairInThisTab};
