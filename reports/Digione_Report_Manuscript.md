# Digione Digital Product Marketplace

**Mini Project Report**  
Submitted in partial fulfilment of the requirements for the degree of  
**Bachelor of Technology in Computer Science & Engineering**  
HRIT University, Ghaziabad  
November 2026

## Project Team

| Member | Role |
|---|---|
| Harsh (Team Leader) | Backend development and service integration |
| Arjun | Database design and data management |
| Abhay | Frontend development |
| Rudra | UI/UX design |

## Declaration

We confirm that the Digione application described in this report is the mini-project work carried out by our team. We have reviewed this report for accuracy. Writing assistance was used to organise and present the material; external technical sources are cited in the references. This work has not been submitted to another institution for an academic award.

Date: ____________________  
Place: Ghaziabad

### Signatures of Project Members

1. Harsh — Roll No.: ____________________ — Signature: ____________________
2. Arjun — Roll No.: ____________________ — Signature: ____________________
3. Abhay — Roll No.: ____________________ — Signature: ____________________
4. Rudra — Roll No.: ____________________ — Signature: ____________________

## Certificate

This is to certify that the mini-project report titled **“Digione Digital Product Marketplace”** has been prepared by the students listed below as part of the Bachelor of Technology in Computer Science & Engineering programme at HRIT University, Ghaziabad. The project and report may be evaluated in accordance with the university's academic requirements.

| Student | Roll No. |
|---|---|
| Harsh (Team Leader) | ____________________ |
| Arjun | ____________________ |
| Abhay | ____________________ |
| Rudra | ____________________ |

Date: ____________________  
Place: Ghaziabad  
 
**Project Guide:** Asst. Prof. Rishabh Kumar  
Department of Computer Science & Engineering  
HRIT University, Ghaziabad  
Signature: ____________________

## Abstract

Digital creators often sell downloadable products through separate storefronts, social channels and payment links. This fragments product discovery, purchase, delivery and seller reporting. Digione is a web-based marketplace designed to bring these activities into one application for buyers and independent creators. Buyers can browse and search products, inspect product details, maintain a cart and wishlist, complete checkout, review eligible purchases and access purchased files in a personal library. Creators can open a studio, create and manage listings, upload product material, view orders and reviews, and inspect sales analytics. The application also includes an AI marketplace assistant for catalogue recommendations, AI-assisted listing drafts and seller insights.

The client is implemented with React and Vite. A Node.js and Express API gateway routes requests to authentication, product, order and AI services. MongoDB is accessed through Mongoose, with application data configured to use the shared Digione database. Checkout is integrated with Razorpay for INR transactions; payment confirmation is handled server-side and the service supports payment webhooks. The repository also contains a demo payment path for environments where Razorpay credentials are not configured, so successful demo checkout must not be interpreted as a real charge.

This report describes the problem, requirements, system design, data model, implementation modules and known limitations. The project demonstrates an integrated marketplace workflow; production operation still depends on correctly configured secrets, storage, email, AI-provider and payment accounts.

**Keywords:** Digital marketplace, React, Express, MongoDB, Razorpay, AI assistant, creator economy.

## Table of Contents

| Section | Page |
|---|---:|
| Abstract | 4 |
| List of Figures | 6 |
| List of Tables | 7 |
| List of Abbreviations | 8 |
| Chapter 1 — Introduction | 9 |
| Chapter 2 — Literature Review and Existing System | 11 |
| Chapter 3 — System Analysis and Requirements | 13 |
| Chapter 4 — System Design | 16 |
| Chapter 5 — Implementation and Results | 21 |
| Chapter 6 — Conclusion and Future Scope | 24 |
| References | 26 |
| Appendix A — Project Structure and Setup Notes | 27 |

## List of Figures

| Figure | Description | Page |
|---|---|---:|
| 4.1 | Digione high-level system architecture | 16 |
| 4.2 | Product purchase and access workflow | 19 |
| 4.3 | Principal data relationships | 18 |

## List of Tables

| Table | Description | Page |
|---|---|---:|
| 1.1 | Team roles and responsibilities | 10 |
| 3.1 | Software environment | 13 |
| 3.2 | Functional requirements | 14 |
| 3.3 | Non-functional requirements | 15 |
| 4.1 | Main data collections | 17 |
| 5.1 | Technology stack | 21 |
| 5.2 | Implemented modules and outputs | 21 |
| 5.3 | Verification checklist and evidence status | 23 |

