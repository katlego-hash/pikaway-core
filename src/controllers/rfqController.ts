import { Response } from 'express';
import prisma from '../utils/prisma.js';
import { AuthRequest } from '../middleware/authMiddleware.js';

export const RFQ_STATUS = {
  OPEN: 'RFQ_OPEN',
  BID_RECEIVED: 'BID_RECEIVED',
  QUOTE_ACCEPTED: 'QUOTE_ACCEPTED',
  ORDER_CREATED: 'ORDER_CREATED',
  CLOSED: 'CLOSED'
};

export const QUOTE_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected'
};

const VAT_RATE = 0.15;

export const createRFQ = async (req: AuthRequest, res: Response) => {
  try {
    const { items } = req.body;
    const buyerCompanyId = req.user?.companyId;

    if (!buyerCompanyId) {
      return res.status(400).json({ message: 'User must be associated with a company' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'RFQ must have at least one item' });
    }

    const rfq = await prisma.rfq.create({
      data: {
        buyerCompanyId,
        status: RFQ_STATUS.OPEN,
        items: {
          create: items.map((item: any) => ({
            productId: item.productId || null,
            productName: item.productName || null,
            quantity: item.quantity,
            targetPrice: item.targetPrice || null,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    return res.status(201).json(rfq);
  } catch (error) {
    console.error('Create RFQ error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const getRFQs = async (req: AuthRequest, res: Response) => {
  try {
    const companyId = req.user?.companyId;
    const role = req.user?.role;

    if (!companyId || !role) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    let rfqs;
    if (role === 'buyer' || role === 'admin') {
      // Buyers see their own RFQs
      rfqs = await prisma.rfq.findMany({
        where: { buyerCompanyId: companyId },
        include: { items: true, quotes: true },
      });
    } else if (role === 'seller') {
      // Sellers see all open RFQs or RFQs where they have bid
      rfqs = await prisma.rfq.findMany({
        where: {
          OR: [
            { status: RFQ_STATUS.OPEN },
            { status: RFQ_STATUS.BID_RECEIVED },
            { quotes: { some: { sellerCompanyId: companyId } } }
          ]
        },
        include: { items: true },
      });
    }

    return res.json(rfqs);
  } catch (error) {
    console.error('Get RFQs error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const submitQuote = async (req: AuthRequest, res: Response) => {
  try {
    const { rfqId } = req.params;
    const { items } = req.body; // Array of { rfqItemId, quotedPrice }
    const sellerCompanyId = req.user?.companyId;

    if (!sellerCompanyId) {
      return res.status(400).json({ message: 'User must be associated with a company' });
    }

    const rfq = await prisma.rfq.findUnique({
      where: { id: rfqId },
      include: { items: true }
    });

    if (!rfq) {
      return res.status(404).json({ message: 'RFQ not found' });
    }

    if (rfq.status !== RFQ_STATUS.OPEN && rfq.status !== RFQ_STATUS.BID_RECEIVED) {
      return res.status(400).json({ message: 'RFQ is not open for bids' });
    }

    // Validate quantities for standard products
    for (const quoteItem of items) {
      const rfqItem = rfq.items.find((i: any) => i.id === quoteItem.rfqItemId);
      if (rfqItem?.productId) {
        const product = await prisma.product.findUnique({ where: { id: rfqItem.productId } });
        if (product && product.minOrderQuantity && rfqItem.quantity < product.minOrderQuantity) {
          return res.status(400).json({ 
            message: `Quantity for product ${product.name} is less than minimum order quantity of ${product.minOrderQuantity}` 
          });
        }
      }
    }

    const quote = await prisma.$transaction(async (tx) => {
      const newQuote = await tx.rfqQuote.create({
        data: {
          rfqId,
          sellerCompanyId,
          status: QUOTE_STATUS.PENDING,
          items: {
            create: items.map((item: any) => ({
              rfqItemId: item.rfqItemId,
              quotedPrice: item.quotedPrice,
            })),
          },
        },
      });

      await tx.rfq.update({
        where: { id: rfqId },
        data: { status: RFQ_STATUS.BID_RECEIVED },
      });

      return newQuote;
    });

    return res.status(201).json(quote);
  } catch (error) {
    console.error('Submit Quote error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const acceptQuote = async (req: AuthRequest, res: Response) => {
  try {
    const { quoteId } = req.params;
    const buyerCompanyId = req.user?.companyId;

    if (!buyerCompanyId) {
      return res.status(400).json({ message: 'User must be associated with a company' });
    }

    const quote = await prisma.rfqQuote.findUnique({
      where: { id: quoteId },
      include: { 
        rfq: { include: { items: true } },
        items: true
      }
    });

    if (!quote) {
      return res.status(404).json({ message: 'Quote not found' });
    }

    if (quote.rfq.buyerCompanyId !== buyerCompanyId) {
      return res.status(403).json({ message: 'Only the RFQ creator can accept quotes' });
    }

    if (quote.rfq.status !== RFQ_STATUS.BID_RECEIVED) {
      return res.status(400).json({ message: 'RFQ is not in a state to accept quotes' });
    }

    const order = await prisma.$transaction(async (tx) => {
      // Update quote status
      await tx.rfqQuote.update({
        where: { id: quoteId },
        data: { status: QUOTE_STATUS.ACCEPTED }
      });

      // Reject other quotes
      await tx.rfqQuote.updateMany({
        where: { rfqId: quote.rfqId, NOT: { id: quoteId } },
        data: { status: QUOTE_STATUS.REJECTED }
      });

      // Update RFQ status
      await tx.rfq.update({
        where: { id: quote.rfqId },
        data: { status: RFQ_STATUS.ORDER_CREATED }
      });

      // Calculate total amount
      let subtotal = 0;
      for (const quoteItem of quote.items) {
        const rfqItem = quote.rfq.items.find((i: any) => i.id === quoteItem.rfqItemId);
        if (rfqItem) {
          subtotal += Number(quoteItem.quotedPrice) * rfqItem.quantity;
        }
      }

      const vatAmount = subtotal * VAT_RATE;
      const totalAmount = subtotal + vatAmount;

      // Create Order
      const newOrder = await tx.order.create({
        data: {
          buyerCompanyId: quote.rfq.buyerCompanyId,
          status: 'PENDING_PAYMENT',
          totalAmount: totalAmount,
          items: {
            create: quote.items.map((quoteItem: any) => {
              const rfqItem = quote.rfq.items.find((i: any) => i.id === quoteItem.rfqItemId);
              return {
                productId: rfqItem?.productId,
                quantity: rfqItem?.quantity || 0,
                priceAtTimeOfOrder: quoteItem.quotedPrice,
                totalPrice: Number(quoteItem.quotedPrice) * (rfqItem?.quantity || 0)
              };
            })
          }
        }
      });

      // Link RFQ to order
      await tx.rfq.update({
        where: { id: quote.rfqId },
        data: { orderId: newOrder.id }
      });

      return newOrder;
    });

    return res.status(201).json(order);
  } catch (error) {
    console.error('Accept Quote error:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};
