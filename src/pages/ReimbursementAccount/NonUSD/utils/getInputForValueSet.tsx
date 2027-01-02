import InputWrapper from '@components/Form/InputWrapper';
import FSClassView from '@components/FSClassView';
import PushRowWithModal from '@components/PushRowWithModal';

import CONST from '@src/CONST';
import type {ThemeStyles} from '@src/styles';
import type {CorpayFormField} from '@src/types/onyx';

import {Str} from 'expensify-common';
import React from 'react';

type ValueToMap = {
    code?: string;
    id?: string;
    text?: string;
};

function mapToPushRowWithModalListOptions(values: ValueToMap[]): Record<string, string> {
    return values.reduce(
        (acc, curr) => {
            if (curr.code && curr.text) {
                acc[curr.code] = Str.recapitalize(curr.text);
            }
            return acc;
        },
        {} as Record<string, string>,
    );
}

type ValueSetInputProps = {
    value?: string;
    onValueChange?: (value: string) => void;
    disabled?: boolean;
};

function getInputForValueSet(field: CorpayFormField, defaultValue: string, isEditing: boolean, styles: ThemeStyles, inputProps?: ValueSetInputProps) {
    return (
        <FSClassView
            style={[styles.mb6, styles.mhn5]}
            key={field.id}
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
        >
            <InputWrapper
                InputComponent={PushRowWithModal}
                valueType="string"
                optionsList={field.valueSet ? mapToPushRowWithModalListOptions(field.valueSet) : {}}
                description={field.label}
                shouldSaveDraft={!isEditing}
                defaultValue={String(defaultValue) ?? ''}
                modalHeaderTitle={field.label}
                searchInputTitle={field.label}
                inputID={field.id}
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                {...inputProps}
            />
        </FSClassView>
    );
}

export default getInputForValueSet;
