# Baut aus Leos gezeichneten Buchstaben eine echte Schrift (TrueType, .ttf)
#
# Quelle:  zeichnungen/schrift/alphabet.png und ergaenzung.png
# Ziel:    assets/fonts/leo-hand.ttf
#
# So funktioniert es:
# 1. Dunkle Pixel finden und zusammenhaengende Flecken suchen
# 2. Flecken in Zeilen und Buchstaben gruppieren (Punkte von i, ae, : usw. gehoeren dazu)
# 3. Umriss jedes Buchstabens nachfahren, vereinfachen und weich machen
# 4. Alles als TrueType-Datei schreiben
#
# Ausfuehren (im Projektordner):
#   powershell -ExecutionPolicy Bypass -File tools\schrift-bauen.ps1

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
$src  = Join-Path $root "zeichnungen\schrift"
$ziel = Join-Path $root "assets\fonts\leo-hand.ttf"

Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public class Zeichen {
    public int Code;
    public List<int[]> Konturen = new List<int[]>();   // je Kontur: x0,y0,x1,y1,... in Font-Einheiten
    public int Breite;                                  // Vorschub
    public int XMin, YMin, XMax, YMax;
}

public static class Schrift {
    const int EM = 1000;
    const int RAND = 45;            // Abstand links und rechts von jedem Buchstaben
    public static StringBuilder Log = new StringBuilder();

    // ---------- Bild lesen ----------
    static bool[] Lade(string pfad, out int w, out int h) {
        using (var b = new Bitmap(pfad)) {
            w = b.Width; h = b.Height;
            var d = b.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            var px = new byte[d.Stride * h];
            Marshal.Copy(d.Scan0, px, 0, px.Length);
            b.UnlockBits(d);
            var m = new bool[w * h];
            for (int y = 0; y < h; y++)
                for (int x = 0; x < w; x++) {
                    int i = y * d.Stride + x * 4;
                    int hell = (px[i] + px[i + 1] + px[i + 2]) / 3;
                    m[y * w + x] = px[i + 3] > 128 && hell < 140;
                }
            return m;
        }
    }

    class Fleck { public int Id, X0 = int.MaxValue, Y0 = int.MaxValue, X1 = -1, Y1 = -1, N; }
    class Gruppe { public List<Fleck> Flecken = new List<Fleck>(); public int X0 = int.MaxValue, Y0 = int.MaxValue, X1 = -1, Y1 = -1;
        public void Add(Fleck f) { Flecken.Add(f); X0 = Math.Min(X0, f.X0); Y0 = Math.Min(Y0, f.Y0); X1 = Math.Max(X1, f.X1); Y1 = Math.Max(Y1, f.Y1); } }

