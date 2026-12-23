import type {AccountingSubtab} from './types';

import FLAT_NAV from './FLAT_NAV';
import {buildAccountingSubtabs} from './FlatNavUtils';
import useFlatNavSectionRows from './useFlatNavSectionRows';

/** The Accounting subtabs the user can see. Only mount it where the subtabs are on screen, since it builds every flat nav section. */
function useAccountingSubtabs(): AccountingSubtab[] {
    // Accounting searches do not depend on the approval watching, so it is not asked for here. The rows still watch the
    // approvals while Reports remembers "Needs approval" for a user outside every approval workflow.
    const sections = useFlatNavSectionRows(false);

    return buildAccountingSubtabs(sections.find((section) => section.id === FLAT_NAV.SECTION.ACCOUNTING));
}

export default useAccountingSubtabs;
