



---

### Complete Single-Block Document (STS Backend + VS Code React + MySQL + Flows)

```markdown
# Quickks — Complete System Architecture, Flows & MySQL Guide

- **Backend (Spring STS):** Java, Spring Boot (`com.solution.in`), Spring Security (JWT + OTP), WebSocket (STOMP), Spring Data JPA, Razorpay
- **Frontend (VS Code):** React (TypeScript), Feature-Based Architecture, Axios JWT Interceptor, STOMP Client, Razorpay Checkout
- **Database:** MySQL

---

## 1. Full-Stack System Architecture Diagram

```mermaid
flowchart TB
    subgraph FE["Frontend (VS Code - React)"]
        FE_UI["Auth, Customer, Provider & Admin Modules"]
        FE_Infra["Axios JWT Client, STOMP Client & Razorpay SDK"]
    end

    subgraph BE["Backend (Spring STS - Spring Boot)"]
        BE_Sec["SecurityConfig, JwtAuthFilter, AuthRateLimitFilter & WebSocketAuthInterceptor"]
        BE_API["Controllers (20+), DTOs, Mapper & GlobalExceptionHandler"]
        BE_Biz["Services / ServiceImpl, ProviderSelector, GeospatialUtils & BookingSpecification"]
        BE_Data["Entities, Enums & Repositories"]
    end

    subgraph DB_EXT["MySQL & External Systems"]
        MySQL[("MySQL Database")]
        Razorpay["Razorpay Gateway"]
        Comm["Email / SMS / WhatsApp (intrgratin)"]
        AI["External AI Service"]
    end

    FE_UI --> FE_Infra
    FE_Infra -->|"REST + JWT"| BE_Sec --> BE_API
    FE_Infra <-->|"WebSocket / STOMP"| BE_Sec
    BE_API --> BE_Biz --> BE_Data <--> MySQL
    BE_Biz <--> Razorpay
    BE_Biz --> Comm
    BE_Biz <--> AI
    BE_API -.->|"ErrorResponse"| BE_Sec

```

---

## 2. End-to-End Operational Flowchart

```mermaid
flowchart LR
    subgraph Client["React App (VS Code)"]
        U1(["Start"]) --> U2["Login / Register / OTP"]
        U2 --> U3{"Role?"}
        U3 -->|"CUSTOMER"| U4["Browse Services & Geo Location"]
        U4 --> U5["Create Booking"]
        U5 --> U6{"Online Payment?"}
        U6 -->|"Yes"| U7["Razorpay Checkout"]
        U7 --> U8["Live STOMP Updates"]
        U6 -->|"No / Later"| U8
        U8 --> U9["Rate / Raise Complaint"]
        U3 -->|"PROVIDER"| U10["Accept & Update Job Status"]
        U3 -->|"ADMIN"| U11["Manage Platform & AI"]
    end

    subgraph Server["Spring Boot API (STS)"]
        S1["RateLimit & JwtAuthFilter"]
        S2["AuthController (Issue JWT)"]
        S3["ProviderSelector & GeospatialUtils"]
        S4["BookingServiceImpl"]
        S5["PaymentServiceImpl (Razorpay Verify)"]
        S6["Notification & WebSocketController"]
        S7["Complaint / Admin / AiService"]
        S8["GlobalExceptionHandler"]
    end

    subgraph Storage["MySQL & External"]
        D1[("MySQL Tables")]
        D2["Razorpay API"]
        D3["Email / SMS / WhatsApp"]
        D4["AI Engine"]
    end

    U2 -->|"POST /auth"| S1 --> S2 -->|"JWT + Role"| U3
    U4 -->|"GET /providers"| S1 --> S3 <--> D1 --> U5
    U5 -->|"POST /bookings"| S1 --> S4 -->|"Save PENDING"| D1 --> U6
    U7 -->|"Verify Payment"| S1 --> S5 <--> D2
    S5 -->|"CONFIRMED"| S4 --> D1
    S4 --> S6 --> D3
    S6 -->|"STOMP Push"| U8
    U10 -->|"PATCH Status"| S1 --> S4 <--> D1 --> U8
    U9 & U11 -->|"REST Calls"| S1 --> S7 <--> D1
    S7 <--> D4
    S5 -.->|"Error"| S8 -.-> U7

