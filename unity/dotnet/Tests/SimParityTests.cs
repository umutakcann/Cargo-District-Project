using System.Collections.Generic;
using System.Linq;
using CargoDistrict.Sim;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using SimCore = CargoDistrict.Sim.Sim;
using static CargoDistrict.Sim.Balance;

/// <summary>tests/unity/parity.dump.test.ts içindeki botun birebir kopyası. Kurallar iki tarafta aynı kalmalı.</summary>
public static class ParityBot
{
    public class St { public double Last, LastBuild; }
    public static void Look(SimCore sim, St st)
    {
        var s = sim.State;
        if (s.Time - st.Last < 5) return; st.Last = s.Time;
        var idle = s.Vehicles.Where(v => v.State == "idle" && string.IsNullOrEmpty(v.LineId)).ToList();
        void Assign(Contract c) { var v = idle.FirstOrDefault(x => Contracts.CanAssign(sim, c, x).Ok); if (v != null && Contracts.Assign(sim, c.Id, v.Id).Ok) idle.Remove(v); }
        foreach (var c in s.Contracts.Where(c => c.Internal == true && c.Status == "accepted" && string.IsNullOrEmpty(c.VehicleId)).ToList()) Assign(c);
        foreach (var c in s.Contracts.Where(c => c.Internal != true && c.Status == "accepted" && string.IsNullOrEmpty(c.VehicleId)).ToList()) Assign(c);
        if (s.Time - st.LastBuild >= 30)
        {
            st.LastBuild = s.Time;
            var dep = sim.OwnedDepots().FirstOrDefault();
            if (dep != null && idle.Count == 0) foreach (var k in new[] { "capacity", "dock" }) { var u = DepotOps.UpgradeInfo(sim, dep.Id, k); if (u.Ok && s.Cash > u.Cost + 6000) { DepotOps.UpgradeDepot(sim, dep.Id, k); break; } }
            if (!s.Buildings.Any(b => b.Construction != null) && s.Cash > CityConfig.BUILDS["house"].Cost + 6000)
            {
                var n = sim.Map.Size; var done = false;
                for (var y = 1; y < n - 2 && !done; y++) for (var x = 1; x < n - 2 && !done; x++) foreach (var r in new[] { 0, 1, 2, 3 }) { if (City.CheckPlacement(sim, "house", x, y, r).Ok) { done = City.PlaceBuilding(sim, "house", x, y, r).Ok; break; } }
            }
        }
        foreach (var c in s.Contracts.Where(c => c.Status == "open" && c.Internal != true).ToList()) if (Contracts.Accept(sim, c.Id).Ok) Assign(c);
        var depot = sim.OwnedDepots().FirstOrDefault();
        if (depot != null && idle.Count == 0 && s.Cash > 12000) foreach (var t in new[] { "truck", "medium", "van" }) if (Fleet.CanBuy(sim, t, depot).Ok && s.Cash > VEHICLE_TYPES[t].Price * 2.5) { Fleet.Buy(sim, t, depot.Id); break; }
    }
}

public class SimParityTests
{
    const double CHECK_EVERY = 240, TOTAL = 2160, AFTER_LOAD = 720;

    [Test]
    public void BotPlaythrough_MatchesTypeScript_StepByStep()
    {
        var cases = Parity.Load("sim.json");
        var report = new List<string>();
        foreach (var k in cases)
        {
            var name = (string)k["name"]; var seed = (double)k["seed"];
            var sim = (string)k["start"] == "classic" ? SimCore.NewGameClassic(seed) : SimCore.NewGame(seed);
            var st = new ParityBot.St();
            var cps = (JArray)k["checkpoints"];
            var idx = 0;
            void Cmp(JToken ts, string label)
            {
                var diff = Parity.Diff(ts, SimJson.ToToken(sim.State));
                Assert.That(diff, Is.Empty, $"{name} {label} (t={sim.State.Time}):\n" + string.Join("\n", diff));
            }
            Cmp(cps[idx++], "başlangıç");
            void Run(double until, bool check)
            {
                while (sim.State.Time < until - 1e-9)
                {
                    sim.Step(SIM_DT); ParityBot.Look(sim, st);
                    if (check && idx < cps.Count && sim.State.Time >= idx * CHECK_EVERY - 1e-9) Cmp(cps[idx++], $"kontrol {idx - 1}");
                }
            }
            Run(TOTAL, true);
            // TS kaydı C#'ta açılır (özet doğrulanır) ve aynı noktadan devam eder
            var loaded = Save.Deserialize((string)k["save"]);
            Assert.That(loaded.Ok, $"{name}: TS kaydı açılamadı: {loaded.Error}");
            Assert.That(loaded.Repairs, Is.EqualTo(k["repairs"].ToObject<List<string>>()));
            sim = loaded.Sim;
            Cmp(k["afterLoad"], "kayıt açıldı");
            Run(TOTAL + AFTER_LOAD, true);
            Assert.That(idx, Is.EqualTo(cps.Count), $"{name}: kontrol noktası sayısı");
            report.Add($"{name}: {cps.Count} kontrol, gün {sim.State.Day}, kasa {sim.State.Cash:0}, teslim {sim.State.CompletedContracts}, araç {sim.State.Vehicles.Count}, konut {sim.State.Buildings.Count(b => b.Kind == "house" && b.BuiltBy != null)}");
        }
        TestContext.WriteLine(string.Join("\n", report));
    }

    [Test]
    public void Save_RoundTrip_KeepsStateAndChecksum()
    {
        var sim = SimCore.NewGameClassic(20261008);
        var st = new ParityBot.St();
        while (sim.State.Time < 600) { sim.Step(SIM_DT); ParityBot.Look(sim, st); }
        var text = Save.Serialize(sim);
        var r = Save.Deserialize(text);
        Assert.That(r.Ok, r.Error);
        // ilk açılışta TS ile aynı onarımlar olabilir (biten işteki eski vehicleId); ikinci tur değişmez olmalı
        var r2 = Save.Deserialize(Save.Serialize(r.Sim));
        Assert.That(r2.Ok, r2.Error);
        Assert.That(r2.Repairs, Is.Empty);
        Assert.That(Parity.Diff(SimJson.ToToken(r.Sim.State), SimJson.ToToken(r2.Sim.State)), Is.Empty);
        Assert.That(Save.Deserialize(text.Replace("\"cash\":", "\"cash\":1")).Error, Is.EqualTo("checksum"));
        Assert.That(Save.Deserialize("{nope").Error, Is.EqualTo("parse"));
        Assert.That(Save.Deserialize("{\"version\":99,\"state\":{}}").Error, Is.EqualTo("version"));
    }

    [Test]
    public void JsNumberFormatting_MatchesJavaScript()
    {
        var cases = new (double, string)[] { (0, "0"), (5, "5"), (-3.5, "-3.5"), (0.1 + 0.2, "0.30000000000000004"), (1e21, "1e+21"), (1e-7, "1e-7"), (123456789012, "123456789012"), (0.000001, "0.000001"), (1.5e-10, "1.5e-10"), (2.5e25, "2.5e+25") };
        foreach (var (d, s) in cases) Assert.That(Js.NumberToString(d), Is.EqualTo(s), d.ToString("R"));
    }
}
