using System;
using System.Collections.Generic;
using System.Linq;
using CargoDistrict.Sim;
using UnityEngine;
using UnityEngine.UI;
using static CargoDistrict.Sim.Balance;

namespace CargoDistrict.Game.UI
{
    /// <summary>
    /// Aşama 3b ekranları: görevler/hedefler/serbest oyun, günlük siparişler, Şehir Atölyesi (girişim + araştırma),
    /// dağıtım hatları, depo kartında hava kargo ve liman, ana menü, kayıt dışa/içe aktarma.
    /// Web karşılıkları: CompanyPanel, FreePlay, CityLab, FleetPanel (hatlar), Operations (hava), PortPanel, MainMenu, Saves.
    /// </summary>
    public partial class UiRoot
    {
        bool firstLoad = true, menuOpen, labCancelArm;
        string labPace = "relaxed";
        LineDraft draft; string editingLine;
        RectTransform menu;

        // ------------------------------------------------------------------ imzalar
        string CompanySig()
        {
            var s = Sim.State;
            return $"{s.Chapter.Claimed.Count}|{s.Chapter2?.Claimed.Count}|{s.Goals.Count}|{string.Join(",", s.Orders?.List.Select(o => o.Id + o.Claimed + Orders.Progress(Sim, o).cur) ?? new string[0])}" +
                   $"|{s.Ventures?.Active?.Path}{(s.Ventures?.Active != null ? string.Join(",", Ventures.Objectives(Sim, s.Ventures.Active.Path, s.Ventures.Active.Pace).Select(o => o.Cur)) : "")}" +
                   $"|{(s.Ventures != null ? Ventures.Points(s.Ventures) : 0)}|{labPace}{labCancelArm}|{s.FreePlay?.Claimed?.Count}";
        }

        string LinesSig() => string.Join(",", Sim.State.Lines.Select(l => l.Id + l.Status + l.Trips + l.Active)) + "|" + DraftSig();
        string DraftSig() => draft == null ? "-" : $"{draft.SourceId}{draft.DestId}{draft.Product}{draft.VehicleId}{draft.MaxLoad}{draft.MinLoad}{draft.TargetStock}{draft.Backhaul}{editingLine}";

        string DepotSig(Building b)
        {
            if (b.Kind != "depot") return "";
            var f = Logistics.ActiveFlight(Sim, b.Id);
            var p = Sim.State.Port;
            return $"{b.AirLink}{(f != null ? Logistics.FlightPhase(f, Sim.State.Time) : "")}{Sim.State.Logistics?.Completed}" +
                   $"{(p != null ? Port.QuayTotal(p) + "/" + p.Transfers.Count + Port.ShipPhase(Sim).phase + p.AutoSail : "noport")}";
        }

        static string Bar(double cur, double target) { var n = target <= 0 ? 10 : (int)Math.Round(10 * Math.Min(1, cur / target)); return new string('■', n) + new string('□', 10 - n); }

