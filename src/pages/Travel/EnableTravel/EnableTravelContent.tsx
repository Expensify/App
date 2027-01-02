import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import InteractiveStepSubPageHeader from '@components/InteractiveStepSubPageHeader';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useSubPage from '@hooks/useSubPage';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearTravelProvisioningMembers, setTravelProvisioningEnabledSteps} from '@libs/actions/Travel';
import Navigation from '@libs/Navigation/Navigation';
import {areTravelPersonalDetailsMissing} from '@libs/PersonalDetailsUtils';
import {getAdminsPrivateEmailDomains, isNonUSDPolicy, isPolicyAdmin, isWorkspaceProvisionedForTravel} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Account, Policy, PrivatePersonalDetails, TravelProvisioning} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {useRoute} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {EnableTravelSubPageProps} from './types';

import DomainSelectorStep from './subPages/DomainSelectorStep';
import LegalNameStep from './subPages/LegalNameStep';
import TaxIDStep from './subPages/TaxIDStep';
import TermsStep from './subPages/TermsStep';
import TravelMembersStep from './subPages/TravelMembersStep';
import WorkspaceAddressStep from './subPages/WorkspaceAddressStep';

const STEP_COMPONENT_BY_PAGE_NAME: Record<string, typeof LegalNameStep> = {
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME]: LegalNameStep,
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.DOMAIN_SELECTOR]: DomainSelectorStep,
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.WORKSPACE_ADDRESS]: WorkspaceAddressStep,
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_ENTITY_TAX_ID]: TaxIDStep,
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TRAVEL_MEMBERS]: TravelMembersStep,
    [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS]: TermsStep,
};

type EnableTravelContentProps = {
    /** The workspace being enabled for travel */
    policy: OnyxEntry<Policy>;

    /** ID of the workspace being enabled for travel */
    policyID: string;

    /** The current user's account, used to check validation status */
    account: OnyxEntry<Account>;

    /** The current user's private personal details, used to detect a missing legal name */
    privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>;

    /** Persisted provisioning session state (frozen step list, selected domain, tax ID) */
    travelProvisioning: OnyxEntry<TravelProvisioning>;
};

