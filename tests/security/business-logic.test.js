const fc = require('fast-check');
const request = require('supertest');
const app = require('../../server');

test('Negative expense amounts are rejected', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    await fc.assert(
        fc.asyncProperty(
            fc.integer({ min: -1000, max: 0 }),
            async (number) => {
                const response = await agent
                // Submit directly to the expense creation endpoint                    
                    .post('/claim/new')
                    .type('form')
                    .send({
                        merchant: 'Test Merchant',
                        amount: String(number),
                        note: 'Business logic test'
                    });

                expect(response.status).toBe(400);
            }
        ),
        { numRuns: 100, seed: 42 }
    );
    
});


test('Exsessively high number test', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    await fc.assert(
        fc.asyncProperty(
            fc.integer({ min: 1000001, max: 2000000 }),
            async (number) => {
                const response = await agent
                // Submit directly to the expense creation endpoint                    
                    .post('/claim/new')
                    .type('form')
                    .send({
                        merchant: 'Test Merchant',
                        amount: String(number),
                        note: 'Business logic test'
                    });

                expect(response.status).toBe(400);
            }
        ),
        { numRuns: 100, seed: 42 }
    );
    
});




test('string over 100 characters long is rejected', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    await fc.assert(
        fc.asyncProperty(
            fc.string({ minLength: 101, maxLength: 200 })
            .filter(str => str.trim().length > 100),
            async (string) => {
                const response = await agent
        // Submit directly to the expense creation endpoint                   
                    .post('/claim/new')
                    .type('form')
                    .send({
                        merchant: string,
                        amount: '100',
                        note: 'Business logic test'
                    });

                expect(response.status).toBe(400);
            }
        ),
        { numRuns: 100, seed: 42 }
    );
    
});

test('string over 2000 characters long is rejected', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    await fc.assert(
        fc.asyncProperty(
            fc.string({ minLength: 2001, maxLength: 3000 })
            .filter(str => str.trim().length > 2000),
            async (string) => {
                const response = await agent
        // Submit directly to the expense creation endpoint                   
                    .post('/claim/new')
                    .type('form')
                    .send({
                        merchant: 'test merchant',
                        amount: '100',
                        note: string
                    });

                expect(response.status).toBe(400);
            }
        ),
        { numRuns: 100, seed: 42 }
    );
    
});

test('Invalid numerical inputs are rejected', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    await fc.assert(
        fc.asyncProperty(
            fc.constantFrom('abc', 'NaN', 'Infinity', '-Infinity', '', ' '),
            async (value) => {
                const response = await agent
                    .post('/claim/new')
                    .type('form')
                    .send({
                        merchant: 'Test Merchant',
                        amount: value,
                        note: 'Business logic test'
                    });

                expect(response.status).toBe(400);
            }
        ),
        { numRuns: 100, seed: 42 }
    );
});

test('Valid expense claim is accepted', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    const response = await agent
        .post('/claim/new')
        .type('form')
        .send({
            merchant: 'Valid Test Merchant',
            amount: '100',
            note: 'Valid business logic test'
        });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/');
});

test('Expense claim at permitted limits is accepted', async () => {
    const agent = request.agent(app);

    const loginResponse = await agent
        .post('/login')
        .type('form')
        .send({
            username: 'jdoe',
            password: 'password1'
        });

    expect(loginResponse.status).toBe(302);
    expect(loginResponse.headers['set-cookie']).toBeDefined();

    const response = await agent
        .post('/claim/new')
        .type('form')
        .send({
            merchant: 'A'.repeat(100),
            amount: '1000000',
            note: 'B'.repeat(2000)
        });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/');
});