using UnityEngine;
using UnityEngine.EventSystems;
#if CD_INPUTSYSTEM && ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace CargoDistrict.Game
{
    /// <summary>
    /// Sahne gerektirmez: herhangi bir sahnede Play'e basınca oyun kendini kurar (kamera, ışık, dünya, arayüz).
    /// Sahnede zaten bir GameController varsa hiçbir şey yapmaz. Kapatmak için sahneye "CargoDistrictNoAutoStart" adlı boş nesne koyun.
    /// </summary>
    public static class Bootstrap
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void AutoStart()
        {
            if (Find1<GameController>() != null || GameObject.Find("CargoDistrictNoAutoStart") != null) return;
            Build();
        }

        public static GameController Build()
        {
            // sahnedeki varsayılan kamera/ışık yerine kendi kurgumuz
            foreach (var c in FindAll<Camera>()) c.gameObject.SetActive(false);
            foreach (var l in FindAll<Light>()) if (l.type == LightType.Directional) l.gameObject.SetActive(false);

            var root = new GameObject("CargoDistrict");
            Object.DontDestroyOnLoad(root);
            var gc = root.AddComponent<GameController>();

            var camGo = new GameObject("Main Camera") { tag = "MainCamera" };
            camGo.transform.SetParent(root.transform, false);
            camGo.AddComponent<Camera>(); camGo.AddComponent<AudioListener>();
            var rig = camGo.AddComponent<CameraRig>();

            var sunGo = new GameObject("Sun"); sunGo.transform.SetParent(root.transform, false);
            sunGo.AddComponent<DayNight>();

            var worldGo = new GameObject("City"); worldGo.transform.SetParent(root.transform, false);
            var world = worldGo.AddComponent<WorldView>();
            var vehicles = new GameObject("Vehicles"); vehicles.transform.SetParent(root.transform, false);
            var vv = vehicles.AddComponent<VehicleView>();

            if (Find1<EventSystem>() == null)
            {
                var es = new GameObject("EventSystem"); es.transform.SetParent(root.transform, false);
                es.AddComponent<EventSystem>();
#if CD_INPUTSYSTEM && ENABLE_INPUT_SYSTEM
                es.AddComponent<InputSystemUIInputModule>();
#else
                es.AddComponent<StandaloneInputModule>();
#endif
            }

            var ui = root.AddComponent<UI.UiRoot>();
            var tools = root.AddComponent<ToolController>();

            gc.SimReplaced += sim =>
            {
                world.Bind(sim); vv.Bind(sim);
                rig.MapSize = sim.Map.Size;
                var depot = sim.OwnedDepots().Count > 0 ? sim.OwnedDepots()[0] : null;
                var focus = depot != null ? Grid.W(depot.X + 1, depot.Y + 1) : Grid.W(sim.Map.Size / 2.0, sim.Map.Size / 2.0);
                rig.Frame(focus, depot != null ? 22 : 40);
            };
            Audio.Sfx.Init(root);
            tools.Init(gc, rig, vv);
            ui.Init(gc, rig, tools);
            return gc;
        }
    
        // Unity 6'da FindObjectOfType eskidi (uyarı); 2023.1+ için yeni API.
#if UNITY_2023_1_OR_NEWER
        static T Find1<T>() where T : Object => Object.FindFirstObjectByType<T>();
        static T[] FindAll<T>() where T : Object => Object.FindObjectsByType<T>(FindObjectsSortMode.None);
#else
        static T Find1<T>() where T : Object => Object.FindObjectOfType<T>();
        static T[] FindAll<T>() where T : Object => Object.FindObjectsOfType<T>();
#endif
}
}
