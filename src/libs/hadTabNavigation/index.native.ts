import type {GetHadTabNavigation, MarkHadTabNavigation, ResetForTests, SetupHadTabNavigation, TeardownHadTabNavigation} from './types';

// The flag follows DOM key and pointer events, which native doesn't have.
const getHadTabNavigation: GetHadTabNavigation = () => false;
const markHadTabNavigation: MarkHadTabNavigation = () => {};
const setupHadTabNavigation: SetupHadTabNavigation = () => {};
const teardownHadTabNavigation: TeardownHadTabNavigation = () => {};
const resetForTests: ResetForTests = () => {};

export default getHadTabNavigation;
export {markHadTabNavigation, teardownHadTabNavigation, resetForTests, setupHadTabNavigation};
