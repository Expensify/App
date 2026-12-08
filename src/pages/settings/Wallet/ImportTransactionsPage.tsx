import Button from '@components/Button';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {closeImportPage, setImportTransactionCardName, setImportTransactionSettings} from '@libs/actions/ImportSpreadsheet';
import {getExistingCardImportSettings} from '@libs/actions/ImportTransactions';
import {isPersonalCard} from '@libs/CardUtils';
import getNextCardUploadName from '@libs/getNextCardUploadName';
import Navigation from '@libs/Navigation/Navigation';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {useNavigation} from '@react-navigation/native';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

function ImportTransactionsPage() {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [importedSpreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [cards] = useOnyx(ONYXKEYS.CARD_LIST);
    const [customNames] = useOnyx(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES);
    const [savedLayouts] = useOnyx(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST);
    const hasInitializedName = useRef(false);
    const navigation = useNavigation();

    useEffect(() => {
        if (hasInitializedName.current) {
            return;
        }
        hasInitializedName.current = true;
        // Preserve both custom names and intentionally cleared names when returning from the editor.
        if (importedSpreadsheet?.importTransactionSettings?.cardDisplayName !== undefined) {
            return;
        }
        const personalCardIDs = new Set<string>();
        const existingNames = Object.values(cards ?? {}).flatMap((card) => {
            if (!card || card.cardName === CONST.COMPANY_CARDS.CARD_NAME.CASH || !isPersonalCard(card)) {
                return [];
            }
            personalCardIDs.add(String(card.cardID));
            return [getExistingCardImportSettings(card, savedLayouts?.[card.cardID], customNames?.[card.cardID]).cardDisplayName];
        });
        existingNames.push(
            ...Object.entries(savedLayouts ?? {})
                .filter(([cardID]) => !personalCardIDs.has(cardID))
                .map(([, layout]) => layout.name),
        );
        setImportTransactionCardName(getNextCardUploadName(CONST.PERSONAL_CARDS.DEFAULT_UPLOAD_NAME_PREFIX, existingNames));
    }, [importedSpreadsheet?.importTransactionSettings?.cardDisplayName, cards, customNames, savedLayouts]);

    useEffect(() => {
        // The root stays in the stack while editing settings or uploading; only leaving the entire flow resets its draft.
        return navigation.addListener('beforeRemove', () => {
            closeImportPage();
        });
    }, [navigation]);

    const cardDisplayName = importedSpreadsheet?.importTransactionSettings?.cardDisplayName ?? '';
    const currency = importedSpreadsheet?.importTransactionSettings?.currency ?? 'USD';
    const [isReimbursable, setIsReimbursable] = useState(importedSpreadsheet?.importTransactionSettings?.isReimbursable ?? true);
    const [flipAmountSign, setFlipAmountSign] = useState(importedSpreadsheet?.importTransactionSettings?.flipAmountSign ?? false);
    const [shouldShowError, setShouldShowError] = useState(false);

    const navigateToCardNameSelection = () => {
        Navigation.navigate(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_CARD_NAME);
    };

    const navigateToCurrencySelection = () => {
        Navigation.navigate(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_CURRENCY);
    };

    const handleNext = () => {
        if (!cardDisplayName) {
            setShouldShowError(true);
            return;
        }
        // Store import settings in Onyx so they're available when importing
        setImportTransactionSettings(cardDisplayName, currency, isReimbursable, flipAmountSign);
        // No cardID = creating a new card
        Navigation.navigate(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_SPREADSHEET.getRoute());
    };

    const shouldShowCardDisplayNameError = shouldShowError && !cardDisplayName;

    return (
        <ScreenWrapper testID="ImportTransactionsPage">
            <HeaderWithBackButtonAndTitle title={translate('workspace.companyCards.importTransactions.title')} />
            <ScrollView contentContainerStyle={[styles.flexGrow1, styles.justifyContentBetween]}>
                <View>
                    <Text style={[styles.textNormal, styles.mh5, styles.mb5]}>{translate('workspace.companyCards.importTransactions.description')}</Text>
                    <MenuItem.Root
                        onPress={callIfAuthenticated(navigateToCardNameSelection, session)}
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS_CARD_NAME}
                    >
                        <MenuItemField.Row
                            name={translate('workspace.companyCards.importTransactions.cardDisplayName')}
                            value={cardDisplayName || undefined}
                        >
                            {shouldShowCardDisplayNameError && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                            {!cardDisplayName && !shouldShowCardDisplayNameError && <MenuItem.RightLabel>{translate('common.required')}</MenuItem.RightLabel>}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        {shouldShowCardDisplayNameError && (
                            <MenuItem.HelpText
                                isError
                                message={translate('common.error.fieldRequired')}
                            />
                        )}
                    </MenuItem.Root>
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS_CURRENCY}
                        value={currency}
                        name={translate('workspace.companyCards.importTransactions.currency')}
                        onPress={navigateToCurrencySelection}
                    />
                    <View style={[styles.mv3, styles.mh5]}>
                        <ToggleSettingOptionRow
                            title={translate('workspace.companyCards.importTransactions.transactionsAreReimbursable')}
                            switchAccessibilityLabel={translate('workspace.companyCards.importTransactions.transactionsAreReimbursable')}
                            switchSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS_REIMBURSABLE_SWITCH}
                            onToggle={setIsReimbursable}
                            isActive={isReimbursable}
                        />
                    </View>
                    <View style={[styles.mv3, styles.mh5]}>
                        <ToggleSettingOptionRow
                            title={translate('workspace.companyCards.importTransactions.flipAmountSign')}
                            switchAccessibilityLabel={translate('workspace.companyCards.importTransactions.flipAmountSign')}
                            switchSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS_FLIP_AMOUNT_SIGN_SWITCH}
                            onToggle={setFlipAmountSign}
                            isActive={flipAmountSign}
                        />
                    </View>
                </View>
                <View style={[styles.mh5, styles.mb5]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.IMPORT_TRANSACTIONS_NEXT}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={handleNext}
                    >
                        <Button.Text>{translate('common.next')}</Button.Text>
                    </Button>
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ImportTransactionsPage;