## List of Abbreviations

| Abbreviation | Meaning |
|---|---|
| API | Application Programming Interface |
| AI | Artificial Intelligence |
| DB | Database |
| ER | Entity–Relationship |
| INR | Indian Rupee |
| JWT | JSON Web Token |
| OTP | One-Time Password |
| UI/UX | User Interface / User Experience |
| URL | Uniform Resource Locator |

# Chapter 1 — Introduction

## 1.1 Background

Independent creators produce reusable digital goods such as templates, source-code packages, e-books, courses, UI kits, software and audio assets. A buyer needs to discover a suitable item, understand what it contains, pay safely and retrieve it later. A creator needs to publish a listing, deliver files, communicate value and understand sales. When these steps are spread across social media, file-sharing links and separate payment tools, users move between systems and creators have limited visibility into the complete transaction.

Digione is a digital-product marketplace project that brings the discovery-to-access workflow into one web application. Its two principal user groups are buyers and creators. Administrators have protected operational views for marketplace oversight. The interface uses Indian rupees (INR) for prices and checkout.

## 1.2 Problem Statement

The project addresses the absence of one coherent workflow for discovering, purchasing and revisiting independent digital products. Fragmented storefronts can make product information inconsistent, purchases difficult to track and post-purchase access dependent on finding old messages or links. Creators also need a central place to manage listings and monitor orders, reviews and revenue information.

The engineering problem is to implement these related capabilities with clear separation between the user interface, API services, persistent data and external payment/AI providers, while ensuring that a buyer's digital access follows a confirmed purchase.

## 1.3 Objectives

1. Develop a responsive storefront for browsing and searching digital products and creators.
2. Provide account, cart, wishlist, checkout, order-history and purchased-product library workflows.
3. Build a creator studio for store setup, listing management, order/review views and analytics.
4. Persist marketplace records in MongoDB using a shared Digione database and maintain references between users, products, orders and reviews.
5. Integrate INR Razorpay checkout with server-side payment verification and webhook handling.
6. Add AI assistance for catalogue-based recommendations, listing drafting and seller insights, with clear dependence on provider configuration.

## 1.4 Scope of the Project

The project scope includes a browser-based marketplace, account authentication, public product and creator pages, creator tools, admin views, MongoDB persistence, API gateway and microservices, Razorpay checkout integration, and AI-supported marketplace features. Access to paid product files is represented through purchased library items and controlled download flows.

The project does not itself provide a creator file-hosting network, banking infrastructure, a guaranteed AI service, tax/legal advice, or a production service-level commitment. External services such as Firebase authentication, email delivery, storage, Groq/Gemini AI and Razorpay require valid credentials and suitable deployment configuration. Any demo payment mode is for development demonstration only.

## 1.5 Team Roles

**Table 1.1 — Team roles and responsibilities**

| Member | Responsibility |
|---|---|
| Harsh — Team Leader | Backend APIs, service integration, payment workflow coordination and project coordination |
| Arjun | MongoDB collection design, references, indexes and data consistency |
| Abhay | React pages, client-side state, API integration and marketplace interactions |
| Rudra | Information hierarchy, interface styling, interaction design and usability consistency |

# Chapter 2 — Literature Review and Existing System

## 2.1 Review of Existing Work

The project uses established web-development patterns rather than inventing new networking or payment protocols. React's component model supports composing an interface from reusable UI units [1]. Vite provides the development server and production build workflow used by the client [2]. Node.js supplies the JavaScript runtime for server-side services, while Express maps HTTP methods and route paths to request handlers [3], [4].

MongoDB stores records as BSON documents inside collections [5]. Mongoose adds schemas, models, validation and query helpers to the Node.js application [6]. These tools fit marketplace records whose fields differ by entity—for example, product metadata, payment state and creator profile data—while still allowing defined constraints and references in the application layer.

For payments, Razorpay's Standard Checkout flow uses a server-created order and requires server-side verification of the payment response. Webhooks provide asynchronous server-to-server notifications and must be validated before they are trusted [7]. Digione follows this general pattern in its order service; exact live-mode behaviour depends on deployed merchant credentials and account configuration.

## 2.2 Existing System

Without a unified marketplace, a creator may publish product information on one site, accept payment through another service and send files manually. Buyers may need to keep receipts and download links themselves. Such a setup can work for a small audience, but order status, support, ratings and creator performance are not presented in one consistent place.

