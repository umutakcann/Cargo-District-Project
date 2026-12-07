using System;
using System.Collections.Generic;
using System.Linq;
using CargoDistrict.Sim;
using UnityEngine;
using SimCore = CargoDistrict.Sim.Sim;

namespace CargoDistrict.Game
{
    /// <summary>
    /// Seçim ve inşa araçları. Tüm kurallar simülasyondan okunur (City.CheckPlacement, PlanRoad, Fields.PlaceReason, DemolishInfoOf);
    /// burada yalnız önizleme ve onay akışı vardır: dokun/sürükle → önizleme (yeşil/kırmızı + bedel) → "Onayla".
    /// </summary>
    public class ToolController : MonoBehaviour
    {
        public string Mode { get; private set; } = "select"; // select | build | road | remove | field
        public string BuildDef { get; private set; }
        public string Crop { get; private set; } = "wheat";
        public int Rot { get; private set; }
        public string RoadKind = "local";

        public (string kind, string id)? Selection { get; private set; }
        public event Action Changed;

        /// <summary>Onay bekleyen işlem (null = yok).</summary>
        public class PendingOp { public string Title; public double Cost; public bool Ok; public string Reason; public Action Apply; }
        public PendingOp Pending { get; private set; }

        GameController gc; CameraRig rig; VehicleView vehicles;
        SimCore Sim => gc.Sim;
        GameObject ghostRoot; readonly List<GameObject> ghosts = new List<GameObject>();
        Material okMat, badMat, selMat;
        Point roadA, roadB; double tileX = -1, tileY = -1;

        public void Init(GameController g, CameraRig r, VehicleView v)
        {
            gc = g; rig = r; vehicles = v;
            rig.Tapped += OnTap;
            rig.ToolCapturesDrag = () => Mode == "road" || Mode == "remove";
            rig.DragBegan += p => { roadA = TileAt(p); roadB = roadA; PreviewRoad(); };
            rig.DragMoved += p => { var t = TileAt(p); if (t.X != roadB.X || t.Y != roadB.Y) { roadB = t; PreviewRoad(); } };
            rig.DragEnded += p => { roadB = TileAt(p); PreviewRoad(); };
            gc.SimReplaced += _ => { SetMode("select"); };
            okMat = Mats.Ghost(new Color(0.28f, 0.88f, 0.81f, 0.45f));
            badMat = Mats.Ghost(new Color(0.95f, 0.3f, 0.25f, 0.45f));
            selMat = Mats.Ghost(new Color(1f, 0.96f, 0.86f, 0.35f));
            ghostRoot = new GameObject("Ghosts"); ghostRoot.transform.SetParent(transform, false);
        }

        static Point TileAt(Vector3 w) { var (x, y) = Grid.Map(w); return new Point(Math.Floor(x), Math.Floor(y)); }

        public void SetMode(string mode, string arg = null)
        {
            Mode = mode; Pending = null; ClearGhosts();
            if (mode == "build") BuildDef = arg;
            if (mode == "field" && arg != null) Crop = arg;
            if (mode != "select") Selection = null;
            tileX = tileY = -1;
            Changed?.Invoke();
        }

        public void Select(string kind, string id) { Selection = id == null ? ((string, string)?)null : (kind, id); Mode = "select"; Pending = null; ClearGhosts(); Changed?.Invoke(); ShowSelection(); }

        public void RotateBuild() { Rot = (Rot + 1) % 4; if (tileX >= 0) PreviewBuild(tileX, tileY); }

        public void Confirm()
        {
            var p = Pending; if (p == null || !p.Ok) return;
            p.Apply();
            gc.Touched();
            Pending = null; ClearGhosts();
            if (Mode == "build" && BuildDef == "depot" && Founding.Phase(Sim) == "roads") SetMode("road"); // kuruluş: depodan sonra yol
            Changed?.Invoke();
        }

        public void Cancel() { if (Pending != null) { Pending = null; ClearGhosts(); Changed?.Invoke(); } else SetMode("select"); }

        void OnTap(Vector3 ground, Vector2 screen)
        {
            var t = TileAt(ground);
            switch (Mode)
            {
                case "build": PreviewBuild(t.X, t.Y); return;
                case "field": PreviewField(t.X, t.Y); return;
                case "road": roadA = roadB = t; PreviewRoad(); return;
                case "remove":
                {
                    var b = BuildingAt(t);
                    if (b != null) PreviewDemolish(b); else { roadA = roadB = t; PreviewRoad(); }
                    return;
                }
            }
            // seçim: önce nesne çarpıştırıcıları (araçlar binaların önünde)
            var ray = rig.Cam.ScreenPointToRay(screen);
            var hits = Physics.RaycastAll(ray, 500);
            var pick = hits.OrderBy(h => h.collider.GetComponent<Pickable>()?.Kind == "vehicle" ? 0 : 1).ThenBy(h => h.distance)
                .Select(h => h.collider.GetComponent<Pickable>()).FirstOrDefault(pk => pk != null);
            if (pick != null) { Select(pick.Kind, pick.Id); return; }
            var n = Sim.Map.Size;
            if (t.X >= 0 && t.Y >= 0 && t.X < n && t.Y < n && Sim.Map.ParcelOf != null)
            {
                var pid = Sim.Map.ParcelOf[(int)(t.Y * n + t.X)];
                if (pid >= 0 && !Sim.State.Land.Owned.Contains(pid)) { Select("parcel", pid.ToString()); return; }
            }
            Select(null, null);
        }

