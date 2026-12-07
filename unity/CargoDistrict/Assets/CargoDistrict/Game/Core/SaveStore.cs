using System;
using System.IO;
using UnityEngine;

namespace CargoDistrict.Game
{
    /// <summary>
    /// Kayıt dosyası: Application.persistentDataPath/cargo_main.json (+ bir önceki iyi kayıt .bak).
    /// Biçim web ile aynıdır (Save.Serialize); yarım yazma için önce geçici dosyaya yazılıp yer değiştirilir.
    /// </summary>
    public static class SaveStore
    {
        public static string Dir => Application.persistentDataPath;
        public static string MainPath => Path.Combine(Dir, "cargo_main.json");
        public static string BackupPath => Path.Combine(Dir, "cargo_main.bak.json");

        public static bool Exists => File.Exists(MainPath) || File.Exists(BackupPath);

        public static bool Write(string json, out string error)
        {
            error = null;
            try
            {
                Directory.CreateDirectory(Dir);
                var tmp = MainPath + ".tmp";
                File.WriteAllText(tmp, json);
                if (File.Exists(MainPath)) File.Copy(MainPath, BackupPath, true);
                if (File.Exists(MainPath)) File.Delete(MainPath);
                File.Move(tmp, MainPath);
                return true;
            }
            catch (Exception e) { error = e.Message; return false; }
        }

        public static string ReadMain() => File.Exists(MainPath) ? File.ReadAllText(MainPath) : null;
        public static string ReadBackup() => File.Exists(BackupPath) ? File.ReadAllText(BackupPath) : null;

        public static void Delete()
        {
            try { if (File.Exists(MainPath)) File.Delete(MainPath); if (File.Exists(BackupPath)) File.Delete(BackupPath); } catch { }
        }
    }
}
