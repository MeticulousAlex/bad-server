import { randomUUID } from 'crypto'
import { join } from 'path'
import sharp from 'sharp'
import { RequestHandler } from 'express'
import BadRequestError from '../errors/bad-request-error'

export const uploadFile: RequestHandler = async (req, res, next) => {
    const invalid = new BadRequestError('Некорректное изображение')
    if (!req.file || req.file.size <= 2 * 1024) return next(invalid)
    const { buffer, originalname, mimetype } = req.file
    const fileName = `/images/${randomUUID()}.webp`
    try {
        const image = sharp(buffer, { limitInputPixels: 16000000 })
        const { format } = await image.metadata()
        if (mimetype !== `image/${format}`) return next(invalid)
        await image
            .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
            .webp()
            .toFile(join(__dirname, '../../src/public', fileName))
        return res.status(201).json({ fileName, originalName: originalname })
    } catch {
        return next(invalid)
    }
}