        // ================================================================== görevler, hedefler, serbest oyun
        void GoalsBody()
        {
            var s = Sim.State;
            var cur = Chapter.Current(Sim);
            foreach (var ch in new[] { "ch1", "ch2" })
            {
                var list = ch == "ch1" ? Chapter.CHAPTER1 : Chapter.CHAPTER2;
                var st = ch == "ch1" ? s.Chapter : s.Chapter2;
                var card = Card();
                Line(card, Loc.T(ch + ".title"), 15, K.Text, FontStyle.Bold);
                if (ch == "ch2" && !Chapter.Chapter2Open(Sim)) { Line(card, Loc.T("ch2.locked"), 13, K.Dim); continue; }
                if (st?.Completed == true) { Line(card, Loc.T("task.done"), 13, K.Ok); continue; }
                foreach (var t in list)
                {
                    var done = st != null && st.Claimed.Contains(t.Id);
                    var isCur = cur != null && cur.Id == t.Id && cur.Chapter == ch;
                    if (!done && !isCur) continue;
                    if (done) { Line(card, "✓ " + Loc.T($"{ch}.{t.Id}.title"), 13, K.Dim); continue; }
                    Line(card, "▶ " + Loc.T($"{ch}.{t.Id}.title"), 14, K.Action, FontStyle.Bold);
                    Line(card, Loc.T($"{ch}.{t.Id}.desc"), 13);
                    var pr = Chapter.Progress(Sim, t.Id);
                    if (pr.Target > 1) Line(card, $"{Bar(pr.Cur, pr.Target)}  {Js.Min(pr.Cur, pr.Target)}/{pr.Target}", 13, K.Dim);
                    Line(card, Loc.T("ch1.reward", ("amount", Loc.Num(t.Money))) + $" · {t.Xp} XP", 12, K.Ok);
                }
                var left = list.Count(t => st == null || !st.Claimed.Contains(t.Id)) - 1;
                if (left > 0) Line(card, L($"+{left} görev sırada", $"+{left} more tasks"), 12, K.Dim);
            }

            var gc2 = Card();
            Line(gc2, L("Şirket hedefleri", "Company goals"), 15, K.Text, FontStyle.Bold);
            foreach (var g in GOALS)
            {
                var done = s.Goals.Get(g.Id, false);
                var (c, tg) = Goals.Progress(Sim, g);
                Line(gc2, (done ? "✓ " : "• ") + Loc.T("goal." + g.Id) + (done ? "" : $"  ({Js.Round(Js.Min(c, tg))}/{Js.Round(tg)})"), 13, done ? K.Dim : K.Text);
                if (!done && Goals.Current(Sim)?.Id == g.Id)
                {
                    Line(gc2, Loc.T("goal." + g.Id + ".hint"), 12, K.Dim);
                    Line(gc2, $"{Loc.Money(g.Reward)} · {g.Xp} XP", 12, K.Ok);
                }
            }

            var fp = Card();
            Line(fp, Loc.T("free.title"), 15, K.Text, FontStyle.Bold);
            if (!FreePlay.Open(Sim)) { Line(fp, Loc.T("free.locked"), 13, K.Dim); return; }
            Line(fp, Loc.T("free.intro"), 12, K.Dim);
            foreach (var t in FreePlay.FREEPLAY)
            {
                var (val, eligible, _) = FreePlay.TrackValue(Sim, t.Id);
                var next = FreePlay.NextTier(Sim, t.Id);
                var unit = t.Unit == "%" ? "%" : "";
                Line(fp, Loc.T($"free.{t.Id}.title") + " · " + Loc.T("free.tier", ("n", FreePlay.ClaimedTiers(Sim, t.Id)), ("total", t.Tiers.Length)), 14, K.Text, FontStyle.Bold);
                if (next != null) Line(fp, $"{Bar(val, next.Value.tier.Target)}  {Js.Round(val)}{unit}/{next.Value.tier.Target}{unit} · {Loc.Money(next.Value.tier.Money)}", 12, eligible ? K.Dim : K.Warn);
                else Line(fp, Loc.T("task.done"), 12, K.Ok);
            }
        }

        // ================================================================== günlük siparişler
        void OrdersBody()
        {
            var o = Sim.State.Orders;
            var head = Card();
            Line(head, Loc.T("orders.title"), 15, K.Text, FontStyle.Bold);
            Line(head, Loc.T("orders.streak", ("n", Orders.CurrentStreak(Sim))), 13, K.Dim);
            if (o == null || o.List.Count == 0) { Line(head, Loc.T("orders.resetHint"), 13, K.Dim); return; }
            foreach (var ord in o.List)
            {
                var card = Card(); var id = ord.Id;
                var (cur, target, done) = Orders.Progress(Sim, ord);
                var amt = ord.Kind == "sales" ? Loc.Money(target) : Loc.Num(target);
                Line(card, Loc.T("orders.kind." + ord.Kind, ("n", amt)), 14, K.Text, FontStyle.Bold);
                Line(card, $"{Bar(cur, target)}  {(ord.Kind == "sales" ? Loc.Money(Js.Min(cur, target)) : Loc.Num(Js.Min(cur, target)))} / {amt}", 13, K.Dim);
                Line(card, Loc.T("orders.reward", ("amount", Loc.Money(ord.Money)), ("xp", ord.Xp)), 12, K.Ok);
                if (ord.Claimed) Line(card, Loc.T("orders.claimed"), 13, K.Dim);
                else
                {
                    var b = K.Button(card, done ? Loc.T("orders.claim") : Loc.T("orders.inProgress"), () => Result(Orders.Claim(Sim, id)));
                    b.interactable = Orders.CanClaim(Sim, id).Ok;
                }
            }
            Line(sheetContent, o.BonusClaimed ? Loc.T("orders.allDone") : Loc.T("orders.bonusHint", ("amount", Loc.Money(Orders.StreakBonus(Orders.CurrentStreak(Sim) + 1))), ("n", Orders.CurrentStreak(Sim) + 1)), 12, K.Dim);
            Line(sheetContent, Loc.T("orders.resetHint"), 12, K.Dim);
        }

