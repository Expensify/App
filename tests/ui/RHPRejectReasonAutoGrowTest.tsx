import {render} from '@testing-library/react-native';

import HoldReasonFormView from '@pages/iou/HoldReasonFormView';
import RejectReasonFormView from '@pages/iou/RejectReasonFormView';
import RejectExpenseReportPage from '@pages/RejectExpenseReportPage';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

import createMock from '../utils/createMock';

type FormProviderMockProps = {
    children?: React.ReactNode;
    submitFlexEnabled?: boolean;
};

type InputWrapperMockProps = {
    autoGrowHeight?: boolean;
    maxAutoGrowHeight?: number;
};

type SelectionListMockProps = {
    data?: Array<{accountID?: number}>;
};

type AutoGrowContainerMockProps = {
    children: (maxAutoGrowHeight: number) => React.ReactNode;
};

const MockView = View;
const mockAutoGrowContainer = jest.fn<void, [AutoGrowContainerMockProps]>();
const mockFormProvider = jest.fn<void, [FormProviderMockProps]>();
const mockInputWrapper = jest.fn<void, [InputWrapperMockProps]>();
const mockSelectionList = jest.fn<void, [SelectionListMockProps]>();
const mockUseOnyx = jest.fn<unknown, unknown[]>();

jest.mock('@components/AutoGrowHeightInputContainer', () => ({
    __esModule: true,
    default: (props: AutoGrowContainerMockProps) => {
        const MockReact = jest.requireActual<typeof React>('react');
        mockAutoGrowContainer(props);
        return MockReact.createElement(MockView, {testID: 'auto-grow-container'}, props.children(396));
    },
}));

jest.mock('@components/Form/FormProvider', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        default: (props: FormProviderMockProps) => {
            mockFormProvider(props);
            return MockReact.createElement(MockReact.Fragment, null, props.children);
        },
    };
});
jest.mock('@components/Form/InputWrapper', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        default: (props: InputWrapperMockProps) => {
            mockInputWrapper(props);
            return MockReact.createElement(MockView, {testID: 'input-wrapper'});
        },
    };
});
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/ScreenWrapper', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    return {__esModule: true, default: ({children}: {children?: React.ReactNode}) => MockReact.createElement(MockReact.Fragment, null, children)};
});
jest.mock('@components/SelectionList', () => (props: SelectionListMockProps) => {
    mockSelectionList(props);
    return null;
});
jest.mock('@components/SelectionList/ListItem/UserListItem', () => () => null);
jest.mock('@components/Text', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    return {__esModule: true, default: ({children}: {children?: React.ReactNode}) => MockReact.createElement(MockReact.Fragment, null, children)};
});
jest.mock('@components/TextInput', () => () => null);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: jest.fn()}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (value: string) => value}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: (...args: unknown[]) => mockUseOnyx(...args)}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({
    __esModule: true,
    default: (login?: string, selector?: (personalDetails: {accountID: number; login: string}) => unknown) => {
        if (!login) {
            return undefined;
        }
        const personalDetails = {accountID: login === 'approver@example.com' ? 3 : 2, login};
        return selector ? selector(personalDetails) : personalDetails;
    },
}));
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {}, flexGrow1: {}, overflowHidden: {}, ph5: {}, mb3: {}, mb6: {}, mhn5: {}}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/PersonalDetailsUtils', () => ({
    temporaryGetDisplayNameOrDefault: () => 'Submitter',
}));
jest.mock('@userActions/IOU/RejectMoneyRequest', () => ({rejectExpenseReport: jest.fn()}));

function mockReportData(hasPreviousApprover = false) {
    mockUseOnyx.mockImplementation((key) => {
        if (key === `${ONYXKEYS.COLLECTION.REPORT}1`) {
            return [{reportID: '1', ownerAccountID: 2}];
        }
        if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`) {
            return [hasPreviousApprover ? 3 : undefined];
        }
        if (key === ONYXKEYS.COLLECTION.PERSONAL_DETAILS) {
            return [{submitterEmail: 'submitter@example.com', lastForwardedActorEmail: hasPreviousApprover ? 'approver@example.com' : undefined}];
        }
        if (key === ONYXKEYS.NVP_INTRO_SELECTED) {
            return [false];
        }
        return [undefined];
    });
}

function expectMeasuredHeightPropagation() {
    expect(mockAutoGrowContainer).toHaveBeenCalled();
    expect(mockInputWrapper.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({maxAutoGrowHeight: 396}));
}

function getReportPageProps(): React.ComponentProps<typeof RejectExpenseReportPage> {
    return createMock<React.ComponentProps<typeof RejectExpenseReportPage>>({route: {params: {reportID: '1'}}});
}

describe('RHP rejection reason inputs', () => {
    beforeEach(() => {
        mockAutoGrowContainer.mockClear();
        mockFormProvider.mockClear();
        mockInputWrapper.mockClear();
        mockSelectionList.mockClear();
        mockUseOnyx.mockReset();
    });

    it('gives hold reasons the available editor height while reserving the submit action', () => {
        // Given the hold reason form, whose single reason input should fill the panel.
        // When it renders inside the measuring container.
        render(
            <HoldReasonFormView
                backTo=""
                onSubmit={jest.fn()}
                validate={jest.fn(() => ({}))}
            />,
        );

        // Then the submit button stays at its own size and the input grows up to the measured height.
        expect(mockFormProvider.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({submitFlexEnabled: false}));
        expect(mockInputWrapper.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowHeight: true}));
        expectMeasuredHeightPropagation();
    });

    it('preserves a custom rejection label while passing the measured height to the input', () => {
        // Given a caller that supplies its own reason label.
        const label = 'Reason (optional)';

        // When it renders inside the measuring container.
        render(
            <RejectReasonFormView
                label={label}
                onSubmit={jest.fn()}
                validate={jest.fn(() => ({}))}
            />,
        );

        // Then the growing input uses the same label for display and accessibility.
        expect(mockFormProvider.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({submitFlexEnabled: false}));
        expect(mockInputWrapper.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowHeight: true, label, accessibilityLabel: label}));
        expectMeasuredHeightPropagation();
    });

    it('passes the measured available height to the report rejection input', () => {
        // Given a report with no previous approver, so the reason input is the only field.
        mockReportData();

        // When the report rejection page renders.
        render(<RejectExpenseReportPage {...getReportPageProps()} />);

        // Then the submit button stays at its own size and the input grows up to the measured height.
        expect(mockFormProvider.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({submitFlexEnabled: false}));
        expect(mockInputWrapper.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowHeight: true}));
        expectMeasuredHeightPropagation();
    });

    it('keeps the optional previous-approver selector selectable while the report input gets the measured height', () => {
        // Given a report forwarded by an approver distinct from its owner and the current user.
        mockReportData(true);

        // When the rejection form renders using the current personal-details hooks.
        render(<RejectExpenseReportPage {...getReportPageProps()} />);

        // Then the input receives the available height and the previous approver remains selectable.
        expect(mockInputWrapper.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({autoGrowHeight: true}));
        expectMeasuredHeightPropagation();
        expect(mockSelectionList).toHaveBeenCalledWith(expect.objectContaining({data: expect.arrayContaining([expect.objectContaining({accountID: 3})])}));
    });
});
