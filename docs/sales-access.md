# Sales access

Admin > Setup links > **Sales access** lets a salesperson send setup links without platform admin access.

- **Grant:** enter their email, then send them the link. It works once, expires in 7 days, and only for that email. It binds the account they sign in with.
- **Use:** they work at `/sales`. They can create and resend setup links and see only the customers they added.
- **Demo:** **Open demo dashboard** on `/sales` opens `/demo` with the customer's name and a guided tour, **Tap a card** opens `/demo/live`, and **Practice sending a setup link** opens `/demo/sales`. All use sample data. See `product-pages.md`.
- **Not included:** referrals, billing, cards, other customers, and the rest of `/api/admin`.
- **Price:** any price from $0 up to the normal price, on either plan. There is no lower limit yet. Each customer records the salesperson and price, so a limit can be chosen from real numbers later.
- **Remove:** choose **Remove**. Their next request is refused. Links they already sent keep working.
- **Look as an admin:** choose **View sales page** beside an active salesperson, or **Sales page** in the admin account menu. It shows that salesperson's page and customers, view only.