        // ================================================================== Şehir Atölyesi
        void LabBody()
        {
            var s = Sim.State; var v = s.Ventures;
            if (v == null) { Line(sheetContent, Loc.T("lab.intro"), 13, K.Dim); return; }
            var head = Card();
            Line(head, Loc.T("lab.title"), 15, K.Text, FontStyle.Bold);
            Line(head, $"{Ventures.Completed(v)} {Loc.T("lab.projectsDone")} · {Loc.T("lab.points", ("n", Ventures.Points(v)))}", 13, K.Dim);
            var adv = Ventures.CityAdvice(Sim);
            if (adv != null && Loc.Has("lab.advice." + adv)) Line(head, Loc.T("lab.advisor") + ": " + Loc.T("lab.advice." + adv), 12, K.Action);

            var a = v.Active;
            if (a != null)
            {
                var card = Card();
                Line(card, Loc.T("lab.active"), 12, K.Dim, FontStyle.Bold);
                Line(card, Loc.T("lab.path." + a.Path) + " · " + Loc.T("lab.stage", ("n", v.Ranks[a.Path] + 1)) + " · " + Loc.T("lab." + a.Pace), 14, K.Text, FontStyle.Bold);
                var objs = Ventures.Objectives(Sim, a.Path, a.Pace);
                foreach (var ob in objs) Line(card, $"{Loc.T("lab.obj." + ob.Id)}: {Js.Min(ob.Cur, ob.Target)}/{ob.Target}  {Bar(ob.Cur, ob.Target)}", 13);
                Line(card, Loc.T("lab.reward", ("cash", Loc.Money(Ventures.Reward(v.Ranks[a.Path], a.Pace)))), 12, K.Ok);
                var claim = K.Button(card, Loc.T("lab.claim"), () => { if (Ventures.Claim(Sim)) { gc.Touched(); ShowToast(Loc.T("lab.claimed"), "success"); RebuildPanel(); } });
                claim.interactable = objs.All(o => o.Cur >= o.Target);
                if (!labCancelArm) K.Button(card, Loc.T("lab.switch"), () => { labCancelArm = true; RebuildPanel(); }, K.PanelHi, K.Text);
                else
                {
                    Line(card, Loc.T("lab.cancelNote"), 12, K.Warn);
                    var row = K.Row(card.transform);
                    K.Button(row.transform, Loc.T("lab.confirmCancel"), () => { v.Active = null; labCancelArm = false; gc.Touched(); ShowToast(Loc.T("lab.cancelled"), "info"); RebuildPanel(); }, K.Danger, K.ActionText);
                    K.Button(row.transform, Loc.T("common.cancel"), () => { labCancelArm = false; RebuildPanel(); }, K.PanelHi, K.Text);
                }
            }
            else
            {
                Line(sheetContent, Loc.T("lab.choose"), 14, K.Text, FontStyle.Bold);
                Line(sheetContent, Loc.T("lab.paceNote"), 12, K.Dim);
                var pr = K.Row(sheetContent);
                foreach (var p in new[] { "relaxed", "standard" })
                {
                    var pp = p; var on = labPace == p;
                    K.Button(pr.transform, Loc.T("lab." + p), () => { labPace = pp; RebuildPanel(); }, on ? K.Action : K.PanelHi, on ? K.ActionText : K.Text);
                }
                foreach (var path in Ventures.PATHS)
                {
                    var card = Card(); var pth = path; var lk = Ventures.Lock(Sim, path);
                    Line(card, Loc.T("lab.path." + path) + $" · {v.Ranks[path]}/8 {Loc.T("lab.stages")}", 14, K.Text, FontStyle.Bold);
                    Line(card, Loc.T("lab.desc." + path), 12, K.Dim);
                    if (v.Ranks[path] < 8)
                    {
                        Line(card, string.Join(" · ", Ventures.Objectives(Sim, path, labPace).Select(o => $"{Loc.T("lab.obj." + o.Id)}: {o.Target}")), 12);
                        Line(card, Loc.T("lab.reward", ("cash", Loc.Money(Ventures.Reward(v.Ranks[path], labPace)))), 12, K.Ok);
                    }
                    var b = K.Button(card, Loc.T(lk ?? "lab.start"), () => { if (Ventures.Start(Sim, pth, labPace)) { gc.Touched(); ShowToast(Loc.T("lab.started"), "success"); RebuildPanel(); } });
                    b.interactable = lk == null;
                }
            }

            var rc = Card();
            Line(rc, Loc.T("lab.research") + " · " + Loc.T("lab.points", ("n", Ventures.Points(v))), 15, K.Text, FontStyle.Bold);
            Line(rc, Loc.T("lab.researchNote"), 12, K.Dim);
            foreach (var k in Ventures.TECHS)
            {
                var kk = k; var n = v.Research[k]; var step = k == "handling" ? 10 : 5;
                var cost = Ventures.ResearchCost(v, k); var why = Ventures.ResearchReason(Sim, k);
                Line(rc, $"{Loc.T("lab.tech." + k)} · {n}/3", 14, K.Text, FontStyle.Bold);
                Line(rc, Loc.T("lab.effect." + k, ("n", n * step)) + (n < 3 ? " · " + Loc.T("lab.nextEffect", ("n", (n + 1) * step)) + " · " + Loc.T("lab.cost", ("n", cost.points), ("cash", Loc.Money(cost.cash))) : ""), 12, K.Dim);
                var b = K.Button(rc, Loc.T(why ?? "lab.researchAction"), () => { if (Ventures.BuyResearch(Sim, kk)) { gc.Touched(); ShowToast(Loc.T("lab.researched"), "success"); RebuildPanel(); } }, K.PanelHi, K.Text);
                b.interactable = why == null;
            }
        }

