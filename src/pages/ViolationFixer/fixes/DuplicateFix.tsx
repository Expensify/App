import Button from '@components/Button';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import navigateWithViolationFixerThread from '@pages/ViolationFixer/navigateWithViolationFixerThread';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import DuplicateTransactionRow from './DuplicateTransactionRow';
import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/**
 * The duplicate row on a violation fixer card: the matching expenses as nested cards, then the two ways to resolve them.
 * "Keep all" waits in the draft until Next. "Keep this one" opens the duplicate review, where the user picks the values
 * to keep from each expense.
 */
function DuplicateFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const messages = useViolationMessages(fix.violations, data);
    const isKeepAllSelected = !!draft.shouldKeepAllDuplicates;

    const reviewDuplicates = () =>
        navigateWithViolationFixerThread(data.ensureThread, (threadReportID) => createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(threadReportID)));

    return (
        <View>
            <ViolationMessageList messages={messages} />
            <View style={[styles.mh4, styles.mb4, styles.gap3]}>
                {(fix.duplicateTransactionIDs ?? []).map((transactionID) => (
                    <DuplicateTransactionRow
                        key={transactionID}
                        transactionID={transactionID}
                    />
                ))}
                <View style={[styles.flexRow, styles.gap2]}>
                    <Button
                        size={CONST.BUTTON_SIZE.SMALL}
                        style={styles.flex1}
                        variant={isKeepAllSelected ? CONST.BUTTON_VARIANT.SUCCESS : undefined}
                        onPress={() => onDraftChange({shouldKeepAllDuplicates: !isKeepAllSelected})}
                        accessibilityState={{selected: isKeepAllSelected}}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.KEEP_ALL_DUPLICATES}
                    >
                        <Button.Text>{translate('iou.keepAll')}</Button.Text>
                    </Button>
                    <Button
                        size={CONST.BUTTON_SIZE.SMALL}
                        style={styles.flex1}
                        onPress={reviewDuplicates}
                        sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.KEEP_THIS_DUPLICATE}
                    >
                        <Button.Text>{translate('violationFixer.keepThisOne')}</Button.Text>
                    </Button>
                </View>
            </View>
        </View>
    );
}

export default DuplicateFix;
