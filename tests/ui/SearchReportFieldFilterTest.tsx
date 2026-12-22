import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ReportFieldBase from '@components/Search/FilterComponents/ReportField';
import type {ReportFieldHandle} from '@components/Search/FilterComponents/ReportField';
import Text from '@components/Text';

import {navigationRef} from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PolicyReportField} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React, {useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 1;
const FOOTER_TEXT = 'Apply report field';

const TEXT_REPORT_FIELD: PolicyReportField = {
    name: 'Project',
    defaultValue: '',
    fieldID: 'field_project',
    orderWeight: 0,
    type: CONST.REPORT_FIELD_TYPES.TEXT,
    deletable: true,
    values: [],
    keys: [],
    externalIDs: [],
    disabledOptions: [],
    isTax: false,
};

const FORMULA_REPORT_FIELD: PolicyReportField = {
    name: 'Formula Total',
    defaultValue: '',
    fieldID: 'field_formula',
    orderWeight: 1,
    type: CONST.REPORT_FIELD_TYPES.FORMULA,
    deletable: true,
    values: [],
    keys: [],
    externalIDs: [],
    disabledOptions: [],
    isTax: false,
};

const Stack = createStackNavigator();

function handleError() {}

function ReportFieldFilterHarness() {
    const [selectedField, setSelectedField] = useState<PolicyReportField | null>(FORMULA_REPORT_FIELD);
    const reportFieldRef = useRef<ReportFieldHandle>(null);

    return (
        <ReportFieldBase
            ref={reportFieldRef}
            values={undefined}
            selectedField={selectedField}
            hasFeed={false}
            footer={<Text>{FOOTER_TEXT}</Text>}
            onFieldSelected={setSelectedField}
            onError={handleError}
        />
    );
}

function renderReportFieldFilter() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator screenOptions={{headerShown: false}}>
                        <Stack.Screen
                            name={SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP}
                            component={ReportFieldFilterHarness}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('ReportFieldBase', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('renders no editor for an unsupported report field type and lets Back return to the filter list', async () => {
        // Given a policy with a supported text field and an unsupported formula field in Onyx
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {email: 'user@example.com', accountID: 1},
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`]: {
                    ...createRandomPolicy(POLICY_ID),
                    fieldList: {
                        [TEXT_REPORT_FIELD.fieldID]: TEXT_REPORT_FIELD,
                        [FORMULA_REPORT_FIELD.fieldID]: FORMULA_REPORT_FIELD,
                    },
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When ReportFieldBase opens directly on the unsupported formula field
        renderReportFieldFilter();
        await waitForBatchedUpdatesWithAct();

        // Then no field editor or footer renders, while the header and Back button stay available
        expect(screen.getByText(FORMULA_REPORT_FIELD.name)).toBeOnTheScreen();
        expect(screen.getByLabelText(translateLocal('common.back'))).toBeOnTheScreen();
        expect(screen.queryByText(FOOTER_TEXT)).not.toBeOnTheScreen();
        expect(screen.queryByPlaceholderText(FORMULA_REPORT_FIELD.name)).not.toBeOnTheScreen();

        // When the user presses Back
        fireEvent.press(screen.getByLabelText(translateLocal('common.back')));
        await waitForBatchedUpdatesWithAct();

        // Then the report field filter list is shown with the policy's supported field
        expect(screen.getByText(TEXT_REPORT_FIELD.name)).toBeOnTheScreen();
        expect(screen.queryByText(FORMULA_REPORT_FIELD.name)).not.toBeOnTheScreen();
        expect(screen.queryByLabelText(translateLocal('common.back'))).not.toBeOnTheScreen();
    });
});