function EnableTravelContent({policy, policyID, account, privatePersonalDetails, travelProvisioning}: EnableTravelContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const route = useRoute();
    const {isBetaEnabled} = usePermissions();

    const isProvisioned = isWorkspaceProvisionedForTravel(policy?.travelSettings);
    const adminDomains = getAdminsPrivateEmailDomains(policy);
    const legalNameMissing = areTravelPersonalDetailsMissing(privatePersonalDetails);
    const needsDomainSelector = !isProvisioned && adminDomains.length > 1;
    const needsAddress = !isProvisioned && isEmptyObject(policy?.address);
    const needsTaxID = isNonUSDPolicy(policy) && !isProvisioned && !policy?.travelSettings?.taxID;

    // Admins enabling travel choose who gets it, which only matters when the workspace has members besides them. Without
    // the beta the step is skipped, so every member gets travel like before.
    const needsTravelMembers =
        isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS) &&
        !isProvisioned &&
        isPolicyAdmin(policy) &&
        Object.values(policy?.employeeList ?? {}).filter((employee) => employee?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length > 1;

    let resolvedDomain;
    if (isProvisioned) {
        resolvedDomain = CONST.TRAVEL.DEFAULT_DOMAIN;
    } else if (adminDomains.length === 1) {
        resolvedDomain = adminDomains.at(0) ?? CONST.TRAVEL.DEFAULT_DOMAIN;
    } else {
        resolvedDomain = travelProvisioning?.domain ?? CONST.TRAVEL.DEFAULT_DOMAIN;
    }

    // Verify account isn't part of this ladder: EnableTravel (the parent screen) redirects to a standalone verify
    // page before this component ever mounts, so by the time this is consulted, the account is already validated.
    let firstIncompletePrerequisitePageName;
    if (legalNameMissing) {
        firstIncompletePrerequisitePageName = CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME;
    } else if (needsDomainSelector && !travelProvisioning?.domain) {
        firstIncompletePrerequisitePageName = CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.DOMAIN_SELECTOR;
    } else if (needsAddress) {
        firstIncompletePrerequisitePageName = CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.WORKSPACE_ADDRESS;
    } else if (needsTaxID && !travelProvisioning?.taxID) {
        firstIncompletePrerequisitePageName = CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_ENTITY_TAX_ID;
    } else {
        firstIncompletePrerequisitePageName = undefined;
    }

    // Each step of this flow is a separate navigation push (a fresh mount of this component, not an in-place
    // update), and completing a step (e.g. saving the legal name) flips the very Onyx flag that decided whether
    // that step was included. So the step list can't just be frozen in local component state — it has to be
    // computed once per flow session and persisted to TRAVEL_PROVISIONING, or the total step count would shrink
    // out from under the user as they move between steps, and going back would land on a mount with a mismatched
    // step list. The flow-entry mount (no subPage param in the URL yet — the one that redirects to the first
    // step) always recomputes and overwrites whatever is persisted, so a stale list left behind by an abandoned
    // session is never trusted; mid-flow mounts reuse the persisted list.
    //
    // Verify account isn't part of this list at all — it's a standalone page the parent screen redirects to
    // before this component ever mounts (see EnableTravel/index.tsx), not a numbered step, so it never occupies
    // a slot or a progress dot.
    const isFlowEntryMount = !(route.params as {subPage?: string} | undefined)?.subPage;
    const persistedEnabledSteps = travelProvisioning?.enabledSteps;
    const [enabledStepNames] = useState<string[]>(() => {
        if (!isFlowEntryMount && persistedEnabledSteps) {
            return persistedEnabledSteps;
        }
        const nextEnabledStepNames: string[] = [];
        if (legalNameMissing) {
            nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME);
        }
        if (needsDomainSelector) {
            nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.DOMAIN_SELECTOR);
        }
        if (needsAddress) {
            nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.WORKSPACE_ADDRESS);
        }
        if (needsTaxID) {
            nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_ENTITY_TAX_ID);
        }
        if (needsTravelMembers) {
            nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TRAVEL_MEMBERS);
        }
        nextEnabledStepNames.push(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS);
        return nextEnabledStepNames;
    });

    useEffect(() => {
        if (!isFlowEntryMount && persistedEnabledSteps) {
            return;
        }
        setTravelProvisioningEnabledSteps(enabledStepNames);
        clearTravelProvisioningMembers();
        // Persist once for this mount only — later flag changes (e.g. legal name getting saved) shouldn't
        // re-trigger this, since enabledStepNames is already frozen for the rest of this flow session.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pages = enabledStepNames.map((pageName) => ({
        pageName,
        component: STEP_COMPONENT_BY_PAGE_NAME[pageName] ?? TermsStep,
    }));

    const startFrom = account === undefined ? -1 : 0;

    const {CurrentPage, isEditing, currentPageName, pageIndex, prevPage, nextPage, moveTo, resetToPage, isRedirecting} = useSubPage<EnableTravelSubPageProps>({
        pages,
        startFrom,
        onFinished: () => Navigation.closeRHPFlow(),
        buildRoute: (pageName, action) => ROUTES.TRAVEL_ENABLE.getRoute(policyID, pageName, action),
    });

    if (isRedirecting) {
        return <FullScreenLoadingIndicator />;
    }

    const handleBackButtonPress = () => {
        if (isEditing) {
            Navigation.goBack(ROUTES.TRAVEL_ENABLE.getRoute(policyID, CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS));
            return;
        }
        if (pageIndex === 0) {
            Navigation.closeRHPFlow();
            return;
        }
        prevPage();
    };

    return (
        <ScreenWrapper
            shouldEnableMaxHeight
            testID="EnableTravelContent"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('travel.bookTravel')}
                onBackButtonPress={handleBackButtonPress}
            />
            {enabledStepNames.length >= 2 && (
                <View style={[styles.ph5, styles.mb5, styles.mt3, {height: CONST.NETSUITE_FORM_STEPS_HEADER_HEIGHT}]}>
                    <InteractiveStepSubPageHeader
                        stepNames={enabledStepNames}
                        currentStepIndex={pageIndex}
                        currentStepAccessibilityDescription={translate('travel.bookTravel')}
                        // Edit mode (where Next jumps straight to the last step instead of continuing sequentially)
                        // is only safe when the jump-back originates from the last step, since reaching it means every
                        // step before it was completed. From any earlier step, a dot press must be plain navigation —
                        // otherwise Next would skip steps the user hasn't filled in yet (e.g. going back to legal name
                        // from address and pressing Next would land on terms without ever collecting the address).
                        onStepSelected={(step) => moveTo(step, pageIndex === pages.length - 1)}
                    />
                </View>
            )}
            <CurrentPage
                isEditing={isEditing}
                onNext={nextPage}
                onMove={moveTo}
                currentPageName={currentPageName}
                resetToPage={resetToPage}
                policy={policy}
                policyID={policyID}
                resolvedDomain={resolvedDomain}
                firstIncompletePrerequisitePageName={firstIncompletePrerequisitePageName}
            />
        </ScreenWrapper>
    );
}

export default EnableTravelContent;
