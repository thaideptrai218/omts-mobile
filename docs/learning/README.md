# OMTS Mobile learning and defense notes

This directory records concepts learned while building the real OMTS Mobile repository. Each lesson connects the problem being solved to code, runtime behavior, and verification evidence.

## Required lesson structure

1. Problem and context.
2. Concept explained from first principles.
3. Where it appears in OMTS code.
4. Data/control flow.
5. Error cases and diagnosis when applicable.
6. Verification evidence.
7. Likely defense questions with concise answers.

Do not record a Jira item as complete until its done criteria and quality checks are satisfied.

## Lessons

| Lesson | Topic | Status |
| --- | --- | --- |
| [01](01-official-mobile-foundation.md) | Official repository, Expo foundation, routing, environment, and current gaps | In progress |
| [10](10-requested-frontend-structure.md) | Frontend structure requested by the user, Zalo entry, import updates and verification | Verified locally |
| [11](11-model-separation.md) | Feature models, shared types, API DTO separation and runtime comparison | Verified locally |
| [12](12-purchase-staffing.md) | Employee shift approval and capacity before Owner accepts cage orders | Tested; dev API process update blocked |
| [13](13-pr-integration.md) | Develop integration, legacy error codes and backend schema conflict | Mobile verified; backend PR remains draft |
| [16](16-zone-boundary-from-license-map.md) | Zone boundary read from the licensed sea-area map: VN-2000 to WGS84, table read by Gemini on the server (was on-device OCR), rafts outside the boundary | Verified with synthetic tables; not yet on a real phone photo |
| [17](17-mobile-layout-review.md) | Layout review of the whole app at phone width: numbers broken mid-digit, squeezed sheet lists, stuck cards, footers, dark mode | Verified in headless Chrome at 360 and 320 px |
| [18](18-error-boundary-and-status-bar.md) | Error boundary per screen instead of a blank app, and the real Android status bar height via configAppView | Verified in headless Chrome; status bar not yet on a phone |
| [19](19-harvest-plan-execution.md) | Harvest plan (KHT) execution on mobile: receive, record each raft as a lot awaiting weighing, hand over, finish; why staff seemed to agree by themselves | Verified in headless Chrome against backend develop |
| [20](20-harvest-plan-for-purchase-requests.md) | Selling by purchase request: price per kg with an estimated kg, a staffed harvest work-day plan before accepting, terms proposed and sent back, Owner-recorded requests (OMTS-223) | Lint and typecheck; not yet against staging or in Zalo |
| [21](21-plan-attendance-qr.md) | Attendance by the QR code of the person in charge of a work-day plan: check-in and check-out codes that change every 30 seconds, scan from the Mini App, check in on behalf; the employee's own QR code removed | Lint and typecheck; backend tests; not yet in Zalo |
| [22](22-harvest-plan-lanes-like-web.md) | Harvest plans made from an order on the phone as on the web; lanes chosen when a harvest is recorded, with per-lane percent and finished marks; confirm a plan; accept a purchase request once its plan is staffed | Lint and typecheck; not yet in Zalo |
| [23](23-claim-on-returned-invoice.md) | A returned invoice still offered for a quality claim: the trader's own claims tell which invoices are returned or under a claim; the picker hides returned and cancelled ones (mobile only) | Lint, typecheck, vitest; not yet in Zalo |
| [24](24-claim-offer-answer.md) | The trader accepts or declines the cooperative's return or price-cut offer on a quality claim; Vietnamese labels for offer made, declined and resolved | Lint, typecheck, vitest; not yet in Zalo |
| [25](25-claim-exchange-bf-05-1.md) | Quality claims as in BF-05.1: the trader chooses a return or negotiates a price cut (new status 3707, rounds), the Owner receives returned oysters line by line or records the price cut, and the money owed back is left to the Accountant | Lint, typecheck, vitest, build; backend unit tests; not yet in Zalo |
| [26](26-trace-page-like-web.md) | The traceability page on the phone shows what the web shows: cooperative cover and certifications, invoice, lot journey with supplier and day marks, the raft on an in-app VIETMAP map (also on the staff lot trace), harvest and raft photos, product introduction; Zalo rules for links, calls and photos | Lint, typecheck, vitest, build; seen at 360px with the web sample data |
| [27](27-sales-order-create.md) | Sales orders on the phone: list, detail, and a new order for a walk-in customer or on behalf of a customer with a profile, as in the web "Đặt hàng" form; the Owner-approval question (MSG-SALE-10) asked again for price then discount without closing the sheet | Lint, typecheck, vitest, build; headless Chrome against a mock API; not yet against staging or in Zalo |
| [28](28-mini-app-review-fixes.md) | Catching up with the backend before the Zalo review: "Công việc của tôi" back on the account session, Vietnamese text for twelve notice types (English server sentences of lanes and nurseries read back), "Lịch nhận hàng", "Gửi thông báo", "Sắp có" and the sample data screens removed, the per-screen error boundary merged; merge conflict and a greedy regex recorded |
| [29](29-dead-code-and-system-name.md) | Dead code removed with knip and a CSS check (three unused components, unused exports and 21 CSS classes, the "sắp có" fallback screen, three unused dev packages), and the app text names the system "HTX Thủy Sản Trung Nam" instead of OMTS; false matches and script errors recorded | Lint, typecheck, vitest, build; dev server against a mock API |
| [30](30-zalo-message-opens-home.md) | PR #46 merged on this branch; a Zalo message (and any link with a screen path) opens the home screen, the path is dropped before the router reads it; the bell reloads the unread count when the app comes back; open questions on how Zalo opens path links | Lint, typecheck, vitest, build; dev server against a mock API; not yet in Zalo |
| [31](31-no-accountant-and-home-spacing.md) | The accountant role and the dev "Thử vai trò" switcher removed (eleven of twelve accountant items are on the owner menu and stay, "Chi phí" goes); staff and zone manager home cards were stuck together because they sat outside the `.area-cards` grid; 130 screens swept per role against a mock API generated from the types; tooling errors recorded | Lint, typecheck, vitest, build; dev server against a mock API |
| [32](32-api-contract-review-develop.md) | 415 on starting a cultivation cycle (JSON sent to a multipart action) and a review of about 350 API calls against backend `develop`: seeding and nursery plans, lane percents, purchase receipts, employees, customers (invoice data kept, personal tax ID), receiving bank account from the cash book, water thresholds, Vietnamese texts; wrong backend branch and failed staging login recorded | Lint, typecheck, vitest, build; not yet against staging or in Zalo |
| [33](33-remove-development-tools.md) | Removing browser sign-in shortcuts, SDK simulation and the payment test screen | Build inspected, 489 tests passed, Chrome checked outside Zalo. Device check pending |
