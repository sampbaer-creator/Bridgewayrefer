# Sales access

Admin > Setup links > **Sales access** lets a salesperson send setup links without platform admin access.

- **Grant:** enter their email and the lowest Workspace price they may offer, then send them the link. It works once, expires in 7 days, and only for that email. It binds the account they sign in with.
- **Use:** they work at `/sales`. They can create and resend setup links and see only the customers they added.
- **Not included:** referrals, billing, cards, other customers, and the rest of `/api/admin`.
- **Limits:** the API refuses prices below their lowest price and any discount on Managed Calling.
- **Remove:** choose **Remove**. Their next request is refused. Links they already sent keep working.
