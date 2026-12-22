import { Joi, celebrate } from 'celebrate'
import sanitizeHtml from 'sanitize-html'

export enum PaymentType {
    Card = 'card',
    Online = 'online',
}
export const phoneRegExp = /^\+?[\d ()-]{7,24}$/
const phone = Joi.string()
    .trim()
    .max(25)
    .pattern(phoneRegExp)
    .replace(/[ ()-]/g, '')
    .pattern(/^\+?\d{7,15}$/)
const text = (max: number) =>
    Joi.string()
        .trim()
        .max(max)
        .custom((value: string, helpers) =>
            value.includes(String.fromCharCode(0))
                ? helpers.error('string.invalid')
                : value
        )
        .pattern(/[<>]/, { invert: true })
const email = text(254).email()
const name = text(30).min(2)
const password = Joi.string().min(6).max(72, 'utf8').required()
const id = Joi.string().hex().length(24).required()
const amount = Joi.number().integer().min(0).max(1e12)
const status = Joi.string().valid('new', 'completed', 'cancelled', 'delivering')
const body = (fields: Joi.SchemaMap) =>
    celebrate({ body: Joi.object(fields).min(1).required() })

export const validateAuthentication = body({
    email: email.required(),
    password,
})
export const validateUserBody = body({
    email: email.required(),
    password,
    name,
})
export const validateProfile = body({ email, name, phone })
export const validateStatus = body({ status: status.required() })
export const validateId = celebrate({ params: Joi.object({ id }) })
export const validateObjId = celebrate({
    params: Joi.object({ productId: id }),
})
export const validateNumber = celebrate({
    params: Joi.object({
        orderNumber: Joi.string()
            .pattern(/^[1-9]\d{0,11}$/)
            .required(),
    }),
})
export const validateOrderBody = body({
    items: Joi.array().items(id).min(1).max(100).required(),
    payment: Joi.string()
        .valid(...Object.values(PaymentType))
        .required(),
    email: email.required(),
    phone: phone.required(),
    address: text(300).required(),
    total: amount.required(),
    comment: Joi.string()
        .max(2000)
        .allow('')
        .custom((value: string) =>
            sanitizeHtml(value, {
                allowedTags: ['a', 'br', 'div', 'p'],
                allowedAttributes: { a: ['href'] },
                allowedSchemes: ['http', 'https'],
                allowProtocolRelative: false,
                nestingLimit: 20,
            })
        ),
})

const product = Joi.object({
    title: text(30).min(2),
    category: text(50),
    description: text(3000),
    price: amount.max(1e10).allow(null),
    image: Joi.object({
        fileName: Joi.string()
            .pattern(/^\/images\/[a-f0-9-]{36}\.webp$/)
            .required(),
        originalName: text(200).required(),
    }),
})
    .min(1)
    .required()
export const validateProductBody = celebrate({
    body: product.fork(['title', 'category', 'description', 'image'], (field) =>
        field.required()
    ),
})
export const validateProductUpdateBody = celebrate({ body: product })

const pagination = {
    page: Joi.number().integer().min(1).max(10000),
    limit: Joi.number().integer().min(1).max(100),
}
const date = Joi.string().max(32).isoDate().empty('')
const filters = {
    ...pagination,
    limit: Joi.number()
        .integer()
        .min(1)
        .custom((value: number) => Math.min(value, 10)),
    search: text(80).empty(''),
    sortOrder: Joi.string().valid('asc', 'desc'),
    totalAmountFrom: amount.empty(''),
    totalAmountTo: amount.empty(''),
}
export const validateProducts = celebrate({ query: Joi.object(pagination) })
export const validateOrders = celebrate({
    query: Joi.object({
        ...filters,
        status: status.empty(''),
        orderDateFrom: date,
        orderDateTo: date,
        sortField: Joi.string().valid(
            'createdAt',
            'orderNumber',
            'status',
            'totalAmount'
        ),
    }),
})
export const validateCustomers = celebrate({
    query: Joi.object({
        ...filters,
        registrationDateFrom: date,
        registrationDateTo: date,
        lastOrderDateFrom: date,
        lastOrderDateTo: date,
        orderCountFrom: amount.empty(''),
        orderCountTo: amount.empty(''),
        sortField: Joi.string().valid(
            'createdAt',
            'name',
            'email',
            'lastOrderDate',
            'totalAmount',
            'orderCount'
        ),
    }),
})
