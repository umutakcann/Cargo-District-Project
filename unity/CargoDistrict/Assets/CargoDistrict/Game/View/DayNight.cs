using UnityEngine;

namespace CargoDistrict.Game
{
    /// <summary>Güneş açısı ve ışık rengi oyun saatine göre (06:00 başlangıç, sim.Clock()). Gece tamamen kararmaz: oynanabilirlik önce.</summary>
    public class DayNight : MonoBehaviour
    {
        Light sun;
        public bool Enabled = true;

        void Awake()
        {
            sun = gameObject.AddComponent<Light>();
            sun.type = LightType.Directional; sun.shadows = LightShadows.Soft; sun.shadowStrength = 0.55f;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
        }

        void Update()
        {
            var gc = GameController.I; if (gc == null || gc.Sim == null) return;
            var ck = gc.Sim.Clock();
            var h = (float)(ck.Hour + ck.Minute / 60.0);
            var day = Enabled ? Mathf.Clamp01(Mathf.Sin((h - 6) / 12f * Mathf.PI) * 1.4f) : 1;
            var elev = Mathf.Lerp(12, 62, day);
            transform.rotation = Quaternion.Euler(elev, -40 + (h - 12) * 8, 0);
            sun.intensity = Mathf.Lerp(0.35f, 1.15f, day);
            sun.color = Color.Lerp(Mats.Hex(0x8fa8ff), Color.Lerp(Mats.Hex(0xffc58a), Mats.Hex(0xfff4e0), day), Mathf.Clamp01(day * 2));
            RenderSettings.ambientLight = Color.Lerp(Mats.Hex(0x34405e), Mats.Hex(0xb8c4cc), day);
            var cam = Camera.main;
            if (cam) cam.backgroundColor = Color.Lerp(Mats.Hex(0x1c2a44), Mats.Hex(0x9fd3e8), day);
        }
    }
}
