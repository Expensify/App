import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {updateLegalName} from '@libs/actions/PersonalDetails';
import type * as PersonalDetailsActions from '@libs/actions/PersonalDetails';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import LegalNameStep from '@pages/Travel/EnableTravel/subPages/LegalNameStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockFormatPhoneNumber = jest.fn((phoneNumber: string) => `formatted:${phoneNumber}`);
const mockOnNext = jest.fn();
const mockCurrentUserPersonalDetails = {
    accountID: 1,
    email: '+15555550100@expensify.sms',
    firstName: '',
    lastName: '',
};

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => mockCurrentUserPersonalDetails);

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    formatPhoneNumber: mockFormatPhoneNumber,
}));

jest.mock('@libs/actions/PersonalDetails', () => ({
    ...jest.requireActual<typeof PersonalDetailsActions>('@libs/actions/PersonalDetails'),
    updateLegalName: jest.fn(),
}));

const mockUpdateLegalName = jest.mocked(updateLegalName);

const Stack = createPlatformStackNavigator();

function LegalNameStepScreen() {
    return (
        <LegalNameStep
            isEditing={false}
            onNext={mockOnNext}
            onMove={jest.fn()}
            policy={undefined}
            policyID="policy-1"
            resolvedDomain="example.com"
        />
    );
}

function renderStep() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider]}>
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen
                        name="LegalNameStepScreen"
                        component={LegalNameStepScreen}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
}

describe('LegalNameStep', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('submits trimmed legal names with the localized phone-number formatter and advances', async () => {
        renderStep();
        await waitForBatchedUpdatesWithAct();

        fireEvent.changeText(screen.getByLabelText('privatePersonalDetails.legalFirstName'), '  Jane  ');
        fireEvent.changeText(screen.getByLabelText('privatePersonalDetails.legalLastName'), '  Doe  ');
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText('common.next'));
        await waitForBatchedUpdatesWithAct();

        await waitFor(() => {
            expect(mockUpdateLegalName).toHaveBeenCalledWith('Jane', 'Doe', mockFormatPhoneNumber, mockCurrentUserPersonalDetails, false);
        });
        expect(mockOnNext).toHaveBeenCalledTimes(1);
    });

    it('masks the legal name inputs in FullStory', async () => {
        // Given the travel legal name step, which sits on an unmasked screen
        // When it renders
        renderStep();
        await waitForBatchedUpdatesWithAct();

        // Then both inputs are masked, since a legal name is personal data and their autofill hints don't mask them on their own
        expect(screen.getByLabelText('privatePersonalDetails.legalFirstName').props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(screen.getByLabelText('privatePersonalDetails.legalLastName').props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);

        // And the step's heading stays readable, since only the fields are masked
        let element: ReturnType<typeof screen.getByText> | null = screen.getByText('privatePersonalDetails.enterLegalName');
        let headingFSClass: unknown;
        while (element && !headingFSClass) {
            headingFSClass = (element.props as {fsClass?: string}).fsClass;
            element = element.parent;
        }
        expect(headingFSClass).not.toBe(CONST.FULLSTORY.CLASS.MASK);
    });
});
