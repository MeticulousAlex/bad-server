import 'dotenv/config'
import { randomBytes } from 'crypto'
import mongoose from 'mongoose'
import { DB_ADDRESS } from './config'
import User, { Role } from './models/user'

async function createDemo(name: string, email: string, role: Role) {
    const existing = await User.findOne({ email }).select('+password')
    if (existing && !/^[a-f0-9]{32}$/i.test(existing.password)) {
        console.log(`${email} уже существует. Пароль не изменён.`)
        return
    }
    const user = existing || new User({ name, email, roles: [role] })
    const password = randomBytes(18).toString('base64url')
    user.password = password
    user.tokens = []
    await user.save()
    console.log(`${email} — ${password}`)
}

async function seed() {
    await mongoose.connect(DB_ADDRESS)
    try {
        await createDemo('Admin', 'admin@mail.ru', Role.Admin)
        await createDemo('First Customer', 'user1@mail.ru', Role.Customer)
    } finally {
        await mongoose.disconnect()
    }
}

seed().catch(() => {
    console.error('Ошибка создания учебных пользователей')
    process.exitCode = 1
})
