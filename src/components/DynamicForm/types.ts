import type {FormValue} from '@components/Form/types';

import type {SubPageProps, UseSubPageProps} from '@hooks/useSubPage/types';

import type {FSClass} from '@libs/Fullstory/types';

import type {OnyxFormKey} from '@src/ONYXKEYS';
import type {DynamicFormField, DynamicFormFieldType, DynamicFormPage, DynamicFormSchema} from '@src/types/onyx';

import type {ReactNode} from 'react';

import type {DynamicFormFieldsProps} from './components/DynamicFormFields';

/** Current answers keyed by draft key. Address parts sit under `<fieldKey>.<part>`. */
type DynamicFormValues = Partial<Record<string, FormValue>>;

/** The variant of one type. An intersection rather than Extract, since one variant can cover several types, such as select and radio. */
type DynamicFormFieldOfType<TType extends DynamicFormFieldType> = DynamicFormField & {type: TType};

/** `auto` shows a step indicator at three or more pages, `stepper` always, `pages` never */
type DynamicFormLayout = 'auto' | 'pages' | 'stepper';

type DynamicFormFieldMessage = {
    /** Draft key of the answer the message is about */
    inputID: string;

    message: string;

    /** FullStory class of the message, for one that repeats personal data. Readable by default. */
    forwardedFSClass?: FSClass;
};

type DynamicFormFlowProps = Pick<DynamicFormFieldsProps, 'currency' | 'maxFileSize' | 'onRefreshRequirements'> & {
    /** The pages as the server groups them, or a flat list of fields the App paginates. Fields of a type this App version does not know are left out. */
    schema: DynamicFormSchema;

    /** The form whose draft holds the answers. Sensitive answers stay in memory instead. */
    formID: OnyxFormKey;

    /** Title in the header of every page */
    headerTitle: string;

    /** Title of the confirmation page */
    confirmationTitle: string;

    /** Text under the confirmation page's title */
    confirmationSubtitle?: string;

    /** Drawn on the confirmation page between the answers and Confirm, such as a terms checkbox. Confirm calls `onSubmit`, where the screen can check it before it sends anything. */
    children?: ReactNode;

    /** testID of the screen wrapper */
    testID: string;

    /** Route of a page. The flow passes `edit` when the user opens a page from the confirmation page. */
    buildRoute: UseSubPageProps<SubPageProps>['buildRoute'];

    /** Replaces the route on each page change instead of pushing a new one, for flows on dynamic routes */
    shouldReplaceRoute?: UseSubPageProps<SubPageProps>['shouldReplaceRoute'];

    /** Receives the answers to every visible field, sensitive ones included. The flow drops sensitive answers once `isSubmitting` turns false without `submitError`, or right away when `isSubmitting` is not passed. */
    onSubmit: (answers: DynamicFormValues) => void;

    /**
     * Receives a page and its draft answers when the user leaves it with Next, for flows that save each page.
     * The page's sensitive answers come apart from the others, so the screen can send them on a request that is not written to disk.
     * Sensitive answers inside list entries, such as a director's SSN, are not passed, since they stay in memory only.
     */
    onPageSubmit?: (page: DynamicFormPage, answers: DynamicFormValues, sensitiveAnswers: DynamicFormValues) => void;

    /** Leaves the flow from its first page */
    onBack: () => void;

    /** Shows the confirmation page's Confirm button loading while the screen sends the answers */
    isSubmitting?: boolean;

    /** Error from sending the answers, shown on the confirmation page */
    submitError?: string;

    /**
     * Shown under one answer's row instead of `submitError`, without asking to fix the form, since Confirm may send the same answers again. When no row shows
     * that answer, the message takes the place of `submitError`. Pass `submitError` too, which keeps the sensitive answers.
     */
    submitFieldError?: DynamicFormFieldMessage;

    /** Shown under one answer's input on its page. It is not an error, so the page saves with the answer as it is. */
    fieldHint?: DynamicFormFieldMessage;

    /**
     * Shows the confirmation page's Confirm button loading while pages saved with `onPageSubmit` are still saving. Unlike `isSubmitting`, the flow keeps the
     * sensitive answers when it turns false.
     */
    isSavingPages?: boolean;

    /** Shows the Next and Confirm buttons loading while the screen asks for requirements that match a new answer, so the user does not move on with fields that are about to change */
    isRefreshingRequirements?: boolean;

    /** Error from asking for new requirements, shown on every fields page, since the answer that asked for them can be on any page. Next stays disabled while it is shown. */
    refreshError?: string;

    /**
     * Asks for the form again with the current answers, shown as Try again next to `refreshError`. A dropdown ignores a pick of the value it already holds,
     * so without it the user would have to pick another value and then the right one again.
     */
    onRetryRefresh?: () => void;

    /** Pages whose `onPageSubmit` save has not gone through, so a new visit starts on the first one shown instead of where the draft leaves off */
    unsavedPageKeys?: string[];

    /** Shows a spinner in place of the current page, such as while the screen waits for a save that can add pages */
    isLoading?: boolean;

    /** Checks of a whole page on top of each field's own, such as a cap on the files one save can upload. Errors are keyed by the field they show under, and block Next. */
    validatePage?: (page: DynamicFormPage, values: DynamicFormValues) => Record<string, string>;

    /** When the step indicator shows: `auto` from three shown pages on, `stepper` always, `pages` never */
    layout?: DynamicFormLayout;

    /** Whether a confirmation page follows the last page. On by default. A form with no page always gets one, since there has to be a page to land on. */
    hasConfirmation?: boolean;

    /**
     * Disables Next offline on every page, for flows that save each page to the server as the user leaves it, and shows the offline indicator on wide
     * screens too, so the user sees why. Off by default, so only the last page waits for a connection.
     */
    shouldDisableNextWhenOffline?: boolean;

    /**
     * Keeps Next and Confirm enabled offline, and a press offline opens a modal that offers to leave the flow, as Back from the first page does, or to try
     * again. For flows that save each page to the server as the user leaves it, so the answers are kept for a later visit. Shows the offline indicator on
     * wide screens too. Without it, the flow does not offer this.
     * Receives the page the user left, whose answers are drafted but were never saved, so the screen can mark it unsaved. The confirmation page holds no
     * answers of its own, so leaving from it passes no page.
     */
    onSaveForLater?: (page: DynamicFormPage | undefined) => void;
};