        // ================================================================== dağıtım hatları
        void LinesBody()
        {
            var s = Sim.State;
            Line(sheetContent, Loc.T("lines.intro"), 12, K.Dim);
            foreach (var l in s.Lines.OrderBy(x => x.Num))
            {
                var card = Card(); var id = l.Id;
                var lh = K.Row(card, 6); lh.childForceExpandWidth = false;
                K.Item(lh.transform, l.Product, 22);
                Line(lh.transform, $"{Loc.T("lines.name", ("n", l.Num))} · {Product(l.Product)}", 15, K.Text, FontStyle.Bold).Size(flexW: 1);
                Line(card, $"{BName(l.SourceId)} → {BName(l.DestId)}", 13, K.Dim);
                var veh = Sim.Vehicle(l.VehicleId);
                Line(card, (veh != null ? Loc.M(Fleet.VehicleName(veh)) : Loc.T("lines.noVehicle")) + " · " + (Loc.Has("lines.st." + l.Status) ? Loc.T("lines.st." + l.Status) : l.Status), 13, l.Status == "running" ? K.Ok : K.Warn);
                Line(card, Loc.T("lines.stats", ("trips", l.Trips), ("moved", l.Moved)), 12, K.Dim);
                if (l.Backhaul == true && (l.BackTrips ?? 0) > 0) Line(card, Loc.T("lines.backStats", ("trips", l.BackTrips ?? 0), ("n", l.BackUnits ?? 0), ("income", Loc.Money(l.BackIncome ?? 0))), 12, K.Dim);
                var row = K.Row(card.transform);
                K.Button(row.transform, l.Active ? Loc.T("lines.pause") : Loc.T("lines.run"), () => { Lines.SetActive(Sim, id, !l.Active); gc.Touched(); panelSig = null; }, K.PanelHi, K.Text, 13);
                K.Button(row.transform, Loc.T("lines.edit"), () =>
                {
                    editingLine = id;
                    draft = new LineDraft { SourceId = l.SourceId, DestId = l.DestId, Product = l.Product, VehicleId = l.VehicleId, MaxLoad = l.MaxLoad, MinLoad = l.MinLoad, TargetStock = l.TargetStock, Backhaul = l.Backhaul };
                    RebuildPanel();
                }, K.PanelHi, K.Text, 13);
                K.Button(row.transform, Loc.T("lines.delete"), () => { Lines.Delete(Sim, id); gc.Touched(); if (editingLine == id) { editingLine = null; draft = null; } panelSig = null; }, K.PanelHi, K.Warn, 13);
            }

            if (draft == null)
            {
                if (Lines.Products(Sim).Count == 0) { Line(sheetContent, Loc.T("lines.needDest"), 13, K.Warn); return; }
                K.Button(sheetContent, Loc.T("lines.new"), () => { editingLine = null; draft = Lines.Defaults(Sim, null); RebuildPanel(); });
                return;
            }
            LineForm();
        }

