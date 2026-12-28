# Customer setup

1. An admin or salesperson creates a setup link at **Setup links** or `/sales`. Anything they fill in (business, owner, phone, industry) is prefilled for the customer. They can show a QR code, text, share or copy the link.
2. The customer opens the link, sees the business and price, and signs in with **any** Google or Microsoft account.
3. They confirm details, list partners, pick cards, then pay. A $0 workspace skips payment.
4. The workspace opens. Partners they listed already exist, so an admin only has to issue the cards.

## Who can claim a link

The link is a single-use 256-bit secret for an empty workspace, so the sign-in email does not have to match the invited email. The first account to save details is bound to the workspace, and no other account can continue. **New link** releases that binding and stops the old link. Staff invitations and sales links still require the invited email.

## Progress

| Status | Meaning |
| --- | --- |
| Waiting to start | The link has not been opened. |
| Link opened | Opened, details not saved. |
| Awaiting payment | Details saved, not paid. |
| Asked for a new link | The link expired and the customer asked for another. |
