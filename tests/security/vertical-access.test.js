const request = require('supertest');
const app = require('../../server');


describe('Expense app access tests', () => {
    //test 1
    test('Staff cannot access admin page', async () => {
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
            .get('/admin/users');

        expect(response.status).toBe(403);
    });
    //test 2
    test('Finance cannot access admin page', async () => {
        const agent = request.agent(app);

        const loginResponse = await agent
            .post('/login')
            .type('form')
            .send({
                username: 'achen',
                password: 'Summer2026'
            });

        expect(loginResponse.status).toBe(302);
        expect(loginResponse.headers['set-cookie']).toBeDefined();

        const response = await agent
            .get('/admin/users');

        expect(response.status).toBe(403);
    });

    //test 3
    test('Admin can access admin page', async () => {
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
            .get('/admin/users');

        expect(response.status).toBe(200);
    });

    //test 4
    test('Staff cannot export expenses', async () => {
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
            .get('/export');

        expect(response.status).toBe(403);
    });
    
    //test 5
    test('Finance can export expenses', async () => {
        const agent = request.agent(app);

        const loginResponse = await agent
            .post('/login')
            .type('form')
            .send({
                username: 'achen',
                password: 'Summer2026'
            });

        expect(loginResponse.status).toBe(302);
        expect(loginResponse.headers['set-cookie']).toBeDefined();

        const response = await agent
            .get('/export');

        expect(response.status).toBe(200);
    });

    //test 6
    test('Admin can export expenses', async () => {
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
            .get('/export');

        expect(response.status).toBe(200);
    });
});