        Building BuildingAt(Point t) => Sim.State.Buildings.FirstOrDefault(b => t.X >= b.X && t.X < b.X + b.W && t.Y >= b.Y && t.Y < b.Y + b.H);

        // ------------------------------------------------------------------ önizlemeler
        void PreviewBuild(double x, double y)
        {
            tileX = x; tileY = y;
            var def = CityConfig.BUILDS[BuildDef];
            var (w, h) = City.FootprintOf(BuildDef, Rot);
            // dokunulan kare ayak izinin ortası olsun
            var px = x - Math.Floor((w - 1) / 2); var py = y - Math.Floor((h - 1) / 2);
            var info = City.CheckPlacement(Sim, BuildDef, px, py, Rot);
            ClearGhosts();
            Ghost(px, py, w, h, info.Ok);
            var d = BuildDef; var r = Rot;
            Pending = new PendingOp
            {
                Title = Loc.T("build." + d) != "build." + d ? Loc.T("build." + d) : Loc.T("bkind." + def.Kind), Cost = info.Cost, Ok = info.Ok, Reason = info.Ok ? null : Loc.M(info.Reason),
                Apply = () => { var res = City.PlaceBuilding(Sim, d, px, py, r); if (!res.Ok) Toast(res); },
            };
            Changed?.Invoke();
        }

        void PreviewRoad()
        {
            ClearGhosts();
            var removing = Mode == "remove";
            var plan = removing ? City.PlanRoadRemoval(Sim, roadA, roadB) : City.PlanRoad(Sim, roadA, roadB, RoadKind);
            foreach (var t in plan.Tiles) Ghost(t.X, t.Y, 1, 1, t.State != "blocked" && t.Reason == null, 0.08f);
            var a = roadA; var b = roadB; var kind = RoadKind;
            Pending = new PendingOp
            {
                Title = Loc.T(removing ? "build.road.remove" : "build.road." + kind) + $" · {plan.Tiles.Count}",
                Cost = plan.Cost, Ok = plan.Ok, Reason = plan.Ok ? null : Loc.M(plan.Reason),
                Apply = () => { var res = removing ? City.ApplyRoadRemoval(Sim, a, b) : City.ApplyRoad(Sim, a, b, kind); if (!res.Ok) Toast(res); },
            };
            Changed?.Invoke();
        }

        void PreviewField(double x, double y)
        {
            var sz = Fields.FIELD_SIZE;
            var fx = x - 1; var fy = y - 1;
            Func<double, double, string> tb = (tx, ty) => City.TileBlockReason(Sim, tx, ty);
            var reason = Fields.PlaceReason(Sim, Crop, fx, fy, tb);
            ClearGhosts(); Ghost(fx, fy, sz, sz, reason == null);
            var crop = Crop;
            Pending = new PendingOp
            {
                Title = Loc.T("crop." + crop), Cost = Fields.CROPS[crop].Cost, Ok = reason == null, Reason = reason == null ? null : Loc.M(reason),
                Apply = () => { var res = Fields.Plant(Sim, crop, fx, fy, tb); if (!res.Ok) Toast(res); },
            };
            Changed?.Invoke();
        }

        void PreviewDemolish(Building b)
        {
            var info = City.DemolishInfoOf(Sim, b);
            ClearGhosts(); Ghost(b.X, b.Y, b.W, b.H, info.Ok, 1.2);
            var id = b.Id;
            Pending = new PendingOp
            {
                Title = Loc.T("info.demolish", ("amount", Loc.Num(info.Refund))) + " · " + Loc.M(b.Name), Cost = -info.Refund, Ok = info.Ok, Reason = info.Ok ? null : Loc.M(info.Reason),
                Apply = () => { var res = City.Demolish(Sim, id); if (!res.Ok) Toast(res); else Select(null, null); },
            };
            Changed?.Invoke();
        }

        /// <summary>Başarısız işlem; arayüz bildirim olarak gösterir.</summary>
        public event Action<string> Failed;
        void Toast(Check c) { var m = Loc.M(c.Reason); if (Failed != null) Failed(m); else Debug.Log(m); }

        // ------------------------------------------------------------------ hayalet kutular
        void Ghost(double x, double y, double w, double h, bool ok, double height = 0.6)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            Destroy(go.GetComponent<Collider>());
            go.transform.SetParent(ghostRoot.transform, false);
            go.transform.position = Grid.W(x + w / 2, y + h / 2, (float)height / 2 + 0.02f);
            go.transform.localScale = new Vector3((float)w - 0.06f, (float)height, (float)h - 0.06f);
            go.GetComponent<Renderer>().sharedMaterial = ok ? okMat : badMat;
            ghosts.Add(go);
        }

        void ClearGhosts() { foreach (var g in ghosts) Destroy(g); ghosts.Clear(); }

        void ShowSelection()
        {
            if (Selection == null) return;
            var (k, id) = Selection.Value;
            if (k == "building" && Sim.Building(id) is Building b) { Ghost(b.X, b.Y, b.W, b.H, true, 0.05); ghosts[ghosts.Count - 1].GetComponent<Renderer>().sharedMaterial = selMat; }
            if (k == "vehicle") rig.Follow(() => vehicles.PositionOf(id));
        }

        void Update()
        {
            if (PointerInput.KeyDown("escape")) Cancel();
            if (PointerInput.KeyDown("r") && Mode == "build") RotateBuild();
            if (PointerInput.KeyDown("space")) gc.TogglePause();
            // seçili bina silinmiş olabilir
            if (Selection is (string k, string id) && k == "building" && Sim != null && Sim.Building(id) == null) Select(null, null);
        }
    }
}
