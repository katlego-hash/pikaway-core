# Test Plan: B2B Wholesaler Marketplace

## 1. Introduction
This document outlines the testing strategy for the South African Wholesaler Marketplace. The platform connects wholesalers and retailers, facilitating bulk ordering, Request for Quote (RFQ) processes, and B2B-specific payment methods.

## 2. Critical User Journeys

### 2.1 Registration & Verification
- **Retailer Registration**: A retailer signs up, providing company details (VAT, Reg Number).
- **Wholesaler Registration**: A wholesaler signs up, providing company details and undergoes a manual verification process.
- **Admin Verification**: Admin reviews pending registrations and approves/rejects them based on documentation.
- **Login/Auth**: Secure login for different roles (Admin, Buyer, Seller).

### 2.2 Product Browsing & Bulk Ordering
- **Product Discovery**: Searching/filtering products by category, wholesaler, or name.
- **Bulk Discount Calculations**: Verifying that pricing tiers are correctly applied based on quantity.
- **Minimum Order Quantity (MOQ)**: Ensuring users cannot add products to cart if they don't meet the MOQ.
- **Inventory Management**: Checking stock levels and preventing overselling.

### 2.3 Request for Quote (RFQ)
- **Initiating RFQ**: Retailer requests a quote for specific products (possibly custom quantities or prices).
- **Responding to RFQ**: Wholesaler receives RFQ and provides a quote with a custom price.
- **Converting to Order**: Retailer accepts the quote, which creates a formal order.

### 2.4 Payment Processing
- **EFT Payments**: Flow for Electronic Funds Transfer, including reference number generation and manual/semi-automated confirmation.
- **Account Credit**: Allowing retailers with pre-approved credit limits to place orders.
- **Card Payments**: Standard credit/debit card integration.

### 2.5 Escrow & Tracking Lifecycle
- **Escrow Initialization**: Funds are held in escrow upon order confirmation.
- **Funds Secured Webhook**: System receives confirmation from payment provider that funds are held.
- **Shipment Tracking**: Wholesaler updates shipment status; system monitors carrier webhooks for real-time updates.
- **Delivery Verification**: System receives carrier webhook confirming delivery.
- **Inspection Window**: A 72-hour timer starts upon delivery confirmation.
- **Fund Release**: Funds are automatically released to the wholesaler after the 72-hour window expires if no dispute is raised.

## 3. Testing Strategy

### 3.1 Unit Testing
- **Focus**: Business logic, utility functions, and individual React components.
- **Back-end**: Validating pricing tier calculations, VAT calculations, and authorization rules.
- **Front-end**: Component rendering, form validation, and state transitions.

### 3.2 Integration Testing
- **Focus**: Interaction between components, API endpoints, and database.
- **API Tests**: Verifying all REST/GraphQL endpoints return correct status codes and payloads.
- **Database Tests**: Ensuring data integrity, foreign key constraints, and index performance.

### 3.3 End-to-End (E2E) Testing
- **Focus**: Full user journeys in a browser environment.
- **Key Flows**: Registration to Approval, Cart to Checkout (EFT/Credit), RFQ to Order.
- **Escrow Flow**: Payment -> Shipping -> Delivery -> Fund Release (after 72h).

## 4. Tools
- **Unit/Integration (JS/TS)**: `Jest` or `Vitest`.
- **E2E Testing**: `Playwright` (preferred) or `Cypress`.
- **API Testing**: `Supertest` (for backend integration) or `Bruno/Postman`.
- **CI/CD**: GitHub Actions for automated test runs.

## 5. Edge Cases (B2B Specific)

### 5.1 Pricing & Calculations
- **Bulk Discounts**: Ensure the boundary quantities trigger the correct price (e.g., if tier is 10-20, exactly 10 should get the discount).
- **VAT Calculation**: Correct application of 15% VAT (South Africa standard).
- **Mixed Tiers**: Cart containing products with different pricing tiers and MOQs.
- **RFQ-to-Order Conversion Accuracy**: Verify that the final order price, VAT, and totals exactly match the accepted quote, especially when tier pricing or MOQs are involved in the original RFQ.

### 5.2 Business Logic
- **Unverified Users**: Retailers should be restricted from placing orders until verified.
- **Credit Limits**: Attempting to place an order that exceeds the company's remaining account credit.
- **RFQ Expiry**: Handling quotes that are no longer valid.
- **Multi-Seller Orders**: Cart containing items from multiple wholesalers (handling shipping separately).

### 5.3 Technical Edge Cases
- **Concurrent RFQ Responses**: Handling multiple wholesalers responding to the same RFQ.
- **Payment Timeouts**: Handling cases where an EFT is initiated but not completed.
- **Loadshedding Resilience**: Validate that the system handles long webhook timeouts, intermittent connectivity, and automated retries for warehouse/inventory updates and payment notifications.

### 5.4 Escrow & Logistics
- **Inspection Window Disputes**: Retailer raises a dispute during the 72-hour window, pausing the fund release.
- **Late Delivery**: Handling orders that exceed estimated delivery dates without carrier confirmation.
- **Invalid Tracking**: Wholesaler provides a tracking number that cannot be verified by the carrier API.
- **Concurrent Status Updates**: Handling multiple webhooks arriving out of order (e.g., 'Out for Delivery' after 'Delivered').
- **Partial Delivery**: Scenarios where only part of a bulk order (e.g., partial pallet) arrives. Validate system behavior for partial fund release, remaining escrow hold, and dispute flagging within the inspection window.

## 6. Acceptance Criteria
- 100% pass rate on all E2E critical path tests.
- Minimum 80% code coverage for backend business logic.
- All high-priority bugs resolved before release.
- Performance: Checkout process completes within 3 seconds under normal load.
