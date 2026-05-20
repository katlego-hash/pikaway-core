import { Router } from 'express';
import { createRFQ, getRFQs, submitQuote, acceptQuote } from '../controllers/rfqController.js';
import { authenticate, authorize } from '../middleware/authMiddleware.js';

const router = Router();

// Buyer: Create RFQ
router.post('/', authenticate, authorize(['admin', 'buyer']), createRFQ);

// Buyer & Seller: Get RFQs
router.get('/', authenticate, getRFQs);

// Seller: Submit quote
router.post('/:rfqId/quotes', authenticate, authorize(['admin', 'seller']), submitQuote);

// Buyer: Accept quote
router.post('/quotes/:quoteId/accept', authenticate, authorize(['admin', 'buyer']), acceptQuote);

export default router;
