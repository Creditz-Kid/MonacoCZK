// language: C#, file: MonacoBridge.cs, target: Windows Forms (.NET Framework 4.7.2), x64
// Host-side helpers for the hosted MonacoCZK WebView2 editor.
using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

public static class MonacoBridge
{
    // Returns the active tab's Lua text.
    public static async Task<string> GetTextAsync(WebView2 webView)
    {
        if (webView == null || webView.CoreWebView2 == null) return "";
        string json = await webView.CoreWebView2.ExecuteScriptAsync("window.czk.getValue()");
        return JsonDecodeString(json);
    }

    // Clears the active tab.
    public static async Task ClearActiveAsync(WebView2 webView)
    {
        if (webView == null || webView.CoreWebView2 == null) return;
        await webView.CoreWebView2.ExecuteScriptAsync("window.czk.setValue('')");
    }

    // Clears every open tab.
    public static async Task ClearAllAsync(WebView2 webView)
    {
        if (webView == null || webView.CoreWebView2 == null) return;
        await webView.CoreWebView2.ExecuteScriptAsync(
            "(function(){var t=window.czk.getTabs();for(var i=0;i<t.length;i++){window.czk.setActive(t[i].id);window.czk.setValue('');}if(t.length)window.czk.setActive(t[0].id);})()");
    }

    // Saves the active tab's script to a .txt (or .lua) file.
    public static async Task<bool> SaveActiveToTxtAsync(WebView2 webView, IWin32Window owner)
    {
        string text = await GetTextAsync(webView);
        using (var dlg = new SaveFileDialog())
        {
            dlg.Filter = "Text files (*.txt)|*.txt|Lua files (*.luau;*.lua)|*.luau;*.lua|All files (*.*)|*.*";
            dlg.FileName = "script.txt";
            dlg.AddExtension = true;
            if (dlg.ShowDialog(owner) != DialogResult.OK) return false;
            File.WriteAllText(dlg.FileName, text, new UTF8Encoding(false));
            return true;
        }
    }

    // Opens one or more files: as new tabs (default) or pasted into the active tab.
    public static async Task<bool> AddFileAsync(WebView2 webView, IWin32Window owner, bool asNewTab = true)
    {
        using (var dlg = new OpenFileDialog())
        {
            dlg.Filter = "Lua / Text (*.lua;*.luau;*.txt)|*.lua;*.luau;*.txt|All files (*.*)|*.*";
            dlg.Multiselect = true;
            if (dlg.ShowDialog(owner) != DialogResult.OK) return false;
            foreach (string path in dlg.FileNames)
                await LoadFileAsync(webView, path, asNewTab);
            return true;
        }
    }

    // Loads one file by path. asNewTab=false pastes into the active tab.
    public static async Task LoadFileAsync(WebView2 webView, string filePath, bool asNewTab = true)
    {
        if (webView == null || webView.CoreWebView2 == null || !File.Exists(filePath)) return;
        string text = File.ReadAllText(filePath, Encoding.UTF8);
        string name = Path.GetFileName(filePath);
        string call = asNewTab
            ? "window.czk.openTab(" + JsonEncodeString(name) + ", " + JsonEncodeString(text) + ")"
            : "window.czk.setValue(" + JsonEncodeString(text) + ")";
        await webView.CoreWebView2.ExecuteScriptAsync(call);
    }

    private static string JsonEncodeString(string s)
    {
        var sb = new StringBuilder(s.Length + 2);
        sb.Append('"');
        foreach (char c in s)
        {
            switch (c)
            {
                case '\\': sb.Append("\\\\"); break;
                case '"': sb.Append("\\\""); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                case '\b': sb.Append("\\b"); break;
                case '\f': sb.Append("\\f"); break;
                default:
                    if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4"));
                    else sb.Append(c);
                    break;
            }
        }
        sb.Append('"');
        return sb.ToString();
    }

    // ExecuteScriptAsync returns a JSON-encoded string; decode it back to raw Lua.
    private static string JsonDecodeString(string json)
    {
        if (String.IsNullOrEmpty(json)) return "";
        string t = json.Trim();
        if (t == "null") return "";
        if (t.Length < 2 || t[0] != '"' || t[t.Length - 1] != '"') return t;
        var sb = new StringBuilder(t.Length);
        for (int i = 1; i < t.Length - 1; i++)
        {
            char c = t[i];
            if (c != '\\') { sb.Append(c); continue; }
            if (++i >= t.Length - 1) break;
            char e = t[i];
            switch (e)
            {
                case 'n': sb.Append('\n'); break;
                case 'r': sb.Append('\r'); break;
                case 't': sb.Append('\t'); break;
                case 'b': sb.Append('\b'); break;
                case 'f': sb.Append('\f'); break;
                case 'u':
                    if (i + 4 < t.Length)
                    {
                        int code = 0;
                        for (int k = 1; k <= 4; k++)
                        {
                            char h = t[i + k];
                            int digit = h >= '0' && h <= '9' ? h - '0'
                                      : h >= 'a' && h <= 'f' ? h - 'a' + 10
                                      : h >= 'A' && h <= 'F' ? h - 'A' + 10 : 0;
                            code = code * 16 + digit;
                        }
                        sb.Append((char)code);
                        i += 4;
                    }
                    break;
                default: sb.Append(e); break;
            }
        }
        return sb.ToString();
    }
}
