if (!Promise.withResolvers) {
  Promise.withResolvers = () => {
    let resolve;
    let reject;
    const promise = new Promise((resolvePromise, rejectPromise) => {
      resolve = resolvePromise;
      reject = rejectPromise;
    });
    return { promise, resolve, reject };
  };
}
jest.mock('./src/services/cognitoService', () => ({
  signUpUser: jest.fn(), confirmUser: jest.fn(), signInUser: jest.fn(),
  verifyAccessToken: jest.fn(), verifyIdToken: jest.fn(),
}));
const cognito = require('./src/services/cognitoService');

beforeEach(() => {
  cognito.verifyAccessToken.mockImplementation(async (t) => {
    if (t === 'admin') return { sub: 'sub-admin', 'cognito:groups': ['Admin'] };
    if (t === 'customer') return { sub: 'sub-1', 'cognito:groups': [] };
    throw new Error('invalid');
  });
});

// jest.mock('./src/services/cognitoService', () => ({
//   signUpUser: jest.fn(),
//   signInUser: jest.fn(),
//   validateToken: jest.fn(),
// }));

const request = require('supertest');
const nock = require('nock');
const { signUpUser } = require('./src/services/cognitoService');
let app;

beforeAll(async () => {
  app = require('./index');
});

afterEach(() => { nock.cleanAll(); jest.clearAllMocks(); });

test('#6 signup passes (email, password) in the right order', async () => {
  signUpUser.mockResolvedValue({ username: 'a@test.com', userConfirmed: false });

  const res = await request(app)
    .post('/api/users/signup')
    .send({ email: 'a@test.com', password: 'Passw0rd!' });

  expect(res.status).toBe(201);
  expect(signUpUser).toHaveBeenCalledWith('a@test.com', 'Passw0rd!');
});

test('#6 signup rejects a missing password', async () => {
  const res = await request(app).post('/api/users/signup').send({ email: 'a@test.com' });
  expect(res.status).toBe(400);
});

test('#4 product update calls PUT /products/:id', async () => {
  const upstream = nock('http://localhost:8081')
    .put('/api/v1/products/5')
    .reply(200, { id: 5, name: 'Mug' });

  const res = await request(app).put('/api/products/5').set('Authorization', 'Bearer admin').send({ name: 'Mug' });

  expect(upstream.isDone()).toBe(true);   // fails if the URL is missing /5
  expect(res.status).toBe(200);
});

test('#10 upstream 404 is forwarded, not turned into 500', async () => {
  nock('http://localhost:8082').get('/api/v1/users/9999')
    .reply(404, { status: 404, message: 'User not found with id: 9999' });
  const res = await request(app).get('/api/users/9999').set('Authorization', 'Bearer admin');
  expect(res.status).toBe(404);
  expect(res.body.message).toBe('User not found with id: 9999');
});

test('#10 upstream 500 becomes 502 and leaks nothing', async () => {
  nock('http://localhost:8082').get('/api/v1/users')
    .reply(500, { message: 'org.postgresql.util.PSQLException: secret' });
  const res = await request(app).get('/api/users').set('Authorization', 'Bearer admin');
  expect(res.status).toBe(502);
  expect(JSON.stringify(res.body)).not.toMatch(/postgres/i);
});

test('#10 service down becomes 503', async () => {
  nock('http://localhost:8082').get('/api/v1/users').replyWithError('connect ECONNREFUSED');
  const res = await request(app).get('/api/users').set('Authorization', 'Bearer admin');
  expect(res.status).toBe(503);
});

test('#10 unknown route is a JSON 404', async () => {
  const res = await request(app).get('/api/nope');
  expect(res.status).toBe(404);
});

test('#3 create forwards multipart with stock and image', async () => {
  const upstream = nock('http://localhost:8081')
    .post('/api/v1/products', (body) =>
      typeof body === 'string' && body.includes('name="stock"') && body.includes('filename="a.png"'))
    .reply(201, { id: 1, stock: 5 });

  const res = await request(app).post('/api/products').set('Authorization', 'Bearer admin')
    .field('name', 'Mug').field('price', '10.5').field('stock', '5')
    .attach('image', Buffer.from('fake'), { filename: 'a.png', contentType: 'image/png' });

  expect(res.status).toBe(201);
  expect(upstream.isDone()).toBe(true);
});

test('#3 non-image upload is rejected with 400', async () => {
  const res = await request(app).post('/api/products').set('Authorization', 'Bearer admin').field('name', 'Mug')
    .attach('image', Buffer.from('x'), { filename: 'a.exe', contentType: 'application/octet-stream' });
  expect(res.status).toBe(400);
});

test('#5 createUser sends JSON and forces role Customer', async () => {
  const upstream = nock('http://localhost:8082')
    .post('/api/v1/users', { cognitoId: 'c1', email: 'a@test.com', role: 'Customer' })
    .reply(201, { userId: 1 });
  const res = await request(app).post('/api/users').set('Authorization', 'Bearer admin')
    .send({ cognitoId: 'c1', email: 'a@test.com', role: 'Admin' });   // role from the client is ignored
  expect(res.status).toBe(201);
  expect(upstream.isDone()).toBe(true);
});

test('#5 createUser rejects missing fields', async () => {
  const res = await request(app).post('/api/users').set('Authorization', 'Bearer admin').send({ email: 'a@test.com' });
  expect(res.status).toBe(400);
});

test('#7 product reads are public', async () => {
  nock('http://localhost:8081').get('/api/v1/products').reply(200, []);
  expect((await request(app).get('/api/products')).status).toBe(200);
});

