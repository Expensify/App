import type {Form} from '@src/types/form';

import {createContext} from 'react';

import type {FormValue, InputComponentBaseProps, ValueTypeKey} from './types';

type InputProps = Omit<InputComponentBaseProps, 'InputComponent' | 'inputID'>;

type RegisterInput = (inputID: keyof Form, shouldSubmitForm: boolean, inputProps: InputProps) => InputProps;
type FollowStoredValue = (inputID: keyof Form, storedValue: FormValue | undefined, valueType?: ValueTypeKey) => void;
type FormContext = {
    registerInput: RegisterInput;

    /** Shows a stored value that changed after the form opened, unless the user has edited the input */
    followStoredValue: FollowStoredValue;
    getErrorAnnouncementKey: () => number;
    getFallbackAnnouncementMessage: () => string;
};

export default createContext<FormContext>({
    registerInput: () => {
        throw new Error('Registered input should be wrapped with FormWrapper');
    },
    followStoredValue: () => {},
    getErrorAnnouncementKey: () => 0,
    getFallbackAnnouncementMessage: () => '',
});

export type {FollowStoredValue, RegisterInput};
