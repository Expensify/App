import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

import type {ComponentRef, ForwardedRef, RefObject} from 'react';
import type {BlurEvent, StyleProp, TextInputProps, View, ViewStyle} from 'react-native';
import type {Place} from 'react-native-google-places-autocomplete';

/** The parts of an address a pick fills in besides its country */
type PickedAddress = {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
};

type CurrentLocationButtonProps = {
    /** Callback that is called when the button is clicked */
    onPress?: () => void;

    /** Boolean to indicate if the button is clickable */
    isDisabled?: boolean;
};

type OnPressProps = {
    address: string;
    lat: number;
    lng: number;
    name: string;
};

type StreetValue = {
    street: string;
};

type PredefinedPlace = Place & {
    name?: string;
};

type AddressSearchProps = ForwardedFSClassProps & {
    /** The ID used to uniquely identify the input in a Form */
    inputID?: string;

    /** Saves a draft of the input value when used in a form */
    shouldSaveDraft?: boolean;

    /** Callback that is called when the text input is focused */
    onFocus?: () => void;

    /** Callback that is called when the text input is blurred */
    onBlur?: () => void;

    errorText?: string;

    /** Hint text to display */
    hint?: string;

    label: string;

    /** The value to set the field to initially */
    value?: string;

    /** The value to set the field to initially */
    defaultValue?: string;

    /** A callback function when the value of this field has changed */
    onInputChange?: (value: string | number | Address | StreetValue, key?: string) => void;

    /** A callback function when an address has been auto-selected */
    onPress?: (props: OnPressProps) => void | Promise<void>;

    /** Customize the TextInput container */
    containerStyles?: StyleProp<ViewStyle>;

    /** Should address search results be limited to specific country. A saved country is passed as it is saved, in any case, since the search lowercases it */
    limitSearchesToCountry?: string;

    /** Shows a current location button in suggestion list */
    canUseCurrentLocation?: boolean;

    /** A list of predefined places that can be shown when the user isn't searching for something */
    predefinedPlaces?: PredefinedPlace[] | null;

    /** A map of inputID key names */
    renamedInputKeys?: Record<string, string>;

    /** Whether the state stays a code outside the US and Canada, for a caller whose picker lists the states of other countries */
    shouldKeepStateCode?: boolean;

    /** Codes of the countries a picked address can be in. A pick in any other country fills the rest of the address and leaves the country empty. */
    allowedCountries?: string[];

    /** Auto complete attribute for the input field */
    autoComplete?: TextInputProps['autoComplete'];

    /** Whether the input should request focus on mount */
    autoFocus?: boolean;

    /** Maximum number of characters allowed in search input */
    maxInputLength?: number;

    /** The result types to return from the Google Places Autocomplete request */
    resultTypes?: string;

    /** Location bias for querying search results. */
    locationBias?: string;

    /** Called with the country of a picked address, and with the parts the pick fills in, which the form's draft does not hold yet */
    onCountryChange?: (country: unknown, pickedAddress?: PickedAddress) => void;

    /** If true, caret is hidden. The default value is false. */
    caretHidden?: boolean;

    readOnly?: boolean;

    ref?: ForwardedRef<HTMLElement>;
};

type IsCurrentTargetInsideContainerType = (event: FocusEvent | BlurEvent, containerRef: RefObject<ComponentRef<typeof View> | HTMLElement | null>) => boolean;

export type {CurrentLocationButtonProps, AddressSearchProps, IsCurrentTargetInsideContainerType, PredefinedPlace, PickedAddress};
