using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using CargoDistrict.Sim;
using Newtonsoft.Json.Linq;
using NUnit.Framework;
using SimCore = CargoDistrict.Sim.Sim;
using static CargoDistrict.Sim.Balance;

/// <summary>tests/unity/parity.dump.test.ts "ops" senaryosunun kaydettiği işlemleri aynı adımda oynatır.</summary>
public static class OpReplay
{
    static object Pascal(object o, string name)
    {
        var t = o.GetType(); var n = char.ToUpperInvariant(name[0]) + name.Substring(1);
        var f = t.GetField(n, BindingFlags.Public | BindingFlags.Instance);
        if (f == null) throw new Exception($"alan yok: {t.Name}.{n}");
        return f;
    }
    static object Get(object o, JToken seg)
    {
        if (o is IList l) return l[(int)seg];
        var t = o.GetType();
        if (t.IsGenericType && t.GetGenericTypeDefinition() == typeof(JsMap<>)) return t.GetProperty("Item").GetValue(o, new object[] { (string)seg });
        return ((FieldInfo)Pascal(o, (string)seg)).GetValue(o);
    }
    /// <summary>Fikstür: durumda bir alanı yolla ayarlar (TS'de o[k] = v).</summary>
    public static void Set(SimCore sim, JArray path, JToken value)
    {
        object o = sim.State;
        for (var i = 0; i < path.Count - 1; i++) o = Get(o, path[i]);
        var last = path[path.Count - 1];
        if (o is IList l) { var et = l.GetType().GetGenericArguments()[0]; l[(int)last] = value.ToObject(et, SimJson.Serializer); return; }
        var t = o.GetType();
        if (t.IsGenericType && t.GetGenericTypeDefinition() == typeof(JsMap<>)) { t.GetProperty("Item").SetValue(o, value.ToObject(t.GetGenericArguments()[0], SimJson.Serializer), new object[] { (string)last }); return; }
        var f = (FieldInfo)Pascal(o, (string)last); f.SetValue(o, value.ToObject(f.FieldType, SimJson.Serializer));
    }

    public static object Run(SimCore sim, string op, JArray a)
    {
        T Arg<T>(int i) => a[i].ToObject<T>(SimJson.Serializer);
        string S(int i) => (string)a[i];
        double D(int i) => (double)a[i];
        Func<double, double, string> tb = (x, y) => City.TileBlockReason(sim, x, y);
        switch (op)
        {
            case "set": Set(sim, (JArray)a[0], a[1]); return null;
            case "weekBoost": sim.WeekBoost = a[0].Type == JTokenType.Null ? null : new WeekBoost(S(0), D(1)); return null;
            case "placeBuilding": return City.PlaceBuilding(sim, S(0), D(1), D(2), (int)D(3));
            case "applyRoad": return City.ApplyRoad(sim, Arg<Point>(0), Arg<Point>(1), S(2));
            case "undoLast": return City.UndoLast(sim);
            case "buyParcel": return City.BuyParcel(sim, D(0));
            case "buyVehicle": return Fleet.Buy(sim, S(0), S(1));
            case "createLine": return Lines.Create(sim, Arg<LineDraft>(0));
            case "setLineActive": Lines.SetActive(sim, S(0), (bool)a[1]); return null;
            case "openAirLink": return Logistics.OpenAirLink(sim, S(0));
            case "dispatchAir": return Logistics.DispatchAir(sim, S(0), S(1));
            case "configureAirRoute": return Logistics.ConfigureAirRoute(sim, Arg<AirRoute>(0));
            case "stopAirRoute": Logistics.StopAirRoute(sim, S(0)); return null;
            case "openPort": return Port.Open(sim, S(0));
            case "stageToQuay": return Port.StageToQuay(sim, S(0));
            case "sail": return Port.Sail(sim);
            case "plantField": return Fields.Plant(sim, S(0), D(1), D(2), tb);
            case "removeField": return Fields.Remove(sim, S(0));
            case "takeLoan": return Loan.Take(sim, D(0));
            case "repayLoan": return Loan.Repay(sim, (bool)a[0]);
            case "refreshOrders": return Orders.Refresh(sim, S(0));
            case "claimOrder": return Orders.Claim(sim, S(0));
            case "markSeen": Offline.MarkSeen(sim, D(0)); return null;
            case "accrueOffline": return Offline.Accrue(sim, D(0));
            case "claimOffline": return Offline.Claim(sim);
            case "startVenture": return Ventures.Start(sim, S(0), S(1));
            case "claimVenture": return Ventures.Claim(sim);
            case "buyResearch": return Ventures.BuyResearch(sim, S(0));
            case "tickWelcome": return Residents.TickWelcome(sim);
            case "restyle": return CityEditsOps.Restyle(sim, S(0));
            case "removeObject": CityEditsOps.Remove(sim, S(0)); return null;
            case "restoreObject": CityEditsOps.Restore(sim, S(0)); return null;
            case "placeDecor":
            {
                var r = Looks.DecorBlockReason(sim, S(0), D(1), D(2)); if (r != null) return r;
                sim.State.Looks.Decor.Add(new PlacedDecor { Id = "d" + Js.NumberToString(sim.State.NextId++), Item = S(0), X = D(1), Y = D(2), Rot = ((D(3) % 4) + 4) % 4 });
                return null;
            }
            case "startHouseUpgrade": return Upgrade.Start(sim, S(0));
        }
        throw new Exception("bilinmeyen işlem: " + op);
    }

