-- South African Wholesaler Marketplace Schema

-- Companies Table
CREATE TABLE companies (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    registration_number VARCHAR(100) UNIQUE,
    vat_number VARCHAR(100) UNIQUE,
    company_type VARCHAR(50) NOT NULL, -- 'wholesaler', 'retailer'
    verification_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
    address TEXT,
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL, -- 'admin', 'buyer', 'seller'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Categories Table
CREATE TABLE categories (
    id UUID PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    parent_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Products Table
CREATE TABLE products (
    id UUID PRIMARY KEY,
    seller_company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    sku VARCHAR(100) UNIQUE,
    min_order_quantity INTEGER DEFAULT 1,
    unit VARCHAR(50) DEFAULT 'unit', -- 'box', 'pallet', 'unit'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Product Pricing Tiers Table
CREATE TABLE product_pricing_tiers (
    id UUID PRIMARY KEY,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    min_quantity INTEGER NOT NULL,
    price_per_unit DECIMAL(12, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Orders Table
CREATE TABLE orders (
    id UUID PRIMARY KEY,
    buyer_company_id UUID REFERENCES companies(id),
    status VARCHAR(50) DEFAULT 'PENDING_PAYMENT', -- 'PENDING_PAYMENT', 'FUNDS_HELD', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'DISPUTED'
    total_amount DECIMAL(12, 2) NOT NULL,
    shipping_address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Order Items Table
CREATE TABLE order_items (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id),
    quantity INTEGER NOT NULL,
    price_at_time_of_order DECIMAL(12, 2) NOT NULL,
    total_price DECIMAL(12, 2) NOT NULL
);

-- Request for Quote (RFQ) Table
CREATE TABLE rfqs (
    id UUID PRIMARY KEY,
    buyer_company_id UUID REFERENCES companies(id),
    status VARCHAR(50) DEFAULT 'open', -- 'open', 'responded', 'closed', 'converted_to_order'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- RFQ Items Table
CREATE TABLE rfq_items (
    id UUID PRIMARY KEY,
    rfq_id UUID REFERENCES rfqs(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id), -- Optional if it's a standard product
    product_name VARCHAR(255), -- If not a standard product
    quantity INTEGER NOT NULL,
    target_price DECIMAL(12, 2)
);

-- Payments Table
CREATE TABLE payments (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id),
    amount DECIMAL(12, 2) NOT NULL,
    payment_method VARCHAR(50), -- 'eft', 'card', 'account_credit'
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'refunded'
    transaction_reference VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Escrow Transactions Table
CREATE TABLE escrow_transactions (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    external_escrow_id VARCHAR(255),
    payment_method VARCHAR(50),
    funds_secured BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Order Tracking Table
CREATE TABLE order_tracking (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    carrier VARCHAR(100),
    tracking_number VARCHAR(255),
    carrier_tracker_id VARCHAR(255),
    delivery_status VARCHAR(50),
    last_checked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Shipments Table
CREATE TABLE shipments (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id),
    courier_name VARCHAR(255),
    tracking_number VARCHAR(255),
    status VARCHAR(50) DEFAULT 'preparing', -- 'preparing', 'in_transit', 'out_for_delivery', 'delivered'
    estimated_delivery_at TIMESTAMP WITH TIME ZONE,
    shipped_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_products_seller ON products(seller_company_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_users_company ON users(company_id);
CREATE INDEX idx_orders_buyer ON orders(buyer_company_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_rfqs_buyer ON rfqs(buyer_company_id);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_shipments_order ON shipments(order_id);
CREATE INDEX idx_escrow_order ON escrow_transactions(order_id);
CREATE INDEX idx_tracking_order ON order_tracking(order_id);