        void LineForm()
        {
            var d = draft;
            var card = K.Card(sheetContent, K.Panel);
            Line(card, editingLine != null ? Loc.T("lines.editTitle") : Loc.T("lines.newTitle"), 15, K.Text, FontStyle.Bold);
            var products = Lines.Products(Sim);
            if (products.Count == 0) { Line(card, Loc.T("lines.needDest"), 13, K.Warn); }
            Cycle(card, Loc.T("lines.product"), Product(d.Product), products, d.Product, p =>
            {
                d.Product = p;
                var dests = Lines.Dests(Sim, p); if (!dests.Any(x => x.Id == d.DestId)) d.DestId = dests.FirstOrDefault()?.Id ?? "";
                var srcs = Lines.Sources(Sim, p).Where(x => x.Id != d.DestId).ToList(); if (!srcs.Any(x => x.Id == d.SourceId)) d.SourceId = srcs.FirstOrDefault()?.Id ?? "";
            });
            Cycle(card, Loc.T("lines.source"), BName(d.SourceId), Lines.Sources(Sim, d.Product).Where(x => x.Id != d.DestId).Select(x => x.Id).ToList(), d.SourceId, x => d.SourceId = x);
            Cycle(card, Loc.T("lines.dest"), BName(d.DestId), Lines.Dests(Sim, d.Product).Where(x => x.Id != d.SourceId).Select(x => x.Id).ToList(), d.DestId, x => d.DestId = x);
            var vehicles = new List<string> { "" };
            vehicles.AddRange(Sim.State.Vehicles.Where(v => string.IsNullOrEmpty(v.LineId) || v.LineId == editingLine).Select(v => v.Id));
            var cv = Sim.Vehicle(d.VehicleId);
            Cycle(card, Loc.T("lines.vehicle"), cv != null ? Loc.M(Fleet.VehicleName(cv)) : Loc.T("lines.noVehicle"), vehicles, d.VehicleId ?? "", x =>
            {
                d.VehicleId = x == "" ? null : x;
                var v = Sim.Vehicle(d.VehicleId);
                if (v != null) { var cap = VEHICLE_TYPES[v.Type].Capacity; d.MaxLoad = Js.Min(d.MaxLoad, cap); if (d.MaxLoad < 1) d.MaxLoad = cap; d.MinLoad = Js.Min(d.MinLoad, d.MaxLoad); }
            });
            var maxCap = cv != null ? VEHICLE_TYPES[cv.Type].Capacity : 40;
            Stepper(card, Loc.T("lines.maxLoad"), d.MaxLoad, 1, maxCap, 1, x => { d.MaxLoad = x; if (d.MinLoad > x) d.MinLoad = x; });
            Stepper(card, Loc.T("lines.minLoad"), d.MinLoad, 1, d.MaxLoad, 1, x => d.MinLoad = x);
            var dst = Sim.Building(d.DestId);
            Stepper(card, Loc.T("lines.target"), d.TargetStock, 5, dst != null ? Lines.DestCap(dst, d.Product) : 100, 5, x => d.TargetStock = x);
            var bh = d.Backhaul == true;
            K.Button(card, Loc.T("lines.backhaul") + (bh ? " · ✓" : " · ✕"), () => { d.Backhaul = !bh; RebuildPanel(); }, K.PanelHi, K.Text, 13);

            var plan = Lines.Plan(Sim, d.SourceId, d.DestId, d.Product, d.VehicleId);
            if (plan.Reason == null && plan.Tiles > 0)
                Line(card, L($"{plan.Tiles} hücre · günde ≈{Js.Round(plan.TripsDay)} sefer · ≈{Js.Round(plan.UnitsDay)} birim", $"{plan.Tiles} tiles · ≈{Js.Round(plan.TripsDay)} trips/day · ≈{Js.Round(plan.UnitsDay)} units/day"), 12, K.Dim);
            Line(card, Loc.T("lines.econNote"), 12, K.Dim);
            var chk = Lines.Validate(Sim, d, editingLine);
            if (!chk.Ok) Line(card, Loc.M(chk.Reason), 12, K.Warn);
            var row = K.Row(card.transform);
            K.Button(row.transform, Loc.T("common.cancel"), () => { draft = null; editingLine = null; RebuildPanel(); }, K.PanelHi, K.Text);
            var save = K.Button(row.transform, Loc.T("lines.save"), () =>
            {
                var r = editingLine != null ? Lines.Update(Sim, editingLine, d) : Lines.Create(Sim, d);
                Result(r);
                if (r.Ok) { draft = null; editingLine = null; RebuildPanel(); }
            });
            save.interactable = chk.Ok;
        }

        void Cycle(Transform parent, string label, string value, List<string> options, string cur, Action<string> set)
        {
            var row = K.Row(parent);
            var t = K.Label(row.transform, $"{label}: {value}", 13); t.Size(flexW: 1);
            var b = K.Button(row.transform, "›", () =>
            {
                if (options.Count == 0) return;
                var i = options.IndexOf(cur);
                set(options[(i + 1) % options.Count]); RebuildPanel();
            }, K.PanelHi, K.Text, 18);
            b.Size(prefW: 52); b.interactable = options.Count > 1 || (options.Count == 1 && options[0] != cur);
        }

