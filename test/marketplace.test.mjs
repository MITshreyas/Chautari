import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { get, request } from 'node:http';
import { once } from 'node:events';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function testServer(t, env = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'chautari-test-'));
  const config = { ...process.env, NODE_ENV: 'test', PORT: '0', HOST: '127.0.0.1',
    CHAUTARI_DB: join(dir, 'test.sqlite'), CHAUTARI_DATA: join(dir, 'legacy.json'),
    CHAUTARI_SECURE_COOKIE: '', CHAUTARI_DEMO_PASSWORD: '', ...env };
  let child;
  t.after(async () => {
    await stop();
    await rm(dir, { recursive: true, force: true });
  });
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  async function start(overrides = {}) {
    child = spawn(process.execPath, ['server.mjs'], { env: { ...config, ...overrides }, stdio: ['ignore', 'pipe', 'pipe'] });
    const port = await new Promise((resolve, reject) => {
      let stderr = '';
      child.stderr.on('data', data => { stderr += data; });
      child.stdout.on('data', data => {
        const match = /127\.0\.0\.1:(\d+)/.exec(String(data));
        if (match) resolve(Number(match[1]));
      });
      child.once('error', reject);
      child.once('exit', code => reject(new Error(`Server exited with ${code}\n${stderr}`)));
    });
    return () => client(port);
  }
  return { start, stop, database: config.CHAUTARI_DB };
}

function client(port) {
  let cookie = '';
  let csrf = '';
  async function call(path, body, extraHeaders = {}) {
    const headers = { cookie, ...extraHeaders };
    if (body instanceof URLSearchParams) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    const send = body ? request : get;
    return new Promise((resolve, reject) => {
      const req = send({ hostname: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', headers }, res => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { text += chunk; });
        res.on('end', () => {
          if (res.headers['set-cookie']) cookie = res.headers['set-cookie'][0].split(';')[0];
          csrf = /name="csrf" value="([^"]+)"/.exec(text)?.[1] ?? csrf;
          resolve({ status: res.statusCode, headers: res.headers, text });
        });
      });
      req.on('error', reject);
      if (body) req.end(body instanceof URLSearchParams ? body.toString() : body);
    });
  }
  const post = (path, fields = {}, headers) => call(path, new URLSearchParams({ csrf, ...fields }), headers);
  const signIn = async (email, password = 'ChautariDemo42!') => {
    assert.equal((await call('/login')).status, 200);
    assert.equal((await post('/login', { email, password })).status, 303);
    assert.equal((await call('/profile')).status, 200);
  };
  async function upload(path, fields) {
    const data = new FormData();
    for (const [name, value] of Object.entries({ csrf, ...fields })) data.append(name, value);
    const photo = await readFile(new URL('../images/bicycle.webp', import.meta.url));
    data.append('photos', new Blob([photo], { type: 'image/webp' }), 'bicycle.webp');
    const payload = new Response(data);
    return call(path, Buffer.from(await payload.arrayBuffer()), { 'Content-Type': payload.headers.get('content-type') });
  }
  return { call, post, signIn, upload };
}

const action = (html, name) => {
  const match = new RegExp(`action="(/${name}/[a-f0-9]+)"`).exec(html);
  assert.ok(match, `Missing ${name} form`);
  return match[1];
};