## 2.3 Limitations of the Existing Approach

Common limitations include duplicate product information, uneven discovery, weak search/filter support, manual access delivery, fragmented order histories, and a lack of consolidated seller analytics. A payment success message alone is not sufficient evidence for granting digital access; the transaction should be confirmed by the server. These problems informed the requirements in Chapter 3.

## 2.4 Proposed System

Digione proposes one marketplace interface backed by API services. Public catalog functions are separated from authenticated operations. A buyer's order is created and verified in the order service; confirmed orders are then used to make products available through the library/download workflow. Creators use studio pages that communicate with protected seller APIs. MongoDB stores marketplace records in a common Digione database so that services use consistent collection data and references.

AI is an assistive layer. The marketplace assistant recommends only products from the available Digione catalogue. Listing generation drafts text from seller-provided notes for the creator to review. Seller insights summarize marketplace data. These features depend on the configured AI provider and are not a substitute for human review.

# Chapter 3 — System Analysis and Requirements

## 3.1 Feasibility Study

**Technical feasibility.** The project uses widely adopted web technologies and separates client, gateway and service responsibilities. React/Vite is used for the client; Node.js/Express services communicate with MongoDB through Mongoose. The design is feasible for an academic prototype and can be deployed as separate processes or containers when the required environment variables and external services are available.

**Operational feasibility.** Buyers follow familiar steps—browse, add to cart, pay and open a library. Creators use a studio organized around products, orders, reviews, analytics and settings. Role-protected endpoints distinguish buyer, creator and admin actions.

**Economic feasibility.** The software stack is based primarily on open-source packages. Operating expenses can arise from MongoDB hosting, file storage, domain/hosting, email, AI-provider usage and payment processing. Costs vary by deployment and are not calculated as a production estimate in this report.

## 3.2 Hardware Requirements

Digione is a web application and does not require specialised hardware. A development computer with a modern multi-core processor, at least 8 GB RAM and sufficient storage for Node.js dependencies and project files is suitable for local development. A current desktop or mobile browser and an internet connection are needed to use external services. Server sizing should be determined from deployment traffic and is outside the measured scope of this student project.

## 3.3 Software Requirements

**Table 3.1 — Software environment identified in the repository**

| Component | Repository configuration |
|---|---|
| Client | React 19, Vite 8, React Router, TanStack Query, Tailwind CSS 4 |
| Backend runtime | Node.js with TypeScript and Express 5 |
| Data access | MongoDB via Mongoose 9 |
| Cache/queue support | Redis client; BullMQ dependency in the order service |
| Authentication | Firebase integration and backend account/session routes |
| AI providers | LangChain adapters for Groq and Google Gemini |
| Payments | Razorpay Node SDK; INR checkout and payout-related code |
| Development | npm scripts; Vite development server; service build scripts use TypeScript |

Versions are taken from package manifests at report preparation time. The installed runtime and external-service versions depend on the deployment environment.

## 3.4 Functional Requirements

**Table 3.2 — Functional requirements**

| ID | Requirement | Main actor |
|---|---|---|
| FR-01 | Register/sign in, verify an account where configured, restore a session and sign out | Buyer/Creator |
| FR-02 | Browse, search, filter and open product and creator details | Visitor/Buyer |
| FR-03 | Add/remove cart items and create a multi-item checkout | Buyer |
| FR-04 | Confirm payment before creating paid access and order records | Buyer/System |
| FR-05 | View past purchases and access eligible products from the library | Buyer |
| FR-06 | Save products to and remove products from a persistent wishlist | Buyer |
| FR-07 | Submit a rating and review subject to purchase verification rules | Buyer |
| FR-08 | Create and manage a creator store and product listings, including assets and metadata | Creator |
| FR-09 | Review creator orders, ratings, sales and revenue analytics | Creator |
| FR-10 | Provide catalogue recommendations, listing drafts and seller insights when configured | Buyer/Creator |
| FR-11 | Protect admin overview and creator status/revenue operations by role | Administrator |
| FR-12 | Use INR as the marketplace's displayed and payment currency | All users |

## 3.5 Non-Functional Requirements

**Table 3.3 — Non-functional requirements**

