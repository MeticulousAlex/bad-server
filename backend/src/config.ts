import { randomBytes } from 'crypto'
import { CookieOptions } from 'express'

export const {
    PORT = '3000',
    DB_ADDRESS = 'mongodb://127.0.0.1:27017/weblarek',
} = process.env
export const ACCESS_TOKEN = {
    secret:
        process.env.AUTH_ACCESS_TOKEN_SECRET || randomBytes(32).toString('hex'),
    expiry: 600,
}
export const cookieOptions: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
}
export const REFRESH_TOKEN = {
    secret:
        process.env.AUTH_REFRESH_TOKEN_SECRET ||
        randomBytes(32).toString('hex'),
    expiry: 604800,
    cookie: {
        name: 'refreshToken',
        options: { ...cookieOptions, maxAge: 604800000 },
    },
}
