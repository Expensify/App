import {fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import {updateReportName} from '@libs/actions/Report';
import {hasCircularReferences} from '@libs/Formula';

import ReportDetailsTitleInput from '@pages/DynamicReportDetailsPage/ReportDetailsTitleInput';

import React from 'react';

jest.mock('@libs/actions/Report', () => ({updateReportName: jest.fn()}));
jest.mock('@libs/Formula', () => ({hasCircularReferences: jest.fn(() => false)}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useNavigation: () => ({setParams: jest.fn()}),
    useRoute: () => ({params: {reportID: '1'}}),
    useIsFocused: () => true,
}));

function renderInput() {
    render(
        <LocaleContextProvider>
            <ReportDetailsTitleInput
                report={{reportID: '1', reportName: 'Original'}}
                reportName="Original"
                fieldName="Title"
            />
        </LocaleContextProvider>,
    );
    return screen.getByDisplayValue('Original');
}

describe('ReportDetailsTitleInput', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(hasCircularReferences).mockReturnValue(false);
    });

    it('normalizes line breaks and saves a changed title on blur', () => {
        // Given an editable title
        const input = renderInput();

        // When the user changes the title and leaves the field
        fireEvent.changeText(input, 'New\ntitle');
        fireEvent(input, 'blur');

        // Then validation and the rename action receive the same normalized text
        expect(hasCircularReferences).toHaveBeenCalledWith('New title', 'Title', undefined);
        expect(updateReportName).toHaveBeenCalledTimes(1);
        expect(updateReportName).toHaveBeenCalledWith('1', 'New title', 'Original', true);
    });

    it('leaves saving to blur when Enter submits the input', () => {
        // Given a changed title
        const input = renderInput();
        fireEvent.changeText(input, 'New title');

        // When Enter submits and the input subsequently blurs
        fireEvent(input, 'submitEditing');
        expect(updateReportName).not.toHaveBeenCalled();
        fireEvent(input, 'blur');

        // Then just one rename is sent
        expect(updateReportName).toHaveBeenCalledTimes(1);
    });

    it.each(['Original', ' Original ', '   '])('does not save unchanged or blank text: %s', (value) => {
        // Given an existing report title
        const input = renderInput();

        // When the user leaves an unchanged or whitespace-only draft
        fireEvent.changeText(input, value);
        fireEvent(input, 'blur');

        // Then the API is not called
        expect(updateReportName).not.toHaveBeenCalled();
    });

    it('preserves an invalid draft and shows circular-reference validation', () => {
        // Given a formula that references the title itself
        const input = renderInput();
        jest.mocked(hasCircularReferences).mockReturnValue(true);

        // When the user leaves the field
        fireEvent.changeText(input, '{field:Title}');
        fireEvent(input, 'blur');

        // Then the draft is available to correct and no rename is sent
        expect(screen.getByDisplayValue('{field:Title}')).toBeTruthy();
        expect(updateReportName).not.toHaveBeenCalled();
    });
});