| Attribute | Requirement |
|---|---|
| Usability | Clear navigation and consistent page patterns for buyer and creator workflows. |
| Security | Keep payment secrets on the server, authenticate private operations, enforce role checks, validate payment signatures/webhooks and do not grant access from an unverified browser result. |
| Reliability | Persist user, product, order and review state; return understandable errors when a provider or service is unavailable. |
| Performance | Use paged/filterable API patterns where supported. No load-test benchmark is claimed. |
| Maintainability | Separate service code, models, controllers and client pages; use TypeScript in backend services. |
| Portability | Use environment configuration for URLs and provider credentials and support local development scripts. |
| Data integrity | Use schema validation, unique identifiers/indexes and explicit references for key marketplace entities. |

# Chapter 4 — System Design

## 4.1 System Architecture

The client communicates with a single API gateway. The gateway applies cross-cutting HTTP concerns and forwards requests to the responsible service. Authentication handles accounts and user profiles; Product manages catalogue, reviews, wishlist, library and seller operations; Order manages checkout, payment confirmation, order state and payout records; AI provides assistant and content/insight endpoints. Services connect to MongoDB with the database name Digione. Redis is included for queue/cache-related service support. External integrations are called only by the relevant backend service.

**Figure 4.1 — Digione high-level system architecture**

The diagram shows the component request path. Private requests carry authenticated user context; public catalogue reads use public routes. Admin operations additionally check the user's role.

## 4.2 Database Design

MongoDB is the persistence layer. The database is named Digione across authentication, product and order connections; the AI service reads catalogue information through the product service/API pattern. Product-related entities use identifiers and references rather than duplicating the full product record everywhere. Orders keep product and seller snapshots needed to preserve purchase details if a listing changes later.

**Table 4.1 — Main data collections and purpose**

| Collection/model | Main fields and relationship |
|---|---|
| User | Name, email, role, account state, optional authentication identifier, creator profile and payout details. Email and creator slug are indexed/unique where defined. |
| Product | Creator reference, title, slug, category, tags, INR price in paise, discount, file/screenshot metadata, SEO fields, publication state and sales totals. |
| Category | Unique slug, display name, description, icon, active state and sort order. |
| Order / Checkout | Buyer, product and creator references or snapshots, receipt, line-item amounts, payment provider/status, Razorpay identifiers and revenue split values. |
| Wishlist item | User and product references with a uniqueness constraint to prevent duplicate saved items. |
| Product review | Product and reviewer references, rating, title/body, verified-purchase flag and timestamps; one review per reviewer/product is enforced by an index. |
| Review purchase | Purchase eligibility association used by the review flow. |
| Partner payment | Creator payable amount, status and transfer/provider references for payout administration. |

The main relationship is one creator-to-many products. A buyer can have many orders; a checkout can contain multiple items and an order item points back to the product and creator. A product can have many reviews and wishlist entries. These are logical application references; MongoDB does not automatically enforce relational foreign keys.

**Figure 4.3 — Principal data relationships**

## 4.3 Purchase and Access Workflow

**Figure 4.2 — Product purchase and access workflow**

1. Buyer selects products and starts checkout.
2. Gateway authenticates the request and forwards it to the Order service.
3. Order service loads current product/price data and creates a pending checkout in INR.
4. When Razorpay credentials are configured, the server creates a Razorpay order and the client opens Checkout.
5. The payment response is sent back to the server; the backend checks the signature and verifies captured payment/order amount/currency. Razorpay webhooks provide an additional server-to-server confirmation path.
6. After successful confirmation, the service records the purchase and enables the buyer's library/download access. A failed or pending payment does not grant paid access.

If provider credentials are absent, the repository can expose a demo checkout path. Demo mode is useful for local walkthroughs but does not move money. Production use requires live Razorpay keys, webhook configuration, secure secrets, merchant activation, and operational handling for refunds and disputes.

## 4.4 User Interface and Module Design

The client is grouped into marketplace and account experiences. Public pages include Home, Explore, product detail and creator pages. Account pages expose profile, settings, purchase history, wishlist and library. The creator studio groups overview, products/editor, orders, reviews, analytics and settings. Admin functions are protected separately. The assistant appears as a conversational page and product recommendations link back to catalogue items.

Navigation and repeated controls use shared layout and component patterns. Forms cover authentication, store setup, product listing and checkout. Product detail pages surface price, discount, creator, screenshots, included content and purchase actions. The interface styling is consistent across the React application.

# Chapter 5 — Implementation and Results

## 5.1 Development Environment

