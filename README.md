# MonacoCZK

Transparent Luau Monaco editor with a multi-tab system, designed to be hosted on Vercel and loaded in a WinForms WebView2 control.

## Deploy to Vercel

Drop the `MonacoCZK` folder into Vercel (or run `npx vercel --prod` inside it). No build step. Point your domain at that deployment.

## WebView2 host setup (C# / .NET Framework, x64)

Set the WebView2 background to transparent **before** navigating:

```csharp
using System.Drawing;
using Microsoft.Web.WebView2.WinForms;
using CzkAPIV2;

webView.DefaultBackgroundColor = Color.FromArgb(0, 0, 0, 0);
await webView.EnsureCoreWebView2Async();
webView.CoreWebView2.Navigate("https://your-domain.vercel.app/");
```

Execute the active tab's script:

```csharp
CZKFUNC.EXECUTE(webView);                 // reads window.editor.getValue()
CZKFUNC.EXECUTE(webView, "editor.getValue()"); // explicit JS expression
```

`window.editor` is always the active Monaco editor instance, so `editor.getValue()` returns the active tab's text.

## Host API

| Member | Purpose |
|---|---|
| `window.editor` | Active Monaco editor (`editor.getValue()` works out of the box with CzkAPIV2). |
| `window.czk.getValue()` / `setValue(text)` | Read or replace the active tab's text. |
| `window.czk.getTabs()` | `[{ id, name }, ...]` |
| `window.czk.getActiveTab()` | `{ id, name }` |
| `window.czk.openTab(name, content)` | New tab, returns id. |
| `window.czk.closeTab(id)` | Close a tab (defaults to active). |
| `window.czk.setActive(id)` | Switch tabs. |
| `window.czk.save()` | Mark saved + persist. |
| `czk-ready` / `czk-tabchange` / `czk-run` | Window events. `czkOnRun(text)` hook optional. |

Shortcuts: `Ctrl+S` save, `Ctrl+T` / `Ctrl+N` new tab, `Ctrl+W` close tab, `Ctrl+Tab` cycle, `Alt+1..9` jump, double-click tab to rename, right-click for tab menu, drag to reorder. Tabs persist in `localStorage`.
