using System.Globalization;
using Microsoft.AspNetCore.Authentication;

namespace BridgeWay.Api;

/// <summary>
/// Caps a sign-in at 12 hours, however active it is. The cookie handler moves <c>IssuedUtc</c> forward each time it
/// renews a sliding session, so the original sign-in time is kept separately.
/// </summary>
public static class SessionLimit
{
    public static readonly TimeSpan Maximum = TimeSpan.FromHours(12);
    const string Key = "bridgeway.signed-in-at";

    public static void Start(AuthenticationProperties session, DateTimeOffset now) =>
        session.Items[Key] = now.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);

    /// <summary>A session without a recorded start predates this limit, so it has to sign in again.</summary>
    public static bool IsOver(AuthenticationProperties session, DateTimeOffset now) =>
        !session.Items.TryGetValue(Key, out var value) ||
        !long.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var started) ||
        now.ToUnixTimeSeconds() - started > (long)Maximum.TotalSeconds;
}
