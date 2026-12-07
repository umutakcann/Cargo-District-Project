using NUnit.Framework;
using CargoDistrict.Sim;

public class RngTests
{
    [Test]
    public void Mulberry32_MatchesTypeScript()
    {
        // değerler TS Rng(12345) ile üretildi (tools/unity/rng_ref.mjs)
        var r = new Rng(12345);
        Assert.That(r.Next(), Is.EqualTo(0.9797282677609473));
    }
}
