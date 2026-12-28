using System.Globalization;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>
/// A lower monthly price a platform admin gives one customer when issuing a setup link. The customer stays on the
/// normal Stripe Price; a coupon made for that customer takes the difference off each invoice. A $0 price with no
/// end date never reaches Stripe: the workspace opens as billing exempt (demo and comped businesses).
/// </summary>
public sealed record SubscriptionDiscount(int ListPriceUsd, int PriceUsd, int? Months)
{
    public const int MaxMonths = 36;
    public int AmountOffCents => (ListPriceUsd - PriceUsd) * 100;
    public bool IsFree => PriceUsd == 0 && Months is null;
    /// <summary>What the customer and the admin see, such as "$30/month for the first 6 months, then $50/month".</summary>
    public string Label => Months is int months
        ? $"{PriceLabel(PriceUsd)} for the first {(months == 1 ? "month" : months + " months")}, then {PriceLabel(ListPriceUsd)}"
        : PriceLabel(PriceUsd);

    public static string PriceLabel(int amountUsd) => amountUsd == 0 ? "Free" : "$" + amountUsd.ToString(CultureInfo.InvariantCulture) + "/month";

    /// <summary>Returns null when the price is blank or the normal price. Months blank means for as long as they subscribe.</summary>
    public static SubscriptionDiscount? Create(int listPriceUsd, int? priceUsd, int? months)
    {
        if (priceUsd is null || priceUsd == listPriceUsd) return null;
        if (priceUsd < 0 || priceUsd > listPriceUsd) throw new ApiError(400, $"Enter a monthly price from $0 to ${listPriceUsd}.");
        if (months is < 1 or > MaxMonths) throw new ApiError(400, $"Choose a discount length from 1 to {MaxMonths} months.");
        return new SubscriptionDiscount(listPriceUsd, priceUsd.Value, months);
    }

    public static SubscriptionDiscount? FromBusiness(JObject business, int listPriceUsd) =>
        business.Value<int?>("discountedMonthlyUsd") is int price && price >= 0 && price < listPriceUsd
            ? new SubscriptionDiscount(listPriceUsd, price, business.Value<int?>("discountMonths"))
            : null;

    public static string LabelFor(JObject business, int listPriceUsd) =>
        FromBusiness(business, listPriceUsd)?.Label ?? PriceLabel(listPriceUsd);

    /// <summary>
    /// The discount Stripe is applying now. Stripe empties "discounts" when a limited-time coupon ends, so the
    /// amount from our own metadata counts only while a discount is attached.
    /// </summary>
    public static long ActiveCents(JObject subscription)
    {
        var attached = subscription["discounts"] is JArray { Count: > 0 } || subscription["discount"] is JObject;
        return attached && long.TryParse((subscription["metadata"] as JObject)?.Value<string>("discountCents"), NumberStyles.None, CultureInfo.InvariantCulture, out var cents) ? cents : 0;
    }
}
