# BillBuddy — Billing, Simplified.

BillBuddy is a full-stack invoice and billing management application designed for freelancers, independent professionals, startups and small businesses.

It simplifies customer management, invoice creation, tax calculations, payment tracking and professional PDF generation through a modern, intuitive workspace.

## Features

### Authentication & Security
- User registration and login
- JWT-based authentication
- Password hashing using bcrypt
- Protected dashboard routes
- User-specific business data
- Session persistence

### Business Management
- Custom business profile
- Business logo and contact information
- Banking and payment details
- GSTIN and PAN information
- Configurable invoice preferences

### Customer Management
- Create, view, update and delete customers
- Customer profiles and billing information
- Search and filtering
- Grid and table views

### Product & Service Management
- Product and service catalogue
- Custom pricing and measurement units
- Tax rate configuration
- HSN/SAC information
- Search and category filters

### Invoice Management
- Interactive split-screen invoice builder
- Real-time invoice preview
- Multiple invoice line items
- Quantity, discount and tax calculations
- Draft saving and editing
- Automatic invoice numbering
- Invoice duplication
- Issued invoice protection
- Invoice history and status tracking

### PDF Generation
Four professional invoice templates:

| Template | Style |
|---|---|
| Classic | Clean and traditional |
| Executive | Corporate and professional |
| Modern | Contemporary and minimal |
| Creative | Warm and expressive |

All templates support downloadable, print-friendly PDF invoices.

### Payment Management
- Manual payment recording
- Partial and full payments
- Outstanding balance tracking
- Payment history
- Automatic payment status updates
- Overdue invoice tracking
- Overpayment prevention

### Dashboard & Analytics
- Revenue overview
- Outstanding payments
- Invoice statistics
- Revenue charts
- Payment distribution
- Recent invoice activity
- Date-based filtering

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS, Custom CSS |
| Routing | React Router |
| API Communication | Axios |
| Animations | Motion |
| 3D Graphics | Three.js, React Three Fiber, Drei |
| Charts | Recharts |
| Icons | Lucide React |
| Backend | Node.js, Express.js |
| Database | SQLite, better-sqlite3 |
| Authentication | JWT, bcryptjs |
| PDF Generation | PDFKit |
| Validation | Zod |
| Security Middleware | Helmet, CORS, Express Rate Limit |
| Version Control | Git, GitHub |

## UI/UX Design

BillBuddy follows an editorial minimalism design philosophy, combining a dark authenticated workspace with warm, professional visual elements.

### Design System

| Colour | Hex Code |
|---|---|
| Charcoal | `#24211E` |
| Terracotta | `#C76D3A` |
| Sand | `#D7BFA6` |
| Cream | `#F3EBDD` |
| Muted Grey | `#82786F` |

Typography:
- Instrument Serif — Editorial headings
- Inter — Interface and body text

The interface includes a collapsible sidebar, responsive layouts, animated interactions, a 3D landing-page experience and a split-screen invoice editor.

## System Architecture

```text
Client Browser
      |
React + Vite Frontend
      |
REST API / Axios
      |
Express.js Backend
      |
Authentication & Validation
      |
Business Logic & Invoice Engine
      |
SQLite Database
```

The backend handles authentication, data validation, financial calculations, invoice management, payment recording and PDF generation.

## Project Structure

```text
BillBuddy/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── tests/
│   ├── server.js
│   ├── auth.js
│   ├── calculations.js
│   ├── controllers.js
│   ├── templates.js
│   ├── pdfGenerator.js
│   ├── routes.js
│   ├── setup.js
│   ├── .env.example
│   └── package.json
│
├── database/
│   ├── db.js
│   ├── models.js
│   ├── seed.js
│   └── package.json
│
├── .gitignore
├── README-BACKEND.md
└── README.md
```

## Getting Started

### Prerequisites

- Node.js compatible with the project dependencies
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/shivanik8797/Bill-Buddy.git
cd Bill-Buddy
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` as a reference.

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=replace_with_a_secure_random_secret
JWT_EXPIRES_IN=7d
DATABASE_PATH=../database/billbuddy.db
FRONTEND_URL=http://localhost:5173
PDF_FONT_PATH=
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Initialize the database:

```bash
npm run setup
```

Start the backend:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### 3. Frontend setup

Open a separate terminal from the project root:

```bash
cd frontend
npm install
```

Create a frontend `.env` file:

```env
VITE_API_URL=/api
```

Start the frontend:

```bash
npm run dev
```

Application URL:

```text
http://localhost:5173
```

## API Reference

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Authenticate user |
| GET | `/api/auth/me` | Current user |
| PATCH | `/api/auth/password` | Change password |

### Business

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/business` | Get business profile |
| PUT | `/api/business` | Update business profile |