    public static JToken Norm(object r) => r switch
    {
        null => JValue.CreateNull(),
        bool b => new JValue(b),
        Check c => new JValue(c.Ok),
        string s => new JValue(s),
        double d => new JValue(d),
        int i => new JValue((double)i),
        _ => new JValue("obj"),
    };
}

public class SimOpsParityTests
{
    const double CHECK_EVERY = 240, TOTAL = 2160, AFTER_LOAD = 720;

    [Test]
    public void ModuleOps_MatchTypeScript()
    {
        var cases = Parity.Load("ops.json");
        var report = new List<string>();
        foreach (var k in cases)
        {
            var name = (string)k["name"]; var seed = (double)k["seed"]; var start = (string)k["start"];
            var sim = start == "classic" ? SimCore.NewGameClassic(seed) : start == "small" ? SimCore.NewGame(seed) : SimCore.NewGameFounding(seed);
            var ops = ((JArray)k["ops"]).Cast<JObject>().ToList();
            var cps = (JArray)k["checkpoints"];
            int oi = 0, ci = 0, steps = 0, okCount = 0;
            void Cmp(JToken ts, string label)
            {
                var diff = Parity.Diff(ts, SimJson.ToToken(sim.State));
                Assert.That(diff, Is.Empty, $"{name} {label} (t={sim.State.Time}, adım {steps}):\n" + string.Join("\n", diff));
            }
            void Replay()
            {
                while (oi < ops.Count && (int)ops[oi]["step"] == steps)
                {
                    var o = ops[oi++]; var op = (string)o["op"];
                    var got = OpReplay.Norm(OpReplay.Run(sim, op, (JArray)o["args"]));
                    var want = o["r"];
                    Assert.That(Parity.Diff(want, got), Is.Empty, $"{name} adım {steps} {op}({o["args"].ToString(Newtonsoft.Json.Formatting.None)}): ts={want} cs={got}");
                    if (got.Type == JTokenType.Boolean && (bool)got) okCount++;
                }
            }
            Replay();
            Cmp(cps[ci++], "başlangıç");
            var st = new ParityBot.St();
            void Run(double until)
            {
                while (sim.State.Time < until - 1e-9)
                {
                    sim.Step(SIM_DT); steps++; ParityBot.Look(sim, st); Replay();
                    if (ci < cps.Count && sim.State.Time >= ci * CHECK_EVERY - 1e-9) Cmp(cps[ci++], $"kontrol {ci - 1}");
                }
            }
            Run(TOTAL);
            var loaded = Save.Deserialize((string)k["save"]);
            Assert.That(loaded.Ok, $"{name}: TS kaydı açılamadı: {loaded.Error}");
            Assert.That(loaded.Repairs, Is.EqualTo(k["repairs"].ToObject<List<string>>()));
            sim = loaded.Sim;
            Cmp(k["loadedState"], "kayıt açıldı");
            Run(TOTAL + AFTER_LOAD);
            Assert.That(oi, Is.EqualTo(ops.Count), $"{name}: oynatılmayan işlem");
            Assert.That(ci, Is.EqualTo(cps.Count), $"{name}: kontrol noktası sayısı");
            report.Add($"{name}: {ops.Count} işlem ({okCount} başarılı), {cps.Count} kontrol noktası · hat {sim.State.Lines.Count}, uçuş {sim.State.Logistics?.Completed}, sefer {sim.State.Port?.Voyages}, tarla {sim.State.Fields?.Count}, dekor {sim.State.Looks.Decor.Count}");
        }
        TestContext.WriteLine(string.Join("\n", report));
    }

    [Test]
    public void LegacyAndBrokenSaves_MatchTypeScript()
    {
        var rows = Parity.Load("saves.json");
        var report = new List<string>();
        foreach (var r in rows)
        {
            var name = (string)r["name"];
            var got = Save.Deserialize((string)r["json"]);
            Assert.That(got.Ok, Is.EqualTo((bool)r["ok"]), $"{name}: ok farklı (cs hata {got.Error})");
            if (!got.Ok) { Assert.That(got.Error, Is.EqualTo((string)r["error"]), name); report.Add($"{name}:{got.Error}"); continue; }
            Assert.That(got.MigratedFrom, Is.EqualTo(r["migratedFrom"].Type == JTokenType.Null ? (int?)null : (int)r["migratedFrom"]), name);
            Assert.That(got.Repairs, Is.EqualTo(r["repairs"].ToObject<List<string>>()), name);
            var d = Parity.Diff(r["loaded"], SimJson.ToToken(got.Sim.State));
            Assert.That(d, Is.Empty, $"{name} açılış:\n" + string.Join("\n", d));
            var sim = got.Sim; var st = new ParityBot.St { Last = sim.State.Time, LastBuild = sim.State.Time };
            var t0 = sim.State.Time;
            while (sim.State.Time < t0 + 360 - 1e-9) { sim.Step(SIM_DT); ParityBot.Look(sim, st); }
            d = Parity.Diff(r["after"], SimJson.ToToken(sim.State));
            Assert.That(d, Is.Empty, $"{name} 360 sn sonra:\n" + string.Join("\n", d));
            report.Add($"{name}:ok");
        }
        TestContext.WriteLine(string.Join(" ", report));
    }
}
