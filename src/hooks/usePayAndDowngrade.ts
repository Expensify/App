import {close} from '@libs/actions/Modal';
import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';

import {useEffect, useLayoutEffect, useRef} from 'react';

import useOnyx from './useOnyx';
import useScreenBoundDynamicRoute from './useScreenBoundDynamicRoute';

/**
 * Waits for CalculateBillNewDot, then runs `continueAction` when there's no final bill, or opens the screen that collects it:
 * `payRoute` when given, otherwise the workspace Pay & downgrade screen.
 */
function usePayAndDowngrade(continueAction: () => void, payRoute?: Route) {
    const [isLoadingBill] = useOnyx(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE);
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const [shouldBillWhenDowngrading] = useOnyx(ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING);
    const isDeletingPaidWorkspaceRef = useRef(false);

    const setIsDeletingPaidWorkspace = (value: boolean) => {
        isDeletingPaidWorkspaceRef.current = value;
    };

    // Store continueAction in a ref to avoid stale closures in the useEffect below.
    // This ensures we always call the latest version of continueAction when the effect runs,
    // without needing to include it in the dependency array (which would cause unnecessary re-runs
    // or require callers to memoize their callback).
    const continueActionRef = useRef(continueAction);
    useLayoutEffect(() => {
        continueActionRef.current = continueAction;
    });

    useEffect(() => {
        if (!isDeletingPaidWorkspaceRef.current || isLoadingBill) {
            return;
        }

        if (!shouldBillWhenDowngrading) {
            close(continueActionRef.current);
        } else {
            Navigation.navigate(payRoute ?? buildDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_PAY_AND_DOWNGRADE.path));
        }

        isDeletingPaidWorkspaceRef.current = false;
    }, [isLoadingBill, shouldBillWhenDowngrading, buildDynamicRoute, payRoute]);

    return {setIsDeletingPaidWorkspace, isLoadingBill};
}

export default usePayAndDowngrade;