        void Stepper(Transform parent, string label, double val, double min, double max, double step, Action<double> set)
        {
            var row = K.Row(parent);
            var t = K.Label(row.transform, $"{label}: {val}", 13); t.Size(flexW: 1);
            var m = K.Button(row.transform, "−", () => { set(Math.Max(min, val - step)); RebuildPanel(); }, K.PanelHi, K.Text, 18); m.Size(prefW: 48); m.interactable = val > min;
            var p = K.Button(row.transform, "+", () => { set(Math.Min(max, val + step)); RebuildPanel(); }, K.PanelHi, K.Text, 18); p.Size(prefW: 48); p.interactable = val < max;
        }

        // ================================================================== depo: hava kargo ve liman
        void DepotLogistics(Transform main, Building b)
        {
            var id = b.Id; var s = Sim.State;
            // hava kargo
            if (b.AirLink != true)
            {
                if (Sim.Level >= 2)
                {
                    var why = Logistics.AirLinkReason(Sim, b);
                    var btn = K.Button(main, $"{Loc.T("ops.openLink")} · {Loc.Money(Logistics.AIR_LINK_COST)}", () => { if (Logistics.OpenAirLink(Sim, id)) { gc.Touched(); panelSig = null; } }, K.PanelHi, K.Text);
                    btn.interactable = why == null;
                    if (why != null) Line(main, Loc.T(why), 12, K.Warn);
                }
            }
            else
            {
                Line(main, Loc.T("ops.air") + $" · {Loc.T("ops.completed")}: {s.Logistics?.Completed ?? 0}", 13, K.Action, FontStyle.Bold);
                var f = Logistics.ActiveFlight(Sim, id);
                if (f != null) Line(main, $"{Product(f.Product)} {f.Amount} · {Loc.T("ops.phase." + Logistics.FlightPhase(f, s.Time))}", 13);
                else
                {
                    var prods = b.Stock.Where(kv => Sim.Available(b, kv.Key) >= Logistics.AIR_QTY).Select(kv => kv.Key).Take(3).ToList();
                    if (prods.Count == 0) Line(main, Loc.T("ops.noStock"), 12, K.Dim);
                    foreach (var p in prods)
                    {
                        var pp = p; var why = Logistics.DispatchReason(Sim, b, p);
                        var btn = K.Button(main, $"{Loc.T("ops.dispatch")}: {Product(p)} {Logistics.AIR_QTY} · −{Loc.Money(Logistics.AIR_FEE)} → +{Loc.Money(Logistics.AirRevenue(p))}",
                            () => { if (Logistics.DispatchAir(Sim, id, pp)) { gc.Touched(); panelSig = null; } }, K.PanelHi, K.Text, 13);
                        btn.interactable = why == null;
                    }
                }
            }

            // liman (yalnız kıyı şehri)
            if (!s.Chapter.Flags.Contains("coast324")) return;
            var port = s.Port;
            if (port == null)
            {
                if (Sim.Level < Port.PORT_LEVEL) return;
                var why = Port.OpenReason(Sim, b);
                Line(main, Loc.T("port.title"), 13, K.Action, FontStyle.Bold);
                var btn = K.Button(main, $"{Loc.T("port.open")} · {Loc.Money(Port.PORT_OPEN_COST)}", () => { if (Port.Open(Sim, id)) { gc.Touched(); panelSig = null; } }, K.PanelHi, K.Text);
                btn.interactable = why == null;
                if (why != null) Line(main, Loc.T(why), 12, K.Warn);
                return;
            }
            if (port.DepotId != id) { Line(main, Loc.T("port.otherDepot", ("name", BName(port.DepotId))), 12, K.Dim); return; }
            Line(main, Loc.T("port.title") + " · " + Loc.T("port.phase." + Port.ShipPhase(Sim).phase), 13, K.Action, FontStyle.Bold);
            var quay = string.Join(", ", port.Quay.Where(kv => kv.Value > 0).Select(kv => $"{Product(kv.Key)} {Js.Round(kv.Value)}"));
            Line(main, $"{Loc.T("port.step.quay")}: {(quay.Length > 0 ? quay : "—")} · {Port.QuayTotal(port)}/{Port.QUAY_CAP}" + (port.Transfers.Count > 0 ? $" · +{Port.InTransfer(port)}" : ""), 12);
            Line(main, $"{Loc.T("port.voyages")}: {port.Voyages} · {Loc.T("port.revenue")}: {Loc.Money(port.Revenue)}", 12, K.Dim);
            foreach (var p in b.Stock.Where(kv => Sim.Available(b, kv.Key) >= Port.STAGE_QTY).Select(kv => kv.Key).Take(3).ToList())
            {
                var pp = p; var why = Port.StageReason(Sim, p);
                var btn = K.Button(main, Product(p) + " · " + Loc.T("port.stage", ("n", Port.STAGE_QTY), ("s", Port.TransferDuration(b))), () => { if (Port.StageToQuay(Sim, pp)) { gc.Touched(); panelSig = null; } }, K.PanelHi, K.Text, 13);
                btn.interactable = why == null;
            }
            var sw = Port.SailReason(Sim);
            var sail = K.Button(main, $"{Loc.T("port.sail")} · −{Loc.Money(Port.SHIP_FEE)}", () => { if (Port.Sail(Sim)) { gc.Touched(); panelSig = null; } }, K.PanelHi, K.Text, 13);
            sail.interactable = sw == null;
            if (sw != null) Line(main, Loc.T(sw, ("n", Port.SHIP_MIN)), 12, K.Dim);
            K.Button(main, Loc.T("port.auto", ("n", Port.SHIP_MIN)) + (port.AutoSail ? " · ✓" : " · ✕"), () => { port.AutoSail = !port.AutoSail; gc.Touched(); panelSig = null; }, K.PanelHi, K.Text, 12);
        }

