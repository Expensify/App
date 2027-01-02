/**
 * Flight booking cards exactly as Auth's own tests send them, built from its travel provider mocks.
 * They check that App's validator accepts the cards Auth really produces, not only the ones App's tests make up.
 */
const flightBookingCardSamples = {
    resultsReturnLeg: {
        itineraries: [
            {
                duration: 'PT5H31M',
                fares: [
                    {
                        cabin: 'basicEconomy',
                        carryOn: ['1 carry-on bag'],
                        change: 'Change allowed for 99 USD',
                        checkedBags: ['1 checked bag, 50 lbs (45 USD)', '+1 checked bag, 50 lbs (55 USD)'],
                        currency: 'USD',
                        fareName: 'Delta Main Basic',
                        isListed: false,
                        policyViolations: [],
                        refund: 'Non-refundable',
                        total: 34681,
                    },
                    {
                        cabin: 'basicEconomy',
                        carryOn: ['1 carry-on bag'],
                        change: 'Change allowed for 99 USD',
                        checkedBags: ['1 checked bag, 50 lbs (45 USD)', '+1 checked bag, 50 lbs (55 USD)'],
                        currency: 'USD',
                        fareName: 'Delta Comfort Basic',
                        isListed: true,
                        policyViolations: ['Cabin above Economy'],
                        refund: 'Non-refundable',
                        total: 49680,
                    },
                ],
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-08T15:31:00',
                        departureTime: '2026-12-08T07:00:00',
                        destination: 'JFK',
                        flightNumber: 'DL405',
                        origin: 'SFO',
                    },
                ],
                option: 1,
                stops: 0,
            },
        ],
        legCount: 2,
        legIndex: 1,
        outboundPick: {
            currency: 'USD',
            fareName: 'Delta Comfort Basic',
            flights: [
                {
                    airline: 'DL',
                    arrivalTime: '2026-12-08T15:31:00',
                    departureTime: '2026-12-08T07:00:00',
                    destination: 'JFK',
                    flightNumber: 'DL405',
                    origin: 'SFO',
                },
            ],
            total: 49680,
        },
        type: 'results',
        version: 1,
    },
    checkout: {
        card: {
            isCompanyCard: false,
            lastFour: '1234',
            name: 'Expensify Travel Billing Card',
            network: 'Visa',
        },
        legs: [
            {
                cabin: 'other',
                carryOn: [],
                change: '',
                checkedBags: [],
                duration: 'PT5H31M',
                fareName: 'Main Cabin',
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-08T15:31:00',
                        departureTime: '2026-12-08T07:00:00',
                        destination: 'JFK',
                        flightNumber: 'DL405',
                        origin: 'SFO',
                    },
                ],
                refund: '',
                stops: 0,
            },
            {
                cabin: 'other',
                carryOn: [],
                change: '',
                checkedBags: [],
                duration: 'PT5H31M',
                fareName: 'Main Cabin',
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-12T15:31:00',
                        departureTime: '2026-12-12T07:00:00',
                        destination: 'SFO',
                        flightNumber: 'DL405',
                        origin: 'JFK',
                    },
                ],
                refund: '',
                stops: 0,
            },
        ],
        policyViolations: [],
        price: {
            currency: 'USD',
            fare: 29396,
            fees: [
                {
                    amount: 1500,
                    type: 'tripFee',
                },
            ],
            taxes: 5285,
            total: 36181,
        },
        type: 'checkout',
        version: 1,
    },
    checkoutAfterPriceChange: {
        card: {
            isCompanyCard: false,
            lastFour: '1234',
            name: 'Expensify Travel Billing Card',
            network: 'Visa',
        },
        legs: [
            {
                cabin: 'other',
                carryOn: [],
                change: '',
                checkedBags: [],
                duration: 'PT5H31M',
                fareName: 'Main Cabin',
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-08T15:31:00',
                        departureTime: '2026-12-08T07:00:00',
                        destination: 'JFK',
                        flightNumber: 'DL405',
                        origin: 'SFO',
                    },
                ],
                refund: '',
                stops: 0,
            },
            {
                cabin: 'other',
                carryOn: [],
                change: '',
                checkedBags: [],
                duration: 'PT5H31M',
                fareName: 'Main Cabin',
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-12T15:31:00',
                        departureTime: '2026-12-12T07:00:00',
                        destination: 'SFO',
                        flightNumber: 'DL405',
                        origin: 'JFK',
                    },
                ],
                refund: '',
                stops: 0,
            },
        ],
        policyViolations: [],
        previousTotal: 36181,
        price: {
            currency: 'USD',
            fees: [
                {
                    amount: 1500,
                    type: 'tripFee',
                },
            ],
            total: 48181,
        },
        type: 'checkout',
        version: 1,
    },
    resultsOutboundCodeshareConnection: {
        itineraries: [
            {
                duration: 'PT5H31M',
                fares: [
                    {
                        cabin: 'basicEconomy',
                        carryOn: ['1 carry-on bag'],
                        change: 'Change allowed for 99 USD',
                        checkedBags: ['1 checked bag, 50 lbs (45 USD)', '+1 checked bag, 50 lbs (55 USD)'],
                        currency: 'USD',
                        fareName: 'Delta Main Basic',
                        isListed: true,
                        policyViolations: [],
                        refund: 'Non-refundable',
                        total: 34681,
                    },
                    {
                        cabin: 'basicEconomy',
                        carryOn: ['1 carry-on bag'],
                        change: 'Change allowed for 99 USD',
                        checkedBags: ['1 checked bag, 50 lbs (45 USD)', '+1 checked bag, 50 lbs (55 USD)'],
                        currency: 'USD',
                        fareName: 'Delta Comfort Basic',
                        isListed: false,
                        policyViolations: ['Cabin above Economy'],
                        refund: 'Non-refundable',
                        total: 49680,
                    },
                ],
                flights: [
                    {
                        airline: 'DL',
                        arrivalTime: '2026-12-08T15:31:00',
                        departureTime: '2026-12-08T07:00:00',
                        destination: 'JFK',
                        flightNumber: 'DL405',
                        operatedBy: 'KL',
                        origin: 'SFO',
                    },
                ],
                option: 1,
                stops: 0,
            },
            {
                fares: [
                    {
                        cabin: 'economy',
                        carryOn: ['1 carry-on bag'],
                        change: 'Change allowed for free',
                        checkedBags: ['1 checked bag, 50 lbs (50 USD)', '+1 checked bag, 50 lbs (60 USD)'],
                        currency: 'USD',
                        fareName: 'Main Cabin',
                        isListed: true,
                        policyViolations: [],
                        refund: 'Non-refundable',
                        total: 42160,
                    },
                ],
                flights: [
                    {
                        airline: 'AA',
                        arrivalTime: '2026-12-08T19:47:00',
                        departureTime: '2026-12-08T18:10:00',
                        destination: 'LAX',
                        flightNumber: 'AA6430',
                        origin: 'SFO',
                    },
                    {
                        airline: 'AA',
                        arrivalTime: '2026-12-09T07:59:00',
                        departureTime: '2026-12-08T23:35:00',
                        destination: 'JFK',
                        flightNumber: 'AA30',
                        origin: 'LAX',
                    },
                ],
                option: 2,
                stops: 1,
            },
        ],
        legCount: 2,
        legIndex: 0,
        type: 'results',
        version: 1,
    },
    outcome: {
        confirmationNumber: 'QX7Y2Z',
        price: {
            currency: 'USD',
            fees: [
                {
                    amount: 1500,
                    type: 'tripFee',
                },
            ],
            total: 36181,
        },
        status: 'confirmed',
        tripName: 'Round trip',
        type: 'outcome',
        version: 1,
    },
} as const;

export default flightBookingCardSamples;
