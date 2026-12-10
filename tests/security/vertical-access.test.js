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
        expect(response.text).not.toContain('Rob Smith');
        expect(response.text).not.toContain('Ada Chen');
        expect(response.text).not.toContain('System Admin');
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
        expect(response.text).not.toContain('Jane Doe');
        expect(response.text).not.toContain('Rob Smith');
        expect(response.text).not.toContain('System Admin');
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
        expect(response.text).toContain('Jane Doe');
        expect(response.text).toContain('Rob Smith');
        expect(response.text).toContain('Ada Chen');
        expect(response.text).toContain('System Admin');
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
        expect(response.text).not.toContain('Dublin Coach');
        expect(response.text).not.toContain('Aer Lingus');
        expect(response.text).not.toContain('Tesco');
        expect(response.text).not.toContain('Hotel Riu');
        expect(response.text).not.toContain('Amazon');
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
        expect(response.headers['content-type']).toContain('text/csv');
        expect(response.text).toContain('Dublin Coach');
        expect(response.text).toContain('Aer Lingus');
        expect(response.text).toContain('Tesco');
        expect(response.text).toContain('Hotel Riu');
        expect(response.text).toContain('Amazon');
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
        expect(response.headers['content-type']).toContain('text/csv');
        expect(response.text).toContain('Dublin Coach');
        expect(response.text).toContain('Aer Lingus');
        expect(response.text).toContain('Tesco');
        expect(response.text).toContain('Hotel Riu');
        expect(response.text).toContain('Amazon');
    });
});