        // ================================================================== ana menü
        void ShowMainMenu()
        {
            menuOpen = true;
            gc.PauseReasons.Add("menu");
            if (menu) Destroy(menu.gameObject);
            // web 3.40.1/3.40.2: marka laciverti #061243, uygulama ikonu C, başlık Baloo 2 ExtraBold büyük harf, DISTRICT eylem renginde
            var bg = K.Box("MainMenu", canvas.transform, new Color(6 / 255f, 18 / 255f, 67 / 255f, 0.97f));
            menu = bg.rectTransform.Anchor(Vector2.zero, Vector2.one);
            var col = K.Rect("Col", menu).Anchor(new Vector2(0.08f, 0.06f), new Vector2(0.92f, 0.94f));
            var v = K.VList(col, 10, 0); v.childAlignment = TextAnchor.MiddleCenter;
            var shortScreen = Screen.height / Mathf.Max(1f, canvas.scaleFactor) <= 500; // telefon yatay: başlık tek satır, küçük
            var icon = K.Icon(col, "AppIcon", shortScreen ? 56 : 88);
            if (icon) icon.GetComponent<LayoutElement>().flexibleWidth = 1;
            var title = K.Label(col, "CARGO <color=#48E0CE>DISTRICT</color>", shortScreen ? 34 : 42, K.Text, TextAnchor.MiddleCenter, FontStyle.Bold);
            title.supportRichText = true; title.horizontalOverflow = HorizontalWrapMode.Overflow;
            if (K.FontTitle) { title.font = K.FontTitle; title.fontStyle = FontStyle.Normal; }
            var sh1 = title.gameObject.AddComponent<Shadow>(); sh1.effectColor = new Color(11 / 255f, 58 / 255f, 82 / 255f); sh1.effectDistance = new Vector2(0, -3);
            var sh2 = title.gameObject.AddComponent<Shadow>(); sh2.effectColor = new Color(8 / 255f, 36 / 255f, 55 / 255f); sh2.effectDistance = new Vector2(0, -6);
            title.Size(minH: shortScreen ? 44 : 60);
            K.Label(col, Loc.T("menu.tagline"), 15, K.Text, TextAnchor.MiddleCenter, FontStyle.Bold).Size(minH: 26);
            if (gc.LoadedExisting)
            {
                var st = Sim.State;
                K.Button(col, Loc.T("menu.continue"), CloseMenu, K.Action, K.ActionText, 17);
                K.Label(col, Loc.T("hud.day", ("day", st.Day)) + " · " + Loc.Money(st.Cash) + " · " + Loc.T("hud.level", ("level", Sim.Level)), 13, K.Dim, TextAnchor.MiddleCenter);
            }
            else K.Button(col, L("Başla", "Start"), CloseMenu, K.Action, K.ActionText, 17); // ilk açılış: kuruluş şehri hazır
            K.Label(col, Loc.T("menu.new"), 15, K.Text, TextAnchor.MiddleCenter, FontStyle.Bold).Size(minH: 30);
            foreach (var (mode, tr, en) in new[] { ("founding", "Kuruluş (önerilen)", "Founding (recommended)"), ("classic", "Klasik şehir", "Classic city"), ("small", "Küçük başlangıç", "Small start") })
            {
                var m = mode; var armed = newGameArm == "menu:" + mode;
                var label = armed ? L("Mevcut şehrin yerine geçer. Tekrar dokun", "Replaces your current city. Tap again") : L(tr, en);
                K.Button(col, label, () =>
                {
                    if (gc.LoadedExisting && newGameArm != "menu:" + m) { newGameArm = "menu:" + m; newGameArmUntil = Time.unscaledTime + 4; ShowMainMenu(); return; }
                    newGameArm = null; menuOpen = false; gc.SaveNow(); gc.NewGame(m, (double)DateTime.UtcNow.Ticks % 1000000); CloseMenu();
                }, armed ? K.Danger : K.PanelHi, armed ? K.ActionText : K.Text, 15);
            }
            var row = K.Row(col);
            K.Button(row.transform, "Türkçe", () => Loc.SetLang("tr"), Loc.Lang == "tr" ? K.Action : K.PanelHi, Loc.Lang == "tr" ? K.ActionText : K.Text);
            K.Button(row.transform, "English", () => Loc.SetLang("en"), Loc.Lang == "en" ? K.Action : K.PanelHi, Loc.Lang == "en" ? K.ActionText : K.Text);
            K.Label(col, Loc.T("menu.offlineNote"), 12, K.Dim, TextAnchor.MiddleCenter);
        }

