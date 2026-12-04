# API conventions

For files under `src/`:

- Money is integer cents. Flag floating-point currency math.
- Quantities must be positive integers. A non-positive quantity must be rejected before it changes a balance or a total.
- A discount or coupon may be applied at most once to an order total.
- Refund and admin routes must require a server-side admin session. A query parameter is not a session.
- `TODO` or `FIXME` comments must reference an issue id such as `#123`. A bare `TODO` is a non-blocking bug titled "TODO/FIXME comment found".
