import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useOnyx from '@hooks/useOnyx';

import {setInitialCreateReportFieldsForm} from '@libs/actions/Policy/ReportField';
import {hasUnsavedReportFieldDraft, isReportFieldDraftRoute} from '@libs/WorkspaceReportFieldUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import {useNavigation, useRoute} from '@react-navigation/native';

/**
 * Guards the new report/invoice field draft on a sub-step of the create flow whenever a refresh leaves this screen as the first screen of
 * the stack (so Add field isn't underneath it). Only the first screen of the stack asks at a time.
 */
function useReportFieldDraftDiscardGuard(policyID: string, isInvoiceField: boolean, isEnabled = true) {
    const navigation = useNavigation();
    const route = useRoute();
    const [formDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM_DRAFT);

    useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => isEnabled && navigation.getState()?.routes.at(0)?.key === route.key && hasUnsavedReportFieldDraft(formDraft),
        onConfirm: () => setInitialCreateReportFieldsForm(),
        onTabSwitchDiscard: () => setInitialCreateReportFieldsForm(),
        shouldPromptWhenUnfocused: isEnabled,
        isRouteInFlow: (restoredRoute) => isReportFieldDraftRoute(restoredRoute, policyID, isInvoiceField),
    });
}

export default useReportFieldDraftDiscardGuard;
