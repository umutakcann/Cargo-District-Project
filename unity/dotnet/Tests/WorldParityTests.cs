using System.Linq;
using CargoDistrict.Sim;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

public class WorldParityTests
{
    [Test]
    public void GenerateWorld_MatchesTypeScript_AllSeedsAndLayouts()
    {
        var cases = Parity.Load("world.json");
        foreach (var c in cases)
        {
            double seed = (double)c["seed"]; int layout = (int)c["layout"];
            var (map, buildings) = World.Generate(seed, layout);
            var cs = new JObject { ["map"] = SimJson.ToToken(map), ["buildings"] = SimJson.ToToken(buildings) };
            var diff = Parity.Diff(c["world"], cs);
            Assert.That(diff, Is.Empty, $"seed {seed} layout {layout}:\n" + string.Join("\n", diff));
        }
        TestContext.WriteLine($"{cases.Count} dünya karşılaştırıldı");
    }
}
