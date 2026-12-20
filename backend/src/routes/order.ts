import { Router } from 'express'
import {
    createOrder,
    deleteOrder,
    getOrderByNumber,
    getOrderCurrentUserByNumber,
    getOrders,
    getOrdersCurrentUser,
    updateOrder,
} from '../controllers/order'
import { roleGuardMiddleware } from '../middlewares/auth'
import {
    validateOrderBody,
    validateOrders,
    validateId,
    validateStatus,
    validateNumber,
} from '../middlewares/validations'
import { Role } from '../models/user'

const orderRouter = Router()

orderRouter.post('/', validateOrderBody, createOrder)
orderRouter.get(
    '/all',
    roleGuardMiddleware(Role.Admin),
    validateOrders,
    getOrders
)
orderRouter.get('/all/me', validateOrders, getOrdersCurrentUser)
orderRouter.get(
    '/:orderNumber',
    validateNumber,
    roleGuardMiddleware(Role.Admin),
    getOrderByNumber
)
orderRouter.get('/me/:orderNumber', validateNumber, getOrderCurrentUserByNumber)
orderRouter.patch(
    '/:orderNumber',
    validateNumber,
    roleGuardMiddleware(Role.Admin),
    validateStatus,
    updateOrder
)

orderRouter.delete(
    '/:id',
    roleGuardMiddleware(Role.Admin),
    validateId,
    deleteOrder
)

export default orderRouter
