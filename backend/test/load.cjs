const { once } = require('node:events')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const app = require('../dist/app').default

async function run() {
    await mongoose.connect(
        'mongodb://127.0.0.1:' +
            (process.env.TEST_MONGO_PORT || 27017) +
            '/weblarek_load',
        { serverSelectionTimeoutMS: 3000 }
    )
    const server = app.listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
        const url = 'http://127.0.0.1:' + server.address().port + '/product'
        const counts = {}
        let peak = process.memoryUsage.rss()
        const started = Date.now()
        await Promise.all(
            Array.from({ length: 50 }, async () => {
                for (let i = 0; i < 100; i++) {
                    const res = await fetch(url)
                    counts[res.status] = (counts[res.status] || 0) + 1
                    assert.equal(res.headers.has('x-powered-by'), false)
                    const body = await res.text()
                    assert.doesNotMatch(
                        body,
                        /node_modules|Node\.js|Darwin|Linux|stack trace/i
                    )
                    peak = Math.max(peak, process.memoryUsage.rss())
                }
            })
        )
        console.log({
            counts,
            ms: Date.now() - started,
            peakMiB: Math.round(peak / 1048576),
        })
        assert.deepEqual(counts, { 200: 300, 429: 4700 })
    } finally {
        server.close()
        await mongoose.disconnect()
    }
}
run().catch((error) => {
    console.error(error)
    process.exitCode = 1
})