    // ---------- Zusammenhaengende Flecken (8er-Nachbarschaft) ----------
    static List<Fleck> Flecken(bool[] m, int w, int h, int[] lab) {
        var liste = new List<Fleck>();
        var stapel = new Stack<int>();
        int naechste = 1;
        for (int s = 0; s < m.Length; s++) {
            if (!m[s] || lab[s] != 0) continue;
            var f = new Fleck { Id = naechste++ };
            lab[s] = f.Id; stapel.Push(s);
            while (stapel.Count > 0) {
                int p = stapel.Pop(); int px = p % w, py = p / w;
                f.N++; f.X0 = Math.Min(f.X0, px); f.X1 = Math.Max(f.X1, px); f.Y0 = Math.Min(f.Y0, py); f.Y1 = Math.Max(f.Y1, py);
                for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
                    int nx = px + dx, ny = py + dy;
                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                    int q = ny * w + nx;
                    if (m[q] && lab[q] == 0) { lab[q] = f.Id; stapel.Push(q); }
                }
            }
            if (f.N >= 6) liste.Add(f);
        }
        return liste;
    }

    // ---------- Umriss nachfahren ----------
    // Kanten um jedes gefuellte Pixel, so gerichtet, dass die Fuellung links liegt (Bild-Koordinaten, y nach unten).
    // Nach dem Spiegeln (y nach oben) liegt sie rechts: so will es TrueType.
    static List<List<PointF>> Umrisse(bool[] m, int w, int h) {
        var sx = new List<int>(); var sy = new List<int>(); var ex = new List<int>(); var ey = new List<int>();
        Func<int, int, bool> voll = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            if (!m[y * w + x]) continue;
            if (!voll(x, y - 1)) { sx.Add(x + 1); sy.Add(y); ex.Add(x); ey.Add(y); }
            if (!voll(x, y + 1)) { sx.Add(x); sy.Add(y + 1); ex.Add(x + 1); ey.Add(y + 1); }
            if (!voll(x - 1, y)) { sx.Add(x); sy.Add(y); ex.Add(x); ey.Add(y + 1); }
            if (!voll(x + 1, y)) { sx.Add(x + 1); sy.Add(y + 1); ex.Add(x + 1); ey.Add(y); }
        }
        var ab = new Dictionary<long, List<int>>();
        for (int i = 0; i < sx.Count; i++) {
            long k = (long)sy[i] * (w + 2) + sx[i];
            List<int> l; if (!ab.TryGetValue(k, out l)) { l = new List<int>(); ab[k] = l; }
            l.Add(i);
        }
        var benutzt = new bool[sx.Count];
        var ergebnis = new List<List<PointF>>();
        for (int s = 0; s < sx.Count; s++) {
            if (benutzt[s]) continue;
            var pts = new List<Point>();
            int e = s;
            while (true) {
                benutzt[e] = true;
                pts.Add(new Point(sx[e], sy[e]));
                int dx = ex[e] - sx[e], dy = ey[e] - sy[e];
                List<int> kand; long k = (long)ey[e] * (w + 2) + ex[e];
                int next = -1;
                if (ab.TryGetValue(k, out kand)) {
                    // zuerst links abbiegen, dann geradeaus, dann rechts
                    int[][] wunsch = { new[] { dy, -dx }, new[] { dx, dy }, new[] { -dy, dx } };
                    foreach (var r in wunsch) {
                        foreach (int c in kand) if (!benutzt[c] && ex[c] - sx[c] == r[0] && ey[c] - sy[c] == r[1]) { next = c; break; }
                        if (next >= 0) break;
                    }
                }
                if (next < 0) break;
                e = next;
            }
            if (pts.Count < 8) continue;
            // Kantenmitten statt Pixelecken: macht aus Treppen schraege Linien
            var mitte = new List<PointF>();
            for (int i = 0; i < pts.Count; i++) {
                var a = pts[i]; var b = pts[(i + 1) % pts.Count];
                mitte.Add(new PointF((a.X + b.X) / 2f, (a.Y + b.Y) / 2f));
            }
            var einfach = Vereinfache(mitte, 0.75f);
            if (einfach.Count >= 3) ergebnis.Add(einfach);
        }
        return ergebnis;
    }

    // Douglas-Peucker fuer geschlossene Linien
    static List<PointF> Vereinfache(List<PointF> p, float eps) {
        int n = p.Count; if (n < 4) return p;
        int weit = 0; float best = -1;
        for (int i = 1; i < n; i++) { float d = Abst2(p[0], p[i]); if (d > best) { best = d; weit = i; } }
        var behalten = new bool[n]; behalten[0] = true; behalten[weit] = true;
        DP(p, 0, weit, eps, behalten);
        var rest = new List<PointF>(p.GetRange(weit, n - weit)); rest.Add(p[0]);
        var b2 = new bool[rest.Count]; DP(rest, 0, rest.Count - 1, eps, b2);
        for (int i = 1; i < rest.Count - 1; i++) if (b2[i]) behalten[weit + i] = true;
        var r = new List<PointF>();
        for (int i = 0; i < n; i++) if (behalten[i]) r.Add(p[i]);
        return r;
    }
    static void DP(List<PointF> p, int a, int b, float eps, bool[] k) {
        if (b <= a + 1) return;
        float max = -1; int idx = -1;
        for (int i = a + 1; i < b; i++) { float d = Strecke(p[i], p[a], p[b]); if (d > max) { max = d; idx = i; } }
        if (max > eps) { k[idx] = true; DP(p, a, idx, eps, k); DP(p, idx, b, eps, k); }
    }
    static float Abst2(PointF a, PointF b) { float dx = a.X - b.X, dy = a.Y - b.Y; return dx * dx + dy * dy; }
    static float Strecke(PointF p, PointF a, PointF b) {
        float dx = b.X - a.X, dy = b.Y - a.Y; float l = dx * dx + dy * dy;
        if (l == 0) return (float)Math.Sqrt(Abst2(p, a));
        return Math.Abs(dy * p.X - dx * p.Y + b.X * a.Y - b.Y * a.X) / (float)Math.Sqrt(l);
    }

    static int Median(List<int> l) { var c = new List<int>(l); c.Sort(); return c[c.Count / 2]; }

    // ---------- Ein Bild in Buchstaben zerlegen ----------
    // zeilen: die Zeichen jeder Zeile von links nach rechts. massstab < 0: wird aus der ersten Zeile (Grossbuchstaben) bestimmt
    public static List<Zeichen> Zerlege(string pfad, string[] zeilen, ref float massstab) {
        int w, h; var m = Lade(pfad, out w, out h);
        var lab = new int[w * h];
        var flecken = Flecken(m, w, h, lab);

        // Zeilen: Bereiche mit Tinte; ganz flache Bereiche (Umlaut-Punkte) gehoeren zur Zeile darunter
        var aktiv = new bool[h];
        foreach (var f in flecken) for (int y = f.Y0; y <= f.Y1; y++) aktiv[y] = true;
        var bereiche = new List<int[]>();
        for (int y = 0; y < h; y++) {
            if (!aktiv[y]) continue;
            int y0 = y; while (y < h && aktiv[y]) y++;
            bereiche.Add(new[] { y0, y - 1 });
        }
        for (int i = 0; i < bereiche.Count - 1; i++)
            if (bereiche[i][1] - bereiche[i][0] < 30) { bereiche[i + 1][0] = bereiche[i][0]; bereiche.RemoveAt(i); i--; }
        if (bereiche.Count != zeilen.Length)
            throw new Exception(Path.GetFileName(pfad) + ": " + bereiche.Count + " Zeilen gefunden, erwartet " + zeilen.Length);

        var alle = new List<Zeichen>();
        for (int z = 0; z < zeilen.Length; z++) {
            var inZeile = new List<Fleck>();
            foreach (var f in flecken) { int my = (f.Y0 + f.Y1) / 2; if (my >= bereiche[z][0] && my <= bereiche[z][1]) inZeile.Add(f); }
            inZeile.Sort((a, b) => a.X0.CompareTo(b.X0));
            var gruppen = new List<Gruppe>();
            foreach (var f in inZeile) {
                Gruppe passt = null;
                foreach (var g in gruppen) {
                    int ueber = Math.Min(g.X1, f.X1) - Math.Max(g.X0, f.X0);
                    int kleiner = Math.Min(g.X1 - g.X0, f.X1 - f.X0) + 1;
                    bool punkt = Math.Min(g.Y1 - g.Y0, f.Y1 - f.Y0) < 30;   // i-Punkt, Umlaut, Doppelpunkt
                    if (ueber >= kleiner * 0.5 || (punkt && ueber > 0)) { passt = g; break; }
                }
                if (passt == null) { passt = new Gruppe(); gruppen.Add(passt); }
                passt.Add(f);
            }
            gruppen.Sort((a, b) => a.X0.CompareTo(b.X0));
            var zeichen = Zeichenliste(zeilen[z]);
            var spannen = new StringBuilder();
            foreach (var g in gruppen) spannen.Append(g.X0 + "-" + g.X1 + " ");
            if (gruppen.Count != zeichen.Count)
                throw new Exception(Path.GetFileName(pfad) + " Zeile " + (z + 1) + ": " + gruppen.Count + " Buchstaben gefunden, erwartet " + zeichen.Count + "\n" + spannen);

            // Grundlinie: wo die meisten Buchstaben aufsitzen (beim "!" dessen Punkt)
            var boeden = new List<int>(); foreach (var g in gruppen) boeden.Add(g.Y1);
            int grund = Median(boeden);
            int ausruf = zeichen.IndexOf('!');
            if (ausruf >= 0) grund = gruppen[ausruf].Y1;
            if (massstab < 0) {
                var hoehen = new List<int>(); foreach (var g in gruppen) hoehen.Add(g.Y1 - g.Y0 + 1);
                massstab = 700f / Median(hoehen);      // Grossbuchstaben = 700 von 1000 Einheiten
            }
            Log.AppendLine(Path.GetFileName(pfad) + " Zeile " + (z + 1) + ": " + gruppen.Count + " Zeichen, Grundlinie y=" + grund);

            for (int gi = 0; gi < gruppen.Count; gi++) {
                var g = gruppen[gi];
                int gw = g.X1 - g.X0 + 1, gh = g.Y1 - g.Y0 + 1;
                var ids = new HashSet<int>(); foreach (var f in g.Flecken) ids.Add(f.Id);
                var lokal = new bool[gw * gh];
                for (int y = 0; y < gh; y++) for (int x = 0; x < gw; x++) {
                    int l = lab[(g.Y0 + y) * w + g.X0 + x];
                    lokal[y * gw + x] = l != 0 && ids.Contains(l);
                }
                var zch = new Zeichen { Code = zeichen[gi] };
                foreach (var kontur in Umrisse(lokal, gw, gh)) {
                    var k = new int[kontur.Count * 2];
                    for (int i = 0; i < kontur.Count; i++) {
                        k[i * 2] = (int)Math.Round(kontur[i].X * massstab) + RAND;
                        k[i * 2 + 1] = (int)Math.Round((grund + 1 - (g.Y0 + kontur[i].Y)) * massstab);
                    }
                    zch.Konturen.Add(k);
                }
                zch.Breite = (int)Math.Round(gw * massstab) + 2 * RAND;
                alle.Add(zch);
            }
        }
        return alle;
    }

    static List<int> Zeichenliste(string s) { var l = new List<int>(); foreach (char c in s) l.Add(c); return l; }

    // ---------- TrueType schreiben ----------
    class Puffer {
        public MemoryStream S = new MemoryStream();
        public void U8(int v) { S.WriteByte((byte)v); }
        public void U16(int v) { S.WriteByte((byte)(v >> 8)); S.WriteByte((byte)v); }
        public void U32(long v) { U16((int)((v >> 16) & 0xFFFF)); U16((int)(v & 0xFFFF)); }
        public void I64(long v) { U32((v >> 32) & 0xFFFFFFFF); U32(v & 0xFFFFFFFF); }
        public void Tag(string t) { foreach (char c in t) U8(c); }
        public void Pad() { while (S.Length % 4 != 0) U8(0); }
        public byte[] Bytes() { return S.ToArray(); }
    }

    static uint Pruefsumme(byte[] b) {
        uint s = 0;
        for (int i = 0; i < b.Length; i += 4) {
            uint v = 0;
            for (int j = 0; j < 4; j++) v = (v << 8) | (uint)(i + j < b.Length ? b[i + j] : 0);
            s += v;
        }
        return s;
    }

    public static void Schreibe(List<Zeichen> zeichen, Dictionary<int, int> alias, string familie, string ziel) {
        // Glyphen: 0 = .notdef, 1 = Leerzeichen, danach die gezeichneten
        int leer = (int)(EM * 0.3);
        var glyf = new Puffer(); var loca = new List<long>();
        int xMin = 0, yMin = 0, xMax = 0, yMax = 0, maxPunkte = 0, maxKonturen = 0, maxBreite = leer;
        loca.Add(0); loca.Add(0); loca.Add(0);     // .notdef und Leerzeichen sind leer
        foreach (var z in zeichen) {
            int n = 0; z.XMin = int.MaxValue; z.YMin = int.MaxValue; z.XMax = int.MinValue; z.YMax = int.MinValue;
            foreach (var k in z.Konturen) for (int i = 0; i < k.Length; i += 2) {
                n++; z.XMin = Math.Min(z.XMin, k[i]); z.XMax = Math.Max(z.XMax, k[i]); z.YMin = Math.Min(z.YMin, k[i + 1]); z.YMax = Math.Max(z.YMax, k[i + 1]);
            }
            xMin = Math.Min(xMin, z.XMin); yMin = Math.Min(yMin, z.YMin); xMax = Math.Max(xMax, z.XMax); yMax = Math.Max(yMax, z.YMax);
            maxPunkte = Math.Max(maxPunkte, n); maxKonturen = Math.Max(maxKonturen, z.Konturen.Count); maxBreite = Math.Max(maxBreite, z.Breite);
            glyf.U16(z.Konturen.Count); glyf.U16(z.XMin); glyf.U16(z.YMin); glyf.U16(z.XMax); glyf.U16(z.YMax);
            int ende = -1; foreach (var k in z.Konturen) { ende += k.Length / 2; glyf.U16(ende); }
            glyf.U16(0);                                   // keine Hinting-Anweisungen
            // Alle Punkte "off curve": TrueType legt dann weiche Kurven durch die Mitten. So wird der Strich rund.
            for (int i = 0; i < n; i++) glyf.U8(0);
            int px = 0, py = 0;
            foreach (var k in z.Konturen) for (int i = 0; i < k.Length; i += 2) { glyf.U16(k[i] - px); px = k[i]; }
            foreach (var k in z.Konturen) for (int i = 0; i < k.Length; i += 2) { glyf.U16(k[i + 1] - py); py = k[i + 1]; }
            glyf.Pad();
            loca.Add(glyf.S.Length);
        }
        int anzahl = zeichen.Count + 2;
        int aufwaerts = yMax + 20, abwaerts = yMin - 20;

        var codes = new SortedDictionary<int, int>();
        codes[32] = 1; codes[0xA0] = 1;
        for (int i = 0; i < zeichen.Count; i++) codes[zeichen[i].Code] = i + 2;
        foreach (var a in alias) if (codes.ContainsKey(a.Value) && !codes.ContainsKey(a.Key)) codes[a.Key] = codes[a.Value];

        // head
        var head = new Puffer();
        long jetzt = (long)(DateTime.UtcNow - new DateTime(1904, 1, 1)).TotalSeconds;
        head.U32(0x00010000); head.U32(0x00010000); head.U32(0); head.U32(0x5F0F3CF5); head.U16(0x000B); head.U16(EM);
        head.I64(jetzt); head.I64(jetzt); head.U16(xMin); head.U16(yMin); head.U16(xMax); head.U16(yMax);
        head.U16(0); head.U16(8); head.U16(2); head.U16(1); head.U16(0);
        // hhea
        var hhea = new Puffer();
        hhea.U32(0x00010000); hhea.U16(aufwaerts); hhea.U16(abwaerts); hhea.U16(0); hhea.U16(maxBreite);
        hhea.U16(0); hhea.U16(0); hhea.U16(xMax); hhea.U16(1); hhea.U16(0); hhea.U16(0);
        for (int i = 0; i < 4; i++) hhea.U16(0);
        hhea.U16(0); hhea.U16(anzahl);
        // maxp
        var maxp = new Puffer();
        maxp.U32(0x00010000); maxp.U16(anzahl); maxp.U16(maxPunkte); maxp.U16(maxKonturen);
        maxp.U16(0); maxp.U16(0); maxp.U16(2); for (int i = 0; i < 8; i++) maxp.U16(0);
        // hmtx
        var hmtx = new Puffer();
        hmtx.U16(leer); hmtx.U16(0); hmtx.U16(leer); hmtx.U16(0);
        long summe = 0; foreach (var z in zeichen) { hmtx.U16(z.Breite); hmtx.U16(z.XMin); summe += z.Breite; }
        // loca (lang)
        var locaP = new Puffer(); foreach (var o in loca) locaP.U32(o);
        // cmap, Format 4, ein Abschnitt pro Zeichen
        var liste = new List<KeyValuePair<int, int>>(codes);
        int seg = liste.Count + 1;
        int sr = 1, es = 0; while (sr * 2 <= seg) { sr *= 2; es++; } sr *= 2;
        var sub = new Puffer();
        sub.U16(4); sub.U16(16 + seg * 8); sub.U16(0); sub.U16(seg * 2); sub.U16(sr); sub.U16(es); sub.U16(seg * 2 - sr);
        foreach (var kv in liste) sub.U16(kv.Key); sub.U16(0xFFFF);
        sub.U16(0);
        foreach (var kv in liste) sub.U16(kv.Key); sub.U16(0xFFFF);
        foreach (var kv in liste) sub.U16((kv.Value - kv.Key) & 0xFFFF); sub.U16(1);
        foreach (var kv in liste) sub.U16(0); sub.U16(0);
        var cmap = new Puffer(); cmap.U16(0); cmap.U16(1); cmap.U16(3); cmap.U16(1); cmap.U32(12);
        var sb = sub.Bytes(); cmap.S.Write(sb, 0, sb.Length);
        // OS/2 Version 4
        int erstes = liste[0].Key, letztes = Math.Min(liste[liste.Count - 1].Key, 0xFFFF);
        var os2 = new Puffer();
        os2.U16(4); os2.U16((int)(summe / zeichen.Count)); os2.U16(400); os2.U16(5); os2.U16(0);
        foreach (int v in new[] { 650, 600, 0, 75, 650, 600, 0, 350, 50, 300 }) os2.U16(v);
        os2.U16(0); for (int i = 0; i < 10; i++) os2.U8(0);
        os2.U32(3); os2.U32(0x20); os2.U32(0); os2.U32(0); os2.Tag("LEOP");
        os2.U16(0x40); os2.U16(erstes); os2.U16(letztes);
        os2.U16(aufwaerts); os2.U16(abwaerts); os2.U16(0); os2.U16(aufwaerts); os2.U16(-abwaerts);
        os2.U32(1); os2.U32(0); os2.U16(450); os2.U16(700); os2.U16(0); os2.U16(32); os2.U16(1);
        // name
        string[] namen = { familie, "Regular", familie + " Regular", familie, familie.Replace(" ", "") + "-Regular" };
        int[] ids = { 1, 2, 3, 4, 6 };
        var nameP = new Puffer(); var strings = new MemoryStream();
        nameP.U16(0); nameP.U16(namen.Length); nameP.U16(6 + namen.Length * 12);
        for (int i = 0; i < namen.Length; i++) {
            var b = Encoding.BigEndianUnicode.GetBytes(namen[i]);
            nameP.U16(3); nameP.U16(1); nameP.U16(0x409); nameP.U16(ids[i]); nameP.U16(b.Length); nameP.U16((int)strings.Length);
            strings.Write(b, 0, b.Length);
        }
        var nb = strings.ToArray(); nameP.S.Write(nb, 0, nb.Length);
        // post Version 3
        var post = new Puffer(); post.U32(0x00030000); post.U32(0); post.U16(-100); post.U16(50); for (int i = 0; i < 5; i++) post.U32(0);

        var tabellen = new SortedDictionary<string, byte[]>(StringComparer.Ordinal);
        tabellen["OS/2"] = os2.Bytes(); tabellen["cmap"] = cmap.Bytes(); tabellen["glyf"] = glyf.Bytes();
        tabellen["head"] = head.Bytes(); tabellen["hhea"] = hhea.Bytes(); tabellen["hmtx"] = hmtx.Bytes();
        tabellen["loca"] = locaP.Bytes(); tabellen["maxp"] = maxp.Bytes(); tabellen["name"] = nameP.Bytes(); tabellen["post"] = post.Bytes();

        int nt = tabellen.Count; int tsr = 1, tes = 0; while (tsr * 2 <= nt) { tsr *= 2; tes++; } tsr *= 16;
        var datei = new Puffer();
        datei.U32(0x00010000); datei.U16(nt); datei.U16(tsr); datei.U16(tes); datei.U16(nt * 16 - tsr);
        long versatz = 12 + nt * 16; long headVersatz = 0;
        foreach (var t in tabellen) {
            datei.Tag(t.Key); datei.U32(Pruefsumme(t.Value)); datei.U32(versatz); datei.U32(t.Value.Length);
            if (t.Key == "head") headVersatz = versatz;
            versatz += (t.Value.Length + 3) / 4 * 4;
        }
        foreach (var t in tabellen) { datei.S.Write(t.Value, 0, t.Value.Length); datei.Pad(); }
        var alles = datei.Bytes();
        uint anpassung = 0xB1B0AFBA - Pruefsumme(alles);
        alles[headVersatz + 8] = (byte)(anpassung >> 24); alles[headVersatz + 9] = (byte)(anpassung >> 16);
        alles[headVersatz + 10] = (byte)(anpassung >> 8); alles[headVersatz + 11] = (byte)anpassung;
        File.WriteAllBytes(ziel, alles);
        Log.AppendLine(anzahl + " Glyphen, " + alles.Length / 1024 + " KB -> " + ziel);
    }

    public static string Baue(string ordner, string ziel) {
        float massstab = -1;
        var alle = Zerlege(Path.Combine(ordner, "alphabet.png"),
            new[] { "ABCDEFGHIJKLMNOPQRSTUVWX", "YZ", "abcdefghijklmnopqrstuvwxyz" }, ref massstab);
        alle.AddRange(Zerlege(Path.Combine(ordner, "ergaenzung.png"),
            new[] { "0123456789", new string(new[] { (char)0xE4, (char)0xF6, (char)0xFC }), new string(new[] { (char)0xC4, (char)0xD6, (char)0xDC }), ",!?:.=-()" + new string(new[] { (char)0x2192, (char)0x2191, (char)0x2193, (char)0x2190 }) }, ref massstab));
        // Zeichen, die es nicht gezeichnet gibt, aber einem gezeichneten entsprechen
        var alias = new Dictionary<int, int> { { 0x2013, '-' }, { 0x2014, '-' }, { 0x2010, '-' }, { 0x2011, '-' }, { 0x2212, '-' } };
        Schreibe(alle, alias, "Leo Hand", ziel);
        return Log.ToString();
    }
}
"@

[Schrift]::Baue($src, $ziel)