/** Props of every page in the flow: useSubPage's routing props plus the form's data */
type DynamicFormSubPageProps = SubPageProps &
    Pick<
        DynamicFormFlowProps,
        | 'formID'
        | 'currency'
        | 'maxFileSize'
        | 'onRefreshRequirements'
        | 'confirmationTitle'
        | 'confirmationSubtitle'
        | 'children'
        | 'isSubmitting'
        | 'submitError'
        | 'submitFieldError'
        | 'fieldHint'
        | 'isSavingPages'
        | 'isRefreshingRequirements'
        | 'refreshError'
        | 'onRetryRefresh'
        | 'shouldDisableNextWhenOffline'
        | 'validatePage'
    > & {
        pages: DynamicFormPage[];

        /** Every supported field of the form, which is where a `showWhen` finds its controller */
        allFields: DynamicFormField[];

        /** Draft answers merged with the sensitive answers kept in memory */
        values: DynamicFormValues;

        onPageSubmit: (page: DynamicFormPage, pageValues: DynamicFormValues) => void;

        onOpenListItemEditor: NonNullable<DynamicFormFieldsProps['onOpenListItemEditor']>;

        onListItemsChange: NonNullable<DynamicFormFieldsProps['onListItemsChange']>;

        /** The last page submits the form, since no confirmation page follows */
        isLastPage: boolean;

        /** Confirm was pressed while a field had no valid answer, so the confirmation page marks the rows to fix */
        shouldShowFieldErrors?: boolean;

        /** Saves a list entry from its editor page. Without `itemID` it adds a new entry. */
        onListItemSave: (listKey: string, itemID: string | undefined, answers: DynamicFormValues) => void;

        /** Leaves the flow when the user presses Next or Confirm offline and picks to fill the form out later. Only set when the flow offers it, and its presence keeps those buttons enabled offline. */
        onSaveForLater?: () => void;

        /**
         * Shows what is missing in an unfinished form, by marking the confirmation page's rows or opening the first page with a gap, and says whether anything
         * is. The last step runs it offline before asking about the connection, so the user learns about a gap right away. The last page passes its own answers.
         */
        markUnfinishedForm: (lastPageValues?: unknown) => boolean;
    };

export type {DynamicFormFieldMessage, DynamicFormFieldOfType, DynamicFormFlowProps, DynamicFormLayout, DynamicFormSubPageProps, DynamicFormValues};
