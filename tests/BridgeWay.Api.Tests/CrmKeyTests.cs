using BridgeWay.Api;
using Newtonsoft.Json.Linq;
using Xunit;

public class CrmKeyTests
{
    [Theory]
    [InlineData("(555) 010-2001", "5550102001")]
    [InlineData("+1 555 010 2001", "5550102001")]
    [InlineData("555.010.2001", "5550102001")]
    [InlineData("12", null)]
    public void PhonesMatchWhateverTheFormatting(string phone, string? expected) => Assert.Equal(expected, CrmEndpoints.PhoneKey(phone));

    [Theory]
    [InlineData("https://www.CedarDental.com/about", null, "cedardental.com")]
    [InlineData("cedardental.com", null, "cedardental.com")]
    [InlineData(null, "office@cedardental.com", "cedardental.com")]
    [InlineData(null, "someone@gmail.com", null)]
    public void WebsiteDomainsIgnoreWwwAndFreeMail(string? website, string? email, string? expected) => Assert.Equal(expected, CrmEndpoints.DomainKey(website, email));

    [Fact]
    public void SamePersonWithDifferentFormattingSharesKeys()
    {
        var a = new JObject { ["kind"] = "person", ["name"] = "Dr. Priya Shah", ["organization"] = "Lakeside Chiro", ["email"] = "Priya@Lakeside.example ", ["phone"] = "(555) 010-3000" };
        var b = new JObject { ["kind"] = "person", ["name"] = "dr priya shah", ["organization"] = "LAKESIDE CHIRO", ["email"] = "other@example.com", ["phone"] = "+1 555-010-3000" };
        Assert.NotEmpty(CrmEndpoints.Keys(a).Intersect(CrmEndpoints.Keys(b)));
        Assert.Contains("email:priya@lakeside.example", CrmEndpoints.Keys(a));
    }

    [Fact]
    public void OrganizationsOwnTheirDomainButPeopleDoNot()
    {
        var org = new JObject { ["kind"] = "organization", ["name"] = "Cedar Dental", ["website"] = "cedardental.com" };
        var person = new JObject { ["kind"] = "person", ["name"] = "Pat Lee", ["website"] = "cedardental.com" };
        Assert.Contains("domain:cedardental.com", CrmEndpoints.Keys(org));
        Assert.DoesNotContain(CrmEndpoints.Keys(person), k => k.StartsWith("domain:"));
    }

    [Fact]
    public void SameNameAtDifferentOrganizationsIsNotADuplicate()
    {
        var a = new JObject { ["kind"] = "person", ["name"] = "Alex Kim", ["organization"] = "Brightside" };
        var b = new JObject { ["kind"] = "person", ["name"] = "Alex Kim", ["organization"] = "Northside" };
        Assert.Empty(CrmEndpoints.Keys(a).Intersect(CrmEndpoints.Keys(b)));
    }
}