test('demo catalogue, branding, registration and persistence', async t => {
  const server = await testServer(t);
  let makeClient = await server.start();
  const visitor = makeClient();
  const home = await visitor.call('/');
  assert.match(home.text, /<h1 id="hero-title">See what <em>Nepal<\/em><br>is selling\.<\/h1>/);
  assert.match(home.text, /Shop by category/);
  assert.equal((await visitor.call('/fonts/playfair-hero.woff')).headers['content-type'], 'font/woff');
  assert.equal((await visitor.call('/fonts/playfair-hero-italic.woff')).status, 200);
  assert.match(home.text, /href="\/browse\?type=auction"/);
  assert.match(home.text, /Have something to sell/);
  assert.equal((home.text.match(/class="card"/g)||[]).length, 4);
  assert.doesNotMatch(home.text, /Filters &amp; sort/);
  const catalogue = await visitor.call('/browse');
  assert.match(catalogue.text, /16 results/);
  assert.match(catalogue.text, /Filters &amp; sort/);
  assert.match(catalogue.text, /Page 1 of 2/);
  assert.match((await visitor.call('/browse?p=2')).text, /Page 2 of 2/);
  assert.doesNotMatch(catalogue.text, /id="hero-title"/);
  assert.equal((home.text.match(/class="hero-image"/g)||[]).length, 1);
  const productImages = [...catalogue.text.matchAll(/<div class="art(?: demo-photo)?"[^>]*><img src="([^"]+)"/g)].map(match => match[1]);
  assert.equal(productImages.length, 12);
  assert.equal(new Set(productImages).size, 12);
  assert.match(home.text, /chautari-logo\.webp/);
  assert.equal((await visitor.call('/images/chautari-icon.png')).headers['content-type'], 'image/png');
  assert.match((await visitor.call('/?q=laptop')).text, /2 results/);
  const openBox = await visitor.call('/?condition=Open+box');
  assert.match(openBox.text, /1 result/);
  assert.match(openBox.text, /View Wireless earbuds with case/);
  assert.doesNotMatch(openBox.text, /View Used Dell laptop/);
  assert.match((await visitor.call('/?condition=Refurbished')).text, /View Unlocked smartphone/);
  const auctions = await visitor.call('/?type=auction');
  assert.match(auctions.text, /aria-current="page">Auctions/);
  assert.match(auctions.text, /3 results/);
  assert.doesNotMatch(auctions.text, /id="hero-title"/);
  assert.equal((await visitor.call('/dashboard')).status, 303);
  await visitor.call('/register');
  const credentials = { name: 'Test Member', email: 'member@chautari.test', password: 'LocalTestPass42!' };
  const invalid = await visitor.post('/register', { ...credentials, confirm: 'mismatch' });
  assert.equal(invalid.status, 400);
  assert.match(invalid.text, /role="alert">Passwords do not match/);
  assert.match(invalid.text, /value="member@chautari\.test"/);
  assert.doesNotMatch(invalid.text, /LocalTestPass42!/);
  assert.equal((await visitor.post('/register', { ...credentials, confirm: credentials.password })).status, 303);
  await visitor.signIn(credentials.email, credentials.password);
  assert.equal((await visitor.post('/profile', { name: 'Updated Member', email: credentials.email })).status, 303);
  await server.stop();
  makeClient = await server.start();
  const restored = makeClient();
  await restored.signIn(credentials.email, credentials.password);
  assert.match((await restored.call('/profile')).text, /Updated Member/);
});

