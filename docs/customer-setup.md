# Customer setup

1. An admin or salesperson creates a setup link at **Setup links** or `/sales`. Anything they fill in (business, owner, phone, industry) is prefilled for the customer. They can show a QR code, text, share or copy the link.
2. The customer opens the link, sees the business and price, and signs in with **any** Google or Microsoft account.
3. They confirm details, list partners, pick cards, then pay. A $0 workspace skips payment.
4. The workspace opens. Partners they listed already exist, so an admin only has to issue the cards.

## From the demo email

The automatic demo email has its own setup link, at the normal Workspace price. Opening it creates the workspace, prefilled from the request form, and continues at step 2. Nothing is created if the link is never opened. These customers show **Started from the demo email** in Setup links.

The button goes straight to setup only with a live Stripe key (or on staging). With test payments it opens a ready-written email asking for a link instead, because a test card would open a real workspace. Emails already sent keep the button they were sent with.

The queued email in Cosmos holds the link for 90 days. It opens only an empty, unpaid workspace, and stops working for anyone else once an account is bound.

## Who can claim a link

The link is a single-use 256-bit secret for an empty workspace, so the sign-in email does not have to match the invited email. The first account to save details is bound to the workspace, and no other account can continue. **New link** releases that binding and stops the old link. Staff invitations and sales links still require the invited email.

## Progress

| API status | Shown as | Meaning |
| --- | --- | --- |
| Waiting to start | Link not opened yet | The link has not been opened. |
| Link opened | Setup started | Opened, details not saved. |
| Awaiting payment | Ready to pay | Details saved, not paid. |
| Asked for a new link | Asked for a new link | The link expired and the customer asked for another. |
| Payment confirmed | Paid | Paid, the dashboard is opening. |
| Owner account connected | All set | The dashboard is open. |