test('#7 product write without token is 401, customer is 403, admin passes', async () => {
  expect((await request(app).delete('/api/products/1')).status).toBe(401);
  expect((await request(app).delete('/api/products/1').set('Authorization', 'Bearer customer')).status).toBe(403);
  expect((await request(app).delete('/api/products/1').set('Authorization', 'Bearer garbage')).status).toBe(401);

  nock('http://localhost:8081').delete('/api/v1/products/1').reply(204);
  expect((await request(app).delete('/api/products/1').set('Authorization', 'Bearer admin')).status).toBe(204);
});

test('#7 user list is admin only', async () => {
  expect((await request(app).get('/api/users')).status).toBe(401);
  expect((await request(app).get('/api/users').set('Authorization', 'Bearer customer')).status).toBe(403);
});

test('#7 login lowercases email and provisions the user from the ID token', async () => {
  cognito.signInUser.mockResolvedValue({ accessToken: 'a', idToken: 'i', refreshToken: 'r' });
  cognito.verifyIdToken.mockResolvedValue({ sub: 'sub-1', email: 'a@test.com' });
  const upstream = nock('http://localhost:8082')
    .post('/api/v1/users/provision', { cognitoId: 'sub-1', email: 'a@test.com' })
    .reply(200, { userId: 1, email: 'a@test.com' });

  const res = await request(app).post('/api/users/login').send({ email: 'A@Test.com', password: 'Passw0rd!' });

  expect(res.status).toBe(200);
  expect(cognito.signInUser).toHaveBeenCalledWith('a@test.com', 'Passw0rd!');
  expect(res.body.accessToken).toBe('a');
  expect(res.body.user.userId).toBe(1);
  expect(upstream.isDone()).toBe(true);
});

test('#7 unconfirmed user gets 403, bad password gets 401', async () => {
  cognito.signInUser.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'UserNotConfirmedException' }));
  expect((await request(app).post('/api/users/login').send({ email: 'a@test.com', password: 'p' })).status).toBe(403);

  cognito.signInUser.mockRejectedValueOnce(new Error('bad'));
  expect((await request(app).post('/api/users/login').send({ email: 'a@test.com', password: 'p' })).status).toBe(401);
});

test('#7 /me uses the sub from the token, never a client-supplied id', async () => {
  const upstream = nock('http://localhost:8082')
    .get('/api/v1/users/by-cognito/sub-1').reply(200, { userId: 1 });
  const res = await request(app).get('/api/users/me?userId=999').set('Authorization', 'Bearer customer');
  expect(res.status).toBe(200);
  expect(upstream.isDone()).toBe(true);
});

test('#7 confirm requires email and code', async () => {
  expect((await request(app).post('/api/users/confirm').send({ email: 'a@test.com' })).status).toBe(400);
});

test('#17 restock is admin only and forwards the quantity', async () => {
  expect((await request(app).post('/api/products/5/restock').send({ quantity: 3 })).status).toBe(401);
  expect((await request(app).post('/api/products/5/restock')
    .set('Authorization', 'Bearer customer').send({ quantity: 3 })).status).toBe(403);

  const upstream = nock('http://localhost:8081')
    .post('/api/v1/products/5/restock', { quantity: 3 }).reply(200, { id: 5, stock: 8 });
  const res = await request(app).post('/api/products/5/restock')
    .set('Authorization', 'Bearer admin').send({ quantity: 3 });
  expect(res.status).toBe(200);
  expect(upstream.isDone()).toBe(true);

  expect((await request(app).post('/api/products/5/restock')
    .set('Authorization', 'Bearer admin').send({ quantity: -1 })).status).toBe(400);
});
test('#18 cart requires login and forwards the token sub as X-User-Id', async () => {
  expect((await request(app).get('/api/cart')).status).toBe(401);

  const upstream = nock('http://localhost:8083', { reqheaders: { 'x-user-id': 'sub-1' } })
    .get('/api/v1/carts').reply(200, [{ productId: 5, quantity: 2 }]);
  const res = await request(app).get('/api/cart')
    .set('Authorization', 'Bearer customer').set('X-User-Id', 'someone-else');   // spoof attempt is ignored
  expect(res.status).toBe(200);
  expect(upstream.isDone()).toBe(true);
});

test('#18 add item validates input and forwards only productId and quantity', async () => {
  const bad = await request(app).post('/api/cart/items')
    .set('Authorization', 'Bearer customer').send({ productId: 5, quantity: 0 });
  expect(bad.status).toBe(400);

  const upstream = nock('http://localhost:8083', { reqheaders: { 'x-user-id': 'sub-1' } })
    .post('/api/v1/carts/items', { productId: 5, quantity: 2 }).reply(200, { productId: 5, quantity: 2 });
  const res = await request(app).post('/api/cart/items')
    .set('Authorization', 'Bearer customer').send({ productId: 5, quantity: 2, userId: 'evil', price: 1 });
  expect(res.status).toBe(200);
  expect(upstream.isDone()).toBe(true);
});

test('#18 remove and clear forward as the token user', async () => {
  const a = nock('http://localhost:8083', { reqheaders: { 'x-user-id': 'sub-1' } })
    .delete('/api/v1/carts/items/5').reply(204);
  const b = nock('http://localhost:8083', { reqheaders: { 'x-user-id': 'sub-1' } })
    .delete('/api/v1/carts').reply(204);
  expect((await request(app).delete('/api/cart/items/5').set('Authorization', 'Bearer customer')).status).toBe(204);
  expect((await request(app).delete('/api/cart').set('Authorization', 'Bearer customer')).status).toBe(204);
  expect(a.isDone() && b.isDone()).toBe(true);
});