test('listing upload, editing, saving and concurrent Buy Now requests', async t => {
  const server = await testServer(t);
  const makeClient = await server.start();
  const buyer = makeClient(), seller = makeClient(), secondBuyer = makeClient();
  await Promise.all([buyer.signIn('buyer@chautari.test'), seller.signIn('seller@chautari.test')]);
  assert.equal((await buyer.call('/edit/laptop')).status, 404);
  const details = { title: 'Touring bicycle', description: 'Seven speeds', category: 'c2', location: 'Kathmandu', condition: 'Open box', type: 'fixed', price: '6000' };
  assert.equal((await seller.upload('/new', details)).status, 303);
  const match = /href="(\/listing\/[a-f0-9]+)"[^>]*>View Touring bicycle/.exec((await buyer.call('/?q=touring')).text);
  assert.ok(match);
  const listing = match[1].split('/').at(-1);
  assert.match((await buyer.call(match[1])).text, /class="pill">Open box/);
  assert.equal((await seller.post('/edit/'+listing, { ...details, condition: 'Invalid' })).status, 400);
  assert.equal((await buyer.post('/save/'+listing)).status, 303);
  assert.match((await buyer.call('/dashboard')).text, /Touring bicycle/);
  assert.equal((await seller.post('/edit/'+listing, { ...details, price: '7000' })).status, 303);
  assert.equal((await buyer.post('/purchase/'+listing, { quotedAmount: '6000' })).status, 409);
  const email = 'second@example.test', password = 'AnotherTest42!';
  await secondBuyer.call('/register');
  await secondBuyer.post('/register', { name: 'Second Buyer', email, password, confirm: password });
  await secondBuyer.signIn(email, password);
  const statuses = await Promise.all([buyer, secondBuyer].map(user => user.post('/purchase/'+listing, { quotedAmount: '7000' })));
  assert.deepEqual(statuses.map(res => res.status).sort(), [303, 409]);
  const order = action((await seller.call('/dashboard')).text, 'order-status');
  assert.equal((await seller.post(order, { decision: 'confirm' })).status, 303);
  assert.equal((await seller.post(order, { decision: 'complete' })).status, 303);
  assert.equal((await buyer.call('/listing/'+listing)).status, 404);
  assert.match((await seller.call('/listing/'+listing)).text, /Sold/);
  assert.equal((await seller.post('/remove/desk')).status, 303);
});

test('bid, negotiate, message and moderate without crossing role boundaries', async t => {
  const server = await testServer(t);
  const makeClient = await server.start();
  const buyer = makeClient(), seller = makeClient(), admin = makeClient();
  await Promise.all([buyer.signIn('buyer@chautari.test'), seller.signIn('seller@chautari.test'), admin.signIn('admin@chautari.test')]);
  assert.equal((await buyer.call('/admin')).status, 403);
  assert.equal((await buyer.post('/bid/bicycle', { amount: '5000' })).status, 400);
  assert.equal((await buyer.post('/bid/bicycle', { amount: '5500' })).status, 303);
  assert.equal(JSON.parse((await buyer.call('/auction-data/bicycle')).text).minimum, 6000);
  assert.equal((await buyer.post('/offer/laptop', { amount: '40000' })).status, 303);
  const respond = action((await seller.call('/dashboard')).text, 'respond');
  assert.equal((await seller.post(respond, { decision: 'counter', amount: '42000' })).status, 303);
  assert.equal((await buyer.post(respond, { decision: 'accept' })).status, 303);
  assert.match((await buyer.call('/dashboard')).text, /42,000/);
  const thread = await buyer.post('/thread/laptop');
  const url = thread.headers.location;
  assert.equal((await admin.call(url)).status, 404);
  const message = action((await buyer.call(url)).text, 'message');
  assert.equal((await buyer.post(message, { text: 'Can I pick this up tomorrow?' })).status, 303);
  assert.match((await seller.call(url)).text, /Can I pick this up tomorrow/);
  assert.equal((await buyer.post('/report/laptop', { reason: 'Incorrect item description' })).status, 303);
  const review = action((await admin.call('/admin')).text, 'review');
  assert.equal((await admin.post(review, { decision: 'remove', note: 'Verified the report.' })).status, 303);
  assert.equal((await buyer.call('/listing/laptop')).status, 404);
  assert.equal((await admin.post('/category', { name: 'Tools' })).status, 303);
  assert.match((await buyer.call('/browse')).text, /Tools/);
  assert.equal((await admin.post('/suspend/buyer')).status, 303);
  assert.equal((await buyer.call('/profile')).status, 303);
});

