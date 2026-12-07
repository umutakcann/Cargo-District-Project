using System.Linq;
using System.Text;
using CargoDistrict.Sim;
using UnityEngine;
using SimCore = CargoDistrict.Sim.Sim;

namespace CargoDistrict.Game
{
    /// <summary>
    /// Şehir görünümü: zemin, yollar, su, dekor (durağan katman) ve binalar, şantiyeler, tarlalar, oyuncu dekoru (değişken katman).
    /// Her katman yalnız imzası değişince yeniden kurulur. Görünüm kuralları web src/render/worldRenderer.ts'ten sadeleştirildi.
    /// </summary>
    public class WorldView : MonoBehaviour
    {
        SimCore sim;
        GameObject staticRoot, dynRoot, fieldRoot;
        string staticSig, dynSig, fieldSig;
        float fieldTimer;

        public void Bind(SimCore s)
        {
            sim = s; staticSig = dynSig = fieldSig = null;
            Rebuild();
        }

        void LateUpdate()
        {
            if (sim == null) return;
            Rebuild();
        }

        void Rebuild()
        {
            var ss = StaticSignature();
            if (ss != staticSig) { staticSig = ss; if (staticRoot) Destroy(staticRoot); staticRoot = BuildStatic(); }
            var ds = DynamicSignature();
            if (ds != dynSig) { dynSig = ds; if (dynRoot) Destroy(dynRoot); dynRoot = BuildDynamic(); }
            fieldTimer -= Time.unscaledDeltaTime;
            if (fieldTimer <= 0)
            {
                fieldTimer = 0.5f;
                var fs = FieldSignature();
                if (fs != fieldSig) { fieldSig = fs; if (fieldRoot) Destroy(fieldRoot); fieldRoot = BuildFields(); }
            }
        }

        // ------------------------------------------------------------------ imzalar
        string StaticSignature()
        {
            var s = sim.State; var e = s.CityEdits;
            return $"{sim.Map.Seed}|{s.Layout}|{sim.Map.RoadsVersion}|{s.RoadEdits.Count}|{string.Join(",", s.Land.Owned)}|{(e == null ? "" : string.Join(",", e.Removed) + ";" + string.Join(",", e.Style.Select(kv => kv.Key + kv.Value)))}";
        }

        string DynamicSignature()
        {
            var sb = new StringBuilder();
            foreach (var b in sim.State.Buildings)
            {
                sb.Append(b.Id).Append(b.Kind).Append(b.X).Append(',').Append(b.Y).Append(b.W).Append(b.H).Append(b.Level ?? 0);
                if (b.Construction != null) sb.Append('c').Append(City.SiteStage(b).stage);
                if (b.Upgrade != null) sb.Append('u').Append(b.Upgrade.Phase);
                if (b.Fire != null) sb.Append('f').Append(b.Fire.Phase);
                if (b.Open == true) sb.Append('o');
                if (sim.IsUnlocked(b)) sb.Append('k');
                sb.Append(sim.State.Looks.Buildings.Get(b.Id, ""));
                sb.Append('|');
            }
            foreach (var d in sim.State.Looks.Decor) sb.Append(d.Id).Append(d.Item).Append(d.X).Append(d.Y).Append(d.Rot);
            return sb.ToString();
        }

        string FieldSignature()
        {
            var sb = new StringBuilder();
            foreach (var f in Fields.Of(sim)) sb.Append(f.Id).Append(f.X).Append(f.Y).Append(Fields.Stage(f, sim.State.Time)).Append(f.HarvestAt != null).Append(f.Haul != null).Append('|');
            return sb.ToString();
        }

