/**
 * RHP step shown when a vacation delegate is missing from workspaces: lets the user invite them into the
 * workspaces they admin, skip, or just confirm the delegate.
 */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues} from '@libs/actions/FormActions';
import {openWorkspaceMembersPage} from '@libs/actions/Policy/Member';
import {clearVacationDelegateError, inviteVacationDelegateToWorkspaces, setVacationDelegate} from '@libs/actions/VacationDelegate';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {createPoliciesByIDsSelector} from '@src/selectors/Policy';
import type {Policy, VacationDelegatePolicyDiff} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NavigationAction} from '@react-navigation/native';

import {useIsFocused, useNavigation, usePreventRemove} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';

import MissingWorkspacesFooter from './MissingWorkspacesFooter';
import MissingWorkspacesIntro from './MissingWorkspacesIntro';
import WorkspaceSection from './WorkspaceSection';

type ScreenInput = {
    delegate: string;
    clearAfter?: string;
    policyDiff: VacationDelegatePolicyDiff;
};

function VacationDelegateMissingWorkspacesPage() {
    const navigation = useNavigation();
    const isFocused = useIsFocused();
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const [vacationDelegate] = useOnyx(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);

    const [submittedInput, setSubmittedInput] = useState<ScreenInput>();
    const [shouldCloseOnReturn, setShouldCloseOnReturn] = useState(false);

    const creator = currentUserPersonalDetails.login ?? '';
    const delegate = submittedInput?.delegate ?? vacationDelegate?.pendingDelegate ?? '';
    const clearAfter = submittedInput ? submittedInput.clearAfter : vacationDelegate?.pendingClearAfter;
    const previousDelegate = vacationDelegate?.previousDelegate;
    const previousClearAfter = vacationDelegate?.previousClearAfter;
    const policyDiff = submittedInput?.policyDiff ?? vacationDelegate?.policyDiff;
    const adminPolicies = policyDiff?.adminPolicies ?? [];
    const nonAdminPolicies = policyDiff?.nonAdminPolicies ?? [];

    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: createPoliciesByIDsSelector([...adminPolicies, ...nonAdminPolicies])});

    // The invite builds the optimistic #announce room from employeeList, so refresh every admin workspace on entry.
    const fetchAdminWorkspaceMembers = () => {
        for (const policyID of adminPolicies) {
            const knownMemberEmails = Object.keys(policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.employeeList ?? {});
            openWorkspaceMembersPage(policyID, knownMemberEmails);
        }
    };

    useNetwork({onReconnect: fetchAdminWorkspaceMembers});

    // Depends only on the admin workspaces: the response updates `policies`, which would refetch in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(fetchAdminWorkspaceMembers, [policyDiff?.adminPolicies]);

    const adminWorkspaces: Policy[] = [];
    let hasUnresolvedAdminPolicy = false;
    for (const policyID of adminPolicies) {
        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        if (policy?.id && !isEmptyObject(policy.employeeList)) {
            adminWorkspaces.push(policy);
        } else {
            hasUnresolvedAdminPolicy = true;
        }
    }
    const canInvite = adminPolicies.length > 0;

    const isSubmittingRef = useRef(false);

    usePreventRemove(!!policyDiff, ({data}: {data: {action: NavigationAction}}) => {
        if (!isSubmittingRef.current && policyDiff) {
            setSubmittedInput({delegate, clearAfter, policyDiff});
            clearVacationDelegateError(previousDelegate, previousClearAfter);
        }

        // Replayed through the container: this screen's own dispatch stamps its key as the action's source, and a stack
        // above this one (e.g. the root when the whole RHP closes) can't find that key, so it would drop the action.
        navigationRef.dispatch(data.action);
    });

    // The delegate was saved while another screen covered this one, so there is nothing left to do here when the user comes back
    useEffect(() => {
        if (!shouldCloseOnReturn || !isFocused) {
            return;
        }
        Navigation.dismissModal();
    }, [shouldCloseOnReturn, isFocused]);

    if (!policyDiff) {
        return <NotFoundPage />;
    }

    const submit = (policiesToInvite?: Policy[], startWithLoading?: StartWithLoading) => {
        if (isSubmittingRef.current) {
            return;
        }

        isSubmittingRef.current = true;

        const saveAndClose = () => {
            try {
                if (policiesToInvite?.length) {
                    inviteVacationDelegateToWorkspaces({
                        delegate,
                        policies: policiesToInvite,
                        inviter: {
                            accountID: currentUserPersonalDetails.accountID,
                            displayName: currentUserPersonalDetails.displayName,
                            email: currentUserPersonalDetails.email,
                            avatar: currentUserPersonalDetails.avatar,
                        },
                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                        translate,
                        formatPhoneNumber,
                    });
                }

                setSubmittedInput({delegate, clearAfter, policyDiff});
                setVacationDelegate({creator, delegate, clearAfter, currentDelegate: previousDelegate, currentClearAfter: previousClearAfter, shouldOverridePolicyDiffWarning: true});
            } catch (error) {
                // Without this neither button would work again after the spinner is gone
                isSubmittingRef.current = false;
                throw error;
            }
            clearDraftValues(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM);
            // On a busy device the user can leave before this runs, and closing the panel would also close the screen they went to
            if (navigation.isFocused()) {
                Navigation.dismissModal();
                return;
            }
            setShouldCloseOnReturn(true);
        };
        return startWithLoading ? startWithLoading(saveAndClose) : saveAndClose();
    };

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="VacationDelegateMissingWorkspacesPage"
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('common.vacationDelegate')}
                onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_VACATION_DELEGATE)}
            />
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={styles.ph5}
            >
                <MissingWorkspacesIntro
                    delegate={delegate}
                    hasAdminWorkspaces={canInvite}
                    hasNonAdminWorkspaces={nonAdminPolicies.length > 0}
                />
                <WorkspaceSection
                    title={translate('statusPage.vacationDelegate.youAreAMemberOf')}
                    policyIDs={nonAdminPolicies}
                    policies={policies}
                />
                <WorkspaceSection
                    title={translate('statusPage.vacationDelegate.youAreAnAdminOf')}
                    policyIDs={adminPolicies}
                    policies={policies}
                />
            </ScrollView>
            <MissingWorkspacesFooter
                canInvite={canInvite}
                isInviteDisabled={hasUnresolvedAdminPolicy}
                onInvite={(event, startWithLoading) => submit(adminWorkspaces, startWithLoading)}
                onSkip={() => {
                    submit();
                }}
            />
        </ScreenWrapper>
    );
}

export default VacationDelegateMissingWorkspacesPage;
