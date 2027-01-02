import MenuItem from '@components/MenuItem';

import useBlockDistanceRequest from '@hooks/useBlockDistanceRequest';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {startDistanceRequest} from '@libs/actions/IOU/MoneyRequest';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {getDistanceExpenseTypeForPolicy} from '@libs/PolicyDistanceRatesUtils';
import {getPolicyIDOrDefault} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';

import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.TRACK_DISTANCE;

type TrackDistanceMenuItemProps = {
    reportID: string;
};

function TrackDistanceMenuItem({reportID}: TrackDistanceMenuItemProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Location']);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        policyID: report?.policyID,
        isDistanceRequest: true,
    });

    const trackDistance = async (menuHidden?: Promise<void>) => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a usePolicy read that never used the Search snapshot, since the FAB menu mounts outside SearchScopeProvider
        const [session, lastDistanceExpenseType, draftTransactions, policy] = await Onyx.multiGet([
            ONYXKEYS.SESSION,
            ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            `${ONYXKEYS.COLLECTION.POLICY}${getPolicyIDOrDefault(report?.policyID)}`,
        ]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        const distanceExpenseType = getDistanceExpenseTypeForPolicy(policy, lastDistanceExpenseType);
        await menuHidden;
        interceptAnonymousUser(() => {
            if (blockDistanceRequestIfNeeded()) {
                return;
            }
            // Start the flow to start tracking a distance request
            startDistanceRequest(CONST.IOU.TYPE.CREATE, reportID, draftTransactionIDs, distanceExpenseType, undefined, undefined, true);
        }, session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.TRACK_DISTANCE}
            itemId={ITEM_ID}
            testID={CONST.SENTRY_LABEL.FAB_MENU.TRACK_DISTANCE}
            onPress={trackDistance}
            shouldPassMenuHidden
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={icons.Location} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('iou.trackDistance')}</MenuItem.Title>
            </MenuItem.Content>
        </FABFocusableMenuItem>
    );
}

export default TrackDistanceMenuItem;
