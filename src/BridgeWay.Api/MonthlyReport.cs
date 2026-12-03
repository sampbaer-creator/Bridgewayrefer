using System.Globalization;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public static class MonthlyReport
{
    static readonly TimeZoneInfo Mountain = TimeZoneInfo.FindSystemTimeZoneById("America/Denver");
    public static object Build(List<JObject> referrals, List<JObject> doctors, List<JObject> opens, string? month, DateTimeOffset? clock = null, List<JObject>? histories = null, List<JObject>? receivingOffices = null)
    {
        var today = TimeZoneInfo.ConvertTime(clock ?? DateTimeOffset.UtcNow, Mountain);
        var selected = month is null ? new DateTime(today.Year, today.Month, 1) : ParseMonth(month);
        string Key(DateTime date) => date.ToString("yyyy-MM", CultureInfo.InvariantCulture);
        var selectedKey = Key(selected);
        var partnerDocuments = doctors.Where(d => d.Value<string>("type") == "partner").ToDictionary(d => d.Value<string>("id")!, d => (Name: d.Value<string>("name") ?? "Former referring partner", Active: d.Value<bool>("active")));
        var cardToPartner = doctors.Where(d => d.Value<string>("type") != "partner" && d.Value<string>("partnerId") is not null).ToDictionary(d => d.Value<string>("id")!, d => d.Value<string>("partnerId")!);
        var offices = new Dictionary<string, (string Name, bool Active)>(partnerDocuments);
        foreach (var card in doctors.Where(d => d.Value<string>("type") != "partner"))
        {
            var id = cardToPartner.GetValueOrDefault(card.Value<string>("id") ?? "", card.Value<string>("id") ?? "direct");
            if (!offices.ContainsKey(id)) offices[id] = (card.Value<string>("partnerName") ?? card.Value<string>("officeName") ?? "Former referring partner", card.Value<bool>("active"));
        }
        referrals = referrals.Where(d => d.Value<bool?>("isTest") != true).ToList();
        opens = opens.Where(d => d.Value<bool?>("isTest") != true).ToList();
        histories = (histories ?? []).Where(d => d.Value<bool?>("isTest") != true).ToList();
        var forms = new List<(string Month, string Office, int Day)>(); var visits = new List<(string Month, string Office, int Day)>();
        var referralCohorts = new Dictionary<string, (string Partner, string ReceivingOffice)>();
        var receivingNames = (receivingOffices ?? []).ToDictionary(row => row.Value<string>("id")!,
            row => row.Value<string>("name") ?? "Former receiving office");
        var receivingEvents = new List<(string Month, string Office, string Kind)>();
        int invalid = 0;
        foreach (var (source, destination) in new[] { (referrals, forms), (opens, visits) })
        foreach (var doc in source)
        {
            if (!DateTimeOffset.TryParse(doc.Value<string>("createdAt"), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var stamp)) { invalid++; continue; }
            stamp = TimeZoneInfo.ConvertTime(stamp, Mountain);
            if (stamp.Year < 2000 || stamp.Year > today.Year + 1) { invalid++; continue; }
            var office = doc.Value<string>("partnerId") ?? doc.Value<string>("doctorCode");
            if (office is not null && cardToPartner.TryGetValue(office, out var partnerId)) office = partnerId;
            if (string.IsNullOrEmpty(office)) office = "direct";
            if (!offices.ContainsKey(office)) offices[office] = (office == "direct" ? "Direct requests" : doc.Value<string>("partnerName") ?? doc.Value<string>("doctorName") ?? "Former referring partner", office == "direct");
            var monthKey = stamp.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            var receivingId = doc.Value<string>("officeId") ?? "";
            destination.Add((monthKey, office, stamp.Day));
            var isReferral = ReferenceEquals(source, referrals);
            receivingEvents.Add((monthKey, receivingId, isReferral ? "submission" : "open"));
            if (isReferral && doc.Value<string>("id") is { Length: > 0 } referralId)
                referralCohorts[referralId] = (office, receivingId);
        }
        var outcomeStatuses = new HashSet<string>(["Completed", "Won"], StringComparer.OrdinalIgnoreCase);
        var outcomesByReferral = new Dictionary<string, (DateTimeOffset At, string Month, string Office, string ReceivingOffice)>(StringComparer.Ordinal);
        var outcomeHistoryIds = new HashSet<string>(StringComparer.Ordinal);
        void AddOutcome(string referralId, string? eventAt, string? attributedPartner, string? receivingOffice)
        {
            if (string.IsNullOrWhiteSpace(eventAt) || !DateTimeOffset.TryParse(eventAt, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var eventStamp)) { invalid++; return; }
            eventStamp = TimeZoneInfo.ConvertTime(eventStamp, Mountain);
            if (eventStamp.Year < 2000 || eventStamp.Year > today.Year + 1) { invalid++; return; }
            var office = attributedPartner;
            if (office is not null && cardToPartner.TryGetValue(office, out var partnerId)) office = partnerId;
            if (string.IsNullOrEmpty(office) && referralCohorts.TryGetValue(referralId, out var cohort)) office = cohort.Partner;
            if (string.IsNullOrEmpty(office)) office = "direct";
            if (!offices.ContainsKey(office)) offices[office] = ("Former referring partner", false);
            var key = (Month: eventStamp.ToString("yyyy-MM", CultureInfo.InvariantCulture), Office: office);
            if (!outcomesByReferral.TryGetValue(referralId, out var prior) || eventStamp < prior.At)
                outcomesByReferral[referralId] = (eventStamp, key.Month, key.Office,
                    receivingOffice ?? (referralCohorts.TryGetValue(referralId, out var original) ? original.ReceivingOffice : ""));
        }
        foreach (var history in histories)
            if (outcomeStatuses.Contains(history.Value<string>("status") ?? "") && history.Value<string>("referralId") is string referralId)
            {
                outcomeHistoryIds.Add(referralId);
                AddOutcome(referralId, history.Value<string>("changedAt"), history.Value<string>("partnerId"), history.Value<string>("officeId"));
            }
        // Legacy records without an outcome history use their latest update as the best available event date.
        foreach (var referral in referrals)
            if (outcomeStatuses.Contains(referral.Value<string>("status") ?? "") && referral.Value<string>("id") is string referralId && !outcomeHistoryIds.Contains(referralId))
                AddOutcome(referralId, referral.Value<string>("updatedAt") ?? referral.Value<string>("createdAt"), referral.Value<string>("partnerId") ?? referral.Value<string>("doctorCode"), referral.Value<string>("officeId"));
        int Outcomes(string key, string office) => outcomesByReferral.Values.Count(outcome => outcome.Month == key && outcome.Office == office);
        int Count(List<(string Month, string Office, int Day)> data, string key, string? office = null) => data.Count(x => x.Month == key && (office is null || x.Office == office));
        int calendarDays = DateTime.DaysInMonth(selected.Year, selected.Month);
        int days = selectedKey == today.ToString("yyyy-MM") ? today.Day : calendarDays;
        var rows = offices.Select(o => { var count = Count(forms, selectedKey, o.Key); var outcomes = Outcomes(selectedKey, o.Key); return new { officeId = o.Key, name = o.Value.Name, active = o.Value.Active, count, opens = Count(visits, selectedKey, o.Key), outcomes, cumulative = Enumerable.Range(1, days).Select(day => forms.Count(f => f.Office == o.Key && f.Month == selectedKey && f.Day <= day)).ToArray() }; }).OrderByDescending(o => o.count).ThenBy(o => o.name).ToArray();
        var trend = Enumerable.Range(-11, 12).Select(offset => Key(selected.AddMonths(offset))).Select(key => new { month = key, total = Count(forms, key), opens = Count(visits, key), outcomes = offices.Keys.Sum(id => Outcomes(key, id)), offices = offices.Keys.ToDictionary(id => id, id => Count(forms, key, id)), officeOpens = offices.Keys.ToDictionary(id => id, id => Count(visits, key, id)) }).ToArray();
        var earliest = new DateTime(today.Year, today.Month, 1).AddMonths(-11);
        var outcomeMonths = outcomesByReferral.Values.Select(outcome => outcome.Month).ToArray();
        foreach (var key in forms.Select(x => x.Month).Concat(visits.Select(x => x.Month)).Concat(outcomeMonths)) if (ParseMonth(key) < earliest) earliest = ParseMonth(key);
        var latest = new DateTime(today.Year, today.Month, 1);
        foreach (var key in forms.Select(x => x.Month).Concat(visits.Select(x => x.Month)).Concat(outcomeMonths)) if (ParseMonth(key) > latest) latest = ParseMonth(key);
        var months = new List<string>(); for (var date = earliest; date <= latest; date = date.AddMonths(1)) months.Add(Key(date));
        months.Add(selectedKey);
        receivingEvents.AddRange(outcomesByReferral.Values.Select(outcome => (outcome.Month, outcome.ReceivingOffice, "outcome")));
        var monthGroups = receivingEvents.GroupBy(item => item.Month).ToDictionary(group => group.Key);
        var yearGroups = receivingEvents.GroupBy(item => item.Month[..4]).OrderBy(group => group.Key).ToArray();
        object[] OfficeRows(IEnumerable<(string Month, string Office, string Kind)> events) =>
            events.GroupBy(item => item.Office)
                .Select(group => new
                {
                    officeId = group.Key,
                    name = group.Key.Length == 0 ? "Unattributed" : receivingNames.GetValueOrDefault(group.Key, "Former receiving office"),
                    total = group.Count(item => item.Kind == "submission"),
                    opens = group.Count(item => item.Kind == "open"),
                    outcomes = group.Count(item => item.Kind == "outcome")
                })
                .OrderByDescending(row => row.total).ThenBy(row => row.name).Cast<object>().ToArray();
        var periods = new
        {
            monthOffices = OfficeRows(monthGroups.TryGetValue(selectedKey, out var selectedEvents) ? selectedEvents : []),
            allTimeOffices = OfficeRows(receivingEvents),
            years = yearGroups.Select(group => new
            {
                label = group.Key,
                offices = OfficeRows(group),
                months = Enumerable.Range(1, 12)
                    .Where(number => group.Key != today.Year.ToString(CultureInfo.InvariantCulture) || number <= today.Month || monthGroups.ContainsKey(group.Key + "-" + number.ToString("00", CultureInfo.InvariantCulture)))
                    .Select(number =>
                    {
                        var key = group.Key + "-" + number.ToString("00", CultureInfo.InvariantCulture);
                        var data = monthGroups.TryGetValue(key, out var list) ? list : Enumerable.Empty<(string Month, string Office, string Kind)>();
                        return new { month = key, total = data.Count(item => item.Kind == "submission"), opens = data.Count(item => item.Kind == "open"), outcomes = data.Count(item => item.Kind == "outcome") };
                    }),
            })
        };
        return new { month = selectedKey, monthLabel = selected.ToString("MMMM yyyy", CultureInfo.InvariantCulture), timezone = "America/Denver", availableMonths = months.Distinct().OrderDescending().ToArray(), days = Enumerable.Range(1, days), calendarDays, isCurrentMonth = selectedKey == today.ToString("yyyy-MM"), total = rows.Sum(r => r.count), outcomes = rows.Sum(r => r.outcomes), outcomeLabel = "Completed requests this month", hasSubmissions = rows.Sum(r => r.count) > 0, linkOpens = rows.Sum(r => r.opens), referringOffices = rows.Count(r => r.officeId != "direct" && r.count > 0), offices = rows, invalidDates = invalid, periods, previousTotal = Count(forms, Key(selected.AddMonths(-1))), trend };
    }
    public static DateTime ParseMonth(string month)
    {
        if (!DateTime.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date) || date.Year < 2000 || date.Year > 9998) throw new ApiError(400, "Choose a valid month.");
        return date;
    }
}
