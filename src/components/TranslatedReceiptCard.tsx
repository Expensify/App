import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {TranslatedReceiptRow} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

import ScrollView from './ScrollView';
import Text from './Text';

type TranslatedReceiptCardProps = {
    /** Every line of the translated receipt, in the order it is printed */
    rows: TranslatedReceiptRow[];

    /** Lines shown under the receipt rows, inside the card */
    children?: ReactNode;
};

type TranslatedReceiptCurrencyProps = {
    /** ISO code of the currency printed on the receipt */
    currency: string;
};

type TranslatedReceiptRowContentProps = {
    /** Line to draw */
    row: TranslatedReceiptRow;

    /** Whether to leave space between this row and the one above it */
    hasTopGap: boolean;
};

function TranslatedReceiptRowContent({row, hasTopGap}: TranslatedReceiptRowContentProps) {
    const styles = useThemeStyles();

    if (row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.DIVIDER) {
        return <View style={[styles.sectionDividerLine, styles.mv5]} />;
    }

    if (row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.HEADING || row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TEXT) {
        const isHeading = row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.HEADING;
        return (
            <Text
                variant={isHeading ? 'pageHeader' : 'label'}
                style={[!isHeading && styles.textSupporting, hasTopGap && styles.mt2, !row.isOriginal && row.align === CONST.RECEIPT.TRANSLATION_ROW_ALIGN.CENTER && styles.textAlignCenter]}
            >
                {row.text}
            </Text>
        );
    }

    const isTotal = row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TOTAL;
    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.gap3, hasTopGap && styles.mt2]}>
            <View style={styles.flexShrink1}>
                <Text variant={isTotal ? 'textStrong' : 'text'}>{row.left}</Text>
                {!!row.detail && (
                    <Text
                        variant="label"
                        style={[styles.textSupporting, styles.mt1]}
                    >
                        {row.detail}
                    </Text>
                )}
            </View>
            <Text
                variant={isTotal ? 'textStrong' : 'text'}
                style={[styles.flexShrink1, styles.mw50, styles.textAlignRight]}
            >
                {row.right}
            </Text>
        </View>
    );
}

function TranslatedReceiptCurrency({currency}: TranslatedReceiptCurrencyProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <Text
            variant="label"
            style={[styles.textSupporting, styles.textAlignCenter, styles.mt2]}
        >
            {translate('receipt.translationCurrency', {currency})}
        </Text>
    );
}

function TranslatedReceiptCard({rows, children}: TranslatedReceiptCardProps) {
    const styles = useThemeStyles();

    return (
        <ScrollView
            style={styles.w100}
            contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter, styles.alignItemsCenter, styles.ph5]}
        >
            <View style={[styles.translatedReceiptCard, styles.highlightBG, styles.p10]}>
                {rows.map((row, index) => {
                    const previousRow = index > 0 ? rows.at(index - 1) : undefined;

                    // Text rows that follow each other read as one block, like the address lines under the store name
                    const isTextBlockLine = row.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TEXT && previousRow?.type === CONST.RECEIPT.TRANSLATION_ROW_TYPE.TEXT;

                    return (
                        <TranslatedReceiptRowContent
                            // The rows have no ID and never reorder, so their position is a stable key
                            // eslint-disable-next-line react/no-array-index-key
                            key={index}
                            row={row}
                            hasTopGap={!!previousRow && previousRow.type !== CONST.RECEIPT.TRANSLATION_ROW_TYPE.DIVIDER && !isTextBlockLine}
                        />
                    );
                })}
                {children}
            </View>
        </ScrollView>
    );
}

export default TranslatedReceiptCard;
export {TranslatedReceiptCurrency};
