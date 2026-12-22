const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const app = require('../dist/app').default
const Product = require('../dist/models/product').default
const User = require('../dist/models/user').default

test('Проверки API на отдельной локальной базе', async (t) => {
    const dbName = 'test_' + randomUUID().replaceAll('-', '')
    await mongoose.connect(
        'mongodb://127.0.0.1:' +
            (process.env.TEST_MONGO_PORT || 27017) +
            '/' +
            dbName,
        { serverSelectionTimeoutMS: 3000 }
    )
    const server = app.listen(0, '127.0.0.1')
    t.after(async () => {
        server.close()
        if (mongoose.connection.name === dbName)
            await mongoose.connection.dropDatabase()
        await mongoose.disconnect()
    })
    await once(server, 'listening')
    const origin = 'http://127.0.0.1:' + server.address().port
    const headers = { 'Content-Type': 'application/json' }
    async function call(method, path, status, body) {
        const res = await fetch(origin + path, {
            method,
            headers,
            body: JSON.stringify(body),
        })
        assert.equal(
            res.status,
            status,
            method + ' ' + path + ' returned ' + res.status
        )
        assert.equal(res.headers.has('x-powered-by'), false)
        const data = await res.json()
        assert.doesNotMatch(
            JSON.stringify(data),
            /"(?:password|tokens|stack)":/
        )
        return { data, cookie: res.headers.get('set-cookie')?.split(';')[0] }
    }
    const account = { email: 'buyer@example.com', password: 'test-password' }
    await call('POST', '/auth/register', 403, account)
    const csrf = await call('GET', '/auth/csrf', 200)
    headers.cookie = csrf.cookie
    headers['X-CSRF-Token'] = 'wrong'
    await call('POST', '/auth/register', 403, account)
    headers['X-CSRF-Token'] = csrf.data.token
    await call('POST', '/auth/register', 400, { ...account, email: {} })
    await call('POST', '/auth/register', 413, {
        ...account,
        name: 'a'.repeat(33000),
    })
    await call('GET', '/product?limit=101', 400)
    await call('GET', '/auth/user', 401)
    await call('GET', '/weblarek.postman.json', 404)
    await call('POST', '/auth/register', 201, account)
    const login = await call('POST', '/auth/login', 200, account)
    headers.Authorization = 'Bearer ' + login.data.accessToken
    headers.cookie += '; ' + login.cookie
    await call('PATCH', '/auth/me', 400, { roles: ['admin'] })
    await call('PATCH', '/auth/me', 200, { name: 'Buyer' })
    await call('GET', '/customers', 403)
    await call('GET', '/order/all', 403)
    await call('POST', '/upload', 403)
    const item = await Product.create({
        title: '+1',
        category: 'test',
        price: 100,
        image: { fileName: '/images/Pill.png' },
    })
    const order = {
        items: [item.id],
        total: 100,
        address: 'Москва',
        phone: '+7 (900) 000 00 00',
        payment: 'card',
        email: account.email,
    }
    await call('POST', '/order', 400, { ...order, comment: 'a'.repeat(2001) })
    await call('POST', '/order', 400, { ...order, phone: '1'.repeat(200) })
    const link = '<a href="https://example.com">Ссылка</a>'
    const created = await call('POST', '/order', 200, {
        ...order,
        comment:
            '<div style="color:red">Текст<br>' + link + '</div><img src="x">',
    })
    const expected = '<div>Текст<br />' + link + '</div>'
    assert.equal(created.data.comment, expected)
    const saved = await call(
        'GET',
        '/order/me/' + created.data.orderNumber,
        200
    )
    assert.equal(saved.data.comment, expected)
    assert.equal(
        (await call('GET', '/order/all/me?search=%2B1', 200)).data.orders
            .length,
        1
    )
    await User.updateOne({ email: account.email }, { roles: ['admin'] })
    const fs = require('node:fs/promises')
    const path = require('node:path')
    const imageDir = path.resolve(__dirname, '../src/public/images')
    const form = new FormData()
    form.append(
        'file',
        new Blob([await fs.readFile(path.join(imageDir, 'Pill.png'))], {
            type: 'image/png',
        }),
        'photo.png'
    )
    const uploadHeaders = new Headers(headers)
    uploadHeaders.delete('Content-Type')
    const upload = await fetch(origin + '/upload', {
        headers: uploadHeaders,
        body: form,
        method: 'POST',
    })
    assert.equal(upload.status, 201)
    const image = await upload.json()
    assert.match(image.fileName, /^\/images\/[a-f0-9-]{36}\.webp$/)
    t.after(() => fs.unlink(path.join(imageDir, path.basename(image.fileName))))
    const photo = await fetch(origin + image.fileName)
    assert.equal(photo.headers.get('content-type'), 'image/webp')
    assert.match(photo.headers.get('cache-control'), /max-age=86400/)
    await photo.arrayBuffer()
    await call('POST', '/product', 201, {
        title: 'Test',
        description: 'Test',
        category: 'test',
        price: 5,
        image,
    })
    await call('GET', '/customers', 200)
    await call('GET', '/order/all?status=new', 200)
    await call('GET', '/order/all?status=unknown', 400)
    await call('POST', '/auth/token', 200)
    await call('POST', '/auth/token', 401)
})
