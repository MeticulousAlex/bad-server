import { NextFunction, Request, Response } from 'express'
import { QueryFilter } from 'mongoose'
import escapeRegExp from '../utils/escapeRegExp'
import NotFoundError from '../errors/not-found-error'
import Order from '../models/order'
import User, { IUser } from '../models/user'

// eslint-disable-next-line max-len
// Get GET /customers?page=2&limit=5&sort=totalAmount&order=desc&registrationDateFrom=2023-01-01&registrationDateTo=2023-12-31&lastOrderDateFrom=2023-01-01&lastOrderDateTo=2023-12-31&totalAmountFrom=100&totalAmountTo=1000&orderCountFrom=1&orderCountTo=10
export const getCustomers = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const {
            page = 1,
            limit = 10,
            sortField = 'createdAt',
            sortOrder = 'desc',
            registrationDateFrom,
            registrationDateTo,
            lastOrderDateFrom,
            lastOrderDateTo,
            totalAmountFrom,
            totalAmountTo,
            orderCountFrom,
            orderCountTo,
            search,
        } = req.query

        const filters: QueryFilter<Partial<IUser>> = {}

        if (registrationDateFrom || registrationDateTo) {
            const range: { $gte?: Date; $lte?: Date } = {}
            if (registrationDateFrom)
                range.$gte = new Date(String(registrationDateFrom))
            if (registrationDateTo)
                range.$lte = new Date(String(registrationDateTo))
            range.$lte?.setUTCHours(23, 59, 59, 999)
            filters.createdAt = range
        }
        if (lastOrderDateFrom || lastOrderDateTo) {
            const range: { $gte?: Date; $lte?: Date } = {}
            if (lastOrderDateFrom)
                range.$gte = new Date(String(lastOrderDateFrom))
            if (lastOrderDateTo) range.$lte = new Date(String(lastOrderDateTo))
            range.$lte?.setUTCHours(23, 59, 59, 999)
            filters.lastOrderDate = range
        }
        if (totalAmountFrom || totalAmountTo) {
            const range: { $gte?: number; $lte?: number } = {}
            if (totalAmountFrom) range.$gte = Number(totalAmountFrom)
            if (totalAmountTo) range.$lte = Number(totalAmountTo)

            filters.totalAmount = range
        }
        if (orderCountFrom || orderCountTo) {
            const range: { $gte?: number; $lte?: number } = {}
            if (orderCountFrom) range.$gte = Number(orderCountFrom)
            if (orderCountTo) range.$lte = Number(orderCountTo)

            filters.orderCount = range
        }
        if (search) {
            const searchRegex = new RegExp(escapeRegExp(String(search)), 'i')
            const orders = await Order.find(
                {
                    $or: [{ deliveryAddress: searchRegex }],
                },
                '_id'
            )

            const orderIds = orders.map((order) => order._id)

            filters.$or = [
                { name: searchRegex },
                { lastOrder: { $in: orderIds } },
            ]
        }

        const sort: { [key: string]: 1 | -1 } = {}

        if (sortField && sortOrder) {
            sort[sortField as string] = sortOrder === 'desc' ? -1 : 1
        }

        const options = {
            sort,
            skip: (Number(page) - 1) * Number(limit),
            limit: Number(limit),
        }

        const users = await User.find(filters, null, options).populate([
            'orders',
            {
                path: 'lastOrder',
                populate: {
                    path: 'products',
                },
            },
            {
                path: 'lastOrder',
                populate: {
                    path: 'customer',
                },
            },
        ])

        const totalUsers = await User.countDocuments(filters)
        const totalPages = Math.ceil(totalUsers / Number(limit))

        res.status(200).json({
            customers: users,
            pagination: {
                totalUsers,
                totalPages,
                currentPage: Number(page),
                pageSize: Number(limit),
            },
        })
    } catch (error) {
        next(error)
    }
}

// Get /customers/:id
export const getCustomerById = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const user = await User.findById(req.params.id).populate([
            'orders',
            'lastOrder',
        ])
        res.status(200).json(user)
    } catch (error) {
        next(error)
    }
}

// Patch /customers/:id
export const updateCustomer = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const updatedUser = await User.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            { runValidators: true, returnDocument: 'after' }
        )
            .orFail(
                () =>
                    new NotFoundError(
                        'Пользователь по заданному id отсутствует в базе'
                    )
            )
            .populate(['orders', 'lastOrder'])
        res.status(200).json(updatedUser)
    } catch (error) {
        next(error)
    }
}

// Delete /customers/:id
export const deleteCustomer = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const deletedUser = await User.findByIdAndDelete(req.params.id).orFail(
            () =>
                new NotFoundError(
                    'Пользователь по заданному id отсутствует в базе'
                )
        )
        res.status(200).json(deletedUser)
    } catch (error) {
        next(error)
    }
}
