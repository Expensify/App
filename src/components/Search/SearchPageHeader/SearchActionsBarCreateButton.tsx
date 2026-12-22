import Button from '@components/Button';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PopoverMenu from '@components/PopoverMenu';

import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import useCreateReport from '@hooks/useCreateReport';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useThemeStyles from '@hooks/useThemeStyles';

import {startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {createNewReport} from '@libs/actions/Report';
import getIconForAction from '@libs/getIconForAction';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import {generateReportID} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {ComponentRef} from 'react';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import React, {useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

function SearchActionsBarCreateButton() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Plus', 'Location', 'Document', 'Receipt', 'Coins', 'Cash', 'Transfer', 'MoneyCircle', 'InvoiceGeneric']);
    const billReceiverEmail = useBillReceiverEmail();

    const createButtonRef = useRef<ComponentRef<typeof View>>(null);
    const [isCreateMenuActive, setIsCreateMenuActive] = useState(false);
    const [createMenuPosition, setCreateMenuPosition] = useState<{horizontal: number; vertical: number}>({horizontal: 0, vertical: 0});
    const {calculatePopoverPosition} = usePopoverPosition();

    const {isBetaEnabled} = usePermissions();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    // A new report has no expenses yet, so it can't have violations.
    const hasViolations = false;

    const handleCreateWorkspaceReport = (
        policy: OnyxEntry<OnyxTypes.Policy>,
        isTrackIntentUser: boolean,
        rules: OnyxCollection<OnyxTypes.Rule>,
        shouldDismissEmptyReportsConfirmation?: boolean,
    ) => {
        if (!policy?.id) {
            return;
        }

        const {reportID: createdReportID} = createNewReport({
            ownerPersonalDetails: currentUserPersonalDetails,
            hasViolations,
            isASAPSubmitBetaEnabled,
            policy,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            shouldDismissEmptyReportsConfirmation,
        });
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            Navigation.navigate(
                isSearchTopmostFullScreenRoute()
                    ? ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: createdReportID, backTo: Navigation.getActiveRoute()})
                    : ROUTES.REPORT_WITH_ID.getRoute(createdReportID, undefined, undefined, Navigation.getActiveRoute()),
            );
        });
    };

    const createReport = useCreateReport({
        onCreateReport: handleCreateWorkspaceReport,
    });

    const hideCreateMenu = () => setIsCreateMenuActive(false);
    const showCreateMenu = () => {
        if (!createButtonRef.current) {
            return;
        }
        calculatePopoverPosition(createButtonRef, {
            horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
            vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
        }).then((position) => {
            setCreateMenuPosition(position);
            setIsCreateMenuActive(true);
        });
    };

    const startExpense = async () => {
        const [session, draftTransactions] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        interceptAnonymousUser(() => {
            startMoneyRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs);
        }, session);
    };

    const startDistance = async () => {
        const [session, draftTransactions] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        interceptAnonymousUser(() => {
            startDistanceRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs);
        }, session);
    };

    const startBill = async () => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        interceptAnonymousUser(() => Navigation.navigate(ROUTES.CREATE_BILL), session);
    };

    const createMenuItems: PopoverMenuItem[] = [
        {
            icon: getIconForAction(CONST.IOU.TYPE.CREATE, expensifyIcons),
            text: translate('iou.createExpense'),
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.CREATE_MENU.CREATE_EXPENSE,
            onSelected: startExpense,
        },
        {
            icon: expensifyIcons.Location,
            text: translate('iou.trackDistance'),
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.CREATE_MENU.TRACK_DISTANCE,
            onSelected: startDistance,
        },
        {
            icon: expensifyIcons.Document,
            text: translate('report.newReport.createReport'),
            sentryLabel: CONST.SENTRY_LABEL.SEARCH.CREATE_MENU.CREATE_REPORT,
            onSelected: createReport,
        },
        ...(billReceiverEmail
            ? [
                  {
                      icon: expensifyIcons.InvoiceGeneric,
                      text: translate('billPay.createBill'),
                      sentryLabel: CONST.SENTRY_LABEL.SEARCH.CREATE_MENU.CREATE_BILL,
                      onSelected: startBill,
                  },
              ]
            : []),
    ];

    return (
        <View style={[styles.searchActionsBarCreateButton]}>
            <PopoverMenu
                onClose={hideCreateMenu}
                isVisible={isCreateMenuActive}
                menuItems={createMenuItems}
                onItemSelected={hideCreateMenu}
                anchorRef={createButtonRef}
                anchorPosition={createMenuPosition}
                anchorAlignment={{
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
                }}
                enableEdgeToEdgeBottomSafeAreaPadding
            />
            <Button
                ref={createButtonRef}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={showCreateMenu}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.CREATE_BUTTON}
            >
                <Button.Icon src={expensifyIcons.Plus} />
                <Button.Text>{translate('common.create')}</Button.Text>
            </Button>
        </View>
    );
}

SearchActionsBarCreateButton.displayName = 'SearchActionsBarCreateButton';

export default SearchActionsBarCreateButton;
