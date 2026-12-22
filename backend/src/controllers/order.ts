import { NextFunction, Request, Response } from 'express'
import { QueryFilter, Error as MongooseError } from 'mongoose'
import escapeRegExp from '../utils/escapeRegExp'
import BadRequestError from '../errors/bad-request-error'
import NotFoundError from '../errors/not-found-error'
import Order, { IOrder } from '../models/order'
import Product, { IProduct } from '../models/product'

function listOrders(ownOnly: boolean) {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {
                page = 1,
                limit = ownOnly ? 5 : 10,
                sortField = 'createdAt',
                sortOrder = 'desc',
                status,
                totalAmountFrom,
                totalAmountTo,
                orderDateFrom,
                orderDateTo,
                search,
            } = req.query
            const filters: QueryFilter<IOrder> = {}
            if (ownOnly) filters.customer = res.locals.user._id
            if (status) filters.status = String(status)
            if (totalAmountFrom || totalAmountTo) {
                const range: { $gte?: number; $lte?: number } = {}
                if (totalAmountFrom) range.$gte = Number(totalAmountFrom)
                if (totalAmountTo) range.$lte = Number(totalAmountTo)

                filters.totalAmount = range
            }
            if (orderDateFrom || orderDateTo) {
                const range: { $gte?: Date; $lte?: Date } = {}
                if (orderDateFrom) range.$gte = new Date(String(orderDateFrom))
                if (orderDateTo) range.$lte = new Date(String(orderDateTo))
                range.$lte?.setUTCHours(23, 59, 59, 999)
                filters.createdAt = range
            }
            if (search) {
                const ids = await Product.find({
                    title: new RegExp(escapeRegExp(String(search)), 'i'),
                }).distinct('_id')
                filters.$or = [{ products: { $in: ids } }]
                if (Number.isSafeInteger(Number(search)))
                    filters.$or.push({ orderNumber: Number(search) })
            }
            const orders = await Order.find(filters)
                .sort({ [String(sortField)]: sortOrder === 'desc' ? -1 : 1 })
                .skip((Number(page) - 1) * Number(limit))
                .limit(Number(limit))
                .populate(['products', 'customer'])
            const totalOrders = await Order.countDocuments(filters)
            res.json({
                orders,
                pagination: {
                    totalOrders,
                    totalPages: Math.ceil(totalOrders / Number(limit)),
                    currentPage: Number(page),
                    pageSize: Number(limit),
                },
            })
        } catch (error) {
            next(error)
        }
    }
}
export const getOrders = listOrders(false)
export const getOrdersCurrentUser = listOrders(true)

// Get order by ID
export const getOrderByNumber = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const order = await Order.findOne({
            orderNumber: Number(req.params.orderNumber),
        })
            .populate(['customer', 'products'])
            .orFail(
                () =>
                    new NotFoundError(
                        'Заказ по заданному id отсутствует в базе'
                    )
            )
        return res.status(200).json(order)
    } catch (error) {
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID заказа'))
        }
        return next(error)
    }
}

export const getOrderCurrentUserByNumber = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const userId = res.locals.user._id
    try {
        const order = await Order.findOne({
            orderNumber: Number(req.params.orderNumber),
        })
            .populate(['customer', 'products'])
            .orFail(
                () =>
                    new NotFoundError(
                        'Заказ по заданному id отсутствует в базе'
                    )
            )
        if (!order.customer._id.equals(userId)) {
            // Если нет доступа не возвращаем 403, а отдаем 404
            return next(
                new NotFoundError('Заказ по заданному id отсутствует в базе')
            )
        }
        return res.status(200).json(order)
    } catch (error) {
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID заказа'))
        }
        return next(error)
    }
}

// POST /product
export const createOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const basket: IProduct[] = []
        const products = await Product.find<IProduct>({
            _id: { $in: req.body.items },
        })
        const userId = res.locals.user._id
        const { address, payment, phone, total, email, items, comment } =
            req.body

        items.forEach((id: string) => {
            const product = products.find((p) => p._id.equals(id))
            if (!product) {
                throw new BadRequestError(`Товар с id ${id} не найден`)
            }
            if (product.price === null) {
                throw new BadRequestError(`Товар с id ${id} не продается`)
            }
            return basket.push(product)
        })
        const totalBasket = basket.reduce((a, c) => a + c.price, 0)
        if (totalBasket !== total) {
            return next(new BadRequestError('Неверная сумма заказа'))
        }

        const newOrder = new Order({
            totalAmount: total,
            products: items,
            payment,
            phone,
            email,
            comment,
            customer: userId,
            deliveryAddress: address,
        })
        const populateOrder = await newOrder.populate(['customer', 'products'])
        await populateOrder.save()

        return res.status(200).json(populateOrder)
    } catch (error) {
        if (error instanceof MongooseError.ValidationError) {
            return next(new BadRequestError(error.message))
        }
        return next(error)
    }
}

// Update an order
export const updateOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const { status } = req.body
        const updatedOrder = await Order.findOneAndUpdate(
            { orderNumber: Number(req.params.orderNumber) },
            { status },
            { returnDocument: 'after', runValidators: true }
        )
            .orFail(
                () =>
                    new NotFoundError(
                        'Заказ по заданному id отсутствует в базе'
                    )
            )
            .populate(['customer', 'products'])
        return res.status(200).json(updatedOrder)
    } catch (error) {
        if (error instanceof MongooseError.ValidationError) {
            return next(new BadRequestError(error.message))
        }
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID заказа'))
        }
        return next(error)
    }
}

// Delete an order
export const deleteOrder = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const deletedOrder = await Order.findByIdAndDelete(req.params.id)
            .orFail(
                () =>
                    new NotFoundError(
                        'Заказ по заданному id отсутствует в базе'
                    )
            )
            .populate(['customer', 'products'])
        return res.status(200).json(deletedOrder)
    } catch (error) {
        if (error instanceof MongooseError.CastError) {
            return next(new BadRequestError('Передан не валидный ID заказа'))
        }
        return next(error)
    }
}
