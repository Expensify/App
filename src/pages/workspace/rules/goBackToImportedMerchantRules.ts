import Tab from '@libs/actions/Tab';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

/** Leaves a finished merchant rules import. It can start from any tab, so it lands on the one holding the imported rules */
function goBackToImportedMerchantRules(policyID: string) {
    Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, CONST.TAB.RULES.EXPENSE_DEFAULTS);
    Navigation.goBack(ROUTES.WORKSPACE_RULES.getRoute(policyID));
}

export default goBackToImportedMerchantRules;
