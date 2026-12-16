import StatusBadge from '@components/StatusBadge';

import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getReportStatusColorStyle, getReportStatusTooltipTranslation, getReportStatusTranslation, getStatusBadgeBackgroundColor} from '@libs/ReportUtils';
import {COPYABLE_TEXT_DATA_SET} from '@libs/SelectionScraper';
import {isDeletedTransaction} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import type {PersonalDetails, Report} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';

// NOTE: This component has a static twin in SearchStaticList
// (src/components/Search/SearchStaticList.tsx) used for fast perceived
// performance. If you change the UI here, verify the static version still
// looks visually identical.
import React from 'react';
import {View} from 'react-native';

import type {ExpenseReportListItemType} from './types';

import UserInfoCellsWithArrow from './UserInfoCellsWithArrow';

type UserInfoAndActionButtonRowProps = {
    /** The people can be partial details, as on the merge-reports rows where an owner or manager may not be loaded */
    item: Pick<ExpenseReportListItemType, 'formattedFrom'> & {from: Partial<PersonalDetails>; to: Partial<PersonalDetails>} & Partial<Pick<Report, 'reportID'>>;
    shouldShowUserInfo: boolean;
    containerStyles?: StyleProp<ViewStyle>;
    stateNum: ExpenseReportListItemType['stateNum'] | undefined;
    statusNum: ExpenseReportListItemType['statusNum'] | undefined;
    isSelected?: boolean;
    shouldAllowStatusTextSelection?: boolean;
};

function UserInfoAndActionButtonRow({item, shouldShowUserInfo, containerStyles, stateNum, statusNum, isSelected, shouldAllowStatusTextSelection = false}: UserInfoAndActionButtonRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const isDeleted = isDeletedTransaction(item);
    const statusText = getReportStatusTranslation({stateNum, statusNum, translate, isDeleted});
    const reportStatusColorStyle = getReportStatusColorStyle(theme, stateNum, statusNum, isDeleted);
    const badgeBackgroundColor = getStatusBadgeBackgroundColor(theme, stateNum, statusNum, isDeleted, isSelected);
    const tooltipText = getReportStatusTooltipTranslation({stateNum, statusNum, translate, isDeleted});
    const participantFromDisplayName = item.formattedFrom ?? item?.from?.displayName ?? '';
    return (
        <View style={[styles.pt0, styles.flexRow, styles.alignItemsCenter, shouldShowUserInfo ? styles.justifyContentBetween : styles.justifyContentEnd, styles.gap2, containerStyles]}>
            {shouldShowUserInfo && (
                <UserInfoCellsWithArrow
                    shouldShowToRecipient={false}
                    participantFrom={item?.from}
                    participantFromDisplayName={participantFromDisplayName}
                    participantToDisplayName=""
                    participantTo={item?.to}
                    avatarSize={CONST.AVATAR_SIZE.XXX_SMALL}
                    style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}
                    infoCellsTextStyle={styles.mutedNormalTextLabel}
                    infoCellsAvatarStyle={styles.pr1half}
                    fromRecipientStyle={styles.mw100}
                    shouldUseArrowIcon={false}
                />
            )}
            {!!statusText && !!reportStatusColorStyle && (
                <View
                    style={shouldAllowStatusTextSelection ? styles.userSelectText : styles.userSelectNone}
                    dataSet={shouldAllowStatusTextSelection ? COPYABLE_TEXT_DATA_SET : {[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                >
                    <StatusBadge
                        text={statusText}
                        backgroundColor={badgeBackgroundColor}
                        textColor={reportStatusColorStyle.textColor}
                        tooltipText={tooltipText}
                    />
                </View>
            )}
        </View>
    );
}

export default UserInfoAndActionButtonRow;