        // ------------------------------------------------------------------ durağan katman
        GameObject BuildStatic()
        {
            var root = new GameObject("World"); root.transform.SetParent(transform, false);
            var m = sim.Map; int n = m.Size;
            var mb = new MeshBatch();
            // dış zemin: harita çevresinde geniş çayır
            mb.Box(Grid.W(n / 2.0, n / 2.0, -0.06f), new Vector3(n + 160, 0.1f, n + 160), 0, Pal.Grass);
            // kent blokları (lot zemin rengi bloğun stiline göre)
            var blockStyle = new string[n * n];
            foreach (var bl in m.Blocks) for (var y = (int)bl.Y0; y <= bl.Y1; y++) for (var x = (int)bl.X0; x <= bl.X1; x++) if (x >= 0 && y >= 0 && x < n && y < n) blockStyle[y * n + x] = bl.Style ?? bl.Zone;
            var owned = sim.State.Land.Owned;
            for (var y = 0; y < n; y++)
                for (var x = 0; x < n; x++)
                {
                    var i = y * n + x; var t = m.Tiles[i];
                    var p = Grid.Tile(x, y);
                    var parcel = m.ParcelOf != null && m.ParcelOf[i] >= 0 ? m.Parcels.FirstOrDefault(q => q.Id == m.ParcelOf[i]) : null;
                    var locked = parcel != null && !owned.Contains(parcel.Id);
                    Color Tint(Color c) => locked ? Color.Lerp(c, new Color(0.35f, 0.38f, 0.3f), 0.28f) : c;
                    switch (t)
                    {
                        case "road":
                        {
                            var kind = m.RoadKind != null ? m.RoadKind[i] : 0;
                            var bridge = (Tile(x, y - 1) == "water" && Tile(x, y + 1) == "water") || (Tile(x - 1, y) == "water" && Tile(x + 1, y) == "water");
                            if (bridge) mb.Box(p + Vector3.up * 0.02f, new Vector3(1.02f, 0.12f, 1.02f), 0, Pal.Curb);
                            mb.Box(p + Vector3.up * 0.03f, new Vector3(1f, 0.04f, 1f), 0, Pal.Curb);
                            mb.Box(p + Vector3.up * 0.05f, new Vector3(0.84f, 0.04f, 0.84f), 0, kind == 2 ? Pal.Highway : Pal.Asphalt);
                            var h = Tile(x - 1, y) == "road" || Tile(x + 1, y) == "road"; var v = Tile(x, y - 1) == "road" || Tile(x, y + 1) == "road";
                            if (h ^ v) mb.Box(p + Vector3.up * 0.072f, h ? new Vector3(0.34f, 0.01f, 0.05f) : new Vector3(0.05f, 0.01f, 0.34f), 0, Pal.Dash);
                            break;
                        }
                        case "water":
                            mb.Box(p + Vector3.down * 0.03f, new Vector3(1, 0.03f, 1), 0, Pal.Water);
                            break;
                        case "lot":
                            mb.Box(p + Vector3.up * 0.005f, new Vector3(1, 0.01f, 1), 0, Tint(Pal.Ground(blockStyle[i])));
                            break;
                        default:
                            if (locked) mb.Box(p + Vector3.up * 0.002f, new Vector3(1, 0.004f, 1), 0, Tint(Pal.Grass));
                            break;
                    }
                }
            // dekor (şehir düzenlemesinde kaldırılanlar gizli; stil değişikliği rengi kaydırır)
            var e = sim.State.CityEdits;
            for (var k = 0; k < m.Decor.Count; k++)
            {
                var key = "d:" + k;
                if (e != null && e.Removed.Contains(key)) continue;
                var d = m.Decor[k]; var style = CityEditsOps.StyleOf(e, key);
                DecorView.Add(mb, d, style);
            }
            mb.Build("static", root.transform);
            return root;
        }

        string Tile(int x, int y) { var n = sim.Map.Size; return x < 0 || y < 0 || x >= n || y >= n ? "grass" : sim.Map.Tiles[y * n + x]; }

        // ------------------------------------------------------------------ binalar
        GameObject BuildDynamic()
        {
            var root = new GameObject("Buildings"); root.transform.SetParent(transform, false);
            var mb = new MeshBatch();
            foreach (var b in sim.State.Buildings) BuildingView.Add(mb, sim, b);
            foreach (var d in sim.State.Looks.Decor) DecorView.AddPlaced(mb, d);
            mb.Build("buildings", root.transform);
            // seçim için her binaya görünmez çarpıştırıcı
            foreach (var b in sim.State.Buildings)
            {
                var go = new GameObject("pick_" + b.Id); go.transform.SetParent(root.transform, false);
                go.transform.position = Grid.W(b.X + b.W / 2, b.Y + b.H / 2, 0.5f);
                var bc = go.AddComponent<BoxCollider>(); bc.size = new Vector3((float)b.W, 1f, (float)b.H);
                go.AddComponent<Pickable>().Set("building", b.Id);
            }
            return root;
        }

        GameObject BuildFields()
        {
            var root = new GameObject("Fields"); root.transform.SetParent(transform, false);
            var mb = new MeshBatch();
            var t = sim.State.Time;
            foreach (var f in Fields.Of(sim))
            {
                var sz = Fields.FIELD_SIZE; var c = Grid.W(f.X + sz / 2.0, f.Y + sz / 2.0);
                mb.Box(c + Vector3.up * 0.02f, new Vector3(sz - 0.1f, 0.04f, sz - 0.1f), 0, Mats.Hex(0x8a6a44));
                var stage = (float)Fields.Stage(f, t);
                var crop = f.Crop == "corn" ? Mats.Hex(0xd8c040) : f.Crop == "sunflower" ? Mats.Hex(0xf0c419) : Mats.Hex(0xc9b458);
                var col = Color.Lerp(Mats.Hex(0x6f9f3e), crop, stage / 3f);
                var h = 0.05f + stage * 0.09f;
                if (f.HarvestAt != null) h *= 1 - (float)(Fields.HarvestProgress(f, t) ?? 0);
                for (var r = 0; r < sz * 2; r++) mb.Box(Grid.W(f.X + 0.25 + r * 0.5, f.Y + sz / 2.0, 0.04f + h / 2), new Vector3(0.28f, h, sz - 0.3f), 0, col);
                var go = new GameObject("pick_" + f.Id); go.transform.SetParent(root.transform, false);
                go.transform.position = c + Vector3.up * 0.2f;
                go.AddComponent<BoxCollider>().size = new Vector3(sz, 0.4f, sz);
                go.AddComponent<Pickable>().Set("field", f.Id);
            }
            if (!mb.Empty) mb.Build("fields", root.transform);
            return root;
        }
    }

    /// <summary>Seçilebilir nesne etiketi (bina, araç, tarla).</summary>
    public class Pickable : MonoBehaviour
    {
        public string Kind, Id;
        public void Set(string kind, string id) { Kind = kind; Id = id; }
    }
}
