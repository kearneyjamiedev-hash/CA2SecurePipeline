const request = require('supertest');
const app = require('../../server');


describe('Expense app access tests', () => {
    //test 1
    test('Staff user can access their own expense claim', async () => {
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
            .get('/claim/1');

        expect(response.status).toBe(200);
    });
    //test 2
    test('Staff cannot access another users claim', async () => {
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
            .get('/claim/3');

        expect(response.status).toBe(404);
    });
    //test 3
    test('Another staff user can access own claim', async () => {
        const agent = request.agent(app);

        const loginResponse = await agent
            .post('/login')
            .type('form')
            .send({
                username: 'rsmith',
                password: 'letmein'
            });
        
        expect(loginResponse.status).toBe(302);
        expect(loginResponse.headers['set-cookie']).toBeDefined();

        const response = await agent
            .get('/claim/3');

        expect(response.status).toBe(200);
    });
    //test 4
    test('Another staff user cannot access someone elses claim', async () => {
        const agent = request.agent(app);

        const loginResponse = await agent
            .post('/login')
            .type('form')
            .send({
                username: 'rsmith',
                password: 'letmein'
            });
        
        expect(loginResponse.status).toBe(302);
        expect(loginResponse.headers['set-cookie']).toBeDefined();

        const response = await agent
            .get('/claim/1');

        expect(response.status).toBe(404);
    });
    //test 5
    test('Administrator can access another users claim', async () => {
        const agent = request.agent(app);

        const loginResponse = await agent
            .post('/login')
            .type('form')
            .send({
                username: 'admin',
                password: 'admin'
            });
        
        expect(loginResponse.status).toBe(302);
        expect(loginResponse.headers['set-cookie']).toBeDefined();

        const response = await agent
            .get('/claim/3');

        expect(response.status).toBe(200);
    });

});