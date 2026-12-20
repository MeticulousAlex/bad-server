import { isCelebrateError } from 'celebrate'
import { ErrorRequestHandler } from 'express'
import { MulterError } from 'multer'

const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const code =
        isCelebrateError(err) || err instanceof MulterError
            ? 400
            : err.statusCode
    const messages: Record<number, string> = {
        400: 'Некорректные данные',
        401: 'Необходима авторизация',
        403: 'Доступ запрещён',
        404: 'Не найдено',
        409: 'Запись уже существует',
        413: 'Слишком большой запрос',
        415: 'Неподдерживаемый формат',
    }
    if (messages[code])
        return res.status(code).json({ message: messages[code] })
    return res.status(500).json({ message: 'На сервере произошла ошибка' })
}
export default errorHandler
