using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Newtonsoft.Json.Linq;
using NUnit.Framework;

/// <summary>TS ↔ C# karşılaştırması. TS çıktısı: CD_PARITY_OUT=... npx vitest run tests/unity (depo kökünde).</summary>
public static class Parity
{
    public static string Dir => Environment.GetEnvironmentVariable("CD_PARITY_OUT") ?? "";
    public static JArray Load(string name)
    {
        var p = Path.Combine(Dir, name);
        if (Dir == "" || !File.Exists(p)) Assert.Ignore($"TS çıktısı yok: {p} (CD_PARITY_OUT ayarla ve tests/unity'yi çalıştır)");
        return JArray.Parse(File.ReadAllText(p));
    }

    /// <summary>Derin karşılaştırma. Sayılar göreli 1e-9 toleransla; TS'de olmayan (undefined) alan C#'ta null olabilir. İlk farkları döner.</summary>
    public static List<string> Diff(JToken ts, JToken cs, string path = "$", List<string> acc = null, int max = 20)
    {
        acc ??= new List<string>();
        if (acc.Count >= max) return acc;
        bool isNullish(JToken t) => t == null || t.Type == JTokenType.Null || t.Type == JTokenType.Undefined;
        if (isNullish(ts) && isNullish(cs)) return acc;
        if (isNullish(ts) || isNullish(cs)) { acc.Add($"{path}: ts={Short(ts)} cs={Short(cs)}"); return acc; }
        if ((ts.Type == JTokenType.Integer || ts.Type == JTokenType.Float) && (cs.Type == JTokenType.Integer || cs.Type == JTokenType.Float))
        {
            double a = (double)ts, b = (double)cs;
            if (!(a == b || Math.Abs(a - b) <= 1e-9 * Math.Max(1, Math.Max(Math.Abs(a), Math.Abs(b))))) acc.Add($"{path}: ts={a:R} cs={b:R}");
            return acc;
        }
        if (ts.Type == JTokenType.Boolean && cs.Type == JTokenType.Boolean) { if ((bool)ts != (bool)cs) acc.Add($"{path}: ts={ts} cs={cs}"); return acc; }
        if (ts.Type == JTokenType.String && cs.Type == JTokenType.String) { if ((string)ts != (string)cs) acc.Add($"{path}: ts={ts} cs={cs}"); return acc; }
        if (ts is JArray ta && cs is JArray ca)
        {
            if (ta.Count != ca.Count) acc.Add($"{path}: length ts={ta.Count} cs={ca.Count}");
            for (var i = 0; i < Math.Min(ta.Count, ca.Count) && acc.Count < max; i++) Diff(ta[i], ca[i], $"{path}[{i}]", acc, max);
            return acc;
        }
        if (ts is JObject to && cs is JObject co)
        {
            foreach (var p in to.Properties()) Diff(p.Value, co[p.Name], $"{path}.{p.Name}", acc, max);
            foreach (var p in co.Properties()) if (to[p.Name] == null && !isNullish(p.Value)) acc.Add($"{path}.{p.Name}: yalnız C#'ta = {Short(p.Value)}");
            return acc;
        }
        acc.Add($"{path}: tür ts={ts.Type} cs={cs.Type}");
        return acc;
    }
    static string Short(JToken t) { var s = t?.ToString(Newtonsoft.Json.Formatting.None) ?? "undefined"; return s.Length > 80 ? s.Substring(0, 80) + "…" : s; }
}