The repository has two client directories, client and frontend. The active Digione storefront referenced by the recent project work is under client, using JavaScript/JSX, React and Vite. The frontend directory contains an additional TypeScript-based UI code path. The backend is under backend, with the gateway and service folders. Run the package scripts and environment files for the intended application; credentials must not be committed to source control.

**Table 5.1 — Technology stack**

| Area | Technology |
|---|---|
| UI | React 19, React Router, Tailwind CSS 4, Lucide icons |
| Client build | Vite 8; TanStack Query for server-state support |
| API | Node.js, TypeScript, Express 5 and gateway proxies |
| Database | MongoDB and Mongoose 9; database name Digione |
| Payments | Razorpay SDK and INR amounts stored as paise in current marketplace fields |
| AI | LangChain integration with Groq and Google Gemini providers |
| Supporting services | Firebase, Redis/BullMQ, email/storage integrations as configured |

## 5.2 Module Description

**Table 5.2 — Implemented modules and outputs**

| Module | Purpose | Output |
|---|---|---|
| Authentication and profile | Account lifecycle, session/profile and role data | Authenticated buyer, creator or admin context |
| Catalogue | Product/category queries, search and detail views | Filterable product lists and product records |
| Creator studio | Store settings, listing editor and seller views | Published/draft listings, orders, reviews and analytics |
| Cart and checkout | Multi-item selection, price calculation and payment hand-off | Checkout record and payment state |
| Order and library | Purchase history and access/download gating | Confirmed order and eligible library item |
| Wishlist and reviews | Saved items and buyer feedback | Persistent user-specific records and product ratings |
| Marketplace assistant | Conversational product discovery against Digione catalogue | Natural-language response and matching product identifiers |
| Listing AI | Uses creator notes to draft listing content | Editable title, description, tags and suggested metadata |
| Seller insights | Summarises catalogue/order/revenue conditions | Insight cards and recommended actions |
| Admin operations | Protected overview and creator controls | Operational summary and privileged actions |

## 5.3 Algorithm and Code Explanation

### Product recommendation flow

The assistant receives the user's message, obtains the current product catalogue through the backend and constructs context from available products. The model is instructed to answer conversationally and return recommendations only from those products. The response contains text and product identifiers; the client resolves those identifiers to product cards. If the catalogue or provider is unavailable, the service should return a controlled fallback rather than fabricate a listing.

### Listing draft flow

The seller supplies a title/notes and optional category hint. The AI service asks the configured model to return a constrained draft, including marketplace metadata such as tagline, description, tags and search fields. The creator reviews and edits the generated text before publishing. AI output is not published automatically and must be checked for accuracy.

### Payment verification flow

The client cannot be the authority for payment success. The Order service binds the checkout to a server-created Razorpay order. On callback, the service validates the Razorpay signature and confirms order ID, payment amount, currency and captured status before recording the paid state. Webhooks are validated using their configured secret and processed server-side. Only the confirmed state enables purchased-product access. This follows the provider's documented requirement for server-side verification and webhook validation [7].

## 5.4 Results and Verification

Repository inspection confirms that the client contains buyer pages, creator studio, admin interface and assistant, while backend source includes gateway routes, authentication, product, order, AI, MongoDB models and Razorpay checkout/webhook handling. The model and connection configuration support the shared Digione database and INR-based prices. This is implementation evidence, not a claim that every workflow has been independently load-tested or tested against live third-party accounts.

**Table 5.3 — Verification checklist and evidence status**

| Area | Evidence in the project | Status/qualification |
|---|---|---|
| Shared database configuration | Auth, Product and Order connection code names Digione | Source configuration present; deployment URI and data state depend on environment |
| Product and creator UI | Client routes/pages for browse, product detail and studio | Implemented in source; dynamic content requires backend/data availability |
| Cart, orders and library | Client pages and backend checkout/order/library routes | Implemented in source; purchase access depends on confirmed order state |
| INR and Razorpay | Checkout config and server-side Razorpay controller/webhook code | Integration present; live charge requires live merchant credentials and configured webhooks |
| AI assistant/listing/insights | AI routes/controllers and client UI | Provider keys and network access required; AI output needs review |
| Live end-to-end flow | Requires intended services and external test accounts running together | Not asserted as completed by this report |

No performance figures, payment transaction IDs, user counts or live test results are invented here. The figures in this report document the architecture, data relationships and purchase flow; they are design diagrams rather than screenshots of a live deployment.

