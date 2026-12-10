const request = require('supertest');
const app = require('../../server');


describe('Unauthenticated access tests', () => {

    //test 1
    test('Unauthenticated user cannot access expense claim', async () => {
        const response = await request(app)
            .get('/claim/1');

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('/login');
        expect(response.text).not.toContain('Dublin Coach');
        expect(response.text).not.toContain('Client visit');
    });

    //test 2
    test('Unauthenticated user cannot access admin page', async () => {
        const response = await request(app)
            .get('/admin/users');

        expect(response.status).toBe(401);
        expect(response.text).not.toContain('Jane Doe');
        expect(response.text).not.toContain('Rob Smith');
        expect(response.text).not.toContain('Ada Chen');
        expect(response.text).not.toContain('System Admin');
    });

    //test 3
    test('Unauthenticated user cannot export expenses', async () => {
        const response = await request(app)
            .get('/export');

        expect(response.status).toBe(401);
        expect(response.headers['content-type']).not.toContain('text/csv');
    });

});