/**
 * Native apps have no experience cookie, so there is never a repair to run.
 */
import type {ClaimRepairInThisTab, ReleaseRepairInThisTab} from './types';

const claimRepairInThisTab: ClaimRepairInThisTab = () => false;

const releaseRepairInThisTab: ReleaseRepairInThisTab = () => {};

export {claimRepairInThisTab, releaseRepairInThisTab};
