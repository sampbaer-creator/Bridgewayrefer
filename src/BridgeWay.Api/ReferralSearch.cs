using System.Globalization;
using Microsoft.Azure.Cosmos;

namespace BridgeWay.Api;

public static class ReferralSearch
{
    static readonly TimeZoneInfo OfficeTime = TimeZoneInfo.FindSystemTimeZoneById("America/Denver");
    const string Unresolved = "c.status NOT IN ('Completed', 'Won', 'Closed')";
    // Mirrors isOverdue/attention rules in bridgeway-web/lib/follow-up.ts.
    const string Attention = "(" + Unresolved + " AND (c.status = 'New' OR NOT IS_DEFINED(c.ownerId) OR IS_NULL(c.ownerId) OR c.ownerId = '' OR (IS_STRING(c.nextActionAt) AND c.nextActionAt < @now)))";

    public static QueryDefinition Build(string businessId, string? search, string? status, string? partner, string? from, string? to, bool unresolved, bool attention = false, DateTimeOffset? now = null, string? owner = null, string? due = null, string? office = null)
    {
        var (where, parameters) = Filters(businessId, search, status, partner, from, to, unresolved, attention, now, owner, due, office);
        return Create("SELECT * FROM c WHERE " + where + (string.IsNullOrEmpty(due) ? " ORDER BY c.createdAt DESC" : " ORDER BY c.nextActionAt ASC"), parameters);
    }

    /// <summary>Per-status totals for every referral matching the filters other than status, so the status chips stay stable while paging.</summary>
    public static QueryDefinition BuildStatusCounts(string businessId, string? search, string? partner, string? from, string? to, bool unresolved, bool attention = false, DateTimeOffset? now = null, string? owner = null, string? due = null, string? office = null)
    {
        var (where, parameters) = Filters(businessId, search, null, partner, from, to, unresolved, attention, now, owner, due, office);
        return Create("SELECT c.status AS status, COUNT(1) AS total FROM c WHERE " + where + " GROUP BY c.status", parameters);
    }

    /// <summary>Workspace-wide count of open referrals that are new, unassigned or overdue.</summary>
    public static QueryDefinition BuildAttentionCount(string businessId, DateTimeOffset? now = null)
    {
        var (where, parameters) = Filters(businessId, null, null, null, null, null, false, true, now);
        return Create("SELECT VALUE COUNT(1) FROM c WHERE " + where, parameters);
    }

    static QueryDefinition Create(string text, Dictionary<string, object> parameters)
    {
        var query = new QueryDefinition(text);
        foreach (var parameter in parameters) query.WithParameter(parameter.Key, parameter.Value);
        return query;
    }

    static (string Where, Dictionary<string, object> Parameters) Filters(string businessId, string? search, string? status, string? partner, string? from, string? to, bool unresolved, bool attention, DateTimeOffset? now, string? owner = null, string? due = null, string? office = null)
    {
        var text = "c.businessId = @business AND c.type = 'referral' AND (NOT IS_DEFINED(c.isTest) OR c.isTest = false)";
        var parameters = new Dictionary<string, object> { ["@business"] = businessId };
        if (!string.IsNullOrWhiteSpace(search))
        {
            if (search.Length > 120) throw new ApiError(400, "Keep the search under 120 characters.");
            text += " AND (CONTAINS(c.name, @search, true) OR CONTAINS(c.email, @search, true) OR CONTAINS(c.phone, @search, true) OR CONTAINS(c.partnerName, @search, true))";
            parameters["@search"] = search.Trim();
        }
        if (!string.IsNullOrEmpty(status))
        {
            if (!Submission.Statuses.Contains(status)) throw new ApiError(400, "Choose a valid referral status.");
            text += " AND c.status = @status"; parameters["@status"] = status;
        }
        if (!string.IsNullOrEmpty(partner))
        {
            if (partner.Length > 80) throw new ApiError(400, "Choose a valid partner.");
            text += " AND (c.partnerId = @partner OR c.doctorCode = @partner)"; parameters["@partner"] = partner;
        }
        if (!string.IsNullOrEmpty(office))
        {
            if (office.Length > 80) throw new ApiError(400, "Choose a valid receiving office.");
            text += office == "default"
                ? " AND (c.officeId = @office OR NOT IS_DEFINED(c.officeId) OR IS_NULL(c.officeId))"
                : " AND c.officeId = @office";
            parameters["@office"] = office;
        }
        if (!string.IsNullOrEmpty(owner))
        {
            if (owner.Length > 80) throw new ApiError(400, "Choose a valid staff member.");
            if (owner == "unassigned") text += " AND (NOT IS_DEFINED(c.ownerId) OR IS_NULL(c.ownerId) OR c.ownerId = '')";
            else { text += " AND c.ownerId = @owner"; parameters["@owner"] = owner; }
        }
        if (unresolved) text += " AND " + Unresolved;
        if (attention)
        {
            text += " AND " + Attention;
            parameters["@now"] = (now ?? DateTimeOffset.UtcNow).ToUniversalTime().ToString("O", CultureInfo.InvariantCulture);
        }
        if (!string.IsNullOrEmpty(due))
        {
            var current = (now ?? DateTimeOffset.UtcNow).ToUniversalTime();
            var tomorrow = TimeZoneInfo.ConvertTime(current, OfficeTime).Date.AddDays(1);
            var cutoff = new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(tomorrow, OfficeTime)).ToString("O", CultureInfo.InvariantCulture);
            text += " AND " + Unresolved + " AND IS_STRING(c.nextActionAt)";
            switch (due)
            {
                case "overdue":
                    text += " AND c.nextActionAt < @now";
                    parameters["@now"] = current.ToString("O", CultureInfo.InvariantCulture);
                    break;
                case "today":
                    text += " AND c.nextActionAt >= @now AND c.nextActionAt < @tomorrow";
                    parameters["@now"] = current.ToString("O", CultureInfo.InvariantCulture);
                    parameters["@tomorrow"] = cutoff;
                    break;
                case "upcoming":
                    text += " AND c.nextActionAt >= @tomorrow";
                    parameters["@tomorrow"] = cutoff;
                    break;
                default:
                    throw new ApiError(400, "Choose a valid follow-up queue.");
            }
        }
        foreach (var (value, name, comparison) in new[] { (from, "@from", ">="), (to, "@to", "<") })
        {
            if (string.IsNullOrEmpty(value)) continue;
            if (!DateTime.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) || date.Year < 2000 || date.Year > 9998)
                throw new ApiError(400, "Choose valid received dates.");
            if (name == "@to") date = date.AddDays(1);
            // Received dates are calendar days in Mountain Time, matching the reports.
            var boundary = TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(date, DateTimeKind.Unspecified), OfficeTime);
            text += $" AND c.createdAt {comparison} {name}";
            parameters[name] = boundary.ToString("yyyy-MM-dd'T'HH:mm:ss", CultureInfo.InvariantCulture);
        }
        if (!string.IsNullOrEmpty(from) && !string.IsNullOrEmpty(to) && string.CompareOrdinal(from, to) > 0) throw new ApiError(400, "The start date must be before the end date.");
        return (text, parameters);
    }
}
