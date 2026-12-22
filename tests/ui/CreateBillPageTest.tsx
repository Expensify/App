import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import type * as BillPayActions from '@libs/actions/BillPay';
import {createBill} from '@libs/actions/BillPay';
import Navigation from '@libs/Navigation/Navigation';
import type * as ValidateAttachmentFileModule from '@libs/validateAttachmentFile';
import validateAttachmentFile from '@libs/validateAttachmentFile';

import CreateBillPage from '@pages/bills/CreateBillPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockPickedFiles: FileObject[] = [];

jest.mock('@components/AttachmentPicker', () => ({
    __esModule: true,
    default: ({children}: {children: (props: {openPicker: (options: {onPicked: (files: FileObject[]) => void}) => void}) => React.ReactNode}) =>
        children({openPicker: ({onPicked}) => onPicked(mockPickedFiles)}),
}));

jest.mock('@libs/actions/BillPay', () => ({
    ...jest.requireActual<typeof BillPayActions>('@libs/actions/BillPay'),
    createBill: jest.fn(() => '999'),
}));

jest.mock('@libs/validateAttachmentFile', () => {
    const actual = jest.requireActual<typeof ValidateAttachmentFileModule>('@libs/validateAttachmentFile').default;
    return {
        __esModule: true,
        default: jest.fn(actual),
    };
});

const RECEIVER_ACCOUNT_ID = 170;
const RECEIVER_EMAIL = 'receiver@receiver.com';
const RECEIVER_DISPLAY_NAME = 'Receiver Contact';

function renderCreateBillPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, PersonalDetailsByLoginProvider, LocaleContextProvider]}>
            <CreateBillPage />
        </ComposeProviders>,
    );
}

function fillRequiredBillFields() {
    fireEvent.changeText(screen.getByLabelText('Amount'), '125.00');
    fireEvent.changeText(screen.getByLabelText('Vendor email'), 'vendor@vendor.com');
    fireEvent.changeText(screen.getByLabelText('Merchant'), 'Acme Supplies');
}

