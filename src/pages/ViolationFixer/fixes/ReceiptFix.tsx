import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import attachViolationFixerReceipt from '@pages/ViolationFixer/attachViolationFixerReceipt';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type ViolationFixProps from './types';

import useViolationMessages from './useViolationMessages';
import ViolationMessageList from './ViolationMessageList';

/**
 * The missing-receipt row on a violation fixer card. Attaching opens the expense's receipt step, which saves the
 * receipt right away rather than waiting for Next.
 */
function ReceiptFix({fix, data}: ViolationFixProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const messages = useViolationMessages(fix.violations, data);

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.mh4, styles.mv2, styles.gap3]}>
            <ViolationMessageList
                messages={messages}
                style={[styles.flex1, styles.mt0, styles.mb0]}
            />
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={() => attachViolationFixerReceipt(data)}
                isDisabled={!data.transaction}
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.ATTACH_RECEIPT}
            >
                <Button.Icon src={icons.Plus} />
                <Button.Text>{translate('violationFixer.attachReceipt')}</Button.Text>
            </Button>
        </View>
    );
}

export default ReceiptFix;
