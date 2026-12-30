import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TaxPicker from '@components/TaxPicker';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSearchBulkEditPolicyID from '@hooks/useSearchBulkEditPolicyID';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateBulkEditDraftTransaction} from '@libs/actions/IOU/BulkEdit';
import Navigation from '@libs/Navigation/Navigation';
import type {TaxRatesOption} from '@libs/TaxOptionsListUtils';
import {transformedTaxRates} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import {getBulkEditTaxCodeChange} from './SearchEditMultipleUtils';

type SearchEditMultipleTaxPageProps = {
    /** Where to return when the page opens from a flow other than Search, whose screen underneath isn't on the stack after a refresh */
    backPath?: Route;
};

function SearchEditMultipleTaxPage({backPath}: SearchEditMultipleTaxPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [draftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`);

    const policyID = useSearchBulkEditPolicyID();

    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

    const selectedTaxRate = draftTransaction?.taxCode
        ? (Object.values(transformedTaxRates(translate, policy)).find((rate) => rate.code === draftTransaction.taxCode)?.modifiedName ?? '')
        : '';

    const onSubmit = (taxes: TaxRatesOption) => {
        updateBulkEditDraftTransaction(getBulkEditTaxCodeChange(taxes.code ?? '', draftTransaction?.taxCode ?? ''));
        Navigation.goBack(backPath);
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="SearchEditMultipleTaxPage"
        >
            <HeaderWithBackButtonAndTitle
                title={policy?.taxRates?.name ?? translate('common.tax')}
                onBackButtonPress={() => Navigation.goBack(backPath)}
            />
            <View style={[styles.flex1, styles.w100]}>
                <TaxPicker
                    selectedTaxRate={selectedTaxRate}
                    policyID={policyID}
                    onSubmit={onSubmit}
                    onDismiss={() => Navigation.goBack(backPath)}
                    action={CONST.IOU.ACTION.EDIT}
                    iouType={CONST.IOU.TYPE.SUBMIT}
                    allowDeselect
                />
            </View>
        </ScreenWrapper>
    );
}

export default SearchEditMultipleTaxPage;