describe('CreateBillPage', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(validateAttachmentFile).mockImplementation(jest.requireActual<typeof ValidateAttachmentFileModule>('@libs/validateAttachmentFile').default);
        mockPickedFiles = [];
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
        await Onyx.set(ONYXKEYS.SESSION, {
            email: 'admin@receiver.com',
            accountID: 1,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: undefined,
            archivedDate: undefined,
        });
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.DOMAIN}99`,
            createMock<Domain>({
                accountID: 99,
                email: '+@receiver.com',
                validated: true,
                technicalContactEmail: RECEIVER_EMAIL,
            }),
        );
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [RECEIVER_ACCOUNT_ID]: {
                accountID: RECEIVER_ACCOUNT_ID,
                login: RECEIVER_EMAIL,
                displayName: RECEIVER_DISPLAY_NAME,
            },
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('renders the technical contact name and email in the To row', async () => {
        // Given a policy admin whose domain has a technical contact with personal details
        // When the Create bill page renders
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // Then the To row shows the technical contact's display name and email
        expect(screen.getByText('To')).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_DISPLAY_NAME)).toBeOnTheScreen();
        expect(screen.getByText(RECEIVER_EMAIL)).toBeOnTheScreen();
    });

    it('shows the required field error for empty fields and format errors for invalid input', async () => {
        // Given the Create bill page with empty amount, vendor email and merchant inputs
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits without entering those required fields
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then each empty required field shows the consistent required field error
        expect(screen.getAllByText('This field is required')).toHaveLength(3);

        // When the user enters a zero amount and an invalid vendor email, then submits again
        fireEvent.changeText(screen.getByLabelText('Amount'), '0');
        fireEvent.changeText(screen.getByLabelText('Vendor email'), 'not-an-email');
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then those non-empty fields show their format errors while the empty merchant keeps the required error
        expect(screen.getByText('Invalid amount')).toBeOnTheScreen();
        expect(screen.getByText('Please enter a valid email address')).toBeOnTheScreen();
        expect(screen.getAllByText('This field is required')).toHaveLength(1);
    });

    it('submits a bill without a PDF attachment when none is selected', async () => {
        // Given the Create bill page filled out with valid required fields and no attached PDF
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user submits the form
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill runs without a file and navigates to the optimistic bill report
        expect(createBill).toHaveBeenCalledWith(
            expect.objectContaining({
                domain: 'receiver.com',
                submitterEmail: 'vendor@vendor.com',
                merchant: 'Acme Supplies',
                amount: 12500,
                currency: CONST.CURRENCY.USD,
                receiverAccountID: RECEIVER_ACCOUNT_ID,
                file: undefined,
            }),
        );
        expect(dismissModalSpy).toHaveBeenCalledWith({reportID: '999'});
        dismissModalSpy.mockRestore();
    });

    it('attaches and replaces a PDF before submitting', async () => {
        // Given the Create bill page filled out with valid required fields
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        const firstPDF: FileObject = {
            name: 'invoice-first.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/invoice-first.pdf',
        };
        const secondPDF: FileObject = {
            name: 'invoice-second.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 2048,
            uri: 'file:///tmp/invoice-second.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        // When the user attaches a valid PDF file and then replaces it with a second PDF
        mockPickedFiles = [firstPDF];
        fireEvent.press(screen.getByRole('button', {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice-first.pdf')).toBeOnTheScreen();
        });

        mockPickedFiles = [secondPDF];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice-second.pdf')).toBeOnTheScreen();
        });
        expect(screen.queryByText('invoice-first.pdf')).not.toBeOnTheScreen();

        // When the user submits with the replacement PDF attached
        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill receives the replacement PDF file
        expect(createBill).toHaveBeenCalledWith(expect.objectContaining({file: secondPDF}));
        dismissModalSpy.mockRestore();
    });

    it('removes an attached PDF before submitting', async () => {
        // Given the Create bill page with valid required fields and an attached PDF
        const dismissModalSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        const attachedPDF: FileObject = {
            name: 'invoice.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/invoice.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();
        fillRequiredBillFields();

        mockPickedFiles = [attachedPDF];
        fireEvent.press(screen.getByRole('button', {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('invoice.pdf')).toBeOnTheScreen();
        });

        // When the user removes the attached PDF and submits the form
        fireEvent.press(screen.getByRole('button', {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('invoice.pdf')).not.toBeOnTheScreen();
        expect(screen.getByRole('button', {name: 'Attach PDF'})).toBeOnTheScreen();

        fireEvent.press(screen.getByRole('button', {name: 'Create bill'}));
        await waitForBatchedUpdatesWithAct();

        // Then createBill runs without a file
        expect(createBill).toHaveBeenCalledWith(expect.objectContaining({file: undefined}));
        dismissModalSpy.mockRestore();
    });

    it('rejects non-PDF, oversized, and undersized files while keeping a valid attached PDF', async () => {
        // Given the Create bill page with a valid PDF already attached
        const validPDF: FileObject = {
            name: 'valid.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'file:///tmp/valid.pdf',
        };
        renderCreateBillPage();
        await waitForBatchedUpdatesWithAct();

        mockPickedFiles = [validPDF];
        fireEvent.press(screen.getByRole('button', {name: 'Attach PDF'}));
        await waitFor(() => {
            expect(screen.getByText('valid.pdf')).toBeOnTheScreen();
        });

        // When the user tries to attach a non-PDF file
        mockPickedFiles = [
            {
                name: 'receipt.png',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PNG,
                size: 1024,
                uri: 'file:///tmp/receipt.png',
            },
        ];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
        });

        // Then the previous valid PDF stays attached
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();

        // When the user tries to attach an oversized PDF
        mockPickedFiles = [
            {
                name: 'huge.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE + 1,
                uri: 'file:///tmp/huge.pdf',
            },
        ];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('Attachment size is larger than 24 MB limit')).toBeOnTheScreen();
        });

        // When the user tries to attach a PDF smaller than the minimum allowed size
        mockPickedFiles = [
            {
                name: 'empty.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 100,
                uri: 'file:///tmp/empty.pdf',
            },
        ];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('Attachment size must be greater than 240 bytes')).toBeOnTheScreen();
        });

        // Then the valid PDF is still preserved
        expect(screen.getByText('valid.pdf')).toBeOnTheScreen();

        // When the user attaches another valid PDF, the error clears
        mockPickedFiles = [
            {
                name: 'replacement.pdf',
                type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
                size: 2048,
                uri: 'file:///tmp/replacement.pdf',
            },
        ];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('replacement.pdf')).toBeOnTheScreen();
        });
        expect(screen.queryByText('Attachment size must be greater than 240 bytes')).not.toBeOnTheScreen();

        // When another error occurs and the user removes the attachment, the error clears too
        mockPickedFiles = [
            {
                name: 'bad.txt',
                type: 'text/plain',
                size: 1024,
                uri: 'file:///tmp/bad.txt',
            },
        ];
        fireEvent.press(screen.getByRole('button', {name: 'Replace PDF'}));
        await waitFor(() => {
            expect(screen.getByText('This file type is not allowed. Please try a different file type.')).toBeOnTheScreen();
        });

        fireEvent.press(screen.getByRole('button', {name: 'Remove'}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('This file type is not allowed. Please try a different file type.')).not.toBeOnTheScreen();
        expect(screen.queryByText('replacement.pdf')).not.toBeOnTheScreen();
    });

    it('revokes superseded and unmounted blob URIs and ignores stale async validations', async () => {
        // Given a stubbed URL.revokeObjectURL and a deferred first PDF validation
        const originalDescriptor = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const revokeObjectURLMock = jest.fn();
        Object.defineProperty(URL, 'revokeObjectURL', {
            value: revokeObjectURLMock,
            configurable: true,
            writable: true,
        });

        let resolveFirstValidation!: (result: Awaited<ReturnType<typeof validateAttachmentFile>>) => void;
        const firstDeferred = new Promise<Awaited<ReturnType<typeof validateAttachmentFile>>>((resolve) => {
            resolveFirstValidation = resolve;
        });

        const slowPDF: FileObject = {
            name: 'slow.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 1024,
            uri: 'blob:slow-original',
        };
        const validatedSlowPDF: FileObject = {
            ...slowPDF,
            uri: 'blob:slow-validated',
        };
        const fastPDF: FileObject = {
            name: 'fast.pdf',
            type: CONST.RECEIPT_ALLOWED_FILE_TYPES.PDF,
            size: 2048,
            uri: 'blob:fast-original',
        };
        const validatedFastPDF: FileObject = {
            ...fastPDF,
            uri: 'blob:fast-validated',
        };

        jest.mocked(validateAttachmentFile)
            .mockImplementationOnce(() => firstDeferred)
            .mockResolvedValueOnce({isValid: true, file: validatedFastPDF});

        try {
            const {unmount} = renderCreateBillPage();
            await waitForBatchedUpdatesWithAct();

            // When the user picks a first PDF whose validation stays pending, then picks a second PDF that finishes first
            mockPickedFiles = [slowPDF];
            fireEvent.press(screen.getByRole('button', {name: 'Attach PDF'}));

            mockPickedFiles = [fastPDF];
            fireEvent.press(screen.getByRole('button', {name: 'Attach PDF'}));
            await waitFor(() => {
                expect(screen.getByText('fast.pdf')).toBeOnTheScreen();
            });

            // And the stale first validation resolves afterward
            resolveFirstValidation({isValid: true, file: validatedSlowPDF});
            await waitForBatchedUpdatesWithAct();

            // Then the second PDF stays shown and the stale validated blob URI is revoked
            expect(screen.getByText('fast.pdf')).toBeOnTheScreen();
            expect(screen.queryByText('slow.pdf')).not.toBeOnTheScreen();
            expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:slow-validated');

            // When the page unmounts with the second PDF still attached
            unmount();

            // Then the attached PDF's blob URI is revoked on cleanup
            expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:fast-validated');
        } finally {
            if (originalDescriptor) {
                Object.defineProperty(URL, 'revokeObjectURL', originalDescriptor);
            } else {
                Reflect.deleteProperty(URL, 'revokeObjectURL');
            }
        }
    });
});
