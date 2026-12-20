import 'dotenv/config'
import { randomBytes } from 'crypto'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import mongoose from 'mongoose'
import path from 'path'
import { DB_ADDRESS, PORT, cookieOptions } from './config'
import errorHandler from './middlewares/error-handler'
import routes from './routes'

const app = express()
app.disable('x-powered-by')
app.set('query parser', 'simple')
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Cache-Control', 'no-store')
    next()
})
app.use(cors({ origin: process.env.ORIGIN_ALLOW || false, credentials: true }))
const throttle = (limit: number) =>
    rateLimit({
        windowMs: 60000,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        message: { message: 'Слишком много запросов' },
    })
app.use(throttle(300))
app.use(['/auth/login', '/auth/register', '/upload'], throttle(20))
app.use(
    '/images',
    express.static(path.resolve(__dirname, '../src/public/images'), {
        index: false,
        redirect: false,
        setHeaders: (res) =>
            res.setHeader('Cache-Control', 'public, max-age=86400'),
    })
)
app.use(cookieParser(randomBytes(32).toString('hex')))
app.get('/auth/csrf', (req, res) => {
    const token = req.signedCookies.csrf || randomBytes(32).toString('hex')
    res.cookie('csrf', token, { ...cookieOptions, signed: true }).json({
        token,
    })
})
app.use((req, res, next) => {
    if (
        !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
        (!req.signedCookies.csrf ||
            req.get('X-CSRF-Token') !== req.signedCookies.csrf)
    ) {
        return res.status(403).json({ message: 'Неверный CSRF-токен' })
    }
    return next()
})
app.use(express.json({ limit: '32kb', inflate: false }))
app.use(routes)
app.use(errorHandler)

if (require.main === module) {
    mongoose
        .connect(DB_ADDRESS)
        .then(() => app.listen(Number(PORT)))
        .catch(() => {
            console.error('Не удалось запустить сервер')
            process.exitCode = 1
        })
}
export default app
