// MonacoCZK — Luau language definition (Monarch tokenizer + Roblox completions)
(function () {
  'use strict';

  var KEYWORDS = [
    'and', 'break', 'continue', 'do', 'else', 'elseif', 'end', 'export',
    'false', 'for', 'function', 'if', 'in', 'local', 'nil', 'not', 'or',
    'repeat', 'return', 'then', 'true', 'type', 'typeof', 'until', 'while'
  ];

  var TYPES = [
    'any', 'boolean', 'buffer', 'never', 'nil', 'number', 'string', 'table',
    'thread', 'unknown', 'userdata', 'void',
    'BrickColor', 'CFrame', 'Color3', 'ColorSequence', 'DateTime', 'Enum',
    'Instance', 'NumberRange', 'NumberSequence', 'PhysicalProperties',
    'Ray', 'Rect', 'Region3', 'TweenInfo', 'UDim', 'UDim2', 'Vector2',
    'Vector3'
  ];

  var SERVICES = [
    'AssetService', 'BadgeService', 'ChatService', 'CollectionService',
    'ContextActionService', 'Debris', 'GamePassService', 'GroupService',
    'GuiService', 'HttpService', 'InsertService', 'Lighting',
    'LocalizationService', 'LogService', 'MarketplaceService',
    'PathfindingService', 'PhysicsService', 'Players',
    'ProximityPromptService', 'ReplicatedStorage', 'RunService',
    'ServerScriptService', 'ServerStorage', 'SoundService', 'StarterGui',
    'StarterPack', 'StarterPlayer', 'Teams', 'TeleportService',
    'TextService', 'TweenService', 'UserInputService', 'UserSettings',
    'VoiceService', 'Workspace'
  ];

  var GLOBALS = [
    'game', 'workspace', 'script', 'Instance', 'Enum', 'task', 'wait',
    'spawn', 'delay', 'tick', 'time', 'print', 'warn', 'error', 'assert',
    'pcall', 'xpcall', 'require', 'setmetatable', 'getmetatable', 'rawget',
    'rawset', 'rawequal', 'rawlen', 'pairs', 'ipairs', 'next', 'select',
    'unpack', 'tonumber', 'tostring', 'collectgarbage', 'gcinfo',
    'math', 'string', 'table', 'coroutine', 'bit32', 'utf8', 'buffer', 'os',
    'gethui', 'getgenv', 'getrenv', 'getgc', 'getreg', 'hookfunction',
    'hookmetamethod', 'setreadonly', 'isreadonly', 'cloneref', 'checkcaller',
    'drawing', 'request'
  ];

  monaco.languages.register({ id: 'luau', extensions: ['.luau', '.lua'], aliases: ['Luau', 'luau'] });

  monaco.languages.setLanguageConfiguration('luau', {
    comments: { lineComment: '--', blockComment: ['--[[', ']]'] },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [
      { open: '{', close: '}' }, { open: '[', close: ']' },
      { open: '(', close: ')' }, { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string'] },
      { open: '`', close: '`', notIn: ['string'] }
    ],
    surroundingPairs: [
      { open: '{', close: '}' }, { open: '[', close: ']' },
      { open: '(', close: ')' }, { open: '"', close: '"' },
      { open: "'", close: "'" }, { open: '`', close: '`' }
    ],
    indentationRules: {
      increaseIndentPattern: /^\s*.*\b(function|if|for|while|repeat|do|then|else|elseif)\b.*$/,
      decreaseIndentPattern: /^\s*(end|until|else|elseif)\b.*$/
    },
    wordPattern: /(-?\d*\.\d[\w_]*)|([^\s`~!@#%^&*()\-=+\[\]{}\\|;:'",.<>/?]+)/g
  });

  monaco.languages.setMonarchTokensProvider('luau', {
    defaultToken: '',
    tokenPostfix: '.luau',
    keywords: KEYWORDS,
    types: TYPES,
    globals: GLOBALS,
    operators: [
      '=', '>', '<', '!', '~', '?', ':', '::',
      '==', '<=', '>=', '~=', '+=', '-=', '*=', '/=', '%=', '^=', '..=',
      '//', '..', '->', 'and', 'or', '+', '-', '*', '/', '%', '^', '#'
    ],
    symbols: /[=><!~?:&|+\-*\/\^%]+/,
    escapes: /\\(?:[abfnrtv\\"']|x[0-9A-Fa-f]{1,4}|u[0-9A-Fa-f]{4}|\{[^{}]*\})/,

    tokenizer: {
      root: [
        [/@[A-Za-z_]\w*/, 'annotation'],
        [/[A-Za-z_]\w*/, {
          cases: {
            '@keywords': 'keyword',
            '@types': 'type.identifier',
            '@globals': 'predefined',
            '@default': 'identifier'
          }
        }],
        { include: '@whitespace' },
        [/--\[(=*)\[/, { token: 'comment', next: '@multilineComment.$1' }],
        [/--.*$/, 'comment'],
        [/\[(=*)\[/, { token: 'string', next: '@multilineString.$1' }],
        [/"([^"\\]|\\.)*$/, 'string.invalid'],
        [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/'([^'\\]|\\.)*$/, 'string.invalid'],
        [/'/, { token: 'string.quote', bracket: '@open', next: '@stringSingle' }],
        [/`/, { token: 'string.quote', bracket: '@open', next: '@interpString' }],
        [/0[xX][0-9a-fA-F_]+/, 'number.hex'],
        [/0[bB][01_]+/, 'number.binary'],
        [/\d[\d_]*(\.[\d_]+)?([eE][+-]?\d[\d_]*)?/, 'number'],
        [/[{}()\[\]]/, '@brackets'],
        [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
        [/[;,.]/, 'delimiter']
      ],

      string: [
        [/[^\\"]+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }]
      ],
      stringSingle: [
        [/[^\\']+/, 'string'],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/'/, { token: 'string.quote', bracket: '@close', next: '@pop' }]
      ],
      interpString: [
        [/[^\\`{]+/, 'string'],
        [/\{/, { token: 'delimiter.bracket', next: '@interpExpr' }],
        [/@escapes/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/`/, { token: 'string.quote', bracket: '@close', next: '@pop' }]
      ],
      interpExpr: [
        [/\}/, { token: 'delimiter.bracket', next: '@pop' }],
        [/[A-Za-z_]\w*/, {
          cases: {
            '@keywords': 'keyword',
            '@types': 'type.identifier',
            '@globals': 'predefined',
            '@default': 'identifier'
          }
        }],
        [/[0-9_]+/, 'number'],
        [/[^}]+/, '']
      ],
      multilineComment: [
        [/[^\]]+/, 'comment'],
        [/\](=*)\]/, { cases: { '$1==$S2': { token: 'comment', next: '@pop' }, '@default': 'comment' } }],
        [/./, 'comment']
      ],
      multilineString: [
        [/[^\]]+/, 'string'],
        [/\](=*)\]/, { cases: { '$1==$S2': { token: 'string', next: '@pop' }, '@default': 'string' } }],
        [/./, 'string']
      ],
      whitespace: [[/[ \t\r\n]+/, '']]
    }
  });

  var Kind = monaco.languages.CompletionItemKind;
  var Rule = monaco.languages.CompletionItemInsertTextRule;
  var baseSuggestions = [];

  KEYWORDS.forEach(function (k) { baseSuggestions.push({ label: k, kind: Kind.Keyword, insertText: k }); });
  TYPES.forEach(function (t) { baseSuggestions.push({ label: t, kind: Kind.Class, insertText: t }); });
  GLOBALS.forEach(function (g) { baseSuggestions.push({ label: g, kind: g === 'game' || g === 'workspace' || g === 'script' ? Kind.Variable : Kind.Function, insertText: g }); });
  SERVICES.forEach(function (s) { baseSuggestions.push({ label: s, kind: Kind.Class, insertText: s }); });

  var snippets = [
    { label: 'function', insertText: 'function ${1:name}(${2:args})\n\t${0}\nend' },
    { label: 'local function', insertText: 'local function ${1:name}(${2:args})\n\t${0}\nend' },
    { label: 'fori', insertText: 'for ${1:i} = ${2:1}, ${3:10} do\n\t${0}\nend' },
    { label: 'forip', insertText: 'for ${1:i}, ${2:v} in ipairs(${3:t}) do\n\t${0}\nend' },
    { label: 'forp', insertText: 'for ${1:k}, ${2:v} in pairs(${3:t}) do\n\t${0}\nend' },
    { label: 'service', insertText: 'game:GetService("${1|Players,ReplicatedStorage,StarterGui,TweenService,RunService,Lighting|}")' },
    { label: 'task.spawn', insertText: 'task.spawn(function()\n\t${0}\nend)' },
    { label: 'task.delay', insertText: 'task.delay(${1:1}, function()\n\t${0}\nend)' },
    { label: 'pcall', insertText: 'local ok, err = pcall(function()\n\t${0}\nend)' },
    { label: 'instance', insertText: 'local ${1:obj} = Instance.new("${2:Part}")\n${1:obj}.Parent = ${3:workspace}\n${0}' },
    { label: 'tween', insertText: 'TweenService:Create(${1:obj}, TweenInfo.new(${2:0.5}), {${3}}):Play()' },
    { label: 'type', insertText: 'type ${1:Name} = ${2:any}' },
    { label: 'notify', insertText: 'game:GetService("StarterGui"):SetCore("SendNotification", {\n\tTitle = "${1:Injected}",\n\tText = "${2:Done}",\n\tDuration = ${3:3}\n})' }
  ];
  snippets.forEach(function (s) {
    baseSuggestions.push({ label: s.label, kind: Kind.Snippet, insertText: s.insertText, insertTextRules: Rule.InsertAsSnippet, sortText: '0' + s.label });
  });

  monaco.languages.registerCompletionItemProvider('luau', {
    triggerCharacters: ['.', ':', '"', "'"],
    provideCompletionItems: function (model, position) {
      var line = model.getValueInRange({
        startLineNumber: position.lineNumber, startColumn: 1,
        endLineNumber: position.lineNumber, endColumn: position.column
      });
      if (/GetService\(\s*["'][A-Za-z]*$/.test(line)) {
        return {
          suggestions: SERVICES.map(function (s) {
            return { label: s, kind: Kind.Class, insertText: s, range: undefined };
          })
        };
      }
      var word = model.getWordUntilPosition(position);
      var range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn
      };
      return {
        suggestions: baseSuggestions.map(function (s) {
          return {
            label: s.label,
            kind: s.kind,
            insertText: s.insertText,
            insertTextRules: s.insertTextRules,
            sortText: s.sortText,
            range: range
          };
        })
      };
    }
  });

  monaco.editor.defineTheme('czk-transparent', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: 'D896E8', fontStyle: 'bold' },
      { token: 'type.identifier', foreground: '82AAFF', fontStyle: 'bold' },
      { token: 'annotation', foreground: 'FFCB6B', fontStyle: 'bold' },
      { token: 'predefined', foreground: 'C792EA', fontStyle: 'bold' },
      { token: 'identifier', foreground: 'EEF0F6' },
      { token: 'string', foreground: 'C3E88D' },
      { token: 'string.quote', foreground: 'C3E88D' },
      { token: 'string.escape', foreground: 'FFCB6B' },
      { token: 'string.invalid', foreground: 'FF5370' },
      { token: 'number', foreground: 'F78C6C', fontStyle: 'bold' },
      { token: 'number.hex', foreground: 'F78C6C', fontStyle: 'bold' },
      { token: 'number.binary', foreground: 'F78C6C', fontStyle: 'bold' },
      { token: 'comment', foreground: '7E7691', fontStyle: 'italic' },
      { token: 'operator', foreground: '89DDFF' },
      { token: 'delimiter', foreground: 'A8A2B8' },
      { token: 'delimiter.bracket', foreground: '89DDFF' }
    ],
    colors: {
      'editor.background': '#00000000',
      'editor.foreground': '#EEF0F6',
      'editorGutter.background': '#00000000',
      'editorLineNumber.foreground': '#726B82',
      'editorLineNumber.activeForeground': '#D896E8',
      'editor.lineHighlightBackground': '#C996E014',
      'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#A855F744',
      'editor.inactiveSelectionBackground': '#A855F722',
      'editorCursor.foreground': '#E879F9',
      'editorIndentGuide.background1': '#FFFFFF12',
      'editorIndentGuide.activeBackground1': '#C996E055',
      'editorBracketMatch.background': '#C996E022',
      'editorBracketMatch.border': '#C996E066',
      'editorWidget.background': '#17131FEE',
      'editorWidget.border': '#C996E033',
      'editorSuggestWidget.background': '#17131FF5',
      'editorSuggestWidget.border': '#C996E044',
      'editorSuggestWidget.selectedBackground': '#C996E026',
      'editorHoverWidget.background': '#17131FF5',
      'scrollbarSlider.background': '#C996E022',
      'scrollbarSlider.hoverBackground': '#C996E044',
      'scrollbarSlider.activeBackground': '#C996E066',
      'minimap.background': '#00000000',
      'editorOverviewRuler.border': '#00000000',
      'editorError.foreground': '#FF6B81',
      'editorWarning.foreground': '#FFCB6B'
    }
  });
})();
