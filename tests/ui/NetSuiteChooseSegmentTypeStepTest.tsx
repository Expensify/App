import {render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';

import ChooseSegmentTypeStep from '@pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/subPages/ChooseSegmentTypeStep';
import type {CustomFieldSubPageWithPolicy} from '@pages/workspace/accounting/netsuite/types';

import CONST from '@src/CONST';
import type {NetSuiteCustomFieldForm} from '@src/types/form/NetSuiteCustomFieldForm';
import INPUT_IDS from '@src/types/form/NetSuiteCustomFieldForm';

import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));
// The step submit hook saves the draft first; the test only needs what happens after that save
jest.mock('@libs/actions/FormActions', () => ({
    setDraftValues: jest.fn(),
}));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({flexGrow1: {}, ph5: {}, mb0: {}, mb3: {}, textHeadlineLineHeightXXL: {}})));

describe('ChooseSegmentTypeStep', () => {
    const form = jest.mocked(FormProvider);

    it('passes on the record type the user submitted, even when the draft from the last render still holds the old one', () => {
        // Given a draft that still holds the custom segment type, because its write has not reached the step yet
        const setCustomSegmentType = jest.fn();
        const onNext = jest.fn();
        render(
            <ChooseSegmentTypeStep
                {...createMock<CustomFieldSubPageWithPolicy>({
                    isEditing: false,
                    netSuiteCustomFieldFormValues: {[INPUT_IDS.SEGMENT_TYPE]: CONST.NETSUITE_CUSTOM_RECORD_TYPES.CUSTOM_SEGMENT},
                })}
                onNext={onNext}
                onMove={jest.fn()}
                setCustomSegmentType={setCustomSegmentType}
            />,
        );

        // When the user submits the custom record type through the real step submit hook
        form.mock.lastCall?.[0].onSubmit(createMock<NetSuiteCustomFieldForm>({[INPUT_IDS.SEGMENT_TYPE]: CONST.NETSUITE_CUSTOM_RECORD_TYPES.CUSTOM_RECORD}));

        // Then the later steps get the submitted custom record type, so they show the custom record labels
        expect(setCustomSegmentType).toHaveBeenCalledWith(CONST.NETSUITE_CUSTOM_RECORD_TYPES.CUSTOM_RECORD);
        expect(onNext).toHaveBeenCalledTimes(1);

        // And the type is set before the step advances, so the next step already reads it
        expect(setCustomSegmentType.mock.invocationCallOrder.at(0)).toBeLessThan(onNext.mock.invocationCallOrder.at(0) ?? 0);
    });
});