        void CloseMenu()
        {
            menuOpen = false; gc.ResumeFrom("menu");
            if (menu) Destroy(menu.gameObject);
            menu = null;
        }

        // ================================================================== kayıt dışa / içe aktarma
        void SaveTransfer(Transform card)
        {
            Line(card, Loc.T("save.exportHint"), 12, K.Dim);
            K.Button(card, Loc.T("save.exportBtn"), () =>
            {
                var text = gc.ExportText();
                if (text == null) { ShowToast(Loc.T("save.exportNone"), "warn"); return; }
                var d = DateTime.Now; var name = $"cargo_export_{d:yyyyMMdd_HHmm}.json";
                var path = System.IO.Path.Combine(Application.persistentDataPath, name);
                var ok = SaveStore.WriteRaw(path, text, out _);
                GUIUtility.systemCopyBuffer = text;
                ShowToast(ok ? Loc.T("save.exportedFile", ("name", path)) + " · " + Loc.T("save.exportedClipboard") : Loc.T("save.exportedClipboard"), "success");
            }, K.PanelHi, K.Text, 13);
            Line(card, Loc.T("save.importHint"), 12, K.Dim);
            Line(card, L($"Kaynak: önce {SaveStore.ImportDropPath} dosyası, yoksa pano.", $"Source: {SaveStore.ImportDropPath} if present, otherwise the clipboard."), 11, K.Dim);
            K.Button(card, Loc.T("save.importCheck"), CheckImport, K.PanelHi, K.Text, 13);
            if (gc.CanUndoImport)
                K.Button(card, Loc.T("save.importUndo"), () => { if (gc.UndoImport()) ShowToast(Loc.T("save.importUndone"), "success"); else ShowToast(Loc.T("save.err.corrupt"), "warn"); }, K.PanelHi, K.Warn, 13);
        }

        void CheckImport()
        {
            var text = SaveStore.ReadRaw(SaveStore.ImportDropPath);
            if (string.IsNullOrWhiteSpace(text)) text = GUIUtility.systemCopyBuffer;
            if (string.IsNullOrWhiteSpace(text)) { ShowToast(Loc.T("save.importErr.empty"), "warn"); return; }
            if (text.Length > 5 * 1024 * 1024) { ShowToast(Loc.T("save.importErr.too_large"), "warn"); return; }
            var r = Save.Deserialize(text);
            if (!r.Ok) { var k = "save.importErr." + r.Error; ShowToast(Loc.Has(k) ? Loc.T(k) : Loc.T("save.importErr.unknown"), "warn"); return; }
            var version = r.MigratedFrom ?? (int)SimVersion();
            Enqueue(() =>
            {
                var c = ModalCard(Loc.T("save.importTitle"));
                K.Label(c, Loc.T("save.importSummary", ("date", r.SavedAt ?? "?"), ("day", r.Sim.State.Day), ("cash", Loc.Money(r.Sim.State.Cash)), ("v", version)), 14);
                if (r.MigratedFrom != null) K.Label(c, Loc.T("save.importMigrated", ("v", r.MigratedFrom)), 13, K.Warn);
                K.Label(c, Loc.T("save.importBackupNote"), 12, K.Dim);
                K.Label(c, Loc.T("save.fact.purchases"), 12, K.Dim);
                var row = K.Row(c);
                K.Button(row.transform, Loc.T("common.cancel"), CloseModal, K.PanelHi, K.Text);
                K.Button(row.transform, Loc.T("save.importConfirm"), () =>
                {
                    CloseModal();
                    if (gc.ImportSave(r, out var err)) { SaveStore.DeleteRaw(SaveStore.ImportDropPath); ShowToast(Loc.T("save.imported"), "success"); }
                    else ShowToast(Loc.T("save.importErr." + (err ?? "write")), "warn");
                });
            });
        }

        static double SimVersion() => CargoDistrict.Sim.Sim.SAVE_VERSION;
    }
}