# Chapter 6 — Conclusion and Future Scope

## 6.1 Conclusion

Digione combines digital-product discovery, seller publishing, purchase, library access and marketplace administration in a web application. The system uses a React/Vite client, an Express API gateway, separate backend services and MongoDB models. Its marketplace data is configured to share the Digione database. The order service includes an INR Razorpay integration with server-side confirmation logic, while AI features help users discover listed products and help creators draft listings and interpret seller data.

The project meets its central design objective: a buyer and creator can interact with marketplace workflows through one application, with APIs and persistent models representing the underlying data. The main outcome is an integrated academic prototype and a foundation for a deployable marketplace. Real-world readiness depends on configuration and verification of external services, production hosting, security review and live operational testing.

## 6.2 Limitations

1. Successful operation depends on external credentials and deployment settings for MongoDB, authentication, email, file storage, AI and Razorpay.
2. Demo payment mode, when selected by configuration, simulates checkout and must not be presented as a real payment.
3. The report does not claim load testing, penetration testing, production uptime, real payment settlement or independent live-flow verification.
4. AI responses can be incomplete or inaccurate; creators and buyers should review recommendations and generated listing text.
5. File retention, refunds, customer support, tax handling and dispute operations require production policies and deployment-level processes.

## 6.3 Future Scope

1. Deploy services in a monitored environment with managed secrets, backups, logs and health checks.
2. Complete end-to-end verification with Razorpay test keys, then perform merchant-approved live onboarding and webhook monitoring.
3. Add automated unit, integration and browser-based tests for authentication, checkout, order access, reviews and seller operations.
4. Add secure file scanning, expiring download links, storage lifecycle rules and audit records for downloads.
5. Improve analytics with date-range validation, exportable reports and stronger reconciliation between orders and seller balances.
6. Add accessibility checks, responsive-device review, localization and clear tax/discount/refund information.
7. Add AI quality feedback, provider fallback monitoring, rate limits and transparent labels for generated content.

# References

[1] React, “Quick Start,” React documentation. [Online]. Available: https://react.dev/learn. Accessed: Nov. 30, 2026.

[2] Vite, “Getting Started,” Vite documentation. [Online]. Available: https://vite.dev/guide/. Accessed: Nov. 30, 2026.

[3] OpenJS Foundation, “Introduction to Node.js,” Node.js Learn. [Online]. Available: https://nodejs.org/learn/getting-started/introduction-to-nodejs. Accessed: Nov. 30, 2026.

[4] Express.js, “Routing,” Express Guide. [Online]. Available: https://expressjs.com/en/guide/. Accessed: Nov. 30, 2026.

[5] MongoDB, “Databases and Collections,” MongoDB Manual. [Online]. Available: https://www.mongodb.com/docs/manual/core/databases-and-collections/. Accessed: Nov. 30, 2026.

[6] Mongoose, “Schemas” and “Models,” Mongoose Documentation. [Online]. Available: https://mongoosejs.com/docs/guide.html and https://mongoosejs.com/docs/models.html. Accessed: Nov. 30, 2026.

[7] Razorpay, “Integration Steps” and “About Webhooks,” Razorpay Payments Documentation. [Online]. Available: https://hdfcbank-collectnow-docs.razorpay.com/payments/server-integration/python/integration-steps/ and https://hdfcbank-collectnow-docs.razorpay.com/webhooks/. Accessed: Nov. 30, 2026.

# Appendix A — Project Structure and Setup Notes

The repository is organised into:

- client/ — Digione React/Vite marketplace user interface.
- frontend/ — additional TypeScript client code and page modules.
- backend/gateway/ — API entry point, authentication/rate limiting and service proxies.
- backend/services/auth/ — account and profile service.
- backend/services/product/ — catalogue, category, wishlist, library, review and seller operations.
- backend/services/order/ — checkout, order, payment verification and payout operations.
- backend/services/ai/ — marketplace assistant, listing generation and seller insight endpoints.
- backend/scripts/ — MongoDB migration/audit utilities.

For a local demonstration, install dependencies for the intended client and backend services, configure the service environment variables, start MongoDB and Redis where required, start the backend services and gateway, then run the client development server. The environment must supply secrets and external-service URLs; do not copy a production secret from source code or a shared screenshot. Follow the repository README and environment examples for current run commands because service ports and local setup may change.

