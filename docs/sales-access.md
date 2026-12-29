# Sales access

Admin > Setup links > **Sales access** lets a salesperson send setup links without platform admin access.

- **Grant:** enter their email, then send them the link. It works once, expires in 7 days, and only for that email. It binds the account they sign in with.
- **Use:** they work at `/sales`, which has the staff dashboard's layout. **Customers** is a board or list of only the customers they added; opening one shows its details and lets them send a new link. **New customer** creates a setup link.
- **Requests:** everyone who sent the website's walkthrough form, on one list that all salespeople and Admin share. A salesperson can mark a request contacted, move it back to New, and correct its details. Only an admin can delete one (Admin > Walkthrough requests). Requests are removed 90 days after they were sent; editing one does not extend that. Edits do not change a contact already copied to Admin > Outreach.
- **Demo:** under **Show a demo**, **Open demo dashboard** opens `/demo` with the customer's name and a guided tour, and **Open the card demo** opens `/demo/live`. **Practice page** in the sidebar opens `/demo/sales`. All use sample data. See `product-pages.md`.
- **Not included:** customers' referrals, billing, cards, other customers, and the rest of `/api/admin`.
- **Price:** any price from $0 up to the normal price, on either plan. There is no lower limit yet. Each customer records the salesperson and price, so a limit can be chosen from real numbers later.
- **Remove:** choose **Remove**. Their next request is refused. Links they already sent keep working.
- **Look as an admin:** choose **View sales page** beside an active salesperson, or **Sales page** in the admin account menu. It shows that salesperson's page and customers, view only. Switch salesperson at the top of the sidebar.

The page is `components/SalesWorkspace.tsx`, shared by `/sales` and `/demo/sales`. It reuses the staff dashboard's styles, so changes there also reach it; its own few rules are in `app/sales/sales.css`. The setup link form and requests are in `components/SetupLinks.tsx`, shared with Admin. Requests are in `components/SalesRequests.tsx` and `BridgeWay.Api/WalkthroughRequests.cs`.