```

---

## 3. Backend Structure (Spring STS — `com.solution.in`)

* **`config`, `filter`, `securitis`:** `SecurityConfig`, `JwtAuthFilter`, `JwtTokenProvider`, `JwtUtil`, `UserPrincipal`, `UserSecurity`, `CorsConfig`, `AuthRateLimitFilter`, `WebSocketConfig`, `WebSocketSecurityConfig`, `WebSocketAuthInterceptor`, `AuthChannelInterceptor`, `StompErrorHandler`, `RazorpayConfig`, `AsyncConfig`, `OpenApiConfig`, `DataInitializer`.
* **`controllers`, `DTOs`, `Mapper`:** REST & STOMP controllers (`AuthController`, `BookingController`, `BookingHistoryController`, `PaymentController`, `ProviderController`, `CustomerController`, `UserController`, `ComplaintController`, `NotificationController`, `WebSocketController`, `AiController`, `AdminController`, plus public/info/health/sitemap controllers), DTOs, and `ProviderProfileMapper`.
* **`services`, `servicesImpl`, `algrthm`, `Utils`, `intrgratin`:** Service interfaces & implementations, `ProviderSelector`, `GeospatialUtils`, and `WhatsAppService`.
* **`Entities`, `Enums`, `repositries`, `spcfcation`:** `User`, `ProviderProfile`, `Booking`, `Payment`, `Complaint`, `Notification`, enums, JPA repositories, and `BookingSpecification`.
* **`excption`:** `GlobalExceptionHandler`, custom exceptions, and `ErrorResponse`.

---

## 4. Frontend Structure (VS Code — React)

```text
src/
├── app/
│   ├── App.tsx
│   ├── router/                   # ProtectedRoute, RoleRoute (CUSTOMER / PROVIDER / ADMIN)
│   └── store/                    # Auth/session state & query client
├── features/
│   ├── auth/                     # Login, Register, Phone OTP, JWT token handling
│   ├── bookings/                 # Booking creation, status flow, history, filters
│   ├── providers/                # Geo search, provider selection, provider dashboard
│   ├── payments/                 # Razorpay order, modal checkout, payment verification
│   ├── notifications/            # STOMP WebSocket client & live notifications
│   ├── complaints/               # Complaint submission & status tracking
│   └── admin/                    # Admin stats, approvals, announcements, AI features
├── shared/
│   ├── api/                      # Axios JWT interceptor & STOMP connection setup
│   ├── components/               # Reusable UI & ErrorBoundary
│   ├── hooks/                    # useGeolocation, useDebounce
│   ├── types/                    # DTO & Enum types matching Spring Boot
│   └── utils/                    # Formatters & storage helpers
└── pages/
    ├── HomePage.tsx
    ├── AuthPage.tsx
    ├── CustomerDashboardPage.tsx
    ├── ProviderDashboardPage.tsx
    └── AdminDashboardPage.tsx

```

---

## 5. MySQL Database ER Diagram & DDL

```mermaid
erDiagram
    USERS ||--o| PROVIDER_PROFILES : "has_profile"
    USERS ||--o{ BOOKINGS : "books_as_customer"
    PROVIDER_PROFILES ||--o{ BOOKINGS : "fulfills_as_provider"
    BOOKINGS ||--o{ PAYMENTS : "has_payments"
    BOOKINGS ||--o{ BOOKING_HISTORY : "tracks_status"
    BOOKINGS ||--o{ COMPLAINTS : "has_complaints"
    USERS ||--o{ COMPLAINTS : "raises_complaint"
    USERS ||--o{ NOTIFICATIONS : "receives_notification"

    USERS {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar phone UK
        varchar password_hash
        varchar role
        varchar status
        timestamp created_at
    }

    PROVIDER_PROFILES {
        bigint id PK
        bigint user_id FK,UK
        varchar service_type
        decimal latitude
        decimal longitude
        varchar service_area
        varchar status
        decimal rating_avg
        int total_completed_jobs
        boolean is_available
    }

    BOOKINGS {
        bigint id PK
        bigint customer_id FK
        bigint provider_id FK
        varchar service_type
        varchar status
        decimal booking_latitude
        decimal booking_longitude
        varchar address_text
        datetime scheduled_at
        decimal estimated_amount
        timestamp created_at
    }

    PAYMENTS {
        bigint id PK
        bigint booking_id FK
        varchar gateway_order_id UK
        varchar gateway_payment_id
        varchar gateway_signature
        decimal amount
        varchar currency
        varchar payment_status
        timestamp paid_at
    }

    BOOKING_HISTORY {
        bigint id PK
        bigint booking_id FK
        varchar previous_status
        varchar new_status
        varchar changed_by_role
        varchar remarks
        timestamp changed_at
    }

    COMPLAINTS {
        bigint id PK
        bigint booking_id FK
        bigint raised_by_user_id FK
        varchar subject
        text description
        varchar status
        text admin_resolution
        timestamp created_at
    }

    NOTIFICATIONS {
        bigint id PK
        bigint user_id FK
        varchar title
        varchar message
        varchar channel
        boolean is_read
        timestamp created_at
    }

```

CREATE DATABASE IF NOT EXISTS quickks_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE quickks_db;

CREATE TABLE users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE provider_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    service_type VARCHAR(50) NOT NULL,
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    service_area VARCHAR(200),
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    rating_avg DECIMAL(3, 2) NOT NULL DEFAULT 0.00,
    total_completed_jobs INT NOT NULL DEFAULT 0,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT fk_provider_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE bookings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    customer_id BIGINT NOT NULL,
    provider_id BIGINT,
    service_type VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    booking_latitude DECIMAL(10, 7),
    booking_longitude DECIMAL(10, 7),
    address_text VARCHAR(255),
    scheduled_at DATETIME,
    estimated_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_booking_provider FOREIGN KEY (provider_id) REFERENCES provider_profiles(id)
);

CREATE TABLE payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    gateway_order_id VARCHAR(120) NOT NULL UNIQUE,
    gateway_payment_id VARCHAR(120),
    gateway_signature VARCHAR(255),
    amount DECIMAL(10, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    payment_status VARCHAR(30) NOT NULL DEFAULT 'INITIATED',
    paid_at TIMESTAMP NULL,
    CONSTRAINT fk_payment_booking FOREIGN KEY (booking_id) REFERENCES bookings(id)
);

CREATE TABLE booking_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    previous_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    changed_by_role VARCHAR(30),
    remarks VARCHAR(255),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_history_booking FOREIGN KEY (booking_id) REFERENCES bookings(id)
);

CREATE TABLE complaints (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    raised_by_user_id BIGINT NOT NULL,
    subject VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    admin_resolution TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_complaint_booking FOREIGN KEY (booking_id) REFERENCES bookings(id),
    CONSTRAINT fk_complaint_user FOREIGN KEY (raised_by_user_id) REFERENCES users(id)
);

CREATE TABLE notifications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message VARCHAR(500) NOT NULL,
    channel VARCHAR(30) NOT NULL DEFAULT 'IN_APP',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users(id)
);

```