### Customers

| Method | Endpoint |
|---|---|
| GET | `/api/customers` |
| POST | `/api/customers` |
| GET | `/api/customers/:id` |
| PUT | `/api/customers/:id` |
| DELETE | `/api/customers/:id` |

### Products

| Method | Endpoint |
|---|---|
| GET | `/api/products` |
| POST | `/api/products` |
| GET | `/api/products/:id` |
| PUT | `/api/products/:id` |
| DELETE | `/api/products/:id` |

### Invoices

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/invoices` | List invoices |
| POST | `/api/invoices` | Create draft |
| GET | `/api/invoices/:id` | Invoice details |
| PUT | `/api/invoices/:id` | Update draft |
| DELETE | `/api/invoices/:id` | Delete draft |
| POST | `/api/invoices/:id/issue` | Issue invoice |
| POST | `/api/invoices/:id/duplicate` | Duplicate invoice |
| GET | `/api/invoices/:id/pdf` | Download PDF |

### Payments

| Method | Endpoint |
|---|---|
| GET | `/api/payments` |
| GET | `/api/invoices/:id/payments` |
| POST | `/api/invoices/:id/payments` |

### Dashboard

| Method | Endpoint |
|---|---|
| GET | `/api/dashboard/summary` |
| GET | `/api/dashboard/revenue` |
| GET | `/api/dashboard/recent-invoices` |
| GET | `/api/dashboard/payment-overview` |

### Health Check

```http
GET /api/health
```

## Invoice Calculation Engine

BillBuddy uses integer minor currency units (paise) for monetary values to reduce floating-point precision errors.

Percentage rates are represented using basis points.

The calculation workflow is:

```text
Quantity × Unit Price
         ↓
      Subtotal
         ↓
   Apply Discount
         ↓
   Taxable Amount
         ↓
      Apply Tax
         ↓
     Grand Total
         ↓
   Deduct Payments
         ↓
 Outstanding Balance
```

### Example

| Description | Amount |
|---|---:|
| Subtotal | ₹10,000 |
| Discount (10%) | −₹1,000 |
| Taxable amount | ₹9,000 |
| Tax (18%) | ₹1,620 |
| Grand total | ₹10,620 |
| Payment received | ₹4,000 |
| Outstanding balance | ₹6,620 |

## Invoice Lifecycle

```text
Create Invoice
      |
    Draft
      |
 Issue Invoice
      |
    Unpaid
      |
Partially Paid
      |
     Paid
```

Unpaid or partially paid invoices may become overdue after their due date.

Draft invoices can be edited or deleted. Issued invoices are designed to preserve historical billing information.

## Testing

Run backend automated tests:

```bash
cd backend
npm test
```

Run a production dependency audit:

```bash
npm audit --omit=dev
```

Build the frontend:

```bash
cd frontend
npm run build
```

Manual integration testing covers authentication, customer management, products, invoices, financial calculations, PDF generation, payments and dashboard analytics.

## Security

BillBuddy incorporates:

- JWT-based authentication
- Password hashing
- Protected API routes
- Request validation
- Rate limiting
- Security headers
- Environment-based configuration
- User-specific data access

Environment files, secrets, local databases and generated build files are excluded from version control.

## Screenshots

Application screenshots can be added here to demonstrate:

- Landing page
- Dashboard
- Invoice builder
- Customer management
- Product management
- Payment management
- PDF invoice templates

## Current Limitations

- Payments are recorded manually rather than processed through a payment gateway.
- INR is the supported invoice currency.
- The application currently uses SQLite.
- Production deployment requires persistent database storage.
- GST-related functionality is not independently certified for statutory compliance.
- The application currently targets individual business workspaces.

## Future Roadmap

- [ ] Cloud deployment
- [ ] PostgreSQL migration
- [ ] Razorpay or Stripe integration
- [ ] Automated payment reminders
- [ ] Email invoice delivery
- [ ] Recurring invoices
- [ ] Multi-currency support
- [ ] Multi-business management
- [ ] Advanced financial reports
- [ ] AI-powered invoice generation
- [ ] AI-powered business insights
- [ ] Automated database backups

## Deployment

The frontend can be deployed to a static frontend hosting platform.

The backend requires a Node.js hosting environment with persistent storage for SQLite, or migration to a managed database.

Production environment variables and API URLs must be configured separately from local development.

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Commit your changes.
5. Open a pull request.

## Project Status

Core MVP implemented. Local functional testing and frontend production build completed. Production deployment and final security verification are pending.

## Repository

[BillBuddy on GitHub](https://github.com/shivanik8797/Bill-Buddy)

---

**BillBuddy — Less paperwork. More business. Better billing.**