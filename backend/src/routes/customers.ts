import { Router } from 'express'
import {
    deleteCustomer,
    getCustomerById,
    getCustomers,
    updateCustomer,
} from '../controllers/customers'
import {
    validateId,
    validateCustomers,
    validateProfile,
} from '../middlewares/validations'

const customerRouter = Router()

customerRouter.get('/', validateCustomers, getCustomers)
customerRouter.get('/:id', validateId, getCustomerById)
customerRouter.patch('/:id', validateId, validateProfile, updateCustomer)
customerRouter.delete('/:id', validateId, deleteCustomer)

export default customerRouter
