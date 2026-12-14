import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {setContainsHeader} from '@libs/actions/ImportSpreadsheet';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {View} from 'react-native';

import type {ColumnRole} from './ImportColumn';

import Button from './Button';
import FixedFooter from './FixedFooter';
import ImportColumn from './ImportColumn';
import OfflineWithFeedback from './OfflineWithFeedback';
import ScrollView from './ScrollView';
import Switch from './Switch';
import Text from './Text';
import TextLink from './TextLink';

type ImportSpreadsheetColumnsProps = {
    spreadsheetColumns: string[][];
    columnNames: string[];
    columnRoles?: ColumnRole[];
    /** Omit irrelevant columns without compacting indexes used by saved mappings. Unset preserves blank columns for clearing imported fields. */
    shouldSkipColumn?: (column: string[]) => boolean;
    importFunction: () => void | Promise<void>;
    errors?: Errors | null;
    isButtonLoading?: boolean;

    /** Link to learn more about the file preparation for import */
    learnMoreLink?: string;

    shouldShowColumnHeader?: boolean;
    shouldShowDropdownMenu?: boolean;

    /**
     * Whether each column may auto-detect its role from its header. Flows that compute the whole mapping in one
     * coordinated pass (e.g. company cards) set this to false to avoid duplicate pre-selections.
     */
    shouldAutoDetectColumns?: boolean;

    customHeaderText?: string;

    /** An optional boolean indicating whether the import button should be disabled while offline. Defaults to true. */
    shouldDisableButtonWhenOffline?: boolean;
};

function ImportSpreadsheetColumns({
    spreadsheetColumns,
    columnNames,
    columnRoles,
    shouldSkipColumn,
    errors,
    importFunction,
    isButtonLoading,
    learnMoreLink,
    shouldShowColumnHeader = true,
    shouldShowDropdownMenu = true,
    shouldAutoDetectColumns = true,
    customHeaderText,
    shouldDisableButtonWhenOffline = true,
}: ImportSpreadsheetColumnsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const {containsHeader = true} = spreadsheet ?? {};

    return (
        <>
            <ScrollView>
                <View style={styles.mh5}>
                    <Text>
                        {customHeaderText ?? (
                            <>
                                {translate('spreadsheet.importDescription')}
                                <TextLink
                                    href={learnMoreLink ?? ''}
                                    sentryLabel={CONST.SENTRY_LABEL.IMPORT_SPREADSHEET.LEARN_MORE_LINK}
                                >{` ${translate('common.learnMore')}`}</TextLink>
                                .
                            </>
                        )}
                    </Text>
                    {shouldShowColumnHeader && (
                        <View style={[styles.mt7, styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter]}>
                            <Text
                                style={[styles.flex1, styles.mr2]}
                                accessible={false}
                                aria-hidden
                            >
                                {translate('spreadsheet.fileContainsHeader')}
                            </Text>
                            <Switch
                                accessibilityLabel={translate('spreadsheet.fileContainsHeader')}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.IMPORT_SPREADSHEET_FILE_CONTAINS_HEADER_SWITCH}
                                isOn={containsHeader}
                                // eslint-disable-next-line @typescript-eslint/no-misused-promises
                                onToggle={setContainsHeader}
                            />
                        </View>
                    )}
                    {spreadsheetColumns.map((column, index) => {
                        if (shouldSkipColumn?.(column)) {
                            return null;
                        }
                        return (
                            <ImportColumn
                                key={columnNames.at(index)}
                                column={column}
                                columnName={columnNames.at(index) ?? ''}
                                columnRoles={columnRoles}
                                columnIndex={index}
                                shouldShowDropdownMenu={shouldShowDropdownMenu}
                                shouldAutoDetectColumn={shouldAutoDetectColumns}
                            />
                        );
                    })}
                </View>
            </ScrollView>
            <FixedFooter addBottomSafeAreaPadding>
                <OfflineWithFeedback
                    shouldDisplayErrorAbove
                    errors={errors}
                    errorRowStyles={styles.mv2}
                >
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.IMPORT_SPREADSHEET.IMPORT_BUTTON}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={importFunction}
                        isLoading={isButtonLoading}
                        isDisabled={shouldDisableButtonWhenOffline && isOffline}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.import')}</Button.Text>
                    </Button>
                </OfflineWithFeedback>
            </FixedFooter>
        </>
    );
}

export default ImportSpreadsheetColumns;
