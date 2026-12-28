using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public sealed record SubscriptionQuantity(int Quantity, long UnitAmountCents, long DiscountCents = 0)
{
    public decimal UnitAmountUsd => UnitAmountCents / 100m;
    public decimal MonthlyRecurringUsd => Math.Max(0, UnitAmountCents * Quantity - DiscountCents) / 100m;

    public static SubscriptionQuantity? FromStripe(JObject subscription)
    {
        if (subscription["items"] is not JObject items || items.Value<bool?>("has_more") == true ||
            items["data"] is not JArray { Count: 1 } rows || rows[0] is not JObject item ||
            item["price"] is not JObject price || price["recurring"] is not JObject recurring ||
            price.Value<string>("currency") != "usd" || price.Value<string>("billing_scheme") is not (null or "per_unit") ||
            recurring.Value<string>("interval") != "month" || recurring.Value<int?>("interval_count") is not (null or 1) ||
            recurring.Value<string>("usage_type") is not (null or "licensed") || price["transform_quantity"] is JObject ||
            price["unit_amount"]?.Type != JTokenType.Integer || item["quantity"]?.Type != JTokenType.Integer)
            return null;

        return Valid(item.Value<long?>("quantity"), price.Value<long?>("unit_amount"), SubscriptionDiscount.ActiveCents(subscription));
    }

    public static SubscriptionQuantity? FromBusiness(JObject business) =>
        Valid(business.Value<long?>("billedLocations"), business.Value<long?>("billingUnitAmountCents"), business.Value<long?>("billingDiscountCents") ?? 0);

    static SubscriptionQuantity? Valid(long? quantity, long? unitAmount, long discount) =>
        quantity is > 0 and <= int.MaxValue && unitAmount is >= 0
            ? new SubscriptionQuantity((int)quantity.Value, unitAmount.Value, Math.Max(0, discount))
            : null;
}