test('production requires configuration and excludes demonstration accounts', async t => {
  const server = await testServer(t, { NODE_ENV: 'production', CHAUTARI_ORIGIN: '' });
  await assert.rejects(server.start(), /Production requires/);
  const makeClient = await server.start({ CHAUTARI_ORIGIN: 'https://market.example.test', CHAUTARI_ADMIN_EMAIL: 'admin@example.test', CHAUTARI_ADMIN_PASSWORD: 'UniqueTestProduction42!' });
  const visitor = makeClient();
  assert.match((await visitor.call('/browse')).text, /0 results/);
  assert.equal((await visitor.call('/healthz')).status, 200);
  assert.match((await visitor.call('/login')).headers['set-cookie'][0], /; Secure/);
  assert.equal((await visitor.post('/login', { email: 'admin@chautari.test', password: 'ChautariDemo42!' })).status, 401);
  assert.equal((await visitor.post('/login', {}, { Origin: 'https://other.example.test' })).status, 403);
  await visitor.signIn('admin@example.test', 'UniqueTestProduction42!');
  assert.equal((await visitor.call('/admin')).status, 200);
});

test('auction creation in Nepal time and winner-only claiming after closing', async t => {
  const server = await testServer(t);
  let makeClient = await server.start();
  let buyer = makeClient(), seller = makeClient();
  await buyer.signIn('buyer@chautari.test');
  await seller.signIn('seller@chautari.test');
  const nepalTime = offset => new Date(Date.now()+(345+offset)*60000).toISOString().slice(0,16);
  assert.equal((await seller.upload('/new', { title: 'Auction test bicycle', description: 'Local pickup', category: 'c2',
    location: 'Kathmandu', condition: 'Used', type: 'auction', price: '5000', increment: '500',
    start: nepalTime(-10), end: nepalTime(10) })).status, 303);
  const match = /href="\/listing\/([a-f0-9]+)"[^>]*>View Auction test bicycle/.exec((await buyer.call('/?q=auction+test')).text);
  assert.ok(match);
  const [, id] = match;
  assert.equal((await buyer.post('/claim-auction/'+id)).status, 409);
  assert.equal((await buyer.post('/bid/'+id, { amount: '5500', csrf: 'invalid' })).status, 403);
  assert.equal((await buyer.post('/bid/'+id, { amount: '5500' })).status, 303);
  await server.stop();
  // Advance the auction fixture without introducing a real-time delay.
  const database = new DatabaseSync(server.database);
  const state = JSON.parse(database.prepare('SELECT state FROM marketplace WHERE id = 1').get().state);
  state.listings.find(p => p.id === id).end = Date.now()-1;
  database.prepare('UPDATE marketplace SET state = ? WHERE id = 1').run(JSON.stringify(state));
  database.close();
  makeClient = await server.start();
  buyer = makeClient();
  seller = makeClient();
  await buyer.signIn('buyer@chautari.test');
  await seller.signIn('seller@chautari.test');
  assert.equal((await seller.post('/claim-auction/'+id)).status, 403);
  assert.equal((await buyer.post('/bid/'+id, { amount: '6000' })).status, 409);
  assert.equal((await buyer.post('/claim-auction/'+id)).status, 303);
  assert.equal((await buyer.post('/claim-auction/'+id)).status, 409);
  assert.match((await seller.call('/dashboard')).text, /NPR 5,500 · Pending/);
});

test('upgraded demos hide reused photos while preserving old listing links', async t => {
  const server = await testServer(t);
  await server.start();
  await server.stop();
  const database = new DatabaseSync(server.database);
  const state = JSON.parse(database.prepare('SELECT state FROM marketplace WHERE id = 1').get().state);
  const original = state.listings.find(p => p.id === 'laptop');
  state.listings.push({ ...original, id: 'campus-laptop', title: 'Campus study laptop' });
  state.catalogueVersion = 3;
  database.prepare('UPDATE marketplace SET state = ? WHERE id = 1').run(JSON.stringify(state));
  database.close();
  const visitor = (await server.start())();
  const home = await visitor.call('/browse');
  assert.match(home.text, /16 results/);
  assert.doesNotMatch(home.text, /Campus study laptop/);
  assert.equal((await visitor.call('/listing/campus-laptop')).status, 200);
});
