# Exchange email

All BridgeWay email is sent and received by one Exchange Online (Plan 1) mailbox. Cloudflare hosts the DNS records only.

| Address | Use |
|---|---|
| `sales@bridgewayrefer.com` | The mailbox's main address and the From address on every automatic email |
| `support@`, `hello@`, `demo@bridgewayrefer.com` | Aliases of the same mailbox, for incoming mail |

| Email | Sent to |
|---|---|
| Walkthrough reply | The address entered on the form |
| Walkthrough notice | `sales@bridgewayrefer.com` and `bridgewayrefer@outlook.com` |
| Setup link | The new customer; replies go to the salesperson when there is one |
| Welcome | The owner, once, when setup finishes |
| Referral alert | The workspace's main alert email, with no patient details |

## App access

The API signs in as the BridgeWay Entra app with its existing client ID and secret, in the Exchange tenant, and calls Microsoft Graph `users/{mailbox}/sendMail`. Settings on the API:

- `Bridgewayrefer__MailTenantId`: the Exchange tenant ID
- `Bridgewayrefer__MailboxUser`: the mailbox's sign-in name
- `Bridgewayrefer__MailFromAddress`: `sales@bridgewayrefer.com`

Access comes from Exchange RBAC for Applications: the `Application Mail.Send` role with a management scope that matches only this mailbox. Do not grant the Graph `Mail.Send` application permission in Entra. It would let the app send as every mailbox in the tenant. Check access with `Test-ServicePrincipalAuthorization`; changes can take up to two hours.

## DNS

MX, SPF, the two DKIM records and `autodiscover` point to Microsoft. Copy values from the Microsoft 365 admin center and keep one SPF record. DMARC is `p=reject`, so mail that fails both SPF and DKIM alignment is refused.

## If email stops

1. Admin > Setup links > **Send test email** shows Microsoft's response code. It goes to `sales@` and `bridgewayrefer@outlook.com`; check that both arrive. Only the second proves that outside email works.
2. 401 or an authorization error: the app secret expired or changed. It also signs staff in.
3. 403: the Exchange role or scope is missing.
4. Check that the Exchange subscription is active.
5. `sales@` has "Undeliverable" messages with `550 5.7.708`: Microsoft is blocking outside email for the whole account. It is common in the first days of a new subscription. Open a ticket in the Microsoft 365 admin center.

Microsoft accepting an email does not mean it was delivered. BridgeWay marks accepted emails as sent and does not retry a later bounce, so send those again by hand.
