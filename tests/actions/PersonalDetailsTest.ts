import * as API from '@libs/API';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import Navigation from '@libs/Navigation/Navigation';
import * as PersonalDetailsUtils from '@libs/PersonalDetailsUtils';
import * as UserAvatarUtils from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Address} from '@src/types/onyx/PrivatePersonalDetails';

import Onyx from 'react-native-onyx';

import * as PersonalDetailsActions from '../../src/libs/actions/PersonalDetails';
import createMock from '../utils/createMock';
import {getRequiredOnyxUpdate, getRequiredOnyxUpdates, getRequiredWriteCall} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
const mockAPI = jest.mocked(API);

jest.mock('@libs/Navigation/Navigation');
const mockNavigation = jest.mocked(Navigation);

jest.mock('@libs/PersonalDetailsUtils', () => {
    const actual = jest.requireActual<typeof PersonalDetailsUtils>('@libs/PersonalDetailsUtils');
    return {...actual, getFormattedStreet: jest.fn(), createDisplayName: jest.fn()};
});
const mockPersonalDetailsUtils = jest.mocked(PersonalDetailsUtils);

jest.mock('@libs/UserAvatarUtils');
const mockUserAvatarUtils = jest.mocked(UserAvatarUtils);

describe('actions/PersonalDetails', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();

        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('phone number address country', () => {
        it.each([
            ['US', '9833330123', '+19833330123'],
            ['GB', '020 7123 4567', '+442071234567'],
            ['US', '+442071234567', '+442071234567'],
            ['', '9876543210', '+919876543210'],
        ] as const)('uses %s to submit %s as %s in profile and card flows', (country, phoneNumber, expectedPhoneNumber) => {
            // Given personal details entered from India with a potentially different address country
            const values = {
                country,
                phoneNumber,
                legalFirstName: 'Test',
                legalLastName: 'User',
                addressLine1: '123 Main St',
                addressLine2: '',
                zipPostCode: '94105',
                city: 'Test City',
                state: 'Test State',
                dob: '1990-01-01',
            };

            // When the profile update and the card shipping/reveal payload are built
            PersonalDetailsActions.updatePrivatePersonalDetails(values, '123456', 91);
            const cardParameters = PersonalDetailsActions.buildSetPersonalDetailsAndShipExpensifyCardsParams(values, 91);

            // Then both API paths submit the same address-based number, preserving explicit calling codes
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_PRIVATE_PERSONAL_DETAILS,
                expect.objectContaining({phoneNumber: expectedPhoneNumber, addressCountry: country}),
                expect.anything(),
            );
            expect(cardParameters).toEqual(expect.objectContaining({phoneNumber: expectedPhoneNumber, addressCountry: country}));
        });
    });

    describe('updatePrivatePersonalDetailsForWallet', () => {
        const values = {
            legalFirstName: ' Jane ',
            legalLastName: ' Doe ',
            country: CONST.COUNTRY.GB,
            zipPostCode: ' sw1a 1aa ',
            state: 'London',
            dob: '1990-01-01',
            addressLine1: '10 Downing Street',
            addressLine2: '',
            city: 'London',
            phoneNumber: '+447700900123',
        };

        it('uses the save-only command and requires its successful response', async () => {
            // Given a verified personal-details form.
            mockAPI.makeRequestWithSideEffects.mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

            // When wallet setup saves it.
            await expect(PersonalDetailsActions.updatePrivatePersonalDetailsForWallet(values, '123456', 44)).resolves.toBeUndefined();

            // Then it uses the existing payload formatting without queueing, shipping, or revealing a card.
            expect(mockAPI.write).not.toHaveBeenCalled();
            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledWith(
                SIDE_EFFECT_REQUEST_COMMANDS.UPDATE_PRIVATE_PERSONAL_DETAILS,
                expect.objectContaining({legalFirstName: 'Jane', legalLastName: 'Doe', addressCountry: 'GB', addressZip: 'SW1A 1AA', validateCode: '123456'}),
                expect.any(Object),
            );
        });

        it.each([CONST.JSON_CODE.INCORRECT_VALIDATE_CODE, CONST.JSON_CODE.TOO_MANY_REQUESTS, CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR, 409, undefined])(
            'does not authorize wallet setup for response %s',
            async (jsonCode) => {
                // Given an unsuccessful or missing server confirmation, including AlreadyCreated.
                mockAPI.makeRequestWithSideEffects.mockResolvedValue(jsonCode === undefined ? undefined : {jsonCode});

                // When the save completes, then its caller must not resume enrollment.
                await expect(PersonalDetailsActions.updatePrivatePersonalDetailsForWallet(values, '123456', 44)).rejects.toThrow();
            },
        );

        it('does not authorize enrollment when the connection drops', async () => {
            // Given a save interrupted by a network error.
            mockAPI.makeRequestWithSideEffects.mockRejectedValue(new Error('Connection lost'));

            // When the request fails, then the failure reaches the collection page instead of authorizing enrollment.
            await expect(PersonalDetailsActions.updatePrivatePersonalDetailsForWallet(values, '123456', 44)).rejects.toThrow('Connection lost');
        });
    });

    describe('setPersonalDetailsAndRevealExpensifyCard', () => {
        const personalDetails = {
            legalFirstName: 'Test',
            legalLastName: 'User',
            phoneNumber: '+15005550006',
            addressCity: 'San Francisco',
            addressStreet: '123 Main St',
            addressStreet2: '',
            addressZip: '94105',
            addressCountry: 'US',
            dob: '1990-01-01',
            addressState: 'CA',
            addressProvince: '',
        };

        it.each([
            [CONST.JSON_CODE.TOO_MANY_REQUESTS, 'validateCodeForm.error.tooManyAttempts'],
            [CONST.JSON_CODE.INCORRECT_VALIDATE_CODE, 'validateCodeForm.error.incorrectSecurityCode'],
            [CONST.HTTP_STATUS.INTERNAL_SERVER_ERROR, 'cardPage.unexpectedError'],
            [CONST.HTTP_STATUS.UNAUTHORIZED, 'cardPage.cardDetailsLoadingFailure'],
        ])('maps response %s to %s', async (jsonCode, translationKey) => {
            mockAPI.makeRequestWithSideEffects.mockResolvedValue({jsonCode});

            await expect(PersonalDetailsActions.setPersonalDetailsAndRevealExpensifyCard(personalDetails, 123, '123456')).rejects.toBe(translationKey);
            expect(mockAPI.makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
        });

        it('returns card details after a successful reveal', async () => {
            const cardDetails = {
                pan: '4111111111111111',
                expiration: '12/30',
                cvv: '123',
            };
            mockAPI.makeRequestWithSideEffects.mockResolvedValue({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                ...cardDetails,
            });

            await expect(PersonalDetailsActions.setPersonalDetailsAndRevealExpensifyCard(personalDetails, 123, '123456')).resolves.toEqual(cardDetails);
        });

        it('preserves the connection error for failed requests', async () => {
            mockAPI.makeRequestWithSideEffects.mockRejectedValue(new Error('Network error'));

            await expect(PersonalDetailsActions.setPersonalDetailsAndRevealExpensifyCard(personalDetails, 123, '123456')).rejects.toBe('cardPage.cardDetailsLoadingFailure');
        });
    });

    describe('updateAddress', () => {
        it('should call API.write with correct parameters and optimistic data for US addresses and navigate back', async () => {
            const addresses: Address[] = [
                {
                    street: 'Old Street',
                    city: 'Old City',
                    state: 'NY',
                    zip: '10001',
                    country: CONST.COUNTRY.US,
                    current: false,
                },
            ];
            const street = '123 Main St';
            const street2 = 'Apt 4';
            const city = 'San Francisco';
            const state = 'CA';
            const zip = '94105';
            const country: Country | '' = CONST.COUNTRY.US;

            const formattedStreet = '123 Main St Apt 4';
            mockPersonalDetailsUtils.getFormattedStreet.mockReturnValue(formattedStreet);

            PersonalDetailsActions.updateAddress(addresses, street, street2, city, state, zip, country);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_HOME_ADDRESS,
                {
                    homeAddressStreet: street,
                    addressStreet2: street2,
                    homeAddressCity: city,
                    addressState: state,
                    addressZipCode: zip,
                    addressCountry: country,
                },
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                            value: {
                                addresses: [
                                    ...addresses,
                                    {
                                        street: formattedStreet,
                                        city,
                                        state,
                                        zip,
                                        country,
                                        current: true,
                                    },
                                ],
                            },
                        },
                    ],
                },
            );

            expect(mockPersonalDetailsUtils.getFormattedStreet).toHaveBeenCalledWith(street, street2);
            expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
        });

        it('should include addressStateLong for non-US addresses', async () => {
            const addresses: Address[] = [];
            const street = '10 Downing St';
            const street2 = '';
            const city = 'London';
            const state = 'Greater London';
            const zip = 'SW1A 2AA';
            const country: Country | '' = CONST.COUNTRY.GB;

            const formattedStreet = '10 Downing St';
            mockPersonalDetailsUtils.getFormattedStreet.mockReturnValue(formattedStreet);

            PersonalDetailsActions.updateAddress(addresses, street, street2, city, state, zip, country);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_HOME_ADDRESS,
                {
                    homeAddressStreet: street,
                    addressStreet2: street2,
                    homeAddressCity: city,
                    addressState: state,
                    addressZipCode: zip,
                    addressCountry: country,
                    addressStateLong: state,
                },
                expect.objectContaining({
                    optimisticData: [
                        expect.objectContaining({
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                        }),
                    ],
                }),
            );

            expect(mockPersonalDetailsUtils.getFormattedStreet).toHaveBeenCalledWith(street, street2);
            expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
        });
    });

    describe('updateLegalName', () => {
        const mockFormatPhoneNumber = jest.fn((phoneNumber: string) => phoneNumber);
        it('should call API.write with correct parameters and optimistic data', async () => {
            const legalFirstName = 'John';
            const legalLastName = 'Doe';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: 'John',
                lastName: 'Doe',
                accountID: 123,
                email: 'test@example.com',
            };

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_LEGAL_NAME,
                {legalFirstName, legalLastName},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                            value: {
                                legalFirstName,
                                legalLastName,
                            },
                        },
                    ],
                },
            );
        });

        it('should call Navigation.goBack after API.write', async () => {
            const legalFirstName = 'Jane';
            const legalLastName = 'Smith';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: 'Jane',
                lastName: 'Smith',
                accountID: 123,
                email: 'test@example.com',
            };

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
        });

        it('should include display name update in optimistic data when user has no firstName and lastName', async () => {
            const legalFirstName = 'Alice';
            const legalLastName = 'Johnson';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: '',
                lastName: '',
                accountID: 123,
                email: 'test@example.com',
            };

            const expectedDisplayName = 'Alice Johnson';

            mockPersonalDetailsUtils.createDisplayName.mockReturnValue(expectedDisplayName);

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_LEGAL_NAME,
                {legalFirstName, legalLastName},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                            value: {
                                legalFirstName,
                                legalLastName,
                            },
                        },
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    displayName: expectedDisplayName,
                                    firstName: legalFirstName,
                                    lastName: legalLastName,
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should call PersonalDetailsUtils.createDisplayName with correct parameters when user has no firstName and lastName', async () => {
            const legalFirstName = 'Bob';
            const legalLastName = 'Wilson';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: '',
                lastName: '',
                accountID: 123,
                email: 'test@example.com',
            };

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockPersonalDetailsUtils.createDisplayName).toHaveBeenCalledWith(
                'test@example.com',
                {
                    firstName: legalFirstName,
                    lastName: legalLastName,
                },
                mockFormatPhoneNumber,
            );
        });

        it('should not include display name update in optimistic data when user has firstName', async () => {
            const legalFirstName = 'Charlie';
            const legalLastName = 'Brown';

            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: 'Charlie',
                lastName: '',
                accountID: 123,
                email: 'test@example.com',
            };

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_LEGAL_NAME,
                {legalFirstName, legalLastName},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                            value: {
                                legalFirstName,
                                legalLastName,
                            },
                        },
                    ],
                },
            );
            expect(mockPersonalDetailsUtils.createDisplayName).not.toHaveBeenCalled();
        });

        it('should not include display name update in optimistic data when user has lastName', async () => {
            const legalFirstName = 'David';
            const legalLastName = 'Miller';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: '',
                lastName: 'Miller',
                accountID: 123,
                email: 'test@example.com',
            };
            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_LEGAL_NAME,
                {legalFirstName, legalLastName},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                            value: {
                                legalFirstName,
                                legalLastName,
                            },
                        },
                    ],
                },
            );
            expect(mockPersonalDetailsUtils.createDisplayName).not.toHaveBeenCalled();
        });

        it('should handle empty strings for legal names', async () => {
            const legalFirstName = '';
            const legalLastName = '';

            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: '',
                lastName: '',
                accountID: 123,
                email: 'test@example.com',
            };

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            const [command, parameters, onyxData] = getRequiredWriteCall(mockAPI.write.mock.calls);
            expect(command).toBe(WRITE_COMMANDS.UPDATE_LEGAL_NAME);
            expect(parameters).toEqual({legalFirstName, legalLastName});
            const optimisticUpdates = getRequiredOnyxUpdates(onyxData, 'optimisticData');
            const personalDetails = getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.PERSONAL_DETAILS_LIST, Onyx.METHOD.MERGE, true).value[123];
            const displayName = personalDetails && typeof personalDetails === 'object' && 'displayName' in personalDetails ? personalDetails.displayName : undefined;
            if (typeof displayName !== 'string') {
                throw new Error('Expected the optimistic personal details displayName to be a string.');
            }
            expect(onyxData).toEqual({optimisticData: optimisticUpdates});
            expect(optimisticUpdates).toEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                    value: {
                        legalFirstName,
                        legalLastName,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    value: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        123: {
                            displayName,
                            firstName: legalFirstName,
                            lastName: legalLastName,
                        },
                    },
                },
            ]);
        });

        it('should use currentUserAccountID from session for personal details update', async () => {
            const legalFirstName = 'Frank';
            const legalLastName = 'Garcia';
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'firstName' | 'lastName' | 'accountID' | 'email'> = {
                firstName: '',
                lastName: '',
                email: 'test@example.com',
                accountID: 456,
            };

            await waitForBatchedUpdates();

            PersonalDetailsActions.updateLegalName(legalFirstName, legalLastName, mockFormatPhoneNumber, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            const [command, parameters, onyxData] = getRequiredWriteCall(mockAPI.write.mock.calls);
            expect(command).toBe(WRITE_COMMANDS.UPDATE_LEGAL_NAME);
            expect(parameters).toEqual({legalFirstName, legalLastName});
            const optimisticUpdates = getRequiredOnyxUpdates(onyxData, 'optimisticData');
            const personalDetails = getRequiredOnyxUpdate(onyxData, 'optimisticData', ONYXKEYS.PERSONAL_DETAILS_LIST, Onyx.METHOD.MERGE, true).value[456];
            const displayName = personalDetails && typeof personalDetails === 'object' && 'displayName' in personalDetails ? personalDetails.displayName : undefined;
            if (typeof displayName !== 'string') {
                throw new Error('Expected the optimistic personal details displayName to be a string.');
            }
            expect(onyxData).toEqual({optimisticData: optimisticUpdates});
            expect(optimisticUpdates).toEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
                    value: {
                        legalFirstName,
                        legalLastName,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                    value: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        456: {
                            displayName,
                            firstName: legalFirstName,
                            lastName: legalLastName,
                        },
                    },
                },
            ]);
        });
    });

    describe('updateDisplayName', () => {
        const mockFormatPhoneNumber = jest.fn((phoneNumber: string) => phoneNumber);
        const currentUserPersonalDetails: Pick<CurrentUserPersonalDetails, 'accountID' | 'email' | 'firstName' | 'lastName' | 'displayName' | 'avatar'> = {
            accountID: 123,
            email: 'test@example.com',
            firstName: 'Old',
            lastName: 'Name',
            displayName: 'Old Name',
            avatar: 'https://cdn.example.com/images/avatars/generated/letter/v1/blue100/ON.png',
        };

        it('should rewrite a generated letter avatar in optimistic data and restore it in failure data', async () => {
            const rewrittenAvatar = 'https://cdn.example.com/images/avatars/generated/letter/v1/blue100/NN.png';
            mockPersonalDetailsUtils.createDisplayName.mockReturnValue('New Name');
            mockUserAvatarUtils.getUpdatedLetterAvatarURL.mockReturnValue(rewrittenAvatar);

            PersonalDetailsActions.updateDisplayName('New', 'Name', mockFormatPhoneNumber, currentUserPersonalDetails);
            await waitForBatchedUpdates();

            expect(mockUserAvatarUtils.getUpdatedLetterAvatarURL).toHaveBeenCalledWith(currentUserPersonalDetails.avatar, 'New', 'Name', 'test@example.com');
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_DISPLAY_NAME,
                {firstName: 'New', lastName: 'Name'},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    firstName: 'New',
                                    lastName: 'Name',
                                    displayName: 'New Name',
                                    avatar: rewrittenAvatar,
                                },
                            },
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    firstName: 'Old',
                                    lastName: 'Name',
                                    displayName: 'Old Name',
                                    avatar: currentUserPersonalDetails.avatar,
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should not touch the avatar when the current avatar is not a generated letter avatar', async () => {
            mockPersonalDetailsUtils.createDisplayName.mockReturnValue('New Name');
            mockUserAvatarUtils.getUpdatedLetterAvatarURL.mockReturnValue(undefined);

            PersonalDetailsActions.updateDisplayName('New', 'Name', mockFormatPhoneNumber, currentUserPersonalDetails);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_DISPLAY_NAME,
                {firstName: 'New', lastName: 'Name'},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    firstName: 'New',
                                    lastName: 'Name',
                                    displayName: 'New Name',
                                },
                            },
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    firstName: 'Old',
                                    lastName: 'Name',
                                    displayName: 'Old Name',
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should return early when accountID is not set', async () => {
            PersonalDetailsActions.updateDisplayName('New', 'Name', mockFormatPhoneNumber, {...currentUserPersonalDetails, accountID: 0});
            await waitForBatchedUpdates();

            expect(mockAPI.write).not.toHaveBeenCalled();
        });
    });

    describe('updateAvatar', () => {
        it('should call API.write with correct parameters and optimistic data for File', async () => {
            const mockFile = createMock<File>({
                uri: 'file://test-avatar.jpg',
                name: 'test-avatar.jpg',
            });
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'avatarThumbnail' | 'avatar' | 'accountID'> = {
                avatar: 'old-avatar.jpg',
                avatarThumbnail: 'old-avatar-thumb.jpg',
                accountID: 123,
            };

            PersonalDetailsActions.updateAvatar(mockFile, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_USER_AVATAR,
                {file: mockFile},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: mockFile.uri,
                                    avatarThumbnail: mockFile.uri,
                                    originalFileName: mockFile.name,
                                    errorFields: {
                                        avatar: null,
                                    },
                                    pendingFields: {
                                        avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                        originalFileName: null,
                                    },
                                    fallbackIcon: mockFile.uri,
                                },
                            },
                        },
                    ],
                    successData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: currentUserPersonalDetail.avatar,
                                    avatarThumbnail: currentUserPersonalDetail.avatarThumbnail ?? currentUserPersonalDetail.avatar,
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should call API.write with correct parameters and optimistic data for CustomRNImageManipulatorResult', async () => {
            const mockFile = createMock<CustomRNImageManipulatorResult>({
                uri: 'file://test-avatar.jpg',
                name: 'test-avatar.jpg',
                size: 1024,
                type: 'image/jpeg',
            });
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'avatarThumbnail' | 'avatar' | 'accountID'> = {
                avatar: 'old-avatar.jpg',
                avatarThumbnail: 'old-avatar-thumb.jpg',
                accountID: 123,
            };

            PersonalDetailsActions.updateAvatar(mockFile, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_USER_AVATAR,
                {file: mockFile},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: mockFile.uri,
                                    avatarThumbnail: mockFile.uri,
                                    originalFileName: mockFile.name,
                                    errorFields: {
                                        avatar: null,
                                    },
                                    pendingFields: {
                                        avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                        originalFileName: null,
                                    },
                                    fallbackIcon: mockFile.uri,
                                },
                            },
                        },
                    ],
                    successData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: currentUserPersonalDetail.avatar,
                                    avatarThumbnail: currentUserPersonalDetail.avatarThumbnail ?? currentUserPersonalDetail.avatar,
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should call API.write with correct parameters and optimistic data for DefaultAvatarResult', async () => {
            const mockFile = {
                uri: 'file://test-avatar.jpg',
                name: 'test-avatar.jpg',
                customExpensifyAvatarID: 'default-avatar_7',
            };
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'avatarThumbnail' | 'avatar' | 'accountID'> = {
                avatar: 'old-avatar.jpg',
                avatarThumbnail: 'old-avatar-thumb.jpg',
                accountID: 123,
            };

            PersonalDetailsActions.updateAvatar(mockFile, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_USER_AVATAR,
                {customExpensifyAvatarID: mockFile.customExpensifyAvatarID},
                {
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: mockFile.uri,
                                    avatarThumbnail: mockFile.uri,
                                    originalFileName: mockFile.name,
                                    errorFields: {
                                        avatar: null,
                                    },
                                    pendingFields: {
                                        avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                        originalFileName: null,
                                    },
                                    fallbackIcon: mockFile.uri,
                                },
                            },
                        },
                    ],
                    successData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: currentUserPersonalDetail.avatar,
                                    avatarThumbnail: currentUserPersonalDetail.avatarThumbnail ?? currentUserPersonalDetail.avatar,
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                },
            );
        });

        it('should handle null avatarThumbnail in failure data', async () => {
            const mockFile = createMock<File>({
                uri: 'file://test-avatar.jpg',
                name: 'test-avatar.jpg',
            });
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'avatarThumbnail' | 'avatar' | 'accountID'> = {
                avatar: 'old-avatar.jpg',
                avatarThumbnail: undefined,
                accountID: 123,
            };

            PersonalDetailsActions.updateAvatar(mockFile, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_USER_AVATAR,
                {file: mockFile},
                expect.objectContaining({
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: currentUserPersonalDetail.avatar,
                                    avatarThumbnail: currentUserPersonalDetail.avatar,
                                    pendingFields: {
                                        avatar: null,
                                    },
                                },
                            },
                        },
                    ],
                }),
            );
        });

        it('should return early when currentUserAccountID is not set', async () => {
            await waitForBatchedUpdates();

            const mockFile = createMock<File>({
                uri: 'file://test-avatar.jpg',
                name: 'test-avatar.jpg',
            });
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'avatarThumbnail' | 'avatar' | 'accountID'> = {
                avatar: 'old-avatar.jpg',
                avatarThumbnail: 'old-avatar-thumb.jpg',
                accountID: CONST.DEFAULT_NUMBER_ID,
            };

            PersonalDetailsActions.updateAvatar(mockFile, currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).not.toHaveBeenCalled();
        });
    });

    describe('openPublicProfilePage', () => {
        it('sets the account loading state to true, then to false once the request finishes', () => {
            // Given an account whose public profile has not been requested yet, so it has no loading state
            const accountID = 123;
            const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE}${accountID}`;

            // When the public profile of that account is opened
            PersonalDetailsActions.openPublicProfilePage(accountID);
            const [command, parameters, onyxData] = getRequiredWriteCall(mockAPI.read.mock.calls);

            // Then it requests that account's profile
            expect(command).toBe(READ_COMMANDS.OPEN_PUBLIC_PROFILE_PAGE);
            expect(parameters).toEqual({accountID});

            // And it marks only that account as loading, in its own collection member, so other open profiles don't re-render
            expect(getRequiredOnyxUpdates(onyxData, 'optimisticData')).toHaveLength(1);
            expect(getRequiredOnyxUpdate(onyxData, 'optimisticData', loadingStateKey, Onyx.METHOD.MERGE).value).toEqual({isLoading: true});

            // And the response clears it, whether the request succeeds or fails, so the page never stays on a loader
            expect(onyxData).not.toHaveProperty('successData');
            expect(onyxData).not.toHaveProperty('failureData');
            expect(getRequiredOnyxUpdates(onyxData, 'finallyData')).toHaveLength(1);
            expect(getRequiredOnyxUpdate(onyxData, 'finallyData', loadingStateKey, Onyx.METHOD.MERGE).value).toEqual({isLoading: false});
        });
    });

    describe('deleteAvatar', () => {
        it('should call API.write with correct parameters and optimistic data', async () => {
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'fallbackIcon' | 'avatar' | 'accountID' | 'email' | 'firstName' | 'lastName'> = {
                avatar: 'current-avatar.jpg',
                fallbackIcon: 'fallback-icon.jpg',
                accountID: 123,
                email: 'test@test.te',
                firstName: 'Jane',
                lastName: 'Smith',
            };
            const expectedDefaultAvatar = 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png';

            mockUserAvatarUtils.getDefaultAvatarURL.mockReturnValue(expectedDefaultAvatar);

            PersonalDetailsActions.deleteAvatar(currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockUserAvatarUtils.getDefaultAvatarURL).toHaveBeenCalledWith({
                accountID: currentUserPersonalDetail.accountID,
                accountEmail: currentUserPersonalDetail.email,
                firstName: currentUserPersonalDetail.firstName,
                lastName: currentUserPersonalDetail.lastName,
            });
            expect(mockAPI.write).toHaveBeenCalledWith(WRITE_COMMANDS.DELETE_USER_AVATAR, null, {
                optimisticData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            123: {
                                avatar: expectedDefaultAvatar,
                                fallbackIcon: null,
                            },
                        },
                    },
                ],
                failureData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            123: {
                                avatar: currentUserPersonalDetail.avatar,
                                fallbackIcon: currentUserPersonalDetail.fallbackIcon,
                            },
                        },
                    },
                ],
            });
        });

        it('should handle null fallbackIcon in failure data', async () => {
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'fallbackIcon' | 'avatar' | 'accountID'> = {
                avatar: 'current-avatar.jpg',
                fallbackIcon: undefined,
                accountID: 123,
            };
            const expectedDefaultAvatar = 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png';

            mockUserAvatarUtils.getDefaultAvatarURL.mockReturnValue(expectedDefaultAvatar);

            PersonalDetailsActions.deleteAvatar(currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_USER_AVATAR,
                null,
                expect.objectContaining({
                    failureData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                123: {
                                    avatar: currentUserPersonalDetail.avatar,
                                    fallbackIcon: undefined,
                                },
                            },
                        },
                    ],
                }),
            );
        });

        it('should return early when currentUserAccountID is not set', async () => {
            await waitForBatchedUpdates();
            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'fallbackIcon' | 'avatar' | 'accountID'> = {
                avatar: 'current-avatar.jpg',
                fallbackIcon: 'fallback-icon.jpg',
                accountID: CONST.DEFAULT_NUMBER_ID,
            };

            PersonalDetailsActions.deleteAvatar(currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockUserAvatarUtils.getDefaultAvatarURL).not.toHaveBeenCalled();
            expect(mockAPI.write).not.toHaveBeenCalled();
        });

        it('should use different accountID from session', async () => {
            await waitForBatchedUpdates();

            const currentUserPersonalDetail: Pick<CurrentUserPersonalDetails, 'fallbackIcon' | 'avatar' | 'accountID'> = {
                avatar: 'current-avatar.jpg',
                fallbackIcon: 'fallback-icon.jpg',
                accountID: 456,
            };
            const expectedDefaultAvatar = 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_7.png';

            mockUserAvatarUtils.getDefaultAvatarURL.mockReturnValue(expectedDefaultAvatar);

            PersonalDetailsActions.deleteAvatar(currentUserPersonalDetail);
            await waitForBatchedUpdates();

            expect(mockUserAvatarUtils.getDefaultAvatarURL).toHaveBeenCalledWith({accountID: 456});
            expect(mockAPI.write).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_USER_AVATAR,
                null,
                expect.objectContaining({
                    optimisticData: [
                        {
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                            value: {
                                // eslint-disable-next-line @typescript-eslint/naming-convention
                                456: {
                                    avatar: expectedDefaultAvatar,
                                    fallbackIcon: null,
                                },
                            },
                        },
                    ],
                }),
            );
        });
    });
});
