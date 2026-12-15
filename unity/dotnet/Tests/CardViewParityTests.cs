using System.Collections.Generic;
using System.IO;
using System.Linq;
using CargoDistrict.Game;
using CargoDistrict.Sim;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

/// <summary>Web 3.37 CANLI-1 + 3.38 UI-3 → Unity: tests/unity/parity.dump.test.ts "cardview + canli1" çıktısıyla karşılaştırma.</summary>
public class CardViewParityTests
{
    static JObject Data()
    {
        var p = Path.Combine(Parity.Dir, "cardview.json");
        if (Parity.Dir == "" || !File.Exists(p)) Assert.Ignore("TS çıktısı yok: " + p);
        return JObject.Parse(File.ReadAllText(p));
    }

    [Test]
    public void CardView_MatchesTypeScript()
    {
        foreach (JObject k in (JArray)Data()["cases"])
        {
            var r = Save.Deserialize((string)k["save"]);
            Assert.That(r.Ok, Is.True, "kayıt açılmadı: " + r.Error);
            var sim = r.Sim; var seed = (double)k["seed"];
            var all = sim.State.Contracts.Where(c => c.Internal != true).ToList();
            foreach (JObject n in (JArray)k["nets"])
            {
                var c = sim.Contract((string)n["id"]); var cs = CardView.Net(sim, c);
                if (n["net"].Type == JTokenType.Null) Assert.That(cs, Is.Null, $"{seed} {c.Id}");
                else Assert.That(cs, Is.EqualTo((double)n["net"]).Within(1e-9), $"{seed} {c.Id} net");
            }
            Assert.That(CardView.ProductsIn(all), Is.EqualTo(k["products"].ToObject<List<string>>()), $"{seed} ürünler");
            foreach (JObject f in (JArray)k["filters"])
            {
                var ff = f["f"];
                var filter = new CardView.Filter
                {
                    Product = (string)ff["product"],
                    Dist = (string)ff["dist"] == "near" ? CardView.Dist.Near : (string)ff["dist"] == "far" ? CardView.Dist.Far : CardView.Dist.All,
                    GainOnly = (string)ff["profit"] == "gain",
                };
                Assert.That(CardView.FilterContracts(sim, all, filter).Select(c => c.Id).ToList(), Is.EqualTo(f["ids"].ToObject<List<string>>()), $"{seed} süzgeç {ff}");
            }
            Assert.That(sim.State.Vehicles.Select(v => CardView.Group(v).ToString().ToLowerInvariant()).ToList(), Is.EqualTo(k["groups"].ToObject<List<string>>()), $"{seed} gruplar");
            var ids = sim.State.Vehicles.Select(v => v.Id).ToList();
            string Plan(IEnumerable<(string contractId, string vehicleId)> p) => string.Join(",", p.Select(x => x.contractId + ":" + x.vehicleId));
            string PlanTs(JToken p) => string.Join(",", p.Select(x => (string)x["contractId"] + ":" + (string)x["vehicleId"]));
            var before = Save.Serialize(sim, new System.DateTime(1970, 1, 1, 0, 0, 0, System.DateTimeKind.Utc));
            Assert.That(Plan(CardView.PlanBatchAssign(sim, ids)), Is.EqualTo(PlanTs(k["planAll"])), $"{seed} plan");
            Assert.That(Plan(CardView.PlanBatchAssign(sim, ids.Take(1))), Is.EqualTo(PlanTs(k["planOne"])), $"{seed} plan tek");
            Assert.That(Save.Serialize(sim, new System.DateTime(1970, 1, 1, 0, 0, 0, System.DateTimeKind.Utc)), Is.EqualTo(before), "plan simülasyonu değiştirmemeli");
            Assert.That(((JArray)k["planAll"]).Count, Is.GreaterThan(0), "senaryoda plan boş olmamalı");
        }
    }

    [Test]
    public void WeekTheme_And_Streak_MatchTypeScript()
    {
        var d = Data();
        foreach (JObject c in (JArray)d["cal"])
        {
            var key = (string)c["k"];
            Assert.That(WeekTheme.WeekOf(key), Is.EqualTo((long)c["week"]), key + " hafta");
            Assert.That(WeekTheme.For(key).Id, Is.EqualTo((string)c["theme"]), key + " tema");
            Assert.That(WeekTheme.DaysLeft(key), Is.EqualTo((int)c["left"]), key + " kalan");
        }
        foreach (JObject s in (JArray)d["streaks"])
        {
            var played = new HashSet<string>(s["played"].ToObject<List<string>>());
            var info = DailyStreak.Compute(played.Contains, (string)s["today"]);
            var exp = s["info"];
            var tag = string.Join(" ", played) + " / " + (string)s["today"];
            Assert.That(info.Streak, Is.EqualTo((int)exp["streak"]), tag + " seri");
            Assert.That(info.RestUsedThisWeek, Is.EqualTo((bool)exp["restUsedThisWeek"]), tag + " mola hakkı");
            Assert.That(info.RestDays, Is.EqualTo(exp["restDays"].ToObject<List<string>>()), tag + " mola günleri");
        }
    }
}
