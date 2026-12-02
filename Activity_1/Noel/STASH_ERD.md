# STASH database tables

The six MongoDB collections are **users**, **products**, **orders**, **images**, **rewards**, and **activitylogs**. Solid lines show embedded records. Dotted lines show stored references. The address box describes a reusable structure. Each individual address belongs to one user or one order.

```mermaid
erDiagram
    users |o..o{ products : "createdBy (seller)"
    users ||..o{ orders : "user (buyer)"
    users ||..o{ images : owner
    users |o..o{ activitylogs : user
    orders ||--|{ order_item : items
    orders ||--o{ shipment : shipments
    products ||..o{ order_item : product
    users |o..o{ order_item : "seller at purchase"
    users |o..o{ shipment : seller
    users |o--o| address : "embeds profile address"
    orders |o--o| address : "embeds delivery snapshot"
    users {
        String name
        String email UK
        String passwordHash
        String role
        Number points
        Document address
        Date lastLoginAt
        Boolean deletionPending
        Date deletedAt
        ObjectId _id PK
        Date createdAt
        Date updatedAt
    }
    products {
        String name
        String slug UK
        String description
        String category
        String rarity
        Number price
        Number stock
        Number baseStock
        Boolean autoRestock
        String imageUrl
        String status
        Number heat
        Boolean blackTier
        Boolean isActive
        Boolean isHotDrop
        Date dropStartsAt
        Date dropEndsAt
        ObjectId createdBy FK
        ObjectId _id PK
        Date createdAt
        Date updatedAt
    }
    orders {
        ObjectId user FK
        DocumentArray items
        Document deliveryAddress
        DocumentArray shipments
        Number subtotal
        Number brokerageFee
        Number total
        String status
        String paymentStatus
        String fulfillmentStatus
        String transactionId
        String brokerId
        Date estimatedDeliveryAt
        Number pointsEarned
        ObjectId _id PK
        Date createdAt
        Date updatedAt
    }
    images {
        Buffer data
        String contentType
        Number size
        ObjectId owner FK
        ObjectId _id PK
        Date createdAt
    }
    rewards {
        String name
        String description
        Number pointsRequired
        ObjectId _id PK
    }
    activitylogs {
        ObjectId user FK
        String sessionId
        String action
        String entityType
        String entityId
        String path
        Mixed metadata
        String ip
        String userAgent
        Date createdAt
        ObjectId _id PK
    }
    order_item {
        ObjectId product FK
        ObjectId seller FK
        String name
        String status
        Number unitPrice
        Number qty
        ObjectId _id PK
    }
    shipment {
        ObjectId seller FK
        String status
        String courier
        String trackingNumber
        Date shippedAt
        Date deliveredAt
        ObjectId _id PK
    }
    address {
        String recipient
        String phone
        String street
        String city
        String province
        String postalCode
    }
```

## How to read the checkout relationships

- A buyer places an order with one or more items. Each item stores the product reference, seller at checkout, name, quantity, and price so receipts can show historical purchases after listings change. MongoDB references can outlive the referenced account or product.
- Checkout copies the delivery address and groups items into shipments by seller. Items and shipments belong to the order. Older orders can lack shipment and address records.
- A product stores its picture in `imageUrl`. An uploaded image has an owner, but the product field is a URL string.
- Rewards define point thresholds. The account stores its points. The shopping cart uses browser storage.
