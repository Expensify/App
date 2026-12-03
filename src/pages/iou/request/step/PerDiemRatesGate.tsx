/**
 * Holds back per diem content until the workspace's rates are loaded, fetching them when they are missing. Shows a
 * loader while they load, the offline view when they can't be fetched, and an empty state when the workspace has none.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import WorkspaceEmptyStateSection from '@components/WorkspaceEmptyStateSection';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {fetchPerDiemRates} from '@libs/actions/Policy/PerDiem';
import Navigation from '@libs/Navigation/Navigation';
import {hasAvailablePerDiemRates} from '@libs/PolicyPerDiemUtils';
import {getPerDiemCustomUnit, isPolicyAdmin} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ReactNode} from 'react';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type PerDiemRatesGateProps = {
    /** Workspace whose per diem rates the content needs */
    policyID: string | undefined;

    /** Where an admin comes back to after adding rates from the empty state. Defaults to the current page. */
    backToRoute?: Route;

    /** An action to show below the empty state, alongside any workspace admin action. */
    emptyStateAction?: ReactNode;

    /** Rendered once the workspace has per diem rates */
    children: ReactNode;
};

function PerDiemRatesGate({policyID, backToRoute, emptyStateAction, children}: PerDiemRatesGateProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const illustrations = useMemoizedLazyIllustrations(['EmptyStateExpenses']);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const customUnit = getPerDiemCustomUnit(policy);
    const hasLoadedRates = !!customUnit?.rates;
    const hasRates = !isEmptyObject(customUnit?.rates);
    const hasAvailableRates = hasAvailablePerDiemRates(customUnit?.rates);

    const isLoading = !isOffline && !hasLoadedRates;
    const shouldShowEmptyState = !hasAvailableRates && !isOffline && !isLoading;
    const shouldShowOfflineView = !hasAvailableRates && isOffline;

    // Enabling per diem writes an empty rates object optimistically, so an empty one doesn't prove the workspace has no
    // rates. Ask the server once in that case too, while the empty state stays on screen.
    useEffect(() => {
        if (!policyID || hasRates || isOffline) {
            return;
        }
        fetchPerDiemRates(policyID);
    }, [hasRates, isOffline, policyID]);

    if (isLoading) {
        return (
            <ActivityIndicator
                size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                style={[styles.flex1]}
            />
        );
    }

    if (shouldShowOfflineView) {
        return <FullPageOfflineBlockingView>{null}</FullPageOfflineBlockingView>;
    }

    if (shouldShowEmptyState) {
        const isAdmin = isPolicyAdmin(policy);
        return (
            <View style={[styles.flex1]}>
                <WorkspaceEmptyStateSection
                    shouldStyleAsCard={false}
                    icon={illustrations.EmptyStateExpenses}
                    title={translate('workspace.perDiem.requestEmptyList.title')}
                    subtitle={isAdmin ? translate('workspace.perDiem.requestEmptyList.adminSubtitle') : translate('workspace.perDiem.requestEmptyList.subtitle', policy?.name)}
                    containerStyle={[styles.flex1, styles.justifyContentCenter, styles.alignSelfCenter]}
                />
                {(isAdmin || !!emptyStateAction) && (
                    <FixedFooter style={[styles.mtAuto, styles.pt5, styles.gap3]}>
                        {isAdmin && (
                            <Button
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                size={CONST.BUTTON_SIZE.LARGE}
                                style={[styles.w100]}
                                onPress={() => {
                                    if (!policy?.id) {
                                        return;
                                    }
                                    const workspacePerDiemRoute = ROUTES.WORKSPACE_PER_DIEM.getRoute(policy.id, backToRoute ?? Navigation.getActiveRoute());
                                    requestAnimationFrame(() => {
                                        Navigation.navigate(workspacePerDiemRoute);
                                    });
                                }}
                                sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_PER_DIEM_RATES_BUTTON}
                            >
                                <Button.KeyboardShortcut />
                                <Button.Text>{translate('workspace.perDiem.editPerDiemRates')}</Button.Text>
                            </Button>
                        )}
                        {emptyStateAction}
                    </FixedFooter>
                )}
            </View>
        );
    }

    return children;
}

export default PerDiemRatesGate;
