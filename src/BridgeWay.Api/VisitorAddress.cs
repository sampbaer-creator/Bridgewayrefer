using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace BridgeWay.Api;

/// <summary>
/// Which visitor a public request came from, for rate limits. Every request reaches this internal API through the web
/// app, which works out the visitor's address and always replaces this header (lib/visitor-address.ts).
/// </summary>
public static class VisitorAddress
{
    public const string Header = "X-BridgeWay-Visitor";

    public static string Key(HttpContext context) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Network(context.Request.Headers[Header].ToString(), context.Connection.RemoteIpAddress))));

    /// <summary>An IPv6 visitor usually controls a whole /64, so those count as one.</summary>
    public static string Network(string? forwarded, IPAddress? connection)
    {
        var address = IPAddress.TryParse(forwarded, out var parsed) ? parsed : connection;
        if (address is null) return "unknown";
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        if (address.AddressFamily != AddressFamily.InterNetworkV6) return address.ToString();
        var bytes = address.GetAddressBytes();
        Array.Clear(bytes, 8, 8);
        return new IPAddress(bytes) + "/64";
    }
}
